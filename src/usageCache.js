// Project:   Claudemeter
// File:      usageCache.js
// Purpose:   Shared web-usage cache across VS Code windows, one entry per account.
// Language:  JavaScript (CommonJS)
//
// Web usage (session / weekly / opus / sonnet / credits) is identical for every
// VS Code window on the same account. Without coordination, N windows each fetch
// api.anthropic.com/api/oauth/usage on startup + every refresh, which wastes
// requests and trips Anthropic's rate limit (HTTP 429) - the fetch then throws
// and the gauges blank.
//
// This coordinates them through a small on-disk cache in the config dir:
//   - a window uses its account's entry if it's younger than maxAge (no network call),
//   - otherwise it fetches, but under a file lock so concurrent windows
//     serialise instead of bursting the endpoint (the classic thundering herd),
//   - on a fetch error (429 / timeout) it serves its account's last-known value so
//     the gauges keep showing rather than vanishing,
//   - each account has its own entry, so windows on two accounts never evict
//     each other's entry or read the other's numbers,
//   - a 429 or 5xx holds every window on that account off the endpoint,
//     doubling per failure in a row up to 30 min.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

const fs = require('fs').promises;
const path = require('path');
const { PATHS } = require('./utils');
const { acquireFileLock, releaseFileLock, atomicWriteJson } = require('./sessionTracker');
const { upgradeCachedUsage } = require('./apiSchema');

const CACHE_FILE = path.join(PATHS.CONFIG_DIR, 'usage-cache-v2.json');
// Read, never written: writing it would bring back the slot that flips between accounts.
const LEGACY_NAME = 'usage-cache.json';
const GATE_NAME = 'usage-fetch-gate.json';
const MAX_HOLD_MS = 30 * 60 * 1000;
const ENTRY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const keyOf = (account) => account ?? '';

async function readJson(file) {
    try {
        const json = JSON.parse(await fs.readFile(file, 'utf8'));
        return json && typeof json === 'object' ? json : null;
    } catch {
        return null; // missing / unreadable / malformed
    }
}

// Windows still on 2.5.24 or earlier write the single-entry file, tagged with one account or none.
async function readLegacyEntry(cacheFile, account) {
    const legacy = await readJson(path.join(path.dirname(cacheFile), LEGACY_NAME));
    if ((legacy?.account ?? null) !== (account ?? null)) return null;
    return legacy;
}

// The cache may have been written by a different resident claudemeter version,
// so derived fields the writer never stored are recomputed on the way out.
async function readEntry(cacheFile, account) {
    const entry = (await readJson(cacheFile))?.entries?.[keyOf(account)];
    const legacy = await readLegacyEntry(cacheFile, account);
    const usable = [entry, legacy].filter((e) => e?.usageData && typeof e.fetchedAt === 'number');
    if (!usable.length) return null;
    const newest = usable.reduce((a, b) => (b.fetchedAt > a.fetchedAt ? b : a));
    upgradeCachedUsage(newest.usageData);
    return newest;
}

async function writeEntry(cacheFile, account, usageData) {
    const now = Date.now();
    const entries = { ...(await readJson(cacheFile))?.entries };
    for (const [key, e] of Object.entries(entries)) {
        if (!(now - e?.fetchedAt < ENTRY_TTL_MS)) delete entries[key];
    }
    entries[keyOf(account)] = { usageData, fetchedAt: now };
    await atomicWriteJson(cacheFile, { entries });
}

function isFresh(entry, maxAgeMs) {
    return !!entry
        && typeof entry.fetchedAt === 'number'
        && (Date.now() - entry.fetchedAt) < maxAgeMs;
}

// A gate past MAX_HOLD_MS ahead came from a clock that has since moved back.
async function readGate(gateFile, account) {
    const gate = (await readJson(gateFile))?.[keyOf(account)];
    if (!gate || typeof gate.notBefore !== 'number') return null;
    return gate.notBefore - Date.now() > MAX_HOLD_MS ? null : gate;
}

async function writeGate(gateFile, account, gate) {
    const gates = { ...(await readJson(gateFile)) };
    if (gate) gates[keyOf(account)] = gate;
    else delete gates[keyOf(account)];
    for (const [key, g] of Object.entries(gates)) {
        if (!(Date.now() - g?.notBefore < MAX_HOLD_MS)) delete gates[key];
    }
    try {
        if (Object.keys(gates).length) await atomicWriteJson(gateFile, gates);
        else await fs.unlink(gateFile);
    } catch { /* a lost gate costs one extra request */ }
}

// A timeout or a dropped network is not held.
function isHoldable(err) {
    return /^API_ERROR_(429|5\d\d)$/.test(err?.message || '');
}

function heldError(gate) {
    const err = new Error(gate.error || 'API_ERROR_429');
    err.retryAt = gate.notBefore;
    err.held = true;
    return err;
}

// A streak whose hold ended over MAX_HOLD_MS ago starts again from one.
async function recordFailure(gateFile, account, prior, err, baseMs) {
    const live = prior && Date.now() - prior.notBefore < MAX_HOLD_MS;
    const streak = (live ? prior.streak || 0 : 0) + 1;
    const backoff = baseMs * 2 ** (streak - 1);
    const holdMs = Math.min(Math.max(backoff, (err.retryAfterSeconds || 0) * 1000), MAX_HOLD_MS);
    const gate = { notBefore: Date.now() + holdMs, streak, error: err.message };
    await writeGate(gateFile, account, gate);
    err.retryAt = gate.notBefore;
}

// Return the freshest available usage: the cache if it's younger than maxAgeMs,
// otherwise a fresh fetch (written back to the cache). Serialised via a lock so
// concurrent windows make at most one network call per maxAgeMs. Throws only
// when there is no data at all (fetch failed AND no cache to fall back on).
//
// account is the identity the entry is keyed by (accountUuid, else the org
// uuid); null shares an entry only with other windows that also have none.
async function cachedFetchUsage(fetchFn, maxAgeMs, { account = null, cacheFile = CACHE_FILE, log = null } = {}) {
    const gateFile = path.join(path.dirname(cacheFile), GATE_NAME);
    const cached = await readEntry(cacheFile, account);
    if (isFresh(cached, maxAgeMs)) {
        return { usageData: cached.usageData, fromCache: true };
    }

    // Held: serve what there is without spending a request.
    const held = (gate, stale) => {
        const err = heldError(gate);
        if (stale) return { usageData: stale.usageData, fromCache: true, error: err };
        throw err;
    };
    const gate = await readGate(gateFile, account);
    if (gate && Date.now() < gate.notBefore) return held(gate, cached);

    let lock;
    try {
        lock = await acquireFileLock(cacheFile, { timeoutMs: 20000 });
    } catch (lockErr) {
        // Another window is holding the lock (slow fetch). Serve stale rather
        // than block or blank; the holder will refresh the cache shortly.
        if (cached) return { usageData: cached.usageData, fromCache: true, error: lockErr };
        throw lockErr;
    }
    try {
        // Another window may have refreshed the cache while we waited on the lock.
        const again = await readEntry(cacheFile, account);
        if (isFresh(again, maxAgeMs)) {
            return { usageData: again.usageData, fromCache: true };
        }
        // The window that held the lock before this one may have just been refused.
        const gateNow = await readGate(gateFile, account);
        if (gateNow && Date.now() < gateNow.notBefore) return held(gateNow, again || cached);

        try {
            const usageData = await fetchFn();
            await writeEntry(cacheFile, account, usageData);
            if (gateNow) await writeGate(gateFile, account, null);
            return { usageData, fromCache: false };
        } catch (err) {
            if (err && isHoldable(err)) {
                await recordFailure(gateFile, account, gateNow, err, maxAgeMs);
                log?.(`Usage fetch ${err.message}: holding this account until ${new Date(err.retryAt).toISOString()}`);
            }
            // Auth-absence (token gone / API-key override) must NOT be masked
            // by stale usage - the user is logged out and should see that, not
            // yesterday's numbers. The fetch layer marks those errors; re-throw
            // so the caller shows the not-logged-in state.
            if (err && err.bypassCache) throw err;
            // 429 / timeout / network: serve the last-known value if we have one
            // so the gauges don't blank. Only surface the error when there's
            // nothing cached at all.
            const stale = again || cached;
            if (stale) return { usageData: stale.usageData, fromCache: true, error: err };
            throw err;
        }
    } finally {
        await releaseFileLock(lock);
    }
}

module.exports = { cachedFetchUsage, CACHE_FILE };
