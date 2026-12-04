import { ArrowDown, ArrowUp } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { RowMenu, type RowMenuItem } from "./RowMenu";
import styles from "./DataTable.module.css";
import { useRowWindow } from "./useRowWindow";

export interface Column<T> {
  id: string;
  header: string;
  /** What the column sorts by. `undefined` always sorts last. */
  value: (row: T) => unknown;
  /** How a cell is drawn. Defaults to the value as text. */
  cell?: (row: T, value: unknown) => ReactNode;
  /** CSS grid track, such as "1.5fr" or "110px" */
  width?: string;
  align?: "right";
  mono?: boolean;
}

export interface Sort {
  id: string;
  desc: boolean;
}

const collator = new Intl.Collator(undefined, { sensitivity: "base" });

/** Numbers by value, text without regex tricks (5,000 rows must sort quickly). */
function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a ?? ""), String(b ?? ""));
}

function sortRows<T>(data: T[], column: Column<T> | undefined, desc: boolean): T[] {
  if (!column) return data;
  const keyed = data.map((row) => ({ row, key: column.value(row) }));
  keyed.sort((a, b) => {
    if (a.key === undefined || b.key === undefined) {
      return Number(a.key === undefined) - Number(b.key === undefined);
    }
    return desc ? compareValues(b.key, a.key) : compareValues(a.key, b.key);
  });
  return keyed.map((k) => k.row);
}

const HEADER_HEIGHT = 40;
const ROW_HEIGHT = 48;

interface Props<T> {
  data: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  label: string;
  onRowClick?: (row: T) => void;
  menu?: (row: T) => { label: string; items: RowMenuItem[] };
  empty?: ReactNode;
  noMatches?: ReactNode;
  initialSort?: Sort;
}

function ariaSort(sort: Sort | undefined, id: string) {
  if (sort?.id !== id) return "none";
  return sort.desc ? "descending" : "ascending";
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
  initialSort,
}: Props<T>) {
  const [sort, setSort] = useState<Sort | undefined>(initialSort);
  const scroller = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () =>
      sortRows(
        data,
        columns.find((c) => c.id === sort?.id),
        sort?.desc ?? false,
      ),
    [data, columns, sort],
  );
  const visible = useRowWindow(scroller, rows.length, ROW_HEIGHT);

  const toggleSort = (id: string) =>
    setSort((current) => ({ id, desc: current?.id === id && !current.desc }));

  const tracks = [...columns.map((c) => c.width ?? "1fr"), menu ? "44px" : null]
    .filter(Boolean)
    .join(" ");

  const showEmpty = data.length === 0 && empty;

  return (
    <div className={styles.scroller} ref={scroller}>
      <div role="table" aria-label={label} aria-rowcount={rows.length + 1} className={styles.table}>
        <div role="rowgroup" className={styles.head} style={{ height: HEADER_HEIGHT }}>
          <div role="row" className={styles.headRow} style={{ gridTemplateColumns: tracks }}>
            {columns.map((column) => (
              <HeaderCell
                key={column.id}
                column={column}
                sort={sort}
                onSort={() => toggleSort(column.id)}
              />
            ))}
            {menu && (
              <div role="columnheader" className={styles.headCell}>
                <span className="sr-only">Actions</span>
              </div>
            )}
          </div>
        </div>

        {showEmpty ? (
          empty
        ) : rows.length === 0 ? (
          (noMatches ?? <p className={`${styles.none} muted`}>No matches.</p>)
        ) : (
          <div role="rowgroup" className={styles.body} style={{ height: visible.totalHeight }}>
            {rows.slice(visible.first, visible.last + 1).map((row, offset) => (
              <DataRow
                key={getRowId(row)}
                row={row}
                columns={columns}
                index={visible.first + offset}
                tracks={tracks}
                onRowClick={onRowClick}
                menu={menu}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface HeaderCellProps<T> {
  column: Column<T>;
  sort: Sort | undefined;
  onSort: () => void;
}

function HeaderCell<T>({ column, sort, onSort }: HeaderCellProps<T>) {
  const sorted = sort?.id === column.id;
  return (
    <div role="columnheader" aria-sort={ariaSort(sort, column.id)} className={styles.headCell}>
      <button
        type="button"
        className={[styles.sortButton, column.align === "right" ? styles.right : ""].join(" ")}
        onClick={onSort}
      >
        {column.header}
        {sorted && !sort.desc && <ArrowUp size={12} aria-hidden />}
        {sorted && sort.desc && <ArrowDown size={12} aria-hidden />}
      </button>
    </div>
  );
}

interface RowProps<T> {
  row: T;
  columns: Column<T>[];
  index: number;
  tracks: string;
  onRowClick?: (row: T) => void;
  menu?: (row: T) => { label: string; items: RowMenuItem[] };
}

function DataRow<T>({ row, columns, index, tracks, onRowClick, menu }: RowProps<T>) {
  const actions = menu?.(row);
  return (
    <div
      role="row"
      data-index={index}
      tabIndex={onRowClick ? 0 : undefined}
      className={[styles.row, onRowClick ? styles.clickable : ""].join(" ")}
      style={{
        gridTemplateColumns: tracks,
        height: ROW_HEIGHT,
        transform: `translateY(${index * ROW_HEIGHT}px)`,
      }}
      onClick={onRowClick ? () => onRowClick(row) : undefined}
      onKeyDown={
        onRowClick
          ? (e) => {
              if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row);
            }
          : undefined
      }
    >
      {columns.map((column) => {
        const value = column.value(row);
        return (
          <div
            role="cell"
            key={column.id}
            className={[
              styles.cell,
              column.align === "right" ? styles.right : "",
              column.mono ? "num" : "",
            ].join(" ")}
          >
            {column.cell ? column.cell(row, value) : String(value ?? "")}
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
