import type {
  ApplyPatchResult,
  BdiffTheme,
  DiffRequest,
  FileDiff,
  HighlightedCode,
  HighlightOptions,
  PatchOptions,
  PatchSession,
  ThemeName,
} from "./types.js";
import { call, constant, initBdiff as initialize, type WasmSource } from "./wasm.js";

export * from "./types.js";
export type { WasmSource };

let themes: BdiffTheme[] | undefined;

/** Await once before calling the synchronous API. Pass a source to replace the active module. */
export async function initBdiff(source?: WasmSource): Promise<void> {
  await initialize(source);
  if (source !== undefined) themes = undefined;
}

/** Version of the loaded Blood module. */
export function getVersion(): string {
  return constant("version");
}

/** Compare two UTF-8 texts and prepare unified and split layouts. */
export function diffFiles(request: DiffRequest): FileDiff {
  const { context } = request;
  if (context !== undefined && (!Number.isSafeInteger(context) || context < 0))
    throw new RangeError("context must be a non-negative safe integer");
  return call("diff_files", request);
}

/** Read a Git or plain unified patch, preserving file order. */
export function parsePatch(patch: string, options: PatchOptions = {}): PatchSession {
  return call("parse_patch", { ...options, patch });
}

/** Highlight physical lines. An explicit language overrides path detection. */
export function highlightCode(code: string, options: HighlightOptions = {}): HighlightedCode {
  return call("highlight", { ...options, code });
}

/** Apply a single file's unified patch, returning mismatches as data. */
export function applyPatch(base: string, patch: string): ApplyPatchResult {
  return call("apply_patch", { base, patch });
}

/** Fresh copies of the four native palettes, suitable for customization. */
export function getBuiltInThemes(): BdiffTheme[] {
  themes ??= constant<BdiffTheme[]>("themes");
  return themes.map((theme) => ({ ...theme }));
}

/** Return a copy of one palette, defaulting to Pierre dark. */
export function getTheme(name: ThemeName = "pierre-dark"): BdiffTheme {
  themes ??= constant<BdiffTheme[]>("themes");
  const theme = themes.find((theme) => theme.name === name);
  if (!theme) throw new RangeError(`Unknown bdiff theme ${name}`);
  return { ...theme };
}

/** Convert packed 0xRRGGBBAA into a CSS hex color with alpha. */
export function rgbaToCss(rgba: number): string {
  return "#" + (rgba >>> 0).toString(16).padStart(8, "0");
}
