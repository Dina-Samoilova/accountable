import { renderHook } from "@testing-library/react";
import { addDays, parseIso, toDate, toIso } from "./dates";
import { dateShort, date, month, pluralize } from "./format";
import { useSearch } from "./search";

describe("date helpers", () => {
  it("parses and rebuilds an ISO date", () => {
    expect(parseIso("2026-03-09")).toEqual({ y: 2026, m: 3, d: 9 });
    expect(toIso(toDate("2026-03-09"))).toBe("2026-03-09");
  });

  it("adds a negative number of days", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("format helpers", () => {
  it("shows a short date, and nothing for a missing one", () => {
    expect(dateShort("2026-12-04")).toBe("Dec 4");
    expect(dateShort(null)).toBe("");
    expect(date(undefined)).toBe("");
  });

  it("accepts a month or a full date for month labels", () => {
    expect(month("2026-12")).toBe("Dec 2026");
    expect(month("2026-12-25", true)).toBe("Dec");
  });

  it("pluralizes by count", () => {
    expect(pluralize(1, "deal")).toBe("1 deal");
    expect(pluralize(0, "deal")).toBe("0 deals");
  });
});

describe("useSearch", () => {
  const textOf = (row: { name: string }) => [row.name];
  const rows = [{ name: "Acme" }, { name: "Globex" }];

  it("filters rows by the query", () => {
    const { result } = renderHook(() => useSearch(rows, textOf, "glo"));
    expect(result.current).toEqual([{ name: "Globex" }]);
  });

  it("returns nothing while rows have not loaded", () => {
    const { result } = renderHook(() => useSearch(undefined, textOf, "x"));
    expect(result.current).toEqual([]);
  });
});
