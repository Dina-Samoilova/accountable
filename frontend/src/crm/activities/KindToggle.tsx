import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { KINDS } from "./kinds";
import styles from "./activities.module.css";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function KindToggle({ value, onChange }: Props) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label="Type"
      className={styles.toggle}
    >
      {KINDS.map(({ value: v, label, icon: Icon }) => (
        <ToggleGroup.Item key={v} value={v} className={styles.toggleItem}>
          <Icon size={14} aria-hidden />
          {label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
