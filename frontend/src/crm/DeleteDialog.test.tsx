import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithApp, stubApi } from "../test-utils";
import { DeleteDialog } from "./DeleteDialog";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });
const acme = { id: 4, name: "Acme" };
const preview = { body: { name: "Acme", contacts: 2, deals: 1, activities: 0 } };

afterEach(() => vi.unstubAllGlobals());

function renderDialog(props: Partial<React.ComponentProps<typeof DeleteDialog>> = {}) {
  const onClose = vi.fn();
  const onDelete = vi.fn().mockResolvedValue(null);
  renderWithApp(
    <Routes>
      <Route
        path="/"
        element={
          <DeleteDialog
            kind="organization"
            record={acme}
            onClose={onClose}
            onDelete={onDelete}
            {...props}
          />
        }
      />
      <Route path="/organizations" element={<p>Organizations page</p>} />
    </Routes>,
  );
  return { onClose, onDelete };
}

describe("DeleteDialog", () => {
  it("says what is linked, using the counts from the server", async () => {
    stubApi({ "GET /organizations/4/delete-preview": preview });
    renderDialog();
    expect(screen.getByRole("heading", { name: "Delete Acme?" })).toBeInTheDocument();
    expect(await screen.findByText(/Its 2 contacts and 1 deal will be kept/)).toBeInTheDocument();
  });

  it("deletes, closes and goes to the page it was told to", async () => {
    stubApi({ "GET /organizations/4/delete-preview": preview });
    const { onClose, onDelete } = renderDialog({ thenGoTo: "/organizations" });
    await screen.findByText(/will be kept/);
    await user().click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(4);
    expect(await screen.findByText("Organizations page")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the error and stays open when the delete fails", async () => {
    stubApi({ "GET /organizations/4/delete-preview": preview });
    const { onClose } = renderDialog({
      onDelete: vi.fn().mockRejectedValue(new Error("That can't be changed.")),
    });
    await screen.findByText(/will be kept/);
    await user().click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That can't be changed.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("falls back to a general message for an error that has none", async () => {
    stubApi({ "GET /organizations/4/delete-preview": preview });
    renderDialog({ onDelete: vi.fn().mockRejectedValue("nope") });
    await screen.findByText(/will be kept/);
    await user().click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
  });

  it("closes from Cancel", async () => {
    stubApi({ "GET /organizations/4/delete-preview": preview });
    const { onClose } = renderDialog();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("shows nothing and loads nothing without a record", () => {
    const calls = stubApi({});
    renderDialog({ record: null });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
