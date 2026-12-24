"use client";

import { rgbaToCss, type BdiffTheme, type DiffRow } from "@bdiff/core";
import { Fragment, memo, type CSSProperties, type ReactNode } from "react";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { ignoreBOM: true });

/** Native syntax spans are split at intraline boundaries. Gaps are unstyled text. */
export const Code = memo(function Code({
  row,
  theme,
  wrapTabWidth,
}: {
  row: DiffRow;
  theme: BdiffTheme;
  wrapTabWidth?: number;
}) {
  const { text, spans } = row;
  const prefix = wrapTabWidth === undefined ? "" : (text.match(/^[ \t]+/)?.[0] ?? "");
  const tabs = prefix.match(/\t/g)?.length ?? 0;
  const columns = prefix.length + tabs * ((wrapTabWidth ?? 4) - 1);
  const indent = columns ? ({ "--bdiff-indent": `${columns}ch` } as CSSProperties) : undefined;
  const bytes = spans.length && /[^\x00-\x7f]/.test(text) ? encoder.encode(text) : null;
  function slice(start: number, end?: number) {
    const part = bytes ? decoder.decode(bytes.subarray(start, end)) : text.slice(start, end);
    if (start >= prefix.length || columns > 12) return part;
    // A negative text-indent moves the browser's tab stops. Keep the source bytes
    // selectable, but give leading tabs the same fixed width as the native viewers.
    const leading = part.slice(0, prefix.length - start);
    const pad = (leading.match(/\t/g)?.length ?? 0) * (wrapTabWidth ?? 4);
    return (
      <Fragment key={`prefix-${start}`}>
        <span className="bdiff-indent" style={{ paddingInlineEnd: `${pad}ch` }}>
          {leading}
        </span>
        {part.slice(leading.length)}
      </Fragment>
    );
  }
  if (!spans.length) return <code style={indent}>{slice(0)}</code>;
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const { start, end, style } of spans) {
    if (start > offset) parts.push(slice(offset, start));
    const fg = style.role ? theme[style.role] : style.fg;
    parts.push(
      <span
        key={start}
        data-token={style.role}
        data-intraline={style.bg ? "" : undefined}
        style={{
          color: fg ? rgbaToCss(fg) : undefined,
          fontWeight: style.bold ? 600 : undefined,
          fontStyle: style.italic ? "italic" : undefined,
          opacity: style.dim ? 0.75 : undefined,
        }}
      >
        {slice(start, end)}
      </span>,
    );
    offset = end;
  }
  parts.push(slice(offset));
  return <code style={indent}>{parts}</code>;
});
