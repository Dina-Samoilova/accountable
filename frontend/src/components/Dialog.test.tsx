import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Dialog } from "./Dialog";

describe("Dialog", () => {
  it("shows its title, description and content when open", () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Edit deal" description="Change the details">
        <p>Inside</p>
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
    expect(screen.getByText("Change the details")).toBeInTheDocument();
    expect(screen.getByText("Inside")).toBeInTheDocument();
  });

  it("shows nothing when closed", () => {
    render(
      <Dialog open={false} onOpenChange={() => {}} title="Edit deal">
        <p>Inside</p>
      </Dialog>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks to close from the close button", async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange} title="Edit deal">
        <p>Inside</p>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("puts the cursor in the first form field", () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Edit deal">
        <form>
          <input aria-label="Name" />
          <input aria-label="Other" />
        </form>
      </Dialog>,
    );
    expect(screen.getByLabelText("Name")).toHaveFocus();
  });

  it("works for a dialog without a form", () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Sure?">
        <button>Yes</button>
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "Sure?" })).toBeInTheDocument();
  });
});
