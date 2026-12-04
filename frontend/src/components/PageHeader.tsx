import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

interface Props {
  title: string;
  hint?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({ title, hint, children }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <h1>{title}</h1>
        {hint && <p className={`${styles.hint} muted`}>{hint}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}
