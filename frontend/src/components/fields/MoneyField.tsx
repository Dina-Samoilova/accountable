import { useEffect, useState } from "react";
import { Field } from "./Field";
import styles from "./fields.module.css";

interface Props {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  onBlur?: () => void;
  error?: string;
  fieldClassName?: string;
  name?: string;
}

function parse(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isNaN(n) ? null : n;
}

/** Whole US dollars. Shows a $ sign and groups digits when it loses focus. */
export function MoneyField({ label, value, onChange, onBlur, error, fieldClassName, name }: Props) {
  const [text, setText] = useState(value === null || value === undefined ? "" : String(value));
  useEffect(() => {
    if (parse(text) !== value) setText(value === null || value === undefined ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Field label={label} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <div className={styles.affixWrap}>
          <span className={`${styles.prefix} num`} aria-hidden>
            $
          </span>
          <input
            id={id}
            name={name}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={`${styles.control} ${styles.withPrefix} num`}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onChange(parse(e.target.value));
            }}
            onBlur={() => {
              const n = parse(text);
              if (n !== null && Number.isInteger(n)) setText(n.toLocaleString("en-US"));
              onBlur?.();
            }}
            onFocus={() => {
              const n = parse(text);
              if (n !== null) setText(String(n));
            }}
          />
        </div>
      )}
    </Field>
  );
}
