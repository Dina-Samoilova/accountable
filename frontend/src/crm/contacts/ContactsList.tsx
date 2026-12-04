import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Contact, Status } from "../../api/types";
import { Button } from "../../components/Button";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { Tabs } from "../../components/Tabs";
import { useSearch } from "../../lib/search";
import { DeleteDialog } from "../DeleteDialog";
import { useContacts, useDeleteContact } from "./api";
import { ContactForm } from "./ContactForm";
import { STATUS_LABEL, StatusChip } from "./StatusChip";

const searchText = (c: Contact) => [c.name, c.organization_name, c.job_title, c.email, c.phone, STATUS_LABEL[c.status]];

const dash = <span className="muted">-</span>;

const columns: ColumnDef<Contact, any>[] = [
  { accessorKey: "name", header: "Name", meta: { width: "1.6fr" }, cell: (c) => <strong>{c.getValue()}</strong> },
  {
    id: "organization_name", accessorFn: (r) => r.organization_name ?? undefined,
    header: "Organization",
    meta: { width: "1.6fr" },
    sortUndefined: "last",
    cell: (c) =>
      c.row.original.organization_id ? (
        <Link to={`/organizations/${c.row.original.organization_id}`} onClick={(e) => e.stopPropagation()}>
          {c.getValue()}
        </Link>
      ) : (
        dash
      ),
  },
  { id: "job_title", accessorFn: (r) => r.job_title ?? undefined, header: "Job title", meta: { width: "1.2fr" }, sortUndefined: "last", cell: (c) => c.getValue() ?? dash },
  { id: "email", accessorFn: (r) => r.email ?? undefined, header: "Email", meta: { width: "1.8fr" }, sortUndefined: "last", cell: (c) => c.getValue() ?? dash },
  { id: "phone", accessorFn: (r) => r.phone ?? undefined, header: "Phone", meta: { width: "1fr", mono: true }, sortUndefined: "last", cell: (c) => c.getValue() ?? dash },
  {
    accessorKey: "status",
    header: "Status",
    meta: { width: "110px" },
    cell: (c) => <StatusChip status={c.getValue()} />,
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

  const byStatus = useMemo(() => (filter === "all" ? data : data?.filter((c) => c.status === filter)), [data, filter]);
  const rows = useSearch(byStatus, searchText, query);

  return (
    <>
      <PageHeader title="Contacts" hint={data ? `${data.length} people` : undefined}>
        <SearchBox value={query} onChange={setQuery} />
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
          initialSort={[{ id: "name", desc: false }]}
          menu={(c) => ({
            label: `Actions for ${c.name}`,
            items: [
              { label: "Edit", onSelect: () => setEditing(c) },
              { label: "Delete", onSelect: () => setDeleting(c), destructive: true },
            ],
          })}
          empty={
            data.length === 0 ? (
              <EmptyState text="No contacts yet." actionLabel="Add contact" onAction={() => setAdding(true)} />
            ) : undefined
          }
        />
      )}

      {adding && <ContactForm open onOpenChange={setAdding} />}
      {editing && <ContactForm open onOpenChange={(o) => !o && setEditing(null)} contact={editing} />}
      <DeleteDialog
        kind="contact"
        record={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(id) => remove.mutateAsync(id)}
      />
    </>
  );
}
