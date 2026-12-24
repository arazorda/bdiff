"use client";

import { useMemo, useState } from "react";
import { parsePatch, type FileDiff } from "@bdiff/core";
import { DiffViewer, type ViewerOptions } from "./DiffViewer.js";
import { resolveTheme, themeStyle, type ViewerTheme } from "./theme.js";

interface NavigationProps {
  activePath?: string;
  onSelectFile?: (path: string) => void;
  viewedPaths?: ReadonlySet<string> | readonly string[];
  onToggleViewed?: (path: string, viewed: boolean) => void;
}
export interface FileTreeProps extends NavigationProps {
  files: readonly FileDiff[];
  theme?: ViewerTheme;
  className?: string;
}

interface Directory {
  children: Map<string, Directory>;
  files: FileDiff[];
  added: number;
  deleted: number;
}

function directory(): Directory {
  return { children: new Map(), files: [], added: 0, deleted: 0 };
}

function buildTree(files: readonly FileDiff[]) {
  const root = directory();
  for (const file of files) {
    let dir = root;
    for (const name of file.path.split("/").slice(0, -1)) {
      if (!dir.children.has(name)) dir.children.set(name, directory());
      dir = dir.children.get(name)!;
      dir.added += file.added;
      dir.deleted += file.deleted;
    }
    dir.files.push(file);
  }
  return root;
}

function Stats({ added, deleted }: Pick<FileDiff, "added" | "deleted">) {
  return (
    <span className="bdiff-stats">
      <span>+{added}</span> <span>−{deleted}</span>
    </span>
  );
}

export function FileTree({
  files,
  theme,
  className = "",
  activePath,
  onSelectFile,
  viewedPaths,
  onToggleViewed,
}: FileTreeProps) {
  const root = useMemo(() => buildTree(files), [files]);
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const [internal, setInternal] = useState(new Set<string>());
  const [selected, setSelected] = useState<string>();
  const active = activePath ?? selected;
  const viewed = new Set(viewedPaths ?? internal);
  function toggle(path: string, checked: boolean) {
    if (!viewedPaths) {
      if (checked) viewed.add(path);
      else viewed.delete(path);
      setInternal(viewed);
    }
    onToggleViewed?.(path, checked);
  }
  function list(dir: Directory, prefix: string) {
    return (
      <ul>
        {Array.from(dir.children, ([name, child]) => {
          const path = prefix + name + "/";
          const open = !collapsed.has(path);
          return (
            <li key={path}>
              <button
                type="button"
                className="bdiff-dir"
                title={path}
                aria-expanded={open}
                onClick={() => {
                  setCollapsed((previous) => {
                    const next = new Set(previous);
                    if (next.has(path)) next.delete(path);
                    else next.add(path);
                    return next;
                  });
                }}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="m6 4 4 4-4 4" />
                </svg>
                <span className="bdiff-filename">{name}</span>
                <Stats {...child} />
              </button>
              {open && list(child, path)}
            </li>
          );
        })}
        {dir.files.map((file) => (
          <li key={file.path} className="bdiff-file" data-active={file.path === active}>
            <input
              type="checkbox"
              aria-label={`Viewed ${file.path}`}
              checked={viewed.has(file.path)}
              onChange={(e) => toggle(file.path, e.target.checked)}
            />
            <button
              type="button"
              title={file.path}
              aria-current={file.path === active ? "true" : undefined}
              onClick={() => {
                if (activePath === undefined) setSelected(file.path);
                onSelectFile?.(file.path);
              }}
            >
              <span className="bdiff-filename">{file.path.split("/").pop()}</span>
              <Stats {...file} />
            </button>
          </li>
        ))}
      </ul>
    );
  }
  const palette = resolveTheme(theme ?? files[0]?.theme);
  return (
    <nav
      aria-label="Changed files"
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return;
        const { key } = event;
        if (key !== "ArrowDown" && key !== "ArrowUp") return;
        const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
        const next = buttons.indexOf(event.target) + (key === "ArrowDown" ? 1 : -1);
        event.preventDefault();
        buttons[next]?.focus();
      }}
      className={`bdiff bdiff-tree ${className}`}
      data-theme={palette.name}
      style={themeStyle(palette)}
    >
      <div className="bdiff-tree-title">
        Changed files <span>{files.length}</span>
      </div>
      {list(root, "")}
    </nav>
  );
}

export type MultiFileDiffViewerProps = ViewerOptions &
  NavigationProps &
  ({ files: readonly FileDiff[] } | { patch: string });

export function MultiFileDiffViewer(props: MultiFileDiffViewerProps) {
  const {
    activePath,
    onSelectFile,
    viewedPaths,
    onToggleViewed,
    theme,
    className = "",
    style,
    ...options
  } = props;
  const source = "files" in props ? props.files : props.patch;
  const files = useMemo(
    () => (typeof source === "string" ? parsePatch(source).files : source),
    [source],
  );
  const [current, setCurrent] = useState<string>();
  const file = files.find((f) => f.path === (activePath ?? current)) ?? files[0];
  const palette = useMemo(() => resolveTheme(theme ?? file?.theme), [theme, file?.theme]);
  return (
    <div className={`bdiff bdiff-multi ${className}`} style={{ ...themeStyle(palette), ...style }}>
      <FileTree
        files={files}
        theme={palette}
        activePath={file?.path}
        viewedPaths={viewedPaths}
        onToggleViewed={onToggleViewed}
        onSelectFile={(path) => {
          setCurrent(path);
          onSelectFile?.(path);
        }}
      />
      {file ? (
        <div className="bdiff-content">
          <header>
            <strong>{file.path}</strong>
            <Stats {...file} />
          </header>
          <DiffViewer {...options} diff={file} theme={palette} />
        </div>
      ) : (
        <p role="status">No changed files</p>
      )}
    </div>
  );
}
