import { type TextareaHTMLAttributes, forwardRef } from "react";
import { Field } from "./Field";
import styles from "./fields.module.css";

interface Props extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  fieldClassName?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, Props>(function TextArea(
  { label, error, fieldClassName, className, rows = 3, ...rest },
  ref,
) {
  return (
    <Field label={label} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          ref={ref}
          rows={rows}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={[styles.control, styles.textarea, className].filter(Boolean).join(" ")}
          {...rest}
        />
      )}
    </Field>
  );
});
