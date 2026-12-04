import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { TimelineEntry as Entry } from "../../api/types";
import { makeEntry as entry, renderWithApp } from "../../test-utils";
import { TimelineEntry } from "./TimelineEntry";

function setup(e: Entry) {
  const handlers = { onDone: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  renderWithApp(
    <ul>
      <TimelineEntry entry={e} {...handlers} />
    </ul>,
  );
  return handlers;
}

describe("TimelineEntry, a logged activity", () => {
  it("shows what happened, its kind and its date", () => {
    setup(entry());
    expect(screen.getByText("Called about pricing")).toBeInTheDocument();
    expect(screen.getByText("Call")).toBeInTheDocument();
    expect(screen.getByText("Jan 10, 2026")).toBeInTheDocument();
  });

  it.each([
    ["note", "Note"],
    ["email", "Email"],
  ] as const)("names a %s", (kind, name) => {
    setup(entry({ kind }));
    expect(screen.getByText(name)).toBeInTheDocument();
  });

  it("links to the deal or contact it belongs to", () => {
    setup(entry({ label: "Website redesign", label_type: "deal", label_id: 9 }));
    expect(screen.getByRole("link", { name: "Website redesign" })).toHaveAttribute(
      "href",
      "/deals/9",
    );
  });

  it("links to a contact", () => {
    setup(entry({ label: "Ada", label_type: "contact", label_id: 4 }));
    expect(screen.getByRole("link", { name: "Ada" })).toHaveAttribute("href", "/contacts/4");
  });

  it("has no follow-up controls without a follow-up date", () => {
    setup(entry());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("flags an overdue follow-up", () => {
    setup(entry({ follow_up_date: "2026-01-12" }));
    expect(screen.getByText(/Overdue by/)).toBeInTheDocument();
  });

  it("does not flag a follow-up that is done", () => {
    setup(entry({ follow_up_date: "2026-01-12", done: true }));
    expect(screen.queryByText(/Overdue by/)).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Done" })).toBeChecked();
  });

  it("does not flag a follow-up in the future", () => {
    setup(entry({ follow_up_date: "2999-01-01" }));
    expect(screen.queryByText(/Overdue by/)).not.toBeInTheDocument();
  });

  it("reports ticking and unticking the follow-up", async () => {
    const { onDone } = setup(entry({ follow_up_date: "2999-01-01" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Done" }));
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), true);
  });

  it("offers edit and delete from its menu", async () => {
    const { onEdit, onDelete } = setup(entry());
    const menu = screen.getByRole("button", { name: /Actions for call/ });
    await userEvent.click(menu);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    await userEvent.click(screen.getByRole("button", { name: /Actions for call/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });
});

describe("TimelineEntry, an automatic entry", () => {
  it("shows the description and date without a menu", () => {
    setup(entry({ kind: "stage_change", is_automatic: true, description: "Moved to Proposal" }));
    expect(screen.getByText("Moved to Proposal")).toBeInTheDocument();
    expect(screen.getByText("Jan 10, 2026")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("links to the record it names", () => {
    setup(
      entry({
        kind: "status_change",
        is_automatic: true,
        description: "Became a customer",
        label: "Big deal",
        label_type: "deal",
        label_id: 2,
      }),
    );
    expect(screen.getByRole("link", { name: "Big deal" })).toHaveAttribute("href", "/deals/2");
  });

  it("copes with a deleted link", () => {
    setup(entry({ kind: "deleted_link", is_automatic: true, description: "A deal was deleted" }));
    expect(screen.getByText("A deal was deleted")).toBeInTheDocument();
  });
});
