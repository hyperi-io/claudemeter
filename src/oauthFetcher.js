// Project:   Claudemeter
// File:      oauthFetcher.js
// Purpose:   Browserless usage fetch via the Claude Code OAuth token.
// Language:  JavaScript (CommonJS)
//
// Reads the SAME OAuth access token Claude Code uses -- CLI *or* the VS
// Code extension share one credential store per config dir -- and calls
// the first-party endpoints on api.anthropic.com that back Claude Code's
// own /usage:
//
//   GET /api/oauth/usage    -> five_hour / seven_day / *_opus / *_sonnet
//                              / extra_usage / spend / limits[]
//   GET /api/oauth/profile  -> account + organization (org type, rate
//                              limit tier) + application
//
// claude.ai's own API rejects this Bearer (403 account_session_invalid), so these are the only token routes to usage.
//
// Token lifecycle is NOT ours: tokenSource reads fresh every call and we
// never refresh (see tokenSource.js for why self-refresh would log the
// user out). On a 401 we re-read once -- covers a rotation that landed
// between our read and the request -- then surface NO_OAUTH_TOKEN so the
// caller can prompt `claude auth login`.
//
// vscode-free by design: `node src/oauthFetcher.js`.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

const { processApiResponse } = require('./apiSchema');
const { readToken, readAllTokens } = require('./tokenSource');
const { AUTH_REASONS, classifyRejection } = require('./authFailure');

const API_BASE = 'https://api.anthropic.com';
const USAGE_URL = `${API_BASE}/api/oauth/usage`;
const PROFILE_URL = `${API_BASE}/api/oauth/profile`;

// The oauth beta flag gates Bearer access to the /api/oauth endpoints; version is the
// standard API pin. UA identifies us honestly rather than spoofing Chrome.
const OAUTH_HEADERS = {
    'anthropic-beta': 'oauth-2025-04-20',
    'anthropic-version': '2023-06-01',
    Accept: 'application/json',
    'User-Agent': 'claudemeter (oauth-usage)',
};

// Total-request timeout. These are two quick first-party GETs; without a
// bound a hung socket would spin the status-bar spinner for minutes (undici
// has no default overall timeout).
const FETCH_TIMEOUT_MS = 15000;

async function getJson(url, token, timeoutMs = FETCH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            method: 'GET',
            headers: { ...OAUTH_HEADERS, Authorization: `Bearer ${token}` },
            // These endpoints never 3xx. A redirect on a Bearer-bearing request
            // is anomalous -- fail loudly rather than follow it anywhere.
            redirect: 'error',
            signal: controller.signal,
        });
        if (res.status === 401 || res.status === 403) {
            const err = new Error('TOKEN_REJECTED');
            err.status = res.status;
            throw err;
        }
        if (!res.ok) {
            const err = new Error(`API_ERROR_${res.status}`);
            const retryAfter = retryAfterSeconds(res.headers.get('retry-after'));
            if (retryAfter) err.retryAfterSeconds = retryAfter;
            throw err;
        }
        // The timer stays armed through the body, which can stall after the headers.
        return await res.json();
    } catch (e) {
        if (e.name === 'AbortError') throw new Error('FETCH_TIMEOUT');
        throw e; // network / redirect error -- not an auth failure
    } finally {
        clearTimeout(timer);
    }
}

// Retry-After is delay-seconds or an HTTP date (RFC 9110). Null when absent or past.
function retryAfterSeconds(raw) {
    if (!raw) return null;
    const n = Number(raw);
    const secs = Number.isFinite(n) ? n : (Date.parse(raw) - Date.now()) / 1000;
    return Number.isFinite(secs) && secs > 0 ? Math.ceil(secs) : null;
}

// Map /api/oauth/profile into accountInfo, the tier signals profileSelector reads.
function mapAccountInfo(profile) {
    const acc = profile?.account || {};
    const org = profile?.organization || {};
    return {
        name: acc.display_name || acc.full_name || null,
        email: acc.email || null,
        orgName: org.name || null,
        // Raw first-party tier signals (feed profileSelector directly).
        organizationType: org.organization_type || null, // e.g. 'claude_max'
        rateLimitTier: org.rate_limit_tier || null, // e.g. 'default_claude_max_20x'
        // Normalise the plan flags to the 'max'/'pro' vocabulary the context
        // -window resolver and profileSelector expect.
        subscriptionType: acc.has_claude_max ? 'max' : (acc.has_claude_pro ? 'pro' : null),
        subscriptionStatus: org.subscription_status || null,
        billingType: org.billing_type || null,
        // Tri-state, feeding the context-window rules' credits caveat: an
        // absent field must stay null so the caveat cannot fire on a guess.
        creditsEnabled: typeof org.has_extra_usage_enabled === 'boolean'
            ? org.has_extra_usage_enabled
            : null,
        hasClaudeMax: !!acc.has_claude_max,
        hasClaudePro: !!acc.has_claude_pro,
    };
}

// The OAuth usage payload keeps credit/spend inline rather than in the two
// separate claude.ai endpoints. Adapt them to the shapes processApiResponse
// expects. Best-effort -- spend is disabled for most subscription accounts,
// so these commonly resolve to null downstream.
function deriveCreditsArgs(usage) {
    const spend = usage?.spend || null;
    const extra = usage?.extra_usage || null;

    const creditsData = spend && spend.balance != null
        ? {
            remaining_credits: spend.balance.amount_minor,
            currency: spend.balance.currency,
            decimal_places: spend.balance.exponent,
        }
        : null;

    const overageData = extra && extra.is_enabled
        ? {
            is_enabled: true,
            monthly_credit_limit: extra.monthly_limit,
            used_credits: extra.used_credits,
            currency: extra.currency || 'USD',
            decimal_places: extra.decimal_places,
            out_of_credits: extra.utilization != null && extra.utilization >= 100,
        }
        : null;

    return { creditsData, overageData };
}

// The profile changes only with the account, so it is fetched once an hour per
// token. A failed fetch keeps the last answer for that token and is retried after 10 min.
const PROFILE_MAX_AGE_MS = 60 * 60 * 1000;
const PROFILE_RETRY_MS = 10 * 60 * 1000;
let profileCache = null;

// Fetch usage + profile with a given token, mapped into the status-bar shape.
// Usage is CRITICAL (drives the gauges) -- its rejection propagates so a 401
// triggers the caller's rotation re-read. Profile is SECONDARY (identity +
// tier enrichment): if it fails (403 on some org types, a timeout, ...) we
// degrade to null accountInfo rather than sinking a perfectly good usage
// fetch and falsely prompting the user to log in.
async function fetchWithToken(tok) {
    const known = profileCache && profileCache.token === tok.token ? profileCache : null;
    const fresh = known && Date.now() < known.nextAt;
    const [usageR, profileR] = await Promise.allSettled([
        getJson(USAGE_URL, tok.token),
        fresh ? Promise.resolve(null) : getJson(PROFILE_URL, tok.token),
    ]);
    if (usageR.status === 'rejected') throw usageR.reason;
    const usage = usageR.value;

    let accountInfo = known ? known.accountInfo : null;
    if (!fresh) {
        const ok = profileR.status === 'fulfilled' && profileR.value;
        if (ok) accountInfo = mapAccountInfo(profileR.value);
        const nextAt = Date.now() + (ok ? PROFILE_MAX_AGE_MS : PROFILE_RETRY_MS);
        profileCache = { token: tok.token, nextAt, accountInfo };
    }
    const { creditsData, overageData } = deriveCreditsArgs(usage);

    // usage already uses five_hour/seven_day/seven_day_opus/seven_day_sonnet/
    // extra_usage field names -> feeds USAGE_API_SCHEMA verbatim.
    const result = processApiResponse(usage, creditsData, overageData, accountInfo);
    result.tokenMeta = {
        source: tok.source,
        expiresAt: tok.expiresAt,
        scopes: tok.scopes,
    };
    result.limits = usage.limits || null; // normalised {kind,group,percent,...}
    return result;
}

// End-to-end. Throws typed errors the caller maps to UX. `message` keeps the
// coarse NO_OAUTH_TOKEN / AUTH_OVERRIDE contract. `authReason` names which
// failure it was and `authContext` carries what to say about it (see
// authFailure.js); each reason has a different remedy (#57).
async function fetchUsageData() {
    const tok = readToken();
    if (!tok.ok) {
        const err = new Error(tok.reason === 'ENV_OVERRIDE' ? 'AUTH_OVERRIDE' : 'NO_OAUTH_TOKEN');
        err.authReason = tok.reason;
        // Name the store that was actually blank. On macOS the token lives in
        // the Keychain and the config dir holds no credentials file at all, so
        // reporting the directory there points at the wrong place.
        err.authContext = tok.reason === 'ENV_OVERRIDE'
            ? { override: tok.detail }
            : { lookedIn: tok.source === 'keychain' ? 'the macOS Keychain' : tok.detail };
        // Auth-absence, not a transient failure: the usage cache must NOT
        // serve stale subscription numbers over this - the user is logged
        // out / on an API key and should see that, not yesterday's usage.
        err.bypassCache = true;
        throw err;
    }

    try {
        return await fetchWithToken(tok);
    } catch (e) {
        const rejected = e.message === 'TOKEN_REJECTED';
        // A 429 / 5xx / timeout on a valid token stays transient so the shared
        // usage cache can serve last-known usage rather than dropping to the
        // not-logged-in state. An HTTP answer other than a rejection means the
        // token was accepted, so its expiry stamp no longer matters.
        if (!rejected && (!tok.expired || /^API_ERROR_/.test(e.message))) throw e;

        // Only a rejection justifies spending more requests. Retrying an
        // endpoint that just rate-limited us would amplify the very failure.
        if (rejected) {
            const retried = await retryOtherStores(tok);
            if (retried) return retried;
        }

        const err = new Error('NO_OAUTH_TOKEN');
        if (rejected) {
            err.authReason = classifyRejection(e.status, tok.expired);
            err.httpStatus = e.status || null;
            err.authContext = { cause: e.status ? `HTTP ${e.status}` : 'token rejected' };
            err.bypassCache = true;
        } else {
            // Expired-looking token plus a transient failure. Nothing was
            // rejected, so the expiry stays advisory: name it, but leave
            // bypassCache off so the cache can keep the gauges up.
            err.authReason = AUTH_REASONS.TOKEN_EXPIRED;
            err.authContext = { cause: e.message };
        }
        throw err;
    }
}

// Claude Code may have just rotated the token, so re-read both stores fresh
// (bypassing the Keychain TTL) and try each DISTINCT token that is not the one
// just refused. Covering both stores stops a rejected token in the preferred
// one dead-ending while the other holds a good token (#50). Returns the usage
// result, or null when no candidate worked.
async function retryOtherStores(refused) {
    for (const cand of pickRetryCandidates(refused.token, readAllTokens({ fresh: true }))) {
        try {
            return await fetchWithToken(cand);
        } catch {
            // That store is no better -- fall through to the next.
        }
    }
    return null;
}

// Each DISTINCT non-expired stored token that is not the one just refused,
// Keychain first. De-duplicating by token value matters because both stores
// commonly hold the same token, and retrying it would spend a second round of
// requests to learn what the first already proved.
function pickRetryCandidates(refusedToken, stores) {
    const seen = new Set([refusedToken]);
    const candidates = [];
    for (const cand of [stores.keychain, stores.file]) {
        if (!cand || cand.expired || seen.has(cand.token)) continue;
        seen.add(cand.token);
        candidates.push(cand);
    }
    return candidates;
}

module.exports = {
    fetchUsageData,
    getJson,
    retryAfterSeconds,
    pickRetryCandidates,
    deriveCreditsArgs,
};

// Standalone smoke test: `node src/oauthFetcher.js`. Redacts identity.
if (require.main === module) {
    (async () => {
        try {
            const r = await fetchUsageData();
            const redacted = {
                ...r,
                accountInfo: {
                    ...r.accountInfo,
                    name: r.accountInfo.name ? '<name>' : null,
                    email: r.accountInfo.email ? '<redacted>' : null,
                    orgName: r.accountInfo.orgName ? '<org>' : null,
                },
                rawData: '<omitted>',
            };
            console.log(JSON.stringify(redacted, null, 2));
        } catch (e) {
            console.error('FAILED:', e.message, e.detail ? `(${e.detail})` : '');
            process.exit(1);
        }
    })();
}
