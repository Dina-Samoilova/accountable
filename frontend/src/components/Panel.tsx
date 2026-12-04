import type { ReactNode } from "react";
import styles from "./Panel.module.css";

interface Props {
  title?: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}

export function Panel({ title, hint, actions, children, className, flush }: Props) {
  return (
    <section
      className={[styles.panel, flush ? styles.flush : "", className].filter(Boolean).join(" ")}
    >
      {(title || hint || actions) && (
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            {title && <h2>{title}</h2>}
            {hint && <p className={`${styles.hint} muted`}>{hint}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
