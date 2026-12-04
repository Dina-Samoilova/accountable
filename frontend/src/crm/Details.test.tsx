import { render, screen } from "@testing-library/react";
import { Details } from "./Details";

describe("Details", () => {
  it("shows each label with its value", () => {
    render(
      <Details
        items={[
          { label: "Industry", value: "Software" },
          { label: "Website", value: <a href="https://x.example">x.example</a> },
        ]}
      />,
    );
    expect(screen.getByText("Industry")).toBeInTheDocument();
    expect(screen.getByText("Software")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "x.example" })).toBeInTheDocument();
  });

  it("shows a dash for an empty value", () => {
    render(<Details items={[{ label: "Notes", value: null }]} />);
    expect(screen.getByText("Notes").nextElementSibling).toHaveTextContent("-");
  });
});
