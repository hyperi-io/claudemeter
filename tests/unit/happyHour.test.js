// Tests for happyHour.js - pure peak-window detection.
// All tests use frozen UTC instants to avoid DST flake when asserting
// against America/Los_Angeles. LA is UTC-7 in PDT (Mar-Nov) and
// UTC-8 in PST; 2026-04-15 is Wed PDT, 2026-01-15 is Thu PST.

import { describe, it, expect } from 'vitest';
const fs = require('fs');
const path = require('path');
const {
    DEFAULT_PEAK_WINDOW,
    HAPPY_HOUR_ICONS,
    isHappyHour,
    nextTransition,
    validatePeakWindow,
} = require('../../src/happyHour');

const utc = (iso) => new Date(iso);

describe('DEFAULT_PEAK_WINDOW', () => {
    it('is Mon-Fri 05:00-23:00 America/Los_Angeles', () => {
        expect(DEFAULT_PEAK_WINDOW).toEqual({
            days: [1, 2, 3, 4, 5],
            start: '05:00',
            end: '23:00',
            tz: 'America/Los_Angeles',
        });
    });

    it('is frozen (immutable)', () => {
        expect(Object.isFrozen(DEFAULT_PEAK_WINDOW)).toBe(true);
    });
});

describe('isHappyHour - default window, PDT', () => {
    // 2026-04-15 Wed PDT; LA is UTC-7
    it('returns false during LA morning peak (Wed 08:00 LA = 15:00 UTC)', () => {
        expect(isHappyHour(utc('2026-04-15T15:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(false);
    });

    it('returns false during LA afternoon peak (Wed 16:00 LA = 23:00 UTC)', () => {
        // Peak runs 05:00-23:00 LA time, so 4 PM LA sits inside peak, not
        // happy hour.
        expect(isHappyHour(utc('2026-04-15T23:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(false);
    });

    it('returns false during LA evening peak (Wed 22:00 LA = 05:00 UTC next day)', () => {
        expect(isHappyHour(utc('2026-04-16T05:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(false);
    });

    it('returns true just before peak start (Wed 04:59 LA = 11:59 UTC)', () => {
        expect(isHappyHour(utc('2026-04-15T11:59:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });

    it('returns false at exact peak start (Wed 05:00 LA = 12:00 UTC)', () => {
        expect(isHappyHour(utc('2026-04-15T12:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(false);
    });

    it('returns true at exact peak end (Wed 23:00 LA = 06:00 UTC next day)', () => {
        expect(isHappyHour(utc('2026-04-16T06:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });

    it('returns true overnight (Wed 23:30 LA = 06:30 UTC next day)', () => {
        expect(isHappyHour(utc('2026-04-16T06:30:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });
});

describe('isHappyHour - default window, PST (winter)', () => {
    // 2026-01-15 Thu PST; LA is UTC-8
    it('returns false during peak (Thu 08:00 LA = 16:00 UTC)', () => {
        expect(isHappyHour(utc('2026-01-15T16:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(false);
    });

    it('returns true before peak (Thu 04:00 LA = 12:00 UTC)', () => {
        expect(isHappyHour(utc('2026-01-15T12:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });
});

describe('isHappyHour - weekends always happy hour', () => {
    it('Saturday in the middle of what would be peak', () => {
        // 2026-04-18 is Saturday. 08:00 LA PDT = 15:00 UTC
        expect(isHappyHour(utc('2026-04-18T15:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });
    it('Sunday morning', () => {
        // 2026-04-19 Sun 08:00 LA = 15:00 UTC
        expect(isHappyHour(utc('2026-04-19T15:00:00Z'), DEFAULT_PEAK_WINDOW)).toBe(true);
    });
});

describe('isHappyHour - inverted custom window', () => {
    const inverted = { days: [0, 6], start: '09:00', end: '17:00', tz: 'America/Los_Angeles' };

    it('weekend peak: Sat 12:00 LA off-peak? no, it is peak', () => {
        // Sat 12:00 LA PDT = 19:00 UTC
        expect(isHappyHour(utc('2026-04-18T19:00:00Z'), inverted)).toBe(false);
    });

    it('inverted: weekday in day is now happy hour', () => {
        // Wed 12:00 LA PDT = 19:00 UTC, weekday not in [0,6] -> happy hour
        expect(isHappyHour(utc('2026-04-15T19:00:00Z'), inverted)).toBe(true);
    });
});

describe('isHappyHour - overnight window belongs to its start day', () => {
    const overnight = { days: [1, 2, 3, 4, 5], start: '22:00', end: '06:00', tz: 'Australia/Sydney' };

    it.each([
        ['Wed 23:00 AEST', '2026-04-15T13:00:00Z', false],
        ['Thu 03:00 AEST, started Wed', '2026-04-15T17:00:00Z', false],
        ['Wed 12:00 AEST', '2026-04-15T02:00:00Z', true],
        ['Thu 06:00 AEST, the end', '2026-04-15T20:00:00Z', true],
        ['Sat 03:00 AEST, started Fri', '2026-04-17T17:00:00Z', false],
        ['Sat 23:00 AEST', '2026-04-18T13:00:00Z', true],
        ['Mon 03:00 AEST, Sun not a peak day', '2026-04-19T17:00:00Z', true],
    ])('%s -> happy %s', (_label, at, happy) => {
        expect(isHappyHour(utc(at), overnight)).toBe(happy);
    });
});

describe('isHappyHour - non-LA tz (Sydney)', () => {
    const sydney = { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', tz: 'Australia/Sydney' };

    it('Sydney Wed 12:00 AEST (UTC+10) = 02:00 UTC → peak', () => {
        expect(isHappyHour(utc('2026-04-15T02:00:00Z'), sydney)).toBe(false);
    });

    it('Sydney Wed 20:00 AEST = 10:00 UTC → happy hour', () => {
        expect(isHappyHour(utc('2026-04-15T10:00:00Z'), sydney)).toBe(true);
    });
});

describe('nextTransition', () => {
    it('during peak: returns the upcoming peak-end time', () => {
        // Wed 08:00 LA PDT = 15:00 UTC, peak ends Wed 23:00 LA = 06:00 UTC Thu
        const now = utc('2026-04-15T15:00:00Z');
        const next = nextTransition(now, DEFAULT_PEAK_WINDOW);
        expect(next.toISOString()).toBe('2026-04-16T06:00:00.000Z');
    });

    it('during off-peak weekday morning: upcoming peak-start', () => {
        // Wed 04:00 LA = 11:00 UTC, peak starts Wed 05:00 LA = 12:00 UTC
        const now = utc('2026-04-15T11:00:00Z');
        const next = nextTransition(now, DEFAULT_PEAK_WINDOW);
        expect(next.toISOString()).toBe('2026-04-15T12:00:00.000Z');
    });

    it('weekend: next Monday peak-start', () => {
        // Sat 12:00 LA PDT = 19:00 UTC, next peak = Mon 05:00 LA = 12:00 UTC
        const now = utc('2026-04-18T19:00:00Z');
        const next = nextTransition(now, DEFAULT_PEAK_WINDOW);
        expect(next.toISOString()).toBe('2026-04-20T12:00:00.000Z');
    });
});

// The minute-stepping search as first shipped, kept as the reference the
// faster search must agree with to the millisecond.
function referenceNextTransition(now, peakWindow) {
    const window = validatePeakWindow(peakWindow);
    const current = isHappyHour(now, window);
    const MAX_MS = 8 * 24 * 60 * 60 * 1000;
    const STEP_MS = 60 * 1000;
    for (let delta = STEP_MS; delta <= MAX_MS; delta += STEP_MS) {
        const probe = new Date(now.getTime() + delta);
        if (isHappyHour(probe, window) !== current) return probe;
    }
    return new Date(now.getTime() + MAX_MS);
}

describe('nextTransition - agrees with the reference search', () => {
    const windows = {
        default: DEFAULT_PEAK_WINDOW,
        sydney: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', tz: 'Australia/Sydney' },
        kathmandu: { days: [0, 3], start: '10:15', end: '10:45', tz: 'Asia/Kathmandu' },
        inverted: { days: [0, 6], start: '09:00', end: '17:00', tz: 'America/Los_Angeles' },
        backwards: { days: [2], start: '22:00', end: '03:00', tz: 'Europe/London' },
    };
    // US DST starts 2026-03-08 and ends 2026-11-01; Sydney's ends 2026-04-05
    // and starts 2026-10-04; London's ends 2026-10-25. Seconds and
    // milliseconds are deliberately off the minute.
    const cases = [
        ['default', '2026-03-07T20:00:07.250Z'],
        ['default', '2026-03-09T11:59:59.999Z'],
        ['default', '2026-10-31T19:00:30Z'],
        ['default', '2026-11-02T13:00:00Z'],
        ['default', '2026-04-17T06:30:00Z'],
        ['sydney', '2026-04-04T08:00:15Z'],
        ['sydney', '2026-10-03T12:00:00Z'],
        ['kathmandu', '2026-04-15T04:31:45Z'],
        ['inverted', '2026-04-17T23:59:59Z'],
        ['backwards', '2026-10-24T12:00:01Z'],
    ];
    it.each(cases)('%s window from %s', (name, iso) => {
        const now = new Date(iso);
        expect(nextTransition(now, windows[name]).toISOString())
            .toBe(referenceNextTransition(now, windows[name]).toISOString());
    });
});

describe('validatePeakWindow', () => {
    it('returns defaults for null', () => {
        expect(validatePeakWindow(null)).toEqual(DEFAULT_PEAK_WINDOW);
    });

    it('returns defaults for undefined', () => {
        expect(validatePeakWindow(undefined)).toEqual(DEFAULT_PEAK_WINDOW);
    });

    it('returns defaults for non-object', () => {
        expect(validatePeakWindow('garbage')).toEqual(DEFAULT_PEAK_WINDOW);
    });

    it('accepts a valid custom window', () => {
        const custom = { days: [0, 6], start: '09:00', end: '17:00', tz: 'Australia/Sydney' };
        expect(validatePeakWindow(custom)).toEqual(custom);
    });

    it('falls back when tz is invalid', () => {
        const broken = { days: [1, 2, 3, 4, 5], start: '05:00', end: '11:00', tz: 'Not/AZone' };
        expect(validatePeakWindow(broken).tz).toBe('America/Los_Angeles');
    });

    it('falls back when start malformed', () => {
        const broken = { days: [1, 2, 3, 4, 5], start: '25:99', end: '11:00', tz: 'America/Los_Angeles' };
        expect(validatePeakWindow(broken).start).toBe('05:00');
    });

    it('filters out-of-range days', () => {
        const broken = { days: [1, 2, 9, -1, 5], start: '05:00', end: '11:00', tz: 'America/Los_Angeles' };
        expect(validatePeakWindow(broken).days).toEqual([1, 2, 5]);
    });

    it('falls back when all days are invalid', () => {
        const broken = { days: [9, -1], start: '05:00', end: '11:00', tz: 'America/Los_Angeles' };
        expect(validatePeakWindow(broken).days).toEqual([1, 2, 3, 4, 5]);
    });
});

describe('HAPPY_HOUR_ICONS', () => {
    it('exposes monochrome codicon options', () => {
        expect(HAPPY_HOUR_ICONS.sparkle).toBe('$(sparkle)');
        expect(HAPPY_HOUR_ICONS.watch).toBe('$(watch)');
        expect(HAPPY_HOUR_ICONS.zap).toBe('$(zap)');
        expect(HAPPY_HOUR_ICONS.star).toBe('$(star-full)');
    });

    it('exposes full-colour emoji options', () => {
        expect(HAPPY_HOUR_ICONS.beer).toBe('🍺');
        expect(HAPPY_HOUR_ICONS.cocktail).toBe('🍹');
        expect(HAPPY_HOUR_ICONS.wine).toBe('🍷');
        expect(HAPPY_HOUR_ICONS.champagne).toBe('🥂');
        expect(HAPPY_HOUR_ICONS.martini).toBe('🍸');
        expect(HAPPY_HOUR_ICONS.coffee).toBe('☕');
        expect(HAPPY_HOUR_ICONS.moon).toBe('🌙');
        expect(HAPPY_HOUR_ICONS.sparkles).toBe('✨');
        expect(HAPPY_HOUR_ICONS.palm).toBe('🌴');
        expect(HAPPY_HOUR_ICONS.party).toBe('🎉');
    });

    it('is frozen', () => {
        expect(Object.isFrozen(HAPPY_HOUR_ICONS)).toBe(true);
    });
});

// The peak-throttling policy this panel tracked was withdrawn, so the
// panel ships off. Two defaults must agree or the manifest and a
// fresh install disagree about whether it draws.
describe('happyHour.enabled default', () => {
    it('is false in the manifest', () => {
        const pkg = require('../../package.json');
        const props = pkg.contributes.configuration.properties;
        expect(props['claudemeter.happyHour.enabled'].default).toBe(false);
    });

    it('is false in the statusBar config fallback', () => {
        const src = fs.readFileSync(
            path.join(__dirname, '..', '..', 'src', 'statusBar.js'),
            'utf8'
        );
        expect(src).toContain("config.get('happyHour.enabled', false)");
    });
});
