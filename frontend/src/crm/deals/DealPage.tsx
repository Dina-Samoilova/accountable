import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { PersonAndDate } from "../../components/PersonName";
import { date, money, percent } from "../../lib/format";
import { Details } from "../Details";
import { DeleteDialog } from "../DeleteDialog";
import styles from "../recordPage.module.css";
import { Timeline } from "../activities/Timeline";
import { useDeal, useDeleteDeal } from "./api";
import { DealForm } from "./DealForm";
import { LateChip } from "./LateChip";
import { StageChip } from "./StageChip";

/** Keyed by id, so a half-typed activity or an open form never carries over to another record. */
export function DealPage() {
  const id = Number(useParams().id);
  return <DealRecord key={id} id={id} />;
}

function DealRecord({ id }: { id: number }) {
  const { data: deal, isPending, error } = useDeal(id);
  const remove = useDeleteDeal();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isPending) return <p className="muted">Loading...</p>;
  if (error || !deal) {
    return (
      <Panel>
        <p>That deal was not found.</p>
        <p style={{ marginTop: 8 }}>
          <Link to="/deals">Back to deals</Link>
        </p>
      </Panel>
    );
  }

  return (
    <>
      <Link to="/deals" className={styles.back}>
        <ArrowLeft size={14} aria-hidden /> Deals
      </Link>
      <PageHeader title={deal.name} hint={<StageChip stage={deal.stage} />} />
      <div className={styles.layout}>
        <div className={styles.column}>
          <Panel title="Details">
            <Details
              items={[
                { label: "Value", value: <span className="num">{money(deal.value)}</span> },
                {
                  label: "Probability",
                  value: <span className="num">{percent(deal.probability)}</span>,
                },
                {
                  label:
                    deal.stage === "won" || deal.stage === "lost" ? "Closed" : "Expected close",
                  value: (
                    <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                      <span className="num">{date(deal.close_date)}</span>
                      {deal.late && <LateChip />}
                    </span>
                  ),
                },
                {
                  label: "Organization",
                  value: deal.organization_id ? (
                    <Link to={`/organizations/${deal.organization_id}`}>
                      {deal.organization_name}
                    </Link>
                  ) : (
                    <span className="muted">No organization</span>
                  ),
                },
                {
                  label: "Main contact",
                  value: deal.contact_id ? (
                    <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
                  ) : null,
                },
                {
                  label: "Added by",
                  value: <PersonAndDate person={deal.created_by} at={deal.created_at} />,
                },
                {
                  label: "Last changed by",
                  value: <PersonAndDate person={deal.updated_by} at={deal.updated_at} />,
                },
              ]}
            />
            <div className={styles.buttons}>
              <Button icon={<Pencil size={14} />} onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button
                variant="destructive"
                icon={<Trash2 size={14} />}
                onClick={() => setDeleting(true)}
              >
                Delete
              </Button>
            </div>
          </Panel>
        </div>

        <Timeline kind="deals" id={deal.id} dealId={deal.id} />
      </div>

      {editing && <DealForm open onOpenChange={setEditing} deal={deal} />}
      <DeleteDialog
        kind="deal"
        record={deleting ? deal : null}
        onClose={() => setDeleting(false)}
        onDelete={(i) => remove.mutateAsync(i)}
        thenGoTo="/deals"
      />
    </>
  );
}
