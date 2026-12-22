import { act, fireEvent, screen, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import type { SearchResults } from "../../api/types";
import { renderWithApp } from "../../test-utils";
import { RecordSearch } from "./RecordSearch";

const NONE: SearchResults = { organizations: [], contacts: [], deals: [] };
const ACME: SearchResults = {
  organizations: [{ id: 1, name: "Acme Corp", detail: "Retail" }],
  contacts: [{ id: 2, name: "Ann Acme", detail: null }],
  deals: [{ id: 3, name: "Acme renewal", detail: "Acme Corp" }],
};

function Page() {
  return <p>Now at {useLocation().pathname}</p>;
}

/** Requests are answered by hand, so a test can choose the order the answers arrive in. */
function setup() {
  vi.useFakeTimers();
  const waiting = new Map<string, (response: Response) => void>();
  const asked: string[] = [];
  vi.stubGlobal("fetch", (url: string) => {
    const query = new URL(url, "http://localhost").searchParams.get("q") ?? "";
    asked.push(query);
    return new Promise<Response>((resolve) => waiting.set(query, resolve));
  });
  renderWithApp(
    <>
      <RecordSearch />
      <Routes>
        <Route path="*" element={<Page />} />
      </Routes>
    </>,
  );
  const answer = async (query: string, body: SearchResults, status = 200) => {
    await act(async () => {
      waiting.get(query)?.(new Response(JSON.stringify(body), { status }));
      await vi.advanceTimersByTimeAsync(1);
    });
  };
  return { asked, answer };
}

const box = () => screen.getByRole("combobox", { name: "Find an organization, contact or deal" });
const press = (key: string) => fireEvent.keyDown(box(), { key });
const selected = () => screen.getByRole("option", { selected: true });

async function type(text: string, pause = 200) {
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: text } });
  await act(() => vi.advanceTimersByTimeAsync(pause));
}

async function searchAcme() {
  const app = setup();
  await type("acme");
  await app.answer("acme", ACME);
  return app;
}

afterEach(() => vi.useRealTimers());

describe("RecordSearch", () => {
  it("groups the results, with the detail beside each name", async () => {
    await searchAcme();
    const groups = screen.getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Organizations",
      "Contacts",
      "Deals",
    ]);
    expect(within(groups[0]).getByRole("option")).toHaveTextContent("Acme CorpRetail");
    expect(within(groups[1]).getByRole("option")).toHaveTextContent(/^Ann Acme$/);
    expect(within(groups[2]).getByRole("option")).toHaveTextContent("Acme renewalAcme Corp");
  });

  it("leaves out a group with no results", async () => {
    const { answer } = setup();
    await type("ann");
    await answer("ann", { ...ACME, organizations: [], deals: [] });
    expect(screen.getAllByRole("group")).toHaveLength(1);
  });

  it("asks once, 200 ms after the last letter, without the spaces around the text", async () => {
    const { asked } = setup();
    await type("a", 150);
    await type("ac", 150);
    await type(" acme & co ", 199);
    expect(asked).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(asked).toEqual(["acme & co"]);
  });

  it("asks nothing for an empty box", async () => {
    const { asked } = setup();
    await type("   ");
    expect(asked).toEqual([]);
    expect(screen.queryByText("Nothing matches.")).not.toBeInTheDocument();
  });

  it("never shows an older answer over a newer one", async () => {
    const { answer } = setup();
    await type("a");
    await type("ann");
    await answer("ann", { ...NONE, contacts: ACME.contacts });
    await answer("a", ACME);
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option")).toHaveTextContent("Ann Acme");
  });

  it("does not open a result of an earlier search while the new one is on its way", async () => {
    const { answer } = await searchAcme();
    await type("zed");
    press("Enter");
    expect(screen.getByText("Now at /")).toBeInTheDocument();
    await answer("zed", { ...NONE, deals: [{ id: 9, name: "Zed", detail: null }] });
    press("Enter");
    expect(screen.getByText("Now at /deals/9")).toBeInTheDocument();
  });

  it("moves with the arrow keys, stops at the ends, opens with Enter and clears the box", async () => {
    await searchAcme();
    expect(selected()).toHaveTextContent("Acme Corp");
    press("ArrowUp");
    expect(selected()).toHaveTextContent("Acme Corp");
    for (let i = 0; i < 5; i++) press("ArrowDown");
    expect(selected()).toHaveTextContent("Acme renewal");
    press("ArrowUp");
    expect(selected()).toHaveTextContent("Ann Acme");
    expect(box()).toHaveAttribute("aria-activedescendant", selected().id);
    press("Enter");
    expect(screen.getByText("Now at /contacts/2")).toBeInTheDocument();
    expect(box()).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("scrolls to the result the arrow keys reach", async () => {
    await searchAcme();
    const scrolledTo: unknown[] = [];
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
      scrolledTo.push(this);
    });
    press("ArrowDown");
    press("ArrowDown");
    expect(scrolledTo.at(-1)).toBe(selected());
  });

  it("follows the mouse and opens a result on click", async () => {
    await searchAcme();
    const deal = screen.getByRole("option", { name: /Acme renewal/ });
    fireEvent.mouseEnter(deal);
    expect(deal).toHaveAttribute("aria-selected", "true");
    fireEvent.click(deal);
    expect(screen.getByText("Now at /deals/3")).toBeInTheDocument();
  });

  it("closes on Escape and when the box loses focus, and opens again on focus", async () => {
    await searchAcme();
    press("Escape");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box()).toHaveValue("acme");
    fireEvent.focus(box());
    expect(screen.getByRole("listbox", { name: "Search results" })).toBeInTheDocument();
    fireEvent.blur(box());
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const { answer } = setup();
    await type("zzz");
    expect(screen.queryByText("Nothing matches.")).not.toBeInTheDocument();
    await answer("zzz", NONE);
    expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
  });

  it("says when the search fails, and works again on the next one", async () => {
    const { answer } = setup();
    await type("acm");
    await answer("acm", NONE, 500);
    expect(screen.getByRole("alert")).toHaveTextContent("Search isn't working. Try again.");
    await type("acme");
    await answer("acme", ACME);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });
});
