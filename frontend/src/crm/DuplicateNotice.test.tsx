import { screen } from "@testing-library/react";
import { renderWithApp } from "../test-utils";
import { DuplicateNotice } from "./DuplicateNotice";

describe("DuplicateNotice", () => {
  it("links the record's name inside the message", () => {
    renderWithApp(
      <DuplicateNotice
        to="/organizations"
        existing={{ id: 7, name: "Acme", message: "Acme already exists." }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Acme already exists.");
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/7");
  });

  it("adds a link after the message when the message does not start with the name", () => {
    renderWithApp(
      <DuplicateNotice
        to="/contacts"
        existing={{ id: 3, name: "Jane Doe", message: "A contact with that email exists." }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("A contact with that email exists.");
    expect(screen.getByRole("link", { name: "View Jane Doe" })).toHaveAttribute(
      "href",
      "/contacts/3",
    );
  });
});
