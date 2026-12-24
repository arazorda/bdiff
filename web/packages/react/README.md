# @bdiff/react

Install alongside `@bdiff/core` and React 18+. Await `initBdiff()` in the application entry point before rendering. Import the stylesheet once.

```tsx
import { useState } from "react";
import { initBdiff, type ReviewNote } from "@bdiff/core";
import { DiffViewer, MultiFileDiffViewer } from "@bdiff/react";
import "@bdiff/react/styles.css";

await initBdiff();

export function Review({ patch }: { patch: string }) {
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  return (
    <MultiFileDiffViewer
      patch={patch}
      viewMode="split"
      theme="pierre-light"
      wrapLines
      notes={notes}
      onAddNote={draft => {
        const note = { ...draft, id: crypto.randomUUID() };
        setNotes(items => [...items, note]);
      }}
      onEditNote={note => setNotes(items => items.map(n => n.id === note.id ? note : n))}
      onDeleteNote={note => setNotes(items => items.filter(n => n.id !== note.id))}
    />
  );
}

export function Example() {
  return <DiffViewer path="x.ts" oldText="const n = 1;" newText="const n = 2;" />;
}
```

`DiffViewer` also accepts `diff={file}` or `patch={patch}` with an optional `path` to choose a file. It defaults to the first file and unified layout. For direct text inputs, `options` accepts SDK diff options. Handle `onExpandContext(gapIdx, file)` in the host by supplying a new diff with more context. Patch-only inputs contain no hidden source. `onHunkClick` receives the hunk anchor and `onLineClick` receives the row and single-line range.

Tab into the diff once, then use arrow keys to move between lines or Home and End to jump to the first or last line. Click or use Enter or Space on a line, then Shift-select another line on that side. In unified context rows, the old number selects the old side. Ranges include both endpoints. Omit `selectedRange` for internal state, or supply a range or `null` with `onSelectRange`. Notes appear after their final line. Replace the default UI with `renderAnnotation(note)` and `renderAnnotationComposer(range, {submit, cancel})`. Call `submit(body)` to send a draft to the host.

`MultiFileDiffViewer` and `FileTree` take `files={session.files}`, `activePath`, `onSelectFile(path)`, `viewedPaths` (array or set) and `onToggleViewed(path, viewed)`. Omit the state props for local tracking.

Use a preset or a complete theme such as `{...getTheme("pierre-dark"), accent: 0xffaa00ff}`. Override CSS properties such as `--bdiff-add-bg` and `--bdiff-del-word-bg` on the viewer. The component also accepts `showLineNumbers`, `fontFamily`, `fontSize`, `tabWidth`, `wrapLines`, `className` and `style`.
