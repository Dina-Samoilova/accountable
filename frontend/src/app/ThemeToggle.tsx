import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import {
  THEME_KEY,
  type Theme,
  applyTheme,
  currentTheme,
  readTheme,
  saveTheme,
} from "../lib/theme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next: Theme = theme === "dark" ? "light" : "dark";

  // The storage event only fires in other tabs, which is where the page needs to catch up
  useEffect(() => {
    function followOtherTab(event: StorageEvent) {
      if (event.key !== THEME_KEY && event.key !== null) return;
      const saved = readTheme();
      applyTheme(saved);
      setTheme(saved);
    }
    window.addEventListener("storage", followOtherTab);
    return () => window.removeEventListener("storage", followOtherTab);
  }, []);

  function toggle() {
    applyTheme(next);
    saveTheme(next);
    setTheme(next);
  }

  const Icon = next === "dark" ? Moon : Sun;
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label={`Switch to ${next} mode`}
      onClick={toggle}
    >
      <Icon size={20} aria-hidden />
      <span aria-hidden>{next === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
