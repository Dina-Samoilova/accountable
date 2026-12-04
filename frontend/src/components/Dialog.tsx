import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import styles from "./Dialog.module.css";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  width?: number;
}

export function Dialog({ open, onOpenChange, title, description, children, width = 520 }: Props) {
  const content = useRef<HTMLDivElement>(null);

  // Open on the first form field. Without a form, Radix focuses the first control as usual.
  function focusFirstField(event: Event) {
    const first = content.current?.querySelector<HTMLElement>("form input, form textarea");
    if (!first) return;
    event.preventDefault();
    first.focus();
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay} />
        <RadixDialog.Content
          ref={content}
          onOpenAutoFocus={focusFirstField}
          className={styles.content}
          style={{ width }}
          aria-describedby={description ? undefined : undefined}
        >
          <div className={styles.head}>
            <RadixDialog.Title className={styles.title}>{title}</RadixDialog.Title>
            <RadixDialog.Close className={styles.close} aria-label="Close">
              <X size={18} />
            </RadixDialog.Close>
          </div>
          {description ? (
            <RadixDialog.Description className={`${styles.description} muted`}>
              {description}
            </RadixDialog.Description>
          ) : (
            <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
