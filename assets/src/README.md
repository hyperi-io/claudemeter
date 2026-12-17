# Logo source

The claudemeter logo is generated from parametric vector code, not hand-edited.
Edit `generate.py` and re-run - never touch the output PNGs/SVGs by hand.
Ported from Derek's old svg generator py base.  

## Outputs (written to `assets/`)

| File | What | Consumed by |
|------|------|-------------|
| `logo.svg` / `logo.png` | Horizontal banner (star + wordmark) | nothing in the repo (the README shows the tooltip's copy) |
| `icon.svg` / `icon.png` | Square hero (star + 3 monitoring icons + wordmark) | `package.json` `"icon"` (marketplace/VS Code) |

## Regenerate

```
uv run --with fonttools assets/src/generate.py
```

Needs `rsvg-convert` for the SVG->PNG step (`brew install librsvg`).

## Design notes

- The mark is a 12-arm coral asterisk. Arm thickness and hub are ratios of the arm radius, so it looks the same at any size.
- The wordmark is Nunito 700, outlined to paths in the SVG (no font needed at render time), with "claude" coral and "meter" teal.
- The square icon adds three teal Lucide icons: `brain-circuit` (tokens), `calendar-days` (weekly) and `clock` (session). Swap the names in `ICONS` to change them.
- Coral `#D97757` (Claude brand) and muted teal `#2FA198` are both mid-luminance, so the logo reads on light AND dark backgrounds. A dark neutral vanishes on dark.

## Bundled dependencies

- `fonts/Nunito.ttf` - SIL Open Font License (`fonts/OFL.txt`).
- `icons/*.svg` - Lucide, ISC License (`icons/LICENSE`).

Both are permissive and redistributable. Bundled so the logo is reproducible
without network access.
