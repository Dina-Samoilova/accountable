import * as Checkbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { TimelineEntry } from "../../api/types";
import { Chip } from "../../components/Chip";
import { Panel } from "../../components/Panel";
import { daysBetween, todayLocal } from "../../lib/dates";
import { followUpLabel } from "../../lib/format";
import { useSetDone } from "../activities/api";
import { LateChip } from "../deals/LateChip";
import styles from "./dashboard.module.css";

const SHOWN = 10;

export function FollowUps({ items }: { items: TimelineEntry[] }) {
  const setDone = useSetDone();
  const [expanded, setExpanded] = useState(false);
  // Ticked rows leave the list at once, before the server answers.
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const today = todayLocal();

  const remaining = items.filter((i) => !ticked.has(i.id));
  const shown = expanded ? remaining : remaining.slice(0, SHOWN);

  function tick(entry: TimelineEntry) {
    setTicked((s) => new Set(s).add(entry.id));
    setDone.mutate(
      { id: entry.id, done: true },
      {
        onError: (err) => {
          setTicked((s) => {
            const next = new Set(s);
            next.delete(entry.id);
            return next;
          });
          toast.error(err.message);
        },
      },
    );
  }

  return (
    <Panel
      title="Follow-ups"
      actions={
        remaining.length > SHOWN ? (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? "Show fewer" : `Show all (${remaining.length})`}
          </button>
        ) : undefined
      }
    >
      {remaining.length === 0 ? (
        <p className="muted">Nothing is due in the next 14 days.</p>
      ) : (
        <ul className={styles.followList} aria-label="Follow-ups">
          {shown.map((f) => {
            const days = daysBetween(today, f.follow_up_date!);
            return (
              <li key={f.id} className={styles.followRow} data-testid="follow-up">
                <Checkbox.Root
                  className={styles.check}
                  checked={false}
                  onCheckedChange={() => tick(f)}
                  aria-label={`Mark done: ${f.description}`}
                >
                  <Checkbox.Indicator>
                    <Check size={13} strokeWidth={3} aria-hidden />
                  </Checkbox.Indicator>
                </Checkbox.Root>
                <div className={styles.followMain}>
                  <p className={styles.followText}>{f.description}</p>
                  {f.label && f.label_type && (
                    <Link
                      to={`/${f.label_type === "deal" ? "deals" : "contacts"}/${f.label_id}`}
                      className={styles.followLink}
                    >
                      {f.label}
                    </Link>
                  )}
                </div>
                {days < 0 ? (
                  <LateChip>{followUpLabel(f.follow_up_date!, today)}</LateChip>
                ) : (
                  <Chip tint="var(--ink-tint)">{followUpLabel(f.follow_up_date!, today)}</Chip>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
