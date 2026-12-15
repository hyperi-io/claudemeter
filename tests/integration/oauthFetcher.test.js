// The OAuth GET against a real local HTTP server: status mapping, Retry-After,
// redirects and a body that stalls after its headers.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
const http = require('http');
const { getJson, retryAfterSeconds, deriveCreditsArgs } = require('../../src/oauthFetcher');

let server;
let base;
const seen = [];

beforeAll(async () => {
    server = http.createServer((req, res) => {
        seen.push(req.headers.authorization);
        const [, route, arg, retry] = req.url.split('/');
        if (route === 'ok') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ five_hour: null }));
        } else if (route === 'status') {
            if (retry) res.setHeader('Retry-After', retry);
            res.statusCode = Number(arg);
            res.end();
        } else if (route === 'redirect') {
            res.statusCode = 302;
            res.setHeader('Location', '/ok');
            res.end();
        } else if (route === 'stall') {
            res.setHeader('Content-Type', 'application/json');
            res.write('{"five_hour":');
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
});

describe('getJson', () => {
    it('returns the body and sends the Bearer token', async () => {
        expect(await getJson(`${base}/ok`, 'tok-1')).toEqual({ five_hour: null });
        expect(seen.at(-1)).toBe('Bearer tok-1');
    });

    it.each([
        ['401', { message: 'TOKEN_REJECTED', status: 401 }],
        ['403', { message: 'TOKEN_REJECTED', status: 403 }],
        ['429', { message: 'API_ERROR_429' }],
        ['503', { message: 'API_ERROR_503' }],
        ['429/30', { message: 'API_ERROR_429', retryAfterSeconds: 30 }],
    ])('HTTP %s -> %o', async (status, expected) => {
        await expect(getJson(`${base}/status/${status}`, 't')).rejects.toMatchObject(expected);
    });

    it('refuses a redirect rather than carry the token elsewhere', async () => {
        const before = seen.length;
        await expect(getJson(`${base}/redirect`, 't')).rejects.toThrow();
        expect(seen.length - before).toBe(1);
    });

    it('times out a body that stalls after the headers', async () => {
        await expect(getJson(`${base}/stall`, 't', 200)).rejects.toThrow('FETCH_TIMEOUT');
    });
});

describe('retryAfterSeconds', () => {
    it.each([
        ['120', 120],
        ['0', null],
        ['', null],
        [null, null],
        ['soon', null],
        [new Date(Date.now() - 60_000).toUTCString(), null],
    ])('%s -> %s', (raw, expected) => {
        expect(retryAfterSeconds(raw)).toBe(expected);
    });

    it('reads an HTTP date as seconds from now', () => {
        const secs = retryAfterSeconds(new Date(Date.now() + 90_000).toUTCString());
        expect(secs).toBeGreaterThan(80);
        expect(secs).toBeLessThanOrEqual(90);
    });
});

describe('deriveCreditsArgs - carries each amount with its decimal places', () => {
    it('passes the exponent and decimal_places the usage payload sends', () => {
        const { creditsData, overageData } = deriveCreditsArgs({
            spend: { balance: { amount_minor: 1200, currency: 'JPY', exponent: 0 } },
            extra_usage: { is_enabled: true, monthly_limit: 5000, used_credits: 900, currency: 'JPY', decimal_places: 0, utilization: 18 },
        });
        expect(creditsData).toEqual({ remaining_credits: 1200, currency: 'JPY', decimal_places: 0 });
        expect(overageData).toMatchObject({ monthly_credit_limit: 5000, used_credits: 900, decimal_places: 0, out_of_credits: false });
    });

    it('returns no credits when the payload has neither block enabled', () => {
        expect(deriveCreditsArgs({ spend: { balance: null }, extra_usage: { is_enabled: false } }))
            .toEqual({ creditsData: null, overageData: null });
    });
});
