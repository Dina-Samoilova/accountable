import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { OrganizationListItem } from "../../api/types";
import { Button } from "../../components/Button";
import { type Column, DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { money } from "../../lib/format";
import { useSearch } from "../../lib/search";
import { DeleteDialog } from "../DeleteDialog";
import { useDeleteOrganization, useOrganizations } from "./api";
import { OrganizationForm } from "./OrganizationForm";

const searchText = (o: OrganizationListItem) => [o.name, o.industry, o.website];

const columns: Column<OrganizationListItem>[] = [
  {
    id: "name",
    header: "Name",
    width: "2fr",
    value: (o) => o.name,
    cell: (_o, name) => <strong>{name as string}</strong>,
  },
  {
    id: "industry",
    header: "Industry",
    width: "1.2fr",
    value: (o) => o.industry ?? undefined,
    cell: (_o, industry) => (industry as string | undefined) ?? <span className="muted">-</span>,
  },
  {
    id: "website",
    header: "Website",
    width: "1.6fr",
    value: (o) => o.website ?? undefined,
    cell: (_o, website) => (website as string | undefined) ?? <span className="muted">-</span>,
  },
  {
    id: "contact_count",
    header: "Contacts",
    width: "90px",
    align: "right",
    mono: true,
    value: (o) => o.contact_count,
  },
  {
    id: "deal_count",
    header: "Deals",
    width: "90px",
    align: "right",
    mono: true,
    value: (o) => o.deal_count,
  },
  {
    id: "open_pipeline_value",
    header: "Pipeline value",
    width: "140px",
    align: "right",
    mono: true,
    value: (o) => o.open_pipeline_value,
    cell: (_o, value) => money(value as number),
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
        <SearchBox value={query} onChange={setQuery} label="Filter organizations" />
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
          initialSort={{ id: "name", desc: false }}
          menu={(o) => ({
            label: `Actions for ${o.name}`,
            items: [
              { label: "Edit", onSelect: () => setEditing(o) },
              { label: "Delete", onSelect: () => setDeleting(o), destructive: true },
            ],
          })}
          empty={
            data.length === 0 ? (
              <EmptyState
                text="No organizations yet."
                actionLabel="Add organization"
                onAction={() => setAdding(true)}
              />
            ) : undefined
          }
        />
      )}

      {adding && <OrganizationForm open onOpenChange={setAdding} />}
      {editing && (
        <OrganizationForm
          open
          onOpenChange={(o) => !o && setEditing(null)}
          organization={editing}
        />
      )}
      <DeleteDialog
        kind="organization"
        record={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(id) => remove.mutateAsync(id)}
      />
    </>
  );
}
