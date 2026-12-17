import { describe, it, expect, beforeEach } from 'vitest';
import { selectProfile, resetUnknownWarning } from '../../src/tk/profileSelector.js';
import { findProfile, userThresholds } from '../../src/tk/profiles.js';

describe('selectProfile - happy paths', () => {
    beforeEach(() => resetUnknownWarning());

    it('max + default_claude_max_20x → ultra', () => {
        expect(selectProfile({
            subscriptionType: 'max',
            rateLimitTier: 'default_claude_max_20x',
        }).name).toBe('ultra');
    });

    it('max + default_claude_max_5x → max', () => {
        expect(selectProfile({
            subscriptionType: 'max',
            rateLimitTier: 'default_claude_max_5x',
        }).name).toBe('max');
    });

    it('max alone → max-unknown', () => {
        expect(selectProfile({ subscriptionType: 'max' }).name).toBe('max-unknown');
    });

    it('max with unrecognised rateLimitTier → max-unknown (rate-limit string mismatch falls through to subscriptionType branch)', () => {
        expect(selectProfile({
            subscriptionType: 'max',
            rateLimitTier: 'something_new',
        }).name).toBe('max-unknown');
    });

    it('pro alone → pro', () => {
        expect(selectProfile({ subscriptionType: 'pro' }).name).toBe('pro');
    });

    it('orgType Enterprise → enterprise', () => {
        expect(selectProfile({ orgType: 'Enterprise' }).name).toBe('enterprise');
    });

    it('orgType Team → team-standard', () => {
        expect(selectProfile({ orgType: 'Team' }).name).toBe('team-standard');
    });

    it('all-undefined signals → unknown', () => {
        expect(selectProfile({}).name).toBe('unknown');
    });

    it('null signals → unknown (defensive)', () => {
        expect(selectProfile(null).name).toBe('unknown');
    });

    it('undefined signals object → unknown (defensive)', () => {
        expect(selectProfile().name).toBe('unknown');
    });
});

describe('selectProfile - priority order', () => {
    beforeEach(() => resetUnknownWarning());

    it('subscriptionType=max + orgType=Enterprise → max profile beats org-only Enterprise (max is more specific)', () => {
        // This documents that max gets matched BEFORE the orgType-only branch.
        // If a user is somehow on a Max plan within an Enterprise org, max wins.
        expect(selectProfile({
            subscriptionType: 'max',
            orgType: 'Enterprise',
        }).name).toBe('max-unknown');
    });
});

describe('selectProfile - unknown warning behaviour', () => {
    beforeEach(() => resetUnknownWarning());

    it('emits exactly one warning per activation when detection falls through', () => {
        const calls = [];
        const logger = { appendLine: (msg) => calls.push(msg) };

        selectProfile({}, logger);
        selectProfile({}, logger);
        selectProfile({ subscriptionType: 'glasswing-unknown' }, logger);

        expect(calls.length).toBe(1);
        expect(calls[0]).toMatch(/profile detection fell through/);
    });

    it('resetUnknownWarning re-arms the warning', () => {
        const calls = [];
        const logger = { appendLine: (msg) => calls.push(msg) };

        selectProfile({}, logger);
        expect(calls.length).toBe(1);

        resetUnknownWarning();
        selectProfile({}, logger);
        expect(calls.length).toBe(2);
    });

    it("does not crash when no logger is provided", () => {
        expect(() => selectProfile({})).not.toThrow();
    });
});

describe('selectProfile - the plan token the code actually receives', () => {
    beforeEach(() => resetUnknownWarning());

    // organizationType arrives verbatim from ~/.claude.json oauthAccount and
    // from the /api/oauth/profile organization_type field.
    it('organizationType claude_enterprise -> enterprise', () => {
        expect(selectProfile({ organizationType: 'claude_enterprise' }).name).toBe('enterprise');
    });

    it('organizationType claude_team -> team-standard', () => {
        expect(selectProfile({ organizationType: 'claude_team' }).name).toBe('team-standard');
    });

    it('max still outranks an enterprise plan token', () => {
        expect(selectProfile({
            subscriptionType: 'max',
            rateLimitTier: 'default_claude_max_20x',
            organizationType: 'claude_enterprise',
        }).name).toBe('ultra');
    });

    it('enterprise outranks pro, as the documented chain orders them', () => {
        expect(selectProfile({ subscriptionType: 'pro', organizationType: 'claude_enterprise' }).name)
            .toBe('enterprise');
    });

    it.each([
        [{ organizationType: 'claude_max' }, 'max-unknown'],
        [{ organizationType: 'claude_max', rateLimitTier: 'default_claude_max_20x' }, 'ultra'],
        [{ organizationType: 'claude_pro' }, 'pro'],
        [{ subscriptionType: 'pro', organizationType: 'claude_max' }, 'pro'],
        [{ subscriptionType: 'pro', organizationType: 'claude_pro' }, 'pro'],
    ])('a personal org type stands in for a missing plan token: %j -> %s', (signals, name) => {
        expect(selectProfile(signals).name).toBe(name);
    });

    it('compares verbatim, so a case variant does not match', () => {
        expect(selectProfile({ organizationType: 'Claude_Enterprise' }).name).toBe('unknown');
    });

    it('names organizationType in the fall-through warning', () => {
        const calls = [];
        selectProfile({ organizationType: 'claude_future' }, { appendLine: (m) => calls.push(m) });
        expect(calls[0]).toContain('claude_future');
        expect(calls[0]).toMatch(/^[\x20-\x7E]*$/);
    });
});

describe('old profile names', () => {
    it.each([
        ['max-5x', 'max'],
        ['max-20x', 'ultra'],
        ['ultra', 'ultra'],
        ['pro', 'pro'],
        ['team-premium', null],
        ['', null],
        [undefined, null],
    ])('findProfile(%o) -> %o', (name, expected) => {
        expect(findProfile(name)?.name ?? null).toBe(expected);
    });

    it.each([
        ['old name only', { 'max-20x': { thresholds: { warningRunwayTokens: 30_000 } } }, { warningRunwayTokens: 30_000 }],
        ['new name wins per field', {
            'max-20x': { thresholds: { warningRunwayTokens: 30_000, errorRunwayTokens: 9_000 } },
            ultra: { thresholds: { warningRunwayTokens: 40_000 } },
        }, { warningRunwayTokens: 40_000, errorRunwayTokens: 9_000 }],
        ['another profile only', { max: { thresholds: { warningRunwayTokens: 30_000 } } }, null],
        ['no overrides', {}, null],
        ['null map', null, null],
        ['entry without thresholds', { ultra: { rotEnabled: false } }, null],
    ])('userThresholds for ultra: %s', (_label, overrides, expected) => {
        expect(userThresholds(overrides, 'ultra')).toEqual(expected);
    });
});
