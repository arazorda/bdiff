# pdiff (v0.0.8)

A fast, Pierre-inspired terminal & native GPU diff viewer written in [blood-ml](https://github.com/anomalyco/blood) with a strict `core` + `tui` + `gui` architecture so the terminal frontend (`pkg/tui`) and native GPU desktop window (`pkg/ui`) share 100% of `pdiff_core`.

| `pdiff-gui` Dark (`pierre-dark`, split view) | `pdiff-gui` Light (`pierre-light`, split view) |
|---|---|
| ![pdiff-gui dark split view](docs/screenshots/pdiff-gui-dark.png) | ![pdiff-gui light split view](docs/screenshots/pdiff-gui-light.png) |

## Features

- **Native GPU desktop window (`v0.0.8`, `pdiff-gui`)** — hardware-accelerated Metal/Vulkan/D3D12 window over Blood's `pkg/ui` + `pkg/ui.app`, reusing 100% of `pdiff_core` untouched: native vertical + horizontal trackpad/wheel scrolling, `Cmd+=`/`Cmd+-`/`Cmd+0` font zoom, compacted file tree, unified & split diff views, syntax/intraline/search highlighting, clickable gap expanders, review notes, 3-way conflict resolution, and floating overlays
- **Scale & monorepo hardening (`v0.0.7`)**:
  - **O(viewport) virtualized sidebar & diff rendering** — both the compacted file tree and diff viewport render strictly visible rows for instant navigation across 1,000-file / 10,000-line diffs
  - **Transparent `git` CLI fallback** — automatically falls back to `git diff` on unsupported repository extensions (`reftable`, `multi-pack-index`, split-index, sparse-checkout), or force it anytime with `--git-cli`
  - **First-class `git difftool` & pager support** — handles `/dev/null` file pairs for added/deleted files and exits cleanly on empty piped diffs
  - **Shell completions** — built-in `--completions zsh|bash|fish` generators
- **Review workflow (`v0.0.6`)**:
  - **Viewed-file tracking** (`v` mark/unmark viewed with `✓` progress in header & sidebar, `]v` jump to next unviewed file)
  - **Inline review notes** (`c` open floating note editor on any diff row, inline callouts directly below annotated lines, `M` export all review notes as Markdown via OSC 52)
  - **Interactive hunk staging & unstaging** (`a` stage current hunk via `git apply --cached`, `x` unstage hunk in `--staged` mode)
  - **3-way merge conflict viewer & resolver** (highlights `<<<<<<<` / `|||||||` / `=======` / `>>>>>>>` blocks and resolves live on disk with `1` ours / `2` theirs / `3` both)
- **30 pure-Blood stateful syntax languages** — first-class `blood-ml` (`.mbl`) and `blood`, plus Rust, TypeScript/JS, Python, Shell, JSON, C, C++, Go, Zig, Java, Kotlin, Swift, C#, Ruby, Lua, Haskell, YAML, TOML, Markdown, HTML/XML, CSS/SCSS, SQL, Dockerfile, Makefile, Nix, Protobuf, Diff, and plain text, with filename and `#!` shebang detection
- **Curated themes & VS Code JSONC theme loader** — 4 built-in themes (`pierre-dark`, `pierre-light`, `github-dark`, `catppuccin-mocha`), auto light/dark terminal ground detection, live `t` theme cycling, `PDIFF_THEME`, `--theme <name|path.json>`, and `--list-themes` (supporting VS Code/TextMate JSONC themes with `//`/`/* */` comments, trailing commas, and alpha-blended `#RRGGBBAA` diff colors)
- **Multi-file Git patch & pipe mode** (`pdiff changes.patch`, `git diff | pdiff`, `pdiff -`) with intraline word-diff and side-by-side split view
- **Rename & copy detection** over `pkg/git` (exact OID + line similarity, showing `R`/`C` badges and `old_path → path (N%)`)
- **Live filesystem watch mode** (`--watch` / `-W`) via `pkg/watch` + `terminal.WakeChannel` for automatic reload as files change
- **Three-dot merge-base diffs** (`pdiff A...B`) comparing the merge-base of `A` and `B` against `B`
- **Whitespace & diff algorithm toggles** (`W` / `--ignore-space` / `-b`, `A` / `--minimal`)
- **Compacted SoA file tree** (`@pierre/trees`-style Struct-of-Arrays tree with single-child folder compaction, collapsible directories, and aggregated `+N -M` counts)
- **Fuzzy file jumper** (`Ctrl+P` / `f`) powered by `pkg/fuzzy`, **command palette** (`Space` / `:`), **in-diff live search** (`/` + `n`/`N` + `Esc`), **OSC 52 clipboard copy** (`y`/`Y`), **interactive context expansion** (`e`/`E`), **horizontal scroll** (`h`/`l`/`0`), **soft wrap** (`w`), and **terminal-hazard sanitization**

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

# Direct file pair diff (works outside a git repo; supports /dev/null)
pdiff <old-file> <new-file>

# Patch file or piped stdin diff
pdiff changes.patch
git diff | pdiff
git show HEAD | pdiff -

# Themes (or set PDIFF_THEME=<name|path.json>)
pdiff --list-themes
pdiff --theme pierre-light    # -T pierre-light | github-dark | catppuccin-mocha | auto
pdiff --theme ./my-vscode-theme.json

# Layout, watch, diff & shell options (combinable with any target)
pdiff --split                 # Start in side-by-side split view (-s)
pdiff --unified               # Start in unified view (-u, default)
pdiff --wrap                  # Wrap long lines (-w)
pdiff --watch                 # Live reload on repo file changes (-W)
pdiff --ignore-space          # Ignore all whitespace differences (-b)
pdiff --minimal               # Use minimal diff algorithm
pdiff --git-cli               # Force `git diff` CLI fallback
pdiff --completions zsh       # Print shell completions (zsh | bash | fish)
```

## Native GPU desktop window (`pdiff-gui`)

`pdiff-gui` builds from the same workspace and shares 100% of `pdiff_core` with zero duplicated diff, Git, lexer, or state logic:

```sh
blood build --release pdiff_gui.main -o pdiff-gui

# Same target & theme flags as the CLI
pdiff-gui                             # Working tree
pdiff-gui --split HEAD~1..HEAD        # Side-by-side split view
pdiff-gui --theme pierre-light HEAD   # Daylight theme
pdiff-gui changes.patch               # Multi-file patch file
```

- **Scrolling:** native vertical & horizontal trackpad/wheel scrolling in both unified and split views
- **Font zoom:** `Cmd+=` / `Cmd+-` to zoom code font size, `Cmd+0` to reset
- **Shortcuts:** `Cmd+P` / `f` file picker, `Cmd+K` / `Space` command palette, `Cmd+F` / `/` search, `Cmd+B` / `b` toggle sidebar, `s` split view, `w` wrap, `t` cycle theme, `v` viewed, `c` note, `q` / `Cmd+W` quit

## Release build & install

With `blood-ml` (translates `.mbl` sources before building):

```sh
blood-ml check
blood build --release pdiff_tui.main -o pdiff
blood build --release pdiff_gui.main -o pdiff-gui
install -m 755 ./pdiff ./pdiff-gui ~/.local/bin/
```

With plain `blood` (uses the committed `src/generated/*.blood` files):

```sh
blood pkg fetch
blood build --release pdiff_tui.main -o pdiff
blood build --release pdiff_gui.main -o pdiff-gui
blood test
```

## Git integration

Use `pdiff` as your interactive Git pager or `git difftool` (`/dev/null` pairs for added and deleted files are handled automatically):

```sh
# Use pdiff as Git's pager
git config --global core.pager pdiff

# Register pdiff as a git difftool
git config --global diff.tool pdiff
git config --global difftool.prompt false
git config --global difftool.pdiff.cmd 'pdiff "$LOCAL" "$REMOTE"'
```

## Shell completions

```sh
# Zsh (ensure ~/.zsh/completions is in $fpath)
mkdir -p ~/.zsh/completions && pdiff --completions zsh > ~/.zsh/completions/_pdiff

# Bash
mkdir -p ~/.local/share/bash-completion/completions && pdiff --completions bash > ~/.local/share/bash-completion/completions/pdiff

# Fish
mkdir -p ~/.config/fish/completions && pdiff --completions fish > ~/.config/fish/completions/pdiff.fish
```

## Enterprise monorepo fallback

By default, `pdiff` reads local Git repositories directly in pure Blood via `pkg/git` with zero subprocess overhead. When a repository uses extensions not yet supported by `pkg/git` (such as `reftable` refs, `multi-pack-index`, split-index, or sparse-checkout), `pdiff` automatically falls back to invoking `git diff` and opens the parsed patch seamlessly. You can also opt in explicitly with `pdiff --git-cli`.

## Performance & Benchmarks (Apple M4 Pro)

Measured on an Apple M4 Pro using the `--release` native ARM64 binary (`2.8 MB`):

### End-to-End CLI & TUI Latency

| Workload (`./pdiff` `--release`) | Measured |
|---|---:|
| `./pdiff --version` cold/warm startup (10 runs) | **3.68 ms** avg (2.80 ms min) |
| First-frame PTY render — `mlblood` (`HEAD~1..HEAD`) | **4.8 ms** |
| First-frame PTY render — `blood` monorepo (`HEAD~1..HEAD`) | **9.3 ms** |
| 1,000-file sidebar scroll (`j`/`k`, `< 250` layout nodes) | **0.10 ms** p50 |
| 10,000-line split + soft-wrapped diff scroll | **0.15 ms** p50 |

### `pdiff_core` Lexing Throughput vs. Pierre `Highlights`

Median of 15 warm iterations reusing `out : Vec syntax.Span` across synthetic repeated code fixtures matching Pierre's published Apple M4 Pro KiB sizes (pure safe `blood-ml`, 0 `unsafe`, 0 C, SIMD byte scanning + ASCII class LUT):

| Language | Fixture Size | `pdiff_core` Median (Peak) | Pierre `Highlights` (M4 Pro) | `pdiff` vs Pierre |
|---|---:|---:|---:|---:|
| **JSON** | 292 KiB | **1,805.9 MiB/s** (1,842.4) | ~928 MiB/s | **1.95× faster** |
| **HTML** | 474 KiB | **1,744.7 MiB/s** (1,790.9) | ~615 MiB/s | **2.84× faster** |
| **CSS** | 379 KiB | **1,009.5 MiB/s** (1,041.5) | ~297 MiB/s | **3.40× faster** |
| **TypeScript** | 517 KiB | **782.3 MiB/s** (894.3) | ~320 MiB/s | **2.44× faster** |
| **Blood-ML** | 300 KiB | **759.9 MiB/s** (846.1) | — | — |
| **Rust** | 300 KiB | **702.7 MiB/s** (753.1) | — | — |

*Methodology note: fixtures are repeated synthetic code snippets sized to match Pierre's published benchmarks. `pdiff_core` runs natively on ARM64 and emits compact `Vec syntax.Span` byte ranges directly for terminal/GPU rendering, whereas Pierre's `Highlights` runs in Bun/WASM and emits HTML strings.*

### Diff Pipeline & SoA File Tree

- **Full diff pipeline** (`build_file_diff_with`: Myers/Histogram + intraline word-diff + split rows) on 500 KiB TypeScript (6,017 lines, 5% changed): **1.56 ms** (**313.1 MiB/s**)
- **SoA `FileTree.build`** (path split + dir-first sort + stat rollup + folder compaction + flat `visible`):
  - **1,000 files:** **0.170 ms** (6.59M nodes/sec)
  - **10,000 files:** **1.84 ms** (6.09M nodes/sec)
  - **100,000 files:** **36.3 ms** (3.09M nodes/sec)

## Keybindings

| Key | Action |
|---|---|
| `Ctrl+P` / `f` | Open fuzzy file picker |
| `Space` / `:` | Open command palette |
| `/` | Search within active diff (`n`/`N` next/prev match, `Esc` clear) |
| `v` / `]v` | Toggle active file viewed (`✓`) / jump to next unviewed file |
| `c` / `M` | Add or edit inline review note / export all notes as Markdown (OSC 52) |
| `a` / `x` | Stage current hunk (`--cached`) / unstage current hunk (`--staged`) |
| `1` / `2` / `3` | Resolve active merge conflict block (ours / theirs / both) |
| `t` | Cycle built-in theme (`pierre-dark` → `pierre-light` → `github-dark` → `catppuccin-mocha`) |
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
├── workspace.blood        # Workspace members ("core", "tui", "gui") and transitive grants
├── package.lock           # Pinned Blood package dependencies
├── core/                  # `pdiff_core` — renderer-agnostic diff engine, git, highlighting & state
│   ├── package.blood      # Depends only on git, diff, syntax, fuzzy, color (zero UI/TUI/watch/Process deps)
│   └── src/
│       ├── model.mbl      # Shared domain types (DiffTarget, ReviewNote, ConflictBlock, ...)
│       ├── lex.mbl        # 30-language stateful pure-Blood syntax lexers & shebang detection
│       ├── highlight.mbl  # 4 curated themes, VS Code JSONC loader & 30-language highlighting
│       ├── diff_view.mbl  # Unified/split diff builder, intraline word-diff, search & gap expansion
│       ├── patch.mbl      # Multi-file Git & unified patch parser
│       ├── review.mbl     # Single-hunk patch builder, Markdown note export & 3-way conflict engine
│       ├── source.mbl     # Git (incl. A...B merge-base, rename detection & /dev/null FilePair) loaders
│       ├── tree.mbl       # Compacted SoA file tree with directory stats & fuzzy file filtering
│       ├── state.mbl      # Pure interactive UI state machine, review workflow, overlays & themes
│       └── generated/     # Generated `.blood` output (committed so plain `blood` builds)
└── tui/                   # `pdiff_tui` — terminal frontend over `pkg/tui`, `pkg/terminal` & `pkg/watch`
    ├── package.blood      # Entry `pdiff_tui.main`
    └── src/
        ├── completions.mbl # Zsh, Bash & Fish shell completion generators
        ├── git_ops.mbl    # `git apply --cached`, `git diff` monorepo fallback & conflict writes
        ├── watcher.mbl    # Background `pkg/watch` live reloader over `terminal.WakeChannel`
        ├── keys.mbl       # Modal input & 2-key chord mapping (`v`, `]v`, `c`, `M`, `a`, `x`, `1`/`2`/`3`)
        ├── draw.mbl       # Virtualized sidebar & diff, inline notes, conflicts & floating modals
        ├── main.mbl       # CLI arg parsing, theme loading, patch/pipe mode, OSC 52 & TUI startup
        └── tui_tests.mbl  # Headless TUI, scale & CLI test suite
└── gui/                   # `pdiff_gui` — native GPU desktop window over `pkg/ui` & `pkg/ui.app`
    ├── package.blood      # Entry `pdiff_gui.main` (shares 100% of `pdiff_core` untouched)
    └── src/
        ├── keys.mbl       # `UiMsg`, `rgba_to_ui` color bridge & modal-safe key shortcuts
        ├── draw.mbl       # Virtualized unified/split GPU diff canvas, sidebar & overlays
        ├── main.mbl       # CLI arg parsing, `ui.app.run` window loop & effect runner
        └── gui_tests.mbl  # Headless `ui.Scene` + `FakeShell` test suite
```

## License

MIT — see [LICENSE](LICENSE).
