import * as Menu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./RowMenu.module.css";

export interface RowMenuItem {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

interface Props {
  label: string;
  items: RowMenuItem[];
}

/**
 * A "more" button with a menu. A long table has a button on every row, so until it is clicked this is
 * a plain button, and the Radix menu is only mounted for the row that is open.
 */
export function RowMenu({ label, items }: Props) {
  const [open, setOpen] = useState(false);
  const plain = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // When the menu closes, the plain button comes back: put the keyboard focus on it.
  useEffect(() => {
    if (wasOpen.current && !open) plain.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (!open) {
    return (
      <button
        ref={plain}
        type="button"
        className={styles.trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={false}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <MoreHorizontal size={18} />
      </button>
    );
  }

  return (
    <Menu.Root defaultOpen onOpenChange={(next) => !next && setOpen(false)}>
      <Menu.Trigger
        className={styles.trigger}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <MoreHorizontal size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className={styles.content}
          align="end"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item) => (
            <Menu.Item
              key={item.label}
              className={[styles.item, item.destructive ? styles.destructive : ""].join(" ")}
              onSelect={item.onSelect}
            >
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
