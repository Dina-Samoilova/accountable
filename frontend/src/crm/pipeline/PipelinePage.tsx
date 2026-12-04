import { Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { Deal, Stage } from "../../api/types";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { SearchBox } from "../../components/SearchBox";
import { makeSearcher } from "../../lib/search";
import { DealForm } from "../deals/DealForm";
import { STAGES, isOpen } from "../deals/stages";
import { Board, type Drop } from "./Board";
import { ReopenDialog } from "./ReopenDialog";
import { SummaryStrip } from "./SummaryStrip";
import { type ClosedDays, useMoveDeal, usePipeline } from "./api";
import { findDeal, indexFromNeighbours } from "./applyMove";
import styles from "./pipeline.module.css";

const cardText = (d: Deal) => [d.name, d.organization_name, d.contact_name];

/** A column draws this many cards, then offers "Show more". Keeps dragging smooth on a very long board. */
const BATCH = 25;

export function PipelinePage() {
  const [closedDays, setClosedDays] = useState<ClosedDays>("90");
  const { data: board, isPending, isError } = usePipeline(closedDays);
  const move = useMoveDeal(closedDays);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<{ stage: Stage } | null>(null);
  const [reopening, setReopening] = useState<Drop | null>(null);
  const [expanded, setExpanded] = useState<Partial<Record<Stage, boolean>>>({});

  const { visible, more } = useMemo(() => {
    const visible = {} as Record<Stage, Deal[]>;
    const more = {} as Record<Stage, number>;
    for (const stage of STAGES) {
      const cards = board?.columns.find((c) => c.stage === stage)?.cards ?? [];
      const matching = makeSearcher(cards, cardText)(query);
      visible[stage] = expanded[stage] ? matching : matching.slice(0, BATCH);
      more[stage] = matching.length - visible[stage].length;
    }
    return { visible, more };
  }, [board, query, expanded]);

  const handleAdd = useCallback((stage: Stage) => setAdding({ stage }), []);
  const handleShowMore = useCallback(
    (stage: Stage) => setExpanded((e) => ({ ...e, [stage]: true })),
    [],
  );
  const handleToggleClosed = useCallback(
    () => setClosedDays((d) => (d === "90" ? "all" : "90")),
    [],
  );

  function handleDrop(drop: Drop) {
    if (!board) return;
    const found = findDeal(board, drop.dealId);
    if (!found) return;
    if (!isOpen(found.deal.stage) && isOpen(drop.stage)) {
      // Won or Lost back to an open column: ask for a date first. Nothing moves until it's confirmed.
      setReopening(drop);
      return;
    }
    move.mutate({
      dealId: drop.dealId,
      dealName: found.deal.name,
      stage: drop.stage,
      index: indexFromNeighbours(board, drop.stage, drop.dealId, drop.beforeId, drop.afterId),
      beforeId: drop.beforeId,
      afterId: drop.afterId,
      optimistic: true,
    });
  }

  const reopenDeal = reopening && board ? findDeal(board, reopening.dealId)?.deal : undefined;

  return (
    <>
      <PageHeader title="Pipeline" hint="Drag a card to change its stage or its place">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Filter cards"
          label="Filter cards"
        />
        <Button
          variant="primary"
          icon={<Plus size={16} />}
          onClick={() => setAdding({ stage: "new" })}
        >
          Add deal
        </Button>
      </PageHeader>

      {isPending ? (
        <p className="muted">Loading...</p>
      ) : isError || !board ? (
        <p role="alert">The pipeline did not load.</p>
      ) : (
        <div className={styles.page}>
          <SummaryStrip board={board} />
          <Board
            board={board}
            visible={visible}
            more={more}
            closedDays={closedDays}
            onDrop={handleDrop}
            onAdd={handleAdd}
            onShowMore={handleShowMore}
            onToggleClosed={handleToggleClosed}
          />
        </div>
      )}

      {adding && (
        <DealForm
          open
          onOpenChange={(o) => !o && setAdding(null)}
          initial={{ stage: adding.stage }}
        />
      )}
      {reopening && reopenDeal && (
        <ReopenDialog
          dealName={reopenDeal.name}
          stage={reopening.stage}
          onCancel={() => setReopening(null)}
          onConfirm={(closeDate) => {
            if (board) {
              move.mutate({
                dealId: reopening.dealId,
                dealName: reopenDeal.name,
                stage: reopening.stage,
                index: indexFromNeighbours(
                  board,
                  reopening.stage,
                  reopening.dealId,
                  reopening.beforeId,
                  reopening.afterId,
                ),
                beforeId: reopening.beforeId,
                afterId: reopening.afterId,
                closeDate,
                optimistic: false,
              });
            }
            setReopening(null);
          }}
        />
      )}
    </>
  );
}
