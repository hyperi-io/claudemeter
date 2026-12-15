// Project:   Claudemeter
// File:      tokenSource.js
// Purpose:   Track the Claude Code OAuth token -- never own it.
// Language:  JavaScript (CommonJS)
//
// claudemeter reads the SAME OAuth credential store Claude Code writes
// (CLI and the VS Code extension share one store per config dir). Claude
// Code owns the token lifecycle: it refreshes on its own use and, because
// Anthropic rotates refresh tokens, the stored access+refresh pair changes
// underneath us. Our job is to stay in sync, NOT to refresh:
//
//   - read effectively FRESH every fetch so we always use whatever Claude
//     Code has right now. The file read is cheap and uncached; the macOS
//     Keychain read spawns `security` (blocking) so it carries a tiny 2s
//     TTL to avoid a subprocess storm when readToken() is called several
//     times per cycle (fetch, watcher, tier-seed, poll). 2s is far below
//     any human-perceptible rotation lag, and readToken({ fresh: true })
//     bypasses it -- the 401 re-read after a rotation uses that,
//   - optionally fs.watch the file so a rotation is picked up instantly
//     (Linux/Windows; the macOS Keychain can't be watched, the per-fetch
//     re-read covers it),
//   - NEVER write back. We never call the refresh endpoint. That avoids
//     invalidating Claude Code's rotating refresh token (which would log
//     the user out) and keeps Claude Code the single source of truth.
//
// When the token is genuinely stale (user hasn't run Claude Code for the
// token's lifetime) the caller falls back to prompting `claude auth login`.
//
// vscode-free by design. Smoke test (redact before sharing -- the object
// carries the live access token):
//   node -e "const {ok,source,expired}=require('./src/tokenSource').readToken(); console.log({ok,source,expired})"
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

const os = require('os');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');

// Env vars that make Claude Code bypass the stored OAuth token. If any is
// set the shared store is NOT the source of truth, so we must not claim
// subscription usage from it (docs: authentication precedence).
const AUTH_OVERRIDE_ENV = [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'CLAUDE_CODE_OAUTH_TOKEN', // an oauth token, but lives in env not the store
    'CLAUDE_CODE_USE_BEDROCK',
    'CLAUDE_CODE_USE_VERTEX',
    'CLAUDE_CODE_USE_FOUNDRY',
];

const KEYCHAIN_SERVICE = 'Claude Code-credentials';

// Claude Code scopes the Keychain item to the config dir by appending the
// first 8 hex of sha256 over it, and omits the suffix entirely for the default
// dir. Derived rather than searched for: a search matches on resemblance and
// would adopt a different config dir's account, or one any local process can
// plant. A wrong derivation merely misses the lookup.
//
// The suffixed name is used ALONE when a config dir is set - falling back to
// the bare name there would read the default dir's account instead.
function keychainServiceName() {
    const secureDir = process.env.CLAUDE_SECURESTORAGE_CONFIG_DIR;
    const scoped = secureDir !== undefined ? !!secureDir : !!process.env.CLAUDE_CONFIG_DIR;
    if (!scoped) return KEYCHAIN_SERVICE;
    const input = secureDir !== undefined ? secureDir.normalize('NFC') : getConfigDir();
    const hash = createHash('sha256').update(input).digest('hex').substring(0, 8);
    return `${KEYCHAIN_SERVICE}-${hash}`;
}

// The single resolver for the Claude config dir; every other module defers to
// it so the token and the identity read cannot land in different directories.
// CLAUDE_CONFIG_DIR is Claude Code's own variable and relocates the store.
// No other variable is read, so a cloned repo's devcontainer can't point the token read at its own file.
// NFC-normalised because Claude Code normalises this value before both using
// it as a path and hashing it into the Keychain service name. A decomposed
// accent - what copying a path out of the shell on APFS gives you - would
// otherwise hash differently and miss the item.
function getConfigDir() {
    return (process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')).normalize('NFC');
}

function credentialsFilePath() {
    return path.join(getConfigDir(), '.credentials.json');
}

// The active auth-override env var name, or null. Used to explain the
// no-token state ("you're on an API key, not subscription OAuth").
function detectAuthOverride() {
    return AUTH_OVERRIDE_ENV.find((k) => process.env[k]
        && (k !== 'ANTHROPIC_API_KEY' || apiKeyApproved(process.env[k]))) || null;
}

// Interactive Claude Code uses ANTHROPIC_API_KEY only once approved, recorded as the key's last 20 characters.
function apiKeyApproved(key) {
    const { readClaudeConfig } = require('./claudeConfigReader');
    const approved = readClaudeConfig()?.customApiKeyResponses?.approved;
    return Array.isArray(approved) && approved.includes(key.trim().slice(-20));
}

// The parsed credentials file, or null when it is absent, unreadable or not a
// JSON object. Never logs, because a JSON.parse error quotes the file.
function readCredentialsFile() {
    const file = credentialsFilePath();
    if (!fs.existsSync(file)) return null;
    try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        return raw && typeof raw === 'object' ? raw : null;
    } catch {
        return null;
    }
}

// Current stores wrap the oauth blob in claudeAiOauth, older ones were bare.
function oauthBlob(raw) {
    return raw ? (raw.claudeAiOauth || raw) : null;
}

// The oauth blob from the on-disk file. Linux/Windows always use the file;
// macOS only has it if the user opted out of Keychain.
function readFromFile() {
    return oauthBlob(readCredentialsFile());
}

// A store can exist and still carry no usable token: Claude Code writes
// accessToken as an empty string when an OAuth login persists badly (#57,
// anthropics/claude-code#83345). That state needs different advice from an
// absent store, so the two are told apart everywhere rather than both reading
// as "no token".
function hasUsableToken(blob) {
    return !!blob && typeof blob.accessToken === 'string' && blob.accessToken.trim() !== '';
}

// Tiny TTL cache for the Keychain read only (the file read is cheap). Keeps
// repeated readToken() calls in one cycle from each spawning `security`.
const KEYCHAIN_TTL_MS = 2000;
// A `security` call that timed out (a locked Keychain waiting on its prompt)
// blocked the extension host for the whole timeout, so it is not retried soon.
const KEYCHAIN_TIMEOUT_BACKOFF_MS = 60000;
let keychainCache = null; // { blob, at, ttl }

// macOS stores the blob in the login Keychain. Single execFile, no shell.
// forceFresh skips the TTL cache (used by the post-rotation 401 re-read).
function readFromKeychain(forceFresh = false) {
    if (process.platform !== 'darwin') return null;
    if (!forceFresh && keychainCache && (Date.now() - keychainCache.at) < keychainCache.ttl) {
        return keychainCache.blob;
    }
    let blob = null;
    let ttl = KEYCHAIN_TTL_MS;
    try {
        const out = execFileSync(
            'security',
            ['find-generic-password', '-s', keychainServiceName(), '-w'],
            // stderr ignored: a miss is routine and would otherwise print
            // "item could not be found" into the extension host on every poll.
            { encoding: 'utf-8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] },
        );
        blob = oauthBlob(JSON.parse(out));
    } catch (err) {
        // Absent, locked or malformed entry -> no token. Never log the error:
        // an execFileSync timeout carries .stdout, which is the token.
        if (err?.code === 'ETIMEDOUT' || err?.signal) ttl = KEYCHAIN_TIMEOUT_BACKOFF_MS;
    }
    keychainCache = { blob, at: Date.now(), ttl };
    return blob;
}

// Build the token result from a raw oauth blob, or null when it carries no
// usable access token.
function buildToken(blob, source) {
    if (!hasUsableToken(blob)) return null;
    const expiresAt = typeof blob.expiresAt === 'number' ? blob.expiresAt : null;
    return {
        ok: true,
        token: blob.accessToken,
        expiresAt,
        scopes: Array.isArray(blob.scopes) ? blob.scopes : [],
        subscriptionType: blob.subscriptionType || null,
        rateLimitTier: blob.rateLimitTier || null,
        source,
        // Advisory only -- the server is the authority on validity. A false
        // here doesn't guarantee the token works (Claude Code may have
        // rotated), and expired:true is why we fall through / re-read on 401.
        expired: expiresAt != null ? expiresAt <= Date.now() : false,
    };
}

// Choose between the file token and the Keychain token. macOS can carry TWO
// stores that disagree: the NATIVE Claude Code install keeps the live token in
// the Keychain, while the old NPM CLI wrote ~/.claude/.credentials.json. After
// the npm->native migration the file is frozen and goes stale, so it must NOT
// shadow a valid Keychain token (issue #50). Precedence:
//   1. a non-expired Keychain token wins (the native install's live store);
//   2. else a non-expired file token (Linux/Windows, or macOS opted out of the
//      Keychain, where there is no Keychain token at all);
//   3. else whichever token exists - Keychain first - so the caller can still
//      try it, 401, and prompt re-login.
function chooseToken(fileTok, kcTok) {
    if (kcTok && !kcTok.expired) return kcTok;
    if (fileTok && !fileTok.expired) return fileTok;
    return kcTok || fileTok || null;
}

// Token read. Reads BOTH stores and picks the live/valid one (see chooseToken).
// The file read is cheap and uncached; the Keychain read is null off macOS and
// 2s-TTL-cached on macOS, 60s after a timeout (pass { fresh: true } to bypass the TTL -- the 401
// re-read does). Returns:
//   { ok: true, token, expiresAt, scopes, subscriptionType, rateLimitTier,
//     source: 'file'|'keychain', expired: bool }
//   { ok: false, reason: 'ENV_OVERRIDE'|'TOKEN_BLANK'|'NO_TOKEN', detail }
function readToken(opts = {}) {
    const override = detectAuthOverride();
    if (override) {
        return { ok: false, reason: 'ENV_OVERRIDE', detail: override };
    }

    const fileBlob = readFromFile();
    const kcBlob = readFromKeychain(opts.fresh === true);
    const chosen = chooseToken(buildToken(fileBlob, 'file'), buildToken(kcBlob, 'keychain'));
    if (chosen) return chosen;
    return { ...classifyEmptyRead(fileBlob, kcBlob), ok: false, detail: getConfigDir() };
}

// Which failure a pair of raw store blobs represents once neither yielded a
// usable token. An accessToken that is an empty STRING is the failed-persist
// state (#57), which re-login reproduces. Any other store present without a
// usable token has lost its login entry (#61) - login can still fix that, so
// the offer survives. An absent or unparseable store stays plain NO_TOKEN.
function classifyEmptyRead(fileBlob, kcBlob) {
    const blank = (b) => !!b && typeof b.accessToken === 'string' && b.accessToken.trim() === '';
    const noLogin = (b) => !!b && !hasUsableToken(b);
    const pick = (test) => (test(kcBlob) && 'keychain') || (test(fileBlob) && 'file') || null;
    const blankSource = pick(blank);
    if (blankSource) return { reason: 'TOKEN_BLANK', source: blankSource };
    const noLoginSource = pick(noLogin);
    if (noLoginSource) return { reason: 'STORE_NO_LOGIN', source: noLoginSource };
    return { reason: 'NO_TOKEN' };
}

// Watch the credential FILE for changes and invoke onChange (debounced).
// Instant rotation pickup on Linux/Windows and macOS-file setups. The
// macOS Keychain can't be watched -- callers rely on the per-fetch
// re-read there. Returns a dispose function; safe to call when the file
// doesn't exist yet (watches the dir for its creation).
function watchToken(onChange) {
    const file = credentialsFilePath();
    const dir = getConfigDir();
    let timer = null;
    const fire = () => {
        if (timer) return; // debounce a burst of write events into one
        timer = setTimeout(() => {
            timer = null;
            try { onChange(); } catch { /* caller's problem, don't crash the watcher */ }
        }, 250);
    };

    const watchers = [];
    try {
        if (fs.existsSync(file)) {
            watchers.push(fs.watch(file, { persistent: false }, fire));
        }
        // Also watch the dir so we catch atomic-rename writes (the common
        // safe-write pattern replaces the inode, which a file watch misses)
        // and first-time creation.
        if (fs.existsSync(dir)) {
            watchers.push(fs.watch(dir, { persistent: false }, (_evt, name) => {
                if (!name || name === '.credentials.json') fire();
            }));
        }
    } catch {
        // fs.watch is best-effort (unsupported FS, permissions). The
        // per-fetch re-read still delivers the swap, just not instantly.
    }

    return () => {
        if (timer) clearTimeout(timer);
        for (const w of watchers) {
            try { w.close(); } catch { /* already gone */ }
        }
    };
}

// Both stores, built and unchosen. A token the server refuses is a dead end if
// the other store holds a good one we never try, which is the mirror of #50.
function readAllTokens(opts = {}) {
    if (detectAuthOverride()) return { file: null, keychain: null };
    return {
        file: buildToken(readFromFile(), 'file'),
        keychain: buildToken(readFromKeychain(opts.fresh === true), 'keychain'),
    };
}

// What the token read actually looked at. Presence, paths and service names
// only - never a token value - so it is safe in the state dump users paste
// into public issues. A config-dir mismatch between the extension host and the
// shell that ran `claude auth login` is invisible without it.
function describeStores() {
    const file = credentialsFilePath();
    const fileBlob = readFromFile();
    const stores = [{
        store: 'file',
        path: file,
        exists: fs.existsSync(file),
        hasToken: hasUsableToken(fileBlob),
        blank: !!fileBlob && !hasUsableToken(fileBlob),
    }];
    if (process.platform === 'darwin') {
        const kcBlob = readFromKeychain();
        stores.push({
            store: 'keychain',
            service: keychainServiceName(),
            hasToken: hasUsableToken(kcBlob),
            blank: !!kcBlob && !hasUsableToken(kcBlob),
        });
    }
    return {
        configDir: getConfigDir(),
        configDirFromEnv: !!process.env.CLAUDE_CONFIG_DIR,
        stores,
    };
}

module.exports = {
    readToken,
    readAllTokens,
    chooseToken,
    watchToken,
    detectAuthOverride,
    getConfigDir,
    credentialsFilePath,
    readCredentialsFile,
    oauthBlob,
    describeStores,
    hasUsableToken,
    classifyEmptyRead,
    keychainServiceName,
    KEYCHAIN_SERVICE,
};
