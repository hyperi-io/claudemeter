# Contributing

This guide covers this repository, which is licensed Apache-2.0 or MIT as its LICENSE file says.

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
