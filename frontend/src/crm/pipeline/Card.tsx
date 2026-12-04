import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { memo } from "react";
import { useNavigate } from "react-router-dom";
import type { Deal } from "../../api/types";
import { date, money, percent } from "../../lib/format";
import { LateChip } from "../deals/LateChip";
import { STAGE_COLOR } from "../deals/stages";
import styles from "./pipeline.module.css";

/** The card's content. Memoized on its own: the draggable wrapper above it redraws on every drag update. */
export const CardView = memo(function CardView({ deal, overlay }: { deal: Deal; overlay?: boolean }) {
  return (
    <div className={[styles.cardBody, overlay ? styles.overlay : ""].join(" ")}>
      <div className={styles.cardTop}>
        <span className={styles.cardName}>{deal.name}</span>
        <span className={`${styles.cardValue} num`}>{money(deal.value)}</span>
      </div>
      <p className={`${styles.cardWho} muted`}>
        {deal.organization_name ?? "No organization"}
        {deal.contact_name && <> · {deal.contact_name}</>}
      </p>
      <div className={styles.cardBottom}>
        <span className={styles.cardDate}>
          {deal.late ? <LateChip /> : null}
          {deal.close_date && <span className="num muted">{date(deal.close_date)}</span>}
        </span>
        <span className="num muted">{percent(deal.probability)}</span>
      </div>
      <span
        className={styles.probTrack}
        role="img"
        aria-label={`${percent(deal.probability)} probability of close`}
        title={`${percent(deal.probability)} probability of close`}
      >
        <span
          className={styles.probFill}
          style={{ width: `${deal.probability}%`, background: STAGE_COLOR[deal.stage].solid }}
        />
      </span>
    </div>
  );
});

/** Memoized: dragging redraws only the cards whose deal changed, which keeps a long board smooth. */
export const Card = memo(function Card({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { type: "card", stage: deal.stage },
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      aria-label={`${deal.name}, ${money(deal.value)}`}
      aria-roledescription="draggable card"
      data-testid="card"
      data-deal-id={deal.id}
      data-placeholder={isDragging ? "true" : undefined}
      className={[styles.card, isDragging ? styles.placeholder : ""].join(" ")}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" && !isDragging) navigate(`/deals/${deal.id}`);
      }}
    >
      <CardView deal={deal} />
    </div>
  );
});
