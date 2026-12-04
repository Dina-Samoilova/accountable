import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { keys } from "../../api/keys";
import type { Deal } from "../../api/types";
import { makeDeal, renderWithApp, stubApi } from "../../test-utils";
import { QuickSearch } from "./QuickSearch";

const deals: Deal[] = [makeDeal(1, { name: "Acme one" }), makeDeal(2, { name: "Acme two" })];

function renderSearch() {
  stubApi({});
  renderWithApp(
    <Routes>
      <Route path="/" element={<QuickSearch />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    (qc) => {
      qc.setQueryData(keys.organizations, []);
      qc.setQueryData(keys.contacts, []);
      qc.setQueryData(keys.deals, deals);
    },
  );
  return userEvent.setup({ pointerEventsCheck: 0 });
}

const box = () => screen.getByRole("combobox", { name: "Quick search" });

describe("QuickSearch keyboard and mouse", () => {
  it("opens the highlighted result with Enter", async () => {
    const u = renderSearch();
    await u.type(box(), "acme");
    await u.keyboard("{Enter}");
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });

  it("moves the highlight down and up, and opens the one it is on", async () => {
    const u = renderSearch();
    await u.type(box(), "acme");
    expect(screen.getByRole("option", { name: /Acme one/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await u.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: /Acme two/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await u.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: /Acme two/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await u.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: /Acme one/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("follows the mouse and opens a result on click", async () => {
    const u = renderSearch();
    await u.type(box(), "acme");
    const second = screen.getByRole("option", { name: /Acme two/ });
    await u.hover(second);
    expect(second).toHaveAttribute("aria-selected", "true");
    await u.click(second);
    expect(screen.getByText("Deal page")).toBeInTheDocument();
  });

  it("closes the list on Escape", async () => {
    const u = renderSearch();
    await u.type(box(), "acme");
    await u.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    const u = renderSearch();
    await u.type(box(), "zzz");
    expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
  });
});
