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
import { DealForm } from "../deals/DealForm";
import { LateChip } from "../deals/LateChip";
import { StageChip } from "../deals/StageChip";
import { useContact, useDeleteContact } from "./api";
import { ContactForm } from "./ContactForm";
import { StatusChip } from "./StatusChip";

/** Keyed by id, so a half-typed activity or an open form never carries over to another record. */
export function ContactPage() {
  const id = Number(useParams().id);
  return <ContactRecord key={id} id={id} />;
}

function ContactRecord({ id }: { id: number }) {
  const { data: contact, isPending, error } = useContact(id);
  const remove = useDeleteContact();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);

  if (isPending) return <p className="muted">Loading...</p>;
  if (error || !contact) {
    return (
      <Panel>
        <p>That contact was not found.</p>
        <p style={{ marginTop: 8 }}>
          <Link to="/contacts">Back to contacts</Link>
        </p>
      </Panel>
    );
  }

  return (
    <>
      <Link to="/contacts" className={styles.back}>
        <ArrowLeft size={14} aria-hidden /> Contacts
      </Link>
      <PageHeader title={contact.name} hint={contact.job_title ?? undefined} />
      <div className={styles.layout}>
        <div className={styles.column}>
          <Panel title="Details">
            <Details
              items={[
                { label: "Status", value: <StatusChip status={contact.status} /> },
                {
                  label: "Organization",
                  value: contact.organization_id ? (
                    <Link to={`/organizations/${contact.organization_id}`}>
                      {contact.organization_name}
                    </Link>
                  ) : null,
                },
                { label: "Job title", value: contact.job_title },
                {
                  label: "Email",
                  value: contact.email ? (
                    <a href={`mailto:${contact.email}`}>{contact.email}</a>
                  ) : null,
                },
                {
                  label: "Phone",
                  value: contact.phone ? <span className="num">{contact.phone}</span> : null,
                },
                {
                  label: "Added by",
                  value: <PersonAndDate person={contact.created_by} at={contact.created_at} />,
                },
                {
                  label: "Last changed by",
                  value: <PersonAndDate person={contact.updated_by} at={contact.updated_at} />,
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
            title={`Deals (${contact.deals.length})`}
            actions={
              <Button variant="ghost" icon={<Plus size={14} />} onClick={() => setAddingDeal(true)}>
                Add deal
              </Button>
            }
          >
            {contact.deals.length === 0 ? (
              <p className="muted">No deals with this contact as main contact.</p>
            ) : (
              <ul className={styles.linked}>
                {contact.deals.map((d) => (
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

        <Timeline kind="contacts" id={contact.id} contactId={contact.id} />
      </div>

      {editing && <ContactForm open onOpenChange={setEditing} contact={contact} />}
      {addingDeal && (
        <DealForm
          open
          onOpenChange={setAddingDeal}
          initial={{ contact_id: contact.id, organization_id: contact.organization_id }}
        />
      )}
      <DeleteDialog
        kind="contact"
        record={deleting ? contact : null}
        onClose={() => setDeleting(false)}
        onDelete={(i) => remove.mutateAsync(i)}
        thenGoTo="/contacts"
      />
    </>
  );
}
