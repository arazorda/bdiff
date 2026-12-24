"use client";

import { useState, type ReactNode } from "react";
import type { LineRange, ReviewNote } from "@bdiff/core";

export interface ComposerHelpers {
  submit: (body: string) => void;
  cancel: () => void;
}

export interface AnnotationProps {
  notes?: readonly ReviewNote[];
  renderAnnotation?: (note: ReviewNote) => ReactNode;
  renderAnnotationComposer?: (range: LineRange, helpers: ComposerHelpers) => ReactNode;
  onAddNote?: (note: Omit<ReviewNote, "id">) => void;
  onEditNote?: (note: ReviewNote) => void;
  onDeleteNote?: (note: ReviewNote) => void;
}

function Form({ initial = "", submit, cancel }: ComposerHelpers & { initial?: string }) {
  const [body, setBody] = useState(initial);
  return (
    <form
      className="bdiff-note"
      onSubmit={(event) => {
        event.preventDefault();
        if (body.trim()) submit(body.trim());
      }}
    >
      <textarea
        aria-label="Review note"
        placeholder="Leave a review note…"
        rows={3}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") cancel();
        }}
      />
      <div className="bdiff-actions">
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <button type="submit" disabled={!body.trim()}>
          {initial ? "Save changes" : "Add note"}
        </button>
      </div>
    </form>
  );
}

export function Annotation({ note, options }: { note: ReviewNote; options: AnnotationProps }) {
  const [editing, setEditing] = useState(false);
  const { renderAnnotation, onEditNote, onDeleteNote } = options;
  if (renderAnnotation) return <>{renderAnnotation(note)}</>;
  if (editing)
    return (
      <Form
        initial={note.body}
        cancel={() => setEditing(false)}
        submit={(body) => {
          onEditNote?.({ ...note, body });
          setEditing(false);
        }}
      />
    );
  const { side, startLine, endLine } = note.range;
  return (
    <aside className="bdiff-note">
      <small>
        {side} · L{startLine}
        {startLine !== endLine && "–" + endLine}
      </small>
      <p>{note.body}</p>
      <div className="bdiff-actions">
        {onEditNote && (
          <button type="button" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
        {onDeleteNote && (
          <button type="button" onClick={() => onDeleteNote(note)}>
            Delete
          </button>
        )}
      </div>
    </aside>
  );
}

export function Composer({
  options,
  range,
  cancel,
}: {
  options: AnnotationProps;
  range: LineRange;
  cancel: () => void;
}) {
  const { renderAnnotationComposer, onAddNote } = options;
  const submit = (body: string) => {
    onAddNote?.({ body, range });
    cancel();
  };
  if (renderAnnotationComposer) return <>{renderAnnotationComposer(range, { submit, cancel })}</>;
  return onAddNote ? <Form submit={submit} cancel={cancel} /> : null;
}
