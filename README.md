# pdiff (v0.04)

A fast, Pierre-inspired terminal diff viewer written in [blood-ml](https://github.com/anomalyco/blood) with a strict `core` + `tui` architecture so a future native GPU `gui/` frontend over `pkg/ui` can share 100% of `core`.

## Features

- **Multi-file Git patch & pipe mode** (`pdiff changes.patch`, `git diff | pdiff`, `pdiff -`) with intraline word-diff and side-by-side split view
- **Rename & copy detection** over `pkg/git` (exact OID + line similarity, showing `R`/`C` badges and `old_path → path (N%)`)
- **Live filesystem watch mode** (`--watch` / `-W`) via `pkg/watch` + `terminal.WakeChannel` for automatic reload as files change
- **Three-dot merge-base diffs** (`pdiff A...B`) comparing the merge-base of `A` and `B` against `B`
- **Whitespace & diff algorithm toggles** (`W` / `--ignore-space` / `-b`, `A` / `--minimal`)
- **Compacted SoA file tree** (`@pierre/trees`-style Struct-of-Arrays tree with single-child folder compaction, collapsible directories, and aggregated `+N -M` counts)
- **Fuzzy file jumper** (`Ctrl+P` / `f`) powered by `pkg/fuzzy` for instant switching across large diffs
- **Command palette** (`Space` / `:`) with fuzzy command search and shortcut hints
- **In-diff live search** (`/`) with match highlighting in unified & split views, `n`/`N` jumping, and `Esc` clear
- **Clipboard copy & terminal links** (`y` file path, `Y` current hunk via OSC 52, plus optional OSC 8 links)
- **Unified & side-by-side split views** (`s` or `--split` / `--unified`), with automatic narrow-terminal fallback below 80 columns
- **Syntax + intraline word-diff highlights** preserving token colors under word-level change emphasis
- **Interactive context expansion** (`e` / click to reveal 20 hidden lines, `E` to expand all hidden context)
- **Sticky active hunk header** showing current file path, rename origin, `@@` hunk context, search match count, and active mode badges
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

# Commit range diff (two-dot) or merge-base diff (three-dot)
pdiff <from>..<to>
pdiff <from>...<to>

# Direct file pair diff (works outside a git repo)
pdiff <old-file> <new-file>

# Patch file or piped stdin diff
pdiff changes.patch
git diff | pdiff
git show HEAD | pdiff -

# Layout, watch & diff options (combinable with any target)
pdiff --split                 # Start in side-by-side split view (-s)
pdiff --unified               # Start in unified view (-u, default)
pdiff --wrap                  # Wrap long lines (-w)
pdiff --watch                 # Live reload on repo file changes (-W)
pdiff --ignore-space          # Ignore all whitespace differences (-b)
pdiff --minimal               # Use minimal diff algorithm
```

## Keybindings

| Key | Action |
|---|---|
| `Ctrl+P` / `f` | Open fuzzy file picker |
| `Space` / `:` | Open command palette |
| `/` | Search within active diff (`n`/`N` next/prev match, `Esc` clear) |
| `y` / `Y` | Copy active file path / current hunk via OSC 52 |
| `W` | Toggle ignore whitespace (`Exact` / `IgnoreAll`) |
| `A` | Toggle diff algorithm (`Standard` / `Minimal`) |
| `j` / `k`, `Down` / `Up` | Scroll diff (or move file-tree cursor when sidebar focused) |
| `Enter` | Open file or toggle directory in sidebar |
| `d` / `u`, `Ctrl+d` / `Ctrl+u`, `PgDn` / `PgUp` | Half-page / page down & up |
| `gg` / `Home`, `G` / `End` | Jump to top / bottom |
| `h` / `l`, `Left` / `Right`, `0` | Scroll horizontally left / right / reset column |
| `s` | Toggle unified / side-by-side split view |
| `w` | Toggle soft line wrap |
| `e` / click gap row | Expand nearest / clicked hidden context gap (+20 lines) |
| `E` | Expand all hidden context gaps in active file |
| `]c` / `[c` (and `n` / `N` without search) | Next / previous hunk |
| `]f` / `[f`, `}` / `{` | Next / previous file |
| `Tab` | Switch focus between sidebar and diff pane |
| `b` | Toggle file tree sidebar |
| `r` | Reload diff |
| `q` / `Ctrl+c` | Quit |

## Workspace layout

```text
pdiff/
├── workspace.blood        # Workspace members ("core", "tui") and transitive grants
├── package.lock           # Pinned Blood package dependencies
├── core/                  # `pdiff_core` — renderer-agnostic diff engine, git, highlighting & state
│   ├── package.blood      # Depends only on git, diff, syntax, fuzzy, color (zero UI/TUI/watch deps)
│   └── src/
│       ├── model.mbl      # Shared domain types (DiffTarget, FileSummary, DiffOpts, ParsedPatch, ...)
│       ├── patch.mbl      # Multi-file Git & unified patch parser
│       ├── tree.mbl       # Compacted SoA file tree with directory stats & collapse state
│       ├── search.mbl     # Fuzzy file/command ranking & case-insensitive in-diff search
│       ├── intraline.mbl  # Word-level intraline diff & split-view row pairing
│       ├── diff_view.mbl  # Unified/split diff builder, diff options & context gap expansion
│       ├── source.mbl     # Git (incl. A...B merge-base & rename detection) & file-pair loaders
│       ├── highlight.mbl  # Syntax + intraline span styling & Pierre dark theme
│       ├── state.mbl      # Pure interactive UI state machine, overlays & clipboard effects
│       └── generated/     # Generated `.blood` output (committed so plain `blood` builds)
└── tui/                   # `pdiff_tui` — terminal frontend over `pkg/tui`, `pkg/terminal` & `pkg/watch`
    ├── package.blood      # Entry `pdiff_tui.main`
    └── src/
        ├── watcher.mbl    # Background `pkg/watch` live reloader over `terminal.WakeChannel`
        ├── keys.mbl       # Modal input & 2-key chord mapping
        ├── draw.mbl       # Compacted tree, virtualized diff, floating modals & search highlights
        ├── main.mbl       # CLI arg parsing, patch/pipe mode, OSC 52 copy & TUI startup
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
