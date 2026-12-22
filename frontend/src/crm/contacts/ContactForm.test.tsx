import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Contact } from "../../api/types";
import { renderWithApp, stubApi, STAMPS } from "../../test-utils";
import { ContactForm } from "./ContactForm";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const organizations = [
  {
    id: 10,
    name: "Acme",
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    deal_count: 0,
    open_pipeline_value: 0,
  },
];

const saved: Contact = {
  ...STAMPS,
  id: 5,
  name: "Jane Doe",
  email: "jane@example.com",
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
};

afterEach(() => vi.unstubAllGlobals());

function renderForm(routes: Parameters<typeof stubApi>[0] = {}, props = {}) {
  const calls = stubApi({ "GET /organizations": { body: organizations }, ...routes });
  const onOpenChange = vi.fn();
  const onSaved = vi.fn();
  renderWithApp(<ContactForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />);
  return { calls, onOpenChange, onSaved };
}

async function fillAndSave(name: string, email: string) {
  const u = user();
  await u.type(screen.getByLabelText("Name"), name);
  await u.type(screen.getByLabelText("Email"), email);
  await u.click(screen.getByRole("button", { name: "Save" }));
}

describe("ContactForm", () => {
  it("saves a new contact, then closes and reports it", async () => {
    const { calls, onOpenChange, onSaved } = renderForm({ "POST /contacts": { body: saved } });
    await fillAndSave("Jane Doe", "jane@example.com");
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.find((c) => c.key === "POST /contacts")?.body).toMatchObject({
      name: "Jane Doe",
      email: "jane@example.com",
      status: "lead",
    });
  });

  it("starts with the values it was given", async () => {
    const { calls } = renderForm(
      { "POST /contacts": { body: saved } },
      { initial: { organization_id: 10 } },
    );
    await vi.waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Acme"),
    );
    await fillAndSave("Jane Doe", "jane@example.com");
    await vi.waitFor(() =>
      expect(calls.find((c) => c.key === "POST /contacts")?.body).toMatchObject({
        organization_id: 10,
      }),
    );
  });

  it("lets you pick an organization", async () => {
    renderForm();
    const u = user();
    await u.click(screen.getByRole("combobox", { name: "Organization" }));
    await u.click(await screen.findByRole("option", { name: /Acme/ }));
    expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Acme");
  });

  it("edits an existing contact with its values filled in", async () => {
    const existing = { ...saved, job_title: "CTO", phone: "555-0100" };
    const { calls } = renderForm(
      { "PATCH /contacts/5": { body: { ...existing, name: "Jane Roe" } } },
      { contact: existing },
    );
    expect(screen.getByRole("heading", { name: "Edit contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Job title")).toHaveValue("CTO");
    expect(screen.getByLabelText("Phone")).toHaveValue("555-0100");
    const u = user();
    await u.clear(screen.getByLabelText("Name"));
    await u.type(screen.getByLabelText("Name"), "Jane Roe");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain("PATCH /contacts/5"));
  });

  it("asks for a name and an email or phone before saving", async () => {
    const { calls } = renderForm();
    await user().click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Add a name")).toBeInTheDocument();
    expect(screen.getByText("Add an email or a phone number")).toBeInTheDocument();
    expect(calls.map((c) => c.key)).not.toContain("POST /contacts");
  });

  it("offers the existing contact when the email is taken", async () => {
    renderForm({
      "POST /contacts": {
        status: 409,
        body: { id: 3, name: "Jane Doe", message: "Jane Doe already has that email." },
      },
    });
    await fillAndSave("Jane Doe", "jane@example.com");
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent("Jane Doe already has that email.");
    expect(screen.getByRole("link", { name: "Jane Doe" })).toHaveAttribute("href", "/contacts/3");
  });

  it("shows the server's message under the field it belongs to", async () => {
    renderForm({
      "POST /contacts": { status: 422, body: { errors: { email: "That email is not allowed" } } },
    });
    await fillAndSave("Jane Doe", "jane@example.com");
    expect(await screen.findByText("That email is not allowed")).toBeInTheDocument();
  });

  it("shows a general message when the save fails", async () => {
    renderForm({ "POST /contacts": { status: 500 } });
    await fillAndSave("Jane Doe", "jane@example.com");
    expect(await screen.findByText("Something went wrong. Try again.")).toBeInTheDocument();
  });

  it("closes from Cancel without saving", async () => {
    const { calls, onOpenChange } = renderForm();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.map((c) => c.key)).not.toContain("POST /contacts");
  });
});
