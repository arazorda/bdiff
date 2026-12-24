#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

blood_ml="${BLOOD_ML:-/Users/givigelashvili/Development/mlblood/blood-ml}"
# Rust also ships a compatible wasm-ld on hosts without a standalone LLD.
if [[ -z "${BLOOD_WASM_LD:-}" ]] && ! command -v wasm-ld >/dev/null && command -v rustc >/dev/null; then
  linker="$(rustc --print sysroot)/lib/rustlib/$(rustc -vV | sed -n 's/^host: //p')/bin/gcc-ld/wasm-ld"
  if [[ -x "$linker" ]]; then export BLOOD_WASM_LD="$linker"; fi
fi

"$blood_ml" check
mkdir -p wasm/target web/packages/core/wasm
"$blood_ml" build wasm --target wasm32-unknown-unknown --emit cdylib -o wasm/target/bdiff.wasm
node -e '
  const wasm = new WebAssembly.Module(require("node:fs").readFileSync("wasm/target/bdiff.wasm"))
  const imports = WebAssembly.Module.imports(wasm)
  if (imports.length) throw Error("Unexpected imports " + JSON.stringify(imports))
'
install -m 644 wasm/target/bdiff.wasm web/packages/core/wasm/bdiff.wasm
