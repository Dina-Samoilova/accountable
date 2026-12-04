import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { RowMenu } from "./RowMenu";

function setup() {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const onRowClick = vi.fn();
  render(
    <div role="presentation" onClick={onRowClick}>
      <RowMenu
        label="Actions for Acme"
        items={[
          { label: "Edit", onSelect: onEdit },
          { label: "Delete", onSelect: onDelete, destructive: true },
        ]}
      />
    </div>,
  );
  return { onEdit, onDelete, onRowClick };
}

describe("RowMenu", () => {
  it("starts as a closed button", () => {
    setup();
    expect(screen.getByRole("button", { name: "Actions for Acme" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
  });

  it("lists the items once opened, without clicking the row", async () => {
    const { onRowClick } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Acme" }));
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("runs the chosen item and gives the focus back to the button", async () => {
    const { onDelete } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Acme" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Actions for Acme" })).toHaveFocus();
  });

  it("closes on Escape without running anything", async () => {
    const { onEdit } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Acme" }));
    await screen.findByRole("menuitem", { name: "Edit" });
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    expect(onEdit).not.toHaveBeenCalled();
  });
});
