import { useState } from "react";
import { toast } from "sonner";
import type { TimelineEntry as Entry, TimelineKind } from "../../api/types";
import { Button } from "../../components/Button";
import { ConfirmDelete } from "../../components/ConfirmDelete";
import { Panel } from "../../components/Panel";
import { ActivityForm } from "./ActivityForm";
import { LogActivityForm } from "./LogActivityForm";
import { useDeleteActivity, useSetDone, useTimeline } from "./api";
import { TimelineEntry } from "./TimelineEntry";
import styles from "./activities.module.css";

interface Props {
  kind: TimelineKind;
  id: number;
  /** Where "Log activity" saves to. Organizations have no form (an activity belongs to a contact or a deal). */
  contactId?: number;
  dealId?: number;
}

export function Timeline({ kind, id, contactId, dealId }: Props) {
  const timeline = useTimeline(kind, id);
  const setDone = useSetDone();
  const remove = useDeleteActivity();
  const [editing, setEditing] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);

  const entries = timeline.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Panel title="Timeline" className={styles.timeline}>
      {(contactId !== undefined || dealId !== undefined) && <LogActivityForm contactId={contactId} dealId={dealId} />}
      {timeline.isPending ? (
        <p className="muted">Loading...</p>
      ) : timeline.isError ? (
        <p role="alert">The timeline did not load.</p>
      ) : entries.length === 0 ? (
        <p className="muted">Nothing here yet.</p>
      ) : (
        <ul className={styles.list} aria-label="Timeline entries">
          {entries.map((entry) => (
            <TimelineEntry
              key={entry.id}
              entry={entry}
              onDone={(e, done) =>
                setDone.mutate({ id: e.id, done }, { onError: (err) => toast.error(err.message) })
              }
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ))}
        </ul>
      )}
      {timeline.hasNextPage && (
        <div className={styles.more}>
          <Button onClick={() => timeline.fetchNextPage()} disabled={timeline.isFetchingNextPage}>
            Load more
          </Button>
        </div>
      )}
      {editing && (
        <ActivityForm
          open
          onOpenChange={(open) => !open && setEditing(null)}
          activity={editing}
        />
      )}
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        kind="activity"
        name="this activity"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("Activity deleted");
              setDeleting(null);
            },
          })
        }
      />
    </Panel>
  );
}
