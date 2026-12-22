import * as Popover from "@radix-ui/react-popover";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { type InputHTMLAttributes, forwardRef, useImperativeHandle, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { toDate, toIso, todayLocal } from "../../lib/dates";
import { Button } from "../Button";
import calendarStyles from "./calendar.module.css";
import { Field } from "./Field";
import styles from "./fields.module.css";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
  hint?: string;
  fieldClassName?: string;
}

/** Writes to the input the way typing does, so onChange and react-hook-form both hear it. */
function typeInto(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setValue.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Opens on the chosen day, or today, so the arrow keys work straight away. */
function focusDay(event: Event) {
  event.preventDefault();
  const calendar = event.currentTarget as HTMLElement;
  calendar.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]')?.focus();
}

/** A date box you can type in, with the app's own calendar in place of the browser's. */
export const DateField = forwardRef<HTMLInputElement, Props>(function DateField(
  { label, error, hint, fieldClassName, className, ...rest },
  ref,
) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current!);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  function onOpenChange(next: boolean) {
    if (next) setValue(input.current!.value);
    setOpen(next);
  }

  function choose(iso: string) {
    typeInto(input.current!, iso);
    setOpen(false);
  }

  return (
    <Field label={label} error={error} hint={hint} className={fieldClassName}>
      {({ id, describedBy, invalid }) => (
        <Popover.Root open={open} onOpenChange={onOpenChange}>
          <Popover.Anchor className={styles.affixWrap}>
            <input
              id={id}
              ref={input}
              type="date"
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={[styles.control, styles.dateInput, className].filter(Boolean).join(" ")}
              {...rest}
            />
            <Popover.Trigger
              type="button"
              className={styles.dateButton}
              aria-label="Open calendar"
              aria-describedby={id}
              disabled={rest.disabled}
            >
              <Calendar size={16} aria-hidden />
            </Popover.Trigger>
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content
              className={calendarStyles.content}
              align="start"
              sideOffset={4}
              aria-label="Calendar"
              onOpenAutoFocus={focusDay}
            >
              <Month value={value} min={rest.min?.toString()} onChoose={choose} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  );
});

function Month({
  value,
  min,
  onChoose,
}: {
  value: string;
  min?: string;
  onChoose: (iso: string) => void;
}) {
  const selected = value ? toDate(value) : undefined;
  return (
    <>
      <DayPicker
        mode="single"
        showOutsideDays
        fixedWeeks
        selected={selected}
        defaultMonth={selected}
        disabled={min ? { before: toDate(min) } : undefined}
        onDayClick={(day, { disabled }) => !disabled && onChoose(toIso(day))}
        classNames={calendarStyles}
        components={{
          Chevron: ({ orientation }) =>
            orientation === "left" ? (
              <ChevronLeft size={16} aria-hidden />
            ) : (
              <ChevronRight size={16} aria-hidden />
            ),
        }}
      />
      <div className={calendarStyles.footer}>
        <Button variant="ghost" onClick={() => onChoose("")}>
          Clear
        </Button>
        <Button variant="ghost" onClick={() => onChoose(todayLocal())}>
          Today
        </Button>
      </div>
    </>
  );
}
