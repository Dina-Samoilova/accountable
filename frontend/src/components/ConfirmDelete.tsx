import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./ConfirmDelete.module.css";

export type DeleteKind = "organization" | "contact" | "deal" | "activity";

export interface DeleteCounts {
  contacts?: number;
  deals?: number;
  activities?: number;
}

function count(n: number, word: string, plural = `${word}s`): string {
  return `${n} ${n === 1 ? word : plural}`;
}

/** What will happen to linked records, in the spec's wording. */
export function deleteMessage(kind: DeleteKind, name: string, counts: DeleteCounts = {}): string {
  switch (kind) {
    case "organization":
      return organizationMessage(counts.contacts ?? 0, counts.deals ?? 0);
    case "contact":
      return contactMessage(name, counts.deals ?? 0, counts.activities ?? 0);
    case "deal":
      return dealMessage(counts.activities ?? 0);
    case "activity":
      return "It will be removed from the timeline.";
  }
}

function organizationMessage(contacts: number, deals: number): string {
  const parts = [
    contacts > 0 && count(contacts, "contact"),
    deals > 0 && count(deals, "deal"),
  ].filter(Boolean);
  if (parts.length === 0) return "It has no contacts or deals.";
  return `Its ${parts.join(" and ")} will be kept with no organization.`;
}

function contactMessage(name: string, deals: number, activities: number): string {
  const parts: string[] = [];
  if (deals > 0) {
    parts.push(
      `The ${count(deals, "deal")} where ${name} is main contact will be kept with no main contact.`,
    );
  }
  if (activities > 0) {
    parts.push(`${name}'s ${count(activities, "activity", "activities")} will be deleted.`);
  }
  return parts.length ? parts.join(" ") : "Nothing else is linked to this contact.";
}

function dealMessage(activities: number): string {
  return activities > 0
    ? `Its ${count(activities, "activity", "activities")} will be deleted.`
    : "It has no activities.";
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: DeleteKind;
  name: string;
  counts?: DeleteCounts;
  loading?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
}

export function ConfirmDelete({
  open,
  onOpenChange,
  kind,
  name,
  counts,
  loading,
  busy,
  error,
  onConfirm,
}: Props) {
  const title = kind === "activity" ? "Delete this activity?" : `Delete ${name}?`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} width={460}>
      <p className={styles.message}>
        {loading ? "Checking what is linked..." : deleteMessage(kind, name, counts)}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.buttons}>
        <Button onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant="destructive" onClick={onConfirm} disabled={loading || busy}>
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
