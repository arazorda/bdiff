// @vitest-environment happy-dom
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { diffFiles, getTheme, initBdiff, parsePatch, type LineRange } from "@bdiff/core";
import { DiffViewer, FileTree, MultiFileDiffViewer } from "../src/index.js";
import "../src/styles.css";

const path = "src/app.ts";
const request = {
  path,
  oldText: '// 😀\nconst x = "猫";\nend\n',
  newText: '// 😀\nconst x = "犬";\nend\n',
};
const patch =
  "--- a/src/app.ts\n+++ b/src/app.ts\n@@ -1 +1 @@\n-const x = 1;\n+const x = 2;\n" +
  "--- a/lib/nested/main.rs\n+++ b/lib/nested/main.rs\n@@ -1 +1 @@\n-let a = 1;\n+let a = 2;\n";
const range: LineRange = { path, side: "new", startLine: 2, endLine: 2 };
const note = { id: "1", range, body: "Test note" };
const line = (n: number, side = "new") =>
  screen.getByRole("button", { name: new RegExp(`^${side} line ${n}:`) });

beforeAll(async () => {
  await initBdiff(await readFile(resolve(import.meta.dirname, "../../core/wasm/bdiff.wasm")));
});
afterEach(cleanup);

test("unified and split use native syntax and UTF-8 intraline boundaries", () => {
  const diff = diffFiles(request);
  const { container, rerender } = render(<DiffViewer diff={diff} />);
  expect(container.querySelectorAll(".bdiff-line")).toHaveLength(4);
  expect(line(2).querySelector("code")?.textContent).toBe('const x = "犬";');
  expect(line(2).querySelector("[data-token=keyword]")?.textContent).toBe("const");
  expect(line(2).querySelector("[data-intraline]")?.textContent).toBe("犬");
  rerender(
    <DiffViewer diff={diff} viewMode="split" wrapLines showLineNumbers={false} tabWidth={2} />,
  );
  expect(container.querySelectorAll(".bdiff-line")).toHaveLength(6);
  expect(container.querySelectorAll(".bdiff-number")).toHaveLength(0);
  expect(line(2, "old").querySelector("[data-intraline]")?.textContent).toBe("猫");
  expect(line(1).querySelector("code")?.textContent).toBe("// 😀");
});

test("reverse shift selection uses a fixed anchor, including keyboard and side changes", () => {
  const onSelectRange = vi.fn();
  const onLineClick = vi.fn();
  render(
    <DiffViewer
      {...request}
      viewMode="split"
      onSelectRange={onSelectRange}
      onLineClick={onLineClick}
    />,
  );
  fireEvent.click(line(3));
  fireEvent.click(line(1), { shiftKey: true });
  expect(onSelectRange).toHaveBeenLastCalledWith({
    ...range,
    startLine: 1,
    endLine: 3,
  });
  expect(line(2).getAttribute("aria-pressed")).toBe("true");
  expect(line(2, "old").getAttribute("aria-pressed")).toBe("false");
  fireEvent.keyDown(line(2), { key: "Enter", shiftKey: true });
  expect(onSelectRange).toHaveBeenLastCalledWith({ ...range, endLine: 3 });
  fireEvent.click(line(2, "old"), { shiftKey: true });
  expect(onLineClick).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "deleted" }), {
    ...range,
    side: "old",
  });
});

test("controlled selection and custom annotations/composer", () => {
  const add = vi.fn();
  const props = {
    ...request,
    notes: [note],
    onAddNote: add,
    renderAnnotation: () => <b>Custom review</b>,
  };
  const { rerender } = render(<DiffViewer {...props} selectedRange={null} />);
  fireEvent.click(line(2));
  expect(line(2).getAttribute("aria-pressed")).toBe("false");
  expect(screen.getByText("Custom review")).toBeTruthy();
  rerender(
    <DiffViewer
      {...props}
      selectedRange={range}
      renderAnnotationComposer={(selection, { submit }) => (
        <button onClick={() => submit("Looks good")}>Comment L{selection.startLine}</button>
      )}
    />,
  );
  expect(line(2).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByText("Comment L2"));
  expect(add).toHaveBeenCalledWith({ range, body: "Looks good" });
  expect(screen.queryByText("Comment L2")).toBeNull();
});

test("default note editor forwards edits and deletions", () => {
  const edit = vi.fn(),
    remove = vi.fn();
  render(<DiffViewer {...request} notes={[note]} onEditNote={edit} onDeleteNote={remove} />);
  fireEvent.click(screen.getByText("Edit"));
  fireEvent.change(screen.getByLabelText("Review note"), {
    target: { value: "Updated" },
  });
  fireEvent.click(screen.getByText("Save changes"));
  expect(edit).toHaveBeenCalledWith({ ...note, body: "Updated" });
  fireEvent.click(screen.getByText("Delete"));
  expect(remove).toHaveBeenCalledWith(note);
});

test("precomputed tokens follow built-in and custom palettes", () => {
  const diff = diffFiles(request);
  const { container, rerender } = render(<DiffViewer diff={diff} />);
  const keyword = () => line(2).querySelector<HTMLElement>("[data-token=keyword]")!.style.color;
  const dark = keyword();
  rerender(<DiffViewer diff={diff} theme="pierre-light" />);
  expect(keyword()).not.toBe(dark);
  const light = keyword();
  rerender(
    <DiffViewer diff={diff} theme={{ ...getTheme(), name: "custom", keyword: 0xff00ffff }} />,
  );
  expect(keyword()).not.toBe(light);
  expect(container.querySelector("[data-theme=custom]")).toBeTruthy();
});

test("context and hunk controls dispatch their native indices", () => {
  const expand = vi.fn(),
    click = vi.fn();
  const diff = diffFiles({ ...request, context: 0 });
  render(<DiffViewer diff={diff} onExpandContext={expand} onHunkClick={click} />);
  fireEvent.click(screen.getAllByRole("button", { name: "Expand context" })[0]);
  expect(expand).toHaveBeenCalledWith(0, diff);
  fireEvent.click(screen.getByText(/^@@/));
  expect(click).toHaveBeenCalledWith(diff.hunks[0]);
});

test("tree directories collapse independently and controlled checkboxes emit the next state", () => {
  const toggle = vi.fn(),
    select = vi.fn();
  render(
    <FileTree
      files={parsePatch(patch).files}
      viewedPaths={new Set([path])}
      onToggleViewed={toggle}
      onSelectFile={select}
    />,
  );
  fireEvent.click(screen.getByText("lib"));
  expect(screen.queryByText("main.rs")).toBeNull();
  fireEvent.click(screen.getByText("lib"));
  fireEvent.click(screen.getByText("main.rs"));
  expect(select).toHaveBeenCalledWith("lib/nested/main.rs");
  const checkbox = screen.getByLabelText("Viewed " + path) as HTMLInputElement;
  fireEvent.click(checkbox);
  expect(toggle).toHaveBeenCalledWith(path, false);
  expect(checkbox.checked).toBe(true);
});

test("switching files updates header, rows and stats and keeps viewed state", () => {
  render(<MultiFileDiffViewer patch={patch} />);
  expect(screen.getByRole("region", { name: path })).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Viewed " + path));
  fireEvent.click(screen.getByText("main.rs"));
  expect(screen.getByRole("region", { name: "lib/nested/main.rs" })).toBeTruthy();
  expect(screen.getAllByText("+1").length).toBeGreaterThan(1);
  expect(line(1).querySelector("code")?.textContent).toBe("let a = 2;");
  expect((screen.getByLabelText("Viewed " + path) as HTMLInputElement).checked).toBe(true);
});

test("a single-file viewer can select a path from a patch", () => {
  render(<DiffViewer patch={patch} path="lib/nested/main.rs" />);
  expect(line(1).querySelector("code")?.textContent).toBe("let a = 2;");
});

test("external selection changes reset the shift anchor", () => {
  const select = vi.fn();
  const { rerender } = render(
    <DiffViewer {...request} selectedRange={null} onSelectRange={select} />,
  );
  fireEvent.click(line(3));
  rerender(<DiffViewer {...request} selectedRange={range} onSelectRange={select} />);
  fireEvent.click(line(1), { shiftKey: true });
  expect(select).toHaveBeenLastCalledWith({ ...range, startLine: 1 });
});

test("one line is tabbable and arrow keys move across split cells and spacers", () => {
  const { container, rerender } = render(<DiffViewer {...request} viewMode="split" />);
  const stops = () => [...container.querySelectorAll('.bdiff-line[tabindex="0"]')];
  expect(stops()).toEqual([line(1, "old")]);
  fireEvent.keyDown(line(1, "old"), { key: "ArrowRight" });
  expect(document.activeElement).toBe(line(1));
  expect(stops()).toEqual([line(1)]);
  fireEvent.keyDown(line(1), { key: "End" });
  expect(stops()).toEqual([line(3)]);
  fireEvent.click(line(2, "old"));
  expect(stops()).toEqual([line(2, "old")]);
  rerender(<DiffViewer {...request} />);
  expect(stops()).toEqual([line(1)]);
  fireEvent.keyDown(line(1), { key: "ArrowDown" });
  expect(stops()).toEqual([line(2, "old")]);
});

test("replacing content at the same path resets the selection, anchor and draft", () => {
  const onAddNote = vi.fn();
  const onSelectRange = vi.fn();
  const props = { ...request, onAddNote, onSelectRange };
  const { rerender } = render(<DiffViewer {...props} />);
  fireEvent.click(line(2));
  fireEvent.change(screen.getByLabelText("Review note"), {
    target: { value: "draft" },
  });
  rerender(<DiffViewer {...props} options={{ context: 3 }} />);
  expect((screen.getByLabelText("Review note") as HTMLTextAreaElement).value).toBe("draft");
  rerender(<DiffViewer {...props} newText={request.newText.replace("犬", "dog")} />);
  expect(screen.queryByLabelText("Review note")).toBeNull();
  expect(line(2).getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(line(3), { shiftKey: true });
  expect(onSelectRange).toHaveBeenLastCalledWith({
    ...range,
    startLine: 3,
    endLine: 3,
  });
  expect((screen.getByLabelText("Review note") as HTMLTextAreaElement).value).toBe("");
});

test("unrelated annotated rows do not render again on selection", () => {
  const renderAnnotation = vi.fn(() => <span>Annotation</span>);
  render(<DiffViewer {...request} notes={[note]} renderAnnotation={renderAnnotation} />);
  const initial = renderAnnotation.mock.calls.length;
  expect(initial).toBeGreaterThan(0);
  fireEvent.click(line(3));
  expect(renderAnnotation).toHaveBeenCalledTimes(initial);
});

test("vertical split navigation keeps the source side, skips fillers and preserves a single tab stop", () => {
  const { container } = render(
    <DiffViewer
      path={path}
      oldText={"before\nx\ny\nafter\n"}
      newText={"before\nnew\nafter\n"}
      viewMode="split"
      wrapLines
    />,
  );
  const move = (from: HTMLElement, key: string, to: HTMLElement) => {
    fireEvent.keyDown(from, { key });
    expect(document.activeElement).toBe(to);
    expect([...container.querySelectorAll('.bdiff-line[tabindex="0"]')]).toEqual([to]);
  };
  move(line(1, "old"), "ArrowDown", line(2, "old"));
  move(line(2, "old"), "ArrowRight", line(2));
  move(line(2), "ArrowDown", line(3));
  move(line(3), "ArrowUp", line(2));
  move(line(2), "ArrowLeft", line(2, "old"));
  move(line(2, "old"), "ArrowDown", line(3, "old"));
  move(line(3, "old"), "ArrowRight", line(3, "old"));
});

test("file navigation follows visible buttons and preserves full paths on truncated directories", () => {
  const { files } = parsePatch(patch);
  render(<FileTree files={files} />);
  const dir = screen.getByTitle("lib/");
  fireEvent.keyDown(dir, { key: "ArrowDown" });
  expect(document.activeElement).toBe(screen.getByTitle("lib/nested/"));
  fireEvent.click(dir);
  fireEvent.keyDown(dir, { key: "ArrowUp" });
  expect(document.activeElement).toBe(screen.getByTitle(path));
});

test("empty comparisons announce an empty diff", () => {
  const { rerender } = render(
    <DiffViewer path={path} oldText="same" newText="same" viewMode="split" />,
  );
  expect(screen.getByRole("status").textContent).toBe("No text differences");
  rerender(<DiffViewer diff={{ ...diffFiles(request), rows: [], splitRows: [] }} />);
  expect(screen.getByRole("status").textContent).toBe("Empty diff.");
});

test("wrapped split rows paint each line over neutral filler in both palettes", async () => {
  const sheet = document.createElement("style");
  sheet.textContent = await readFile(resolve(import.meta.dirname, "../src/styles.css"), "utf8");
  document.head.append(sheet);
  try {
    const input = { path, oldText: "\t" + "猫".repeat(120), newText: "short" };
    const { rerender } = render(<DiffViewer {...input} wrapLines viewMode="split" tabWidth={3} />);
    for (const theme of ["pierre-dark", "pierre-light"] as const) {
      rerender(<DiffViewer {...input} wrapLines viewMode="split" theme={theme} tabWidth={3} />);
      const cell = line(1).parentElement!;
      const expected = getTheme(theme);
      const color = (rgba: number) => {
        const node = document.createElement("span");
        node.style.backgroundColor = "#" + rgba.toString(16).padStart(8, "0");
        return node.style.backgroundColor;
      };
      expect(getComputedStyle(cell).backgroundColor).toBe(color(expected.fillerBg));
      expect(getComputedStyle(line(1)).backgroundColor).toBe(color(expected.addBg));
      expect(getComputedStyle(line(1, "old")).backgroundColor).toBe(color(expected.delBg));
      const code = line(1, "old").querySelector("code")!;
      expect(code.textContent).toBe(input.oldText);
      expect(getComputedStyle(code).overflowWrap).toBe("anywhere");
      expect(code.style.getPropertyValue("--bdiff-indent")).toBe("3ch");
    }
  } finally {
    sheet.remove();
  }
});

test("wrapped mixed indentation keeps its bytes and uses fixed tab widths across syntax spans", () => {
  const oldText = " \t " + "identifier".repeat(30);
  const { rerender } = render(
    <DiffViewer path={path} oldText={oldText} newText="x" wrapLines tabWidth={4} />,
  );
  const code = line(1, "old").querySelector("code")!;
  expect(code.textContent).toBe(oldText);
  expect(code.style.getPropertyValue("--bdiff-indent")).toBe("6ch");
  const leading = [...code.querySelectorAll<HTMLElement>(".bdiff-indent")];
  expect(leading.map((span) => span.textContent).join("")).toBe(" \t ");
  expect(leading.some((span) => span.style.paddingInlineEnd === "4ch")).toBe(true);
  rerender(<DiffViewer path={path} oldText={oldText} newText="x" tabWidth={4} />);
  expect(code.querySelector(".bdiff-indent")).toBeNull();
  expect(code.textContent).toBe(oldText);
});
