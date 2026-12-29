# WebAssembly ABI

Run `./scripts/build-wasm.sh` at the repository root. The workspace member depends on the native core to reuse its diff layout, patch parser, syntax lexers and themes. Its manifest mirrors the core's capability declarations. Only the pure code reachable from the exports is linked. The build and tests enforce an empty WebAssembly import table.

## Host protocol

1. Instantiate the module with no imports. Call `__wasm_call_ctors()` once if present.
2. Allocate disjoint input and output slices using `blood_alloc(byteLength, 16) >>> 0`. Zero signals allocation failure. Write UTF-8 JSON without a trailing NUL.
3. Call the export with `(inputPtr, inputLength, outputPtr, capacity)`. Version and themes take only `(outputPtr, capacity)`. All parameters and the result are unsigned 32-bit integers. Convert the returned length with `>>> 0`.
4. If the required length exceeds capacity, the output is untouched. Retry with enough space. A zero-capacity size query is valid. Otherwise read exactly that many bytes of UTF-8 JSON. Rebuild views from `memory.buffer` after allocation or any export that might grow memory.
5. Release each allocation with `blood_free(ptr, allocatedByteLength)`, including undersized buffers. No response pointer is retained.

| Export | Request | JSON response |
| --- | --- | --- |
| `bdiff_wasm_version` | None | `"0.3.1"` |
| `bdiff_wasm_themes` | None | Array of full palettes |
| `bdiff_wasm_diff_files` | `{path, oldText, newText, context?, ignoreSpace?, ignoreCase?, minimal?, intralineMode?, theme?}` | `FileDiff` |
| `bdiff_wasm_parse_patch` | `{patch, intralineMode?, theme?}` | `{files: FileDiff[]}` |
| `bdiff_wasm_highlight` | `{code, path?, language?, theme?}` | `{langName, lines}` |
| `bdiff_wasm_apply_patch` | `{base, patch}` | `{ok: true, content}` or `{ok: false, error, line?}` |

## Held responses

A retry computes the response again. To size the output without that cost, hold the response behind a handle. The SDK uses this path.

1. `bdiff_wasm_begin(operation, inputPtr, inputLength)` computes a response and returns a 64-bit handle (`BigInt` in JavaScript). Operations are `0` diff, `1` parse, `2` highlight and `3` apply, with the request shapes above. Zero means an unknown operation or no room for another response.
2. `bdiff_wasm_take(handle, outputPtr, capacity)` returns the length and copies the response if it fits. Call it with `(handle, 0, 0)` for the length. An invalid handle returns zero.
3. `bdiff_wasm_end(handle)` frees the response. Always call it, including after a failed allocation.

Invalid request fields that fail JSON decoding produce an object with an `error` string. See the [wire types](../web/packages/core/src/types.ts) for row kinds, one-based line numbers and half-open UTF-8 byte offsets.
