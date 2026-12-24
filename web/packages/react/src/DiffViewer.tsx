"use client";

import {
  Fragment,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  diffFiles,
  parsePatch,
  type BdiffTheme,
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
    return diffFiles({
      ...options,
      path: path!,
      oldText: oldText!,
      newText: newText!,
    });
  }, [file, path, patch, oldText, newText, options]);
  // Reset stateful children (including custom composers) on a new revision.
  // Recreating an equivalent options object or recoloring a diff is harmless.
  const [previous, setPrevious] = useState({ diff, revision: 0 });
  if (previous.diff !== diff) {
    const before = previous.diff;
    const unchanged =
      before &&
      diff &&
      before.path === diff.path &&
      before.rows.length === diff.rows.length &&
      before.rows.every((r, i) => {
        const next = diff.rows[i];
        return (
          r.kind === next.kind &&
          r.oldLine === next.oldLine &&
          r.newLine === next.newLine &&
          r.text === next.text
        );
      });
    setPrevious({ diff, revision: previous.revision + (unchanged ? 0 : 1) });
  }
  if (!diff) return <div role="status">No matching file in patch</div>;
  return <FileView key={previous.revision} file={diff} options={props} />;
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
    notes,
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
  const headers = useMemo(() => new Map(hunks.map((h) => [h.rowIdx, h])), [hunks]);
  const byLine = useMemo(() => {
    const map = new Map<string, NonNullable<typeof notes>>();
    for (const note of notes ?? []) {
      if (note.range.path !== path) continue;
      const key = note.range.side + note.range.endLine;
      map.set(key, [...(map.get(key) ?? []), note]);
    }
    return map;
  }, [notes, path]);
  const [focus, setFocus] = useState<string>();
  const active = focus?.startsWith(viewMode) ? focus : undefined;
  let first = true;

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

  // Keep one callback for every row while reading the latest controlled range
  // and event handlers from the committed render.
  const selection = useRef(select);
  useLayoutEffect(() => {
    selection.current = select;
  });
  const onSelect = useCallback((row: DiffRow, side: Side, shift: boolean) => {
    selection.current(row, side, shift);
  }, []);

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
        <div className="bdiff-notice" role="status">
          <Code row={row} theme={theme} />
        </div>
      );
    const primary = side ?? (newLine === null ? "old" : "new");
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
    const oldNotes = side !== "new" ? byLine.get("old" + oldLine) : undefined;
    const newNotes = side !== "old" ? byLine.get("new" + newLine) : undefined;
    const id = viewMode + index + primary;
    const tabbable = active === undefined ? first : id === active;
    first = false;
    return (
      <LineCell
        row={row}
        side={side}
        theme={theme}
        showLineNumbers={showLineNumbers}
        wrapTabWidth={wrapLines ? tabWidth : undefined}
        selected={!!selected}
        id={id}
        active={tabbable}
        setFocus={setFocus}
        onSelect={onSelect}
        oldNotes={oldNotes}
        newNotes={newNotes}
        annotations={oldNotes || newNotes ? options : undefined}
        composer={
          range && selectionKey !== dismissed && selectedLine === range.endLine ? (
            <Composer
              key={selectionKey}
              range={range}
              options={options}
              cancel={() => setDismissed(selectionKey)}
            />
          ) : null
        }
      />
    );
  }

  const variables = {
    "--bdiff-digits": `${Math.max(2, String(file.maxLine).length)}ch`,
  };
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
      {rows.length === 0 && (
        <div className="bdiff-notice" role="status">
          Empty diff.
        </div>
      )}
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

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const { key, currentTarget } = event;
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
  event.preventDefault();
  const cell = currentTarget.parentElement!;
  const side = cell.dataset.side;
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  if (side && (key === "ArrowLeft" || key === "ArrowRight")) {
    const partner =
      key === "ArrowLeft"
        ? side === "new" && cell.previousElementSibling
        : side === "old" && cell.nextElementSibling;
    if (partner) partner.querySelector<HTMLElement>(":scope > .bdiff-line")?.focus();
    return;
  }
  const backward = key === "ArrowUp" || key === "ArrowLeft" || key === "End";
  const step = (el: Element) => (backward ? el.previousElementSibling : el.nextElementSibling);
  let next =
    key === "Home"
      ? cell.parentElement!.firstElementChild
      : key === "End"
        ? cell.parentElement!.lastElementChild
        : step(cell);
  while (next) {
    const line =
      vertical && side && next.getAttribute("data-side") !== side
        ? null
        : next.querySelector<HTMLElement>(":scope > .bdiff-line");
    if (line) {
      line.focus();
      break;
    }
    next = step(next);
  }
}

interface LineCellProps {
  row: DiffRow;
  side?: Side;
  theme: BdiffTheme;
  showLineNumbers: boolean;
  wrapTabWidth?: number;
  selected: boolean;
  id: string;
  active: boolean;
  setFocus: (id: string) => void;
  onSelect: (row: DiffRow, side: Side, shift: boolean) => void;
  oldNotes?: AnnotationProps["notes"];
  newNotes?: AnnotationProps["notes"];
  annotations?: AnnotationProps;
  composer: ReactNode;
}

const LineCell = memo(function LineCell({
  row,
  side,
  theme,
  showLineNumbers,
  wrapTabWidth,
  selected,
  id,
  active,
  setFocus,
  onSelect,
  oldNotes,
  newNotes,
  annotations,
  composer,
}: LineCellProps) {
  const { kind, oldLine, newLine } = row;
  const primary = side ?? (newLine === null ? "old" : "new");
  const line = primary === "old" ? oldLine : newLine;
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
        tabIndex={active ? 0 : -1}
        onFocus={() => setFocus(id)}
        aria-pressed={!!selected}
        aria-label={`${primary} line ${line}: ${row.text}`}
        onClick={(e) => {
          setFocus(id);
          onSelect(row, primary, e.shiftKey);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(row, primary, e.shiftKey);
          } else moveFocus(e);
        }}
      >
        {showLineNumbers && side !== "new" && (
          <span
            className="bdiff-number"
            onClick={(e) => {
              if (oldLine !== null) {
                e.stopPropagation();
                setFocus(id);
                onSelect(row, "old", e.shiftKey);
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
        <Code row={row} theme={theme} wrapTabWidth={wrapTabWidth} />
      </div>
      {annotations &&
        [...(oldNotes ?? []), ...(newNotes ?? [])].map((note) => (
          <Annotation key={note.id} note={note} options={annotations} />
        ))}
      {composer}
    </div>
  );
});
