import { Plus } from "lucide-react";
import { Button } from "./Button";
import styles from "./EmptyState.module.css";

interface Props {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ text, actionLabel, onAction }: Props) {
  return (
    <div className={styles.empty}>
      <p className="muted">{text}</p>
      {actionLabel && onAction && (
        <Button variant="primary" icon={<Plus size={15} />} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
