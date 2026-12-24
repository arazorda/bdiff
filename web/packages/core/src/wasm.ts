export type WasmSource = URL | BufferSource | WebAssembly.Module;
type Operation = "diff_files" | "parse_patch" | "highlight" | "apply_patch" | "version" | "themes";
type Exports = {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (size: number, alignment: number) => number;
  blood_free: (ptr: number, size: number) => void;
} & Record<`bdiff_wasm_${Operation}`, (...args: number[]) => number>;

async function instantiate(source: WasmSource): Promise<WebAssembly.Instance> {
  if (source instanceof WebAssembly.Module) return WebAssembly.instantiate(source);
  if (source instanceof URL) {
    if (source.protocol === "file:") {
      // Keep the Node loader out of browser bundles.
      const fsModule = "node:fs/promises";
      const { readFile } = await import(/* @vite-ignore */ fsModule);
      source = (await readFile(source)) as Uint8Array<ArrayBuffer>;
    } else {
      const response = await fetch(source);
      if (!response.ok) throw new Error(`bdiff WASM fetch failed (${response.status})`);
      if (
        WebAssembly.instantiateStreaming &&
        response.headers.get("content-type") === "application/wasm"
      ) {
        return (await WebAssembly.instantiateStreaming(response)).instance;
      }
      source = await response.arrayBuffer();
    }
  }
  return (await WebAssembly.instantiate(source as BufferSource)).instance;
}

let runtime: Exports | undefined;
let pending: Promise<void> | undefined;

/** Initialize once before using the synchronous API. Concurrent calls share one load. */
export function initBdiff(source?: WasmSource): Promise<void> {
  if (pending) return pending;
  if (runtime && source === undefined) return Promise.resolve();
  pending = instantiate(source ?? new URL("../wasm/bdiff.wasm", import.meta.url))
    .then((instance) => {
      const exports = instance.exports as Exports;
      if (!exports.bdiff_wasm_version) throw new Error("Expected a bdiff WASM module");
      exports.__wasm_call_ctors?.();
      runtime = exports;
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function allocate(wasm: Exports, size: number) {
  const ptr = wasm.blood_alloc(size, 16) >>> 0;
  if (!ptr) throw new RangeError(`bdiff could not allocate ${size} bytes`);
  return ptr;
}

export function call<T>(operation: Operation, request?: object): T {
  const wasm = runtime;
  if (!wasm) throw new Error("Call await initBdiff() first");
  const invoke = wasm[`bdiff_wasm_${operation}`];
  const bytes = request && encoder.encode(JSON.stringify(request));
  const input = bytes ? allocate(wasm, bytes.length) : 0;
  try {
    if (bytes) new Uint8Array(wasm.memory.buffer, input, bytes.length).set(bytes);
    let capacity = operation === "version" ? 16 : 65536;
    for (;;) {
      const size = capacity;
      const output = allocate(wasm, size);
      try {
        const length =
          (bytes ? invoke(input, bytes.length, output, size) : invoke(output, size)) >>> 0;
        if (length > size) {
          capacity = length;
          continue;
        }
        // Both allocation and the export can grow memory, invalidating previous views.
        const result = JSON.parse(
          decoder.decode(new Uint8Array(wasm.memory.buffer, output, length)),
        );
        if (result.error && result.ok !== false) throw new TypeError(result.error);
        return result as T;
      } finally {
        wasm.blood_free(output, size);
      }
    }
  } finally {
    if (bytes) wasm.blood_free(input, bytes.length);
  }
}
