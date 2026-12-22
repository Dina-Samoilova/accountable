import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Organization } from "../../api/types";
import { renderWithApp, stubApi, STAMPS } from "../../test-utils";
import { OrganizationForm } from "./OrganizationForm";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

const saved: Organization = {
  ...STAMPS,
  id: 4,
  name: "Acme",
  website: null,
  industry: null,
  notes: null,
};

afterEach(() => vi.unstubAllGlobals());

function renderForm(routes: Parameters<typeof stubApi>[0] = {}, props = {}) {
  const calls = stubApi({ "GET /organizations": { body: [] }, ...routes });
  const onOpenChange = vi.fn();
  const onSaved = vi.fn();
  renderWithApp(<OrganizationForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />);
  return { calls, onOpenChange, onSaved };
}

async function fillAndSave(name: string) {
  const u = user();
  await u.type(screen.getByLabelText("Name"), name);
  await u.click(screen.getByRole("button", { name: "Save" }));
}

describe("OrganizationForm saving", () => {
  it("saves a new organization, then closes and reports it", async () => {
    const { calls, onOpenChange, onSaved } = renderForm({ "POST /organizations": { body: saved } });
    await fillAndSave("Acme");
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.find((c) => c.key === "POST /organizations")?.body).toMatchObject({
      name: "Acme",
    });
  });

  it("edits an existing organization with its values filled in", async () => {
    const existing = { ...saved, website: "https://acme.example", industry: "Software" };
    const { calls } = renderForm(
      { "PATCH /organizations/4": { body: existing } },
      { organization: existing },
    );
    expect(screen.getByRole("heading", { name: "Edit organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Industry")).toHaveValue("Software");
    await user().click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(calls.map((c) => c.key)).toContain("PATCH /organizations/4"));
  });

  it("offers the existing organization when the name is taken", async () => {
    renderForm({
      "POST /organizations": {
        status: 409,
        body: { id: 9, name: "Acme", message: "Acme already exists." },
      },
    });
    await fillAndSave("Acme");
    expect(await screen.findByRole("alert")).toHaveTextContent("Acme already exists.");
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/9");
  });

  it("shows the server's message under the field it belongs to", async () => {
    renderForm({
      "POST /organizations": {
        status: 422,
        body: { errors: { website: "Enter a valid web address" } },
      },
    });
    await fillAndSave("Acme");
    expect(await screen.findByText("Enter a valid web address")).toBeInTheDocument();
  });

  it("shows a general message when the save fails", async () => {
    renderForm({ "POST /organizations": { status: 500 } });
    await fillAndSave("Acme");
    expect(await screen.findByText("Something went wrong. Try again.")).toBeInTheDocument();
  });

  it("closes from Cancel without saving", async () => {
    const { calls, onOpenChange } = renderForm();
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(calls.map((c) => c.key)).not.toContain("POST /organizations");
  });
});
