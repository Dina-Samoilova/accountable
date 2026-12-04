import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Deal } from "../../api/types";
import { Button } from "../../components/Button";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { Tabs } from "../../components/Tabs";
import { date, money, percent } from "../../lib/format";
import { useSearch } from "../../lib/search";
import { DeleteDialog } from "../DeleteDialog";
import { useDeals, useDeleteDeal } from "./api";
import { DealForm } from "./DealForm";
import { LateChip } from "./LateChip";
import { StageChip } from "./StageChip";
import { STAGES, STAGE_LABEL, isOpen } from "./stages";

const searchText = (d: Deal) => [d.name, d.organization_name, d.contact_name, STAGE_LABEL[d.stage]];

const dash = <span className="muted">-</span>;

const columns: ColumnDef<Deal, any>[] = [
  { accessorKey: "name", header: "Name", meta: { width: "2fr" }, cell: (c) => <strong>{c.getValue()}</strong> },
  {
    id: "organization_name", accessorFn: (r) => r.organization_name ?? undefined,
    header: "Organization",
    meta: { width: "1.5fr" },
    sortUndefined: "last",
    cell: (c) =>
      c.row.original.organization_id ? (
        <Link to={`/organizations/${c.row.original.organization_id}`} onClick={(e) => e.stopPropagation()}>
          {c.getValue()}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
  },
  {
    id: "contact_name", accessorFn: (r) => r.contact_name ?? undefined,
    header: "Main contact",
    meta: { width: "1.3fr" },
    sortUndefined: "last",
    cell: (c) =>
      c.row.original.contact_id ? (
        <Link to={`/contacts/${c.row.original.contact_id}`} onClick={(e) => e.stopPropagation()}>
          {c.getValue()}
        </Link>
      ) : (
        dash
      ),
  },
  {
    id: "stage",
    header: "Stage",
    meta: { width: "130px" },
    accessorFn: (d) => STAGES.indexOf(d.stage),
    cell: (c) => <StageChip stage={c.row.original.stage} />,
  },
  { accessorKey: "value", header: "Value", meta: { width: "110px", align: "right", mono: true }, cell: (c) => money(c.getValue()) },
  {
    accessorKey: "probability",
    header: "Probability",
    meta: { width: "100px", align: "right", mono: true },
    cell: (c) => percent(c.getValue()),
  },
  {
    id: "close_date", accessorFn: (r) => r.close_date ?? undefined,
    header: "Close date",
    meta: { width: "170px" },
    sortUndefined: "last",
    cell: (c) => (
      <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
        <span className="num">{date(c.getValue())}</span>
        {c.row.original.late && <LateChip />}
      </span>
    ),
  },
];

type Filter = "open" | "won" | "lost" | "all";

export function DealsList() {
  const navigate = useNavigate();
  const { data, isPending, isError } = useDeals();
  const remove = useDeleteDeal();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("open");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const counts = useMemo(() => {
    const c = { open: 0, won: 0, lost: 0, all: 0 };
    for (const d of data ?? []) {
      c.all++;
      if (isOpen(d.stage)) c.open++;
      else c[d.stage as "won" | "lost"]++;
    }
    return c;
  }, [data]);

  const filtered = useMemo(
    () =>
      data?.filter((d) => (filter === "all" ? true : filter === "open" ? isOpen(d.stage) : d.stage === filter)),
    [data, filter],
  );
  const rows = useSearch(filtered, searchText, query);

  return (
    <>
      <PageHeader title="Deals" hint={data ? `${counts.open} open` : undefined}>
        <SearchBox value={query} onChange={setQuery} />
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          Add deal
        </Button>
      </PageHeader>
      <div style={{ marginBottom: 12 }}>
        <Tabs<Filter>
          label="Filter by stage"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "open", label: "Open", count: counts.open },
            { value: "won", label: "Won", count: counts.won },
            { value: "lost", label: "Lost", count: counts.lost },
            { value: "all", label: "All", count: counts.all },
          ]}
        />
      </div>

      {isPending ? (
        <p className="muted">Loading...</p>
      ) : isError ? (
        <p role="alert">The deals did not load.</p>
      ) : (
        <DataTable
          label="Deals"
          data={rows}
          columns={columns}
          getRowId={(d) => String(d.id)}
          onRowClick={(d) => navigate(`/deals/${d.id}`)}
          initialSort={[{ id: "close_date", desc: false }]}
          menu={(d) => ({
            label: `Actions for ${d.name}`,
            items: [
              { label: "Edit", onSelect: () => setEditing(d) },
              { label: "Delete", onSelect: () => setDeleting(d), destructive: true },
            ],
          })}
          empty={
            data.length === 0 ? (
              <EmptyState text="No deals yet." actionLabel="Add deal" onAction={() => setAdding(true)} />
            ) : undefined
          }
        />
      )}

      {adding && <DealForm open onOpenChange={setAdding} />}
      {editing && <DealForm open onOpenChange={(o) => !o && setEditing(null)} deal={editing} />}
      <DeleteDialog
        kind="deal"
        record={deleting}
        onClose={() => setDeleting(null)}
        onDelete={(id) => remove.mutateAsync(id)}
      />
    </>
  );
}
