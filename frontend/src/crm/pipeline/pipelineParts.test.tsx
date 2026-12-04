import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import { todayLocal } from "../../lib/dates";
import { makeBoard, makeDeal, renderWithApp } from "../../test-utils";
import { Card, CardView } from "./Card";
import { Column } from "./Column";
import { ReopenDialog } from "./ReopenDialog";
import { SummaryStrip } from "./SummaryStrip";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

describe("SummaryStrip", () => {
  it("shows the board totals and highlights late deals", () => {
    const board = makeBoard([
      makeDeal(1, { value: 2000, probability: 50 }),
      makeDeal(2, { stage: "qualified", value: 1000, probability: 20, late: true }),
    ]);
    render(<SummaryStrip board={board} />);
    expect(screen.getByTestId("board-open-value")).toHaveTextContent("$3,000");
    expect(screen.getByTestId("board-expected")).toHaveTextContent("$1,200");
    expect(screen.getByTestId("board-open-count")).toHaveTextContent("2");
    expect(screen.getByTestId("board-late")).toHaveTextContent("1");
  });

  it("does not highlight when nothing is late", () => {
    render(<SummaryStrip board={makeBoard([makeDeal(1)])} />);
    expect(screen.getByTestId("board-late")).toHaveTextContent("0");
  });
});

describe("Card", () => {
  it("shows the deal, who it is with, and the late chip", () => {
    const deal = makeDeal(1, { name: "Big sale", late: true, value: 5000, probability: 40 });
    render(
      <MemoryRouter>
        <CardView deal={deal} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Big sale")).toBeInTheDocument();
    expect(screen.getByText("$5,000")).toBeInTheDocument();
    expect(screen.getByText(/Acme/)).toBeInTheDocument();
    expect(screen.getByText(/Cara Contact/)).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /40%.*probability/ })).toBeInTheDocument();
  });

  it("copes with no organization, contact or close date", () => {
    const deal = makeDeal(2, {
      organization_name: null,
      contact_name: null,
      close_date: null,
    });
    render(<CardView deal={deal} overlay />);
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  it("opens the deal on click and on Enter", async () => {
    const u = user();
    renderWithApp(
      <Routes>
        <Route path="/" element={<Card deal={makeDeal(7, { name: "Seven" })} />} />
        <Route path="/deals/:id" element={<p>Deal page</p>} />
      </Routes>,
    );
    await u.click(screen.getByRole("button", { name: /Seven/ }));
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });

  it("opens the deal from the keyboard", async () => {
    const u = user();
    renderWithApp(
      <Routes>
        <Route path="/" element={<Card deal={makeDeal(7, { name: "Seven" })} />} />
        <Route path="/deals/:id" element={<p>Deal page</p>} />
      </Routes>,
    );
    screen.getByRole("button", { name: /Seven/ }).focus();
    await u.keyboard("{Enter}");
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });
});

describe("Column", () => {
  const handlers = () => ({ onAdd: vi.fn(), onShowMore: vi.fn(), onToggleClosed: vi.fn() });

  function renderColumn(stage: "new" | "won" | "lost", extra: Partial<{ moreCount: number }> = {}) {
    const deal = makeDeal(1, { stage, value: 2000, probability: 50 });
    const board = makeBoard([deal]);
    const column = board.columns.find((c) => c.stage === stage)!;
    const h = handlers();
    renderWithApp(
      <Column
        column={column}
        cards={column.cards}
        moreCount={extra.moreCount ?? 0}
        closedDays="90"
        {...h}
      />,
    );
    return h;
  }

  it("shows the count and totals, and adds a deal to its stage", async () => {
    const h = renderColumn("new");
    expect(screen.getByTestId("column-total")).toHaveTextContent("$2,000");
    expect(screen.getByTestId("column-expected")).toHaveTextContent("$1,000 exp.");
    await user().click(screen.getByRole("button", { name: "Add deal to New" }));
    expect(h.onAdd).toHaveBeenCalledWith("new");
  });

  it("offers more cards when some are hidden", async () => {
    const h = renderColumn("new", { moreCount: 12 });
    await user().click(screen.getByRole("button", { name: "Show 12 more" }));
    expect(h.onShowMore).toHaveBeenCalledWith("new");
  });

  it("labels the Won column all time and lets closed columns change the range", async () => {
    const h = renderColumn("won");
    expect(screen.getByText(/all time/)).toBeInTheDocument();
    expect(screen.getByText(/Showing last 90 days/)).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Show all" }));
    expect(h.onToggleClosed).toHaveBeenCalled();
  });

  it("has no expected figure for Lost and says when empty", () => {
    const board = makeBoard([]);
    const column = board.columns.find((c) => c.stage === "lost")!;
    renderWithApp(
      <Column column={column} cards={[]} moreCount={0} closedDays="all" {...handlers()} />,
    );
    expect(screen.queryByTestId("column-expected")).not.toBeInTheDocument();
    expect(screen.getByText("No deals")).toBeInTheDocument();
    expect(screen.getByText(/Showing all/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show last 90 days" })).toBeInTheDocument();
  });
});

describe("ReopenDialog", () => {
  function setup() {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ReopenDialog
        dealName="Old deal"
        stage="qualified"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    return { onConfirm, onCancel };
  }

  it("names the deal and stage and confirms a date 30 days out by default", async () => {
    const { onConfirm } = setup();
    expect(screen.getByText(/Old deal will move to Qualified/)).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Reopen deal" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][0] > todayLocal()).toBe(true);
  });

  it("asks for a date when it is cleared", async () => {
    const { onConfirm } = setup();
    const u = user();
    await u.clear(screen.getByLabelText("Expected close date"));
    await u.click(screen.getByRole("button", { name: "Reopen deal" }));
    expect(screen.getByText("Add an expected close date")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("refuses a date in the past", async () => {
    const { onConfirm } = setup();
    const input = screen.getByLabelText("Expected close date");
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "2000-01-01");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await user().click(screen.getByRole("button", { name: "Reopen deal" }));
    expect(screen.getByText("Pick a date of today or later")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels", async () => {
    const { onCancel } = setup();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
