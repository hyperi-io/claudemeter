# Security

What Claudemeter ships, what it reads and logs, and how to report a vulnerability.

## Reporting a vulnerability

Please email security reports to `security@hyperi.io`. Do not open public
GitHub issues for vulnerabilities. We aim to acknowledge within 72 hours
and to ship a fix or formal mitigation within two weeks for high-severity
issues.

## What's in the published bundle

The marketplace artifact `dist/extension.js` is built from `extension.js`
via `node esbuild.js --production`.

Claudemeter has **zero runtime dependencies** (`package.json` has no
`dependencies` key at all). It ships no browser, no Chromium, and no
scraping stack - usage is fetched with the platform `fetch` from the
first-party `api.anthropic.com` OAuth endpoints. The only third-party
packages are dev-only (`esbuild`, `@vscode/vsce`, `eslint`, `vitest`),
which never reach an installed extension.

## Advisories

Policy: **no advisory stays open without a decision.** When Dependabot
fires:

1. If the audit says `npm audit fix` resolves it, ship the lockfile fix
   and let GitHub auto-close the alert on next scan.
2. If the audit says `--force` (semver-major downgrade or breaking
   change), open a draft change and weigh the regression risk against
   the actual reach. Don't accept the downgrade without a written
   justification in the commit body.
3. If neither (1) nor (2) applies - the chain is stuck on
   upstream - dismiss the alert with one of the GitHub-provided
   reasons (`tolerable_risk`, `not_used`, `inaccurate`) and a comment
   that links here, so a future maintainer can find the rationale.

Accepted today: `minimatch <=11.0.7` (moderate, GHSA-c859-jr93-m5j4 and GHSA-g3hv-75wg-m249), reached through `@vscode/vsce -> minimatch@10`. vsce runs only in `npm run package` and the release pipeline, and matches only our own `.vscodeignore` patterns, so no untrusted pattern reaches it. vsce 4.1.1 is the latest and pins `minimatch ^10.2.6`, and the fixes ship only in 11.x. We re-check when vsce moves to minimatch 11.

## Credentials handling

- Claudemeter reads Claude Code's existing OAuth token from the shared
  store it writes - the macOS Keychain, or `~/.claude/.credentials.json`
  on Linux/Windows. Both are resolved the way Claude Code resolves them,
  so `CLAUDE_CONFIG_DIR` moves the file and scopes the Keychain item to
  that directory. Claudemeter reads only the item that directory maps to
  and never searches the Keychain. It reads the token fresh per fetch and never
  copies, persists, or writes it back - so it cannot disturb Claude
  Code's own login.
- The token is used only as the `Authorization: Bearer` header to
  `https://api.anthropic.com`. Requests set `redirect: 'error'` so a
  Bearer-bearing request is never followed to another host.
- Claudemeter never refreshes the token. Claude Code owns the token
  lifecycle, and Anthropic rotates refresh tokens. Claudemeter only
  tracks the current value, so it cannot invalidate Claude Code's
  session.
- Debug logs (rotated under the config dir, max 256 KB by default) and
  the **Dump State** report never include the token - only its
  presence, source, scopes, and expiry. If you find a log that leaks a
  token, please report per the section above.

## Logging and bug reports - designed to be shareable

The debug log and the **Dump State** report are built to be pasted into a
public GitHub issue. Redaction is automatic. By design they carry:

- No token or credentials, only token presence, source, scopes and expiry.
- No account name or email. The state dump reports account presence and org type (e.g. `Personal`). `src/oauthFetcher.js`'s CLI smoke test redacts name and email too.
- No username in paths. Every logged line goes through `scrubHome()` (`src/utils.js`), which swaps the home directory for `~`.

What does appear, deliberately: plan/tier strings, usage percentages,
token counts, timestamps, and your own **project folder names**. The
gauge is project-scoped, so a folder name is often what pins down a
"wrong project" report.

The redaction is automatic, so the output should be safe to post as-is.
We do not warrant every environment though - **read it before you attach
it, and cut anything you would rather not share.** On our side it is a
maintained invariant. A change that adds identifying data to a log or the
state dump is a defect - report it.
