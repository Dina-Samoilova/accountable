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
  const cleaned = text.replace(/[%\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isNaN(n) ? null : n;
}

export function PercentField({ label, value, onChange, onBlur, error, fieldClassName, name }: Props) {
  const [text, setText] = useState(value === null || value === undefined ? "" : String(value));
  useEffect(() => {
    if (parse(text) !== value) setText(value === null || value === undefined ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Field label={label} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <div className={styles.affixWrap}>
          <input
            id={id}
            name={name}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={`${styles.control} ${styles.withSuffix} num`}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onChange(parse(e.target.value));
            }}
            onBlur={onBlur}
          />
          <span className={`${styles.suffix} num`} aria-hidden>
            %
          </span>
        </div>
      )}
    </Field>
  );
}
