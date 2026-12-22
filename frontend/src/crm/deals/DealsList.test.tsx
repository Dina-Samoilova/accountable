import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Route, Routes } from "react-router-dom";
import { keys } from "../../api/keys";
import type { Deal } from "../../api/types";
import { makeDeal, renderWithApp, stubApi } from "../../test-utils";
import { DealsList } from "./DealsList";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

afterEach(() => vi.restoreAllMocks());

const deals: Deal[] = [
  makeDeal(1, { name: "Alpha rollout", stage: "new" }),
  makeDeal(2, { name: "Bravo upgrade", stage: "negotiation", late: true }),
  makeDeal(3, {
    name: "Charlie renewal",
    stage: "won",
    organization_id: null,
    organization_name: null,
  }),
  makeDeal(4, {
    name: "Delta pilot",
    stage: "lost",
    contact_id: null,
    contact_name: null,
    close_date: null,
  }),
];

function renderList(data: Deal[] | null = deals) {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<DealsList />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    (qc) => {
      if (data) qc.setQueryData(keys.deals, data);
      qc.setQueryData(keys.organizations, []);
      qc.setQueryData(keys.contacts, []);
    },
  );
}

describe("DealsList", () => {
  it("shows open deals first and counts each tab", () => {
    stubApi({});
    renderList();
    expect(screen.getByText("Alpha rollout")).toBeInTheDocument();
    expect(screen.getByText("Bravo upgrade")).toBeInTheDocument();
    expect(screen.queryByText("Charlie renewal")).not.toBeInTheDocument();
    expect(screen.getByText("2 open")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Won/ })).toHaveTextContent("1");
    expect(screen.getByRole("tab", { name: /All/ })).toHaveTextContent("4");
  });

  it("marks late deals", () => {
    stubApi({});
    renderList();
    expect(screen.getByText("Late")).toBeInTheDocument();
  });

  it("filters by the Won, Lost and All tabs", async () => {
    stubApi({});
    renderList();
    const u = user();
    await u.click(screen.getByRole("tab", { name: /Won/ }));
    expect(screen.getByText("Charlie renewal")).toBeInTheDocument();
    expect(screen.getByText("No organization")).toBeInTheDocument();
    await u.click(screen.getByRole("tab", { name: /Lost/ }));
    expect(screen.getByText("Delta pilot")).toBeInTheDocument();
    await u.click(screen.getByRole("tab", { name: /All/ }));
    expect(screen.getByText("Alpha rollout")).toBeInTheDocument();
    expect(screen.getByText("Delta pilot")).toBeInTheDocument();
  });

  it("searches by name", async () => {
    stubApi({});
    renderList();
    await user().type(screen.getByRole("searchbox", { name: "Filter deals" }), "bravo");
    expect(screen.getByText("Bravo upgrade")).toBeInTheDocument();
    expect(screen.queryByText("Alpha rollout")).not.toBeInTheDocument();
  });

  it("opens a deal when its row is clicked", async () => {
    stubApi({});
    renderList();
    await user().click(screen.getByText("Alpha rollout"));
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });

  it("opens the add form", async () => {
    stubApi({});
    renderList();
    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("opens the edit form from the row menu", async () => {
    stubApi({});
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Alpha rollout" }));
    await u.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByDisplayValue("Alpha rollout")).toBeInTheDocument();
  });

  it("deletes a deal after confirming", async () => {
    const calls = stubApi({
      "GET /deals/1/delete-preview": { body: { activities: 2, contacts: 0, deals: 0 } },
      "DELETE /deals/1": { status: 204 },
      "GET /deals": { body: deals.slice(1) },
    });
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Alpha rollout" }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await u.click(await within(dialog).findByRole("button", { name: "Delete", hidden: true }));
    await vi.waitFor(() => expect(calls.some((call) => call.key === "DELETE /deals/1")).toBe(true));
  });

  it("invites adding the first deal when there are none", async () => {
    stubApi({});
    renderList([]);
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    await user().click(screen.getAllByRole("button", { name: "Add deal" })[1]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("says when the deals did not load", async () => {
    stubApi({ "GET /deals": { status: 500 } });
    renderList(null);
    expect(await screen.findByRole("alert")).toHaveTextContent("The deals did not load.");
  });

  it("shows loading while waiting", () => {
    stubApi({ "GET /deals": { body: [] } });
    renderList(null);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
});
