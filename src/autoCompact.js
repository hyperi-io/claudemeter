// Project:   Claudemeter
// File:      autoCompact.js
// Purpose:   Resolve the auto-compact window Claude Code applies to a session.
// Language:  JavaScript (CommonJS)
//
// Rules from code.claude.com/docs/en/model-config "Context window and
// auto-compaction":
//   - CLAUDE_CODE_AUTO_COMPACT_WINDOW beats every settings file.
//   - Settings files apply in precedence order: managed, local, project, user.
//     Within one file modelSettings[model].autoCompactWindow beats the top-level key.
//   - `auto` is 400K on native-1M models (Fable, Sonnet 5+, Haiku 5.5+, Opus
//     4.7+) from Claude Code v2.1.334, else the model's window.
//   - CLAUDE_AUTOCOMPACT_PCT_OVERRIDE makes that default 1M and fires at a
//     percentage of the window, never later than the reserve-based trigger.
//   - Every window is capped at the model's context window.
//   - CLAUDE_CODE_DISABLE_1M_CONTEXT holds every model to a 200K window.
// The --autocompact launch flag is invisible from here.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

const fs = require('fs');
const path = require('path');
const { getConfigDir } = require('./tokenSource');
const { STANDARD_LIMIT } = require('./contextWindowResolver');
const { parseModelId, modelAtLeast } = require('./modelContextWindows');

const MIN_WINDOW = 100_000;
const AUTO_NATIVE_WINDOW = 400_000;
const FULL_1M = 1_000_000;
const AUTO_400K_SINCE = [2, 1, 334];
const MAX_SETTINGS_BYTES = 1024 * 1024;

// Families whose `auto` window is 400K, with the first version that qualifies.
const NATIVE_1M_MIN_VERSION = { fable: 5, sonnet: 5, haiku: 5.5, opus: 4.7 };

const WINDOW_VAR = 'CLAUDE_CODE_AUTO_COMPACT_WINDOW';
const PCT_VAR = 'CLAUDE_AUTOCOMPACT_PCT_OVERRIDE';
const DISABLE_1M_VAR = 'CLAUDE_CODE_DISABLE_1M_CONTEXT';

function managedSettingsPath(platform = process.platform) {
    if (platform === 'darwin') return '/Library/Application Support/ClaudeCode/managed-settings.json';
    if (platform === 'win32') return 'C:\\Program Files\\ClaudeCode\\managed-settings.json';
    return '/etc/claude-code/managed-settings.json';
}

// Highest precedence first.
function settingsPaths({ workspacePath = null, configDir = null, platform } = {}) {
    const userDir = configDir || getConfigDir();
    const paths = [managedSettingsPath(platform)];
    if (workspacePath) {
        paths.push(path.join(workspacePath, '.claude', 'settings.local.json'));
        paths.push(path.join(workspacePath, '.claude', 'settings.json'));
    }
    paths.push(path.join(userDir, 'settings.json'));
    return paths;
}

const fileCache = new Map();

// Parsed JSON, re-read when the mtime or size moves. A repo's .claude/ is
// untrusted, so anything but a regular file under 1 MiB reads as null.
// A malformed read is not cached, so a torn mid-write read is retried.
function readSettingsFile(file) {
    let stat;
    try {
        stat = fs.statSync(file);
    } catch {
        fileCache.delete(file);
        return null;
    }
    if (!stat.isFile() || stat.size > MAX_SETTINGS_BYTES) return null;
    const key = `${stat.mtimeMs}:${stat.size}`;
    const hit = fileCache.get(file);
    if (hit && hit.key === key) return hit.json;
    try {
        const json = JSON.parse(fs.readFileSync(file, 'utf8'));
        fileCache.set(file, { key, json });
        return json;
    } catch {
        fileCache.delete(file);
        return null;
    }
}

// A token count from a number or a `200k` / `1M` string. `bareThousands` reads
// 100-1000 as thousands, the way the command and settings take it, where the
// env var reads a bare number as tokens. Returns null when unusable.
function parseWindow(value, { bareThousands = true } = {}) {
    if (value == null) return null;
    let n;
    let unit = '';
    if (typeof value === 'number') {
        n = value;
    } else if (typeof value === 'string') {
        const m = value.trim().match(/^(\d+(?:\.\d+)?)\s*([kKmM]?)$/);
        if (!m) return null;
        n = parseFloat(m[1]);
        unit = m[2].toLowerCase();
    } else {
        return null;
    }
    if (unit) n *= unit === 'k' ? 1_000 : 1_000_000;
    else if (bareThousands && n >= 100 && n <= 1000) n *= 1_000;
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.max(MIN_WINDOW, Math.round(n));
}

function parsePct(value) {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 1 && n <= 100 ? n : null;
}

// claude-opus-5-5-20260301[1m] -> claude-opus-5-5, the key modelSettings uses.
function canonicalModel(modelId) {
    if (!modelId || typeof modelId !== 'string') return null;
    return modelId.replace(/\[[^\]]*\]$/, '').replace(/-\d{8}$/, '');
}

function isNative1M(modelId) {
    const parsed = parseModelId(canonicalModel(modelId));
    if (!parsed) return false;
    const min = NATIVE_1M_MIN_VERSION[parsed.family];
    return min !== undefined && modelAtLeast(parsed, min);
}

// Unknown version counts as current: the 400K default is the common case.
function versionAtLeast(version, floor) {
    if (!version || typeof version !== 'string') return true;
    const parts = version.split('.').map(p => parseInt(p, 10));
    for (let i = 0; i < floor.length; i++) {
        const v = Number.isFinite(parts[i]) ? parts[i] : 0;
        if (v !== floor[i]) return v > floor[i];
    }
    return true;
}

// First value of `name` across settings `env` blocks, then the process env.
function envValue(name, files, env) {
    for (const json of files) {
        const v = json?.env?.[name];
        if (v !== undefined && v !== null && v !== '') return String(v);
    }
    const v = env[name];
    return v === undefined || v === '' ? null : v;
}

// The window the settings files ask for: a token count, 'auto', or null when none sets it.
function settingsWindow(files, model) {
    for (const json of files) {
        if (!json || typeof json !== 'object') continue;
        const perModel = model ? json.modelSettings?.[model]?.autoCompactWindow : undefined;
        for (const raw of [perModel, json.autoCompactWindow]) {
            if (raw === undefined || raw === null) continue;
            const source = raw === perModel ? 'modelSettings' : 'settings';
            if (raw === 'auto') return { value: 'auto', source };
            const n = parseWindow(raw);
            if (n) return { value: n, source };
        }
    }
    return null;
}

/**
 * Resolve the session's auto-compact window.
 *
 * @param {object} opts
 * @param {string|null} opts.modelId - model from the transcript
 * @param {number} opts.contextWindow - the model's context window in tokens
 * @param {string|null} [opts.ccVersion] - Claude Code version from the transcript
 * @param {string|null} [opts.workspacePath] - for the project settings files
 * @param {object} [opts.env] - environment, defaults to process.env
 * @param {string[]} [opts.paths] - settings files, highest precedence first
 * @returns {{window: number, pct: number|null, source: string, contextWindow: number,
 *   disable1M: boolean}} contextWindow is the input, held to 200K when 1M is disabled
 */
function resolveAutoCompactWindow(opts = {}) {
    const {
        modelId = null,
        ccVersion = null,
        workspacePath = null,
        env = process.env,
        paths = settingsPaths({ workspacePath }),
    } = opts;
    const files = paths.map(readSettingsFile);
    const disable1M = /^(1|true|yes|on)$/i.test(envValue(DISABLE_1M_VAR, files, env) || '');
    const contextWindow = disable1M ? Math.min(opts.contextWindow, STANDARD_LIMIT) : opts.contextWindow;
    const pct = parsePct(envValue(PCT_VAR, files, env));
    const result = (window, source) => ({
        window: Math.min(window, contextWindow), pct, source, contextWindow, disable1M,
    });

    const fromEnv = parseWindow(envValue(WINDOW_VAR, files, env), { bareThousands: false });
    if (fromEnv) return result(fromEnv, 'env');

    const set = settingsWindow(files, canonicalModel(modelId));
    if (set && set.value !== 'auto') return result(set.value, set.source);

    const native = isNative1M(modelId) && contextWindow >= FULL_1M;
    if (native && pct === null && versionAtLeast(ccVersion, AUTO_400K_SINCE)) {
        return result(AUTO_NATIVE_WINDOW, 'auto');
    }
    return result(contextWindow, native ? 'auto-1m' : 'model');
}

module.exports = {
    resolveAutoCompactWindow,
    AUTO_NATIVE_WINDOW,
    parseWindow,
    canonicalModel,
    isNative1M,
    versionAtLeast,
    settingsPaths,
};
