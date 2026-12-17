# Configuration reference

Every `claudemeter.*` setting. Open VS Code Settings and search for "Claudemeter" to change them.

## `claudemeter.fetchOnStartup`

- **Type**: Boolean
- **Default**: `true`
- **Description**: Automatically fetch usage data when VS Code starts

## `claudemeter.usageRefreshSeconds`

- **Type**: Number
- **Default**: `300`
- **Range**: `30-3600` seconds
- **Description**: How often web usage (session / weekly / opus / sonnet / credits) is refreshed. The account-global usage is fetched once per interval and cached so all VS Code windows share one network call. Claude Code sessions poll the same rate-limited endpoint, so lowering this makes 429s more likely.

## `claudemeter.localRefreshSeconds`

- **Type**: Number
- **Default**: `10`
- **Range**: `5-60` seconds
- **Description**: Local token refresh interval in seconds. Controls how often local Claude Code token data is polled from JSONL files. This is a low-overhead local operation (no web requests). Set higher to reduce CPU usage.

## `claudemeter.tokenLimit`

- **Type**: Number
- **Default**: `0` (auto-detect)
- **Range**: `0-2000000`
- **Description**: Context window token limit override. Set to `0` (default) to auto-detect from Claude Code's model selection. Set manually to force a specific limit.

## `claudemeter.sessionWindowMinutes`

- **Type**: Number
- **Default**: `10`
- **Minimum**: `1`
- **Description**: The live window. The Tk gauge shows the largest session written within this many minutes, so concurrent sub-agent work reflects the heavy orchestrator, not a small sub-task.

## `claudemeter.sessionMaxAgeMinutes`

- **Type**: Number
- **Default**: `30`
- **Minimum**: `1`
- **Description**: The hard deck - max last-modified age for a session file to count at all. The local Claude Code CLI drops an idle session after ~30min and loses its context, so past this a file is treated as dead.

**How the two interoperate:**

- Within `sessionWindowMinutes` (10 min): the largest live session wins.
- Older than that but within `sessionMaxAgeMinutes` (30 min): nothing is live, so the most-recent file's last value is shown (aged-out fallback).
- Older than `sessionMaxAgeMinutes` (30 min): all dead - the gauge blanks to `Tk -` and usage reads 0.

Keep `sessionWindowMinutes` <= `sessionMaxAgeMinutes`.

## `claudemeter.tokenOnlyMode`

- **Type**: Boolean
- **Default**: `false`
- **Description**: Token-only mode - show only the local Tk context gauge, skip fetching web usage (session / weekly / opus / sonnet / credits) from the Claude API. Takes effect immediately, no reload needed.

## `claudemeter.statusBar.displayMode`

- **Type**: String
- **Default**: `default`
- **Options**: `default`, `minimal`, `compact`
- **Description**: Status bar display mode:
  - **default**: Full display with reset times (separate panels)
  - **minimal**: Percentages only (separate panels)
  - **compact**: All metrics in a single panel

## `claudemeter.statusBar.showScopedWeekly`

- **Type**: Boolean
- **Default**: `true`
- **Description**: Show per-model weekly caps in the status bar, one panel each between Wk and Tk (default/minimal modes only). A cap appears only once it is above 0%. These come from the API's own scoped-limit list, so a model Anthropic adds shows up without an extension update.

## `claudemeter.statusBar.showThresholdIcons`

- **Type**: Boolean
- **Default**: `false`
- **Description**: Show a warning glyph on a usage gauge that has crossed its warning or error threshold. Off by default - the gauge colour already carries the tier. Does not affect the Claude platform-status or happy-hour panels, which own their own icons.

## `claudemeter.statusBar.thresholdIcons`

- **Type**: Object
- **Default**: `{}`
- **Description**: Per-gauge override of `showThresholdIcons`, e.g. `{"session": true, "Fable": false}`. Key is a gauge id (`session`, `weekly`, `scoped`, `credits`) or the model name of a scoped cap. The context gauge (Tk) never draws one - its colour is the signal.

## `claudemeter.gauges.labels`

- **Type**: Object
- **Default**: `{}`
- **Description**: Relabel any gauge, e.g. `{"Fable": {"short": "Fbl", "tooltip": "Fable weekly"}}`. Key is a gauge id or a scoped cap's model name; `short` is the status-bar text, `compact` the compact-mode text (falls back to `short`), `tooltip` the tooltip heading. A scoped cap's default short label is derived from its name as two characters - first letter plus the next consonant, so Fable becomes `Fb` - to sit consistently beside `Se`, `Wk` and `Tk`.

## `claudemeter.gauges.definitions`

- **Type**: Object
- **Default**: `{}`
- **Description**: Add or redefine a gauge without waiting for a release. Merges over the built-in registry in `src/gauges.js`, one field at a time. A gauge's `source` says where its value comes from: `limitKind` / `limitGroup` match an entry in the API's `limits[]`, `scoped: true` expands into one gauge per matching entry, and `percentPath` / `resetsAtPath` are dot paths to a named field.

## `claudemeter.statusBar.showCredits`

- **Type**: Boolean
- **Default**: `false`
- **Description**: Show extra usage (spending cap) in status bar (default/minimal modes only)

## `claudemeter.statusBar.showServiceStatus`

- **Type**: Boolean
- **Default**: `true`
- **Description**: Show the Claude Code service status indicator. Displays a warning/error icon if Claude Code or the Claude API it calls is degraded or experiencing an outage. Incidents on other Claude services (claude.ai, the Console) are not shown.

## `claudemeter.happyHour.enabled`

- **Type**: Boolean
- **Default**: `false`
- **Description**: Show the happy-hour status-bar panel during Anthropic's off-peak window. Off by default: Anthropic removed the peak-hour limit reduction on Claude Code for Pro and Max on 2026-05-06, so there is no off-peak bonus left to mark. The panel is kept in case peak-hour throttling returns - set `true` and it comes back, and use `claudemeter.happyHour.peakWindow` if the schedule differs.

## `claudemeter.happyHour.icon`

- **Type**: String
- **Default**: `sparkle`
- **Options**: `sparkle`, `watch`, `zap`, `star`, `beer`, `cocktail`, `wine`, `champagne`, `martini`, `coffee`, `moon`, `sparkles`, `palm`, `party`, `custom`
- **Description**: Glyph to render in the happy-hour panel. The first four are monochrome VS Code codicons (inherit the status-bar text colour, stay unobtrusive). The rest are full-colour emoji. Choose `custom` and set `claudemeter.happyHour.customIcon` to use any glyph.

## `claudemeter.happyHour.customIcon`

- **Type**: String
- **Default**: `""`
- **Description**: Custom glyph for the happy-hour panel. Only used when `claudemeter.happyHour.icon` is `custom`. Accepts any emoji or `$(codicon-name)` syntax.

## `claudemeter.happyHour.peakWindow`

- **Type**: Object
- **Default**: `{ "days": [1,2,3,4,5], "start": "05:00", "end": "23:00", "tz": "America/Los_Angeles" }`
- **Description**: Anthropic's peak-throttling window. Happy hour appears **outside** this window. `days` are `0` (Sunday) through `6` (Saturday). `start` / `end` are `HH:MM` 24-hour format in the given IANA `tz`. Override if Anthropic changes the policy before a claudemeter release ships. Malformed fields fall back to defaults individually (e.g. a bad `tz` still keeps your custom `start` / `end`).

## `claudemeter.statusBar.timeFormat`

- **Type**: String
- **Default**: `countdown`
- **Options**: `12hour`, `24hour`, `countdown`
- **Description**: How to display reset times in the status bar:
  - **12hour**: 12-hour format with AM/PM (e.g., 2:30 PM)
  - **24hour**: 24-hour format (e.g., 14:30)
  - **countdown**: Countdown timer (e.g., 2h 15m)
- Reset times are worked out from the reset timestamp the Claude API returns, each time the bar redraws. A gauge with no reset timestamp shows `-`.

## `claudemeter.statusBar.usageFormat`

- **Type**: String
- **Default**: `barCircle` on macOS and Linux. `barLight` on Windows and in remote windows (SSH, WSL, containers), because the Windows status-bar font renders the circles unevenly and a remote window can't know the client's font. An explicit setting wins.
- **Options**: `percent`, `barLight`, `barSolid`, `barSquare`, `barCircle`
- **Description**: How to display usage values in the status bar:
  - **percent**: Percentage (e.g., 60%)
  - **barLight**: Light blocks (e.g., ▓▓▓░░) - universal default for Windows
  - **barSolid**: Solid blocks (e.g., ███░░)
  - **barSquare**: Squares (e.g., ■■■□□)
  - **barCircle**: Circles (e.g., ●●●○○) - default on macOS/Linux

If your chosen style renders unevenly (mismatched cell widths), pick `barLight` or `barSolid` - Block Elements are the most font-portable option across all three platforms.

## `claudemeter.statusBar.tokensDisplay`

- **Type**: String
- **Default**: `limit` (new in 2.3.3 - previously `both`, auto-migrated to `extended`)
- **Options**: `bar`, `value`, `extended`, `limit`, `count`
- **Description**: Controls the **Tk** (token usage) indicator:
  - **bar**: progress bar / percentage only - `Tk ●●○○○`
  - **value**: bar + current consumption - `Tk ●●○○○ 518k`
  - **extended**: bar + current/max - `Tk ●●○○○ 518k/1m` (same rendering as the pre-2.3.3 `both` default)
  - **limit** _(default)_: bar + max, shown only when greater than the 200K standard context window - `Tk ●●○○○ 1m` on a 1M session, just the bar on a 200K session
  - **count**: token count only, no bar - `Tk 518k/1m`
- Where the context window is inferred, `extended` and `count` drop the `/max`. `limit` still shows it.
- A `|` among the dots marks where Claude Code auto-compacts when that is below the full window, e.g. `Tk ●○|○○○ 1m` for the 400K `auto` window on a 1M model.
- The existing `claudemeter.statusBar.usageFormat` setting still controls the bar/percent half.
- **Migration**: existing configs with `tokensDisplay: both` are auto-rewritten to `extended` on startup. No visible change for those users.

## `claudemeter.statusBar.alignment`

- **Type**: String
- **Default**: `right`
- **Options**: `left`, `right`
- **Description**: Status bar alignment. Requires window reload to take effect.

## `claudemeter.statusBar.priority`

- **Type**: Number
- **Default**: `10000`
- **Range**: `0-1000000`
- **Description**: Status bar priority. Higher values position items further from the screen edge. The high default keeps the cluster together and clear of VS Code's own items, which sit around 100. Requires window reload to take effect.

## `claudemeter.debug`

- **Type**: Boolean
- **Default**: `false`
- **Description**: Enable debug logging to output channel (for troubleshooting). Machine-scoped: a workspace cannot set it, nor `claudemeter.debugLogFile` or `claudemeter.debugLogMaxSizeKB`.

## `claudemeter.debugLogFile`

- **Type**: String
- **Default**: `""` (writes `~/.config/claudemeter/debug.log` or platform equivalent)
- **Description**: Path to debug log file. Supports `~` for home directory. The file is created readable by its owner only.

## `claudemeter.debugLogMaxSizeKB`

- **Type**: Number
- **Default**: `256`
- **Range**: `64-2048` KB
- **Description**: Maximum debug log file size in KB. Oldest entries are trimmed when exceeded. A line identical to one written in the last 5 minutes is skipped, so the file covers hours rather than minutes with several windows open.

## `claudemeter.thresholds.warning`

- **Type**: Number
- **Default**: `80`
- **Range**: `1-100`
- **Description**: Usage percentage to show warning (yellow) indicator

## `claudemeter.thresholds.error`

- **Type**: Number
- **Default**: `90`
- **Range**: `1-100`
- **Description**: Usage percentage to show error (red) indicator

## `claudemeter.thresholds.session.warning` / `.error`, `claudemeter.thresholds.weekly.warning` / `.error`, `claudemeter.thresholds.credits.warning` / `.error`

- **Type**: Number
- **Default**: `0`
- **Range**: `0-100`
- **Description**: Warning (yellow) and error (red) thresholds for the Se, Wk and credits gauges. `0` inherits `claudemeter.thresholds.warning` / `.error`.

## `claudemeter.thresholds.tokens.warning` / `.error` (deprecated)

- **Type**: Number
- **Default**: `65` / `75`
- **Range**: `0-100`
- **Description**: Deprecated percentage thresholds for the Tk gauge, replaced by token runways (`warningRunwayTokens`, `errorRunwayTokens`) under `claudemeter.thresholds.tokens.profiles`. A value set in your user settings is converted once on startup and then removed.

## `claudemeter.thresholds.scoped.warning` / `.error`

- **Type**: Number
- **Default**: `0`
- **Description**: Warning (yellow) and error (red) thresholds for the per-model weekly caps. `0` inherits `claudemeter.thresholds.warning` / `.error`.

## `claudemeter.statusBar.colorMode`

- **Type**: String
- **Default**: `color`
- **Options**: `color`, `basic`
- **Description**: Status-bar decoration mode.
  - **color** (default): gauge tier colours (rot gradient, warning, error) and, where `claudemeter.statusBar.showThresholdIcons` is on, the Se/Wk warning glyph.
  - **basic**: every gauge in the default foreground colour, no warning glyphs, and the Tk gauge held at its normal tier, so the tooltip shows no context-rot advice. The tooltip layout is the same in both modes.

## `claudemeter.thresholds.tokens.profileOverride`

- **Type**: String
- **Default**: `""` (auto-detect)
- **Description**: Force a specific Tk threshold profile by name. Empty (default) auto-detects from your Claude account signals. Built-in profile names: `pro`, `max`, `ultra`, `max-unknown`, `team-standard`, `enterprise`, `unknown`. The names from before Anthropic renamed Max 5x to Max and Max 20x to Ultra, `max-5x` and `max-20x`, still work. See [Built-in profiles](../README.md#built-in-profiles) for what each profile enables.

## `claudemeter.thresholds.tokens.profiles`

- **Type**: Object
- **Default**: `{}`
- **Description**: Per-profile threshold overrides (deep-merge semantics - leaf fields merge over the built-in profile, unset fields inherit from the built-in). Example overriding only the warning runway for `ultra`:

  ```json
  "claudemeter.thresholds.tokens.profiles": {
    "ultra": {
      "thresholds": {
        "warningRunwayTokens": 30000
      }
    }
  }
  ```

## `claudemeter.colors.rotLight`

- **Type**: String (hex colour or `""`)
- **Default**: `""` (inherits theme colour `claudemeter.rotLight`)
- **Description**: Custom hex (e.g. `#6ca0c4`) overriding the light-blue rot tier colour. Theme-agnostic - applies to both the status bar and tooltip. Also sets the start of the Tk rot gradient on windows above 200K (default `#eef5fc` on a dark theme, `#5b8fc4` on a light one).

## `claudemeter.colors.rotDeep`

- **Type**: String (hex colour or `""`)
- **Default**: `""` (inherits theme colour `claudemeter.rotDeep`)
- **Description**: Custom hex overriding the dark-blue deep-rot tier colour. Theme-agnostic. Also sets the end of the Tk rot gradient, just before the yellow warning (default `#5b8fc4` on a dark theme, `#163a63` on a light one). Set it if Tk fades into a blue status bar as context grows.

## `claudemeter.colors.warning`

- **Type**: String (hex colour or `""`)
- **Default**: `""` (inherits `charts.yellow`)
- **Description**: Custom hex overriding the Tk gauge's warning (yellow) tier colour, and the compact panel's. The other gauges always use `charts.yellow`.

## `claudemeter.colors.error`

- **Type**: String (hex colour or `""`)
- **Default**: `""` (inherits `claudemeter.outageRed`)
- **Description**: Custom hex overriding the Tk gauge's error (red) tier colour, and the compact panel's. The other gauges always use `claudemeter.outageRed`.

## `claudemeter.nopilot.enabled`

- **Type**: Boolean
- **Default**: `true`
- **Description**: Offer Nopilot in the tooltip. Nothing is written without confirmation, and the offer stops once the main group is applied. Set `false` to hide it.
