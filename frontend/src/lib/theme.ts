export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** The saved choice. Missing, unreadable or unknown values mean light. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Storage can be blocked (private windows, policies). The choice then lasts until reload. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Nothing to do: the mode is still applied to the page
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** The mode on the page right now, which the script in index.html set before the first paint. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
