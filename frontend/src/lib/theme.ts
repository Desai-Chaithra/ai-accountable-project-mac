import { useCallback, useEffect, useState } from "react";

export const THEME_KEY = "accountable-theme";

export type Theme = "light" | "dark";

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

export function readTheme(): Theme {
  try {
    const stored = globalThis.localStorage?.getItem(THEME_KEY) ?? null;
    return isTheme(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

export function writeTheme(theme: Theme) {
  try {
    globalThis.localStorage?.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked or full; the choice still applies to this page.
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => readTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    writeTheme(next);
    setThemeState(next);
  }, []);

  const toggle = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  return { theme, setTheme, toggle };
}
