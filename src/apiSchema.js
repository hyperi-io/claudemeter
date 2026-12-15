// Project:   Claudemeter
// File:      apiSchema.js
// Purpose:   Usage-payload field mappings (centralised for easy updates)
// Language:  JavaScript (CommonJS)
//
// Field paths for the api.anthropic.com/api/oauth/usage payload (the same
// field names the old claude.ai usage endpoint used, which is why the switch
// to the OAuth source needed no schema change). Consumed by processApiResponse.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

// Usage payload: five_hour / seven_day / extra_usage, plus the legacy
// seven_day_{opus,sonnet} buckets that normaliseScopedWeekly falls back to.
const USAGE_API_SCHEMA = {
    fiveHour: {
        utilization: { path: 'five_hour.utilization', type: 'percent', default: 0 },
        resetsAt: { path: 'five_hour.resets_at', type: 'time', default: null },
    },
    sevenDay: {
        utilization: { path: 'seven_day.utilization', type: 'percent', default: 0 },
        resetsAt: { path: 'seven_day.resets_at', type: 'time', default: null },
    },
    sevenDaySonnet: {
        utilization: { path: 'seven_day_sonnet.utilization', type: 'percent', default: null },
        resetsAt: { path: 'seven_day_sonnet.resets_at', type: 'time', default: null },
    },
    sevenDayOpus: {
        utilization: { path: 'seven_day_opus.utilization', type: 'percent', default: null },
        resetsAt: { path: 'seven_day_opus.resets_at', type: 'time', default: null },
    },
    extraUsage: {
        value: { path: 'extra_usage', type: 'raw', default: null },
    },
};

// Overage/extra-usage mapping. oauthFetcher.deriveCreditsArgs adapts the
// usage payload's `extra_usage` block into this shape for processOverageData.
const OVERAGE_API_SCHEMA = {
    isEnabled: { path: 'is_enabled', type: 'boolean', default: false },
    monthlyLimit: { path: 'monthly_credit_limit', type: 'cents', default: 0 },
    usedCredits: { path: 'used_credits', type: 'cents', default: 0 },
    currency: { path: 'currency', type: 'string', default: 'USD' },
    decimalPlaces: { path: 'decimal_places', type: 'number', default: null },
    outOfCredits: { path: 'out_of_credits', type: 'boolean', default: false },
};

// Keys that traverse into the prototype chain. Even though schema
// paths in this project are hardcoded and not user-derived, guarding
// here makes this helper safe to reuse.
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const { resolveGauges, isGenericPanel } = require('./gauges');

// Traverse object by dot-notation path (e.g. "five_hour.utilization")
function getNestedValue(obj, path, defaultValue = null) {
    if (!obj || !path) return defaultValue;

    const parts = path.split('.');
    let current = obj;

    for (const part of parts) {
        if (current === null || current === undefined) {
            return defaultValue;
        }
        if (PROTO_KEYS.has(part)) {
            return defaultValue;
        }
        current = current[part]; // nosemgrep: javascript.lang.security.audit.prototype-pollution.prototype-pollution-loop.prototype-pollution-loop -- guarded above; write is to local `current`, not mutating obj.
    }

    return current ?? defaultValue;
}

function extractFromSchema(response, schema) {
    const result = {};

    for (const [groupName, fields] of Object.entries(schema)) {
        if (typeof fields === 'object' && fields.path) {
            result[groupName] = getNestedValue(response, fields.path, fields.default);
        } else {
            result[groupName] = {};
            for (const [fieldName, config] of Object.entries(fields)) {
                result[groupName][fieldName] = getNestedValue(response, config.path, config.default);
            }
        }
    }

    return result;
}

// The scoped weekly gauges, resolved through the gauge registry so a meter
// Anthropic adds is a descriptor rather than a new field mapping (#56).
//
// The named `seven_day_opus` / `seven_day_sonnet` fields are null on current
// accounts, so they serve only as a fallback for payloads predating `limits[]`.
function normaliseScopedWeekly(gauges, legacy) {
    const scoped = gauges
        .filter(g => isGenericPanel(g) && typeof g.percent === 'number')
        .map(g => ({
            key: g.key,
            label: g.label,
            percent: g.percent,
            resetsAt: g.resetsAt,
            severity: g.severity,
            modelId: g.modelId,
            kind: g.kind,
            group: g.group,
        }));

    if (scoped.length > 0) return scoped;

    return [
        { label: 'Sonnet', ...(legacy?.sevenDaySonnet || {}) },
        { label: 'Opus', ...(legacy?.sevenDayOpus || {}) },
    ]
        .filter(e => typeof e.utilization === 'number')
        .map(e => ({
            key: `scoped:${e.label.toLowerCase()}`,
            label: e.label,
            percent: e.utilization,
            resetsAt: e.resetsAt || null,
            severity: null,
            modelId: null,
            kind: 'weekly_scoped',
            group: 'weekly',
        }));
}

// Amounts arrive in minor units with the currency's decimal places beside them
// (0 for JPY or KRW). Two places when the payload gives none.
function minorToMajor(amount, places) {
    const p = Number.isInteger(places) && places >= 0 && places <= 4 ? places : 2;
    return amount / 10 ** p;
}

function processOverageData(overageData) {
    if (!overageData) return null;

    const extracted = extractFromSchema(overageData, OVERAGE_API_SCHEMA);

    if (!extracted.isEnabled) return null;

    const usedDollars = minorToMajor(extracted.usedCredits, extracted.decimalPlaces);
    const limitDollars = minorToMajor(extracted.monthlyLimit, extracted.decimalPlaces);

    return {
        limit: limitDollars,
        used: usedDollars,
        currency: extracted.currency,
        percent: limitDollars > 0 ? Math.round((usedDollars / limitDollars) * 100) : 0,
        outOfCredits: extracted.outOfCredits,
    };
}

// API field names vary - try common alternatives
function processPrepaidData(creditsData) {
    if (!creditsData) return null;

    const balanceCents = creditsData.remaining_credits
        ?? creditsData.balance
        ?? creditsData.credit_balance
        ?? creditsData.available_credits
        ?? 0;

    if (balanceCents === 0) return null;

    const balanceDollars = minorToMajor(balanceCents, creditsData.decimal_places);
    const currency = creditsData.currency ?? 'USD';

    return {
        balance: balanceDollars,
        currency: currency,
    };
}

// Convert ISO timestamp to relative time string (e.g. "2h 30m", "5d 21h")
function calculateResetTime(isoTimestamp) {
    if (!isoTimestamp) return 'Unknown';

    try {
        const resetDate = new Date(isoTimestamp);
        const now = new Date();
        const diffMs = resetDate - now;

        if (diffMs <= 0) return 'Soon';

        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 24) {
            const days = Math.floor(hours / 24);
            const remainingHours = hours % 24;
            return `${days}d ${remainingHours}h`;
        } else if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else {
            return `${minutes}m`;
        }
    } catch (error) {
        console.error('Error calculating reset time:', error);
        return 'Unknown';
    }
}

function resetGauges(gauges) {
    const byKey = key => gauges.find(g => g.key === key) || { percent: null, resetsAt: null };
    return { session: byKey('session'), weekly: byKey('weekly') };
}

// Build standardised usage response from raw API data.
//
// `definitions` is the merged gauge registry; callers with user overrides pass
// theirs, and the built-in table is used otherwise.
function processApiResponse(apiResponse, creditsData, overageData, accountInfo, definitions) {
    const data = extractFromSchema(apiResponse, USAGE_API_SCHEMA);
    const monthlyCredits = processOverageData(overageData);
    const prepaidCredits = processPrepaidData(creditsData);

    const gauges = resolveGauges(apiResponse, { definitions });
    const { session, weekly } = resetGauges(gauges);

    return {
        // Null when the account has no 5-hour limit (verified Ultra accounts).
        usagePercent: session.percent ?? null,
        // Rendered against the clock at display time, so cached data never drifts.
        resetsAt: session.resetsAt || null,
        usagePercentWeek: weekly.percent ?? 0,
        resetsAtWeek: weekly.resetsAt || null,
        // Older bundles sharing the on-disk cache still read these durations.
        resetTime: calculateResetTime(session.resetsAt),
        resetTimeWeek: calculateResetTime(weekly.resetsAt),
        scopedWeekly: normaliseScopedWeekly(gauges, data),
        extraUsage: data.extraUsage.value,
        prepaidCredits: prepaidCredits,
        monthlyCredits: monthlyCredits,
        accountInfo: accountInfo,
        timestamp: new Date(),
        rawData: apiResponse,
        schemaVersion: getSchemaInfo().version,
    };
}

// Recompute derived fields missing from a cached usageData. The cross-window
// cache can be written by an older resident bundle whose shape predates a
// field, so anything derivable is recomputed from the cached rawData rather
// than trusted absent. An empty scopedWeekly array is a real value (the
// payload reported no scoped caps) and is left alone.
function upgradeCachedUsage(usageData) {
    if (!usageData || !usageData.rawData) return usageData;
    if (usageData.scopedWeekly === undefined) {
        const data = extractFromSchema(usageData.rawData, USAGE_API_SCHEMA);
        usageData.scopedWeekly = normaliseScopedWeekly(resolveGauges(usageData.rawData), data);
    }
    if (usageData.limits === undefined) {
        usageData.limits = usageData.rawData.limits || null;
    }
    if (usageData.resetsAt === undefined || usageData.resetsAtWeek === undefined) {
        const { session, weekly } = resetGauges(resolveGauges(usageData.rawData));
        if (usageData.resetsAt === undefined) usageData.resetsAt = session.resetsAt || null;
        if (usageData.resetsAtWeek === undefined) usageData.resetsAtWeek = weekly.resetsAt || null;
    }
    return usageData;
}

function getSchemaInfo() {
    return {
        version: '2.0',
        usageFields: Object.keys(USAGE_API_SCHEMA),
        overageFields: Object.keys(OVERAGE_API_SCHEMA),
    };
}

module.exports = {
    USAGE_API_SCHEMA,
    getNestedValue,
    extractFromSchema,
    processOverageData,
    processPrepaidData,
    calculateResetTime,
    processApiResponse,
    upgradeCachedUsage,
    getSchemaInfo,
};
