//  Project:      Claudemeter
//  File:         tests/unit/tkThresholds.test.js
//  Purpose:      Test suite for getTkLevel resolver.
//                Tests 5-tier ladder: normal / rotLight / rotDeep / warning / error.
//                Covers small / non-tier / large window sizes, boundary
//                semantics, window-gated rot, and defensive null handling.
//
//  License:      MIT
//  Copyright:    (c) 2026 HYPERI PTY LIMITED

import { describe, it, expect } from 'vitest';
const { getTkLevel, rotGradientT, compactPointFor, resolveCompactPoint } = require('../../src/tk/thresholds');
const { PROFILES } = require('../../src/tk/profiles');

describe('getTkLevel - 200K window (Pro / Unknown profiles)', () => {
    const profile = PROFILES.pro;  // standard runway; rot cannot fire on a 200K window
    const window = 200_000;

    it('low usage (50K) → normal', () => {
        expect(getTkLevel(50_000, profile, window)).toBe('normal');
    });

    it('approaching warning runway (146K = compact-21K) → normal (not yet 20K runway)', () => {
        // compactPoint = 167_000; warning fires at 167_000 - 20_000 = 147_000
        expect(getTkLevel(146_000, profile, window)).toBe('normal');
    });

    it('exactly warning threshold (147K) → warning', () => {
        expect(getTkLevel(147_000, profile, window)).toBe('warning');
    });

    it('exactly error threshold (162K = compact-5K) → error', () => {
        // compactPoint = 167_000; error fires at 167_000 - 5_000 = 162_000
        expect(getTkLevel(162_000, profile, window)).toBe('error');
    });

    it('past error (180K) → still error', () => {
        expect(getTkLevel(180_000, profile, window)).toBe('error');
    });

    it('rot tiers cannot fire on a 200K window even past the rot floor', () => {
        // Rot is gated on the window (>200K), so 300K used never reads rotLight
        // here despite clearing the 400K floor... and 300K on a 200K window is
        // past the error threshold (162K) anyway, so error wins.
        expect(getTkLevel(300_000, profile, window)).toBe('error');
    });
});

describe('getTkLevel - 1M window (Max profiles)', () => {
    const profile = PROFILES['max-20x'];  // standard runway + rot
    const window = 1_000_000;

    it('low usage (50K) → normal', () => {
        expect(getTkLevel(50_000, profile, window)).toBe('normal');
    });

    it('rotLight threshold (400K) → rotLight', () => {
        expect(getTkLevel(400_000, profile, window)).toBe('rotLight');
    });

    it('between rotLight and rotDeep (500K) → rotLight', () => {
        expect(getTkLevel(500_000, profile, window)).toBe('rotLight');
    });

    it('rotDeep threshold (650K) → rotDeep', () => {
        expect(getTkLevel(650_000, profile, window)).toBe('rotDeep');
    });

    it('between rotDeep and warning (900K) → rotDeep', () => {
        expect(getTkLevel(900_000, profile, window)).toBe('rotDeep');
    });

    it('warning threshold (947K = compactPoint - 20K) → warning', () => {
        // compactPoint = 967_000; warning at 967_000 - 20_000 = 947_000
        expect(getTkLevel(947_000, profile, window)).toBe('warning');
    });

    it('error threshold (962K = compactPoint - 5K) → error', () => {
        expect(getTkLevel(962_000, profile, window)).toBe('error');
    });

    it('past error (990K) → still error', () => {
        expect(getTkLevel(990_000, profile, window)).toBe('error');
    });
});

// `auto` on a native-1M model: 400K window, trigger 367K, observed preTokens 366.7K-369.4K.
describe('getTkLevel / compactPointFor - auto-compact window below the context window', () => {
    const profile = PROFILES['max-20x'];
    const window = 1_000_000;

    it.each([
        [400_000, null, 367_000],
        [1_000_000, null, 967_000],
        [1_000_000, 50, 500_000],
        [400_000, 95, 367_000],
    ])('window %i pct %s -> compacts at %i', (compactWindow, pct, expected) => {
        expect(compactPointFor(profile, compactWindow, pct)).toBe(expected);
    });

    it.each([
        [200_000, 'normal'],
        [346_999, 'normal'],
        [347_000, 'warning'],
        [362_000, 'error'],
        [380_000, 'error'],
    ])('%i used on auto 400K -> %s', (used, level) => {
        expect(getTkLevel(used, profile, window, compactPointFor(profile, 400_000))).toBe(level);
    });

    it('no rot gradient when compaction lands before the rot floor', () => {
        expect(rotGradientT(300_000, profile, window, compactPointFor(profile, 400_000))).toBeNull();
    });
});

// Raised-window cases from replaying real transcripts: sessions that went past 367K without compacting.
describe('resolveCompactPoint', () => {
    const profile = PROFILES['max-20x'];
    const auto = { limit: 1_000_000, profile, compactWindow: 400_000, compactSource: 'auto' };

    it.each([
        ['below the trigger', { used: 300_000 }, 367_000, true, 'auto'],
        ['first call past the trigger', { used: 366_000 + 40_000, prevUsed: 366_000 }, 367_000, true, 'auto'],
        ['second call past the trigger is a raised window', { used: 380_000, prevUsed: 370_000 }, 967_000, false, 'auto'],
        ['past the window by a reserve with no previous call', { used: 440_000 }, 967_000, false, 'auto'],
        ['inside that margin with no previous call', { used: 420_000 }, 367_000, true, 'auto'],
        ['previous call before a compact is not counted', { used: 380_000, prevUsed: null }, 367_000, true, 'auto'],
        ['pct earlier than the window', { compactWindow: 1_000_000, compactPct: 50, used: 100_000 }, 500_000, true, 'pct'],
        ['no auto-compact window', { compactWindow: null, used: 100_000 }, 967_000, false, 'auto'],
    ])('%s', (_name, opts, compactAt, compactsEarly, source) => {
        expect(resolveCompactPoint({ ...auto, ...opts })).toEqual({ compactAt, compactsEarly, compactSource: source });
    });
});

// 500K is not a Claude Code tier - the resolver only returns KNOWN_CONTEXT_TIERS
// values. It IS reachable through the claudemeter.tokenLimit user override, so
// the resolver must behave sanely on a window between the tiers.
describe('getTkLevel - non-tier window from a user override', () => {
    const profile = PROFILES.enterprise;
    const window = 500_000;

    it('420K used → rotLight (rot floor 400K, yellow at 447K)', () => {
        expect(getTkLevel(420_000, profile, window)).toBe('rotLight');
    });

    it('warning threshold (447K) → warning', () => {
        expect(getTkLevel(447_000, profile, window)).toBe('warning');
    });

    it('error threshold (462K) → error', () => {
        expect(getTkLevel(462_000, profile, window)).toBe('error');
    });

    it('300K → normal (below the 400K rot floor; rot keyed to the >200K window, not the profile)', () => {
        expect(getTkLevel(300_000, profile, window)).toBe('normal');
    });
});

describe('getTkLevel - defensive', () => {
    it('null profile → normal', () => {
        expect(getTkLevel(500_000, null, 1_000_000)).toBe('normal');
    });

    it('profile with no thresholds → normal', () => {
        expect(getTkLevel(500_000, { name: 'broken' }, 1_000_000)).toBe('normal');
    });

    it('used = 0 → normal even on tiny window', () => {
        expect(getTkLevel(0, PROFILES.pro, 200_000)).toBe('normal');
    });
});

describe('getTkLevel - boundary inclusive (>=) at every threshold', () => {
    const profile = PROFILES['max-20x'];
    const window = 1_000_000;

    it('used exactly at rotLightTokens (400K) → rotLight', () => {
        expect(getTkLevel(400_000, profile, window)).toBe('rotLight');
    });

    it('used at 399_999 (just below rotLight) → normal', () => {
        expect(getTkLevel(399_999, profile, window)).toBe('normal');
    });

    it('used at 649_999 (just below rotDeep) → rotLight', () => {
        expect(getTkLevel(649_999, profile, window)).toBe('rotLight');
    });

    it('used at 946_999 (just below warning) → rotDeep', () => {
        expect(getTkLevel(946_999, profile, window)).toBe('rotDeep');
    });

    it('used at 961_999 (just below error) → warning', () => {
        expect(getTkLevel(961_999, profile, window)).toBe('warning');
    });
});
