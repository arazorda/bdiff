import { Fragment, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  diffFiles,
  parsePatch,
  type DiffOptions,
  type DiffRow,
  type FileDiff,
  type HunkAnchor,
  type LineRange,
} from "@bdiff/core";
import { Code } from "./Code.js";
import { Annotation, Composer, type AnnotationProps } from "./annotations.js";
import { resolveTheme, themeStyle, type ViewerTheme } from "./theme.js";

type Side = LineRange["side"];
export interface ViewerOptions extends AnnotationProps {
  viewMode?: "unified" | "split";
  theme?: ViewerTheme;
  showLineNumbers?: boolean;
  wrapLines?: boolean;
  fontFamily?: string;
  fontSize?: number | string;
  tabWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Undefined selects internal state. Null controls an empty selection. */
  selectedRange?: LineRange | null;
  onSelectRange?: (range: LineRange) => void;
  onLineClick?: (row: DiffRow, range: LineRange) => void;
  onHunkClick?: (hunk: HunkAnchor) => void;
  /** Request more context for a zero-based gap in a text comparison. */
  onExpandContext?: (gapIdx: number, diff: FileDiff) => void;
}
export type DiffViewerProps = ViewerOptions &
  (
    | { diff: FileDiff }
    | { patch: string; path?: string }
    | { oldText: string; newText: string; path: string; options?: DiffOptions }
  );

export function DiffViewer(props: DiffViewerProps) {
  const file = "diff" in props ? props.diff : undefined;
  const path = "path" in props ? props.path : undefined;
  const patch = "patch" in props ? props.patch : undefined;
  const oldText = "oldText" in props ? props.oldText : undefined;
  const newText = "newText" in props ? props.newText : undefined;
  const options = "options" in props ? props.options : undefined;
  const diff = useMemo(() => {
    if (file) return file;
    if (patch !== undefined) {
      const { files } = parsePatch(patch);
      return path === undefined ? files[0] : files.find((f) => f.path === path);
    }
    return diffFiles({ ...options, path: path!, oldText: oldText!, newText: newText! });
  }, [file, path, patch, oldText, newText, options]);
  if (!diff) return <div role="status">No matching file in patch</div>;
  return <FileView key={diff.path} file={diff} options={props} />;
}

function FileView({ file, options }: { file: FileDiff; options: ViewerOptions }) {
  const { path, rows, splitRows, hunks } = file;
  const {
    viewMode = "unified",
    showLineNumbers = true,
    wrapLines = false,
    selectedRange,
    onLineClick,
    onSelectRange,
    onHunkClick,
    onExpandContext,
    notes = [],
    className = "",
    style,
    fontFamily,
    fontSize,
    tabWidth = 4,
  } = options;
  const split = viewMode === "split";
  const theme = useMemo(
    () => resolveTheme(options.theme ?? file.theme),
    [options.theme, file.theme],
  );
  const [internal, setInternal] = useState<LineRange | null>(null);
  const range = selectedRange === undefined ? internal : selectedRange;
  const anchor = useRef<LineRange | null>(null);
  const lastSelection = useRef<LineRange | null>(null);
  const [dismissed, setDismissed] = useState<string>();
  const selectionKey = range ? [range.side, range.startLine, range.endLine].join("-") : undefined;
  const headers = new Map(hunks.map((h) => [h.rowIdx, h]));
  const byLine = new Map<string, typeof notes>();
  for (const note of notes) {
    if (note.range.path !== path) continue;
    const key = note.range.side + note.range.endLine;
    byLine.set(key, [...(byLine.get(key) ?? []), note]);
  }

  function select(row: DiffRow, side: Side, shift: boolean) {
    const line = side === "old" ? row.oldLine : row.newLine;
    if (line === null) return;
    const last = lastSelection.current;
    const continuing =
      range &&
      last &&
      range.path === last.path &&
      range.side === last.side &&
      range.startLine === last.startLine &&
      range.endLine === last.endLine;
    const first = continuing ? anchor.current : range;
    const single = { path, side, startLine: line, endLine: line };
    let next = single;
    if (shift && first?.path === path && first.side === side) {
      next = {
        ...single,
        startLine: Math.min(first.startLine, line),
        endLine: Math.max(first.startLine, line),
      };
      anchor.current = first;
    } else anchor.current = single;
    lastSelection.current = next;
    if (selectedRange === undefined) setInternal(next);
    setDismissed(undefined);
    onLineClick?.(row, single);
    onSelectRange?.(next);
  }

  function cell(index: number | null, side?: Side) {
    if (index === null) return <div className="bdiff-filler" data-side={side} aria-hidden="true" />;
    const row = rows[index];
    const { kind, oldLine, newLine, gapIdx } = row;
    if (kind === "hunkHeader") {
      const header = headers.get(index);
      return (
        <div className="bdiff-hunk">
          {gapIdx !== null && onExpandContext && (
            <button
              type="button"
              aria-label="Expand context"
              onClick={() => onExpandContext(gapIdx, file)}
            >
              ↕
            </button>
          )}
          {header && onHunkClick ? (
            <button type="button" onClick={() => onHunkClick(header)}>
              {row.text}
            </button>
          ) : (
            <span>{row.text}</span>
          )}
        </div>
      );
    }
    if (oldLine === null && newLine === null)
      return (
        <div className="bdiff-notice">
          <Code row={row} theme={theme} />
        </div>
      );
    const primary = side ?? (newLine === null ? "old" : "new");
    const line = primary === "old" ? oldLine : newLine;
    const selectedLine =
      range?.path === path && (!side || side === range.side)
        ? range.side === "old"
          ? oldLine
          : newLine
        : null;
    const selected =
      range &&
      selectedLine !== null &&
      selectedLine >= range.startLine &&
      selectedLine <= range.endLine;
    const attached = [
      ...(!side || side === "old" ? (byLine.get("old" + oldLine) ?? []) : []),
      ...(!side || side === "new" ? (byLine.get("new" + newLine) ?? []) : []),
    ];
    return (
      <div
        className="bdiff-cell"
        data-side={side}
        data-kind={kind}
        data-selected={selected || undefined}
      >
        <div
          className="bdiff-line"
          role="button"
          tabIndex={0}
          aria-pressed={!!selected}
          aria-label={`${primary} line ${line}: ${row.text}`}
          onClick={(e) => select(row, primary, e.shiftKey)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              select(row, primary, e.shiftKey);
            }
          }}
        >
          {showLineNumbers && side !== "new" && (
            <span
              className="bdiff-number"
              onClick={(e) => {
                if (oldLine !== null) {
                  e.stopPropagation();
                  select(row, "old", e.shiftKey);
                }
              }}
            >
              {oldLine}
            </span>
          )}
          {showLineNumbers && side !== "old" && <span className="bdiff-number">{newLine}</span>}
          <span className="bdiff-sign" aria-hidden="true">
            {kind === "added" ? "+" : kind === "deleted" ? "−" : " "}
          </span>
          <Code row={row} theme={theme} />
        </div>
        {attached.map((note) => (
          <Annotation key={note.id} note={note} options={options} />
        ))}
        {range && selectionKey !== dismissed && selectedLine === range.endLine && (
          <Composer
            key={selectionKey}
            range={range}
            options={options}
            cancel={() => setDismissed(selectionKey)}
          />
        )}
      </div>
    );
  }

  const variables = { "--bdiff-digits": `${Math.max(2, String(file.maxLine).length)}ch` };
  return (
    <section
      className={`bdiff bdiff-view ${className}`}
      aria-label={path}
      data-theme={theme.name}
      data-mode={viewMode}
      data-wrap={wrapLines}
      style={{
        ...themeStyle(theme),
        ...variables,
        fontFamily,
        fontSize,
        tabSize: tabWidth,
        ...style,
      }}
    >
      <div className="bdiff-grid">
        {split
          ? splitRows.map((pair, i) => (
              <Fragment key={i}>
                {pair.kind === "full" ? (
                  cell(pair.rowIdx)
                ) : (
                  <>
                    {cell(pair.left, "old")}
                    {cell(pair.right, "new")}
                  </>
                )}
              </Fragment>
            ))
          : rows.map((_, i) => <Fragment key={i}>{cell(i)}</Fragment>)}
      </div>
    </section>
  );
}
