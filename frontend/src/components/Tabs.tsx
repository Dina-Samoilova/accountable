import styles from "./Tabs.module.css";

export interface TabOption<V extends string> {
  value: V;
  label: string;
  count?: number;
}

interface Props<V extends string> {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: TabOption<V>[];
}

/** A row of filter tabs, each with an optional count. */
export function Tabs<V extends string>({ label, value, onChange, options }: Props<V>) {
  return (
    <div role="tablist" aria-label={label} className={styles.tabs}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === value}
          className={styles.tab}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className={`${styles.count} num`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
