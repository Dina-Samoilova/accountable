import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { KindToggle } from "./KindToggle";

describe("KindToggle", () => {
  it("offers note, call and email with the current one pressed", () => {
    render(<KindToggle value="call" onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Note" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Email" })).not.toBeChecked();
  });

  it("reports a new choice", async () => {
    const onChange = vi.fn();
    render(<KindToggle value="call" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Email" }));
    expect(onChange).toHaveBeenCalledWith("email");
  });

  it("does not let the choice be cleared by clicking it again", async () => {
    const onChange = vi.fn();
    render(<KindToggle value="call" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Call" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
