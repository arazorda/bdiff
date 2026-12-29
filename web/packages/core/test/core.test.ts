import { readFile } from "node:fs/promises";
import { beforeAll, expect, test } from "vitest";
import {
  initBdiff,
  getVersion,
  diffFiles,
  parsePatch,
  highlightCode,
  applyPatch,
  getBuiltInThemes,
  getTheme,
  rgbaToCss,
} from "../src/index.js";

const url = new URL("../wasm/bdiff.wasm", import.meta.url);
const patch = "--- a/x.ts\n+++ b/x.ts\n@@ -1 +1 @@\n-const x = 1;\n+const x = 2;\n";
const request = { path: "x.ts", oldText: "const x = 1;\n", newText: "const x = 2;\n" };

beforeAll(async () => {
  await initBdiff();
});

test("the shipped module has no imports and supports bytes, modules and URLs", async () => {
  const bytes = await readFile(url);
  const module = await WebAssembly.compile(bytes);
  expect(WebAssembly.Module.imports(module)).toEqual([]);
  for (const source of [
    bytes,
    module,
    url,
    new URL("data:application/wasm;base64," + bytes.toString("base64")),
    new URL("data:application/octet-stream;base64," + bytes.toString("base64")),
  ]) {
    await initBdiff(source);
    expect(getVersion()).toBe("0.3.1");
  }
});

test("short buffers remain untouched and return the exact required length", async () => {
  const { instance } = await WebAssembly.instantiate(await readFile(url));
  const e = instance.exports as any;
  e.__wasm_call_ctors?.();
  const p = e.blood_alloc(16, 16);
  try {
    new Uint8Array(e.memory.buffer)[p] = 42;
    const length = e.bdiff_wasm_version(p, 1);
    expect(length).toBe(7);
    expect(new Uint8Array(e.memory.buffer)[p]).toBe(42);
    expect(e.bdiff_wasm_version(p, length)).toBe(length);
    expect(Buffer.from(e.memory.buffer, p, length).toString()).toBe('"0.3.1"');
  } finally {
    e.blood_free(p, 16);
  }
});

test("a held response can be sized, copied and freed", async () => {
  const { instance } = await WebAssembly.instantiate(await readFile(url));
  const e = instance.exports as any;
  e.__wasm_call_ctors?.();
  const input = new TextEncoder().encode(JSON.stringify({ base: "a\n", patch: "nope" }));
  const p = e.blood_alloc(256, 16);
  new Uint8Array(e.memory.buffer, p).set(input);
  const response = e.bdiff_wasm_begin(3, p, input.length);
  const length = e.bdiff_wasm_take(response, 0, 0);
  new Uint8Array(e.memory.buffer)[p] = 42;
  expect(e.bdiff_wasm_take(response, p, length - 1)).toBe(length);
  expect(new Uint8Array(e.memory.buffer)[p]).toBe(42);
  expect(e.bdiff_wasm_take(response, p, length)).toBe(length);
  expect(JSON.parse(Buffer.from(e.memory.buffer, p, length).toString())).toEqual({
    ok: false,
    error: "No patch hunks found",
  });
  e.bdiff_wasm_end(response);
  expect(e.bdiff_wasm_take(response, p, 256)).toBe(0);
  expect(e.bdiff_wasm_begin(9, p, 0)).toBe(0n);
});

test("native diff coordinates, token colors, hunk anchors and intraline spans agree", () => {
  const file = diffFiles({ ...request, theme: "github-dark", minimal: true });
  expect(file).toMatchObject({
    added: 1,
    deleted: 1,
    maxLine: 1,
    langName: "ts/js",
    isBinary: false,
  });
  expect(file.hunks[0]).toMatchObject({ rowIdx: 0, splitRowIdx: 0, oldStart: 1, newStart: 1 });
  expect(file.splitRows[1]).toEqual({ kind: "pair", left: 1, right: 2 });
  const added = file.rows[2];
  expect(added).toMatchObject({
    kind: "added",
    oldLine: null,
    newLine: 1,
    intraline: [{ start: 10, end: 11 }],
  });
  expect(added.spans[0].style.fg).toBe(getTheme("github-dark").keyword);
  expect(added.spans.find((s) => s.start === 10)?.style.bg).toBe(getTheme("github-dark").addWordBg);
  const plain = diffFiles({ ...request, intralineMode: "none" }).rows[2];
  expect(plain.intraline).toEqual([]);
  expect(plain.spans.every((s) => !s.style.bg)).toBe(true);
});

test("normalization retains original mixed case and context can be hidden", () => {
  const oldText = "ABC\nlet Value = 1;\nlast\n";
  const args = { path: "x.ts", oldText, ignoreCase: true, ignoreSpace: true, context: 0 };
  expect(diffFiles({ ...args, newText: "abc\nlet value=1;\nLAST\n" }).added).toBe(0);
  const d = diffFiles({ ...args, newText: "abc\nlet Value=2;\nLAST\n" });
  expect(d.rows.map((r) => r.text)).toContain("let Value=2;");
  expect(d.rows[0].gapIdx).toBe(0);
  expect(d.rows.some((r) => r.kind === "context")).toBe(false);
  expect(() => diffFiles({ ...request, context: -1 })).toThrow(RangeError);
  expect(diffFiles({ ...request, oldText: "a\0b" }).isBinary).toBe(true);
});

test("parses mixed unified and Git file sections and applies one file at a time", () => {
  const multi =
    patch +
    "diff --git a/y.rs b/y.rs\n--- a/y.rs\n+++ b/y.rs\n@@ -1 +1 @@\n-let v = 1;\n+let v = 3;\n";
  const { files } = parsePatch(multi);
  expect(files.map((f) => f.path)).toEqual(["x.ts", "y.rs"]);
  expect(files[1].rows[2].spans[0].style.role).toBe("keyword");
  expect(files[1].rows[2].intraline.length).toBeGreaterThan(0);
  expect(applyPatch(request.oldText, patch)).toEqual({ ok: true, content: request.newText });
  expect(applyPatch("wrong\n", patch)).toMatchObject({
    ok: false,
    error: expect.any(String),
    line: 4,
  });
  expect(applyPatch(request.oldText, multi).ok).toBe(false);
  expect(applyPatch("", "not a patch")).toMatchObject({ ok: false });
});

test("UTF-8, multiline state and repeated outputs larger than the initial allocation", () => {
  const source = "/* 😀\ncontinued */ const x = '世界';\n".repeat(250);
  for (let i = 0; i < 3; i++) {
    const { lines, langName } = highlightCode(source, { language: "typescript", path: "a.rs" });
    expect(langName).toBe("ts/js");
    expect(lines).toHaveLength(500);
    expect(lines[0].spans[0].end).toBe(7);
    expect(lines[499].spans[0].style.role).toBe("comment");
    expect(lines[499].text).toContain("世界");
  }
});

test("all four full palettes are independent copies and include alpha", () => {
  const all = getBuiltInThemes();
  expect(all.map((t) => t.name)).toEqual([
    "pierre-dark",
    "pierre-light",
    "github-dark",
    "catppuccin-mocha",
  ]);
  expect(all.every((t) => Object.keys(t).length === 61)).toBe(true);
  all[0].bg = 0;
  expect(rgbaToCss(getTheme().bg)).toBe("#0d1117ff");
  expect(rgbaToCss(0x00112280)).toBe("#00112280");
});

test("all native language IDs are available by language and by filename", () => {
  const languages = {
    "x.txt": "plain",
    "x.blood": "blood",
    "x.mbl": "blood-ml",
    "x.rs": "rust",
    "x.ts": "ts/js",
    "x.py": "python",
    "x.sh": "shell",
    "x.json": "json",
    "x.c": "c",
    "x.cpp": "c++",
    "x.go": "go",
    "x.zig": "zig",
    "x.java": "java",
    "x.kt": "kotlin",
    "x.swift": "swift",
    "x.cs": "c#",
    "x.rb": "ruby",
    "x.lua": "lua",
    "x.hs": "haskell",
    "x.yaml": "yaml",
    "x.toml": "toml",
    "x.md": "markdown",
    "x.html": "html",
    "x.css": "css",
    "x.sql": "sql",
    Dockerfile: "dockerfile",
    Makefile: "makefile",
    "x.nix": "nix",
    "x.proto": "proto",
    "x.diff": "diff",
  };
  for (const [path, language] of Object.entries(languages)) {
    expect(highlightCode("hello", { path }).langName).toBe(language);
    expect(highlightCode("hello", { language }).langName).toBe(language);
  }
});
