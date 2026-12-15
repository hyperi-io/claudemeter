// Project:   Claudemeter
// File:      extension.js
// Purpose:   VS Code extension entry point and lifecycle management
// Language:  JavaScript (CommonJS)
//
// The browserless build drops all browser automation. Web usage
// (session / weekly / opus / sonnet / credits) is fetched from the
// first-party api.anthropic.com OAuth endpoints using the SAME token
// Claude Code stores -- CLI or the VS Code extension, they share one
// credential store per config dir. No
// Playwright, no sessionKey cookie, no Google-SSO login block (#49). See
// src/oauthFetcher.js and src/tokenSource.js.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const oauthFetcher = require('./src/oauthFetcher');
const { cachedFetchUsage } = require('./src/usageCache');
const { readToken, watchToken, detectAuthOverride, describeStores } = require('./src/tokenSource');
const {
    AUTH_REASONS,
    AUTH_FAILURES,
    describeAuthFailure,
    summariseAuthFailure,
    loginReachesMeteredMachine,
    describeRemoteLogin,
} = require('./src/authFailure');
const { redactIdentity } = require('./src/redact');
const { createStatusBarItem, updateStatusBar, startSpinner, stopSpinner, refreshServiceStatus } = require('./src/statusBar');
const { getStats: getActivityStats } = require('./src/activityMonitor');
const { SessionTracker } = require('./src/sessionTracker');
const { ClaudeDataLoader } = require('./src/claudeDataLoader');
const { selectProfile, resetUnknownWarning } = require('./src/tk/profileSelector');
const { resolveAutoCompactWindow } = require('./src/autoCompact');
const { PATHS, CONFIG_NAMESPACE, COMMANDS, getTokenLimit, resolveTokenLimit, setDevMode, isDebugEnabled, getDebugChannel, disposeDebugChannel, initFileLogger, fileLog, scrubHome, getDefaultDebugLogPath, clientSideRemoteName, setSelfExtension } = require('./src/utils');
const {
    getCredentialsPath,
    readCredentials,
    formatSubscriptionType,
    formatRateLimitTier,
    getIdentityKey,
    identityChanged,
} = require('./src/credentialsReader');
const {
    getClaudeConfigPath,
    getOAuthAccount,
    hasMaxContextAccess,
    findSessionForWorkspace,
    getLiveSessions,
} = require('./src/claudeConfigReader');

let statusBarItem;
// The two independent data streams the status bar renders:
//   usageData          - web usage (Se/Wk/Opus/Sonnet/Credits). Account-global,
//                        shown in ANY window whenever a fetch has succeeded.
//   currentSessionData - the LIVE Tk context for THIS window's workspace, or
//                        null when there is no workspace or no active session.
//                        Set only by updateTokensFromJsonl, from this window's
//                        own transcript read. The session tracker is history
//                        only and never feeds the display.
let usageData = null;
let currentSessionData = null;
let credentialsInfo = null;
let autoRefreshTimer;
let localRefreshTimer;
let serviceStatusTimer;
let startupFetchTimer = null;
let migrationPending = false;
let sessionTracker;
let claudeDataLoader;
let extraDataLoaders = [];
let jsonlUpdateTimer = null;
let tokenWatcherDispose = null;
let awaitTokenTimer = null;
let currentWorkspacePath = null;
// Last auth failure, kept for the state dump so a bug report carries the
// reason rather than only the state it left behind.
let lastAuthFailure = null;

let tokenDiagnosticChannel = null;
let stateDumpChannel = null;

function getTokenDiagnosticChannel() {
    if (!tokenDiagnosticChannel) {
        tokenDiagnosticChannel = vscode.window.createOutputChannel('Claudemeter - Token Monitor');
    }
    return tokenDiagnosticChannel;
}

function debugLog(message) {
    if (isDebugEnabled()) {
        // Scrub the home dir (username) from the channel line too - this is the
        // "Token Monitor" output the README points bug-reporters at. fileLog
        // scrubs the file copy itself.
        getTokenDiagnosticChannel().appendLine(scrubHome(message));
        // Mirror to the rolling debug.log file so JSONL/token-monitoring
        // diagnostics (init, watcher events, session updates) are visible
        // post-hoc - the Output channel is in-memory only.
        fileLog(message);
    }
}

// Locate the `claude` CLI. VS Code (GUI-launched) often has a stunted PATH,
// so we check common install locations first, then fall back to which/where.
// Returns an absolute path, or null if not found.
function resolveClaudeCli() {
    const isWin = process.platform === 'win32';
    const home = os.homedir();
    const candidates = isWin ? [
        path.join(process.env.APPDATA || '', 'npm', 'claude.cmd'),
        path.join(home, 'AppData', 'Local', 'Programs', 'claude', 'claude.exe'),
        path.join(home, '.local', 'bin', 'claude.exe'),
    ] : [
        '/usr/local/bin/claude',
        '/opt/homebrew/bin/claude',
        path.join(home, '.local', 'bin', 'claude'),
        path.join(home, '.claude', 'local', 'claude'),
        path.join(home, '.npm-global', 'bin', 'claude'),
    ];
    for (const c of candidates) {
        try { if (c && fs.existsSync(c)) return c; } catch { /* keep looking */ }
    }
    try {
        const out = execFileSync(isWin ? 'where' : 'which', ['claude'], { encoding: 'utf-8', timeout: 3000 })
            .trim().split(/\r?\n/)[0];
        if (out && fs.existsSync(out)) return out;
    } catch { /* not on PATH the extension host can see */ }
    return null;
}

// Claude Code install docs, opened when the CLI isn't present.
const CLAUDE_CODE_INSTALL_URL = 'https://code.claude.com/docs/en/setup';

// No usable token: either launch `claude auth login`, or -- if Claude Code
// isn't installed at all -- tell the user this extension needs it. Anthropic's
// own login uses the user's REAL browser, so SSO works there (unlike our old
// sandboxed Playwright popup, #49).
async function beginLoginOrInstall() {
    const cli = resolveClaudeCli();
    if (!cli) {
        fileLog('claude CLI not found - prompting install');
        const pick = await vscode.window.showWarningMessage(
            'Claudemeter needs Claude Code installed - it reads Claude Code\'s login to show your usage. Install Claude Code, then log in.',
            'Install Claude Code',
            'Later'
        );
        if (pick === 'Install Claude Code') {
            vscode.env.openExternal(vscode.Uri.parse(CLAUDE_CODE_INSTALL_URL));
        }
        return;
    }
    // When claudemeter runs on the client of a remote window, the terminal we
    // would launch runs on the remote host while the CLI and credential store
    // are on the client. Say so instead of issuing a command that cannot work (#58).
    if (!loginReachesMeteredMachine(clientSideRemoteName())) {
        const remote = describeRemoteLogin(vscode.env.remoteName, cli);
        fileLog(`Remote window (${vscode.env.remoteName}) - login must run on the client`);
        const pick = await vscode.window.showWarningMessage(
            `${remote.title}. ${remote.lines.join(' ')}`,
            'Copy command',
            'Later'
        );
        if (pick === 'Copy command') {
            await vscode.env.clipboard.writeText(`${cli.includes(' ') ? `"${cli}"` : cli} auth login`);
        }
        return;
    }

    const action = await vscode.window.showInformationMessage(
        'Claudemeter: log into Claude Code to see your usage limits.',
        'Log in',
        'Later'
    );
    if (action === 'Log in') launchClaudeLogin(cli);
}

// Run `claude auth login` in an integrated terminal (real shell PATH), then
// poll for the token so we refresh as soon as it lands.
function launchClaudeLogin(cli) {
    // The terminal follows the window's remote authority, so this must never
    // run from the client of a remote window whatever route reached it (#58).
    if (!loginReachesMeteredMachine(clientSideRemoteName())) {
        fileLog('Refused to launch a login terminal in a remote window');
        return;
    }
    let bin = cli || resolveClaudeCli() || 'claude';
    // The which/where branch of resolveClaudeCli resolves via PATH, which an
    // attacker could seed with a directory whose name contains shell
    // metacharacters. Only a conservative path charset is allowed into the
    // terminal command; anything else falls back to the bare command name
    // (resolved safely by the shell's own PATH). With metacharacters excluded,
    // quoting for spaces is sufficient.
    if (!/^[\w./\\: -]+$/.test(bin)) {
        fileLog('Resolved claude path had unsafe characters - falling back to bare `claude`');
        bin = 'claude';
    }
    const quoted = bin.includes(' ') ? `"${bin}"` : bin;
    const term = vscode.window.createTerminal('Claude Code Login');
    term.show();
    term.sendText(`${quoted} auth login`);
    fileLog('Launched `claude auth login` in a terminal');
    awaitTokenThenFetch();
}

// How long a login is given before a blank store counts as the failed-persist
// state rather than the store the user is part way through replacing.
const BLANK_STORE_GRACE_MS = 30000;

function stopAwaitToken() {
    clearInterval(awaitTokenTimer);
    awaitTokenTimer = null;
}

// Poll the credential store after a login launch so we refresh as soon as
// the token lands (the macOS Keychain can't be fs.watched). Best-effort,
// self-limiting: ~90s at 3s intervals. Held in a module var so a second
// login launch replaces (not stacks) the poll, and deactivate() can clear it.
function awaitTokenThenFetch() {
    stopAwaitToken();
    let elapsed = 0;
    awaitTokenTimer = setInterval(async () => {
        elapsed += 3000;
        const tok = readToken();
        if (tok.ok) {
            stopAwaitToken();
            fileLog('Token appeared after login - fetching');
            await performFetch(true).catch((err) => fileLog(`Post-login fetch failed: ${err.message}`));
            return;
        }
        // A login that reports success and stores a blank token is the state
        // the poll would otherwise sit through in silence (#57), so stop and
        // say so rather than time out with no message. Only after a grace
        // window: a store that was ALREADY blank reads that way on the first
        // tick, seconds after the browser opened and long before the user has
        // finished authorising.
        if (tok.reason === AUTH_REASONS.TOKEN_BLANK && elapsed >= BLANK_STORE_GRACE_MS) {
            stopAwaitToken();
            fileLog('Login completed but the credential store holds a blank token');
            vscode.window.showWarningMessage(
                `Claudemeter: ${AUTH_FAILURES.TOKEN_BLANK.lines.join(' ')}`
            );
            updateStatusBarWithAllData();
            return;
        }
        if (elapsed >= 90000) {
            stopAwaitToken();
            // A login-less store (#61) reads that way from the first tick, so
            // only the poll running dry proves the login never landed.
            if (tok.reason === AUTH_REASONS.STORE_NO_LOGIN) {
                fileLog('Login did not add a login entry to the existing credential store');
                vscode.window.showWarningMessage(
                    `Claudemeter: ${AUTH_FAILURES.STORE_NO_LOGIN.lines.join(' ')}`
                );
                updateStatusBarWithAllData();
                return;
            }
            fileLog('No token appeared within the post-login poll window');
        }
    }, 3000);
}

// Background callers join the run in flight. A manual or fresh caller queues its own run behind the latest one, so runs never overlap.
let fetchInFlight = null;
async function performFetch(isManual = false, { fresh = false } = {}) {
    if (fetchInFlight && !isManual && !fresh) return fetchInFlight;
    const prior = fetchInFlight;
    const run = (async () => {
        if (prior) {
            try { await prior; } catch { /* the in-flight run handled its own error */ }
        }
        return performFetchInner(isManual);
    })();
    fetchInFlight = run;
    try {
        return await run;
    } finally {
        if (fetchInFlight === run) fetchInFlight = null;
    }
}

// Fetch web usage via the OAuth endpoints, with spinner + error handling.
// isManual is true for explicit user actions (status-bar click, command,
// first startup) -- only then do we surface the login prompt.
async function performFetchInner(isManual = false) {
    const config = vscode.workspace.getConfiguration(CONFIG_NAMESPACE);
    let webError = null;
    let tokenError = null;
    // handled = this branch already showed its own UX (login prompt / info),
    // so a caller like FETCH_NOW should not also show a generic error toast.
    let handled = false;
    // A live fetch that failed while the shared cache still had figures to show.
    let staleError = null;

    // tokenOnlyMode: user opted out of web usage, just the local Tk gauge.
    if (config.get('tokenOnlyMode', false)) {
        fileLog('Skipping web fetch - tokenOnlyMode enabled');
        if (!currentSessionData?.tokenUsage) tokenError = new Error('No token data available');
        updateStatusBarWithAllData();
        return { webError: null, tokenError, handled: true };
    }

    try {
        startSpinner();
        // Share the account-global usage across windows: fetch at most once per
        // usageRefreshSeconds, others read the cache. Avoids N windows tripping
        // the api.anthropic.com rate limit (429). Floor 30s.
        const maxAgeMs = getUsageRefreshSeconds() * 1000;
        const account = accountKey(credentialsInfo);
        const res = await cachedFetchUsage(() => oauthFetcher.fetchUsageData(), maxAgeMs, { account, log: fileLog });
        if (accountKey(credentialsInfo) !== account) {
            // The account switched while this ran; its own fetch follows.
            fileLog('Discarded usage fetched for the previous account');
        } else {
            // Only a clean fetch clears the recorded failure; a cache hit that
            // masked a live error must keep it, or the dump reports all-well.
            if (!res.error) lastAuthFailure = null;
            usageData = res.usageData;
            applyProfileSignals(usageData.accountInfo);
        }
        if (res.fromCache) {
            staleError = res.error || null;
            fileLog(res.error
                ? `Web usage from cache (live fetch failed: ${describeFetchError(res.error)})`
                : 'Web usage from shared cache');
        } else {
            fileLog('OAuth usage fetch OK');
        }
    } catch (error) {
        webError = error;
        if (error.message === 'NO_OAUTH_TOKEN' || error.message === 'AUTH_OVERRIDE') {
            const reason = error.authReason || AUTH_REASONS.NO_TOKEN;
            const context = error.authContext || {};
            const { canRelogin } = describeAuthFailure(reason, context);
            webError = new Error(summariseAuthFailure(reason, context));
            webError.authReason = reason;
            webError.authContext = context;
            webError.httpStatus = error.httpStatus || null;
            lastAuthFailure = {
                reason,
                httpStatus: error.httpStatus || null,
                cause: context.cause || null,
                at: new Date().toISOString(),
            };
            fileLog(`Auth failure: ${reason}`
                + (error.httpStatus ? ` (HTTP ${error.httpStatus})` : '')
                + (context.cause ? ` - ${context.cause}` : '')
                + (context.lookedIn ? ` - looked in ${context.lookedIn}` : ''));
            // Offer login only where it can help, and only on an explicit
            // action, so every click re-offers it with no throttle. Prompting
            // on a blank stored token is the loop #57 reported.
            if (isManual && canRelogin) await beginLoginOrInstall();
            // An auth override is informational, not an error toast.
            handled = reason === 'ENV_OVERRIDE' || (isManual && canRelogin);
        } else {
            fileLog(error.held
                ? `OAuth usage fetch held after ${error.message} until ${new Date(error.retryAt).toISOString()}`
                : `OAuth usage fetch failed: ${error.message}`);
            console.error(scrubHome(`Claudemeter web fetch failed: ${error.message}`));
        }
    } finally {
        if (!currentSessionData?.tokenUsage) tokenError = new Error('No token data available');
        // stopSpinner records the outcome the render then draws, so a success
        // clears a previous failure in the same tick. It runs first so a render
        // fault cannot pin the spinner on.
        stopSpinner(webError, tokenError);
        try {
            updateStatusBarWithAllData();
        } catch (renderError) {
            fileLog(`Status bar render failed: ${renderError.message}`);
        }
    }

    return { webError, tokenError, handled, staleError };
}

// The env Claude Code's VS Code extension launches the CLI with: this host's
// env plus its claudeCode.environmentVariables ({name, value} pairs).
function claudeCodeEnv() {
    const env = { ...process.env };
    const vars = vscode.workspace.getConfiguration('claudeCode').get('environmentVariables');
    if (Array.isArray(vars)) {
        for (const v of vars) {
            if (v && typeof v.name === 'string' && v.name) env[v.name] = String(v.value ?? '');
        }
    }
    return env;
}

// The identity the shared usage cache is keyed by, so one account's usage is
// never served to a window on another.
function accountKey(creds) {
    return creds?.accountUuid || creds?.orgId || null;
}

// A fetch error's coarse message alone reads as "logged out" for the auth
// class, so the reason and cause are unfolded for the log the README sends
// bug reporters at.
function describeFetchError(error) {
    if (!error) return 'unknown';
    if (!error.authReason) return error.held ? `${error.message}, held` : error.message;
    const cause = error.authContext && error.authContext.cause;
    return `${error.authReason}${cause ? ` (${cause})` : ''}`;
}

// A held fetch says when the next try is, so a refresh click during the hold explains itself.
function describeFailedFetch(error) {
    if (!error.retryAt) return `Failed to fetch Claude usage: ${error.message}`;
    const at = new Date(error.retryAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const why = error.message === 'API_ERROR_429' ? 'Anthropic is rate-limiting the usage endpoint' : `the usage endpoint failed (${error.message})`;
    return `Claude usage unavailable: ${why}. Next try ${at}.`;
}

// Seed the Tk profile signals (subscriptionType, rateLimitTier) from the
// stored token. On macOS the .credentials.json FILE is absent (the token
// lives in the Keychain), so readCredentials() returns null for these and
// the Tk gauge would fall back to the 'unknown' profile. tokenSource reads
// the Keychain, and the blob carries the SAME verbatim Anthropic strings
// profileSelector compares against ('max', 'default_claude_max_20x'). Safe
// to call before any web fetch and in tokenOnlyMode -- keeps the offline Tk
// gauge on the correct thresholds.
function seedTierFromToken() {
    const tok = readToken();
    if (!tok.ok) return;
    if (!credentialsInfo) credentialsInfo = {};
    if (!credentialsInfo.subscriptionType) credentialsInfo.subscriptionType = tok.subscriptionType;
    if (!credentialsInfo.rateLimitTier) credentialsInfo.rateLimitTier = tok.rateLimitTier;
}

// After a web fetch, refine those signals with the authoritative OAuth
// /profile response (rate_limit_tier is the org's, more accurate than the
// token blob's). Identity is never copied in: credentialsInfo's identity
// fields drive account-switch detection and must come from disk alone.
function applyProfileSignals(accountInfo) {
    seedTierFromToken();
    if (!accountInfo) return;
    if (!credentialsInfo) credentialsInfo = {};
    if (accountInfo.rateLimitTier) credentialsInfo.rateLimitTier = accountInfo.rateLimitTier;
}

function updateStatusBarWithAllData() {
    const activityStats = getActivityStats(usageData, currentSessionData);
    updateStatusBar(statusBarItem, usageData, activityStats, currentSessionData, credentialsInfo);
}

// Matches the declared default of claudemeter.localRefreshSeconds.
const DEFAULT_LOCAL_REFRESH_SECONDS = 10;

// Watch the credential store so a Claude Code token rotation or fresh login is
// picked up at once. File platforms only; the macOS Keychain relies on the
// per-fetch re-read and the post-login poll.
function startTokenWatcher() {
    if (tokenWatcherDispose) return;
    tokenWatcherDispose = watchToken(() => {
        fileLog('Credential store changed - refetching');
        performFetch(false).catch((err) => fileLog(`Watcher refetch failed: ${err.message}`));
    });
}

function stopTokenWatcher() {
    if (!tokenWatcherDispose) return;
    try { tokenWatcherDispose(); } catch { /* already gone */ }
    tokenWatcherDispose = null;
}

// tokenOnlyMode on drops the web usage it no longer refreshes; off starts the
// watcher and fetches, so neither waits for a reload.
function applyTokenOnlyMode(on) {
    if (on) {
        stopTokenWatcher();
        usageData = null;
        return;
    }
    startTokenWatcher();
    performFetch(false).catch((err) => fileLog(`tokenOnlyMode-off fetch failed: ${err.message}`));
}

// Web-usage refresh cadence, in seconds, clamped to 30..3600. Also the
// shared-cache max-age, so the timer and the cache agree: a tick fetches only
// when the shared cache has gone stale, and only one window actually hits the
// network.
function getUsageRefreshSeconds() {
    const seconds = vscode.workspace.getConfiguration(CONFIG_NAMESPACE).get('usageRefreshSeconds', 300);
    return Math.max(30, Math.min(3600, seconds));
}

function restartAutoRefreshTimer() {
    clearInterval(autoRefreshTimer);
    const clamped = getUsageRefreshSeconds();
    console.log(`Web auto-refresh enabled: every ${clamped}s (shared across windows)`);
    autoRefreshTimer = setInterval(() => {
        performFetch().catch((err) => fileLog(`Auto-refresh fetch failed: ${err.message}`));
    }, clamped * 1000);
}

// The local timer exists only to refresh Tk, which the client of a remote
// window has no readable source for.
function restartLocalRefreshTimer() {
    clearInterval(localRefreshTimer);
    localRefreshTimer = null;
    if (clientSideRemoteName()) return;
    const seconds = vscode.workspace.getConfiguration(CONFIG_NAMESPACE)
        .get('localRefreshSeconds', DEFAULT_LOCAL_REFRESH_SECONDS);
    const clampedSeconds = Math.max(5, Math.min(60, seconds));
    console.log(`Local refresh enabled: polling token data every ${clampedSeconds} seconds`);
    localRefreshTimer = setInterval(() => {
        updateTokensFromJsonl(true).catch((err) => fileLog(`Local refresh failed: ${err.message}`));
    }, clampedSeconds * 1000);
}

// Monitor Claude Code token usage via JSONL files in ~/.config/claude/projects/
async function setupTokenMonitoring(context) {
    context.subscriptions.push({
        dispose: () => {
            if (tokenDiagnosticChannel) {
                tokenDiagnosticChannel.dispose();
                tokenDiagnosticChannel = null;
            }
        }
    });

    const folderPaths = (vscode.workspace.workspaceFolders || []).map(f => f.uri?.fsPath).filter(Boolean);
    currentWorkspacePath = folderPaths[0] || null;

    // Initialise file logger with workspace path for instance identification
    initFileLogger(currentWorkspacePath);

    if (currentWorkspacePath) {
        debugLog(`Workspace path: ${currentWorkspacePath}`);
        fileLog(`Extension activated for workspace: ${currentWorkspacePath}`);
    } else {
        debugLog('No workspace folder open - Tk gauge stays blank (no project session)');
        fileLog('Extension activated (no workspace)');
    }

    // On the client of a remote window the workspace path names a remote
    // directory, and a same-named local project would supply another
    // session's context (#58), so Tk stays blank.
    const remote = clientSideRemoteName();
    if (remote) {
        debugLog(`Remote window (${remote}) on the client - Tk gauge disabled`);
        fileLog(`Remote window (${remote}) on the client - Tk gauge disabled, the transcripts are on the remote host`);
        return;
    }

    claudeDataLoader = new ClaudeDataLoader(currentWorkspacePath, debugLog);
    // A multi-root window gets a loader per folder, and Tk shows the largest live session.
    extraDataLoaders = folderPaths.slice(1).map(p => new ClaudeDataLoader(p, debugLog));

    const claudeDir = await claudeDataLoader.findClaudeDataDirectory();
    if (!claudeDir) {
        debugLog('Claude data directory not found');
        debugLog('Checked locations:');
        claudeDataLoader.claudeConfigPaths.forEach(p => debugLog(`  - ${p}`));
        debugLog('Token monitoring will not be available.');
        return;
    }

    debugLog(`Found Claude data directory: ${claudeDir}`);

    await updateTokensFromJsonl(false);

    // Only each folder's own project directory is watched, so no other
    // project's session can reach this window's gauge.
    for (const loader of [claudeDataLoader, ...extraDataLoaders]) {
        const projectDir = await loader.getProjectDataDirectory();
        if (!projectDir || !fs.existsSync(projectDir)) {
            debugLog(`Project directory not found for workspace: ${loader.workspacePath} (expected ${loader.projectDirName}), retrying each refresh`);
            continue;
        }
        const watcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(projectDir, '*.jsonl')
        );
        watcher.onDidChange((uri) => {
            debugLog(`JSONL file changed: ${uri.fsPath}`);
            scheduleJsonlUpdate();
        });
        watcher.onDidCreate((uri) => {
            debugLog(`New JSONL file created: ${uri.fsPath}`);
            scheduleJsonlUpdate();
        });
        context.subscriptions.push(watcher);
        debugLog(`Watching: ${projectDir}/*.jsonl`);
    }
}

// Build a full diagnostic state dump for bug reports. No secrets (we
// deliberately omit the OAuth access/refresh tokens themselves - only
// presence booleans, source, scopes and expiry are reported).
//
// The dump is the single source of truth for "what does claudemeter see
// right now?". Reports with a dump attached are triagable; reports without
// one typically require a round trip to reproduce.
function buildStateDump() {
    // Each probe is independent: one that throws reports its fallback and the
    // rest of the dump still renders.
    const attempt = (probe, fallback = null) => {
        try { return probe(); } catch { return fallback; }
    };

    const creds = attempt(readCredentials);
    const oauthAccount = attempt(getOAuthAccount);
    const s1mAccess = attempt(hasMaxContextAccess);
    const liveSessions = attempt(getLiveSessions, []);
    const workspaceSession = attempt(() => findSessionForWorkspace(currentWorkspacePath));

    // Token state (no secrets - only presence, source, expiry, scopes).
    const tokenState = attempt(() => {
        const t = readToken();
        if (!t.ok) return { ok: false, reason: t.reason, authOverride: detectAuthOverride() };
        return {
            ok: true,
            source: t.source,
            expiresAt: t.expiresAt,
            expired: t.expired,
            scopes: t.scopes,
            subscriptionType: t.subscriptionType,
            rateLimitTier: t.rateLimitTier,
        };
    });

    // Redact anything that looks sensitive. The dump is safe to paste into
    // public issue trackers: SECURITY.md commits to no account name, no email
    // and no username in paths, so identity is reported as PRESENCE plus the
    // non-identifying descriptors that actually help diagnosis.
    const safeCreds = creds ? redactIdentity({
        organizationName: creds.organizationName,
        organizationRole: creds.organizationRole,
        orgId: creds.orgId,
        accountUuid: creds.accountUuid,
        email: creds.email,
        displayName: creds.displayName,
        billingType: creds.billingType,
        hasAvailableSubscription: creds.hasAvailableSubscription,
        subscriptionType: creds.subscriptionType,
        rateLimitTier: creds.rateLimitTier,
        hasAccessToken: creds.hasAccessToken,
        hasRefreshToken: creds.hasRefreshToken,
    }) : null;

    const tokenLimitResolved = attempt(() => getTokenLimit());

    return {
        timestamp: new Date().toISOString(),
        version: getExtensionVersion(),
        mode: 'oauth',
        // Which machine the CLI and credential store were read from (#58):
        // remoteHost true means the remote, false the client.
        remoteName: vscode.env.remoteName || null,
        remoteHost: !!vscode.env.remoteName && !clientSideRemoteName(),
        workspacePath: currentWorkspacePath,
        identityPresent: !!getIdentityKey(creds),
        credentials: safeCreds,
        oauthAccount: redactIdentity(oauthAccount),
        s1mAccessCacheForCurrentOrg: s1mAccess,
        tokenLimit: tokenLimitResolved,
        liveSessionsCount: liveSessions.length,
        workspaceSession: workspaceSession ? {
            pid: workspaceSession.pid,
            sessionId: workspaceSession.sessionId,
            cwd: workspaceSession.cwd,
            startedAt: workspaceSession.startedAt,
            kind: workspaceSession.kind,
            entrypoint: workspaceSession.entrypoint,
        } : null,
        token: tokenState,
        // Which stores were probed and what was in them. A config-dir mismatch
        // between the extension host and the shell that ran `claude auth login`
        // is invisible without it (#57).
        tokenStores: attempt(describeStores),
        lastAuthFailure,
        usage: usageData ? {
            timestamp: usageData.timestamp,
            usagePercent: usageData.usagePercent,
            usagePercentWeek: usageData.usagePercentWeek,
            hasMonthlyCredits: !!usageData.monthlyCredits,
        } : null,
    };
}

function getExtensionVersion() {
    try {
        const pkg = require('./package.json');
        return pkg.version;
    } catch {
        return 'unknown';
    }
}

function setupCredentialsMonitoring(context) {
    // Read credentials on startup, then seed tier signals from the token so
    // the Tk gauge has the correct profile even on macOS (Keychain) before
    // the first web fetch.
    credentialsInfo = readCredentials();
    seedTierFromToken();
    if (credentialsInfo) {
        fileLog(`Credentials loaded: ${formatSubscriptionType(credentialsInfo.subscriptionType)} (${formatRateLimitTier(credentialsInfo.rateLimitTier)})`);
    } else {
        fileLog('No Claude Code credentials found');
    }

    // Account identity lives in TWO files:
    //   - ~/.claude/.credentials.json - OAuth tokens (legacy identity fallback)
    //   - ~/.claude.json              - oauthAccount block (new source of truth)
    //
    // Claude Code writes both on login, but only .claude.json's oauthAccount
    // is guaranteed to contain orgId/accountUuid/email on newer builds.
    // We watch both so an account swap is detected no matter which file the
    // current Claude Code version rewrites.
    //
    // Account-switch detection uses the identity tuple (accountUuid, email,
    // orgId). ANY field differing counts as a switch - this catches:
    //   - personal -> personal (same email missing from .credentials.json
    //     historically, but accountUuid differs in oauthAccount)
    //   - personal -> org (orgId transition)
    //   - org -> org (different orgId)
    //
    // Token fields are NOT used - OAuth rotates refresh tokens during normal
    // refresh cycles, which would cause false positives.

    const handleIdentityMaybeChanged = async (sourceLabel) => {
        const previous = credentialsInfo;
        const current = readCredentials();
        if (!current) return;
        credentialsInfo = current;

        const previousKey = getIdentityKey(previous);
        const currentKey = getIdentityKey(credentialsInfo);
        const hadPrevious = previousKey !== null;
        const switched = hadPrevious && identityChanged(previousKey, currentKey);

        if (switched) {
            // The old account's usage must not stay on screen as the new one's.
            usageData = null;
            resetUnknownWarning();
        }
        // The re-read replaced the token-seeded plan (null on macOS) and the
        // /profile rate-limit tier, so both are applied again.
        applyProfileSignals(usageData?.accountInfo);

        if (!switched) {
            updateStatusBarWithAllData();
            return;
        }

        // Presence only - SECURITY.md promises no email in logs.
        fileLog(`Account switched via ${sourceLabel} (identity ${currentKey ? 'present' : 'absent'})`);
        fileLog(`New plan: ${formatSubscriptionType(credentialsInfo.subscriptionType)} (${formatRateLimitTier(credentialsInfo.rateLimitTier)})`);
        updateStatusBarWithAllData();

        // The token store already holds the new account's token, so a fetch
        // is all a switch needs. fresh keeps it out of a run started with the
        // old token.
        performFetch(false, { fresh: true }).catch(err => {
            fileLog(`Post-switch fetch failed: ${err.message}`);
        });
    };

    const watchIdentityFile = (filePath, sourceLabel, shownPath) => {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) return;
        const watcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(dir, path.basename(filePath))
        );
        const handler = () => handleIdentityMaybeChanged(sourceLabel);
        watcher.onDidChange(handler);
        watcher.onDidCreate(handler);
        context.subscriptions.push(watcher);
        fileLog(`Watching ${shownPath} for account changes`);
    };
    // The credentials file in whichever config dir is in force, then
    // ~/.claude.json, the source of truth for account identity.
    watchIdentityFile(getCredentialsPath(), '.credentials.json', '~/.claude/.credentials.json');
    watchIdentityFile(getClaudeConfigPath(), '.claude.json', '~/.claude.json');
}

// Coalesce a burst of JSONL filesystem events into a single update.
// Claude Code writes a line per turn (and Windows' ReadDirectoryChangesW
// fires multiple events per single write), so an active conversation
// can produce many fs events per second. Without this debounce each one
// re-parses every JSONL file in the project dir, which on Windows is
// CPU-heavy enough to trigger VS Code's "extension causes high CPU"
// warning.
//
// 500ms was chosen as the longest delay that still feels live for the Tk
// indicator while comfortably covering a single turn's burst of writes.
const JSONL_UPDATE_DEBOUNCE_MS = 500;

function scheduleJsonlUpdate() {
    if (jsonlUpdateTimer) clearTimeout(jsonlUpdateTimer);
    jsonlUpdateTimer = setTimeout(() => {
        jsonlUpdateTimer = null;
        updateTokensFromJsonl(false);
    }, JSONL_UPDATE_DEBOUNCE_MS);
}

async function updateTokensFromJsonl(silent = false) {
    // Absent wherever the Tk pipeline was never set up, which includes a
    // remote window (#58). The refresh timer fires regardless of that.
    if (!claudeDataLoader) return;
    try {
        const loaders = [claudeDataLoader, ...extraDataLoaders];
        const usages = await Promise.all(loaders.map(l => l.getCurrentSessionUsage()));
        const best = usages.reduce((top, u, i) =>
            (u.isActive && u.totalTokens > (usages[top].isActive ? usages[top].totalTokens : -1) ? i : top), 0);
        const usage = usages[best];
        const sessionWorkspacePath = loaders[best].workspacePath;

        if (!silent) {
            if (usage.isActive) {
                debugLog(`Active session: ${usage.totalTokens.toLocaleString()} tokens`);
                debugLog(`   Cache read: ${usage.cacheReadTokens.toLocaleString()}, Cache creation: ${usage.cacheCreationTokens.toLocaleString()}`);
            } else {
                debugLog(`No active session detected (no recent JSONL activity)`);
            }
        }

        if (statusBarItem) {
            if (usage.isActive && usage.totalTokens > 0) {
                // Feed the resolver the authoritative live signals when a web
                // fetch has completed. accountInfo comes from the OAuth /profile
                // response (usageData); it's null on tokenOnlyMode or before the
                // first fetch, and the resolver falls back to local creds then.
                const liveAccountInfo = usageData?.accountInfo || null;
                let resolved = resolveTokenLimit({
                    modelIds: usage.modelIds,
                    observedFloor: usage.totalTokens,
                    organizationType: liveAccountInfo?.organizationType || credentialsInfo?.organizationType || null,
                    subscriptionType: liveAccountInfo?.subscriptionType || credentialsInfo?.subscriptionType || null,
                    creditsEnabled: liveAccountInfo?.creditsEnabled ?? null,
                });
                const compact = resolveAutoCompactWindow({
                    modelId: usage.modelIds?.[0] || null,
                    contextWindow: resolved.limit,
                    ccVersion: usage.ccVersion || null,
                    workspacePath: sessionWorkspacePath,
                    env: claudeCodeEnv(),
                });
                if (compact.contextWindow < resolved.limit && resolved.source !== 'simulated') {
                    resolved = { ...resolved, limit: compact.contextWindow, source: 'env:CLAUDE_CODE_DISABLE_1M_CONTEXT' };
                }
                if (!silent) {
                    debugLog(`Context window resolved: ${resolved.limit.toLocaleString()} (source=${resolved.source}, confidence=${resolved.confidence})`);
                    debugLog(`Auto-compact window: ${compact.window.toLocaleString()} (source=${compact.source}${compact.pct ? `, pct=${compact.pct}` : ''})`);
                }
                // The Tk display value is built straight from THIS window's live
                // read - not the tracker - so it can never show another
                // project's context.
                currentSessionData = {
                    tokenUsage: {
                        current: usage.totalTokens,
                        limit: resolved.limit,
                        remaining: resolved.limit - usage.totalTokens,
                        lastUpdate: new Date().toISOString(),
                        limitSource: resolved.source,
                        limitConfidence: resolved.confidence,
                        compactWindow: compact.window,
                        compactPct: compact.pct,
                        compactSource: compact.source,
                        prevContext: usage.prevContextTotal ?? null,
                    },
                };
            } else {
                // No active session for this workspace (or no workspace at all).
                currentSessionData = null;
            }
            updateStatusBarWithAllData();
            if (migrationPending && currentSessionData) runLegacySettingsMigration();

            // History only, written to this window's own session. Nothing reads
            // it for display, so a stalled lock or a failed write never holds
            // up the redraw above.
            if (sessionTracker && currentSessionData) {
                const { current, limit, limitSource, limitConfidence } = currentSessionData.tokenUsage;
                sessionTracker.recordTokens(current, limit, { source: limitSource, confidence: limitConfidence })
                    .catch((err) => debugLog(`Session history write failed: ${err.message}`));
            }
        }
    } catch (error) {
        debugLog(`Error updating tokens: ${error.message}`);
    }
}

// The default log path is resolved at runtime. A copy of it persisted in user
// settings carries the OS username into Settings Sync, so it is removed.
async function clearPersistedDefaultLogPath() {
    const config = vscode.workspace.getConfiguration(CONFIG_NAMESPACE);
    const persisted = config.inspect('debugLogFile')?.globalValue;
    if (!persisted || persisted !== getDefaultDebugLogPath()) return;
    await config.update('debugLogFile', undefined, vscode.ConfigurationTarget.Global);
}

// Retired settings and their replacements. A `from` equal to `to` is a renamed
// enum value: 'both' became 'extended', which renders the same.
const DEPRECATED_SETTINGS = [
    { from: 'statusBar.use24HourTime', when: true, to: 'statusBar.timeFormat', value: '24hour', log: 'use24HourTime=true -> timeFormat=24hour' },
    { from: 'statusBar.useCountdownTimer', when: true, to: 'statusBar.timeFormat', value: 'countdown', log: 'useCountdownTimer=true -> timeFormat=countdown' },
    { from: 'statusBar.useProgressBars', when: true, to: 'statusBar.usageFormat', value: 'barLight', log: 'useProgressBars=true -> usageFormat=barLight' },
    { from: 'statusBar.tokensDisplay', when: 'both', to: 'statusBar.tokensDisplay', value: 'extended', log: 'tokensDisplay=both -> extended' },
];

async function migrateDeprecatedSettings() {
    const config = vscode.workspace.getConfiguration(CONFIG_NAMESPACE);
    const { Global, Workspace } = vscode.ConfigurationTarget;
    for (const m of DEPRECATED_SETTINGS) {
        const inspected = config.inspect(m.from);
        for (const [value, target] of [[inspected?.globalValue, Global], [inspected?.workspaceValue, Workspace]]) {
            if (value !== m.when) continue;
            await config.update(m.to, m.value, target);
            if (m.from !== m.to) await config.update(m.from, undefined, target);
            if (target === Global) console.log(`Claudemeter: Migrated ${m.log}`);
        }
    }
}

// Files from the retired browser-login flow, and config modes set before writes used 0o700/0o600.
// usage-cache.json stays: windows on 2.5.24 and earlier still share usage through it.
const RETIRED_FILES = ['session-cookie.json', 'device-cookies.json'];

async function tidyConfigDir() {
    const dir = PATHS.CONFIG_DIR;
    for (const name of RETIRED_FILES) {
        await fs.promises.unlink(path.join(dir, name)).catch(() => {});
    }
    await fs.promises.chmod(dir, 0o700).catch(() => {});
    await fs.promises.chmod(path.join(dir, 'debug.log'), 0o600).catch(() => {});
}

// One-shot migration of legacy percent-threshold settings to the new
// profile-driven token-runway model. Runs every activation; idempotent
// (no-ops once a user's keys are migrated and legacy keys are gone).
// See src/tk/migrate.js for the conversion math and edge cases.
//
// Uses resolveTokenLimit() which is self-contained (reads credentials,
// model IDs, etc. internally), so this is safe to call pre-first-fetch.
// Profile selection uses the local signals: the token's plan and tier, and
// the organizationType plan token from ~/.claude.json.
async function runLegacySettingsMigration() {
    try {
        const { migrateLegacySettings } = require('./src/tk/migrate');

        // No credentials -> no profile -> nothing to migrate against
        if (!credentialsInfo) {
            return;
        }

        const logger = {
            appendLine: (msg) => fileLog(msg),
        };

        const profile = selectProfile({
            subscriptionType: credentialsInfo.subscriptionType,
            rateLimitTier: credentialsInfo.rateLimitTier,
            organizationType: credentialsInfo.organizationType,
        }, logger);

        // The runway depends on the window, so the 200K fallback would convert a
        // 1M user's percentages wrongly: wait for the first live token read.
        const live = currentSessionData?.tokenUsage;
        const { limit: contextWindow, source } = live
            ? { limit: live.limit, source: live.limitSource }
            : resolveTokenLimit();
        if (!contextWindow || typeof contextWindow !== 'number') {
            return;
        }
        if (source === 'standard' && !live) {
            migrationPending = true;
            return;
        }
        migrationPending = false;

        await migrateLegacySettings(vscode, contextWindow, profile, logger);
    } catch (err) {
        // Migration failures must never block extension activation
        try { fileLog(`[claudemeter] migration error: ${err.message}`); } catch {}
    }
}

// Registered before anything fallible runs, so a failed setup step still
// leaves the status bar's click targets and the palette working.
function registerCommands(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.FETCH_NOW, async () => {
            const { webError, handled, staleError } = await performFetch(true);
            if (!webError && staleError && (staleError.held || /^(API_ERROR_|FETCH_TIMEOUT)/.test(staleError.message))) {
                vscode.window.showInformationMessage(`${describeFailedFetch(staleError)} Showing the last figures.`);
            }
            if (webError && !handled) {
                // An auth message already states the failure in full; prefixing
                // it would say the same thing twice.
                vscode.window.showErrorMessage(webError.authReason
                    ? webError.message
                    : describeFailedFetch(webError));
            }
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.OPEN_SETTINGS, async () => {
            await vscode.env.openExternal(vscode.Uri.parse('https://claude.ai/settings'));
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.START_SESSION, async () => {
            try {
                const description = await vscode.window.showInputBox({
                    prompt: 'Enter a description for this Claude Code session (optional)',
                    placeHolder: 'e.g., Implementing user authentication feature',
                    value: 'Claude Code development session'
                });

                if (description === undefined) {
                    return;
                }

                const newSession = await sessionTracker.startSession(description);
                await updateStatusBarWithAllData();

                vscode.window.showInformationMessage(
                    `New session started: ${newSession.sessionId}`,
                    { modal: false }
                );
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to start new session: ${error.message}`);
            }
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.SHOW_DEBUG, async () => {
            const debugChannel = getDebugChannel();

            debugChannel.appendLine(`\n=== DIAGNOSTICS (${new Date().toLocaleString()}) ===`);
            debugChannel.appendLine('Mode: OAuth (browserless)');

            const tok = readToken();
            debugChannel.appendLine('Token State:');
            if (tok.ok) {
                debugChannel.appendLine(`  Source: ${tok.source}`);
                debugChannel.appendLine(`  Expires: ${tok.expiresAt ? new Date(tok.expiresAt).toISOString() : 'N/A'} (expired=${tok.expired})`);
                debugChannel.appendLine(`  Subscription: ${tok.subscriptionType || 'unknown'}`);
                debugChannel.appendLine(`  Rate Limit Tier: ${tok.rateLimitTier || 'unknown'}`);
                debugChannel.appendLine(`  Scopes: ${(tok.scopes || []).join(', ') || 'none'}`);
            } else {
                debugChannel.appendLine(`  No usable token (${tok.reason})`);
                const override = detectAuthOverride();
                if (override) debugChannel.appendLine(`  Auth override active: ${override}`);
            }

            debugChannel.appendLine('');
            debugChannel.appendLine('Usage Data State:');
            if (usageData) {
                debugChannel.appendLine(`  Last Updated: ${usageData.timestamp}`);
                // Presence + org type only - NEVER the account name/email. This
                // dump is meant to be pasteable into a public bug report, and
                // the name is PII (see README Privacy - "redacted bug reports").
                const ai = usageData.accountInfo;
                debugChannel.appendLine(`  Account: ${ai ? `present (${ai.organizationType || ai.orgType || 'plan unknown'})` : 'unknown'}`);
                const sessionUsage = usageData.usagePercent == null ? 'no 5-hour limit' : `${usageData.usagePercent}%`;
                debugChannel.appendLine(`  Session Usage: ${sessionUsage}`);
                debugChannel.appendLine(`  Weekly Usage: ${usageData.usagePercentWeek}%`);
                debugChannel.appendLine(`  Has Monthly Credits: ${!!usageData.monthlyCredits}`);
            } else {
                debugChannel.appendLine('  No usage data available');
            }

            debugChannel.appendLine('=== END DIAGNOSTICS ===');
            debugChannel.show(true);
        })
    );

    // Log into Claude Code. Runs `claude auth login` in a terminal --
    // Anthropic's own OAuth in the user's real browser (SSO works). When it
    // finishes, Claude Code writes the token to the shared store and we pick
    // it up. Replaces the old browser-login / paste-cookie / resync commands.
    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.LOGIN_CLI, async () => {
            const override = detectAuthOverride();
            if (override) {
                vscode.window.showInformationMessage(
                    `Claudemeter reads Claude Code's subscription token, but ${override} is set - Claude Code is using that instead. Subscription usage is unavailable while it's set.`
                );
                return;
            }
            const tok = readToken();
            if (tok.ok) {
                // Already have a token -- just refetch rather than re-login.
                const { webError } = await performFetch(true);
                if (webError) vscode.window.showErrorMessage(webError.message);
                return;
            }
            // An explicit login request is still honoured against a blank
            // store, but logging in over the top of one usually reproduces it.
            if (tok.reason === AUTH_REASONS.TOKEN_BLANK) {
                const pick = await vscode.window.showWarningMessage(
                    AUTH_FAILURES.TOKEN_BLANK.lines.join(' '),
                    'Log in anyway',
                    'Cancel'
                );
                if (pick !== 'Log in anyway') return;
            }
            await beginLoginOrInstall();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.DUMP_STATE, async () => {
            const dump = buildStateDump();
            if (!stateDumpChannel) {
                const created = vscode.window.createOutputChannel('Claudemeter - State Dump');
                stateDumpChannel = created;
                context.subscriptions.push({
                    dispose: () => {
                        created.dispose();
                        if (stateDumpChannel === created) stateDumpChannel = null;
                    },
                });
            }
            const channel = stateDumpChannel;
            channel.clear();
            channel.appendLine(`=== CLAUDEMETER STATE DUMP (${new Date().toLocaleString()}) ===`);
            channel.appendLine('');
            channel.appendLine('Copy everything below this line into a bug report:');
            channel.appendLine('----------------------------------------------------');
            // Scrubbed on the way out so every path in the object is covered,
            // not just the ones a caller remembered to wrap (SECURITY.md).
            channel.appendLine(scrubHome(JSON.stringify(dump, null, 2)));
            channel.appendLine('----------------------------------------------------');
            channel.show(true);
        })
    );

    // Dev-only: inject a fake platform status so each indicator level
    // can be eyeballed in the status bar without waiting for a real
    // outage. Selecting "Clear" returns to live API fetches.
    context.subscriptions.push(
        vscode.commands.registerCommand(COMMANDS.SIMULATE_STATUS, async () => {
            const choice = await vscode.window.showQuickPick(
                [
                    { label: 'Clear (use real API)',           value: 'clear' },
                    { label: 'Operational',                    value: 'none' },
                    { label: 'Minor — Degraded',               value: 'minor' },
                    { label: 'Major — Partial Outage',         value: 'major' },
                    { label: 'Critical — Major Outage (dead)', value: 'critical' },
                ],
                { placeHolder: 'Simulate Claude service status (dev)' }
            );
            if (!choice) return;
            const { setSimulatedStatus } = require('./src/serviceStatus');
            setSimulatedStatus(choice.value);
            await refreshServiceStatus();
            updateStatusBarWithAllData();
        })
    );

    // Dev-only simulator commands - see src/commands/simulator.js.
    // All 13 are gated by `config.claudemeter.debug` in package.json
    // (enablement clause) so they only appear when claudemeter.debug=true.
    const { registerSimulatorCommands } = require('./src/commands/simulator');
    registerSimulatorCommands(context, performFetch);

    // Nopilot - see src/commands/declutter.js. The callback redraws the
    // tooltip so the offer line goes as soon as it is answered.
    const { registerDeclutterCommands } = require('./src/commands/declutter');
    registerDeclutterCommands(context, updateStatusBarWithAllData);
}

// A failed step is logged and skipped, so one bad file or permission cannot
// stop the rest of activation.
async function runSetupStep(name, step) {
    try {
        await step();
    } catch (err) {
        fileLog(`Setup step failed (${name}): ${err && err.message}`);
        console.error(`Claudemeter: setup step failed (${name}):`, err);
    }
}

async function activate(context) {
    setSelfExtension(context.extension);
    // Enable debug mode in Extension Development Host (F5)
    if (context.extensionMode === vscode.ExtensionMode.Development) {
        setDevMode(true);
    }

    sessionTracker = new SessionTracker();
    registerCommands(context);

    await runSetupStep('deprecated settings', migrateDeprecatedSettings);
    await runSetupStep('debug log path', clearPersistedDefaultLogPath);
    await runSetupStep('config dir tidy', tidyConfigDir);

    // Log version on startup for debugging
    const version = context.extension.packageJSON.version;
    fileLog(`Claudemeter v${version} starting`);

    statusBarItem = createStatusBarItem(context);

    // Fetch service status immediately and set up periodic refresh (every 5 minutes)
    refreshServiceStatus().then(() => updateStatusBarWithAllData()).catch(err => {
        console.log('Claudemeter: Initial service status fetch failed:', err.message);
    });
    serviceStatusTimer = setInterval(() => {
        refreshServiceStatus().then(() => updateStatusBarWithAllData()).catch(err => {
            console.log('Claudemeter: Service status refresh failed:', err.message);
        });
    }, 5 * 60 * 1000);  // 5 minutes

    await runSetupStep('token monitoring', () => setupTokenMonitoring(context));
    await runSetupStep('credentials monitoring', () => setupCredentialsMonitoring(context));

    // One-shot migration of legacy %-threshold settings to the new
    // profile-driven token-runway model. Runs after credentials are loaded;
    // idempotent on every activation once migration is complete.
    await runLegacySettingsMigration();

    const config = vscode.workspace.getConfiguration(CONFIG_NAMESPACE);

    if (config.get('fetchOnStartup', true) && !config.get('tokenOnlyMode', false)) {
        console.log('Claudemeter: Scheduling fetch on startup...');
        startupFetchTimer = setTimeout(async () => {
            startupFetchTimer = null;
            // isManual=true on startup so a user with no token is offered
            // login, once per window per startup. With a token it just
            // fetches quietly.
            try {
                const result = await performFetch(true);
                if (result.webError) {
                    fileLog(`Startup fetch web note: ${result.webError.message}`);
                }
            } catch (error) {
                console.error('Claudemeter: Fetch on startup failed:', error);
            }
        }, 2000);
    }

    if (!config.get('tokenOnlyMode', false)) startTokenWatcher();
    context.subscriptions.push({ dispose: stopTokenWatcher });

    restartAutoRefreshTimer();
    restartLocalRefreshTimer();

    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(async (e) => {
            if (!e.affectsConfiguration(CONFIG_NAMESPACE)) return;

            if (e.affectsConfiguration(`${CONFIG_NAMESPACE}.usageRefreshSeconds`)) restartAutoRefreshTimer();
            if (e.affectsConfiguration(`${CONFIG_NAMESPACE}.localRefreshSeconds`)) restartLocalRefreshTimer();

            if (e.affectsConfiguration(`${CONFIG_NAMESPACE}.tokenOnlyMode`)) {
                applyTokenOnlyMode(vscode.workspace.getConfiguration(CONFIG_NAMESPACE).get('tokenOnlyMode', false));
            }

            // Every claudemeter setting feeds the render, so any change redraws
            // now rather than on the next refresh tick.
            updateStatusBarWithAllData();
        })
    );

    context.subscriptions.push({
        dispose: () => disposeDebugChannel()
    });
}

async function deactivate() {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
    clearInterval(localRefreshTimer);
    localRefreshTimer = null;
    clearInterval(serviceStatusTimer);
    serviceStatusTimer = null;
    clearTimeout(startupFetchTimer);
    startupFetchTimer = null;
    clearTimeout(jsonlUpdateTimer);
    jsonlUpdateTimer = null;
    stopAwaitToken();
    stopTokenWatcher();
}

module.exports = {
    activate,
    deactivate
};
