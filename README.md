# bdiff (v0.3.1)

A fast, Pierre-inspired terminal, native GPU & embeddable WebAssembly/React diff viewer written in [blood-ml](https://github.com/anomalyco/blood) with a strict `core` + `shell` + `tui` + `gui` + `wasm` architecture so every frontend shares 100% of `bdiff_core`.

| `bdiff-gui` Dark (`pierre-dark`, split view) | `bdiff-gui` Light (`pierre-light`, split view) |
|---|---|
| ![bdiff-gui dark split view](docs/screenshots/bdiff-gui-dark.png) | ![bdiff-gui light split view](docs/screenshots/bdiff-gui-light.png) |

## Features

- **Wrapped split polish, GUI highlights & cross-frontend layout fixes (`v0.3.1`)**:
  - Neutral filler beneath shorter wrapped split cells across GUI, TUI, and React; bounded hanging indentation with gutter continuation markers; fixed GUI intraline & search background highlights; fixed bottom viewport clipping, split inline notes, clicked conflict-block resolution, light-theme contrast, and React split keyboard nav
- **Embeddable WebAssembly core, TypeScript SDK & React components (`v0.3.0`)**:
  - **Zero-import Blood WASM core (`wasm/`)** — compiles `bdiff_core` to `wasm32-unknown-unknown` (`scripts/build-wasm.sh` → `web/packages/core/wasm/bdiff.wasm`), exposing diffing, multi-file patch parsing, 30-language syntax highlighting, unified patch application, and themes
  - **Typed JS/TS SDK (`@bdiff/core`) & React library (`@bdiff/react`)** — `<DiffViewer>`, `<MultiFileDiffViewer>`, and `<FileTree>` with unified/split views, line & Shift-click range selection, custom annotation renderers, theme API, and callbacks
- **Complete review workflow & customization (`v0.2.0`)**:
  - **Persistent review sessions & outdated-note detection** — saves review notes and viewed-file fingerprints across sessions (`$XDG_STATE_HOME/bdiff/reviews` / `BDIFF_STATE_DIR`) and flags `[outdated]` notes when files change
  - **Explicit GitHub PR review submission (`P` / Command Palette)** — confirmation modal to submit `COMMENT`, `APPROVE`, or `REQUEST_CHANGES` reviews with inline comments and PR head-change protection via `gh`
  - **UTF-8 character-level intraline highlighting (`I` / `--intraline word|char|off`)** and **persistent user preferences** (`~/.config/bdiff/config.json` / `BDIFF_CONFIG` / `--config`: `--no-line-numbers` / `#`, `--tab-width`, `--font`, `--font-size`, and live Save preferences)
- **Complete scriptable CLI, directory diff & patch apply (`v0.1.0`)**:
  - **Recursive directory comparison** (`bdiff <dirA> <dirB>`, `-L`/`--follow-symlinks`, `--no-follow-symlinks`) with deterministic pairing, type changes, symlinks, binary/unreadable notices, watch mode, and lazy diff loading
  - **Unified patch check, preview & atomic apply** (`bdiff apply [OPTIONS] <base> <patch|->` with `--check`, `--preview`, stdout, `-o`/`--output`, and atomic `-i`/`--in-place`)
  - **Scriptable stdout modes & alternate formats** — `--patch`/`--stdout`, `--stat`, `--numstat`, `-q`/`--brief`, `--format=unified|context|ed|rcs` (`-c`/`-e`/`-n`), `-U N`/`--context`, `-Z`/`--ignore-space-change`/`--ignore-all-space`/`-B`/`-i`, `--label`, `--color`, and POSIX exit codes (`0` identical, `1` different, `2` error)

- **Interactive UX, PR review & async monorepo speed (`v0.0.9`)**:
  - **GitHub PR review mode** (`bdiff pr <num|url>` and `bdiff-gui pr <num|url>`) — opens PR diffs directly with PR number, title, and branch metadata via `gh`
  - **Instant monorepo working tree** — renders tracked changes immediately (`<30 ms` on 6,000-file repos) while streaming untracked files asynchronously in the background, or pass `--tracked` / `-uno` for tracked-only mode
  - **Real diff cursor & visual selection (`V`)** — `j`/`k` cursor with `scrolloff`, click-to-cursor, per-file cursor & scroll memory, `V` line-range selection (`y` copies clean code lines via OSC 52, `c` attaches multi-line `L42–L48` review notes)
  - **Resizable sidebar (`<`/`>`) with stat bars, `U` unviewed-only filter, `?` floating Help cheat-sheet modal, and `bdiff-gui --watch` live reload**
- **Native GPU desktop window (`v0.0.8`, `bdiff-gui`)** — hardware-accelerated Metal/Vulkan/D3D12 window over Blood's `pkg/ui` + `pkg/ui.app`, reusing 100% of `bdiff_core` untouched: native vertical + horizontal trackpad/wheel scrolling, `Cmd+=`/`Cmd+-`/`Cmd+0` font zoom, compacted file tree, unified & split diff views, soft wrap, syntax/intraline/search highlighting, clickable gap expanders, review notes, 3-way conflict resolution, and floating overlays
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
- **Curated themes & VS Code JSONC theme loader** — 4 built-in themes (`pierre-dark`, `pierre-light`, `github-dark`, `catppuccin-mocha`), auto light/dark terminal ground detection, live `t` theme cycling, `BDIFF_THEME`, `--theme <name|path.json>`, and `--list-themes` (supporting VS Code/TextMate JSONC themes with `//`/`/* */` comments, trailing commas, and alpha-blended `#RRGGBBAA` diff colors)
- **Multi-file Git patch & pipe mode** (`bdiff changes.patch`, `git diff | bdiff`, `bdiff -`) with intraline word-diff and side-by-side split view
- **Rename & copy detection** over `pkg/git` (exact OID + line similarity, showing `R`/`C` badges and `old_path → path (N%)`)
- **Live filesystem watch mode** (`--watch` / `-W`) via `pkg/watch` + `terminal.WakeChannel` for automatic reload as files change
- **Three-dot merge-base diffs** (`bdiff A...B`) comparing the merge-base of `A` and `B` against `B`
- **Whitespace & diff algorithm toggles** (`W` / `--ignore-space` / `-b`, `A` / `--minimal`)
- **Compacted SoA file tree** (`@pierre/trees`-style Struct-of-Arrays tree with single-child folder compaction, collapsible directories, and aggregated `+N -M` counts)
- **Fuzzy file jumper** (`Ctrl+P` / `f`) powered by `pkg/fuzzy`, **command palette** (`Space` / `:`), **in-diff live search** (`/` + `n`/`N` + `Esc`), **OSC 52 clipboard copy** (`y`/`Y`), **interactive context expansion** (`e`/`E`), **horizontal scroll** (`h`/`l`/`0`), **soft wrap** (`w`), and **terminal-hazard sanitization**

## Usage

```sh
# Working tree diff (tracked immediately, untracked streamed async)
bdiff
bdiff --tracked               # Tracked changes only (-uno)

# Staged changes
bdiff --staged

# GitHub Pull Request review (requires `gh` CLI)
bdiff pr 123
bdiff pr https://github.com/owner/repo/pull/123

# Single commit diff
bdiff <rev>

# Commit range diff (two-dot) or merge-base diff (three-dot)
bdiff <from>..<to>
bdiff <from>...<to>

# Direct file pair diff (works outside a git repo; supports /dev/null)
bdiff <old-file> <new-file>

# Recursive directory comparison in either frontend. Counts load on selection.
bdiff old/ new/               # Compare symlink target strings by default
bdiff-gui -L old/ new/        # Follow links and report broken links or cycles
bdiff --watch old/ new/       # Watch both trees, or press r to rescan manually

# Apply one unified patch to an explicit base file (also available as bdiff patch)
bdiff apply --check base.txt change.patch
bdiff apply --preview base.txt change.patch
bdiff apply base.txt - < change.patch  # Write the result to stdout
bdiff apply -o result.txt base.txt change.patch
bdiff apply -i base.txt change.patch   # Atomic replacement after successful validation

# Patch file or piped stdin diff
bdiff changes.patch
git diff | bdiff
git show HEAD | bdiff -

# Themes (or set BDIFF_THEME=<name|path.json>)
bdiff --list-themes
bdiff --theme pierre-light    # -T pierre-light | github-dark | catppuccin-mocha | auto
bdiff --theme ./my-vscode-theme.json

# Layout, watch, diff & shell options (combinable with any target)
bdiff --split                 # Start in side-by-side split view (-s)
bdiff --unified               # Start in unified view (-u, default)
bdiff --wrap                  # Wrap long lines (-w)
bdiff --watch                 # Live reload on repo file changes (-W)
bdiff --tracked               # Skip untracked directory walk (-uno)
bdiff --ignore-space          # Ignore all whitespace differences (-b)
bdiff --minimal               # Use minimal diff algorithm
bdiff --git-cli               # Force `git diff` CLI fallback
bdiff --completions zsh       # Print shell completions (zsh | bash | fish)
```

Top-level symlink operands follow their targets. Inside directories, `-L` follows links and `--no-follow-symlinks` compares link text. In stdout modes, `--label` accepts a file pair or a single-file patch. Unreadable entries produce diagnostics and exit status 2 after the remaining files have been compared.

`bdiff apply` exits 0 on success, 1 for a rejected patch and 2 for usage or I/O errors. Both `-i` and `-o` refuse to replace symlinks.

## Display preferences

```sh
bdiff --intraline char --no-line-numbers --tab-width 2
bdiff-gui --font "JetBrains Mono" --font-size 14.5 --line-numbers
bdiff --config ./review.json --intraline=off
```

Press `I` to cycle through word, character and disabled intraline highlighting. Character mode compares Unicode codepoints and highlights the entire differing middle if either side exceeds 512 codepoints after trimming matching ends. Press `#` to toggle line numbers. Use **Save preferences** in the command palette to persist the current settings, including the GUI zoom level. `Cmd+0` resets zoom to the size configured at launch.

Both frontends read and save the same JSON file. They save absolute paths for local theme and font files. If a saved theme becomes unavailable, startup warns and uses the automatic theme. The first available path wins in the order `--config`, `BDIFF_CONFIG`, `$XDG_CONFIG_HOME/bdiff/config.json`, `$HOME/.config/bdiff/config.json`. All fields are optional. The defaults are shown below.

```json
{
  "theme": "",
  "view_mode": "unified",
  "wrap_lines": false,
  "show_line_numbers": true,
  "tab_width": 4,
  "intraline_mode": "word",
  "font_family": "",
  "font_size": 13,
  "sidebar_width": 30
}
```

CLI flags override environment variables, which override the file. Supported overrides are `BDIFF_THEME`, `BDIFF_VIEW_MODE`, `BDIFF_WRAP_LINES`, `BDIFF_SHOW_LINE_NUMBERS`, `BDIFF_TAB_WIDTH`, `BDIFF_INTRALINE`, `BDIFF_FONT` and `BDIFF_FONT_SIZE`. Use `true` or `false` for booleans. Tabs expand to 1–16 spaces. The GUI accepts a font family or font file path and sizes from 8 to 32 points. An empty family uses the platform monospace font. The terminal controls its own font.

## Native GPU desktop window (`bdiff-gui`)

`bdiff-gui` builds from the same workspace and shares 100% of `bdiff_core` with zero duplicated diff, Git, lexer, or state logic:

```sh
blood build --release bdiff_gui.main -o bdiff-gui

# Same target, watch & theme flags as the CLI
bdiff-gui                             # Working tree
bdiff-gui --watch                     # Live reload as files change
bdiff-gui --tracked                   # Tracked changes only (-uno)
bdiff-gui pr 123                      # Review a GitHub PR
bdiff-gui --split HEAD~1..HEAD        # Side-by-side split view
bdiff-gui --theme pierre-light HEAD   # Daylight theme
bdiff-gui changes.patch               # Multi-file patch file
```

- **Scrolling:** native vertical & horizontal trackpad/wheel scrolling in both unified and split views
- **Font zoom:** `Cmd+=` / `Cmd+-` to zoom code font size, `Cmd+0` to reset
- **Shortcuts:** `?` help modal, `Cmd+P` / `f` file picker, `Cmd+K` / `Space` command palette, `Cmd+F` / `/` search, `Cmd+B` / `b` toggle sidebar, `V` visual selection, `U` unviewed filter, `s` split view, `w` wrap, `t` cycle theme, `v` viewed, `c` note, `q` / `Cmd+W` quit

## Quick install & release build

One-command install (requires stock `blood`, builds `--release` `bdiff` and on macOS `bdiff-gui` into `~/.local/bin`):

```sh
curl -fsSL https://raw.githubusercontent.com/arazorda/bdiff/main/scripts/install.sh | bash
# or from a local checkout:
./scripts/install.sh
```

Or build manually with `blood-ml` (translates `.mbl` sources before building):

```sh
blood-ml check
blood build --release bdiff_tui.main -o bdiff
blood build --release bdiff_gui.main -o bdiff-gui
install -m 755 ./bdiff ./bdiff-gui ~/.local/bin/
```

With plain `blood` (uses the committed `src/generated/*.blood` files):

```sh
blood pkg fetch
blood build --release bdiff_tui.main -o bdiff
blood build --release bdiff_gui.main -o bdiff-gui
blood test
```

## Git integration

Use `bdiff` as your interactive Git pager or `git difftool` (`/dev/null` pairs for added and deleted files are handled automatically):

```sh
# Use bdiff as Git's pager
git config --global core.pager bdiff

# Register bdiff as a git difftool
git config --global diff.tool bdiff
git config --global difftool.prompt false
git config --global difftool.bdiff.cmd 'bdiff "$LOCAL" "$REMOTE"'
```

## Shell completions

```sh
# Zsh (ensure ~/.zsh/completions is in $fpath)
mkdir -p ~/.zsh/completions && bdiff --completions zsh > ~/.zsh/completions/_bdiff

# Bash
mkdir -p ~/.local/share/bash-completion/completions && bdiff --completions bash > ~/.local/share/bash-completion/completions/bdiff

# Fish
mkdir -p ~/.config/fish/completions && bdiff --completions fish > ~/.config/fish/completions/bdiff.fish
```

## Enterprise monorepo fallback

By default, `bdiff` reads local Git repositories directly in pure Blood via `pkg/git` with zero subprocess overhead. When a repository uses extensions not yet supported by `pkg/git` (such as `reftable` refs, `multi-pack-index`, split-index, or sparse-checkout), `bdiff` automatically falls back to invoking `git diff` and opens the parsed patch seamlessly. You can also opt in explicitly with `bdiff --git-cli`.

## Performance & Benchmarks (Apple M4 Pro)

Measured on an Apple M4 Pro using `--release` native ARM64 binaries (`bdiff` `2.9 MB`, `bdiff-gui` `3.6 MB`):

### End-to-End CLI, TUI & GPU Latency

| Workload (`--release`) | Measured |
|---|---:|
| `./bdiff --version` cold/warm startup (10 runs) | **3.68 ms** avg (2.80 ms min) |
| First-frame PTY render — `mlblood` (`HEAD~1..HEAD`) | **4.8 ms** |
| First-frame PTY render — `blood` monorepo (`HEAD~1..HEAD`) | **9.3 ms** |
| First-frame PTY render — `blood` monorepo `WorkingTree` (async untracked) | **30.9 ms** warm p50 (26.8 ms min) |
| TUI 1,000-file sidebar scroll (`j`/`k`, `< 250` layout nodes) | **0.10 ms** p50 |
| TUI 10,000-line split + soft-wrapped diff scroll (`224` nodes) | **0.13 ms** p50 |
| GUI (`bdiff-gui`) 10,000-line split + soft-wrapped frame (`1,072` nodes) | **0.27 ms** p50 |

### `bdiff_core` Lexing Throughput vs. Pierre `Highlights`

Median of 15 warm iterations reusing `out : Vec syntax.Span` across synthetic repeated code fixtures matching Pierre's published Apple M4 Pro KiB sizes (pure safe `blood-ml`, 0 `unsafe`, 0 C, SIMD byte scanning + ASCII class LUT + length-bucketed keyword tables):

| Language | Fixture Size | `bdiff_core` Median | Pierre `Highlights` (M4 Pro) | `bdiff` vs Pierre |
|---|---:|---:|---:|---:|
| **JSON** | 292 KiB | **1,627.2 MiB/s** | ~928 MiB/s | **1.75× faster** |
| **HTML** | 474 KiB | **1,443.8 MiB/s** | ~615 MiB/s | **2.35× faster** |
| **CSS** | 379 KiB | **1,053.3 MiB/s** | ~297 MiB/s | **3.55× faster** |
| **TypeScript** | 517 KiB | **868.8 MiB/s** | ~320 MiB/s | **2.71× faster** |
| **Blood-ML** | 300 KiB | **678.9 MiB/s** | — | — |
| **Rust** | 300 KiB | **552.9 MiB/s** | — | — |
| **C++** | 300 KiB | **395.8 MiB/s** | — | — |
| **Java** | 300 KiB | **395.7 MiB/s** | — | — |
| **Go** | 300 KiB | **318.5 MiB/s** | — | — |

*Methodology note: fixtures are repeated synthetic code snippets sized to match Pierre's published benchmarks. `bdiff_core` runs natively on ARM64 and emits compact `Vec syntax.Span` byte ranges directly for terminal/GPU rendering, whereas Pierre's `Highlights` runs in Bun/WASM and emits HTML strings.*

### Diff Pipeline, Session Merge & SoA File Tree

- **Full diff pipeline** (`build_file_diff_with`: Myers/Histogram + intraline word-diff + split rows) on 500 KiB TypeScript (6,017 lines, 5% changed): **1.56 ms** (**313.1 MiB/s**)
- **`merge_untracked_files` (5k + 5k files):** **6.11 ms** p50 | **`AppState.from_patch` (5k files):** **3.07 ms** p50
- **SoA `FileTree.build`** (path split + dir-first sort + stat rollup + folder compaction + flat `visible`):
  - **1,000 files:** **0.170 ms** (6.59M nodes/sec)
  - **10,000 files:** **1.84 ms** (6.09M nodes/sec)
  - **100,000 files:** **36.3 ms** (3.09M nodes/sec)

## Keybindings

| Key | Action |
|---|---|
| `?` | Open floating Help keybinding cheat sheet |
| `Ctrl+P` / `f` | Open fuzzy file picker |
| `Space` / `:` | Open command palette |
| `/` | Search within active diff (`n`/`N` next/prev match, `Esc` clear) |
| `V` | Toggle visual line-range selection (`y` copy lines, `c` multi-line `L..–L..` note, `Esc` cancel) |
| `v` / `]v` / `U` | Toggle file viewed (`✓`) / jump to next unviewed / toggle unviewed-only sidebar filter |
| `c` / `M` | Add or edit inline review note (single line or visual range) / export Markdown (OSC 52) |
| `P` | Open the GitHub review confirmation dialog in a PR session |
| `a` / `x` | Stage current hunk (`--cached`) / unstage current hunk (`--staged`) |
| `1` / `2` / `3` | Resolve active merge conflict block (ours / theirs / both) |
| `t` | Cycle built-in theme (`pierre-dark` → `pierre-light` → `github-dark` → `catppuccin-mocha`) |
| `y` / `Y` | Copy visual selection (or active file path) / current hunk via OSC 52 |
| `W` | Toggle ignore whitespace (`Exact` / `IgnoreAll`) |
| `A` | Toggle diff algorithm (`Standard` / `Minimal`) |
| `j` / `k`, `Down` / `Up`, click row | Move diff cursor (with `scrolloff`) or sidebar tree cursor |
| `Enter` | Open file or toggle directory in sidebar |
| `d` / `u`, `Ctrl+d` / `Ctrl+u`, `PgDn` / `PgUp` | Half-page / page down & up |
| `gg` / `Home`, `G` / `End` | Jump to top / bottom |
| `h` / `l`, `Left` / `Right`, `0` | Scroll horizontally left / right / reset column |
| `s` | Toggle unified / side-by-side split view |
| `w` | Toggle soft line wrap |
| `I` | Cycle intraline highlighting (word / char / off) |
| `#` | Toggle line numbers |
| `e` / click gap row | Expand nearest / clicked hidden context gap (+20 lines) |
| `E` | Expand all hidden context gaps in active file |
| `]c` / `[c` (and `n` / `N` without search) | Next / previous hunk |
| `]f` / `[f`, `}` / `{` | Next / previous file |
| `Tab` | Switch focus between sidebar and diff pane |
| `b`, `<` / `>` | Toggle file tree sidebar / resize sidebar width |
| `r` | Reload diff |
| `q` / `Ctrl+c` | Quit |

## Review sessions

Both apps save notes and viewed marks locally for each repository and diff target. Set `BDIFF_STATE_DIR` to choose a directory. Otherwise reviews go to `$XDG_STATE_HOME/bdiff/reviews` or `$HOME/.local/state/bdiff/reviews`. The JSON files include note bodies and the original lines of code.

Opening or reloading a session clears viewed marks on changed files before navigation. A note whose original line changed or disappeared gets an `[outdated]` badge. Export with `M` to see all notes, including those on missing lines. Use **Dismiss outdated notes** in the command palette to remove them.

In a PR session, press `P` or choose **Submit PR review to GitHub**. Use ↑/↓ to choose `COMMENT`, `APPROVE`, or `REQUEST_CHANGES`. Check the target, comment count and summary. Outdated notes and notes without valid coordinates stay local. Press `Esc` to cancel or `Enter` / `Ctrl+S` to send through `gh`. If the PR head changed, reopen the PR before submitting. After a successful review, submitted notes stay local and are skipped on subsequent submissions unless edited. If submission fails, press `P` again to recover the summary and event in this session. Check GitHub before retrying a timed-out submission.

## Workspace layout

```text
bdiff/
├── workspace.blood        # Workspace members ("core", "shell", "tui", "gui") and transitive grants
├── package.lock           # Pinned Blood package dependencies
├── core/                  # `bdiff_core` — renderer-agnostic diff engine, git, highlighting & state
│   ├── package.blood      # Depends only on git, diff, syntax, fuzzy, color (zero UI/TUI/watch/Process deps)
│   └── src/
│       ├── model.mbl      # Shared domain types (DiffTarget, ReviewNote, ConflictBlock, ...)
│       ├── lex.mbl        # 30-language stateful pure-Blood SIMD syntax lexers & shebang detection
│       ├── highlight.mbl  # 4 curated themes, VS Code JSONC loader & 30-language highlighting
│       ├── view_helpers.mbl # Shared search overlay, tab expansion, grapheme skip & wrap helpers
│       ├── diff_view.mbl  # Unified/split diff builder, intraline word-diff, search & gap expansion
│       ├── patch.mbl      # Multi-file Git & unified patch parser
│       ├── review.mbl     # Single-hunk patch builder, Markdown note export & 3-way conflict engine
│       ├── source.mbl     # Git (incl. A...B merge-base, rename detection & /dev/null FilePair) loaders
│       ├── tree.mbl       # Compacted SoA file tree with directory stats & fuzzy file filtering
│       ├── state.mbl      # Pure interactive UI state machine, review workflow, overlays & themes
│       └── generated/     # Generated `.blood` output (committed so plain `blood` builds)
├── shell/                 # `bdiff_shell` — shared CLI arg parser, theme resolver & git/gh subprocess ops
│   ├── package.blood      # Depends only on `bdiff_core` (zero UI/TUI/terminal/watch deps)
│   └── src/
│       ├── cli.mbl        # Shared CLI parser, help, themes list & COLORFGBG detection
│       └── ops.mbl        # `git apply --cached`, `git diff` fallback, GitHub PR loading/submission & watch fingerprint
├── tui/                   # `bdiff_tui` — terminal frontend over `pkg/tui`, `pkg/terminal` & `pkg/watch`
│   ├── package.blood      # Entry `bdiff_tui.main`
│   └── src/
│       ├── completions.mbl # Zsh, Bash & Fish shell completion generators
│       ├── watcher.mbl    # Background `pkg/watch` live reloader over `terminal.WakeChannel`
│       ├── keys.mbl       # Modal input & 2-key chord mapping (`v`, `]v`, `c`, `M`, `a`, `x`, `1`/`2`/`3`)
│       ├── draw.mbl       # Virtualized sidebar & diff, inline notes, conflicts & floating modals
│       ├── main.mbl       # TUI startup, async untracked loader, OSC 52 copy & effect runner
│       └── tui_tests.mbl  # Headless TUI, scale & CLI test suite
└── gui/                   # `bdiff_gui` — native GPU desktop window over `pkg/ui` & `pkg/ui.app`
    ├── package.blood      # Entry `bdiff_gui.main` (shares 100% of `bdiff_core` untouched)
    └── src/
        ├── keys.mbl       # `UiMsg`, `rgba_to_ui` color bridge & modal-safe key shortcuts
        ├── draw.mbl       # Virtualized unified/split GPU diff canvas, sidebar & overlays
        ├── main.mbl       # CLI arg parsing, `ui.app.run` window loop & effect runner
        └── gui_tests.mbl  # Headless `ui.Scene` + `FakeShell` test suite
```

## License

MIT — see [LICENSE](LICENSE).
