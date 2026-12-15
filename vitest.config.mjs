import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    test: {
        include: ['tests/**/*.test.js'],
        // Intercept `require('vscode')` in source files via a setup file
        // (there's no VS Code extension host under vitest). The setup
        // patches Node's Module resolver so any require('vscode') from
        // source or test code returns a local stub.
        setupFiles: [path.resolve(import.meta.dirname, 'tests/setup.js')],
        coverage: {
            provider: 'v8',
            include: ['src/**/*.js', 'extension.js'],
            // A floor just under the measured figures, so a change that drops coverage fails.
            thresholds: { lines: 85, statements: 84, functions: 87, branches: 75 },
        },
    },
});
