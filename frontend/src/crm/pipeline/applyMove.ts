import type { Deal, Pipeline, PipelineColumn, Stage } from "../../api/types";
import { DEFAULT_PROBABILITY, OPEN_STAGES, isOpen } from "../deals/stages";

/** Drop a deal into `stage` at `index` in that column's cards (counted without the deal itself). */
export interface Move {
  dealId: number;
  stage: Stage;
  index: number;
  /** New expected close date when a Won or Lost deal is reopened */
  closeDate?: string | null;
}

const contribution = (value: number, probability: number) => (value * probability) / 100;

/** Same rule as the backend: midpoint between neighbours, one step above or below at the ends. */
export function positionBetween(before: number | null, after: number | null): number {
  if (before !== null && after !== null) return (before + after) / 2;
  if (before !== null) return before + 1;
  if (after !== null) return after - 1;
  return 1;
}

export function findDeal(
  board: Pipeline,
  dealId: number,
): { deal: Deal; column: PipelineColumn } | null {
  for (const column of board.columns) {
    const deal = column.cards.find((c) => c.id === dealId);
    if (deal) return { deal, column };
  }
  return null;
}

/** The cards above and below the drop point, which is what the server needs to place the card. */
export function neighbours(
  board: Pipeline,
  move: Move,
): { before: Deal | null; after: Deal | null } {
  const target = board.columns.find((c) => c.stage === move.stage);
  const cards = (target?.cards ?? []).filter((c) => c.id !== move.dealId);
  const index = Math.max(0, Math.min(move.index, cards.length));
  return { before: cards[index - 1] ?? null, after: cards[index] ?? null };
}

/** Counts and values for the open columns. Won and Lost are left out. */
export function boardTotals(columns: PipelineColumn[]): { open_value: number; open_count: number } {
  let open_value = 0;
  let open_count = 0;
  for (const c of columns) {
    if (OPEN_STAGES.includes(c.stage)) {
      open_value += c.total;
      open_count += c.count;
    }
  }
  return { open_value, open_count };
}

function insertAt(cards: Deal[], moved: Deal, requestedIndex: number): Deal[] {
  const index = Math.max(0, Math.min(requestedIndex, cards.length));
  return [...cards.slice(0, index), moved, ...cards.slice(index)];
}

function closeDateAfterMove(deal: Deal, from: Stage, move: Move, today: string): string | null {
  if (!isOpen(move.stage)) return today;
  return isOpen(from) ? deal.close_date : (move.closeDate ?? null);
}

function dealAfterMove(deal: Deal, from: Stage, move: Move, position: number, today: string): Deal {
  if (from === move.stage) return { ...deal, position };
  return {
    ...deal,
    stage: move.stage,
    probability: DEFAULT_PROBABILITY[move.stage],
    position,
    close_date: closeDateAfterMove(deal, from, move, today),
    // Open to open keeps the close date, so a late deal stays late. Closing or reopening clears it.
    late: isOpen(from) && isOpen(move.stage) ? deal.late : false,
  };
}

function columnsAfterMove(
  board: Pipeline,
  deal: Deal,
  moved: Deal,
  from: Stage,
  move: Move,
): PipelineColumn[] {
  return board.columns.map((column): PipelineColumn => {
    if (column.stage !== move.stage && column.stage !== from) return column;
    if (from === move.stage) {
      const rest = column.cards.filter((c) => c.id !== deal.id);
      return { ...column, cards: insertAt(rest, moved, move.index) };
    }
    if (column.stage === from) {
      return {
        ...column,
        cards: column.cards.filter((c) => c.id !== deal.id),
        count: column.count - 1,
        total: column.total - deal.value,
        expected: Math.max(
          0,
          Math.round(column.expected - contribution(deal.value, deal.probability)),
        ),
      };
    }
    return {
      ...column,
      cards: insertAt(column.cards, moved, move.index),
      count: column.count + 1,
      total: column.total + deal.value,
      expected: Math.round(column.expected + contribution(deal.value, moved.probability)),
    };
  });
}

function boardAfterStageChange(
  board: Pipeline,
  columns: PipelineColumn[],
  deal: Deal,
  moved: Deal,
  from: Stage,
  to: Stage,
): Pipeline {
  const wasOpen = isOpen(from);
  const willBeOpen = isOpen(to);
  const { open_value, open_count } = boardTotals(columns);
  const expectedDelta =
    (willBeOpen ? contribution(deal.value, moved.probability) : 0) -
    (wasOpen ? contribution(deal.value, deal.probability) : 0);
  const lateDelta = (wasOpen && deal.late ? -1 : 0) + (willBeOpen && moved.late ? 1 : 0);
  return {
    ...board,
    columns,
    open_value,
    open_count,
    expected_revenue: Math.max(0, Math.round(board.expected_revenue + expectedDelta)),
    late_count: Math.max(0, board.late_count + lateDelta),
  };
}

/**
 * The board after a move. Totals are worked out by adding and subtracting the moved deal's value
 * from the server's figures, so deals hidden in Won and Lost are still counted.
 */
export function applyMove(board: Pipeline, move: Move, today: string): Pipeline {
  const found = findDeal(board, move.dealId);
  if (!found) return board;
  const { deal, column } = found;
  const from = column.stage;

  const { before, after } = neighbours(board, move);
  const position = positionBetween(before?.position ?? null, after?.position ?? null);
  const moved = dealAfterMove(deal, from, move, position, today);
  const columns = columnsAfterMove(board, deal, moved, from, move);

  if (from === move.stage) return { ...board, columns };
  return boardAfterStageChange(board, columns, deal, moved, from, move.stage);
}

/**
 * The index to give `applyMove` for a drop between two cards the user can see.
 * Hidden cards (a filter, or old Won and Lost deals) don't matter: only the neighbours do.
 */
export function indexFromNeighbours(
  board: Pipeline,
  stage: Stage,
  dealId: number,
  beforeId: number | null,
  afterId: number | null,
): number {
  const cards = (board.columns.find((c) => c.stage === stage)?.cards ?? []).filter(
    (c) => c.id !== dealId,
  );
  if (beforeId !== null) {
    const i = cards.findIndex((c) => c.id === beforeId);
    if (i >= 0) return i + 1;
  }
  if (afterId !== null) {
    const i = cards.findIndex((c) => c.id === afterId);
    if (i >= 0) return i;
  }
  return 0;
}
