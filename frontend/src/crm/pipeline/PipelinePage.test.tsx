import { DndContext } from "@dnd-kit/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, type ComponentProps } from "react";
import { vi } from "vitest";
import { keys } from "../../api/keys";
import type { Deal, Pipeline } from "../../api/types";
import { makeBoard, makeDeal, renderWithApp, sentBody, stubApi } from "../../test-utils";
import { PipelinePage } from "./PipelinePage";

type DndProps = ComponentProps<typeof DndContext>;
const dnd: { props: DndProps | null } = { props: null };

// The real DndContext does the work. This only keeps hold of its handlers, because jsdom cannot drag.
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const original = await importOriginal<typeof import("@dnd-kit/core")>();
  return {
    ...original,
    DndContext: (props: DndProps) => {
      dnd.props = props;
      return createElement(original.DndContext, props);
    },
  };
});

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

function activeEvent(id: number) {
  return { active: { id, rect: { current: { translated: null, initial: null } } } };
}

function overEvent(id: number | string, top = 0) {
  return {
    over: { id, rect: { top, height: 10, left: 0, width: 10, bottom: top + 10, right: 10 } },
  };
}

/** Once a card has crossed into a column, dnd-kit reports the card itself as what it is over. */
async function drag(
  dealId: number,
  overId: number | string,
  translatedTop = 0,
  endOverId: number | string = overId,
) {
  const props = () => dnd.props!;
  await act(async () => props().onDragStart!(activeEvent(dealId) as never));
  await act(async () =>
    props().onDragOver!({
      active: {
        id: dealId,
        rect: { current: { translated: { top: translatedTop }, initial: null } },
      },
      ...overEvent(overId),
    } as never),
  );
  await act(async () =>
    props().onDragEnd!({ ...activeEvent(dealId), ...overEvent(endOverId) } as never),
  );
}

const deals: Deal[] = [
  makeDeal(1, { name: "Alpha", stage: "new", value: 1000, probability: 10 }),
  makeDeal(2, { name: "Bravo", stage: "new", value: 2000, probability: 10 }),
  makeDeal(3, { name: "Charlie", stage: "qualified", value: 3000, probability: 20 }),
  makeDeal(4, { name: "Delta", stage: "won", value: 4000, probability: 100 }),
];

function renderPage(board: Pipeline = makeBoard(deals)) {
  return renderWithApp(<PipelinePage />, (qc) => {
    qc.setQueryData(keys.pipeline("90"), board);
    qc.setQueryData(keys.organizations, []);
    qc.setQueryData(keys.contacts, []);
  });
}

const serverBoard = (...changes: Partial<Deal>[]) => ({
  "GET /pipeline": {
    body: makeBoard(deals.map((d) => ({ ...d, ...(changes.find((c) => c.id === d.id) ?? {}) }))),
  },
});

const column = (name: string) => screen.getByRole("region", { name, hidden: true });
const cardNames = (name: string) =>
  within(column(name))
    .queryAllByTestId("card")
    .map((c) => c.getAttribute("aria-label")?.split(",")[0]);

afterEach(() => {
  dnd.props = null;
  vi.unstubAllGlobals();
});

describe("PipelinePage", () => {
  it("draws every stage with its cards and the board summary", () => {
    stubApi({});
    renderPage();
    expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
    expect(cardNames("Qualified")).toEqual(["Charlie"]);
    expect(cardNames("Won")).toEqual(["Delta"]);
    expect(screen.getByTestId("board-open-value")).toHaveTextContent("$6,000");
  });

  it("filters cards by what is typed", async () => {
    stubApi({});
    renderPage();
    await user().type(screen.getByLabelText("Filter cards"), "charlie");
    expect(cardNames("New")).toEqual([]);
    expect(cardNames("Qualified")).toEqual(["Charlie"]);
  });

  it("shows a long column in batches", async () => {
    stubApi({});
    const many = Array.from({ length: 30 }, (_, i) => makeDeal(100 + i, { stage: "new" }));
    renderPage(makeBoard(many));
    expect(cardNames("New")).toHaveLength(25);
    await user().click(screen.getByRole("button", { name: "Show 5 more" }));
    expect(cardNames("New")).toHaveLength(30);
  });

  it("switches the closed columns between 90 days and all", async () => {
    stubApi({ "GET /pipeline": { body: makeBoard(deals) } });
    renderPage();
    await user().click(within(column("Won")).getByRole("button", { name: "Show all" }));
    await waitFor(() =>
      expect(
        within(column("Won")).getByRole("button", { name: "Show last 90 days" }),
      ).toBeVisible(),
    );
  });

  it("opens the deal form for a stage from its plus button", async () => {
    stubApi({});
    renderPage();
    await user().click(screen.getByRole("button", { name: "Add deal to Qualified" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Stage")).toHaveTextContent("Qualified");
  });

  it("opens the deal form from the header button", async () => {
    stubApi({});
    renderPage();
    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("says when the pipeline did not load", async () => {
    stubApi({ "GET /pipeline": { status: 500 } });
    renderWithApp(<PipelinePage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The pipeline did not load.");
  });

  it("shows loading while waiting", () => {
    stubApi({ "GET /pipeline": { body: makeBoard([]) } });
    renderWithApp(<PipelinePage />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
});

describe("moving cards", () => {
  it("moves a card to another column at once and tells the server", async () => {
    const calls = stubApi({
      "POST /deals/1/move": { body: makeDeal(1) },
      ...serverBoard({ id: 1, stage: "qualified" }),
    });
    renderPage();
    await drag(1, "col-qualified");
    expect(cardNames("Qualified")).toContain("Alpha");
    expect(cardNames("New")).toEqual(["Bravo"]);
    expect(sentBody(calls, "POST /deals/1/move")).toMatchObject({
      stage: "qualified",
      before_id: 3,
      after_id: null,
    });
  });

  it("puts a card above the one it is dropped on", async () => {
    const calls = stubApi({
      ...serverBoard({ id: 1, stage: "qualified" }),
      "POST /deals/1/move": { body: makeDeal(1) },
    });
    renderPage();
    await drag(1, 3, -5, 1);
    expect(sentBody(calls, "POST /deals/1/move")).toMatchObject({
      stage: "qualified",
      before_id: null,
      after_id: 3,
    });
  });

  it("puts a card below the one it is dropped on when held in its lower half", async () => {
    const calls = stubApi({ ...serverBoard(), "POST /deals/1/move": { body: makeDeal(1) } });
    renderPage();
    await drag(1, 3, 50, 1);
    expect(sentBody(calls, "POST /deals/1/move")).toMatchObject({
      stage: "qualified",
      before_id: 3,
      after_id: null,
    });
  });

  it("reorders inside a column", async () => {
    const calls = stubApi({ ...serverBoard(), "POST /deals/1/move": { body: makeDeal(1) } });
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(1) as never));
    await act(async () => props().onDragEnd!({ ...activeEvent(1), ...overEvent(2) } as never));
    expect(sentBody(calls, "POST /deals/1/move")).toMatchObject({
      stage: "new",
      before_id: 2,
      after_id: null,
    });
  });

  it("does nothing when a card is dropped where it was", async () => {
    const calls = stubApi({ ...serverBoard() });
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(1) as never));
    await act(async () => props().onDragEnd!({ ...activeEvent(1), ...overEvent(1) } as never));
    expect(calls).toHaveLength(0);
  });

  it("does nothing when a card is dropped outside every column", async () => {
    const calls = stubApi({ ...serverBoard() });
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(1) as never));
    await act(async () => props().onDragEnd!({ ...activeEvent(1), over: null } as never));
    expect(calls).toHaveLength(0);
  });

  it("puts the card back when the drag is cancelled", async () => {
    stubApi({});
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(1) as never));
    await act(async () =>
      props().onDragOver!({ ...activeEvent(1), ...overEvent("col-qualified") } as never),
    );
    expect(cardNames("Qualified")).toContain("Alpha");
    await act(async () => props().onDragCancel!(activeEvent(1) as never));
    expect(cardNames("Qualified")).toEqual(["Charlie"]);
  });

  it("ignores a drag over nothing", async () => {
    stubApi({});
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(1) as never));
    await act(async () => props().onDragOver!({ ...activeEvent(1), over: null } as never));
    expect(cardNames("New")).toEqual(["Alpha", "Bravo"]);
  });

  it("puts the card back and says why when the server refuses", async () => {
    stubApi({
      ...serverBoard(),
      "POST /deals/1/move": { status: 404, body: { message: "That deal is gone." } },
    });
    renderPage();
    await drag(1, "col-qualified");
    await waitFor(() => expect(cardNames("New")).toEqual(["Alpha", "Bravo"]));
  });

  it("asks for a close date before reopening a won deal, and waits to move it", async () => {
    const calls = stubApi({ ...serverBoard(), "POST /deals/4/move": { body: makeDeal(4) } });
    renderPage();
    await drag(4, "col-new");
    expect(await screen.findByText(/Delta will move to New/)).toBeInTheDocument();
    expect(cardNames("Won")).toEqual(["Delta"]);
    expect(calls).toHaveLength(0);

    await user().click(screen.getByRole("button", { name: "Reopen deal" }));
    await waitFor(() => expect(sentBody(calls, "POST /deals/4/move")).toBeDefined());
    expect(sentBody(calls, "POST /deals/4/move")).toMatchObject({ stage: "new" });
    expect(sentBody(calls, "POST /deals/4/move")).toHaveProperty("close_date");
  });

  it("drops the reopen when it is cancelled", async () => {
    const calls = stubApi({ ...serverBoard() });
    renderPage();
    await drag(4, "col-new");
    await user().click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/will move to New/)).not.toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("moves a deal between closed columns without asking for a date", async () => {
    const calls = stubApi({ ...serverBoard(), "POST /deals/4/move": { body: makeDeal(4) } });
    renderPage();
    await drag(4, "col-lost");
    await waitFor(() =>
      expect(sentBody(calls, "POST /deals/4/move")).toMatchObject({ stage: "lost" }),
    );
  });

  it("ignores a drop for a deal that is not on the board", async () => {
    const calls = stubApi({ ...serverBoard() });
    renderPage();
    const props = () => dnd.props!;
    await act(async () => props().onDragStart!(activeEvent(999) as never));
    await act(async () =>
      props().onDragEnd!({ ...activeEvent(999), ...overEvent("col-new") } as never),
    );
    expect(calls).toHaveLength(0);
  });
});
