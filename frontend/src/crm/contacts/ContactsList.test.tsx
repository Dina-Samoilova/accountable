import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { keys } from "../../api/keys";
import type { Contact } from "../../api/types";
import { renderWithApp, stubApi, STAMPS } from "../../test-utils";
import { ContactsList } from "./ContactsList";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const contact = (
  id: number,
  name: string,
  status: Contact["status"],
  organization: string | null = null,
): Contact => ({
  ...STAMPS,
  id,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: null,
  job_title: null,
  organization_id: organization ? 10 : null,
  organization_name: organization,
  status,
});

const people = [
  contact(1, "Jane Doe", "lead", "Acme"),
  contact(2, "Omar Ali", "qualified"),
  contact(3, "Priya Rao", "customer"),
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderList(data: Contact[] | null = people) {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<ContactsList />} />
      <Route path="/contacts/:id" element={<p>Contact page</p>} />
    </Routes>,
    (qc) => data && qc.setQueryData(keys.contacts, data),
  );
}

describe("ContactsList", () => {
  it("lists every contact with the number of people", () => {
    renderList();
    expect(screen.getByText("3 people")).toBeInTheDocument();
    for (const name of ["Jane Doe", "Omar Ali", "Priya Rao"]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
  });

  it("filters by status from the tabs, which show the counts", async () => {
    renderList();
    await user().click(screen.getByRole("tab", { name: /Qualified/ }));
    expect(screen.getByText("Omar Ali")).toBeInTheDocument();
    expect(screen.queryByText("Jane Doe")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Customer/ })).toHaveTextContent("1");
  });

  it("narrows the list as you search", async () => {
    renderList();
    await user().type(screen.getByRole("searchbox", { name: "Filter contacts" }), "priya");
    expect(screen.getByText("Priya Rao")).toBeInTheDocument();
    expect(screen.queryByText("Omar Ali")).not.toBeInTheDocument();
  });

  it("opens a contact's page from its row", async () => {
    renderList();
    await user().click(screen.getByText("Omar Ali"));
    expect(await screen.findByText("Contact page")).toBeInTheDocument();
  });

  it("links the organization", async () => {
    renderList();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/10");
  });

  it("shows an empty state that offers to add a contact", async () => {
    stubApi({ "GET /organizations": { body: [] } });
    renderList([]);
    expect(screen.getByText("No contacts yet.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Add contact" });
    await user().click(buttons[buttons.length - 1]);
    expect(screen.getByRole("heading", { name: "Add contact" })).toBeInTheDocument();
  });

  it("says when the list did not load", async () => {
    stubApi({ "GET /contacts": { status: 500 } });
    renderList(null);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("The contacts did not load.");
  });

  it("edits a contact from its row menu", async () => {
    stubApi({ "GET /organizations": { body: [] } });
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Jane Doe" }));
    await u.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Jane Doe");
  });

  it("deletes a contact from its row menu after confirming", async () => {
    const calls = stubApi({
      "GET /contacts/1/delete-preview": {
        body: { name: "Jane Doe", contacts: 0, deals: 0, activities: 0 },
      },
      "DELETE /contacts/1": { status: 200 },
      "GET /contacts": { body: people.slice(1) },
    });
    renderList();
    const u = user();
    await u.click(screen.getByRole("button", { name: "Actions for Jane Doe" }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Nothing else is linked to this contact.");
    await u.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain("DELETE /contacts/1"));
  });
});
