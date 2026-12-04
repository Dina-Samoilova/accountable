import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { keys } from "../../api/keys";
import type { Contact, Deal, OrganizationListItem } from "../../api/types";
import { renderWithApp } from "../../test-utils";
import { QuickSearch } from "./QuickSearch";
import { MAX_RESULTS, quickSearch } from "./searchRecords";

const org = (id: number, name: string): OrganizationListItem => ({
  id,
  name,
  website: null,
  industry: "Retail",
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_pipeline_value: 0,
});
const contact = (id: number, name: string): Contact => ({
  id,
  name,
  email: "x@y.com",
  phone: null,
  job_title: null,
  organization_id: 1,
  organization_name: "Acme",
  status: "lead",
});
const deal = (id: number, name: string): Deal => ({
  id,
  name,
  organization_id: 1,
  organization_name: "Acme",
  contact_id: null,
  contact_name: null,
  stage: "new",
  value: 1,
  probability: 5,
  close_date: "2027-01-01",
  position: id,
  late: false,
});

const orgs = [org(1, "Acme Corp"), org(2, "Beta Ltd"), org(3, "ACME Labs")];
const people = [contact(1, "Jane Smith"), contact(2, "Bob Acme")];
const sales = [deal(1, "Acme website"), deal(2, "Beta rollout")];

describe("quickSearch", () => {
  it("matches organization, contact and deal names, ignoring case", () => {
    const groups = quickSearch({ organizations: orgs, contacts: people, deals: sales }, "acme");
    expect(groups.map((g) => [g.type, g.results.map((r) => r.label)])).toEqual([
      ["organization", ["Acme Corp", "ACME Labs"]],
      ["contact", ["Bob Acme"]],
      ["deal", ["Acme website"]],
    ]);
  });

  it("links each result to its page", () => {
    const groups = quickSearch({ organizations: orgs, contacts: people, deals: sales }, "jane");
    expect(groups[0].results[0].to).toBe("/contacts/1");
  });

  it("shows at most 8 results across the groups", () => {
    const many = Array.from({ length: 20 }, (_, i) => org(i, `Acme ${i}`));
    const manyDeals = Array.from({ length: 20 }, (_, i) => deal(i, `Acme deal ${i}`));
    const groups = quickSearch({ organizations: many, contacts: [], deals: manyDeals }, "acme");
    expect(groups.flatMap((g) => g.results)).toHaveLength(MAX_RESULTS);
    expect(groups[0].results).toHaveLength(8);
  });

  it("returns nothing for a blank query or no matches", () => {
    expect(quickSearch({ organizations: orgs, contacts: people, deals: sales }, "  ")).toEqual([]);
    expect(quickSearch({ organizations: orgs, contacts: people, deals: sales }, "zzz")).toEqual([]);
    expect(
      quickSearch({ organizations: undefined, contacts: undefined, deals: undefined }, "a"),
    ).toEqual([]);
  });
});

describe("QuickSearch", () => {
  it("shows grouped results while typing", async () => {
    renderWithApp(<QuickSearch />, (qc) => {
      qc.setQueryData(keys.organizations, orgs);
      qc.setQueryData(keys.contacts, people);
      qc.setQueryData(keys.deals, sales);
    });
    await userEvent.setup().type(screen.getByRole("combobox", { name: "Quick search" }), "ACME");
    const list = await screen.findByRole("listbox", { name: "Search results" });
    expect(within(list).getByText("Organizations")).toBeInTheDocument();
    expect(within(list).getByText("Contacts")).toBeInTheDocument();
    expect(within(list).getByText("Deals")).toBeInTheDocument();
    expect(within(list).getAllByRole("option")).toHaveLength(4);
  });
});
