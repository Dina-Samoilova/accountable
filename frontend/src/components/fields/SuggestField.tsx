import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import { type KeyboardEvent, type Ref, useId, useRef, useState } from "react";
import { Field } from "./Field";
import styles from "./fields.module.css";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: string[];
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/** Free text with suggestions from a list. It shares its look with RecordPicker. */
export function SuggestField({ label, value, onChange, onBlur, options, error, inputRef }: Props) {
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [active, setActive] = useState(-1);

  const query = filtering ? value.trim().toLowerCase() : "";
  const shown = options.filter((o) => o.toLowerCase().includes(query));
  const expanded = open && shown.length > 0;

  function show(typed: boolean) {
    setOpen(true);
    setFiltering(typed);
    setActive(-1);
  }

  function choose(option: string) {
    onChange(option);
    setOpen(false);
  }

  function move(step: number) {
    if (!expanded) return show(false);
    setActive((i) => Math.max(0, Math.min(i + step, shown.length - 1)));
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" && expanded && shown[active]) {
      e.preventDefault();
      choose(shown[active]);
    }
  }

  return (
    <Field label={label} error={error}>
      {({ id, describedBy, invalid }) => (
        <Popover.Root open={expanded} onOpenChange={setOpen}>
          <Popover.Anchor ref={wrap} className={styles.affixWrap}>
            <input
              id={id}
              ref={inputRef}
              role="combobox"
              aria-expanded={expanded}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={expanded && shown[active] ? `${listId}-${active}` : undefined}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              autoComplete="off"
              className={`${styles.control} ${styles.withSuffix}`}
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
                show(true);
              }}
              onClick={() => show(false)}
              onKeyDown={onKeyDown}
              onBlur={() => {
                setOpen(false);
                onBlur?.();
              }}
            />
            <ChevronDown size={16} aria-hidden className={styles.suffix} />
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content
              className={styles.pickerContent}
              align="start"
              sideOffset={4}
              // Focus stays in the text box, which drives the list
              onOpenAutoFocus={(e) => e.preventDefault()}
              onCloseAutoFocus={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onInteractOutside={(e) => {
                if (wrap.current?.contains(e.target as Node)) e.preventDefault();
              }}
            >
              <div id={listId} role="listbox" aria-label={label} className={styles.pickerList}>
                {shown.map((option, i) => (
                  <button
                    key={option}
                    id={`${listId}-${i}`}
                    ref={i === active ? (el) => el?.scrollIntoView({ block: "nearest" }) : null}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={option === value}
                    className={[styles.pickerOption, i === active ? styles.pickerActive : ""].join(
                      " ",
                    )}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(option)}
                  >
                    <span className={styles.pickerLabel}>{option}</span>
                    {option === value && <Check size={14} aria-hidden />}
                  </button>
                ))}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  );
}
