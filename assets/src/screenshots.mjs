// Project:   Claudemeter
// File:      assets/src/screenshots.mjs
// Purpose:   Capture the README status bar and tooltip screenshots by driving
//            VS Code with the dev build and the claudemeter.simulate.* commands.
// Language:  JavaScript (ESM, Node 24)
//
// Usage (from the repo root, after `npm run build`):
//   npm i --no-save playwright-core
//   node assets/src/screenshots.mjs <outDir>
//
// Writes status-bar-default.png, status-bar-all-warnings.png and tooltip-raw.png,
// all at 2x. The tooltip shows the live account, so redact it with
// redact.py before it goes anywhere.
//
// License:   MIT
// Copyright: (c) 2026 HYPERI PTY LIMITED

/* global Image, window, OffscreenCanvas, btoa -- used inside win.evaluate, which runs in the VS Code window */
import { _electron as electron } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const CODE = process.env.VSCODE_BIN || '/usr/share/code/code';
const outDir = path.resolve(process.argv[2] || 'screenshots');

// Claude Code's default compact window, whatever the local settings say, so
// the `|` sits at 367K and the tooltip names the source as (auto).
const DEFAULTS = [
    ['Simulate Context Window', '1m'],
    ['Simulate Auto-Compact Window', 'auto'],
];

const BAR_SHOTS = [
    {
        file: 'status-bar-default.png',
        commands: [
            ...DEFAULTS,
            ['Simulate Tokens Used', 150000],
            ['Simulate Session %', 'none'],
            ['Simulate Weekly %', 40],
            ['Simulate Scoped Weekly Caps', 'Fable=15'],
        ],
    },
    {
        file: 'status-bar-all-warnings.png',
        commands: [
            ...DEFAULTS,
            ['Simulate Tokens Used', 362000],
            ['Simulate Session %', 'none'],
            ['Simulate Weekly %', 95],
            ['Simulate Scoped Weekly Caps', 'Fable=88'],
            ['Toggle Threshold Icons', 'on'],
            ['Simulate Happy-Hour', 'on'],
        ],
    },
];

async function launch() {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'claudemeter-shots-'));
    fs.mkdirSync(path.join(profile, 'user', 'User'), { recursive: true });
    fs.writeFileSync(path.join(profile, 'user', 'User', 'settings.json'), JSON.stringify({
        'claudemeter.debug': true,
        'claudemeter.nopilot.enabled': false,
        'workbench.startupEditor': 'none',
        'workbench.colorTheme': 'Default Dark Modern',
        'security.workspace.trust.enabled': false,
        'update.mode': 'none',
        'telemetry.telemetryLevel': 'off',
    }));
    const app = await electron.launch({
        executablePath: CODE,
        args: [
            `--user-data-dir=${path.join(profile, 'user')}`,
            `--extensions-dir=${path.join(profile, 'extensions')}`,
            `--extensionDevelopmentPath=${REPO}`,
            '--disable-workspace-trust',
            '--skip-welcome',
            '--skip-release-notes',
            '--new-window',
            REPO,
        ],
        timeout: 60_000,
    });
    const win = await app.firstWindow();
    // A fixed viewport keeps Playwright's screenshots in window pixels once the zoom is applied.
    await win.setViewportSize({ width: 2800, height: 1000 });
    await win.waitForSelector('.part.statusbar', { timeout: 60_000 });
    await win.waitForTimeout(8000);
    return { app, win, profile };
}

// Zoom after the simulate commands run: under zoom they don't reach the extension.
async function setZoom(app, win, factor) {
    await app.evaluate(({ BrowserWindow }, f) => {
        for (const w of BrowserWindow.getAllWindows()) w.webContents.setZoomFactor(f);
    }, factor);
    await win.waitForTimeout(2000);
}

async function claudemeterItems(win) {
    return win.$$eval('.part.statusbar .statusbar-item', (els) => els
        .filter((e) => (e.id || '').toLowerCase().includes('claudemeter'))
        .map((e) => {
            const r = e.getBoundingClientRect();
            return { text: e.innerText.trim(), x: r.x, y: r.y, w: r.width, h: r.height };
        })
        .filter((r) => r.w > 0));
}

async function runCommand(win, title, input) {
    await win.keyboard.press('F1');
    await win.waitForSelector('.quick-input-widget input', { state: 'visible' });
    await win.keyboard.type(title);
    await win.waitForTimeout(400);
    await win.keyboard.press('Enter');
    if (input !== undefined) {
        await win.waitForTimeout(400);
        await win.keyboard.type(String(input));
        await win.keyboard.press('Enter');
    }
    await win.waitForTimeout(1500);
}

// Shots are taken at 2x through Electron's zoom factor. Playwright's clip lands
// in the wrong place under that zoom, so each one is cut out of a full-window
// shot, cropped in the window's own canvas. `inset` trims a border.
async function cropShot(win, box, file, inset = 0) {
    const full = await win.screenshot();
    const png = await win.evaluate(async ({ b64, b, pad }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const scale = img.width / window.innerWidth;
        const x = Math.round(b.x * scale) + pad;
        const y = Math.round(b.y * scale) + pad;
        const w = Math.round(b.width * scale) - 2 * pad;
        const h = Math.round(b.height * scale) - 2 * pad;
        const canvas = new OffscreenCanvas(w, h);
        canvas.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
        const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
        let bin = '';
        for (const c of bytes) bin += String.fromCharCode(c);
        return btoa(bin);
    }, { b64: full.toString('base64'), b: box, pad: inset });
    fs.writeFileSync(path.join(outDir, file), Buffer.from(png, 'base64'));
}

async function shootBars() {
    const { app, win } = await launch();
    for (const shot of BAR_SHOTS) {
        await setZoom(app, win, 1);
        await runCommand(win, 'Simulate — Clear All');
        for (const [title, input] of shot.commands) await runCommand(win, title, input);
        await win.waitForTimeout(2500);
        await setZoom(app, win, 2);
        const items = await claudemeterItems(win);
        const bar = await (await win.$('.part.statusbar')).boundingBox();
        const x0 = Math.min(...items.map((i) => i.x)) - 6;
        const x1 = Math.max(...items.map((i) => i.x + i.w)) + 6;
        await cropShot(win, { x: x0, y: bar.y, width: x1 - x0, height: bar.height }, shot.file);
    }
    await app.close();
}

async function shootTooltip() {
    const { app, win } = await launch();
    for (const [title, input] of [...DEFAULTS, ['Simulate Tokens Used', 200000]]) await runCommand(win, title, input);
    // statusBar.js holds the usage tooltip for 30 s between refreshes.
    await win.waitForTimeout(32_000);
    await setZoom(app, win, 2);
    const label = (await claudemeterItems(win)).find((i) => i.text === 'Claude');
    await win.mouse.move(label.x + label.w / 2, label.y + label.h / 2);
    const hover = win.locator('.monaco-hover, .workbench-hover').filter({ visible: true, hasText: /Claudemeter v/ }).last();
    await hover.waitFor({ timeout: 15_000 });
    await win.waitForTimeout(1200);
    // The inset keeps the hover's blue focus border out of redact.py's search for the email link.
    await cropShot(win, await hover.boundingBox(), 'tooltip-raw.png', 3);
    await app.close();
}

fs.mkdirSync(outDir, { recursive: true });
await shootBars();
await shootTooltip();
console.log(`wrote ${outDir}`);
