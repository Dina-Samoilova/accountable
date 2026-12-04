import {
  type ColumnDef,
  type Row,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp } from "lucide-react";
import { type MutableRefObject, type ReactNode, memo, useRef, useState } from "react";
import { RowMenu, type RowMenuItem } from "./RowMenu";
import styles from "./DataTable.module.css";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** CSS grid track, such as "1.5fr" or "110px" */
    width?: string;
    align?: "right";
    mono?: boolean;
  }
}

const collator = new Intl.Collator(undefined, { sensitivity: "base" });

/** Numbers by value, text without regex tricks (TanStack's default "alphanumeric" is slow at 5,000 rows). */
function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a ?? ""), String(b ?? ""));
}

const HEADER_HEIGHT = 40;
const ROW_HEIGHT = 48;

interface Props<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  label: string;
  onRowClick?: (row: T) => void;
  menu?: (row: T) => { label: string; items: RowMenuItem[] };
  empty?: ReactNode;
  noMatches?: ReactNode;
  initialSort?: SortingState;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  label,
  onRowClick,
  menu,
  empty,
  noMatches,
  initialSort = [],
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const scroller = useRef<HTMLDivElement>(null);
  // Row handlers are read at render time, so rows can be memoized without going stale.
  const handlers = useRef<Handlers<T>>({});
  handlers.current = { onRowClick, menu };

  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    defaultColumn: { sortingFn: (a, b, id) => compareValues(a.getValue(id), b.getValue(id)) },
    enableSortingRemoval: false,
    sortDescFirst: false,
  });

  const rows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 5,
    scrollMargin: HEADER_HEIGHT,
  });

  const tracks = [...table.getVisibleLeafColumns().map((c) => c.columnDef.meta?.width ?? "1fr"), menu ? "44px" : null]
    .filter(Boolean)
    .join(" ");

  const showEmpty = data.length === 0 && empty;

  return (
    <div className={styles.scroller} ref={scroller}>
      <div role="table" aria-label={label} aria-rowcount={rows.length + 1} className={styles.table}>
        <div role="rowgroup" className={styles.head} style={{ height: HEADER_HEIGHT }}>
          {table.getHeaderGroups().map((group) => (
            <div role="row" key={group.id} className={styles.headRow} style={{ gridTemplateColumns: tracks }}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const meta = header.column.columnDef.meta;
                return (
                  <div
                    role="columnheader"
                    key={header.id}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    className={styles.headCell}
                  >
                    <button
                      type="button"
                      className={[styles.sortButton, meta?.align === "right" ? styles.right : ""].join(" ")}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted === "asc" && <ArrowUp size={12} aria-hidden />}
                      {sorted === "desc" && <ArrowDown size={12} aria-hidden />}
                    </button>
                  </div>
                );
              })}
              {menu && <div role="columnheader" className={styles.headCell}><span className="sr-only">Actions</span></div>}
            </div>
          ))}
        </div>

        {showEmpty ? (
          empty
        ) : rows.length === 0 ? (
          (noMatches ?? <p className={`${styles.none} muted`}>No matches.</p>)
        ) : (
          <div role="rowgroup" className={styles.body} style={{ height: virtualizer.getTotalSize() - HEADER_HEIGHT }}>
            {virtualizer.getVirtualItems().map((item) => (
              <DataRow
                key={rows[item.index].id}
                row={rows[item.index]}
                index={item.index}
                top={item.start - HEADER_HEIGHT}
                tracks={tracks}
                handlers={handlers}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface Handlers<T> {
  onRowClick?: (row: T) => void;
  menu?: (row: T) => { label: string; items: RowMenuItem[] };
}

interface RowProps<T> {
  row: Row<T>;
  index: number;
  top: number;
  tracks: string;
  handlers: MutableRefObject<Handlers<T>>;
}

function DataRowInner<T>({ row, index, top, tracks, handlers }: RowProps<T>) {
  const { onRowClick, menu } = handlers.current;
  const actions = menu?.(row.original);
  return (
    <div
      role="row"
      data-index={index}
      tabIndex={onRowClick ? 0 : undefined}
      className={[styles.row, onRowClick ? styles.clickable : ""].join(" ")}
      style={{ gridTemplateColumns: tracks, height: ROW_HEIGHT, transform: `translateY(${top}px)` }}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
      onKeyDown={
        onRowClick
          ? (e) => {
              if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row.original);
            }
          : undefined
      }
    >
      {row.getVisibleCells().map((cell) => {
        const meta = cell.column.columnDef.meta;
        return (
          <div
            role="cell"
            key={cell.id}
            className={[styles.cell, meta?.align === "right" ? styles.right : "", meta?.mono ? "num" : ""].join(" ")}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </div>
        );
      })}
      {actions && (
        <div role="cell" className={styles.menuCell}>
          <RowMenu label={actions.label} items={actions.items} />
        </div>
      )}
    </div>
  );
}

/** A row is redrawn only when its record, position or grid changes, so a search or sort that leaves most rows alone stays quick. */
const DataRow = memo(
  DataRowInner,
  (a, b) => a.row.original === b.row.original && a.index === b.index && a.top === b.top && a.tracks === b.tracks,
) as typeof DataRowInner;
