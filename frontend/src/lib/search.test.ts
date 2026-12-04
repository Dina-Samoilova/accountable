import { makeSearcher } from "./search";

interface Row {
  name: string;
  email: string | null;
  city?: string;
}

const textOf = (r: Row) => [r.name, r.email, r.city];

describe("makeSearcher", () => {
  const rows: Row[] = [
    { name: "Jane Smith", email: "jane@acme.com", city: "Boston" },
    { name: "Bob Jones", email: null, city: "Denver" },
    { name: "Acme Corp", email: "info@acme.com" },
  ];

  it("matches any text column, ignoring case", () => {
    const search = makeSearcher(rows, textOf);
    expect(search("JANE").map((r) => r.name)).toEqual(["Jane Smith"]);
    expect(search("acme").map((r) => r.name)).toEqual(["Jane Smith", "Acme Corp"]);
    expect(search("denver").map((r) => r.name)).toEqual(["Bob Jones"]);
  });

  it("needs every word to match, in any column", () => {
    const search = makeSearcher(rows, textOf);
    expect(search("jane boston").length).toBe(1);
    expect(search("jane denver").length).toBe(0);
  });

  it("returns every row for a blank query and skips empty cells", () => {
    const search = makeSearcher(rows, textOf);
    expect(search("   ")).toHaveLength(3);
    expect(search("null")).toHaveLength(0);
  });

  it("does not match across two columns by accident", () => {
    const search = makeSearcher([{ name: "ab", email: "cd" }], textOf);
    expect(search("bc")).toHaveLength(0);
  });

  it("filters 5,000 rows in under 100 ms", () => {
    const big: Row[] = Array.from({ length: 5000 }, (_, i) => ({
      name: `Contact ${i}`,
      email: `contact${i}@example.com`,
      city: i % 2 ? "Boston" : "Denver",
    }));
    const search = makeSearcher(big, textOf);
    const start = performance.now();
    const found = search("contact4 boston");
    const elapsed = performance.now() - start;
    expect(found.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(100);
  });
});
