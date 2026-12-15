#!/usr/bin/env node
/**
 * dev-token.js - test helper for claudemeter's not-logged-in flow.
 *
 * Claudemeter reads the Claude Code OAuth token from the shared store (macOS
 * Keychain "Claude Code-credentials", suffixed per config dir when
 * CLAUDE_CONFIG_DIR is set, else $CLAUDE_CONFIG_DIR/.credentials.json).
 * To test claudemeter from a "not logged in yet" position you need that token
 * temporarily gone. This stashes it aside (reversibly) so claudemeter shows the
 * not-logged-in state, you exercise the login flow, then you restore it.
 *
 *   node scripts/dev-token.js status    # is a token present? is one stashed?
 *   node scripts/dev-token.js stash     # back up + remove -> not-logged-in
 *   node scripts/dev-token.js restore    # put the stashed token back (--force replaces a newer login)
 *
 * npm run token:status | token:stash | token:restore
 *
 * WARNING: `stash` also logs Claude Code (CLI + extension) out, since they share
 * the same store. Run it when you're NOT mid Claude Code work. To get back in you
 * can either `restore`, or just `claude auth login` (which is the flow you're
 * testing anyway - claudemeter should pick the new token up automatically).
 *
 * The Keychain copy stays inside the Keychain (a parallel stash service), so the
 * token is never written to a plaintext file. File-store setups move the file to
 * a sibling `.claudemeter-stash` with its permissions preserved.
 *
 * Both `stash` and `restore` also clear claudemeter's own usage cache. That
 * cache serves the last-known web usage on a fetch failure (anti-429
 * resilience), so without clearing it the gauges keep showing the old numbers
 * after a stash and the not-logged-in state never appears. Clearing it makes
 * the state flip on the next refresh instead of needing a window reload.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
// vscode-free, so the store paths and the Keychain service name are the ones
// the extension itself derives.
const { keychainServiceName, getConfigDir, credentialsFilePath } = require('../src/tokenSource');

const isMac = process.platform === 'darwin';

function service() {
    return keychainServiceName();
}
function stashService() {
    return `${service()}-claudemeter-stash`;
}
function configDir() {
    return getConfigDir();
}
function credFile() {
    return credentialsFilePath();
}
function stashFile() {
    return credFile() + '.claudemeter-stash';
}

// Copy of getClaudemeterConfigDir() in src/utils.js, which can't load outside VS Code.
function claudemeterConfigDir() {
    if (process.platform === 'win32') {
        return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'claudemeter');
    }
    if (isMac) {
        return path.join(os.homedir(), 'Library', 'Application Support', 'claudemeter');
    }
    return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'claudemeter');
}
function usageCacheFiles() {
    return ['usage-cache-v2.json', 'usage-cache.json', 'usage-fetch-gate.json'].map(f => path.join(claudemeterConfigDir(), f));
}

// Drop the shared usage cache so the next fetch is forced live instead of
// serving the pre-stash numbers. Returns true if a cache was actually removed.
function clearUsageCache() {
    const found = usageCacheFiles().filter(f => fs.existsSync(f));
    for (const f of found) fs.rmSync(f);
    return found.length > 0;
}

// --- Keychain helpers (macOS) ------------------------------------------------
function kcRead(service) {
    try {
        // `security -w` ends the secret with a newline that is not part of it.
        return execFileSync('security', ['find-generic-password', '-s', service, '-w'],
            { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\n$/, '');
    } catch {
        return null; // not present
    }
}
function kcAccount(service) {
    try {
        const out = execFileSync('security', ['find-generic-password', '-s', service],
            { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
        const m = out.match(/"acct"<blob>="([^"]*)"/);
        return m ? m[1] : os.userInfo().username;
    } catch {
        return os.userInfo().username;
    }
}
// `security -i` reads each command as one line into a 4096-byte buffer and runs
// any overflow as a separate command, so a longer line is refused, not sent.
const SECURITY_MAX_LINE = 4094;

// The add-generic-password command for `security -i`. The secret goes as hex (-X)
// on stdin, never in argv where ps shows it. Names are double-quoted, so a quote,
// backslash or line break in one is refused rather than escaped.
function kcWriteCommand(serviceName, account, secret) {
    for (const value of [serviceName, account]) {
        if (/["\\\r\n]/.test(value)) {
            throw new Error('Keychain service or account name has a character security -i cannot take');
        }
    }
    const hex = Buffer.from(secret, 'utf8').toString('hex');
    const line = `add-generic-password -U -s "${serviceName}" -a "${account}" -X ${hex}`;
    if (line.length > SECURITY_MAX_LINE) throw new Error('Keychain secret too long for security -i');
    return `${line}\n`;
}
function kcWrite(serviceName, account, secret) {
    execFileSync('security', ['-i'], {
        input: kcWriteCommand(serviceName, account, secret),
        stdio: ['pipe', 'ignore', 'ignore'],
    });
}
function kcDelete(service) {
    try {
        execFileSync('security', ['delete-generic-password', '-s', service], { stdio: 'ignore' });
        return true;
    } catch {
        return false;
    }
}

// --- state -------------------------------------------------------------------
function state() {
    return {
        file: fs.existsSync(credFile()),
        fileStash: fs.existsSync(stashFile()),
        keychain: isMac ? kcRead(service()) !== null : false,
        keychainStash: isMac ? kcRead(stashService()) !== null : false,
    };
}

function cmdStatus() {
    const s = state();
    console.log(`config dir     : ${configDir()}`);
    console.log(`token (file)   : ${s.file ? 'present' : '-'}   ${credFile()}`);
    if (isMac) console.log(`token (keychain): ${s.keychain ? 'present' : '-'}   service "${service()}"`);
    console.log(`stashed (file) : ${s.fileStash ? 'yes' : '-'}`);
    if (isMac) console.log(`stashed (keychn): ${s.keychainStash ? 'yes' : '-'}`);
    const [cacheFile] = usageCacheFiles();
    console.log(`usage cache    : ${fs.existsSync(cacheFile) ? 'present' : '-'}   ${cacheFile}`);
    const loggedIn = s.file || s.keychain;
    console.log(`\nclaudemeter sees: ${loggedIn ? 'LOGGED IN' : 'NOT logged in'}`);
}

function cmdStash() {
    const s = state();
    if (s.fileStash || s.keychainStash) {
        console.error('A stash already exists. `restore` it first (or it will be overwritten).');
        process.exit(1);
    }
    if (!s.file && !s.keychain) {
        console.log('No token present - already in the not-logged-in state. Nothing to stash.');
        return;
    }
    if (s.file) {
        fs.renameSync(credFile(), stashFile());
        console.log(`Stashed file token -> ${stashFile()}`);
    }
    if (s.keychain) {
        const secret = kcRead(service());
        kcWrite(stashService(), kcAccount(service()), secret);
        kcDelete(service());
        console.log(`Stashed Keychain token -> service "${stashService()}"`);
    }
    if (clearUsageCache()) {
        console.log('Cleared claudemeter usage cache (gauges drop to not-logged-in on next refresh).');
    }
    console.log('\nClaude Code + claudemeter are now logged out.');
    console.log('Test claudemeter, then `npm run token:restore` (or `claude auth login`).');
}

// A login made since the stash is newer than it, so restore keeps that login
// and leaves the stash unless --force is given.
function restoreBlockers(s, force) {
    if (force) return [];
    const blockers = [];
    if (s.fileStash && s.file) blockers.push(`file token ${credFile()}`);
    if (s.keychainStash && s.keychain) blockers.push(`Keychain service "${service()}"`);
    return blockers;
}

function cmdRestore(force = false) {
    const s = state();
    if (!s.fileStash && !s.keychainStash) {
        console.log('Nothing stashed. (If you ran `claude auth login`, you are already logged in.)');
        return;
    }
    const blockers = restoreBlockers(s, force);
    if (blockers.length) {
        console.error(`A login made since the stash is in place (${blockers.join(', ')}). Kept it and the stash.`);
        console.error('Run `node scripts/dev-token.js restore --force` to replace it with the stashed token.');
        process.exit(1);
    }
    if (s.fileStash) {
        if (fs.existsSync(credFile())) fs.rmSync(credFile());
        fs.renameSync(stashFile(), credFile());
        console.log(`Restored file token <- ${path.basename(stashFile())}`);
    }
    if (s.keychainStash) {
        const secret = kcRead(stashService());
        kcWrite(service(), kcAccount(stashService()), secret);
        kcDelete(stashService());
        console.log(`Restored Keychain token <- service "${stashService()}"`);
    }
    if (clearUsageCache()) {
        console.log('Cleared claudemeter usage cache (fresh fetch on next refresh).');
    }
    console.log('\nToken restored. Claude Code + claudemeter are logged in again.');
}

function main() {
    const cmd = process.argv[2] || 'status';
    const force = process.argv.includes('--force');
    ({ status: cmdStatus, stash: cmdStash, restore: () => cmdRestore(force) }[cmd] || (() => {
        console.error(`Unknown command "${cmd}". Use: status | stash | restore [--force]`);
        process.exit(1);
    }))();
}

if (require.main === module) main();

module.exports = { kcWriteCommand, restoreBlockers, service, stashService, SECURITY_MAX_LINE };
