import { useSyncExternalStore } from "react";

/** What the person picked. System uses the device's own setting. */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "accountable-theme";

const DEVICE_IS_DARK = "(prefers-color-scheme: dark)";

/** The saved choice. Missing, unreadable or unknown values mean light. */
export function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

// Kept here as well as in storage, because storage can be blocked (private windows, policies).
// The choice then lasts until a reload.
let choice: ThemeChoice = "light";
const listeners = new Set<() => void>();

function apply(next: ThemeChoice) {
  choice = next;
  const isDark = next === "dark" || (next === "system" && matchMedia(DEVICE_IS_DARK).matches);
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  listeners.forEach((listener) => listener());
}

export function chooseTheme(next: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Nothing to do: the choice is still applied to the page
  }
  apply(next);
}

/**
 * Follows the device and other tabs for as long as the app is open, the sign-in screen included.
 * The script in index.html has already set the mode by now, before the first paint.
 */
export function startTheme(): () => void {
  const device = matchMedia(DEVICE_IS_DARK);
  const followDevice = () => apply(choice);
  // This event only fires in the tabs that didn't make the change
  const followOtherTab = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) apply(readChoice());
  };
  apply(readChoice());
  device.addEventListener("change", followDevice);
  window.addEventListener("storage", followOtherTab);
  return () => {
    device.removeEventListener("change", followDevice);
    window.removeEventListener("storage", followOtherTab);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, () => choice);
