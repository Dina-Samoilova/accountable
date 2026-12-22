import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { keys } from "../../api/keys";
import type { Contact, OrganizationListItem } from "../../api/types";
import { renderWithApp, STAMPS } from "../../test-utils";
import { DealForm } from "./DealForm";

const org = (id: number, name: string): OrganizationListItem => ({
  ...STAMPS,
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_pipeline_value: 0,
});
const contact = (
  id: number,
  name: string,
  organization_id: number | null,
  organization_name: string | null,
): Contact => ({
  ...STAMPS,
  id,
  name,
  email: `${name}@x.com`,
  phone: null,
  job_title: null,
  organization_id,
  organization_name,
  status: "lead",
});

function renderForm() {
  return renderWithApp(<DealForm open onOpenChange={() => {}} />, (qc) => {
    qc.setQueryData(keys.organizations, [org(1, "Acme"), org(2, "Beta")]);
    qc.setQueryData(keys.contacts, [
      contact(10, "Bob Beta", 2, "Beta"),
      contact(11, "Cara Acme", 1, "Acme"),
      contact(12, "Dan Loose", null, null),
      contact(13, "Jane Acme", 1, "Acme"),
    ]);
  });
}

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

describe("DealForm", () => {
  it("changing the stage updates the probability field", async () => {
    renderForm();
    const u = user();
    expect(screen.getByLabelText("Probability")).toHaveValue("5");
    await u.click(screen.getByRole("combobox", { name: "Stage" }));
    await u.click(screen.getByRole("option", { name: "Negotiation" }));
    expect(screen.getByLabelText("Probability")).toHaveValue("70");
    await u.click(screen.getByRole("combobox", { name: "Stage" }));
    await u.click(screen.getByRole("option", { name: "Proposal" }));
    expect(screen.getByLabelText("Probability")).toHaveValue("50");
  });

  it("closing a deal puts today in the close date and locks it", async () => {
    renderForm();
    const u = user();
    await u.click(screen.getByRole("combobox", { name: "Stage" }));
    await u.click(screen.getByRole("option", { name: "Won" }));
    expect(screen.getByLabelText("Close date")).toBeDisabled();
    expect(screen.getByLabelText("Probability")).toHaveValue("100");
  });

  it("saving with no organization shows 'Pick an organization'", async () => {
    renderForm();
    const u = user();
    await u.type(screen.getByLabelText("Name"), "Website rebuild");
    await u.type(screen.getByLabelText("Value"), "5000");
    await u.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pick an organization");
  });

  it("the main contact picker lists the chosen organization's contacts first", async () => {
    renderForm();
    const u = user();
    await u.click(screen.getByRole("combobox", { name: "Organization" }));
    await u.click(await screen.findByRole("option", { name: "Acme" }));

    await u.click(screen.getByRole("combobox", { name: "Main contact" }));
    const listbox = await screen.findByRole("listbox", { name: "Main contact" });
    const names = within(listbox)
      .getAllByRole("option")
      .map((o) => o.textContent ?? "");
    // The two Acme contacts come first, then everyone else.
    expect(names[0]).toContain("Cara Acme");
    expect(names[1]).toContain("Jane Acme");
    expect(names.slice(2).map((n) => n.split(" at ")[0].trim())).toEqual(["Bob Beta", "Dan Loose"]);
    expect(screen.getByText("At Acme")).toBeInTheDocument();
    expect(within(listbox).getByText("Everyone else")).toBeInTheDocument();
  });
});
