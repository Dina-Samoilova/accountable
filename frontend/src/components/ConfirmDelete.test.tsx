import { render, screen } from "@testing-library/react";
import { ConfirmDelete, deleteMessage } from "./ConfirmDelete";

describe("deleteMessage (the spec's wording)", () => {
  it("organization", () => {
    expect(deleteMessage("organization", "Acme Corp", { contacts: 3, deals: 5 })).toBe(
      "Its 3 contacts and 5 deals will be kept with no organization.",
    );
  });
  it("organization with one of each, or only one kind", () => {
    expect(deleteMessage("organization", "Acme", { contacts: 1, deals: 1 })).toBe(
      "Its 1 contact and 1 deal will be kept with no organization.",
    );
    expect(deleteMessage("organization", "Acme", { contacts: 0, deals: 2 })).toBe(
      "Its 2 deals will be kept with no organization.",
    );
    expect(deleteMessage("organization", "Acme", { contacts: 0, deals: 0 })).toBe(
      "It has no contacts or deals.",
    );
  });
  it("contact", () => {
    expect(deleteMessage("contact", "Jane Smith", { deals: 2, activities: 6 })).toBe(
      "The 2 deals where Jane Smith is main contact will be kept with no main contact. Jane Smith's 6 activities will be deleted.",
    );
  });
  it("contact with a single deal and activity, or nothing linked", () => {
    expect(deleteMessage("contact", "Jane Smith", { deals: 1, activities: 1 })).toBe(
      "The 1 deal where Jane Smith is main contact will be kept with no main contact. Jane Smith's 1 activity will be deleted.",
    );
    expect(deleteMessage("contact", "Jane Smith", { deals: 0, activities: 0 })).toBe(
      "Nothing else is linked to this contact.",
    );
  });
  it("deal", () => {
    expect(deleteMessage("deal", "Website", { activities: 4 })).toBe(
      "Its 4 activities will be deleted.",
    );
    expect(deleteMessage("deal", "Website", { activities: 0 })).toBe("It has no activities.");
  });
});

describe("ConfirmDelete", () => {
  it("shows the record's name and the counts it is given", () => {
    render(
      <ConfirmDelete
        open
        onOpenChange={() => {}}
        kind="organization"
        name="Acme Corp"
        counts={{ contacts: 3, deals: 5 }}
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Delete Acme Corp?" })).toBeInTheDocument();
    expect(
      screen.getByText("Its 3 contacts and 5 deals will be kept with no organization."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
  });

  it("waits for the counts before Delete can be pressed", () => {
    render(
      <ConfirmDelete
        open
        onOpenChange={() => {}}
        kind="deal"
        name="D"
        loading
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
