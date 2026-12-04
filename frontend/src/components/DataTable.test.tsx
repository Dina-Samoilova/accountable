import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { type Column, DataTable } from "./DataTable";

interface Person {
  id: number;
  name: string;
  age: number | null;
}

const people: Person[] = [
  { id: 1, name: "Charlie", age: 30 },
  { id: 2, name: "alice", age: 25 },
  { id: 3, name: "Bob", age: null },
];

const columns: Column<Person>[] = [
  { id: "name", header: "Name", value: (p) => p.name },
  {
    id: "age",
    header: "Age",
    value: (p) => p.age,
    align: "right",
    mono: true,
    width: "80px",
  },
];

// jsdom has no layout, so the list is given a size for the virtualizer to draw rows into.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, value: 600 });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, value: 800 });
});

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

function setup(props: Partial<React.ComponentProps<typeof DataTable<Person>>> = {}) {
  return render(
    <DataTable
      data={people}
      columns={columns}
      getRowId={(p) => String(p.id)}
      label="People"
      {...props}
    />,
  );
}

describe("DataTable", () => {
  it("shows a row for each record under its column headers", () => {
    setup();
    expect(screen.getByRole("table", { name: "People" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(names()).toEqual(["Charlie", "alice", "Bob"]);
  });

  it("sorts by a column, ignoring case, then reverses on a second click", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(names()).toEqual(["alice", "Bob", "Charlie"]);
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await userEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(names()).toEqual(["Charlie", "Bob", "alice"]);
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
  });

  it("sorts numbers by value and puts blanks first", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Age" }));
    expect(names()).toEqual(["Bob", "alice", "Charlie"]);
  });

  it("starts in the order it is given", () => {
    setup({ initialSort: { id: "name", desc: true } });
    expect(names()).toEqual(["Charlie", "Bob", "alice"]);
  });

  it("draws only a window of rows from a long list", () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: `Person ${i}`, age: i }));
    setup({ data: many });
    expect(screen.getByRole("table", { name: "People" })).toHaveAttribute("aria-rowcount", "5001");
    expect(screen.getAllByRole("row").length).toBeLessThan(100);
  });

  it("opens a row on click and on Enter", async () => {
    const onRowClick = vi.fn();
    setup({ onRowClick });
    const row = screen.getAllByRole("row")[1];
    await userEvent.click(row);
    expect(onRowClick).toHaveBeenLastCalledWith(people[0]);
    row.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it("has rows that cannot be focused when they do not open anything", () => {
    setup();
    expect(screen.getAllByRole("row")[1]).not.toHaveAttribute("tabindex");
  });

  it("gives each row an actions menu when asked", async () => {
    const onDelete = vi.fn();
    const onRowClick = vi.fn();
    setup({
      onRowClick,
      menu: (p) => ({
        label: `Actions for ${p.name}`,
        items: [{ label: "Delete", onSelect: () => onDelete(p) }],
      }),
    });
    expect(screen.getByRole("columnheader", { name: "Actions" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Charlie" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(people[0]);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("shows the empty message when there is no data", () => {
    setup({ data: [], empty: <p>No people yet.</p> });
    expect(screen.getByText("No people yet.")).toBeInTheDocument();
  });

  it("says there are no matches when a search leaves nothing", () => {
    setup({ data: [] });
    expect(screen.getByText("No matches.")).toBeInTheDocument();
  });

  it("shows a custom no-matches message", () => {
    setup({ data: [], noMatches: <p>Nobody found.</p> });
    expect(screen.getByText("Nobody found.")).toBeInTheDocument();
  });
});
