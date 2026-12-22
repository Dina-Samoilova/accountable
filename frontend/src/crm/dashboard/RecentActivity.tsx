import { ArrowRightLeft, Unlink, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import type { TimelineEntry } from "../../api/types";
import { Panel } from "../../components/Panel";
import { PersonName } from "../../components/PersonName";
import { dateShort } from "../../lib/format";
import { KIND_ICON } from "../activities/kinds";
import styles from "./dashboard.module.css";

const AUTO_ICON = {
  stage_change: ArrowRightLeft,
  status_change: UserCheck,
  deleted_link: Unlink,
} as const;

export function RecentActivity({ items }: { items: TimelineEntry[] }) {
  return (
    <Panel title="Recent activity">
      {items.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <ul className={styles.recentList} aria-label="Recent activity">
          {items.map((e) => {
            const Icon = e.is_automatic
              ? AUTO_ICON[e.kind as keyof typeof AUTO_ICON]
              : KIND_ICON[e.kind];
            return (
              <li
                key={e.id}
                className={[styles.recentRow, e.is_automatic ? styles.recentAuto : ""].join(" ")}
                data-testid="recent"
              >
                <Icon size={14} aria-hidden />
                <span className={styles.recentText} title={e.description}>
                  {e.description}
                </span>
                {e.label && e.label_type && (
                  <Link
                    to={`/${e.label_type === "deal" ? "deals" : "contacts"}/${e.label_id}`}
                    className={styles.recentLink}
                  >
                    {e.label}
                  </Link>
                )}
                <span className={styles.recentWho}>
                  <PersonName person={e.created_by} />
                </span>
                <span className={`num ${styles.recentDate}`}>{dateShort(e.date)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
