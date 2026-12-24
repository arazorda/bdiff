import { getTheme, rgbaToCss, type BdiffTheme, type ThemeName } from "@bdiff/core";
import type { CSSProperties } from "react";

export type ViewerTheme = ThemeName | BdiffTheme;

export function resolveTheme(theme?: ViewerTheme) {
  return typeof theme === "object" ? theme : getTheme(theme);
}

export function themeStyle(theme: BdiffTheme): CSSProperties {
  const style: Record<string, string> = { colorScheme: theme.isLight ? "light" : "dark" };
  for (const [key, value] of Object.entries(theme)) {
    if (typeof value === "number") {
      const name = key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());
      style["--bdiff-" + name] = rgbaToCss(value);
    }
  }
  return style;
}
