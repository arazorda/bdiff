# bdiff for the web

The two ESM packages share one Blood WebAssembly instance. The SDK has no runtime npm dependencies. The viewer requires React 18 or later. See the [SDK guide](packages/core/README.md) and [React examples](packages/react/README.md).

## Develop

From this directory, use Node and Bun to build against the committed WASM file.

```sh
bun install --frozen-lockfile
bun run build:js
bun run typecheck
bun run test
```

Use `bun run build` for a full rebuild including Blood. The [build script](../scripts/build-wasm.sh) runs the workspace translator and checker, builds the cdylib and rejects any host imports before installing the artifact. Set `BLOOD_ML` to the absolute path of your current blood-ml checkout's executable if it differs from the script default. Use a compatible Blood compiler and either `wasm-ld` on PATH, a Rust toolchain with its bundled linker, or an explicit `BLOOD_WASM_LD`.

The underlying [ABI](../wasm/README.md) can also be used without TypeScript. Edit the Blood ML sources and commit the regenerated Blood and WASM files together.
