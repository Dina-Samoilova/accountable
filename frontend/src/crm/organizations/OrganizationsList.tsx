import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { OrganizationListItem } from "../../api/types";
import { Button } from "../../components/Button";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { money } from "../../lib/format";
import { useSearch } from "../../lib/search";
import { DeleteDialog } from "../DeleteDialog";
import { useDeleteOrganization, useOrganizations } from "./api";
import { OrganizationForm } from "./OrganizationForm";

const searchText = (o: OrganizationListItem) => [o.name, o.industry, o.website];

const columns: ColumnDef<OrganizationListItem, any>[] = [
  { accessorKey: "name", header: "Name", meta: { width: "2fr" }, cell: (c) => <strong>{c.getValue()}</strong> },
  {
    id: "industry", accessorFn: (r) => r.industry ?? undefined,
    header: "Industry",
    meta: { width: "1.2fr" },
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? <span className="muted">-</span>,
  },
  {
    id: "website", accessorFn: (r) => r.website ?? undefined,
    header: "Website",
    meta: { width: "1.6fr" },
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? <span className="muted">-</span>,
  },
  { accessorKey: "contact_count", header: "Contacts", meta: { width: "90px", align: "right", mono: true } },
  { accessorKey: "deal_count", header: "Deals", meta: { width: "90px", align: "right", mono: true } },
  {
    accessorKey: "open_pipeline_value",
    header: "Pipeline value",
    meta: { width: "140px", align: "right", mono: true },
    cell: (c) => money(c.getValue()),
  },
];

export function OrganizationsList() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useOrganizations();
  const remove = useDeleteOrganization();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<OrganizationListItem | null>(null);
  const [deleting, setDeleting] = useState<OrganizationListItem | null>(null);
  const rows = useSearch(data, searchText, query);

  return (
    <>
      <PageHeader title="Organizations" hint={data ? `${data.length} companies` : undefined}>
        <SearchBox value={query} onChange={setQuery} />
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          Add organization
        </Button>
      </PageHeader>

      {isPending ? (
        <p className="muted">Loading...</p>
      ) : isError ? (
        <p role="alert">The organizations did not load.</p>
      ) : (
        <DataTable
          label="Organizations"
          data={rows}
          columns={columns}
          getRowId={(o) => String(o.id)}
          onRowClick={(o) => navigate(`/organizations/${o.id}`)}
          initialSort={[{ id: "name", desc: false }]}
          menu={(o) => ({
            label: `Actions for ${o.name}`,
            items: [
              { label: "Edit", onSelect: () => setEditing(o) },
              { label: "Delete", onSelect: () => setDeleting(o), destructive: true },
            ],
          })}
          empty={
            data.length === 0 ? (
              <EmptyState text="No organizations yet." actionLabel="Add organization" onAction={() => setAdding(true)} />
            ) : undefined
          }
        />
      )}

      {adding && <OrganizationForm open onOpenChange={setAdding} />}
      {editing && <OrganizationForm open onOpenChange={(o) => !o && setEditing(null)} organization={editing} />}
      <DeleteDialog
        kind="organization"
        record={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(id) => remove.mutateAsync(id)}
      />
    </>
  );
}
