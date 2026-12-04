import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { memo } from "react";
import type { Deal, PipelineColumn, Stage } from "../../api/types";
import { money } from "../../lib/format";
import { STAGE_COLOR, STAGE_LABEL } from "../deals/stages";
import { Card } from "./Card";
import type { ClosedDays } from "./api";
import styles from "./pipeline.module.css";

interface Props {
  column: PipelineColumn;
  cards: Deal[];
  /** Matching cards that are not drawn yet: a long column draws its first batch */
  moreCount: number;
  closedDays: ClosedDays;
  onAdd: (stage: Stage) => void;
  onShowMore: (stage: Stage) => void;
  onToggleClosed: () => void;
}

export const Column = memo(function Column({
  column,
  cards,
  moreCount,
  closedDays,
  onAdd,
  onShowMore,
  onToggleClosed,
}: Props) {
  const { setNodeRef } = useDroppable({ id: `col-${column.stage}` });
  const color = STAGE_COLOR[column.stage];
  const closed = column.stage === "won" || column.stage === "lost";

  return (
    <section
      className={styles.column}
      aria-label={STAGE_LABEL[column.stage]}
      data-stage={column.stage}
    >
      <header className={styles.columnHead} style={{ background: color.tint }}>
        <div className={styles.columnTitle}>
          <span className={styles.square} style={{ background: color.solid }} aria-hidden />
          <h2>{STAGE_LABEL[column.stage]}</h2>
          <span className={`${styles.count} num`}>{column.count}</span>
          <button
            type="button"
            className={styles.plus}
            aria-label={`Add deal to ${STAGE_LABEL[column.stage]}`}
            onClick={() => onAdd(column.stage)}
          >
            <Plus size={16} />
          </button>
        </div>
        <p className={`${styles.columnTotals} num`}>
          <span data-testid="column-total">{money(column.total)}</span>
          {column.stage === "won" ? (
            <span className="muted"> · all time</span>
          ) : column.stage === "lost" ? null : (
            <span className="muted" data-testid="column-expected">
              {" "}
              · {money(column.expected)} exp.
            </span>
          )}
        </p>
      </header>

      <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={styles.cards}>
          {cards.map((deal) => (
            <Card key={deal.id} deal={deal} />
          ))}
          {cards.length === 0 && <p className={`${styles.emptyColumn} muted`}>No deals</p>}
        </div>
      </SortableContext>

      {moreCount > 0 && (
        <button
          type="button"
          className={styles.moreButton}
          onClick={() => onShowMore(column.stage)}
        >
          Show {moreCount} more
        </button>
      )}

      {closed && (
        <p className={`${styles.closedNote} muted`}>
          {closedDays === "90" ? "Showing last 90 days · " : "Showing all · "}
          <button type="button" className={styles.linkButton} onClick={onToggleClosed}>
            {closedDays === "90" ? "Show all" : "Show last 90 days"}
          </button>
        </p>
      )}
    </section>
  );
});
