//  Project:      Claudemeter
//  File:         src/tk/profiles.js
//  Purpose:      Data: built-in Tk-threshold profiles per Claude account tier.
//
//                Each profile carries threshold values + optional UI overrides.
//                Detection-signal mapping is NOT on the profile object - it
//                lives in src/tk/profileSelector.js as an explicit priority
//                chain. Profiles are pure data; selection is pure code.
//
//                Adding a new tier: add an entry here AND add an explicit
//                branch to selectProfile() in profileSelector.js. No
//                iteration-order coupling - the profile name is the only
//                link between the two files.
//
//                'team-premium' is intentionally absent - it ships when the
//                verbatim Anthropic detection strings are observable.
//
//                No profile turns rot off. Rot is gated on the WINDOW in
//                thresholds.js (>200K), not on the profile, because on macOS
//                the credentials live in the Keychain and detection often
//                falls back to 'unknown' - profile-gating would switch rot
//                off for exactly the 1M sessions that need it.
//
//                The context window is a property of the MODEL and the
//                SURFACE, not the plan: in Claude Code every paid plan gets
//                1M on Sonnet 5 / Fable 5 / Opus 4.6+. Do not reintroduce
//                per-plan window assumptions here - contextWindowResolver
//                owns the window and these profiles only carry thresholds.
//
//  License:      MIT
//  Copyright:    (c) 2026 HYPERI PTY LIMITED

// Standard threshold values shared by most profiles
const STANDARD_RUNWAY = Object.freeze({
    compactReserveTokens: 33_000,
    warningRunwayTokens:  20_000,
    errorRunwayTokens:     5_000,
});

// The early end of docs/context-rot.md's 400-550K and 650-800K bands, because preloaded context brings rot on sooner.
const STANDARD_ROT = Object.freeze({
    rotLightTokens:  400_000,
    rotDeepTokens:   650_000,
});

const PROFILES = Object.freeze({
    pro: Object.freeze({
        name: 'pro',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    'max-5x': Object.freeze({
        name: 'max-5x',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    'max-20x': Object.freeze({
        name: 'max-20x',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    'max-unknown': Object.freeze({
        name: 'max-unknown',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    'team-standard': Object.freeze({
        name: 'team-standard',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    enterprise: Object.freeze({
        name: 'enterprise',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),

    unknown: Object.freeze({
        name: 'unknown',
        thresholds: Object.freeze({ ...STANDARD_RUNWAY, ...STANDARD_ROT }),
    }),
});

module.exports = { PROFILES };
