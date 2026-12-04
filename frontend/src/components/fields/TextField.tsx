import { type InputHTMLAttributes, forwardRef } from "react";
import { Field } from "./Field";
import styles from "./fields.module.css";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  fieldClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, error, hint, fieldClassName, className, ...rest },
  ref,
) {
  return (
    <Field label={label} error={error} hint={hint} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          ref={ref}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={[styles.control, className].filter(Boolean).join(" ")}
          {...rest}
        />
      )}
    </Field>
  );
});
