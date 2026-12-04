import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, X } from "lucide-react";
import { type KeyboardEvent, useId, useMemo, useState } from "react";
import { Field } from "./Field";
import styles from "./fields.module.css";

export interface PickerOption {
  id: number;
  label: string;
  detail?: string | null;
  /** Listed first, under `firstLabel` */
  first?: boolean;
}

interface Props {
  label: string;
  value: number | null;
  onChange: (id: number | null) => void;
  options: PickerOption[];
  placeholder?: string;
  firstLabel?: string;
  clearable?: boolean;
  error?: string;
  fieldClassName?: string;
  disabled?: boolean;
}

const MAX_SHOWN = 100;

/** A searchable list. Options marked `first` are listed in their own group at the top. */
export function RecordPicker({
  label,
  value,
  onChange,
  options,
  placeholder = "Pick one",
  firstLabel = "Suggested",
  clearable = false,
  error,
  fieldClassName,
  disabled,
}: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.id === value) ?? null;

  const { shown, firstCount } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = options.filter(
      (o) => !q || `${o.label} ${o.detail ?? ""}`.toLowerCase().includes(q),
    );
    const firsts = matches.filter((o) => o.first);
    const rest = matches.filter((o) => !o.first);
    return { shown: [...firsts, ...rest].slice(0, MAX_SHOWN), firstCount: firsts.length };
  }, [options, query]);

  function choose(id: number | null) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) choose(shown[active].id);
    }
  }

  return (
    <Field label={label} error={error} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <Popover.Root
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (next) setActive(0);
            else setQuery("");
          }}
        >
          <Popover.Trigger asChild>
            <button
              id={id}
              type="button"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-haspopup="listbox"
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              disabled={disabled}
              className={`${styles.control} ${styles.pickerButton}`}
            >
              <span className={selected ? "" : "muted"}>
                {selected ? selected.label : placeholder}
              </span>
              <ChevronDown size={16} aria-hidden />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className={styles.pickerContent}
              align="start"
              sideOffset={4}
              onKeyDown={onKeyDown}
            >
              <input
                className={styles.pickerSearch}
                placeholder="Search"
                aria-label={`Search ${label.toLowerCase()}`}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
              />
              <div id={listId} role="listbox" aria-label={label} className={styles.pickerList}>
                {clearable && value !== null && (
                  <button type="button" className={styles.pickerClear} onClick={() => choose(null)}>
                    <X size={14} aria-hidden /> Clear
                  </button>
                )}
                {shown.length === 0 && (
                  <p className={`${styles.pickerEmpty} muted`}>Nothing matches.</p>
                )}
                {shown.map((o, i) => (
                  <div key={o.id}>
                    {i === 0 && firstCount > 0 && (
                      <p className={styles.pickerGroup}>{firstLabel}</p>
                    )}
                    {i === firstCount && firstCount > 0 && (
                      <p className={styles.pickerGroup}>Everyone else</p>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={o.id === value}
                      className={[
                        styles.pickerOption,
                        i === active ? styles.pickerActive : "",
                      ].join(" ")}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(o.id)}
                    >
                      <span className={styles.pickerLabel}>
                        {o.label}
                        {o.detail && <span className="muted"> {o.detail}</span>}
                      </span>
                      {o.id === value && <Check size={14} aria-hidden />}
                    </button>
                  </div>
                ))}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  );
}
