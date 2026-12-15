// The shared usage cache against real files in a tmp dir and a real local HTTP
// server: each account has its own entry and gate.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
const fs = require('fs');
const http = require('http');
const path = require('path');
const os = require('os');
const { cachedFetchUsage } = require('../../src/usageCache');

const MAX_AGE = 120000;
let tmpDir;
let cacheFile;
let server;
let baseUrl;
let requests;

// /usage/<label> answers a usage payload for that label, /rate-limited a 429.
function startServer() {
    return new Promise((resolve) => {
        server = http.createServer((req, res) => {
            requests.push(req.url);
            if (req.url === '/rate-limited') {
                res.statusCode = 429;
                res.end();
                return;
            }
            if (req.url === '/unavailable') {
                res.statusCode = 503;
                res.end();
                return;
            }
            const label = decodeURIComponent(req.url.replace(/^\/usage\//, ''));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ usagePercent: 10, accountInfo: { name: label } }));
        });
        server.listen(0, '127.0.0.1', () => {
            baseUrl = `http://127.0.0.1:${server.address().port}`;
            resolve();
        });
    });
}

// A usage fetch over HTTP, failing on a non-2xx as the OAuth fetcher does.
const fetchFrom = (route) => async () => {
    const res = await fetch(`${baseUrl}${route}`);
    if (!res.ok) throw new Error(`API_ERROR_${res.status}`);
    return res.json();
};

const gateFile = () => path.join(tmpDir, 'usage-fetch-gate.json');
const readGates = () => JSON.parse(fs.readFileSync(gateFile(), 'utf8'));
const readGate = (account = 'acct-a') => readGates()[account];
const writeGate = (gate, account = 'acct-a') => fs.writeFileSync(gateFile(), JSON.stringify({ ...readGates(), [account]: gate }));
const expireGate = () => writeGate({ ...readGate(), notBefore: Date.now() - 1 });
const writeEntry = (account, name, ageMs) => fs.writeFileSync(cacheFile, JSON.stringify({
    entries: { [account ?? '']: { usageData: { accountInfo: { name } }, fetchedAt: Date.now() - ageMs } },
}));

beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claudemeter-usage-cache-'));
    cacheFile = path.join(tmpDir, 'usage-cache-v2.json');
    requests = [];
    await startServer();
});

afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('cachedFetchUsage - account keying', () => {
    it('serves a fresh entry to the same account without fetching', async () => {
        await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account: 'acct-a', cacheFile });
        const res = await cachedFetchUsage(fetchFrom('/usage/A2'), MAX_AGE, { account: 'acct-a', cacheFile });
        expect(requests).toEqual(['/usage/A']);
        expect(res.fromCache).toBe(true);
        expect(res.usageData.accountInfo.name).toBe('A');
    });

    it('refetches for a different account instead of serving the fresh entry', async () => {
        await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account: 'acct-a', cacheFile });
        const res = await cachedFetchUsage(fetchFrom('/usage/B'), MAX_AGE, { account: 'acct-b', cacheFile });
        expect(requests).toEqual(['/usage/A', '/usage/B']);
        expect(res.fromCache).toBe(false);
        expect(res.usageData.accountInfo.name).toBe('B');
    });

    it('does not fall back to another account\'s entry when the fetch fails', async () => {
        await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account: 'acct-a', cacheFile });
        await expect(cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, { account: 'acct-b', cacheFile }))
            .rejects.toThrow('API_ERROR_429');
        expect(requests).toEqual(['/usage/A', '/rate-limited']);
    });

    it('keeps an entry per account, so two accounts taking turns never refetch', async () => {
        await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account: 'acct-a', cacheFile });
        await cachedFetchUsage(fetchFrom('/usage/B'), MAX_AGE, { account: 'acct-b', cacheFile });
        const a = await cachedFetchUsage(fetchFrom('/usage/A2'), MAX_AGE, { account: 'acct-a', cacheFile });
        const b = await cachedFetchUsage(fetchFrom('/usage/B2'), MAX_AGE, { account: 'acct-b', cacheFile });
        expect([a.usageData.accountInfo.name, b.usageData.accountInfo.name]).toEqual(['A', 'B']);
        expect(requests).toEqual(['/usage/A', '/usage/B']);
    });

    it('falls back to its own stale entry when another account wrote since', async () => {
        await cachedFetchUsage(fetchFrom('/usage/A'), 0, { account: 'acct-a', cacheFile });
        await cachedFetchUsage(fetchFrom('/usage/B'), 0, { account: 'acct-b', cacheFile });
        const res = await cachedFetchUsage(fetchFrom('/rate-limited'), 0, { account: 'acct-a', cacheFile });
        expect(res.usageData.accountInfo.name).toBe('A');
        expect(res.error.message).toBe('API_ERROR_429');
    });

    it.each([
        ['an untagged entry to a tagged window', null, 'acct-a'],
        ['a tagged entry to an untagged window', 'acct-a', null],
    ])('does not serve %s', async (_name, owner, account) => {
        writeEntry(owner, 'other', 0);
        const res = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account, cacheFile });
        expect(res.usageData.accountInfo.name).toBe('A');
        expect(requests).toEqual(['/usage/A']);
    });

    it('serves an untagged entry to an untagged window', async () => {
        writeEntry(null, 'none', 0);
        const res = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { cacheFile });
        expect(res.usageData.accountInfo.name).toBe('none');
        expect(requests).toEqual([]);
    });

    // Windows on 2.5.24 and earlier share usage through usage-cache.json.
    it.each([
        ['serves a fresh legacy entry for the same account', 'acct-a', 'acct-a', 0, null, 'legacy', []],
        ['serves a fresh untagged legacy entry to an untagged window', null, null, 0, null, 'legacy', []],
        ['ignores a legacy entry for another account', 'acct-b', 'acct-a', 0, null, 'A', ['/usage/A']],
        ['ignores an untagged legacy entry for a tagged window', null, 'acct-a', 0, null, 'A', ['/usage/A']],
        ['prefers the newer v2 entry over an older legacy one', 'acct-a', 'acct-a', 5000, 0, 'v2', []],
        ['prefers the newer legacy entry over an older v2 one', 'acct-a', 'acct-a', 0, 5000, 'legacy', []],
        ['refetches when the legacy entry is stale', 'acct-a', 'acct-a', MAX_AGE + 1, null, 'A', ['/usage/A']],
    ])('%s', async (_name, tag, account, legacyAge, v2Age, expected, expectedRequests) => {
        fs.writeFileSync(path.join(tmpDir, 'usage-cache.json'), JSON.stringify({
            account: tag, usageData: { accountInfo: { name: 'legacy' } }, fetchedAt: Date.now() - legacyAge,
        }));
        if (v2Age !== null) writeEntry(account, 'v2', v2Age);
        const res = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account, cacheFile });
        expect(res.usageData.accountInfo.name).toBe(expected);
        expect(requests).toEqual(expectedRequests);
    });

    it('falls back to a stale legacy entry on a 429 and never writes the legacy file', async () => {
        const legacyFile = path.join(tmpDir, 'usage-cache.json');
        const body = JSON.stringify({ account: 'acct-a', usageData: { accountInfo: { name: 'legacy' } }, fetchedAt: Date.now() - MAX_AGE - 1 });
        fs.writeFileSync(legacyFile, body);
        const res = await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, { account: 'acct-a', cacheFile });
        expect(res.usageData.accountInfo.name).toBe('legacy');
        expect(res.error.message).toBe('API_ERROR_429');
        expect(fs.readFileSync(legacyFile, 'utf8')).toBe(body);
    });

    it('drops entries older than a week when it writes', async () => {
        writeEntry('acct-old', 'old', 8 * 24 * 60 * 60 * 1000);
        await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, { account: 'acct-a', cacheFile });
        expect(Object.keys(JSON.parse(fs.readFileSync(cacheFile, 'utf8')).entries)).toEqual(['acct-a']);
    });
});

describe('cachedFetchUsage - failure gate', () => {
    const opts = () => ({ account: 'acct-a', cacheFile });
    const writeStale = () => writeEntry('acct-a', 'stale', MAX_AGE * 2);

    it.each(['/rate-limited', '/unavailable'])('%s holds every later call off the endpoint', async (route) => {
        await expect(cachedFetchUsage(fetchFrom(route), MAX_AGE, opts())).rejects.toThrow(/API_ERROR_(429|503)/);
        const held = cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts());
        await expect(held).rejects.toMatchObject({ held: true });
        expect(requests).toEqual([route]);
    });

    it('serves the stale entry while held', async () => {
        writeStale();
        await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, opts());
        const res = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts());
        expect(res.usageData.accountInfo.name).toBe('stale');
        expect(res.error.held).toBe(true);
        expect(res.error.retryAt).toBeGreaterThan(Date.now());
        expect(requests).toEqual(['/rate-limited']);
    });

    it('doubles the hold per failure in a row and clears on success', async () => {
        writeStale();
        await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, opts());
        const first = readGate();
        expect(first.streak).toBe(1);
        expireGate();
        await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, opts());
        const second = readGate();
        expect(second.streak).toBe(2);
        expect(second.notBefore - Date.now()).toBeGreaterThan(MAX_AGE * 1.5);
        expireGate();
        const ok = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts());
        expect(ok.fromCache).toBe(false);
        expect(fs.existsSync(gateFile())).toBe(false);
    });

    it.each([
        ['a Retry-After longer than the backoff sets the hold', 1200, 1100 * 1000, 1200 * 1000],
        ['the hold is capped at 30 min', 7200, 1790 * 1000, 1800 * 1000],
    ])('%s', async (_name, retryAfterSeconds, min, max) => {
        const err = Object.assign(new Error('API_ERROR_429'), { retryAfterSeconds });
        await expect(cachedFetchUsage(async () => { throw err; }, MAX_AGE, opts())).rejects.toBe(err);
        const hold = readGate().notBefore - Date.now();
        expect(hold).toBeGreaterThan(min);
        expect(hold).toBeLessThanOrEqual(max);
    });

    it('a streak whose hold ended long ago starts again', async () => {
        fs.writeFileSync(gateFile(), JSON.stringify({ 'acct-a': { notBefore: Date.now() - 60 * 60 * 1000, streak: 6 } }));
        await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, opts()).catch(() => {});
        expect(readGate().streak).toBe(1);
    });

    it('a gate further ahead than the cap is ignored', async () => {
        fs.writeFileSync(gateFile(), JSON.stringify({ 'acct-a': { notBefore: Date.now() + 24 * 60 * 60 * 1000, streak: 1 } }));
        const res = await cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts());
        expect(res.fromCache).toBe(false);
    });

    it('a timeout is not held', async () => {
        await expect(cachedFetchUsage(async () => { throw new Error('FETCH_TIMEOUT'); }, MAX_AGE, opts()))
            .rejects.toThrow('FETCH_TIMEOUT');
        expect(fs.existsSync(gateFile())).toBe(false);
    });

    it('does not hold a window on another account', async () => {
        await cachedFetchUsage(fetchFrom('/rate-limited'), MAX_AGE, opts()).catch(() => {});
        const res = await cachedFetchUsage(fetchFrom('/usage/B'), MAX_AGE, { account: 'acct-b', cacheFile });
        expect(res.usageData.accountInfo.name).toBe('B');
        expect(readGate('acct-a').streak).toBe(1);
    });

    it('two windows at once make one request', async () => {
        const [a, b] = await Promise.all([
            cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts()),
            cachedFetchUsage(fetchFrom('/usage/A'), MAX_AGE, opts()),
        ]);
        expect([a.usageData.accountInfo.name, b.usageData.accountInfo.name]).toEqual(['A', 'A']);
        expect(requests).toEqual(['/usage/A']);
    });
});
