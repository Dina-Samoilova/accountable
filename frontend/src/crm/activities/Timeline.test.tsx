import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { makeEntry, renderWithApp, stubApi } from "../../test-utils";
import { Timeline } from "./Timeline";

// Radix puts pointer-events: none on the page while a dialog is open, which jsdom takes literally.
const user = () => userEvent.setup({ pointerEventsCheck: 0 });

afterEach(() => vi.unstubAllGlobals());

const first = makeEntry({ id: 1, description: "First call", follow_up_date: "2999-01-01" });
const second = makeEntry({ id: 2, kind: "note", description: "Second note" });

describe("Timeline", () => {
  it("shows loading, then the entries", async () => {
    stubApi({ "GET /deals/7/timeline": { body: { items: [first, second], next_cursor: null } } });
    renderWithApp(<Timeline kind="deals" id={7} />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(await screen.findByText("First call")).toBeInTheDocument();
    expect(screen.getByText("Second note")).toBeInTheDocument();
  });

  it("says when there is nothing yet", async () => {
    stubApi({ "GET /deals/7/timeline": { body: { items: [], next_cursor: null } } });
    renderWithApp(<Timeline kind="deals" id={7} />);
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
  });

  it("says when the timeline did not load", async () => {
    stubApi({ "GET /deals/7/timeline": { status: 500 } });
    renderWithApp(<Timeline kind="deals" id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The timeline did not load.");
  });

  it("has a log form only where an activity can be saved", async () => {
    stubApi({
      "GET /organizations/7/timeline": { body: { items: [], next_cursor: null } },
      "GET /contacts/7/timeline": { body: { items: [], next_cursor: null } },
    });
    const { unmount } = renderWithApp(<Timeline kind="organizations" id={7} />);
    await screen.findByText("Nothing here yet.");
    expect(screen.queryByRole("form", { name: "Log activity" })).not.toBeInTheDocument();
    unmount();
    renderWithApp(<Timeline kind="contacts" id={7} contactId={7} />);
    expect(screen.getByRole("form", { name: "Log activity" })).toBeInTheDocument();
  });

  it("loads the next page when asked", async () => {
    const pages = [
      { body: { items: [first], next_cursor: "abc" } },
      { body: { items: [second], next_cursor: null } },
    ];
    stubApi({ "GET /deals/7/timeline": () => pages.shift() ?? { status: 500 } });
    renderWithApp(<Timeline kind="deals" id={7} />);
    await user().click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Second note")).toBeInTheDocument();
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toContain(
      "/api/deals/7/timeline?cursor=abc",
    );
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("saves ticking a follow-up as done", async () => {
    const calls = stubApi({
      "GET /deals/7/timeline": { body: { items: [first], next_cursor: null } },
      "PATCH /activities/1/done": { body: { ...first, done: true } },
    });
    renderWithApp(<Timeline kind="deals" id={7} />);
    await user().click(await screen.findByRole("checkbox", { name: "Done" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ key: "PATCH /activities/1/done", body: { done: true } }),
    );
  });

  it("deletes an entry after confirming", async () => {
    const calls = stubApi({
      "GET /deals/7/timeline": { body: { items: [first], next_cursor: null } },
      "DELETE /activities/1": { status: 204 },
    });
    renderWithApp(<Timeline kind="deals" id={7} />);
    const u = user();
    await u.click(await screen.findByRole("button", { name: /Actions for call/ }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(screen.getByRole("dialog", { name: "Delete this activity?" })).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(calls.some((c) => c.key.startsWith("DELETE"))).toBe(true));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the entry when the delete is cancelled", async () => {
    const calls = stubApi({
      "GET /deals/7/timeline": { body: { items: [first], next_cursor: null } },
    });
    renderWithApp(<Timeline kind="deals" id={7} />);
    const u = user();
    await u.click(await screen.findByRole("button", { name: /Actions for call/ }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await u.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith("DELETE"))).toBe(false);
  });

  it("shows why a delete failed", async () => {
    stubApi({
      "GET /deals/7/timeline": { body: { items: [first], next_cursor: null } },
      "DELETE /activities/1": { status: 404 },
    });
    renderWithApp(<Timeline kind="deals" id={7} />);
    const u = user();
    await u.click(await screen.findByRole("button", { name: /Actions for call/ }));
    await u.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await u.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("That record was not found.")).toBeInTheDocument();
  });

  it("opens an entry for editing", async () => {
    stubApi({
      "GET /deals/7/timeline": { body: { items: [first], next_cursor: null } },
      "GET /contacts": { body: [] },
      "GET /deals": { body: [] },
    });
    renderWithApp(<Timeline kind="deals" id={7} />);
    const u = user();
    await u.click(await screen.findByRole("button", { name: /Actions for call/ }));
    await u.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveValue("First call");
    await u.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
