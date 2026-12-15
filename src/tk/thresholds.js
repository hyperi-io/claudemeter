//  Project:      Claudemeter
//  File:         src/tk/thresholds.js
//  Purpose:      Pure 5-tier resolver for the Tk (token) gauge.
//
//                Anchored to absolute tokens - both used and contextWindow
//                are token counts. The auto-compact "imminent" runway and
//                the rot frontier are absolute concerns; expressing them
//                in tokens (not percent) keeps the model consistent with
//                Claude Code's reserve-based auto-compact trigger.
//
//                Yellow / red thresholds are computed from the profile's
//                runway tokens relative to the auto-compact reserve:
//                  compactPoint = compactWindow - compactReserveTokens
//                compactWindow is the auto-compact window (src/autoCompact.js),
//                400K on `auto` for native-1M models, else the context window.
//                  red  fires when used >= compactPoint - errorRunwayTokens
//                  yellow fires when used >= compactPoint - warningRunwayTokens
//
//                Rot tiers fire on absolute used, gated by a >200K window -
//                NOT the account profile (unreliable - e.g. macOS keeps
//                creds in the Keychain not a file, so the profile falls
//                back to 'unknown'). A big window makes the 400K/650K
//                frontier reachable - on a 200K window it never fires:
//                  rotDeep  when used >= rotDeepTokens  (default 650K)
//                  rotLight when used >= rotLightTokens (default 400K)
//                Defaults track Opus 4.8's gentler long-context curve - see
//                docs/context-rot.md (re-check 7 Jul 2026). The frontier is
//                a model property, so it is the same whether it comes from a
//                profile's explicit values or these defaults.
//
//                Pure JS - no vscode dependency, no I/O, fully testable.
//
//  License:      MIT
//  Copyright:    (c) 2026 HYPERI PTY LIMITED

const STANDARD_LIMIT = 200_000;
const DEFAULT_ROT_LIGHT_TOKENS = 400_000;
const DEFAULT_ROT_DEEP_TOKENS = 650_000;

/**
 * Token count at which Claude Code auto-compacts: the auto-compact window less
 * the reserve, or the percentage override's point when that comes first.
 *
 * @param {object} profile - profile object from src/tk/profiles.js
 * @param {number} compactWindow - auto-compact window in tokens
 * @param {number|null} [pct] - CLAUDE_AUTOCOMPACT_PCT_OVERRIDE, 1-100
 * @returns {number}
 */
function compactPointFor(profile, compactWindow, pct = null) {
    const reserved = compactWindow - (profile?.thresholds?.compactReserveTokens ?? 0);
    return pct ? Math.min(reserved, Math.floor(compactWindow * pct / 100)) : reserved;
}

/**
 * Resolve the Tk tier for a given (used, profile, contextWindow) tuple.
 *
 * @param {number} used - tokens used in the current context (>= 0)
 * @param {object} profile - profile object from src/tk/profiles.js (with .thresholds)
 * @param {number} contextWindow - context window size in tokens (e.g. 200_000, 1_000_000)
 * @param {number} [compactAt] - auto-compact trigger in tokens, from compactPointFor
 * @returns {'normal'|'rotLight'|'rotDeep'|'warning'|'error'}
 */
function getTkLevel(used, profile, contextWindow, compactAt) {
    if (!profile || !profile.thresholds) return 'normal';
    const T = profile.thresholds;

    // Yellow / red count down the runway to the auto-compact trigger.
    const compactPoint = compactAt ?? compactPointFor(profile, contextWindow);
    if (used >= compactPoint - T.errorRunwayTokens)   return 'error';
    if (used >= compactPoint - T.warningRunwayTokens) return 'warning';

    // Rot keys off the window, not the profile - a >200K window is what
    // makes the 400K/650K frontier reachable. Profile may tune the
    // thresholds, else defaults.
    if (contextWindow > STANDARD_LIMIT) {
        const rotDeep = T.rotDeepTokens ?? DEFAULT_ROT_DEEP_TOKENS;
        const rotLight = T.rotLightTokens ?? DEFAULT_ROT_LIGHT_TOKENS;
        if (used >= rotDeep)  return 'rotDeep';
        if (used >= rotLight) return 'rotLight';
    }

    return 'normal';
}

/**
 * Position of `used` within the rot blue zone, for the continuous
 * white→blue gauge gradient. The zone spans [rotLightTokens, yellow),
 * i.e. exactly where getTkLevel returns 'rotLight' or 'rotDeep'.
 *
 *   t = (used - rotLightTokens) / (yellowThreshold - rotLightTokens)
 *
 * Returns null outside the zone (below the rot floor, in warning/error, on
 * a <=200K window, or when the zone collapses) so callers fall back to the
 * discrete normal/warning/error colours.
 *
 * @param {number} used - tokens used in the current context (>= 0)
 * @param {object} profile - profile object from src/tk/profiles.js
 * @param {number} contextWindow - context window size in tokens
 * @param {number} [compactAt] - auto-compact trigger in tokens, from compactPointFor
 * @returns {number|null} t in [0,1), or null when not in the rot zone
 */
function rotGradientT(used, profile, contextWindow, compactAt) {
    if (!profile || !profile.thresholds) return null;
    if (contextWindow <= STANDARD_LIMIT) return null;
    const T = profile.thresholds;

    const compactPoint = compactAt ?? compactPointFor(profile, contextWindow);
    const yellowThreshold = compactPoint - T.warningRunwayTokens;

    const floor = T.rotLightTokens ?? DEFAULT_ROT_LIGHT_TOKENS;
    if (yellowThreshold <= floor) return null;   // zone collapsed
    if (used < floor) return null;               // normal zone
    if (used >= yellowThreshold) return null;    // warning/error zone

    return (used - floor) / (yellowThreshold - floor);
}

/**
 * Where the session auto-compacts, given what the auto-compact resolver found.
 * Claude Code compacts before an API call once the context is past the
 * trigger, so a second call past it with no compact between means a raised
 * window (resumed past it, a large system prompt, /autocompact) and the full
 * window applies. Without the previous call, past the window by one reserve does.
 *
 * @param {object} opts
 * @param {number} opts.used - tokens in the current context
 * @param {number} opts.limit - context window
 * @param {object} opts.profile - Tk profile
 * @param {number|null} [opts.compactWindow] - window from resolveAutoCompactWindow
 * @param {number|null} [opts.compactPct] - CLAUDE_AUTOCOMPACT_PCT_OVERRIDE
 * @param {string|null} [opts.compactSource] - where compactWindow came from
 * @param {number|null} [opts.prevUsed] - context of the API call before, since the last compact
 * @returns {{compactAt: number, compactsEarly: boolean, compactSource: string|null}}
 */
function resolveCompactPoint({
    used, limit, profile, compactWindow = null, compactPct = null, compactSource = null, prevUsed = null,
}) {
    const configured = compactWindow || limit;
    const reserve = profile?.thresholds?.compactReserveTokens ?? 0;
    const trigger = compactPointFor(profile, configured, compactPct);
    const raised = used > configured + reserve
        || (prevUsed !== null && prevUsed >= trigger && used >= trigger);
    const window = raised ? limit : configured;
    const compactAt = compactPointFor(profile, window, compactPct);
    return {
        compactAt,
        compactsEarly: compactAt < compactPointFor(profile, limit),
        compactSource: compactAt < compactPointFor(profile, window) ? 'pct' : compactSource,
    };
}

module.exports = { getTkLevel, rotGradientT, compactPointFor, resolveCompactPoint };
