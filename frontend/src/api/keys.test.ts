import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { invalidateAfter, keys, staleKeys, type Change } from "./keys";

function prefixes(change: Change): string[] {
  return staleKeys(change).map((k) => String(k[0]));
}

describe("staleKeys", () => {
  it("a deal move makes the pipeline, deals, the dashboard and contacts stale", () => {
    const stale = prefixes({ type: "move", id: 3 });
    for (const key of [
      "pipeline",
      "deals",
      "deal",
      "dashboard",
      "timeline",
      "contacts",
      "contact",
    ]) {
      expect(stale).toContain(key);
    }
  });
  it("a deal save refreshes lists, the pipeline, the dashboard and timelines", () => {
    const stale = prefixes({ type: "deal", id: 3 });
    for (const key of ["deals", "deal", "pipeline", "dashboard", "timeline", "organizations"]) {
      expect(stale).toContain(key);
    }
  });
  it("an activity refreshes timelines and the dashboard only", () => {
    expect(prefixes({ type: "activity" }).sort()).toEqual(["dashboard", "timeline"]);
  });
  it("an organization change refreshes the contacts and deals that name it", () => {
    const stale = prefixes({ type: "organization" });
    for (const key of [
      "organizations",
      "organization",
      "contacts",
      "deals",
      "timeline",
      "dashboard",
    ]) {
      expect(stale).toContain(key);
    }
  });
  it("a contact change refreshes organizations (counts), deals (names) and the dashboard", () => {
    const stale = prefixes({ type: "contact" });
    for (const key of ["contacts", "organizations", "deals", "dashboard", "timeline"]) {
      expect(stale).toContain(key);
    }
  });
});

describe("invalidateAfter", () => {
  it("marks cached queries stale, including those under a prefix", async () => {
    const qc = new QueryClient();
    qc.setQueryData(keys.pipeline("90"), { columns: [] });
    qc.setQueryData(keys.deal(5), {});
    qc.setQueryData(keys.timeline("deals", 5), {});
    qc.setQueryData(keys.dashboard, {});
    qc.setQueryData(keys.organizations, []);
    await invalidateAfter(qc, { type: "move", id: 5 });
    const stale = (key: readonly unknown[]) => qc.getQueryState(key)?.isInvalidated;
    expect(stale(keys.pipeline("90"))).toBe(true);
    expect(stale(keys.deal(5))).toBe(true);
    expect(stale(keys.timeline("deals", 5))).toBe(true);
    expect(stale(keys.dashboard)).toBe(true);
    expect(stale(keys.organizations)).toBe(true);
  });
});

describe("invalidateAfter for a deleted record", () => {
  it("refreshes the lists but does not fetch the deleted record again (that would be a 404)", async () => {
    const qc = new QueryClient();
    const fetched: string[] = [];
    const watch = (name: string, queryKey: readonly unknown[]) => {
      const observer = new QueryObserver(qc, {
        queryKey,
        queryFn: async () => {
          fetched.push(name);
          return name;
        },
        staleTime: Infinity,
      });
      return observer.subscribe(() => {});
    };
    const stops = [
      watch("record", keys.organization(5)),
      watch("timeline", keys.timeline("organizations", 5)),
      watch("list", keys.organizations),
      watch("other record", keys.organization(6)),
    ];
    await vi.waitFor(() => expect(qc.isFetching()).toBe(0));
    expect(fetched).toHaveLength(4);
    fetched.length = 0;

    await invalidateAfter(qc, { type: "organization", id: 5, deleted: true });

    expect(fetched).toContain("list");
    expect(fetched).toContain("other record");
    expect(fetched).not.toContain("record");
    expect(fetched).not.toContain("timeline");
    expect(qc.getQueryState(keys.organization(5))?.isInvalidated).toBe(true);
    stops.forEach((stop) => stop());
  });
});
