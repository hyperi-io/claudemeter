// Contract tests over package.json `contributes`: what VS Code lets a
// workspace override, which settings are live, and which colours exist.

import { describe, it, expect } from 'vitest';
const pkg = require('../../package.json');

const settings = pkg.contributes.configuration.properties;
const colourIds = pkg.contributes.colors.map((c) => c.id);

describe('debug-log settings', () => {
    it('cannot be set by a workspace, so a cloned repo cannot aim the log at a user file', () => {
        for (const key of ['claudemeter.debug', 'claudemeter.debugLogFile', 'claudemeter.debugLogMaxSizeKB']) {
            expect(settings[key].scope, key).toBe('machine');
        }
    });

    it('does not promise an auto-populated path', () => {
        expect(settings['claudemeter.debugLogFile'].description).not.toMatch(/auto-populated/i);
    });
});

describe('legacy Tk percent thresholds', () => {
    it('are marked deprecated but still declared, so migration can find them', () => {
        for (const key of ['claudemeter.thresholds.tokens.warning', 'claudemeter.thresholds.tokens.error']) {
            expect(settings[key], key).toBeDefined();
            expect(settings[key].deprecationMessage, key).toMatch(/thresholds\.tokens\.profiles/);
            expect(settings[key].markdownDeprecationMessage, key).toMatch(/thresholds\.tokens\.profiles/);
        }
    });
});

describe('colour settings nothing reads', () => {
    it('drops the happy-hour colour setting and its theme colour', () => {
        expect(settings['claudemeter.colors.happyHour']).toBeUndefined();
        expect(colourIds).not.toContain('claudemeter.happyHourGreen');
    });

    it('describes colorMode without features that do not exist', () => {
        const text = settings['claudemeter.statusBar.colorMode'].markdownDescription;
        expect(text).not.toMatch(/happy-hour/i);
        expect(text).not.toContain('●');
        // eslint-disable-next-line no-control-regex
        expect(text).toMatch(/^[\x00-\x7F]*$/);
    });
});

describe('Tk profile override', () => {
    it('offers exactly the built-in profiles and their old names, each described, plus auto-detect', () => {
        const { PROFILES, PROFILE_ALIASES } = require('../../src/tk/profiles');
        const s = settings['claudemeter.thresholds.tokens.profileOverride'];
        expect(s.enum).toEqual(['', ...Object.keys(PROFILES), ...Object.keys(PROFILE_ALIASES)]);
        expect(s.enumDescriptions).toHaveLength(s.enum.length);
    });
});

describe('Restricted Mode', () => {
    // Every setting a workspace can set changes display only, so an untrusted folder keeps the extension.
    it('stays enabled in an untrusted workspace', () => {
        expect(pkg.capabilities.untrustedWorkspaces.supported).toBe(true);
    });
});

describe('usage refresh interval', () => {
    // Claude Code sessions poll the same rate-limited endpoint, so the shared fetch stays at 5 min.
    it('defaults to 300 s in the manifest and in the code fallback', () => {
        const fs = require('fs');
        const path = require('path');
        expect(settings['claudemeter.usageRefreshSeconds'].default).toBe(300);
        const src = fs.readFileSync(path.join(__dirname, '../../extension.js'), 'utf8');
        expect(src).toMatch(/get\('usageRefreshSeconds', 300\)/);
    });
});
