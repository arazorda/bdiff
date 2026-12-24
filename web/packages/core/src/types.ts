export type ThemeName = "pierre-dark" | "pierre-light" | "github-dark" | "catppuccin-mocha";

/** Complete native palette. Colors are unsigned 0xRRGGBBAA integers. */
export interface BdiffTheme {
  name: string;
  isLight: boolean;
  bg: number;
  surface: number;
  surfaceAlt: number;
  border: number;
  fg: number;
  fgMuted: number;
  accent: number;
  selectionBg: number;
  headerBg: number;
  stickyBg: number;
  treeDirFg: number;
  overlayBg: number;
  overlayBorder: number;
  cursorBg: number;
  cursorGutterFg: number;
  visualBg: number;
  addBg: number;
  addWordBg: number;
  addGutterFg: number;
  delBg: number;
  delWordBg: number;
  delGutterFg: number;
  fillerBg: number;
  hunkBg: number;
  hunkFg: number;
  expandFg: number;
  noticeFg: number;
  searchMatchBg: number;
  searchActiveBg: number;
  searchActiveFg: number;
  statusAdded: number;
  statusModified: number;
  statusDeleted: number;
  statusRenamed: number;
  statusCopied: number;
  statusUntracked: number;
  statusConflict: number;
  viewedFg: number;
  noteBg: number;
  noteBorder: number;
  conflictMarkerBg: number;
  conflictOursBg: number;
  conflictTheirsBg: number;
  keyword: number;
  stringLit: number;
  comment: number;
  number: number;
  ty: number;
  func: number;
  property: number;
  parameter: number;
  variable: number;
  constant: number;
  operator: number;
  punctuation: number;
  addition: number;
  deletion: number;
  info: number;
  plain: number;
}

export type TokenRole =
  | "keyword"
  | "stringLit"
  | "comment"
  | "number"
  | "ty"
  | "func"
  | "property"
  | "parameter"
  | "variable"
  | "constant"
  | "operator"
  | "punctuation"
  | "addition"
  | "deletion"
  | "info"
  | "plain"
  | "hunkFg"
  | "noticeFg"
  | "statusConflict";

/** Packed RGBA. Zero inherits the surrounding style. Role allows recoloring in place. */
export interface SpanStyle {
  fg: number;
  bg: number;
  role?: TokenRole;
  bold: boolean;
  italic: boolean;
  dim: boolean;
}

/** Half-open UTF-8 byte interval in the row's text, not JS string indices. */
export interface IntralineSpan {
  start: number;
  end: number;
}
export interface StyledSpan extends IntralineSpan {
  style: SpanStyle;
}
export interface HighlightedLine {
  text: string;
  spans: StyledSpan[];
}
export interface HighlightedCode {
  langName: string;
  lines: HighlightedLine[];
}

export type DiffRowKind =
  | "hunkHeader"
  | "context"
  | "added"
  | "deleted"
  | "notice"
  | "conflictMarker"
  | "conflictOurs"
  | "conflictTheirs";

/** Source lines are one-based. A missing side has a null line number. */
export interface DiffRow extends HighlightedLine {
  kind: DiffRowKind;
  oldLine: number | null;
  newLine: number | null;
  intraline: IntralineSpan[];
  /** Zero-based hidden context gap immediately above this header. */
  gapIdx: number | null;
}

/** Zero-based indexes into FileDiff.rows. A null side is a spacer. */
export type SplitRow =
  { kind: "full"; rowIdx: number } | { kind: "pair"; left: number | null; right: number | null };

/** Header position in both layouts and starting source lines from the patch. */
export interface HunkAnchor {
  rowIdx: number;
  splitRowIdx: number;
  header: string;
  oldStart: number;
  newStart: number;
}

/** A serializable, fully highlighted file with both layouts ready for rendering. */
export interface FileDiff {
  path: string;
  langName: string;
  theme: ThemeName;
  isBinary: boolean;
  added: number;
  deleted: number;
  maxLine: number;
  rows: DiffRow[];
  splitRows: SplitRow[];
  hunks: HunkAnchor[];
}

/** Files in patch order. */
export interface PatchSession {
  files: FileDiff[];
}

/** Inclusive, one-based line numbers on a single side of a file. */
export interface LineRange {
  path: string;
  side: "old" | "new";
  startLine: number;
  endLine: number;
}

/** The host supplies a stable ID when storing a new note. */
export interface ReviewNote {
  id: string;
  range: LineRange;
  body: string;
}

export interface PatchOptions {
  theme?: ThemeName;
  /** Native token ("word"), character ("char"), or disabled ("none"/"off"). */
  intralineMode?: "word" | "char" | "none" | "off";
}
export interface DiffOptions extends PatchOptions {
  /** Visible unchanged lines around each edit, defaults to three. */
  context?: number;
  ignoreSpace?: boolean;
  /** ASCII case folding, preserving original display text. */
  ignoreCase?: boolean;
  ignoreBlank?: boolean;
  minimal?: boolean;
}
export interface DiffRequest extends DiffOptions {
  path: string;
  oldText: string;
  newText: string;
}
export interface HighlightOptions {
  path?: string;
  language?: string;
  theme?: ThemeName;
}

/** On failure, line is the one-based patch line when known. */
export type ApplyPatchResult =
  { ok: true; content: string } | { ok: false; error: string; line?: number };
