// The auto-compact window resolver against real settings files in a tmp dir.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    resolveAutoCompactWindow,
    parseWindow,
    canonicalModel,
    isNative1M,
    versionAtLeast,
    settingsPaths,
} = require('../../src/autoCompact');

describe('parseWindow', () => {
    it.each([
        [400000, {}, 400000],
        ['400k', {}, 400000],
        ['1M', {}, 1000000],
        ['1m', {}, 1000000],
        ['500', {}, 500000],
        ['500', { bareThousands: false }, 100000],
        [400, {}, 400000],
        [400, { bareThousands: false }, 100000],
        ['200000', { bareThousands: false }, 200000],
        [50000, {}, 100000],
        ['auto', {}, null],
        ['lots', {}, null],
        ['', {}, null],
        [-5, {}, null],
        [null, {}, null],
        [{}, {}, null],
    ])('%o %o -> %s', (value, opts, expected) => {
        expect(parseWindow(value, opts)).toBe(expected);
    });
});

describe('model helpers', () => {
    it.each([
        ['claude-opus-5-5', 'claude-opus-5-5', true],
        ['claude-opus-4-7-20260101', 'claude-opus-4-7', true],
        ['claude-opus-4-6[1m]', 'claude-opus-4-6', false],
        ['claude-sonnet-5', 'claude-sonnet-5', true],
        ['claude-sonnet-4-6', 'claude-sonnet-4-6', false],
        ['claude-haiku-5-5', 'claude-haiku-5-5', true],
        ['claude-haiku-4-5-20251001', 'claude-haiku-4-5', false],
        ['claude-fable-5-2', 'claude-fable-5-2', true],
        ['gateway-model', 'gateway-model', false],
    ])('%s -> canonical %s, native 1M %s', (id, canonical, native) => {
        expect(canonicalModel(id)).toBe(canonical);
        expect(isNative1M(id)).toBe(native);
    });

    it.each([
        ['2.1.340', true],
        ['2.1.334', true],
        ['2.1.333', false],
        ['2.0.999', false],
        ['3.0.0', true],
        [null, true],
    ])('version %s at least 2.1.334 -> %s', (v, expected) => {
        expect(versionAtLeast(v, [2, 1, 334])).toBe(expected);
    });
});

describe('resolveAutoCompactWindow', () => {
    let dir;
    let paths;
    const write = (i, json) => fs.writeFileSync(paths[i], JSON.stringify(json));
    const resolve = (opts = {}) => resolveAutoCompactWindow({
        modelId: 'claude-opus-5-5',
        contextWindow: 1_000_000,
        ccVersion: '2.1.340',
        env: {},
        paths,
        ...opts,
    });

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claudemeter-autocompact-'));
        paths = ['managed', 'local', 'project', 'user'].map(n => path.join(dir, `${n}.json`));
    });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    it.each([
        ['native 1M on auto', {}, { window: 400_000, pct: null, source: 'auto' }],
        ['pre-2.1.334 Claude Code', { ccVersion: '2.1.300' }, { window: 1_000_000, pct: null, source: 'auto-1m' }],
        ['Opus 4.6 [1m] is not native', { modelId: 'claude-opus-4-6' }, { window: 1_000_000, pct: null, source: 'model' }],
        ['200K window caps auto', { contextWindow: 200_000 }, { window: 200_000, pct: null, source: 'model' }],
        ['env wins', { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '1M' } }, { window: 1_000_000, pct: null, source: 'env' }],
        ['env bare number is tokens', { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '200' } }, { window: 100_000, pct: null, source: 'env' }],
        ['env junk is ignored', { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: 'big' } }, { window: 400_000, pct: null, source: 'auto' }],
        ['env capped at the model window', { contextWindow: 200_000, env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '1M' } }, { window: 200_000, pct: null, source: 'env' }],
        ['pct makes the default 1M', { env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '50' } }, { window: 1_000_000, pct: 50, source: 'auto-1m' }],
        ['pct out of range is ignored', { env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '150' } }, { window: 400_000, pct: null, source: 'auto' }],
        ['1M untouched by default', {}, { contextWindow: 1_000_000, disable1M: false }],
        ['DISABLE_1M holds a native model to 200K', { env: { CLAUDE_CODE_DISABLE_1M_CONTEXT: '1' } },
            { window: 200_000, source: 'model', contextWindow: 200_000, disable1M: true }],
        ['DISABLE_1M false is off', { env: { CLAUDE_CODE_DISABLE_1M_CONTEXT: 'false' } }, { contextWindow: 1_000_000, disable1M: false }],
    ])('%s', (_name, opts, expected) => {
        expect(resolve(opts)).toMatchObject(expected);
    });

    it('modelSettings beats top-level in the same file', () => {
        write(3, { autoCompactWindow: 200_000, modelSettings: { 'claude-opus-5-5': { autoCompactWindow: 1_000_000 } } });
        expect(resolve()).toMatchObject({ window: 1_000_000, pct: null, source: 'modelSettings' });
    });

    it('top-level applies to a model with no entry', () => {
        write(3, { autoCompactWindow: '500k', modelSettings: { 'claude-sonnet-5-5': { autoCompactWindow: 1_000_000 } } });
        expect(resolve()).toMatchObject({ window: 500_000, pct: null, source: 'settings' });
    });

    it('per-model auto keeps the 400K default', () => {
        write(3, { modelSettings: { 'claude-opus-5-5': { autoCompactWindow: 'auto' } } });
        expect(resolve()).toMatchObject({ window: 400_000, pct: null, source: 'auto' });
    });

    it('a higher scope wins over user settings', () => {
        write(3, { autoCompactWindow: 1_000_000 });
        write(2, { autoCompactWindow: 300_000 });
        expect(resolve().window).toBe(300_000);
        write(0, { modelSettings: { 'claude-opus-5-5': { autoCompactWindow: 250_000 } } });
        expect(resolve().window).toBe(250_000);
    });

    it('a settings env block beats the process env', () => {
        write(3, { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '600000' } });
        expect(resolve({ env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '1M' } }).window).toBe(600_000);
    });

    it('re-reads a settings file when it changes', () => {
        write(3, { autoCompactWindow: 300_000 });
        expect(resolve().window).toBe(300_000);
        write(3, { autoCompactWindow: 700_000 });
        const future = new Date(Date.now() + 5000);
        fs.utimesSync(paths[3], future, future);
        expect(resolve().window).toBe(700_000);
    });

    it('a malformed settings file reads as unset, and is re-read once fixed', () => {
        fs.writeFileSync(paths[3], '{ not json');
        expect(resolve().source).toBe('auto');
        write(3, { autoCompactWindow: 300_000 });
        expect(resolve().window).toBe(300_000);
    });

    it('a settings env block can disable 1M', () => {
        write(3, { env: { CLAUDE_CODE_DISABLE_1M_CONTEXT: 'true' } });
        expect(resolve()).toMatchObject({ contextWindow: 200_000, disable1M: true });
    });

    it.each([
        ['a directory', (p) => fs.mkdirSync(p)],
        ['a file over 1 MiB', (p) => fs.writeFileSync(p, JSON.stringify({ autoCompactWindow: 300_000, pad: 'x'.repeat(1024 * 1024) }))],
    ])('%s is not read', (_name, make) => {
        make(paths[3]);
        expect(resolve().source).toBe('auto');
    });
});

describe('settingsPaths', () => {
    it.each([
        ['linux', '/etc/claude-code/managed-settings.json'],
        ['darwin', '/Library/Application Support/ClaudeCode/managed-settings.json'],
        ['win32', 'C:\\Program Files\\ClaudeCode\\managed-settings.json'],
    ])('%s managed path comes first', (platform, managed) => {
        expect(settingsPaths({ platform, configDir: '/cfg' })[0]).toBe(managed);
    });

    it('orders managed, local, project, user', () => {
        expect(settingsPaths({ platform: 'linux', workspacePath: '/w', configDir: '/cfg' })).toEqual([
            '/etc/claude-code/managed-settings.json',
            path.join('/w', '.claude', 'settings.local.json'),
            path.join('/w', '.claude', 'settings.json'),
            path.join('/cfg', 'settings.json'),
        ]);
    });
});
