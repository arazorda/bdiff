#!/usr/bin/env bash
# Run against the release binary in isolated working trees. No network or user Git config.
set -euo pipefail
bin="$(cd "$(dirname "$0")/.." && pwd)/bdiff"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
export HOME="$tmp" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
unset BDIFF_CONFIG BDIFF_THEME GIT_DIR GIT_WORK_TREE
expect() {
  local expected=$1 status=0
  shift
  "$bin" "$@" < /dev/null > "$tmp/out" 2> "$tmp/err" || status=$?
  if [[ $status != "$expected" ]]; then
    echo "bdiff $* exited $status, expected $expected" >&2
    cat "$tmp/out" "$tmp/err" >&2
    exit 1
  fi
}
for shell in bash zsh; do
  expect 0 --completions "$shell"
  if command -v "$shell" >/dev/null; then "$shell" -n out; fi
done
mkdir old new new/empty new/type
touch old/type new/zero old/gone
echo later > new/z
ln -s . new/cycle
for flag in --patch --stat --numstat --brief; do
  expect 1 "$flag" -L old/ new/
  for name in empty type zero gone cycle z; do grep -q "$name" out; done
  if grep -Eq 'new//|old//' out; then exit 1; fi
  test ! -s err
done
ln -s missing new/broken
expect 2 --stat -L old new
grep -q broken err
grep -q ' z |' out
expect 2 --patch --label foo old new
mkdir blank
touch blank/zero
mkdir other
for flag in --patch --stat --numstat -q; do
  expect 1 "$flag" other blank
  grep -q zero out
  expect 1 "$flag" blank other
  grep -q zero out
done
ln -s new/z link
ln -s new linkdir
expect 0 --brief --no-follow-symlinks link new/z
expect 0 --brief --no-follow-symlinks linkdir new
expect 2 link new/z
grep -q -- '--patch' err
expect 2
grep -q -- '--patch' err
printf '%s\n' '--- base' '+++ base' '@@ -1 +1 @@' '-later' '+next' > file.patch
status=0
"$bin" - < file.patch > out 2> err || status=$?
test "$status" = 2
grep -q -- '--patch' err
cat file.patch file.patch > multi.patch
expect 2 --patch --label=one multi.patch
expect 1 --patch --label=one file.patch
grep -q '^--- one$' out
expect 2 apply -o link new/z file.patch
test -L link
grep -q later new/z
expect 2 apply -i link file.patch
expect 2 apply missing file.patch
expect 2 apply new/z missing
expect 2 apply -o missing/file new/z file.patch
expect 1 apply old/type file.patch
expect 0 apply -o applied new/z file.patch
grep -q next applied
echo '{"theme":"missing-theme.json"}' > config.json
expect 2 --config config.json new/z new/z
grep -q warning err
grep -q TTY err
expect 2 --theme missing-theme.json new/z new/z
grep -q 'cannot read theme' err
mkdir repo
cd repo
git init -q
git config user.name Test
git config user.email test@example.invalid
git config core.autocrlf false
git config diff.external false
git config diff.mnemonicPrefix true
git config diff.bad.textconv false
echo 'latin diff=bad' > .gitattributes
printf 'same\r\n' > crlf
printf 'caf\351\n' > latin
printf 'regular\n' > kind
git add .
expect 1 --git-cli --patch
grep -q 'diff --git a/kind b/kind' ../out
git commit -qm initial
printf 'same\n' > crlf
printf 'caf\350\n' > latin
expect 1 --git-cli --patch
cp ../out ../git.patch
git checkout -q -- crlf latin
git apply ../git.patch
printf 'same\n' | cmp - crlf
printf 'caf\350\n' | cmp - latin
git checkout -q -- crlf latin
rm kind
ln -s crlf kind
expect 1 --patch
grep -q 'deleted file mode 100644' ../out
grep -q 'new file mode 120000' ../out
git checkout -q -- kind
git apply ../out
test -L kind
test "$(readlink kind)" = crlf
git checkout -q -- kind
git init -q nested
expect 0 --stat
expect 0 --git-cli --stat
echo hello > executable
chmod +x executable
ln -s executable shortcut
for backend in native cli; do
  args=()
  if [[ $backend == cli ]]; then args=(--git-cli); fi
  for flag in --stat -q --patch; do
    expect 1 "$flag" ${args[@]+"${args[@]}"}
    grep -q shortcut ../out
    grep -q executable ../out
  done
  grep -q 'new file mode 100755' ../out
  grep -q 'new file mode 120000' ../out
  grep -q '^+executable$' ../out
  rm executable shortcut
  git apply ../out
  test -x executable
  test -L shortcut
  test "$(readlink shortcut)" = executable
done
echo "CLI regressions passed"
