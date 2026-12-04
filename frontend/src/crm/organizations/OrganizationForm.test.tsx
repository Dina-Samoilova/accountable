import { screen } from "@testing-library/react";
import { keys } from "../../api/keys";
import type { OrganizationListItem } from "../../api/types";
import { renderWithApp } from "../../test-utils";
import { OrganizationForm, industrySuggestions } from "./OrganizationForm";

function org(id: number, industry: string | null): OrganizationListItem {
  return {
    id,
    name: `Org ${id}`,
    website: null,
    industry,
    notes: null,
    contact_count: 0,
    deal_count: 0,
    open_pipeline_value: 0,
  };
}

describe("industrySuggestions", () => {
  it("lists each industry once, ignoring case and spaces, sorted", () => {
    expect(
      industrySuggestions([
        "Software",
        "software ",
        "Retail",
        null,
        "Retail",
        "",
        undefined,
        "Finance",
      ]),
    ).toEqual(["Finance", "Retail", "Software"]);
  });
});

describe("OrganizationForm", () => {
  it("suggests the industries already used, each once", () => {
    renderWithApp(<OrganizationForm open onOpenChange={() => {}} />, (qc) =>
      qc.setQueryData(keys.organizations, [
        org(1, "Software"),
        org(2, "Retail"),
        org(3, "software"),
        org(4, null),
      ]),
    );
    const values = [...document.querySelectorAll("datalist option")].map(
      (o) => (o as HTMLOptionElement).value,
    );
    expect(values).toEqual(["Retail", "Software"]);
    expect(screen.getByLabelText("Industry")).toHaveAttribute("list");
  });

  it("shows 'Add a name' when saving with no name", async () => {
    const { default: userEvent } = await import("@testing-library/user-event");
    renderWithApp(<OrganizationForm open onOpenChange={() => {}} />, (qc) =>
      qc.setQueryData(keys.organizations, []),
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Add a name")).toBeInTheDocument();
  });
});
