//  Project:      Claudemeter
//  File:         src/tk/colorMap.js
//  Purpose:      SINGLE SOURCE OF TRUTH for Tk-tier colours. Maps each tier
//                to its theme-color ID (used by status bar text), its
//                claudemeter.colors.* setting key (custom hex override), and
//                a fallback hex (used when ThemeColor isn't applicable).
//
//                src/colorResolver.js reads TIER_COLORS (status-bar text
//                colour) and ROT_GRADIENT (the continuous rot ramp, whose
//                anchors colors.rotLight/rotDeep override). No hex constants live
//                anywhere else.
//
//                'normal' maps to null - colorResolver treats null as
//                "no decoration, default text colour".
//
//  License:      MIT
//  Copyright:    (c) 2026 HYPERI PTY LIMITED

const TIER_COLORS = Object.freeze({
    rotLight: Object.freeze({
        theme:   'claudemeter.rotLight',
        setting: 'colors.rotLight',
        hex:     '#6ca0c4',
    }),
    rotDeep: Object.freeze({
        theme:   'claudemeter.rotDeep',
        setting: 'colors.rotDeep',
        hex:     '#4279a1',
    }),
    warning: Object.freeze({
        theme:   'charts.yellow',
        setting: 'colors.warning',
        hex:     '#cca700',
    }),
    error: Object.freeze({
        theme:   'claudemeter.outageRed',
        setting: 'colors.error',
        hex:     '#cc4540',
    }),
    normal: null,
});

// Rot gradient anchors per theme kind, each at least 3:1 on the stock status bar (#181818 dark, #f8f8f8 light).
const ROT_GRADIENT = Object.freeze({
    dark:  Object.freeze({ start: '#eef5fc', end: '#5b8fc4' }),
    light: Object.freeze({ start: '#5b8fc4', end: '#163a63' }),
});

module.exports = { TIER_COLORS, ROT_GRADIENT };
