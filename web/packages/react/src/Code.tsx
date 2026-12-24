"use client";

import { rgbaToCss, type BdiffTheme, type DiffRow } from "@bdiff/core";
import { memo, type ReactNode } from "react";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { ignoreBOM: true });

/** Native syntax spans are split at intraline boundaries. Gaps are unstyled text. */
export const Code = memo(function Code({ row, theme }: { row: DiffRow; theme: BdiffTheme }) {
  const { text, spans } = row;
  if (!spans.length) return <code>{text}</code>;
  const bytes = /[^\x00-\x7f]/.test(text) ? encoder.encode(text) : null;
  const slice = (start: number, end?: number) =>
    bytes ? decoder.decode(bytes.subarray(start, end)) : text.slice(start, end);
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
  return <code>{parts}</code>;
});
