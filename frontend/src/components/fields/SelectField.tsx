import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { Field } from "./Field";
import styles from "./fields.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  error?: string;
}

/** A short list with no search box. It shares its look with RecordPicker. */
export function SelectField({ label, value, onChange, options, error }: Props) {
  return (
    <Field label={label} error={error}>
      {({ id, describedBy, invalid }) => (
        <Select.Root value={value} onValueChange={onChange}>
          <Select.Trigger
            id={id}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={`${styles.control} ${styles.pickerButton}`}
          >
            <Select.Value />
            <ChevronDown size={16} aria-hidden />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              className={styles.pickerContent}
              position="popper"
              sideOffset={4}
              aria-label={label}
            >
              <Select.Viewport>
                {options.map((o) => (
                  <Select.Item key={o.value} value={o.value} className={styles.pickerOption}>
                    <Select.ItemText>{o.label}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={14} aria-hidden />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      )}
    </Field>
  );
}
