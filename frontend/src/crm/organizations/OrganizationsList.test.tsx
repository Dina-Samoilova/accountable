import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { keys } from "../../api/keys";
import type { OrganizationListItem } from "../../api/types";
import { renderWithApp, stubApi, STAMPS } from "../../test-utils";
import { OrganizationsList } from "./OrganizationsList";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const org = (id: number, name: string, industry: string | null): OrganizationListItem => ({
  ...STAMPS,
  id,
  name,
  website: null,
  industry,
  notes: null,
  contact_count: 2,
  deal_count: 1,
  open_pipeline_value: 5000,
});

const companies = [
  org(1, "Acme", "Software"),
  org(2, "Harbor Health", "Healthcare"),
  org(3, "Keystone", null),
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderList(data: OrganizationListItem[] | null = companies) {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<OrganizationsList />} />
      <Route path="/organizations/:id" element={<p>Organization page</p>} />
    </Routes>,
    (qc) => data && qc.setQueryData(keys.organizations, data),
  );
}

describe("OrganizationsList", () => {
  it("lists every organization with the number of companies", () => {
    renderList();
    expect(screen.getByText("3 companies")).toBeInTheDocument();
    for (const name of ["Acme", "Harbor Health", "Keystone"]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByText("Software")).toBeInTheDocument();
  });

  it("narrows the list as you search", async () => {
    renderList();
    await user().type(screen.getByRole("searchbox", { name: "Filter organizations" }), "harbor");
    expect(screen.getByText("Harbor Health")).toBeInTheDocument();
    expect(screen.queryByText("Acme")).not.toBeInTheDocument();
  });

  it("opens an organization's page from its row", async () => {
    renderList();
    await user().click(screen.getByText("Harbor Health"));
    expect(await screen.findByText("Organization page")).toBeInTheDocument();
  });

  it("shows an empty state that offers to add an organization", async () => {
    stubApi({ "GET /organizations": { body: [] } });
    renderList([]);
    expect(screen.getByText("No organizations yet.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Add organization" });
    await user().click(buttons[buttons.length - 1]);
    expect(screen.getByRole("heading", { name: "Add organization" })).toBeInTheDocument();
  });

  it("says when the list did not load", async () => {
    stubApi({ "GET /organizations": { status: 500 } });
    renderList(null);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("The organizations did not load.");
  });

  it("edits an organization from its row menu", async () => {
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Acme" }));
    await u.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Acme");
  });

  it("deletes an organization from its row menu after confirming", async () => {
    const calls = stubApi({
      "GET /organizations/1/delete-preview": {
        body: { name: "Acme", contacts: 0, deals: 0, activities: 0 },
      },
      "DELETE /organizations/1": { body: null },
      "GET /organizations": { body: companies.slice(1) },
    });
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Acme" }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("It has no contacts or deals.");
    await u.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain("DELETE /organizations/1"));
  });
});
