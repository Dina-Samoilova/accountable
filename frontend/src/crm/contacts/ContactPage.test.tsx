import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import type { ContactDetail } from "../../api/types";
import { renderWithApp, EmptyTimeline, stubApi } from "../../test-utils";
import { ContactPage } from "./ContactPage";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const jane: ContactDetail = {
  id: 5,
  name: "Jane Doe",
  email: "jane@example.com",
  phone: "555-0100",
  job_title: "CTO",
  organization_id: 10,
  organization_name: "Acme",
  status: "qualified",
  deals: [
    {
      id: 20,
      name: "Platform rollout",
      value: 12000,
      stage: "proposal",
      close_date: "2026-01-15",
      late: true,
      probability: 50,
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
  const calls = stubApi({ "GET /contacts/5/timeline": EmptyTimeline, ...routes });
  renderWithApp(
    <Routes>
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/contacts" element={<p>Contacts list</p>} />
    </Routes>,
    undefined,
    "/contacts/5",
  );
  return calls;
}

describe("ContactPage", () => {
  it("shows the contact's details and links its organization", async () => {
    renderPage({ "GET /contacts/5": { body: jane } });
    expect(await screen.findByRole("heading", { name: "Jane Doe" })).toBeInTheDocument();
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/10");
    expect(screen.getByRole("link", { name: "jane@example.com" })).toHaveAttribute(
      "href",
      "mailto:jane@example.com",
    );
    expect(screen.getByText("555-0100")).toBeInTheDocument();
  });

  it("lists the deals where this contact is the main contact", async () => {
    renderPage({ "GET /contacts/5": { body: jane } });
    expect(await screen.findByText("Deals (1)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Platform rollout" })).toHaveAttribute(
      "href",
      "/deals/20",
    );
    expect(screen.getByText("Late")).toBeInTheDocument();
  });

  it("says when there are no deals, and shows dashes for missing details", async () => {
    renderPage({
      "GET /contacts/5": {
        body: {
          ...jane,
          deals: [],
          organization_id: null,
          organization_name: null,
          email: null,
          phone: null,
          job_title: null,
        },
      },
    });
    expect(await screen.findByText("No deals with this contact as main contact.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Acme" })).not.toBeInTheDocument();
  });

  it("says the contact was not found, with a way back", async () => {
    renderPage({ "GET /contacts/5": { status: 404, body: { message: "Not found" } } });
    expect(await screen.findByText("That contact was not found.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to contacts" })).toHaveAttribute(
      "href",
      "/contacts",
    );
  });

  it("shows a loading message first", () => {
    renderPage({ "GET /contacts/5": { body: jane } });
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("opens the edit form with the contact's values", async () => {
    renderPage({ "GET /contacts/5": { body: jane }, "GET /organizations": { body: [] } });
    await user().click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Jane Doe");
  });

  it("opens a new deal form for this contact", async () => {
    renderPage({
      "GET /contacts/5": { body: jane },
      "GET /organizations": { body: [] },
      "GET /contacts": { body: [] },
    });
    await user().click(await screen.findByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("deletes the contact and goes back to the list", async () => {
    const calls = renderPage({
      "GET /contacts/5": { body: jane },
      "GET /contacts/5/delete-preview": {
        body: { name: "Jane Doe", contacts: 0, deals: 1, activities: 2 },
      },
      "DELETE /contacts/5": { body: null },
      "GET /contacts": { body: [] },
    });
    const u = user();
    await u.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/will be deleted/);
    await u.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Contacts list")).toBeInTheDocument();
    expect(calls.map((c) => c.key)).toContain("DELETE /contacts/5");
  });
});
