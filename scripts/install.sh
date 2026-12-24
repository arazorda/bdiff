#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${PDIFF_REPO_URL:-https://github.com/arazorda/pdiff.git}"
PREFIX="${PREFIX:-$HOME/.local/bin}"

if ! command -v blood >/dev/null 2>&1; then
  cat >&2 <<'EOF'
pdiff installer: `blood` compiler not found on PATH.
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

if [ -f "./workspace.blood" ] && [ -f "./tui/package.blood" ] && grep -q 'name: "pdiff_tui"' ./tui/package.blood; then
  SRC_DIR="$(pwd)"
  echo "Building pdiff from current checkout: $SRC_DIR"
else
  if ! command -v git >/dev/null 2>&1; then
    echo "pdiff installer: git is required to clone $REPO_URL" >&2
    exit 1
  fi
  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/pdiff-install.XXXXXX")"
  echo "Cloning $REPO_URL into $TMP_DIR..."
  git clone --depth 1 "$REPO_URL" "$TMP_DIR/pdiff"
  SRC_DIR="$TMP_DIR/pdiff"
fi

cd "$SRC_DIR"
echo "Fetching Blood packages..."
blood pkg fetch

mkdir -p "$PREFIX"
echo "Building pdiff (--release)..."
blood build --release pdiff_tui.main -o "$PREFIX/pdiff"
chmod 755 "$PREFIX/pdiff"
echo "Installed $("$PREFIX/pdiff" --version) -> $PREFIX/pdiff"

BUILT_GUI=0
if [ "$(uname -s)" = "Darwin" ] && command -v xcrun >/dev/null 2>&1 && xcrun --find clang >/dev/null 2>&1; then
  echo "Building pdiff-gui (--release, Metal)..."
  blood build --release pdiff_gui.main -o "$PREFIX/pdiff-gui"
  chmod 755 "$PREFIX/pdiff-gui"
  echo "Installed $("$PREFIX/pdiff-gui" --version) -> $PREFIX/pdiff-gui"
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
  pdiff --completions zsh  > ~/.zsh/completions/_pdiff
  pdiff --completions bash > ~/.local/share/bash-completion/completions/pdiff
  pdiff --completions fish > ~/.config/fish/completions/pdiff.fish

  # Git pager & difftool integration
  git config --global core.pager pdiff
  git config --global diff.tool pdiff
  git config --global difftool.pdiff.cmd 'pdiff "$LOCAL" "$REMOTE"'
EOF

if [ "$BUILT_GUI" -eq 1 ]; then
  echo "Launch the native GPU window anytime with: pdiff-gui"
fi
