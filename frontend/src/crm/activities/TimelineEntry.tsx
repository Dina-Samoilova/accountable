import * as Checkbox from "@radix-ui/react-checkbox";
import { ArrowRightLeft, Check, Unlink, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { TimelineEntry as Entry } from "../../api/types";
import { PersonName } from "../../components/PersonName";
import { RowMenu } from "../../components/RowMenu";
import { todayLocal } from "../../lib/dates";
import { date, followUpLabel } from "../../lib/format";
import { LateChip } from "../deals/LateChip";
import { KIND_ICON } from "./kinds";
import { isOverdue } from "./schema";
import styles from "./activities.module.css";

const AUTO_ICON = {
  stage_change: ArrowRightLeft,
  status_change: UserCheck,
  deleted_link: Unlink,
} as const;

function WhoAndWhen({ entry }: { entry: Entry }) {
  const isChangedBySomeoneElse = entry.updated_by.email !== entry.created_by.email;
  return (
    <div className={styles.who}>
      <p>
        <PersonName person={entry.created_by} /> · <span className="num">{date(entry.date)}</span>
      </p>
      {isChangedBySomeoneElse && (
        <p>
          changed by <PersonName person={entry.updated_by} />
        </p>
      )}
    </div>
  );
}

interface Props {
  entry: Entry;
  onDone: (entry: Entry, done: boolean) => void;
  onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
}

export function TimelineEntry({ entry, onDone, onEdit, onDelete }: Props) {
  const label =
    entry.label && entry.label_type ? (
      <Link to={`/${entry.label_type === "deal" ? "deals" : "contacts"}/${entry.label_id}`}>
        {entry.label}
      </Link>
    ) : null;

  if (entry.is_automatic) {
    const Icon = AUTO_ICON[entry.kind as keyof typeof AUTO_ICON] ?? ArrowRightLeft;
    return (
      <li className={styles.auto} data-kind={entry.kind}>
        <Icon size={13} aria-hidden />
        <span className={styles.autoText}>
          {entry.description}
          {label && <> · {label}</>}
        </span>
        <WhoAndWhen entry={entry} />
      </li>
    );
  }

  const Icon = KIND_ICON[entry.kind] ?? KIND_ICON.note;
  const today = todayLocal();
  const overdue = isOverdue(entry, today);
  return (
    <li className={styles.entry} data-kind={entry.kind}>
      <span className={styles.icon}>
        <Icon size={16} aria-hidden />
      </span>
      <div className={styles.body}>
        <p className={styles.description}>{entry.description}</p>
        <p className={`${styles.meta} muted`}>
          <span className={styles.kindName}>
            {entry.kind === "note" ? "Note" : entry.kind === "call" ? "Call" : "Email"}
          </span>
          {label && <> · {label}</>}
        </p>
        {entry.follow_up_date && (
          <div className={styles.followUp}>
            <Checkbox.Root
              className={styles.checkbox}
              checked={entry.done}
              onCheckedChange={(checked) => onDone(entry, checked === true)}
              aria-label="Done"
            >
              <Checkbox.Indicator>
                <Check size={13} strokeWidth={3} aria-hidden />
              </Checkbox.Indicator>
            </Checkbox.Root>
            <span className={entry.done ? styles.doneText : ""}>
              Follow-up <span className="num">{date(entry.follow_up_date)}</span>
            </span>
            {overdue && <LateChip>{followUpLabel(entry.follow_up_date, today)}</LateChip>}
          </div>
        )}
      </div>
      <WhoAndWhen entry={entry} />
      <RowMenu
        label={`Actions for ${entry.kind} on ${date(entry.date)}`}
        items={[
          { label: "Edit", onSelect: () => onEdit(entry) },
          { label: "Delete", onSelect: () => onDelete(entry), destructive: true },
        ]}
      />
    </li>
  );
}
