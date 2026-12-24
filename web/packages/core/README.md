# @bdiff/core

Call `await initBdiff()` once before using the synchronous functions. Node and Bun read the packaged WASM from disk. Browsers fetch it relative to the SDK module. For bundlers that do not copy the runtime asset, serve `@bdiff/core/wasm/bdiff.wasm` as `application/wasm` and pass its URL explicitly. A byte buffer or compiled `WebAssembly.Module` also works.

```ts
import { initBdiff, diffFiles, parsePatch, applyPatch, highlightCode } from "@bdiff/core";

await initBdiff();
// Or await initBdiff(new URL("/assets/bdiff.wasm", location.href));

const file = diffFiles({
  path: "src/main.ts",
  oldText: "const n = 1;\n",
  newText: "const n = 2;\n",
  context: 3,
  theme: "pierre-dark",
});
const code = highlightCode("let n = 1;", { language: "rust" });
const patch = "--- a/x\n+++ b/x\n@@ -1 +1 @@\n-before\n+after\n";
const { files } = parsePatch(patch);
const result = applyPatch("before\n", patch);
if (!result.ok) console.warn(result.error, result.line);
```

- `ignoreSpace` ignores whitespace, `ignoreCase` folds ASCII, `ignoreBlank` hides changes consisting only of blank lines, and `minimal` chooses the minimal diff algorithm. The native word comparison is the default. Set `intralineMode` to `"none"` to omit word highlights. A patch already defines its context.
- `rows` contains unified lines. `splitRows` and `hunks` point into them with zero-based indices. Source lines and patch error lines start at one. Syntax and intraline intervals are half-open UTF-8 byte offsets. For non-ASCII text, slice encoded bytes before decoding.
- `highlightCode` returns physical lines without terminators. An explicit language takes precedence over path detection. The 30 native language IDs include `plain` and the combined `ts/js` lexer.
- `getBuiltInThemes()` and `getTheme(name)` return editable copies. Choose `pierre-dark`, `pierre-light`, `github-dark` or `catppuccin-mocha`. Convert packed colors with `rgbaToCss(value)`. Zero in a span means inherit.
- `getVersion()` identifies the loaded WASM. Large comparisons can run inside a worker initialized with its own module.
