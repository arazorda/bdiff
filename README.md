# pdiff (v0.02)

A fast, Pierre-inspired terminal diff viewer written in [blood-ml](https://github.com/anomalyco/blood) with a strict `core` + `tui` architecture so a future native GPU `gui/` frontend over `pkg/ui` can share 100% of `core`.

## Features

- **Unified & side-by-side split views** (`s` or `--split` / `--unified`), with automatic narrow-terminal fallback below 80 columns
- **Syntax + intraline word-diff highlights** preserving token colors under word-level change emphasis
- **Interactive context expansion** (`e` / click to reveal 20 hidden lines, `E` to expand all hidden context)
- **Sticky active hunk header** showing current file path, `@@` hunk context, and view/wrap/scroll badges
- **Horizontal scroll & soft wrap** (`h`/`l`/`0` to pan horizontally, `w` or `--wrap` for variable-height soft wrapping)
- **Virtualized rendering** via `tui.VList` + lazy per-file Git diff loading for instant startup on large diffs
- **Terminal-hazard sanitization** stripping untrusted CSI/OSC/BiDi escape sequences before rendering

## Usage

```sh
# Working tree diff (unstaged + untracked)
pdiff

# Staged changes
pdiff --staged

# Single commit diff
pdiff <rev>

# Commit range diff
pdiff <from>..<to>

# Direct file pair diff (works outside a git repo)
pdiff <old-file> <new-file>

# Layout options (combinable with any diff target)
pdiff --split                 # Start in side-by-side split view (-s)
pdiff --unified               # Start in unified view (-u, default)
pdiff --wrap                  # Wrap long lines (-w)
```

## Keybindings

| Key | Action |
|---|---|
| `j` / `k`, `Down` / `Up` | Scroll diff (or move sidebar cursor when focused) |
| `d` / `u`, `Ctrl+d` / `Ctrl+u`, `PgDn` / `PgUp` | Half-page / page down & up |
| `gg` / `Home`, `G` / `End` | Jump to top / bottom |
| `h` / `l`, `Left` / `Right`, `0` | Scroll horizontally left / right / reset column |
| `s` | Toggle unified / side-by-side split view |
| `w` | Toggle soft line wrap |
| `e` / click gap row | Expand nearest / clicked hidden context gap (+20 lines) |
| `E` | Expand all hidden context gaps in active file |
| `]c` / `[c`, `n` / `N` | Next / previous hunk |
| `]f` / `[f`, `}` / `{` | Next / previous file |
| `Tab` | Switch focus between sidebar and diff pane |
| `b` | Toggle file sidebar |
| `r` | Reload diff |
| `q` / `Ctrl+c` | Quit |

## Workspace layout

```text
pdiff/
├── workspace.blood        # Workspace members ("core", "tui") and transitive grants
├── package.lock           # Pinned Blood package dependencies
├── core/                  # `pdiff_core` — renderer-agnostic diff engine, git, highlighting & state
│   ├── package.blood      # Depends only on git, diff, syntax, fuzzy, color (zero UI/TUI deps)
│   └── src/
│       ├── model.mbl      # Shared domain types (ViewMode, SplitRow, ContextGap, DiffRow, ...)
│       ├── intraline.mbl  # Word-level intraline diff & split-view row pairing
│       ├── diff_view.mbl  # Unified/split diff builder & interactive context gap expansion
│       ├── source.mbl     # Git & file-pair session loaders
│       ├── highlight.mbl  # Syntax + intraline span styling & Pierre dark theme
│       ├── state.mbl      # Pure interactive UI state machine
│       └── generated/     # Generated `.blood` output (committed so plain `blood` builds)
└── tui/                   # `pdiff_tui` — terminal frontend over `pkg/tui` & `pkg/terminal`
    ├── package.blood      # Entry `pdiff_tui.main`
    └── src/
        ├── keys.mbl       # Input & 2-key chord mapping
        ├── draw.mbl       # Virtualized unified/split/wrapped renderer & sticky hunk bar
        ├── main.mbl       # CLI arg parsing & TUI startup
        └── tui_tests.mbl  # Headless TUI & CLI test suite
```

## Building & checking

With `blood-ml`:

```sh
blood-ml check
blood build pdiff_tui.main -o pdiff
blood test
```

With plain `blood` (uses the committed `src/generated/*.blood` files):

```sh
blood pkg fetch
blood build pdiff_tui.main -o pdiff
blood test
```
