import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { makeEntry, renderWithApp, stubApi } from "../../test-utils";
import { LogActivityForm } from "./LogActivityForm";

afterEach(() => vi.unstubAllGlobals());

describe("LogActivityForm", () => {
  it("won't save without a description", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    renderWithApp(<LogActivityForm dealId={3} />);
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Add a description")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("saves on the deal with the chosen kind and follow-up date", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    renderWithApp(<LogActivityForm dealId={3} />);
    await userEvent.click(screen.getByRole("radio", { name: "Email" }));
    await userEvent.type(screen.getByLabelText("Description"), "Sent the quote");
    await userEvent.type(screen.getByLabelText("Follow-up date (optional)"), "2999-02-03");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({
      key: "POST /activities",
      body: {
        kind: "email",
        description: "Sent the quote",
        follow_up_date: "2999-02-03",
        deal_id: 3,
        contact_id: null,
      },
    });
  });

  it("saves on a contact with no follow-up", async () => {
    const calls = stubApi({ "POST /activities": { body: makeEntry() } });
    renderWithApp(<LogActivityForm contactId={8} />);
    await userEvent.type(screen.getByLabelText("Description"), "Intro chat");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toMatchObject({
      kind: "note",
      contact_id: 8,
      deal_id: null,
      follow_up_date: null,
    });
  });

  it("clears the description after saving but keeps the kind", async () => {
    stubApi({ "POST /activities": { body: makeEntry() } });
    renderWithApp(<LogActivityForm contactId={8} />);
    await userEvent.click(screen.getByRole("radio", { name: "Call" }));
    await userEvent.type(screen.getByLabelText("Description"), "Intro chat");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(screen.getByLabelText("Description")).toHaveValue(""));
    expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
  });

  it("shows the server's message when saving fails", async () => {
    stubApi({ "POST /activities": { status: 403, body: { message: "Read only right now" } } });
    renderWithApp(<LogActivityForm contactId={8} />);
    await userEvent.type(screen.getByLabelText("Description"), "Intro chat");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Read only right now")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("Intro chat");
  });

  it("puts a field message from the server under its field", async () => {
    stubApi({ "POST /activities": { status: 422, body: { errors: { description: "Too long" } } } });
    renderWithApp(<LogActivityForm contactId={8} />);
    await userEvent.type(screen.getByLabelText("Description"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Too long")).toBeInTheDocument();
  });
});
