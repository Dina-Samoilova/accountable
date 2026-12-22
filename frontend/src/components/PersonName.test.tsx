import { render, screen } from "@testing-library/react";
import { JANE } from "../test-utils";
import { PersonAndDate, PersonName } from "./PersonName";

const SAMPLE = { name: "Sample data", email: null };

describe("PersonName", () => {
  it("shows the name, with the email on hover", () => {
    render(<PersonName person={JANE} />);
    expect(screen.getByText("Jane Smith")).toHaveAttribute("title", "jane.smith@acme.com");
  });

  it("has nothing on hover for the sample data", () => {
    render(<PersonName person={SAMPLE} />);
    expect(screen.getByText("Sample data")).not.toHaveAttribute("title");
  });
});

describe("PersonAndDate", () => {
  it("adds the date", () => {
    const { container } = render(<PersonAndDate person={JANE} at="2026-12-04T12:00:00Z" />);
    expect(container).toHaveTextContent("Jane Smith, Dec 4, 2026");
  });
});
