//  Project:      Claudemeter
//  File:         src/tk/profileSelector.js
//  Purpose:      Map Claude account detection signals to a Tk profile.
//
//                Implementation is an EXPLICIT if-else priority chain
//                sorted by signal specificity (most-specific first), NOT
//                an iteration over the PROFILES object. Array-position
//                coupling is invisible and breaks silently when entries
//                are inserted in the wrong order. An explicit chain forces
//                anyone adding a profile to ALSO add a branch here, with
//                the precedence visible at a glance.
//
//                String comparisons are EXACT (no normalisation). Verbatim
//                Anthropic strings come from the credential store and the
//                OAuth /profile response; they are compared as-is.
//
//                organizationType comes from ~/.claude.json oauthAccount
//                and /profile's organization_type. 'claude_team' and
//                'claude_enterprise' pick an org profile, 'claude_max' and
//                'claude_pro' stand in for a missing plan token. orgType
//                ('Team', 'Enterprise') is the bootstrap API's spelling. Do not
//                import or call formatSubscriptionType /
//                formatRateLimitTier here - those are display formatters
//                and a parallel-normalisation hazard.
//
//                'unknown' fallback emits a one-time output-channel warning
//                so users with detection-failure scenarios can see the
//                signals that landed. The flag is module-level and reset
//                on explicit account-switch via resetUnknownWarning().
//
//  License:      MIT
//  Copyright:    (c) 2026 HYPERI PTY LIMITED

const { PROFILES } = require('./profiles.js');

const PLAN_BY_ORG_TYPE = { claude_max: 'max', claude_pro: 'pro' };

let hasWarnedUnknown = false;

/**
 * Resolve detection signals -> Tk profile.
 *
 * @param {{ subscriptionType?: string, rateLimitTier?: string, orgType?: string, organizationType?: string }} signals
 * @param {{ appendLine: (msg: string) => void } | null} logger - optional output channel
 * @returns {object} a profile from PROFILES (never null - always falls back to 'unknown')
 */
function selectProfile(signals, logger = null) {
    const organizationType = signals?.organizationType;
    // /profile names a personal plan by organization type where the credentials carry no plan token.
    const subscriptionType = signals?.subscriptionType
        || PLAN_BY_ORG_TYPE[organizationType];
    const rateLimitTier = signals?.rateLimitTier;
    const orgType = signals?.orgType;
    const isEnterprise = orgType === 'Enterprise' || organizationType === 'claude_enterprise';
    const isTeam = orgType === 'Team' || organizationType === 'claude_team';

    // Most specific first - both subscriptionType AND rateLimitTier set
    if (subscriptionType === 'max' && rateLimitTier === 'default_claude_max_20x') {
        return PROFILES['max-20x'];
    }
    if (subscriptionType === 'max' && rateLimitTier === 'default_claude_max_5x') {
        return PROFILES['max-5x'];
    }

    // One field set
    if (subscriptionType === 'max') return PROFILES['max-unknown'];
    if (isEnterprise)               return PROFILES['enterprise'];
    if (isTeam)                     return PROFILES['team-standard'];
    if (subscriptionType === 'pro') return PROFILES['pro'];

    // Fallback
    if (!hasWarnedUnknown && logger && typeof logger.appendLine === 'function') {
        logger.appendLine(
            `[claudemeter] profile detection fell through - using 'unknown' (signals: ${JSON.stringify({ subscriptionType, rateLimitTier, orgType, organizationType })})`
        );
        hasWarnedUnknown = true;
    }
    return PROFILES['unknown'];
}

/**
 * Reset the one-time 'unknown' warning flag. Call on explicit
 * account-switch events so the warning re-emits if detection still
 * fails after the switch.
 */
function resetUnknownWarning() {
    hasWarnedUnknown = false;
}

module.exports = { selectProfile, resetUnknownWarning };
