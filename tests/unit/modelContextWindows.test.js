import { describe, it, expect } from 'vitest';
const {
    parseModelId,
    modelAtLeast,
    parseModelAlias,
    parseContextSuffix,
    getHighestDeclaredLimit,
    STANDARD_LIMIT,
} = require('../../src/modelContextWindows');

describe('parseContextSuffix', () => {
    it('parses [1m] to 1,000,000', () => {
        expect(parseContextSuffix('[1m]')).toBe(1000000);
    });

    it('parses [2m] to 2,000,000', () => {
        expect(parseContextSuffix('[2m]')).toBe(2000000);
    });

    it('parses [5m] to 5,000,000', () => {
        expect(parseContextSuffix('[5m]')).toBe(5000000);
    });

    it('parses [500k] to 500,000', () => {
        expect(parseContextSuffix('[500k]')).toBe(500000);
    });

    it('returns 0 for null/undefined/empty', () => {
        expect(parseContextSuffix(null)).toBe(0);
        expect(parseContextSuffix(undefined)).toBe(0);
        expect(parseContextSuffix('')).toBe(0);
    });

    it('returns 0 for unrecognised suffix', () => {
        expect(parseContextSuffix('[big]')).toBe(0);
        expect(parseContextSuffix('[1g]')).toBe(0);
    });
});

describe('parseModelAlias', () => {
    it('extracts 1M from opus[1m]', () => {
        expect(parseModelAlias('opus[1m]')).toBe(1000000);
    });

    it('extracts 2M from opus[2m]', () => {
        expect(parseModelAlias('opus[2m]')).toBe(2000000);
    });

    it('extracts 1M from sonnet[1m]', () => {
        expect(parseModelAlias('sonnet[1m]')).toBe(1000000);
    });

    it('extracts 1M from full model ID with suffix', () => {
        expect(parseModelAlias('claude-opus-4-6[1m]')).toBe(1000000);
    });

    it('returns 0 for alias without suffix', () => {
        expect(parseModelAlias('opus')).toBe(0);
        expect(parseModelAlias('sonnet')).toBe(0);
        expect(parseModelAlias('default')).toBe(0);
    });

    it('returns 0 for null/undefined/empty', () => {
        expect(parseModelAlias(null)).toBe(0);
        expect(parseModelAlias(undefined)).toBe(0);
        expect(parseModelAlias('')).toBe(0);
    });

    it('returns 0 for non-string', () => {
        expect(parseModelAlias(123)).toBe(0);
    });
});

describe('parseModelId', () => {
    it.each([
        ['claude-opus-4-6', 'opus', 4, 6, 0],
        ['claude-sonnet-4-6', 'sonnet', 4, 6, 0],
        ['claude-haiku-4-5', 'haiku', 4, 5, 0],
        ['claude-fable-5', 'fable', 5, 0, 0],
        ['claude-opus-4-6-20260301', 'opus', 4, 6, 0],
        ['claude-opus-4-6[1m]', 'opus', 4, 6, 1000000],
        ['claude-opus-4-6[2m]', 'opus', 4, 6, 2000000],
        ['claude-sonnet-4-6[1m]', 'sonnet', 4, 6, 1000000],
        ['claude-opus-4-6-20260301[1m]', 'opus', 4, 6, 1000000],
    ])('parses %s', (raw, family, major, minor, contextLimit) => {
        expect(parseModelId(raw)).toEqual({
            family, major, minor, version: minor ? Number(`${major}.${minor}`) : major, contextLimit, raw,
        });
    });

    it('returns null for empty input', () => {
        expect(parseModelId(null)).toBeNull();
        expect(parseModelId(undefined)).toBeNull();
        expect(parseModelId('')).toBeNull();
    });

    it('returns null for non-string input', () => {
        expect(parseModelId(123)).toBeNull();
        expect(parseModelId({})).toBeNull();
    });

    it('returns null for unrecognised format', () => {
        expect(parseModelId('gpt-4')).toBeNull();
        expect(parseModelId('claude-')).toBeNull();
        expect(parseModelId('random-string')).toBeNull();
    });
});

describe('modelAtLeast', () => {
    it.each([
        ['claude-opus-4-10', 4.6, true],
        ['claude-opus-4-6', 4.6, true],
        ['claude-opus-4-5', 4.6, false],
        ['claude-fable-5', 5, true],
        ['claude-haiku-5-5-20260301', 5.5, true],
        ['claude-haiku-4-5', 5.5, false],
        ['gpt-5', 4.6, false],
    ])('%s at least %s: %s', (id, min, expected) => {
        expect(modelAtLeast(parseModelId(id), min)).toBe(expected);
    });
});

describe('getHighestDeclaredLimit', () => {
    it('returns 1M when one model has [1m]', () => {
        expect(getHighestDeclaredLimit(['claude-opus-4-6[1m]', 'claude-sonnet-4-6'])).toBe(1000000);
    });

    it('returns 2M when a model has [2m]', () => {
        expect(getHighestDeclaredLimit(['claude-opus-4-6[2m]', 'claude-sonnet-4-6[1m]'])).toBe(2000000);
    });

    it('returns 0 when no model has a suffix', () => {
        expect(getHighestDeclaredLimit(['claude-opus-4-6', 'claude-sonnet-4-6'])).toBe(0);
    });

    it('returns 0 for empty array', () => {
        expect(getHighestDeclaredLimit([])).toBe(0);
    });

    it('returns 0 for null/undefined', () => {
        expect(getHighestDeclaredLimit(null)).toBe(0);
        expect(getHighestDeclaredLimit(undefined)).toBe(0);
    });

    it('ignores unrecognised model IDs', () => {
        expect(getHighestDeclaredLimit(['gpt-4', 'unknown'])).toBe(0);
    });
});

describe('constants', () => {
    it('STANDARD_LIMIT is 200K', () => {
        expect(STANDARD_LIMIT).toBe(200000);
    });
});
