import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import type { OrganizationDetail } from "../../api/types";
import { renderWithApp, EmptyTimeline, stubApi, SAM, STAMPS } from "../../test-utils";
import { OrganizationPage } from "./OrganizationPage";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const acme: OrganizationDetail = {
  ...STAMPS,
  updated_by: SAM,
  updated_at: "2026-02-03T10:00:00Z",
  id: 10,
  name: "Acme",
  website: "https://acme.example",
  industry: "Software",
  notes: "Big account",
  contacts: [
    {
      ...STAMPS,
      id: 5,
      name: "Jane Doe",
      email: "jane@acme.example",
      phone: null,
      job_title: "CTO",
      organization_id: 10,
      organization_name: "Acme",
      status: "customer",
    },
  ],
  deals: [
    {
      ...STAMPS,
      id: 20,
      name: "Platform rollout",
      value: 12000,
      stage: "negotiation",
      close_date: "2026-01-15",
      late: false,
      probability: 70,
      position: 1,
      contact_id: 5,
      contact_name: "Jane Doe",
      organization_id: 10,
      organization_name: "Acme",
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

function renderPage(routes: Parameters<typeof stubApi>[0]) {
  const calls = stubApi({ "GET /organizations/10/timeline": EmptyTimeline, ...routes });
  renderWithApp(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<p>Organizations list</p>} />
    </Routes>,
    undefined,
    "/organizations/10",
  );
  return calls;
}

describe("OrganizationPage", () => {
  it("ends the details with who added it and who last changed it", async () => {
    renderPage({ "GET /organizations/10": { body: acme } });
    const added = await screen.findByText("Added by");
    expect(added.closest("div")).toHaveTextContent("Jane Smith, Jan 10, 2026");
    const changed = screen.getByText("Last changed by").closest("div");
    expect(changed).toHaveTextContent("Sam Lee, Feb 3, 2026");
    expect(changed?.parentElement?.lastElementChild).toBe(changed);
    expect(screen.getByText("Sam Lee")).toHaveAttribute("title", "sam.lee@acme.com");
  });

  it("shows the organization's details", async () => {
    renderPage({ "GET /organizations/10": { body: acme } });
    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "https://acme.example" })).toHaveAttribute(
      "href",
      "https://acme.example",
    );
    expect(screen.getByText("Big account")).toBeInTheDocument();
  });

  it("lists its contacts and deals as links", async () => {
    renderPage({ "GET /organizations/10": { body: acme } });
    expect(await screen.findByText("Contacts (1)")).toBeInTheDocument();
    expect(screen.getByText("Deals (1)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Jane Doe" })).toHaveAttribute("href", "/contacts/5");
    expect(screen.getByRole("link", { name: "Platform rollout" })).toHaveAttribute(
      "href",
      "/deals/20",
    );
  });

  it("says when there are no contacts or deals", async () => {
    renderPage({
      "GET /organizations/10": {
        body: { ...acme, contacts: [], deals: [], website: null, industry: null, notes: null },
      },
    });
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  });

  it("says the organization was not found, with a way back", async () => {
    renderPage({ "GET /organizations/10": { status: 404, body: { message: "Not found" } } });
    expect(await screen.findByText("That organization was not found.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to organizations" })).toHaveAttribute(
      "href",
      "/organizations",
    );
  });

  it("shows a loading message first", () => {
    renderPage({ "GET /organizations/10": { body: acme } });
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("opens the edit form with the organization's values", async () => {
    renderPage({ "GET /organizations/10": { body: acme }, "GET /organizations": { body: [] } });
    await user().click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Acme");
  });

  it("opens a new contact form for this organization", async () => {
    renderPage({ "GET /organizations/10": { body: acme }, "GET /organizations": { body: [] } });
    await user().click(await screen.findByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("heading", { name: "Add contact" })).toBeInTheDocument();
  });

  it("opens a new deal form for this organization", async () => {
    renderPage({
      "GET /organizations/10": { body: acme },
      "GET /organizations": { body: [] },
      "GET /contacts": { body: [] },
    });
    await user().click(await screen.findByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("deletes the organization and goes back to the list", async () => {
    const calls = renderPage({
      "GET /organizations/10": { body: acme },
      "GET /organizations/10/delete-preview": {
        body: { name: "Acme", contacts: 1, deals: 1, activities: 0 },
      },
      "DELETE /organizations/10": { body: null },
      "GET /organizations": { body: [] },
    });
    const u = user();
    await u.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/will be kept with no organization/);
    await u.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Organizations list")).toBeInTheDocument();
    expect(calls.map((c) => c.key)).toContain("DELETE /organizations/10");
  });
});
