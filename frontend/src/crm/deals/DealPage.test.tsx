import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { keys } from "../../api/keys";
import type { Deal } from "../../api/types";
import { SAM, makeDeal, renderWithApp, stubApi } from "../../test-utils";
import { DealPage } from "./DealPage";
import { LateChip } from "./LateChip";
import { StageChip } from "./StageChip";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const timelineRoute = { "GET /deals/9/timeline": { body: { items: [], next_cursor: null } } };

function renderPage(deal: Deal | null) {
  return renderWithApp(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<p>Deals list</p>} />
    </Routes>,
    (qc) => {
      if (deal) qc.setQueryData(keys.deal(9), deal);
      qc.setQueryData(keys.organizations, []);
      qc.setQueryData(keys.contacts, []);
    },
    "/deals/9",
  );
}

describe("DealPage", () => {
  it("ends the details with who added it and who last changed it", () => {
    stubApi(timelineRoute);
    const sample = { name: "Sample data", email: null };
    renderPage(makeDeal(9, { created_by: sample, updated_by: SAM }));
    const added = screen.getByText("Added by").closest("div");
    expect(added).toHaveTextContent("Sample data, Jan 10, 2026");
    const changed = screen.getByText("Last changed by").closest("div");
    expect(changed).toHaveTextContent("Sam Lee, Jan 10, 2026");
    expect(changed?.parentElement?.lastElementChild).toBe(changed);
  });

  it("shows the deal and links to its organization and contact", () => {
    stubApi(timelineRoute);
    renderPage(
      makeDeal(9, { name: "Nine", value: 7500, probability: 60, stage: "proposal", late: true }),
    );
    expect(screen.getByRole("heading", { name: "Nine" })).toBeInTheDocument();
    expect(screen.getByText("$7,500")).toBeInTheDocument();
    expect(screen.getByText("Expected close")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
    expect(screen.getByRole("link", { name: "Cara Contact" })).toHaveAttribute(
      "href",
      "/contacts/5",
    );
  });

  it("says Closed for a won deal and copes with no organization or contact", () => {
    stubApi(timelineRoute);
    renderPage(
      makeDeal(9, {
        stage: "won",
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
      }),
    );
    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cara Contact" })).not.toBeInTheDocument();
  });

  it("opens the edit form with the deal filled in", async () => {
    stubApi(timelineRoute);
    renderPage(makeDeal(9, { name: "Nine" }));
    await user().click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByDisplayValue("Nine")).toBeInTheDocument();
  });

  it("deletes the deal and goes back to the list", async () => {
    stubApi({
      ...timelineRoute,
      "GET /deals/9/delete-preview": { body: { activities: 0, contacts: 0, deals: 0 } },
      "DELETE /deals/9": { status: 204 },
    });
    renderPage(makeDeal(9, { name: "Nine" }));
    const u = user();
    await u.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await u.click(await within(dialog).findByRole("button", { name: "Delete", hidden: true }));
    expect(await screen.findByText("Deals list")).toBeInTheDocument();
  });

  it("says the deal was not found when the server has no such deal", async () => {
    stubApi({ "GET /deals/9": { status: 404, body: { message: "gone" } } });
    renderPage(null);
    expect(await screen.findByText("That deal was not found.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to deals" })).toBeInTheDocument();
  });

  it("shows loading while waiting", () => {
    stubApi({ "GET /deals/9": { body: makeDeal(9) } });
    renderPage(null);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
});

describe("chips", () => {
  it("StageChip names the stage", () => {
    renderWithApp(<StageChip stage="negotiation" />);
    expect(screen.getByText("Negotiation")).toBeInTheDocument();
  });

  it("LateChip says Late unless told otherwise", () => {
    renderWithApp(
      <>
        <LateChip />
        <LateChip>3 days late</LateChip>
      </>,
    );
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("3 days late")).toBeInTheDocument();
  });
});
