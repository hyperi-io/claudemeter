# Architecture

Claudemeter is a VS Code extension that shows three gauges in the status bar: Se (session usage), Wk (weekly usage) and Tk (context tokens in the active Claude Code session). It reads what Claude Code holds on disk, calls two Anthropic hosts, and has no runtime dependencies.

```mermaid
---
config:
  theme: base
  look: neo
  fontFamily: Inter, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif
  flowchart:
    curve: linear
    nodeSpacing: 40
    rankSpacing: 64
    padding: 18
    wrappingWidth: 280
    htmlLabels: true
  elk:
    preset: modelOrder
  themeVariables:
    fontSize: 15px
    lineColor: "#64748B"
    primaryTextColor: "#0F172A"
    nodeBorder: "#334155"
    clusterBorder: "#0072B2"
    edgeLabelBackground: "#FFFFFF"
  themeCSS: >-
    p{margin:0}
    .node[data-look] rect,.node[data-look] path,.node[data-look] polygon,.node[data-look] .outer-path{filter:drop-shadow(0 1px 2px rgba(15,23,42,.10)) drop-shadow(0 6px 14px rgba(15,23,42,.10))}
    .node rect{rx:10px;ry:10px}
    .cluster rect{rx:16px;ry:16px}
    .node .label div{min-width:150px}
    .node.decision .label div{min-width:0}
    .cluster[data-look] rect{filter:none}
    .nodeLabel{line-height:1.35}
    .nodeLabel b{font-weight:600;font-size:15px;letter-spacing:-0.01em}
    .nodeLabel span{font-size:12.5px;font-weight:400;color:#334155}
    .cluster-label span.nodeLabel{display:inline-block;background:#FFFFFF;color:#0B2A3F;border:1.5px solid #0072B2;border-radius:999px;padding:2px 12px;font-size:11.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase}
    .flowchart-link{stroke-width:1.75px}
    .labelBkg{background:transparent!important}
    span.edgeLabel{display:inline-block;background:#FFFFFF!important;color:#1E293B;border:1px solid #94A3B8;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:500}
    span.edgeLabel p{background:transparent!important}
    .label-icon{width:20px;height:20px;vertical-align:-4px;margin-right:6px}
    .icon-shape path[stroke-width="0"][fill="none"]{fill:#FFFFFF;stroke:#FFFFFF;stroke-width:12px;stroke-linejoin:round}
    .icon-shape p{background:transparent!important;color:#0F172A}
    .ingest .label-icon{color:#0E8A7D}
    .xform .label-icon{color:#7B4FB0}
    .load .label-icon{color:#0072B2}
    .bus .label-icon{color:#A8517F}
    .store .label-icon{color:#00785A}
    .ui .label-icon{color:#D9480F}
    .ext .label-icon{color:#64748B}
---
flowchart LR
    accTitle: L3 Components -- Claudemeter data flow
    accDescr: Claudemeter reads Claude Code transcripts, credentials and settings on disk, calls api.anthropic.com for usage and status.claude.com for outages, and draws three gauges in the status bar.
    Tr[("Transcripts")]
    Set[("Claude Code settings")]
    Cr[("Credentials store")]
    API("api.anthropic.com")
    Feed("status.claude.com")
    Load["claudeDataLoader"]
    AC["autoCompact"]
    Fetch["oauthFetcher"]
    Stat["serviceStatus"]
    Cache[("usage-cache-v2.json")]
    Bar["statusBar"]
    Tr -->|turns| Load
    Load -->|tokens| AC
    Set -->|window| AC
    Cr -->|token| Fetch
    API -->|usage| Fetch
    Fetch -->|by account| Cache
    Feed -->|status| Stat
    AC -->|Tk| Bar
    Cache -->|Se and Wk| Bar
    Stat -->|outage| Bar
    class Tr,Set,Cr,Cache store
    class API,Feed ext
    class Load,AC,Fetch,Stat xform
    class Bar ui
    %% merrow:begin
    classDef ingest fill:#FFFFFF,stroke:#0E8A7D,stroke-width:3px,color:#0F172A
    classDef xform fill:#FFFFFF,stroke:#7B4FB0,stroke-width:3px,color:#0F172A
    classDef load fill:#FFFFFF,stroke:#0072B2,stroke-width:3px,color:#0F172A
    classDef bus fill:#FFFFFF,stroke:#A8517F,stroke-width:3px,color:#0F172A
    classDef store fill:#FFFFFF,stroke:#00785A,stroke-width:3px,color:#0F172A
    classDef ui fill:#FFFFFF,stroke:#D9480F,stroke-width:3px,color:#0F172A
    classDef ext fill:#F4F6F8,stroke:#94A3B8,stroke-width:1.5px,stroke-dasharray:5 4,color:#0F172A
    classDef decision fill:#FFFFFF,stroke:#9A6700,stroke-width:3px,color:#0F172A
    classDef error fill:#FFFFFF,stroke:#C2410C,stroke-width:3px,color:#0F172A
    classDef control fill:#FFFFFF,stroke:#334155,stroke-width:3px,color:#0F172A
    classDef part fill:#FFFFFF,stroke:#94A3B8,stroke-width:1.5px,color:#0F172A
    %% merrow:end
```

*Figure 1. L3 Components -- Claudemeter data flow.* Up: top of claudemeter.

## Components

| Box | Module | Does |
|---|---|---|
| claudeDataLoader | `src/claudeDataLoader.js` | Folds the session transcript into context tokens, model and the previous call |
| autoCompact | `src/autoCompact.js` | Resolves the auto-compact window from Claude Code's settings and environment |
| oauthFetcher | `src/oauthFetcher.js`, `src/tokenSource.js` | Reads the token and fetches usage and profile |
| usage-cache-v2.json | `src/usageCache.js` | One usage entry per account, shared by every window, and the 429/5xx hold |
| serviceStatus | `src/serviceStatus.js` | Claude Code and API component status |
| statusBar | `src/statusBar.js`, `src/tooltipComposer.js` | Draws the gauges and composes the tooltip |

## Data sources

- Tk comes from the Claude Code transcripts for the workspace, taking the live interactive session with the most context. `claudeDataLoader` reads in 1 MB chunks and tails new bytes on later reads, because a multi-day transcript is too long to decode whole.
- Se and Wk come from `GET /api/oauth/usage`, made with Claude Code's own OAuth token. `tokenSource` re-reads the store on every fetch and never refreshes, since a second refresher invalidates Claude Code's rotating refresh token.
- The auto-compact point comes from `autoCompact`, which reads Claude Code's settings files and environment the way Claude Code ranks them. A second call past that point with no compact between means the window was raised, and the gauge counts to the full window.
- Service status reads the Claude Code and Claude API components from `status.claude.com`, so a console-only incident does not show as an outage.

## Refresh model

- Usage refetches on a timer (`usageRefreshSeconds`, 30 to 3600, default 300).
- Tk refreshes on a local timer (`localRefreshSeconds`, 5 to 60) and when a file watcher sees a transcript change. Watcher events are debounced by 500 ms, because one turn fires a burst of writes.
- Service status polls every 5 minutes.

## Multi-window coordination

Every VS Code window runs its own copy. Web usage is the same for all windows on an account, so `usageCache` keeps one entry per account in `usage-cache-v2.json` in the claudemeter config dir. Windows on different accounts no longer evict each other's entry. A window reads its account's entry while it is fresh, and otherwise fetches under an exclusive `.lock` file so concurrent windows make one request.

A 429 or 5xx writes a per-account hold to `usage-fetch-gate.json`: one refresh interval, doubling on each failure, or the server's `Retry-After` if longer, capped at 30 min. Every window on the account serves its cached entry until the hold ends, rather than each retrying.

`sessionTracker` shares `session-data.json` the same way. It re-reads inside each update, merges sessions by id, and writes by temp file and rename.

## Remote windows

The extension declares `extensionKind: ["workspace","ui"]`, so in a remote window VS Code runs it on the remote host, beside Claude Code. Transcripts, the credential store and the login terminal are then all on the same machine. When it is installed only on the client, VS Code runs it there, and `clientSideRemoteName()` hides Tk, because a remote workspace path would resolve against the client's disk and could pick up an unrelated local project.

## Security notes

- The tooltip is trusted only for the two Nopilot commands, through `isTrusted: { enabledCommands }`. Plain `isTrusted: true` would run any `command:` link in text that came from outside.
- Account, plan, error and status-feed strings pass through `escapeMarkdown` before they reach a tooltip.
- The debug settings (`debug`, `debugLogFile`, `debugLogMaxSizeKB`) are machine-scoped, so a workspace cannot turn on logging or redirect the log file.
- Logs and Dump State carry token presence, never the token, and strip the home directory from paths.
