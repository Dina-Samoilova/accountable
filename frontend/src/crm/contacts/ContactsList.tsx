import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Contact, Status } from "../../api/types";
import { Button } from "../../components/Button";
import { type Column, DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { Tabs } from "../../components/Tabs";
import { useSearch } from "../../lib/search";
import { DeleteDialog } from "../DeleteDialog";
import { useContacts, useDeleteContact } from "./api";
import { ContactForm } from "./ContactForm";
import { STATUS_LABEL, StatusChip } from "./StatusChip";

const searchText = (c: Contact) => [
  c.name,
  c.organization_name,
  c.job_title,
  c.email,
  c.phone,
  STATUS_LABEL[c.status],
];

const dash = <span className="muted">-</span>;

const columns: Column<Contact>[] = [
  {
    id: "name",
    header: "Name",
    width: "1.6fr",
    value: (c) => c.name,
    cell: (_c, name) => <strong>{name as string}</strong>,
  },
  {
    id: "organization_name",
    header: "Organization",
    width: "1.6fr",
    value: (c) => c.organization_name ?? undefined,
    cell: (c, name) =>
      c.organization_id ? (
        <Link to={`/organizations/${c.organization_id}`} onClick={(e) => e.stopPropagation()}>
          {name as string}
        </Link>
      ) : (
        dash
      ),
  },
  {
    id: "job_title",
    header: "Job title",
    width: "1.2fr",
    value: (c) => c.job_title ?? undefined,
    cell: (_c, jobTitle) => (jobTitle as string | undefined) ?? dash,
  },
  {
    id: "email",
    header: "Email",
    width: "1.8fr",
    value: (c) => c.email ?? undefined,
    cell: (_c, email) => (email as string | undefined) ?? dash,
  },
  {
    id: "phone",
    header: "Phone",
    width: "1fr",
    mono: true,
    value: (c) => c.phone ?? undefined,
    cell: (_c, phone) => (phone as string | undefined) ?? dash,
  },
  {
    id: "status",
    header: "Status",
    width: "110px",
    value: (c) => c.status,
    cell: (c) => <StatusChip status={c.status} />,
  },
];

type Filter = "all" | Status;

export function ContactsList() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useContacts();
  const remove = useDeleteContact();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const counts = useMemo(() => {
    const c = { all: 0, lead: 0, qualified: 0, customer: 0 };
    for (const contact of data ?? []) {
      c.all++;
      c[contact.status]++;
    }
    return c;
  }, [data]);

  const byStatus = useMemo(
    () => (filter === "all" ? data : data?.filter((c) => c.status === filter)),
    [data, filter],
  );
  const rows = useSearch(byStatus, searchText, query);

  return (
    <>
      <PageHeader title="Contacts" hint={data ? `${data.length} people` : undefined}>
        <SearchBox value={query} onChange={setQuery} label="Filter contacts" />
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          Add contact
        </Button>
      </PageHeader>
      <div style={{ marginBottom: 12 }}>
        <Tabs<Filter>
          label="Filter by status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "lead", label: "Lead", count: counts.lead },
            { value: "qualified", label: "Qualified", count: counts.qualified },
            { value: "customer", label: "Customer", count: counts.customer },
          ]}
        />
      </div>

      {isPending ? (
        <p className="muted">Loading...</p>
      ) : isError ? (
        <p role="alert">The contacts did not load.</p>
      ) : (
        <DataTable
          label="Contacts"
          data={rows}
          columns={columns}
          getRowId={(c) => String(c.id)}
          onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          initialSort={{ id: "name", desc: false }}
          menu={(c) => ({
            label: `Actions for ${c.name}`,
            items: [
              { label: "Edit", onSelect: () => setEditing(c) },
              { label: "Delete", onSelect: () => setDeleting(c), destructive: true },
            ],
          })}
          empty={
            data.length === 0 ? (
              <EmptyState
                text="No contacts yet."
                actionLabel="Add contact"
                onAction={() => setAdding(true)}
              />
            ) : undefined
          }
        />
      )}

      {adding && <ContactForm open onOpenChange={setAdding} />}
      {editing && (
        <ContactForm open onOpenChange={(o) => !o && setEditing(null)} contact={editing} />
      )}
      <DeleteDialog
        kind="contact"
        record={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(id) => remove.mutateAsync(id)}
      />
    </>
  );
}
