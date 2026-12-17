import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { type Theme, applyTheme, currentTheme, saveTheme } from "../lib/theme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next: Theme = theme === "dark" ? "light" : "dark";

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
