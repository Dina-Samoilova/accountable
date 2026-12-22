import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { keys } from "../../api/keys";
import type { Contact, Deal } from "../../api/types";
import { makeEntry, renderWithApp, stubApi, STAMPS } from "../../test-utils";
import { ActivityForm } from "./ActivityForm";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

afterEach(() => vi.unstubAllGlobals());

const contact = (id: number, name: string): Contact => ({
  ...STAMPS,
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id: 1,
  organization_name: "Acme",
  status: "lead",
});
const deal = (id: number, name: string): Deal => ({
  ...STAMPS,
  id,
  name,
  organization_id: 1,
  organization_name: "Acme",
  contact_id: null,
  contact_name: null,
  stage: "new",
  value: 1000,
  probability: 5,
  close_date: "2999-01-01",
  position: 1,
  late: false,
});

function renderForm(props: Partial<React.ComponentProps<typeof ActivityForm>> = {}) {
  const onOpenChange = vi.fn();
  renderWithApp(<ActivityForm open onOpenChange={onOpenChange} {...props} />, (qc) => {
    qc.setQueryData(keys.contacts, [contact(1, "Ada Lovelace"), contact(2, "Grace Hopper")]);
    qc.setQueryData(keys.deals, [deal(10, "Website redesign")]);
  });
  return onOpenChange;
}

describe("ActivityForm without a record (the dashboard)", () => {
  it("asks for a contact or a deal before saving", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    renderForm();
    const u = user();
    await u.type(screen.getByLabelText("Description"), "Followed up");
    await u.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Pick a contact or a deal")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("logs on the chosen contact and closes", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    const onOpenChange = renderForm();
    const u = user();
    await u.click(screen.getByRole("combobox", { name: "Contact" }));
    await u.click(await screen.findByRole("option", { name: /Grace Hopper/ }));
    await u.type(screen.getByLabelText("Description"), "Followed up");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls[0]).toMatchObject({
      key: "POST /activities",
      body: { description: "Followed up", contact_id: 2, deal_id: null },
    });
  });

  it("switches to a deal picker and forgets the contact", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    const onOpenChange = renderForm();
    const u = user();
    await u.click(screen.getByRole("combobox", { name: "Log on a" }));
    await u.click(screen.getByRole("option", { name: "Deal" }));
    await u.click(screen.getByRole("combobox", { name: "Deal" }));
    await u.click(await screen.findByRole("option", { name: /Website redesign/ }));
    await u.type(screen.getByLabelText("Description"), "Kickoff");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls[0].body).toMatchObject({ deal_id: 10, contact_id: null });
  });
});

describe("ActivityForm for a record", () => {
  it("has no picker and logs on the record", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    renderForm({ target: { dealId: 10 } });
    const u = user();
    expect(screen.queryByLabelText("Log on a")).not.toBeInTheDocument();
    await u.type(screen.getByLabelText("Description"), "Kickoff");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({ deal_id: 10, contact_id: null });
  });

  it("shows the server's message when saving fails", async () => {
    stubApi({ "POST /activities": { status: 403, body: { message: "Read only right now" } } });
    renderForm({ target: { contactId: 1 } });
    const u = user();
    await u.type(screen.getByLabelText("Description"), "Hello");
    await u.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Read only right now")).toBeInTheDocument();
  });
});

describe("ActivityForm editing an entry", () => {
  const existing = makeEntry({
    id: 4,
    kind: "email",
    description: "Sent the quote",
    date: "2026-02-01",
    follow_up_date: "2999-03-01",
    contact_id: null,
    deal_id: 10,
  });

  it("starts with the entry's values and no picker", () => {
    stubApi({ "PATCH /activities/4": { body: existing } });
    renderForm({ activity: existing });
    expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Sent the quote");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-02-01");
    expect(screen.getByLabelText("Follow-up date (optional)")).toHaveValue("2999-03-01");
    expect(screen.getByRole("radio", { name: "Email" })).toBeChecked();
    expect(screen.queryByLabelText("Log on a")).not.toBeInTheDocument();
  });

  it("saves changes to the entry without touching its link", async () => {
    const calls = stubApi({ "PATCH /activities/4": { body: existing } });
    const onOpenChange = renderForm({ activity: existing });
    const u = user();
    await u.clear(screen.getByLabelText("Description"));
    await u.type(screen.getByLabelText("Description"), "Sent the new quote");
    await u.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls[0]).toMatchObject({
      key: "PATCH /activities/4",
      body: { description: "Sent the new quote", kind: "email" },
    });
    expect(calls[0].body).not.toHaveProperty("deal_id");
  });

  it("cancels without saving", async () => {
    const calls = stubApi({ "PATCH /activities/4": { body: existing } });
    const onOpenChange = renderForm({ activity: existing });
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls).toHaveLength(0);
  });
});
