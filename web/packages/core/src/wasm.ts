export type WasmSource = URL | BufferSource | WebAssembly.Module;
/** Operation codes shared with `begin` in wasm/src/api.blood. */
const operations = { diff_files: 0, parse_patch: 1, highlight: 2, apply_patch: 3 };
type Operation = keyof typeof operations;
type Exports = {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (size: number, alignment: number) => number;
  blood_free: (ptr: number, size: number) => void;
  bdiff_wasm_version: (output: number, capacity: number) => number;
  bdiff_wasm_themes: (output: number, capacity: number) => number;
  bdiff_wasm_begin: (operation: number, input: number, length: number) => bigint;
  bdiff_wasm_take: (response: bigint, output: number, capacity: number) => number;
  bdiff_wasm_end: (response: bigint) => void;
};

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
      if (!exports.bdiff_wasm_begin) throw new Error("Expected a bdiff WASM module");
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

function active(): Exports {
  if (!runtime) throw new Error("Call await initBdiff() first");
  return runtime;
}

/** Size the output with an empty buffer first, then copy and decode it once. */
function read<T>(wasm: Exports, write: (output: number, capacity: number) => number): T {
  const length = write(0, 0) >>> 0;
  const output = allocate(wasm, length);
  try {
    write(output, length);
    // Allocation and exports can grow memory, invalidating previous views.
    return JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer, output, length)));
  } finally {
    wasm.blood_free(output, length);
  }
}

/** Read a constant response that takes no request. */
export function constant<T>(name: "version" | "themes"): T {
  const wasm = active();
  return read(wasm, wasm[`bdiff_wasm_${name}`]);
}

export function call<T>(operation: Operation, request: object): T {
  const wasm = active();
  const bytes = encoder.encode(JSON.stringify(request));
  const input = allocate(wasm, bytes.length);
  let response: bigint;
  try {
    new Uint8Array(wasm.memory.buffer, input, bytes.length).set(bytes);
    response = wasm.bdiff_wasm_begin(operations[operation], input, bytes.length);
  } finally {
    wasm.blood_free(input, bytes.length);
  }
  if (!response) throw new RangeError("bdiff could not hold the response");
  try {
    const result = read<any>(wasm, (output, capacity) =>
      wasm.bdiff_wasm_take(response, output, capacity),
    );
    if (result.error && result.ok !== false) throw new TypeError(result.error);
    return result;
  } finally {
    wasm.bdiff_wasm_end(response);
  }
}
