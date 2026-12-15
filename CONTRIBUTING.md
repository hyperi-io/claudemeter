# Contributing

This guide covers this repository, which is licensed MIT as its LICENSE file says.

Thanks for helping out. Please read the "Node version" and "Commits and
releases" sections before opening a PR - they carry the two rules that trip
people up most.

## Issues

- Pick the form that fits: bug report, feature request or task. A maintainer triages it, so leave labels alone.
- Search open and closed issues first. Add to an existing one rather than opening a duplicate.
- Security problems never go in a public issue. Follow the [security policy](https://github.com/hyperi-io/.github/blob/main/.github/SECURITY.md).

## Pull requests

1. Open or find the issue first. One issue, one pull request. No drive-by changes alongside it.
2. Fork and branch from `main`. Members of the organisation branch in the repository itself.
3. Name the issue it fixes, as in `Fixes #NNN`.
4. Title it as a Conventional Commit, such as `fix: handle an empty config file`. A squash merge uses the title as the commit subject.
5. The type sets the release. `fix:` ships a patch and `feat:` a minor, and most changes are `fix:`. Leave versions, tags and the changelog alone, because CI writes them.
6. Don't add a dependency unless the issue asked for one.
7. Run the repository's own checks before you push. Repositories with a `.hyperi-ci.yaml` use `hyperi-ci check`. Read the workflow files too, as some repos add their own steps.

In repositories that use hyperi-ci, pull requests from forks skip CI and every check reads as passed. A maintainer runs the full checks before merging.

## Tests

Change the fewest tests that prove the fix, in this order.

1. Run the existing tests and find the one that should have caught it.
2. Amend that test, or add a case to its table.
3. Write a new test only when nothing existing covers the behaviour.

Test the failure cases, not only the happy path: bad input, empty input, the boundary. Test data is made up or scrubbed. No real hostnames, addresses, tokens, customer names or log lines.

## Using AI tools

You can use AI tools here. Most of us do. But a person opens the issue or pull request, and that person answers for every line of it. So leave AI attribution out: no co-author trailer and no tool named in the change. An agent never files, comments or pushes on its own.

Agents get the cause wrong far more often than they get the code wrong. They see a symptom, find something nearby that looks guilty, and fix that. So whether you are a person or an agent, the rules below are the same.

**Reproduce a bug first.** Run it on the latest release or `main`, and write down the version or commit you ran. If you can't reproduce it, say so.

**Write the root cause out step by step.** From the input to the wrong output, one step a line, each pointing at a file and line or a command you ran. "Probably a race in X" is a guess, not a cause.

**Keep facts and guesses apart.** Facts are things you ran or read, with the output. Guesses are labelled as guesses, with how confident you are and what result would prove them wrong.

**Review your own change before anyone else sees it.** Assume it is wrong. Re-read the diff and every caller of every function you changed, then run the checks again. With an agent, start a fresh session for this, so it isn't marking its own homework.

**Don't push straight away.** Open the pull request only once the cause is written out, the checks pass and the review is done. A draft pull request is fine for asking a question.

Pull requests that skip these get closed without review. Not personal. Reviewer time is the scarce part.

## Licence

Your contribution is licensed under this repository's LICENSE, the same terms everyone receives it under. Section D.6 of GitHub's Terms of Service says so for any licence, and section 5 of the Apache License 2.0 says it again for an Apache repository. There is no sign-off and no contributor agreement to sign.

## Development setup

Prerequisites: the Node.js version pinned in `.nvmrc` (see "Node version"
below), and a VS Code new enough to satisfy `engines.vscode`.

```
npm install          # dev deps only - the extension ships zero runtime deps
npm run build        # bundle src/ + extension.js -> dist/extension.js (esbuild)
npm run watch        # rebuild on change, pair with F5 (Run Extension) in VS Code
npm test             # vitest
npm run lint         # eslint
npm run package      # build a .vsix locally
```

`dist/extension.js` is the actual shipped bundle. Editing `src/*.js` or
`extension.js` has no effect until you rebuild `dist/`. The logo and the
tooltip/marketplace images are generated - edit the sources in
[assets/src/](assets/src/) and re-run their generators, never hand-edit the
output PNGs/SVGs.

## Node version - keep CI in step with the VS Code extension host

VS Code runs extensions inside Electron's bundled Node. **CI must build and
test on the same Node major that the *oldest* VS Code we support runs** - the
`engines.vscode` floor - not the newest Node available. Otherwise a
newer-Node-only feature can pass CI yet break users on the minimum VS Code.

`engines.vscode` is the single source of truth. The same Node major is
mirrored into the workflows' `node-version`, `engines.node`, `.nvmrc`, and the
Renovate Node cap. Run the guard to print the current target and confirm they
all agree:

```
uv run assets/src/deps_node_guard.py
```

**Do not bump Node** - not in the workflows, `engines.node`, or `.nvmrc`, and
do not merge a Renovate PR that raises `node-version` - until `engines.vscode`
is raised to a floor whose extension host runs the newer Node. The Renovate
Node cap is a backstop, not the guarantee.

To lift the Node line (when dropping support for the older VS Code range):
raise `engines.vscode`, run the guard to read the new target, then update the
workflow `node-version`, `engines.node`, `.nvmrc` and the Renovate cap
together, and add the new VS Code -> Node row to the guard's `VSCODE_NODE`
table.

## Commits and releases

- **Conventional Commits.** `fix:` for changes to the shipped code (triggers a
  patch release), `feat:` for user-facing features (minor). **CI-only changes
  - GitHub Actions, workflows, dependency pins that don't reach the bundle -
  are `chore:` and MUST NOT bump the version.** Keep subjects <= 50 chars.
- **Semantic-release owns the version.** Never hand-edit the `version` in
  `package.json`, never edit `CHANGELOG.md`, never create tags. Pushing to
  `main` triggers `.github/workflows/release.yml`, which computes the version
  from the commits, tags, and publishes to the VS Code Marketplace.
- Because a push to `main` publishes, land your work via a PR and let a
  maintainer merge.

## Dependencies

- **Renovate** manages updates as PRs (`renovate.json` extends
  `github>hyperi-io/renovate-config`). Nothing auto-merges - a human reviews
  every update.
- External deps observe a **7-day release-age cooldown**. Security fixes may
  bypass it. GitHub Actions are **pinned to a commit SHA** (`@<sha> # vN`) -
  keep them that way.
- The extension has **zero runtime dependencies**. Everything in
  `package.json` is dev-only (esbuild, vsce, eslint, vitest). Keep it that way.

## For agentic coders

Common ways an AI gets this repo wrong:

| Don't | Do | Why |
|---|---|---|
| Bump Node (or merge a Renovate Node PR) | Keep Node at the guard's target, run `deps_node_guard.py` | CI must match the extension-host Node for the `engines.vscode` floor |
| Edit `package.json` `version` or `CHANGELOG.md` | Land `fix:`/`feat:` commits, let semantic-release version | Semantic-release owns versioning |
| `chore:`-tag a code change, or `fix:`-tag a CI-only change | Match the type to what's affected | Wrong type = wrong (or missing) release |
| Edit `dist/` or the generated `assets/*.png` | Edit `src/`/`assets/src/` and rebuild/regenerate | `dist` and image outputs are build artefacts |
| Push to `main` to "just ship it" | Open a PR | A push to `main` publishes to the Marketplace |

Verify before claiming done: `npm test`, `npm run lint`, `npm run build`, and
for dependency work `uv run assets/src/deps_node_guard.py`.

## Context

### What this is

A VS Code extension (JavaScript, CommonJS, bundled with esbuild) that shows Claude Code session, weekly and context usage in the status bar. It reads Claude Code's own OAuth token and transcripts and never writes to Claude Code's credential store or refreshes its token. It is not a Claude client, and it does not log in for you. System overview: [docs/architecture.md](docs/architecture.md).

### Where things live

| Path | Holds |
|---|---|
| `extension.js` | Entry point. Timers, file watchers, commands, wiring |
| `src/tokenSource.js` | Reads the Claude Code OAuth token (credentials file or macOS Keychain) |
| `src/oauthFetcher.js`, `src/apiSchema.js` | Usage and profile requests to api.anthropic.com, response parsing |
| `src/usageCache.js` | Usage cache shared by every window, one entry per account, file-locked, with the per-account 429/5xx hold |
| `src/claudeDataLoader.js` | Reads Claude Code JSONL transcripts for the Tk gauge |
| `src/autoCompact.js` | Resolves Claude Code's auto-compact window from its settings files and environment |
| `src/sessionTracker.js` | `session-data.json` with atomic writes and the file lock |
| `src/tk/` | Tk profiles, tier thresholds, colours, legacy settings migration |
| `src/statusBar.js`, `src/tooltipComposer.js` | Status bar items and tooltip markdown |
| `src/serviceStatus.js` | Claude Code and API component status from status.claude.com |
| `src/declutter/`, `src/commands/` | Nopilot and the command handlers |
| `tests/unit/`, `tests/integration/` | Vitest suites. `vscode` is mocked in `tests/__mocks__/vscode.js` |

### Commands that prove a change

| Command | Does |
|---|---|
| `npm run build` | esbuild bundle into `dist/extension.js`, which `package.json` `main` points at |
| `npm run package` | Production bundle, then `vsce package` for a `.vsix` |
| `npx vitest run` | Unit and integration tests (`npm test` is the same) |
| `npm run lint` | ESLint over the repo |

Green means the logic holds against a mocked `vscode`. It does not prove the status bar renders in a real window. For that, press F5 (the "Run Extension" launch config) or install the `.vsix`.

### What tends to bite

| Don't | Do | Why |
|---|---|---|
| Hand-bump `package.json` `version` or edit `CHANGELOG.md` | Leave both to semantic-release | `.github/workflows/release.yml` runs on every push to `main`, bumps the version, writes the changelog and publishes |
| Read a transcript with one `readFile` | Go through `claudeDataLoader` | A multi-day transcript outgrows the longest string V8 can hold. It is read in 1 MB chunks, then only the new tail on later reads |
| Add a runtime dependency | Use Node and VS Code built-ins | The extension ships none. Dev dependencies stay in `devDependencies` |
| Gate on `vscode.env.remoteName` | Use `clientSideRemoteName()` | `extensionKind` is `["workspace","ui"]`, so in a remote window the host is usually the remote, where every read is correct. Only the client side must leave Tk blank |
| Refresh or write the OAuth token | Re-read it from the store | Claude Code rotates refresh tokens. A second refresher logs the user out |
| Edit `src/` and expect a running extension to change | Rebuild first (F5 does it) | The host loads `dist/extension.js` |

### Where this sits

- Reads Claude Code's transcripts under `~/.claude/projects` and its OAuth credentials. Claude Code owns both.
- Calls `api.anthropic.com` for usage and profile, and `status.claude.com` for service status.
- Nothing depends on it. It publishes to the VS Code Marketplace as `hypersec.claudemeter`.
