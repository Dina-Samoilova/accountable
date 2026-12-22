import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { PersonAndDate } from "../../components/PersonName";
import { date, money } from "../../lib/format";
import { Details } from "../Details";
import { DeleteDialog } from "../DeleteDialog";
import styles from "../recordPage.module.css";
import { Timeline } from "../activities/Timeline";
import { ContactForm } from "../contacts/ContactForm";
import { StatusChip } from "../contacts/StatusChip";
import { DealForm } from "../deals/DealForm";
import { LateChip } from "../deals/LateChip";
import { StageChip } from "../deals/StageChip";
import { useDeleteOrganization, useOrganization } from "./api";
import { OrganizationForm } from "./OrganizationForm";

/** Keyed by id, so a half-typed activity or an open form never carries over to another record. */
export function OrganizationPage() {
  const id = Number(useParams().id);
  return <OrganizationRecord key={id} id={id} />;
}

function OrganizationRecord({ id }: { id: number }) {
  const { data: org, isPending, error } = useOrganization(id);
  const remove = useDeleteOrganization();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (isPending) return <p className="muted">Loading...</p>;
  if (error || !org) {
    return (
      <Panel>
        <p>That organization was not found.</p>
        <p style={{ marginTop: 8 }}>
          <Link to="/organizations">Back to organizations</Link>
        </p>
      </Panel>
    );
  }

  return (
    <>
      <Link to="/organizations" className={styles.back}>
        <ArrowLeft size={14} aria-hidden /> Organizations
      </Link>
      <PageHeader title={org.name} hint={org.industry ?? undefined} />
      <div className={styles.layout}>
        <div className={styles.column}>
          <Panel title="Details">
            <Details
              items={[
                {
                  label: "Website",
                  value: org.website ? (
                    <a href={org.website} target="_blank" rel="noreferrer">
                      {org.website}
                    </a>
                  ) : null,
                },
                { label: "Industry", value: org.industry },
                { label: "Notes", value: org.notes },
                {
                  label: "Added by",
                  value: <PersonAndDate person={org.created_by} at={org.created_at} />,
                },
                {
                  label: "Last changed by",
                  value: <PersonAndDate person={org.updated_by} at={org.updated_at} />,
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

          <Panel
            title={`Contacts (${org.contacts.length})`}
            actions={
              <Button
                variant="ghost"
                icon={<Plus size={14} />}
                onClick={() => setAddingContact(true)}
              >
                Add contact
              </Button>
            }
          >
            {org.contacts.length === 0 ? (
              <p className="muted">No contacts yet.</p>
            ) : (
              <ul className={styles.linked}>
                {org.contacts.map((c) => (
                  <li key={c.id} className={styles.linkedRow}>
                    <span className={styles.linkedMain}>
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      <span className="muted">{c.job_title}</span>
                    </span>
                    <StatusChip status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title={`Deals (${org.deals.length})`}
            actions={
              <Button variant="ghost" icon={<Plus size={14} />} onClick={() => setAddingDeal(true)}>
                Add deal
              </Button>
            }
          >
            {org.deals.length === 0 ? (
              <p className="muted">No deals yet.</p>
            ) : (
              <ul className={styles.linked}>
                {org.deals.map((d) => (
                  <li key={d.id} className={styles.linkedRow}>
                    <span className={styles.linkedMain}>
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      <span className="muted num">
                        {money(d.value)} · {date(d.close_date)}
                      </span>
                    </span>
                    <span className={styles.linkedSide}>
                      {d.late && <LateChip />}
                      <StageChip stage={d.stage} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Timeline kind="organizations" id={org.id} />
      </div>

      {editing && <OrganizationForm open onOpenChange={setEditing} organization={org} />}
      {addingContact && (
        <ContactForm open onOpenChange={setAddingContact} initial={{ organization_id: org.id }} />
      )}
      {addingDeal && (
        <DealForm open onOpenChange={setAddingDeal} initial={{ organization_id: org.id }} />
      )}
      <DeleteDialog
        kind="organization"
        record={deleting ? org : null}
        onClose={() => setDeleting(false)}
        onDelete={(i) => remove.mutateAsync(i)}
        thenGoTo="/organizations"
      />
    </>
  );
}
