import type { ReactNode } from "react";
import styles from "./Chip.module.css";

interface Props {
  children: ReactNode;
  /** CSS color for the dot. Without one there's no dot. */
  dot?: string;
  /** CSS background for the chip */
  tint: string;
  /** CSS text color */
  color?: string;
  title?: string;
}

export function Chip({ children, dot, tint, color = "var(--ink)", title }: Props) {
  return (
    <span className={styles.chip} style={{ background: tint, color }} title={title}>
      {dot && <span className={styles.dot} style={{ background: dot }} aria-hidden />}
      {children}
    </span>
  );
}
