#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${BDIFF_REPO_URL:-https://github.com/arazorda/bdiff.git}"
PREFIX="${PREFIX:-$HOME/.local/bin}"

if ! command -v blood >/dev/null 2>&1; then
  cat >&2 <<'EOF'
bdiff installer: `blood` compiler not found on PATH.
Install Blood first:
  curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/main/tools/install/install.sh | sh
Then re-run this script.
EOF
  exit 1
fi

TMP_DIR=""
cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

if [ -f "./workspace.blood" ] && [ -f "./tui/package.blood" ] && grep -q 'name: "bdiff_tui"' ./tui/package.blood; then
  SRC_DIR="$(pwd)"
  echo "Building bdiff from current checkout: $SRC_DIR"
else
  if ! command -v git >/dev/null 2>&1; then
    echo "bdiff installer: git is required to clone $REPO_URL" >&2
    exit 1
  fi
  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/bdiff-install.XXXXXX")"
  echo "Cloning $REPO_URL into $TMP_DIR..."
  git clone --depth 1 "$REPO_URL" "$TMP_DIR/bdiff"
  SRC_DIR="$TMP_DIR/bdiff"
fi

cd "$SRC_DIR"
# Optimize for size with whole-program LTO. Linux LTO needs LLD.
FLAGS=(--release --opt s)
if [ "$(uname -s)" = "Darwin" ] || command -v ld.lld >/dev/null 2>&1; then
  FLAGS+=(--lto full)
fi

echo "Fetching Blood packages..."
blood pkg fetch

mkdir -p "$PREFIX"
echo "Building bdiff (--release)..."
blood build "${FLAGS[@]}" bdiff_tui.main -o "$PREFIX/bdiff"
chmod 755 "$PREFIX/bdiff"
echo "Installed $("$PREFIX/bdiff" --version) -> $PREFIX/bdiff"

BUILT_GUI=0
if [ "$(uname -s)" = "Darwin" ] && command -v xcrun >/dev/null 2>&1 && xcrun --find clang >/dev/null 2>&1; then
  echo "Building bdiff-gui (--release, Metal)..."
  blood build "${FLAGS[@]}" bdiff_gui.main -o "$PREFIX/bdiff-gui"
  chmod 755 "$PREFIX/bdiff-gui"
  echo "Installed $("$PREFIX/bdiff-gui" --version) -> $PREFIX/bdiff-gui"
  BUILT_GUI=1
fi

case ":${PATH:-}:" in
  *":$PREFIX:"*) ;;
  *)
    echo ""
    echo "Add $PREFIX to your PATH:"
    echo "  export PATH=\"$PREFIX:\$PATH\""
    ;;
esac

cat <<'EOF'

Optional setup:
  # Zsh / Bash / Fish completions
  bdiff --completions zsh  > ~/.zsh/completions/_bdiff
  bdiff --completions bash > ~/.local/share/bash-completion/completions/bdiff
  bdiff --completions fish > ~/.config/fish/completions/bdiff.fish

  # Git pager & difftool integration
  git config --global core.pager bdiff
  git config --global diff.tool bdiff
  git config --global difftool.bdiff.cmd 'bdiff "$LOCAL" "$REMOTE"'
EOF

if [ "$BUILT_GUI" -eq 1 ]; then
  echo "Launch the native GPU window anytime with: bdiff-gui"
fi
