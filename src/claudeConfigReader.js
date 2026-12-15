// Project:   Claudemeter
// File:      claudeConfigReader.js
// Purpose:   Read ~/.claude.json and the ~/.claude/sessions JSON files for account identity,
//            1M context eligibility, and live Claude Code session mapping.
// Language:  JavaScript (CommonJS)
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

// organizationUuid is not reliably present in ~/.claude/.credentials.json, so
// the authoritative account identity lives in ~/.claude.json under oauthAccount,
// and extended-context eligibility lives under s1mAccessCache keyed by org UUID.
// (credentialsReader.js still reads subscriptionType from .credentials.json as a
// local plan fallback - see resolveTokenLimit.)
//
// This module isolates all reads of Claude Code's own state so the rest of
// claudemeter has a single, well-typed view of "who is Claude Code logged in as
// right now, and what is that account entitled to?".

const fs = require('fs');
const path = require('path');
const os = require('os');

const { getConfigDir } = require('./tokenSource');
const { pathsEqual } = require('./projectDir');

// Resolved per-call (not at module load) so CLAUDE_CONFIG_DIR is honoured
// without re-importing.
function getHomeDir() {
    return os.homedir();
}

// Mirrors Claude Code's own resolution: a `.config.json` inside the config dir
// wins where it exists, else `.claude.json` under CLAUDE_CONFIG_DIR, else under
// the home dir. The fallback's base is the raw env var, NOT the config dir, so
// the default case stays at ~/.claude.json rather than ~/.claude/.claude.json.
function getClaudeConfigPath() {
    const modern = path.join(getConfigDir(), '.config.json');
    if (fs.existsSync(modern)) return modern;
    return path.join(process.env.CLAUDE_CONFIG_DIR || getHomeDir(), '.claude.json');
}

// Sessions live inside the config dir, so they move with it.
function getClaudeSessionsDir() {
    return path.join(getConfigDir(), 'sessions');
}

// Last good parse, keyed on path + mtime + size. Claude Code grows this file
// and every refresh reads it several times, so an unchanged file costs one stat.
let configMemo = null;

// Read and parse ~/.claude.json, or null when it is missing or has never
// parsed. A failed parse returns the last good one, since a read can land
// mid-write.
function readClaudeConfig() {
    let configPath = null;
    try {
        configPath = getClaudeConfigPath();
        const stat = fs.statSync(configPath, { throwIfNoEntry: false });
        if (!stat) return null;
        const key = `${configPath}|${stat.mtimeMs}|${stat.size}`;
        if (configMemo && configMemo.key === key) return configMemo.config;
        const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        configMemo = { path: configPath, key, config };
        return config;
    } catch (error) {
        return configMemo && configMemo.path === configPath ? configMemo.config : null;
    }
}

// Return the identity of the currently logged-in Claude Code account, or null.
// Shape:
//   {
//     accountUuid,       // stable per-Anthropic-account (primary key)
//     organizationUuid,  // stable per-org (including personal orgs)
//     emailAddress,
//     displayName,
//     organizationName,
//     organizationRole,
//     organizationType,          // verbatim plan token, e.g. "claude_max" (#51)
//     organizationRateLimitTier, // verbatim tier, e.g. "default_claude_max_20x" (#51)
//     billingType,
//     hasExtraUsageEnabled,      // usage credits on; null when the field is absent
//     hasAvailableSubscription,
//     hasOpusPlanDefault,
//   }
function getOAuthAccount() {
    const config = readClaudeConfig();
    if (!config) return null;

    const oauth = config.oauthAccount;
    if (!oauth || typeof oauth !== 'object') return null;

    return {
        accountUuid: oauth.accountUuid || null,
        organizationUuid: oauth.organizationUuid || null,
        emailAddress: oauth.emailAddress || null,
        displayName: oauth.displayName || null,
        organizationName: oauth.organizationName || null,
        organizationRole: oauth.organizationRole || null,
        // Current Claude Code builds write the plan capability token and rate
        // limit tier here verbatim - the ONLY local plan signal on macOS,
        // where .credentials.json does not exist (tokens live in the
        // Keychain) and s1mAccessCache is no longer written (#51).
        organizationType: oauth.organizationType || null,
        organizationRateLimitTier: oauth.organizationRateLimitTier || null,
        billingType: oauth.billingType || null,
        // Tri-state: an absent field means "unknown", which the context-window
        // rules treat as "do not apply the credits caveat". Coercing it to
        // false would withhold 1M from a Pro account on Opus.
        hasExtraUsageEnabled: typeof oauth.hasExtraUsageEnabled === 'boolean'
            ? oauth.hasExtraUsageEnabled
            : null,
        hasAvailableSubscription: config.hasAvailableSubscription === true,
        hasOpusPlanDefault: config.hasOpusPlanDefault === true,
    };
}

// Check whether the currently logged-in org has 1M ("s1m") context access
// according to Claude Code's own eligibility cache.
// Returns:
//   true  - eligible (hasAccess === true)
//   false - known-ineligible (hasAccess === false)
//   null  - unknown (no cache entry for this org, or file missing)
//
// Claude Code refreshes this cache during its own eligibility checks, so
// the value reflects Anthropic's current decision at the moment Claude Code
// last checked. Callers should treat null as "no signal" and fall back to
// other detection paths.
function hasMaxContextAccess() {
    const config = readClaudeConfig();
    if (!config) return null;

    const oauth = config.oauthAccount;
    const orgUuid = oauth?.organizationUuid;
    if (!orgUuid) return null;

    const cache = config.s1mAccessCache;
    if (!cache || typeof cache !== 'object') return null;

    const entry = cache[orgUuid];
    if (!entry || typeof entry !== 'object') return null;

    return entry.hasAccess === true;
}

// Read the ~/.claude/sessions JSON files - each represents one live Claude Code
// process and contains {pid, sessionId, cwd, startedAt, kind, entrypoint}.
// Returns an array of session records, possibly empty.
//
// Stale files (process no longer running) are returned as-is; callers can
// filter by startedAt if needed. We deliberately do NOT check PID liveness
// here to keep this function side-effect-free and fast.
function getLiveSessions() {
    try {
        const sessionsDir = getClaudeSessionsDir();
        if (!fs.existsSync(sessionsDir)) return [];
        const files = fs.readdirSync(sessionsDir)
            .filter(name => name.endsWith('.json'));

        const sessions = [];
        for (const name of files) {
            try {
                const full = path.join(sessionsDir, name);
                const raw = fs.readFileSync(full, 'utf-8');
                const data = JSON.parse(raw);
                if (data && data.sessionId && data.cwd) {
                    sessions.push(data);
                }
            } catch {
                continue;
            }
        }
        return sessions;
    } catch {
        return [];
    }
}

// Find the live Claude Code session whose cwd matches the given workspace
// path. When multiple sessions share a cwd (rare - two Claude Code processes
// in the same workspace), returns the most recently started one.
// Returns null if no match.
function findSessionForWorkspace(workspacePath) {
    if (!workspacePath) return null;
    const sessions = getLiveSessions()
        .filter(s => typeof s.cwd === 'string' && pathsEqual(s.cwd, workspacePath))
        .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    return sessions[0] || null;
}

module.exports = {
    getClaudeConfigPath,
    getClaudeSessionsDir,
    readClaudeConfig,
    getOAuthAccount,
    hasMaxContextAccess,
    getLiveSessions,
    findSessionForWorkspace,
};
