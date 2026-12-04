import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useState } from "react";
import type { Deal, Pipeline, Stage } from "../../api/types";
import { OPEN_STAGES, STAGES } from "../deals/stages";
import { CardView } from "./Card";
import { Column } from "./Column";
import type { ClosedDays } from "./api";
import styles from "./pipeline.module.css";

export interface Drop {
  dealId: number;
  stage: Stage;
  beforeId: number | null;
  afterId: number | null;
}

type Draft = Record<Stage, number[]>;

const columnId = (stage: Stage) => `col-${stage}`;
const stageOfColumnId = (id: unknown): Stage | null =>
  typeof id === "string" && id.startsWith("col-") ? (id.slice(4) as Stage) : null;

interface Props {
  board: Pipeline;
  /** What is drawn in each column (the cards after the filter box, up to a limit) */
  visible: Record<Stage, Deal[]>;
  /** How many matching cards each column is not drawing yet */
  more: Record<Stage, number>;
  closedDays: ClosedDays;
  onDrop: (drop: Drop) => void;
  /** These three should be stable functions, so a column only redraws when its own cards change */
  onAdd: (stage: Stage) => void;
  onShowMore: (stage: Stage) => void;
  onToggleClosed: () => void;
}

export function Board({
  board,
  visible,
  more,
  closedDays,
  onDrop,
  onAdd,
  onShowMore,
  onToggleClosed,
}: Props) {
  // While a card is held, `draft` is the column order including the card's live position.
  // A column that hasn't changed keeps the same array as `base`, so it isn't redrawn.
  const [state, setState] = useState<{ base: Draft; draft: Draft } | null>(null);
  const draft = state?.draft ?? null;
  const [activeId, setActiveId] = useState<number | null>(null);

  const sensors = useSensors(
    // A drag starts after 5px, so a plain click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  const byId = useMemo(() => {
    const map = new Map<number, Deal>();
    for (const stage of STAGES) for (const d of visible[stage]) map.set(d.id, d);
    return map;
  }, [visible]);

  const idsFromVisible = (): Draft =>
    Object.fromEntries(STAGES.map((s) => [s, visible[s].map((d) => d.id)])) as Draft;

  const findStage = (id: unknown, from: Draft): Stage | null => {
    const asColumn = stageOfColumnId(id);
    if (asColumn) return asColumn;
    return STAGES.find((s) => from[s].includes(id as number)) ?? null;
  };

  function onDragStart(e: DragStartEvent) {
    setActiveId(e.active.id as number);
    const base = idsFromVisible();
    setState({ base, draft: base });
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setState((s) => {
      if (!s) return s;
      const current = s.draft;
      const from = findStage(active.id, current);
      const to = findStage(over.id, current);
      if (!from || !to || from === to) return s;
      const toIds = current[to];
      let index = toIds.length;
      if (!stageOfColumnId(over.id)) {
        const overIndex = toIds.indexOf(over.id as number);
        const translated = active.rect.current.translated;
        const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
        index = overIndex + (below ? 1 : 0);
      }
      return {
        base: s.base,
        draft: {
          ...current,
          [from]: current[from].filter((id) => id !== active.id),
          [to]: [...toIds.slice(0, index), active.id as number, ...toIds.slice(index)],
        },
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const start = idsFromVisible();
    const working = draft ?? start;
    setState(null);
    setActiveId(null);
    if (!over) return;

    const dealId = active.id as number;
    const to = findStage(dealId, working);
    if (!to) return;
    let ids = working[to];
    const oldIndex = ids.indexOf(dealId);
    if (!stageOfColumnId(over.id) && over.id !== active.id) {
      const newIndex = ids.indexOf(over.id as number);
      if (newIndex >= 0) ids = arrayMove(ids, oldIndex, newIndex);
    }
    const at = ids.indexOf(dealId);
    const beforeId = ids[at - 1] ?? null;
    const afterId = ids[at + 1] ?? null;

    const fromStage = STAGES.find((s) => start[s].includes(dealId));
    const unchanged =
      fromStage === to &&
      start[to][start[to].indexOf(dealId) - 1] === (beforeId ?? undefined) &&
      start[to][start[to].indexOf(dealId) + 1] === (afterId ?? undefined);
    if (unchanged) return;
    onDrop({ dealId, stage: to, beforeId, afterId });
  }

  const shown = useMemo(() => {
    const out = {} as Record<Stage, Deal[]>;
    for (const stage of STAGES) {
      out[stage] =
        state && state.draft[stage] !== state.base[stage]
          ? state.draft[stage].map((id) => byId.get(id)).filter((d): d is Deal => Boolean(d))
          : visible[stage];
    }
    return out;
  }, [state, visible, byId]);

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setState(null);
        setActiveId(null);
      }}
    >
      <div className={styles.board} data-open-stages={OPEN_STAGES.length}>
        {board.columns.map((column) => (
          <Column
            key={column.stage}
            column={column}
            cards={shown[column.stage]}
            moreCount={more[column.stage]}
            closedDays={closedDays}
            onAdd={onAdd}
            onShowMore={onShowMore}
            onToggleClosed={onToggleClosed}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? <CardView deal={active} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

export { columnId };
