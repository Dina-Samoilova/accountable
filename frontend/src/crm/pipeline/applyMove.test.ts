import type { Deal, Pipeline, PipelineColumn, Stage } from "../../api/types";
import {
  applyMove,
  boardTotals,
  indexFromNeighbours,
  neighbours,
  positionBetween,
} from "./applyMove";
import { STAMPS } from "../../test-utils";

const TODAY = "2026-12-04";

let nextId = 1;
function deal(stage: Stage, over: Partial<Deal> = {}): Deal {
  const id = nextId++;
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Acme",
    contact_id: null,
    contact_name: null,
    stage,
    value: 1000,
    probability: { new: 5, qualified: 20, proposal: 50, negotiation: 70, won: 100, lost: 0 }[stage],
    close_date: "2027-01-15",
    position: id,
    ...STAMPS,
    late: false,
    ...over,
  };
}

function column(stage: Stage, cards: Deal[], hidden = 0, hiddenValue = 0): PipelineColumn {
  const total = cards.reduce((s, c) => s + c.value, 0) + hiddenValue;
  const weighted = cards.reduce((s, c) => s + c.value * c.probability, 0);
  return {
    stage,
    cards,
    count: cards.length + hidden,
    hidden_count: hidden,
    total,
    expected: Math.round(weighted / 100),
  };
}

function board(
  cols: Partial<Record<Stage, Deal[]>>,
  hidden: Partial<Record<Stage, [number, number]>> = {},
): Pipeline {
  const stages: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
  const columns = stages.map((s) =>
    column(s, cols[s] ?? [], hidden[s]?.[0] ?? 0, hidden[s]?.[1] ?? 0),
  );
  const open = columns.filter((c) =>
    ["new", "qualified", "proposal", "negotiation"].includes(c.stage),
  );
  const expected = open
    .flatMap((c) => c.cards)
    .reduce((s, c) => s + (c.value * c.probability) / 100, 0);
  return {
    columns,
    open_value: open.reduce((s, c) => s + c.total, 0),
    open_count: open.reduce((s, c) => s + c.count, 0),
    expected_revenue: Math.round(expected),
    late_count: open.flatMap((c) => c.cards).filter((c) => c.late).length,
  };
}

const col = (b: Pipeline, stage: Stage) => b.columns.find((c) => c.stage === stage)!;
const names = (b: Pipeline, stage: Stage) => col(b, stage).cards.map((c) => c.name);

describe("positionBetween", () => {
  it("is the midpoint in the middle", () => {
    expect(positionBetween(1, 2)).toBe(1.5);
    expect(positionBetween(-3, 5)).toBe(1);
  });
  it("goes one step above the top card", () => {
    expect(positionBetween(null, 4)).toBe(3);
  });
  it("goes one step below the bottom card", () => {
    expect(positionBetween(4, null)).toBe(5);
  });
  it("is 1 in an empty column", () => {
    expect(positionBetween(null, null)).toBe(1);
  });
});

describe("applyMove within a column", () => {
  it("changes the order and the position, and nothing else", () => {
    const [a, b, c, d] = [
      deal("qualified"),
      deal("qualified"),
      deal("qualified"),
      deal("qualified"),
    ];
    const before = board({ qualified: [a, b, c, d] });
    const after = applyMove(before, { dealId: d.id, stage: "qualified", index: 1 }, TODAY);
    expect(col(after, "qualified").cards.map((x) => x.id)).toEqual([a.id, d.id, b.id, c.id]);
    const moved = col(after, "qualified").cards[1];
    expect(moved.position).toBe((a.position + b.position) / 2);
    expect(moved.probability).toBe(d.probability);
    expect(moved.stage).toBe("qualified");
    expect(after.open_value).toBe(before.open_value);
    expect(after.expected_revenue).toBe(before.expected_revenue);
    expect(col(after, "qualified").total).toBe(col(before, "qualified").total);
  });

  it("moves a card to the top and to the bottom", () => {
    const [a, b, c] = [deal("new"), deal("new"), deal("new")];
    const start = board({ new: [a, b, c] });
    const top = applyMove(start, { dealId: c.id, stage: "new", index: 0 }, TODAY);
    expect(col(top, "new").cards.map((x) => x.id)).toEqual([c.id, a.id, b.id]);
    expect(col(top, "new").cards[0].position).toBe(a.position - 1);
    const bottom = applyMove(start, { dealId: a.id, stage: "new", index: 2 }, TODAY);
    expect(col(bottom, "new").cards.map((x) => x.id)).toEqual([b.id, c.id, a.id]);
    expect(col(bottom, "new").cards[2].position).toBe(c.position + 1);
  });

  it("does not change the board it was given", () => {
    const [a, b] = [deal("new"), deal("new")];
    const start = board({ new: [a, b] });
    const snapshot = JSON.stringify(start);
    applyMove(start, { dealId: b.id, stage: "new", index: 0 }, TODAY);
    expect(JSON.stringify(start)).toBe(snapshot);
  });
});

describe("applyMove across open columns", () => {
  it("moves the card and updates counts, totals and expected revenue", () => {
    const mover = deal("qualified", { value: 4000 });
    const other = deal("qualified", { value: 1000 });
    const target = deal("proposal", { value: 2000 });
    const start = board({ qualified: [mover, other], proposal: [target] });
    const after = applyMove(start, { dealId: mover.id, stage: "proposal", index: 1 }, TODAY);

    expect(names(after, "qualified")).toEqual([other.name]);
    expect(names(after, "proposal")).toEqual([target.name, mover.name]);
    const moved = col(after, "proposal").cards[1];
    expect(moved.stage).toBe("proposal");
    expect(moved.probability).toBe(50);
    expect(moved.position).toBe(target.position + 1);

    expect(col(after, "qualified")).toMatchObject({ count: 1, total: 1000, expected: 200 });
    expect(col(after, "proposal")).toMatchObject({ count: 2, total: 6000, expected: 3000 });
  });

  it("leaves the board's open value and count alone, and changes expected revenue by the probability change", () => {
    const mover = deal("qualified", { value: 4000 }); // 20% -> 800
    const start = board({ qualified: [mover] });
    const after = applyMove(start, { dealId: mover.id, stage: "negotiation", index: 0 }, TODAY); // 70% -> 2800
    expect(after.open_value).toBe(start.open_value);
    expect(after.open_count).toBe(start.open_count);
    expect(after.expected_revenue).toBe(start.expected_revenue + 2000);
  });

  it("keeps the late count when a late deal moves between open columns", () => {
    const late = deal("new", { late: true, close_date: "2026-11-01" });
    const start = board({ new: [late] });
    expect(start.late_count).toBe(1);
    const after = applyMove(start, { dealId: late.id, stage: "qualified", index: 0 }, TODAY);
    expect(after.late_count).toBe(1);
    expect(col(after, "qualified").cards[0].late).toBe(true);
  });
});

describe("applyMove to Won", () => {
  it("drops the board totals and raises the Won total, hidden deals included", () => {
    const mover = deal("negotiation", { value: 5000, late: true, close_date: "2026-11-20" });
    const keep = deal("negotiation", { value: 1000 });
    const oldWon = deal("won", { value: 700 });
    // 3 older won deals worth $9,000 are hidden by the 90-day limit
    const start = board({ negotiation: [mover, keep], won: [oldWon] }, { won: [3, 9000] });
    expect(col(start, "won")).toMatchObject({ count: 4, total: 9700 });

    const after = applyMove(start, { dealId: mover.id, stage: "won", index: 0 }, TODAY);

    expect(col(after, "won")).toMatchObject({ count: 5, total: 14700, hidden_count: 3 });
    expect(col(after, "won").cards[0]).toMatchObject({
      stage: "won",
      probability: 100,
      close_date: TODAY,
      late: false,
    });
    expect(col(after, "negotiation")).toMatchObject({ count: 1, total: 1000 });
    expect(after.open_value).toBe(start.open_value - 5000);
    expect(after.open_count).toBe(start.open_count - 1);
    expect(after.expected_revenue).toBe(start.expected_revenue - 3500); // 5000 x 70%
    expect(after.late_count).toBe(start.late_count - 1);
  });

  it("works for Lost too: the value leaves the open totals and Lost goes up", () => {
    const mover = deal("proposal", { value: 2000 });
    const start = board({ proposal: [mover] });
    const after = applyMove(start, { dealId: mover.id, stage: "lost", index: 0 }, TODAY);
    expect(col(after, "lost")).toMatchObject({ count: 1, total: 2000 });
    expect(col(after, "lost").cards[0]).toMatchObject({ probability: 0, close_date: TODAY });
    expect(after.open_value).toBe(0);
    expect(after.expected_revenue).toBe(0);
  });
});

describe("applyMove from Won to an open column", () => {
  it("adds the deal back to the open totals with the new date and the stage's probability", () => {
    const won = deal("won", { value: 3000, close_date: "2026-11-30" });
    const start = board({ won: [won] });
    const after = applyMove(
      start,
      { dealId: won.id, stage: "proposal", index: 0, closeDate: "2027-02-01" },
      TODAY,
    );
    expect(col(after, "won")).toMatchObject({ count: 0, total: 0 });
    expect(col(after, "proposal")).toMatchObject({ count: 1, total: 3000, expected: 1500 });
    expect(col(after, "proposal").cards[0]).toMatchObject({
      probability: 50,
      close_date: "2027-02-01",
    });
    expect(after.open_value).toBe(3000);
    expect(after.open_count).toBe(1);
    expect(after.expected_revenue).toBe(1500);
  });
});

describe("neighbours and boardTotals", () => {
  it("finds the cards above and below a drop point, ignoring the moved card itself", () => {
    const [a, b, c] = [deal("new"), deal("new"), deal("new")];
    const start = board({ new: [a, b, c] });
    expect(neighbours(start, { dealId: a.id, stage: "new", index: 1 })).toEqual({
      before: b,
      after: c,
    });
    expect(neighbours(start, { dealId: c.id, stage: "new", index: 0 })).toEqual({
      before: null,
      after: a,
    });
    expect(neighbours(start, { dealId: a.id, stage: "new", index: 99 })).toEqual({
      before: c,
      after: null,
    });
    expect(neighbours(start, { dealId: a.id, stage: "lost", index: 0 })).toEqual({
      before: null,
      after: null,
    });
  });
  it("totals only the open columns", () => {
    const start = board({ new: [deal("new")], won: [deal("won", { value: 99999 })] });
    expect(boardTotals(start.columns)).toEqual({ open_value: 1000, open_count: 1 });
  });
  it("returns the same board for an unknown deal", () => {
    const start = board({ new: [deal("new")] });
    expect(applyMove(start, { dealId: 99999, stage: "won", index: 0 }, TODAY)).toBe(start);
  });
});

describe("indexFromNeighbours", () => {
  it("counts from the card above, or the card below, ignoring hidden cards between", () => {
    const [a, b, c, d] = [deal("new"), deal("new"), deal("new"), deal("new")];
    const start = board({ new: [a, b, c, d] });
    expect(indexFromNeighbours(start, "new", d.id, a.id, b.id)).toBe(1);
    expect(indexFromNeighbours(start, "new", d.id, null, a.id)).toBe(0);
    expect(indexFromNeighbours(start, "new", a.id, c.id, null)).toBe(3 - 1 + 0);
    // a filter hides b and c: the user drops d between a and the (hidden) rest, with a above
    expect(indexFromNeighbours(start, "new", d.id, a.id, null)).toBe(1);
    expect(indexFromNeighbours(start, "qualified", d.id, null, null)).toBe(0);
  });
});
