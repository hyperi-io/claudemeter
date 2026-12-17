<table>
<tr>
<td valign="top" width="334"><img src="assets/tooltip.png" alt="Tooltip" width="334"></td>
<td valign="top">

## Claudemeter - Monitor your Claude Code usage as you go

Session, weekly and context usage live in your status bar, so you pace yourself instead of reacting. Context-rot awareness across every Claude plan.

- Session limits
- Weekly limits
- Limit consumption and reset times
- Claude service status
- Context rot indication
- Claude session and login all local to device
- Open source: <https://github.com/hyperi-io/claudemeter>

</td>
</tr>
</table>

[![GitHub Issues](https://img.shields.io/github/issues/hyperi-io/claudemeter)](https://github.com/hyperi-io/claudemeter/issues)
[![GitHub Stars](https://img.shields.io/github/stars/hyperi-io/claudemeter)](https://github.com/hyperi-io/claudemeter)

---

## Status Bar Default

<img src="assets/status-bar-default.png" alt="Status Bar Default" width="569">

The `|` in Tk marks the auto-compact point. Yellow and red count down to it, as [the tier table](#how-yellow--red-defaults-differ-by-account-tier) shows.

## Status Bar All Warnings

<img src="assets/status-bar-all-warnings.png" alt="Status Bar All Warnings" width="721">

## Like Claudemeter?

If it saves you a surprise limit or a context-rot faceplant, a moment to [star it on GitHub](https://github.com/hyperi-io/claudemeter) or leave a [rating on the Marketplace](https://marketplace.visualstudio.com/items?itemName=hypersec.claudemeter&ssr=false#review-details) would be appreciated. It helps other Claude Code users find it, and it tells us the work is worth carrying on.

## Context Window Detection

Claudemeter automatically detects your context window size - no manual configuration needed.

The context window is a property of the **model**, not the plan. Opus 4.7 and later (4.8, 5, 5.5), Sonnet 5 and later, Fable and Haiku 5.5 run a **1M window on every plan** in Claude Code, with no `[1m]` suffix required. Opus 4.6 and Sonnet 4.6 reach the same 1M only through their `[1m]` variant, and two credit caveats gate it: Pro needs usage credits enabled for Opus 4.6, and Sonnet 4.6 needs them on every paid plan bar usage-based Enterprise. Everything else falls back to 200K.

Because Claude Code strips the `[1m]` suffix from model IDs before writing them to session logs, and because Claude Code's own `s1mAccessCache` can go stale, claudemeter can't rely on any single source. Instead it uses a priority chain and labels the result honestly in the tooltip:

1. **User override** - `claudemeter.tokenLimit` setting, if set (authoritative)
2. **Explicit alias suffix** - `claudeCode.selectedModel: "opus[1m]"` (authoritative)
3. **JSONL suffix** - a model ID with `[Nm]` in session logs (authoritative, rare in practice)
4. **Model rule table** - the model family and version from session logs, matched against a data-driven rule table (`opus-4.7+`, `opus-4.6+`, `sonnet-5+`, `sonnet-4.6+`, `fable-5+`, `haiku-5.5+` -> 1M). The plan is read only to apply Anthropic's credit caveats, and a rule is withheld only when the plan is *known* to be affected AND credits are *known* to be off - an unreadable plan never costs you the window
5. **Claude Code's `s1mAccessCache`** - used only as a last-resort corroborating signal, never as a negative
6. **Observed usage snap-to-tier** - if all authoritative signals fail but observed tokens exceed 200K, snap up to the next known tier (200K -> 1M -> 2M) and label the result as `(inferred)`
7. **Standard fallback** - 200K

The tooltip shows the source:

- `Context: 1.0M` - from an authoritative signal (user override, explicit alias, JSONL suffix)
- `Context: 1.0M (configured)` - from Claude Code's own eligibility cache
- `Context: 1.0M (inferred)` - from a rule-table match or observed-usage snap
- `Context: 200K` - standard fallback, no signal

Rules match on a numeric `minVersion`, so a later point release with the same window needs no code change. To override auto-detection, set `claudemeter.tokenLimit` to a specific value.

## Why the context-rot meter exists

> The Tk gauge can turn **light blue at ~400K tokens used**, **dark blue
> at ~650K**, and **yellow / red as Claude approaches auto-compact** -
> *before* the existing yellow warning fires on a 200K-window account.
> These tiers exist because Claude's effective recall degrades long
> before the auto-compact trigger fires, and because the *meaning* of
> "X% used" changes dramatically with window size.

The blue tiers track the current model. On Opus 4.8 they sit at **~400K (light) / ~650K (dark)** on a 1M window, later than the 4.7-era 300K / 500K, because 4.8 keeps ~79% of its 256K retrieval score at 1M where 4.7 kept ~52%. Nobody has published 4.8 data between 256K and 1M, so the positions are a judgement call biased early for cache-heavy coding use. The benchmarks, the Opus 4.7 regression that started this, and the re-check log are in [docs/context-rot.md](docs/context-rot.md).

### What this means in practice

The failure mode users describe most consistently:

> "Claude does the right thing for the immediate ask but violates a
> rule from the original brief."

That happens *before* the existing yellow / red tiers fire. Light blue
(~400K tokens used) and dark blue (~650K) are the new advisory tiers
that flag this window - colour first, with a tooltip recommendation
pointing at `/compact` *on your terms*.

### How yellow / red defaults differ by account tier

The yellow and red Tk tiers are about one thing: **how much runway you
have before Claude compacts and drops its brain**. Auto-compact is
when Claude Code summarises the conversation to free up context;
everything that doesn't survive the summary is lost from the model's
working memory. You usually notice it as Claude suddenly forgetting a
rule from earlier in the session.

Auto-compact fires about 33K tokens short of the **auto-compact window**, not at a fixed percentage. On native-1M models (Fable, Sonnet 5+, Haiku 5.5, Opus 4.7+) Claude Code's default `auto` window is 400K, so a 1M session compacts near 367K. The Tk gauge draws a `|` among the dots at that point.

The window comes from, highest first: `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, the `--autocompact` flag, then `autoCompactWindow` (or `modelSettings[model].autoCompactWindow`) in managed, local, project and user settings. `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` can only move the trigger earlier, and `CLAUDE_CODE_DISABLE_1M_CONTEXT` drops the window to 200K. Claudemeter reads the same sources, including `claudeCode.environmentVariables`, and the tooltip names the one in force.

Yellow and red are **runway in absolute tokens** to that point, so they mean the same on every window:

| Window | Auto-compact window | Yellow at  | Red at     | Compacts near |
|--------|---------------------|------------|------------|---------------|
| 200K   | 200K                | 147K used  | 162K used  | ~167K         |
| 1M     | `auto` (400K)       | 347K used  | 362K used  | ~367K         |
| 1M     | 1M                  | 947K used  | 962K used  | ~967K         |

Red means about 5K tokens to go, so finish your thought. Yellow means about 20K, still safe. When a session runs past the configured point without compacting (Claude Code raised the window), the gauge counts to the full window instead.

The blue **rot** tiers (~400K / ~650K used) are about something
different - quality degradation in long-context multi-step work - and
apply on any window larger than 200K, because a big window is what
makes the 400K / 650K frontier reachable in the first place. They are
not auto-compact warnings, they are "context is getting long enough
that Claude's recall is going to drift" warnings. On the default `auto`
window the session compacts before 400K, so the rot tiers show only
once the auto-compact window is raised.

### Built-in profiles

Each Claude account tier resolves to a built-in threshold profile:

| Profile         | Detected by                              |
|-----------------|------------------------------------------|
| `pro`           | `subscriptionType='pro'`                 |
| `max`           | `rateLimitTier='default_claude_max_5x'`  |
| `ultra`         | `rateLimitTier='default_claude_max_20x'` |
| `max-unknown`   | `subscriptionType='max'` alone           |
| `team-standard` | plan token `claude_team`                 |
| `enterprise`    | plan token `claude_enterprise`           |
| `unknown`       | fallback                                 |

Anthropic renamed Max 5x to Max and Max 20x to Ultra but kept the tier strings. The old profile names `max-5x` and `max-20x` still work in both settings below.

The profile does not decide the window - that comes from the model, per
Context Window Detection above.

The profile sets the yellow / red runway. The blue rot tiers are NOT
profile-gated - they fire whenever the detected context window is
larger than 200K. So a 1M session shows rot regardless of which profile
was detected, a 500K enterprise window shows light-blue rot, and a 200K
session never does (400K is out of reach). Rot follows the window
because tier detection isn't always reliable, but the window almost
always is.

### Customisation

- **Force a profile:** `claudemeter.thresholds.tokens.profileOverride = "ultra"` etc.
- **Override individual thresholds:** edit `claudemeter.thresholds.tokens.profiles` deep-merge map. Example:

  ```json
  "claudemeter.thresholds.tokens.profiles": {
    "ultra": {
      "thresholds": {
        "warningRunwayTokens": 30000
      }
    }
  }
  ```

- **Switch to monochrome (no threshold colouring):** `claudemeter.statusBar.colorMode = "basic"`.
- **Custom hex per tier:** `claudemeter.colors.{rotLight, rotDeep, warning, error}`.

The rationale above stays in the README so users understand the
*why* even if they choose to switch the meter off.

## How It Works

Claudemeter reads the OAuth token Claude Code already stores and calls the same usage endpoints Claude Code's own `/usage` uses (`api.anthropic.com/api/oauth/usage` + `/profile`). Claude Code has evolved, so from 2.5 onwards no browser, no scraping, and no separate login are needed - if you use Claude Code, it just works.

The token lives in the shared Claude Code store: the macOS Keychain (`Claude Code-credentials`) or `~/.claude/.credentials.json` elsewhere. Claudemeter reads it fresh each fetch and watches the store, so a token refresh is picked up automatically. It never refreshes or writes the token back, so it can't disturb your Claude Code login - and the usage always matches whichever account Claude Code is on.

Two independent streams feed the status bar. **Web usage** (session / weekly / opus / sonnet / credits) is account-global and shows in any window. The **Tk context gauge** is per-workspace - read live from the current project's Claude Code session - so an empty window (no project) shows the account gauges but no Tk. Transcripts are read in chunks and tailed, so multi-day sessions with transcripts of hundreds of MB are fine. They are read from `~/.claude/projects`, or `<dir>/projects` when `CLAUDE_CONFIG_DIR` is set. In a [remote window](#remote-ssh-wsl-and-container-windows) claudemeter runs on the remote host beside Claude Code and reads the transcripts there. Multiple VS Code windows share a single web-usage fetch per [`claudemeter.usageRefreshSeconds`](docs/configuration.md#claudemeterusagerefreshseconds) interval, so N windows don't each hit the API and trip its rate limit.

> **Why not a browser?** An earlier build tried this same OAuth approach first, but back then the Claude Code token wasn't authorised for the usage/account API - so the only option was a `sessionKey` cookie from a real browser login, which meant shipping browser automation and hitting Google's anti-automation SSO block. Anthropic has since granted the token that access, so browserless works now. The browser, the cookie, and `playwright-core` are gone. The extension ships with zero runtime dependencies.

## Nopilot

Optional quality-of-life extra. Turns off the VSCode Copilot upsell and telemetry. It changes these settings:

| Group | Setting | To |
| --- | --- | --- |
| Built-in AI surfaces | `chat.disableAIFeatures` | `true` |
| | `chat.agent.enabled` | `false` |
| | `chat.titleBar.signIn.enabled` | `false` |
| | `chat.titleBar.openInAgentsWindow.enabled` | `false` |
| | `chat.detectParticipant.enabled` | `false` |
| | `editor.inlineSuggest.enabled` | `false` |
| Panels that open themselves | `workbench.secondarySideBar.defaultVisibility` | `hidden` |
| | `workbench.startupEditor` | `none` |
| | `workbench.welcomePage.walkthroughs.openOnInstall` | `false` |
| Telemetry and experiments | `telemetry.telemetryLevel` | `off` |
| | `telemetry.feedback.enabled` | `false` |
| | `workbench.enableExperiments` | `false` |
| | `workbench.settings.enableNaturalLanguageSearch` | `false` |
| Nags | `extensions.ignoreRecommendations` | `true` |
| | `workbench.tips.enabled` | `false` |
| | `update.showReleaseNotes` | `false` |
| | `terminal.integrated.initialHint` | `false` |

`chat.disableAIFeatures` also turns off VS Code's native agent host, so skip that group if you run Claude in the built-in chat view rather than the Claude Code panel. The offer stops once that master switch is set, and `(hide)` turns it off for good via [`claudemeter.nopilot.enabled`](docs/configuration.md#claudemeternopilotenabled).

## Installation

- VS Code: [hypersec.claudemeter](https://marketplace.visualstudio.com/items?itemName=hypersec.claudemeter) on the Visual Studio Marketplace.
- VSCodium, Cursor, Windsurf, code-server and other editors that install from Open VSX: [hyperi.claudemeter](https://open-vsx.org/extension/hyperi/claudemeter).

Both are the same build. HyperSec was our name before the rebrand, and a Marketplace publisher ID can't be renamed.

### Prerequisites

- VS Code at or above the floor in `engines.vscode` (`package.json`). The Marketplace enforces it, so an older build will not offer the install.
- Claude Code installed and logged in (the CLI or the official VS Code extension - they share one login). Claudemeter reads that login to show your usage.

## First-Time Setup

If you already use Claude Code, there's nothing to set up - claudemeter reads your existing login and shows usage immediately.

If you're not logged into Claude Code, claudemeter prompts you:

1. Click **Log in** - claudemeter runs `claude auth login` in an integrated terminal.
2. Complete Anthropic's login in your real browser (SSO works - it's Anthropic's own login, not an automated window).
3. Claudemeter detects the new token and refreshes automatically.

If Claude Code isn't installed at all, claudemeter points you at the install docs instead.

Switching Claude Code accounts needs no action: the token in the shared store changes to the new account, and claudemeter's store watcher refetches automatically. Se and Wk go blank until the new account's usage arrives, so the old account's numbers are never shown as the new one's. Multiple VS Code windows running claudemeter at the same time are safe - the session-data file is locked and atomically merged so concurrent writers don't clobber each other.

## Configuration

Open VS Code Settings and search for "Claudemeter". The defaults need no changes. Every setting is in [docs/configuration.md](docs/configuration.md), and these are the ones most people reach for:

| Setting | Default | Does |
| --- | --- | --- |
| [`claudemeter.usageRefreshSeconds`](docs/configuration.md#claudemeterusagerefreshseconds) | `300` | How often Se / Wk are fetched, shared by every window. Raise it if you see 429s |
| [`claudemeter.tokenOnlyMode`](docs/configuration.md#claudemetertokenonlymode) | `false` | Show only the Tk gauge and make no web calls |
| [`claudemeter.tokenLimit`](docs/configuration.md#claudemetertokenlimit) | `0` | Force the context window, `0` detects it |
| [`claudemeter.statusBar.displayMode`](docs/configuration.md#claudemeterstatusbardisplaymode) | `default` | `default`, `minimal` or `compact` (one panel) |
| [`claudemeter.statusBar.usageFormat`](docs/configuration.md#claudemeterstatusbarusageformat) | `barCircle` | Percent or one of four bar styles. `barLight` on Windows and remote windows |
| [`claudemeter.statusBar.tokensDisplay`](docs/configuration.md#claudemeterstatusbartokensdisplay) | `limit` | What the Tk gauge shows beside its bar |
| [`claudemeter.statusBar.colorMode`](docs/configuration.md#claudemeterstatusbarcolormode) | `color` | `basic` turns off tier colours |
| [`claudemeter.thresholds.warning`](docs/configuration.md#claudemeterthresholdswarning) / [`.error`](docs/configuration.md#claudemeterthresholdserror) | `80` / `90` | Yellow and red for Se, Wk and credits |
| [`claudemeter.thresholds.tokens.profiles`](docs/configuration.md#claudemeterthresholdstokensprofiles) | `{}` | Per-profile Tk runway overrides |
| [`claudemeter.colors.*`](docs/configuration.md#claudemetercolorsrotlight) | `""` | Custom hex per Tk tier |
| [`claudemeter.debug`](docs/configuration.md#claudemeterdebug) | `false` | Debug log for bug reports |

## Commands

All commands are available via the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):

- **`Claudemeter: Fetch Claude Usage Now`** - Manually fetch current usage data
- **`Claudemeter: Open Claude Settings Page`** - Open claude.ai/settings in your default browser
- **`Claudemeter: Start New Claude Code Session`** - Start a new token tracking session
- **`Claudemeter: Show Debug Output`** - Open debug output channel
- **`Claudemeter: Log into Claude Code`** - Run `claude auth login` in a terminal (or point you at the install docs if Claude Code isn't installed). Only needed when you're not already logged into Claude Code.
- **`Claudemeter: Dump State (for bug reports)`** - Print a redacted snapshot of current state (identity, resolved org, token presence, live sessions) to an output channel - attach this to issues to speed up diagnosis
- **`Claudemeter: Nopilot - Declutter Built-in AI Surfaces`**, **`Nopilot - Hide the Tooltip Offer`**, **`Nopilot - Undo the Last Apply`** - See [Nopilot](#nopilot)
- **`Claudemeter: Simulate ...`** - Force gauge levels, plan signals and colour modes to preview the status bar. Enabled only while `claudemeter.debug` is on.

## Claudemeter Browser Login No Longer Required

Claude Code changed - its CLI token can now reach the usage API, which it couldn't before. "It just works" now. Install and it works. So as of v2.5+ claudemeter reads that token directly and drops the browser entirely. This also fixes the Google SSO "browser not secure" block, since there's no automated login window any more ([#49](https://github.com/hyperi-io/claudemeter/issues/49)).


## Troubleshooting

### No usage shown / "Not logged into Claude Code"

- Claudemeter reads Claude Code's login. If Claude Code isn't logged in, run **Claudemeter: Log into Claude Code** (or `claude auth login` in a terminal), or just use Claude Code once.
- If Claude Code isn't installed, install it first - see [claude.com/product/claude-code](https://claude.com/product/claude-code).
- If you authenticate Claude Code with `ANTHROPIC_API_KEY` (or Bedrock / Vertex / Foundry) instead of a subscription login, there's no subscription usage to show - the local Tk context gauge still works.

### Usage looks like the wrong account

Claudemeter tracks whichever account Claude Code is on. If it looks wrong, check `claude auth status` - that's the account claudemeter reads. If you run Claude Code with a non-default `CLAUDE_CONFIG_DIR`, claudemeter follows that too.

### Remote-SSH, WSL and container windows

In a Remote-SSH, WSL, Dev Container or Codespaces window, VS Code runs claudemeter on the remote host, the same place it runs Claude Code. Tk reads the remote transcripts, and Se and Wk come from the Claude login on that host, so log in there (**Log into Claude Code** opens a terminal on it).

If claudemeter is installed only on your local machine, VS Code runs it there instead, and Tk is hidden because the transcripts are out of reach. Install it on the remote from the Extensions view (**Install in SSH: ...**).

### Fetch errors

- Run **Claudemeter: Fetch Claude Usage Now** from the Command Palette.
- Run **Claudemeter: Dump State (for bug reports)** and [report an issue](https://github.com/hyperi-io/claudemeter/issues) with the output attached.

### Reporting a bug with a log

If the steps above don't sort it, a log makes diagnosis much quicker:

1. **Turn logging on** - set `claudemeter.debug` to `true` in Settings (optionally set `claudemeter.debugLogFile` to a file path).
2. **Reproduce** the problem.
3. **Grab the log** - run **Claudemeter: Dump State (for bug reports)** for a short redacted snapshot, and **Claudemeter: Show Debug Output** for the fuller channel.
4. **[Open an issue](https://github.com/hyperi-io/claudemeter/issues)** and attach it, with your VS Code and extension versions. The log helps a lot. Include it.

**Safe to share by design.** Claudemeter redacts its logs automatically - no token, no credentials, no email, no account name, and your home directory (username) is stripped from paths. Only your own project folder names remain. Read it before you attach it and cut anything you would rather not share. See Privacy & Security below.

## Privacy & Security

- **No credentials stored**: Claudemeter reads Claude Code's existing OAuth token and never stores, copies, or transmits it anywhere except as the `Authorization` header to `api.anthropic.com`. It never writes to Claude Code's credential store.
- **No data transmission**: Usage data stays on your machine.
- **Zero runtime dependencies**: The extension bundles no third-party runtime packages - no browser, no Chromium, no scraping stack.
- **Shareable logs by design**: **Dump State** and the debug log carry only token *presence*/source/scopes/expiry (never the token), plan/tier, usage percentages, counts and timestamps. No account name, no email, and the home directory (username) is stripped from paths. Your own project folder names remain. Redaction is automatic, the final check is yours - skim it before you post.
- **Open source**: All code is available for review.

## Feedback & Issues

If you encounter any issues or have suggestions:

1. Check the troubleshooting section above
2. Review open issues on [GitHub](https://github.com/hyperi-io/claudemeter/issues)
3. Submit a new issue with:
   - VS Code version
   - Extension version
   - Error messages from the Output panel (View > Output > Claudemeter - Token Monitor)
   - Steps to reproduce

## Authors

<img src="assets/hyperi-lateral.png" alt="HyperI" width="220">


Paying it forward by the hoopy froods at HyperI (formerly HyperSec)
<https://hyperi.io>

## License

MIT License - See LICENSE file for details.

Originally inspired by [claude-usage-monitor](https://github.com/Gronsten/claude-usage-monitor) from Mark Campbell.

---

**Note**: This is an unofficial extension and is not affiliated with Anthropic or Claude.ai.

