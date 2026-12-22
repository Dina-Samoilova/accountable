import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const keys = {
  me: ["me"] as const,
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organization", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contact", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deal", id] as const,
  pipeline: (closedDays: string = "90") => ["pipeline", closedDays] as const,
  dashboard: ["dashboard"] as const,
  search: (query: string) => ["search", query] as const,
  timeline: (kind: string, id: number) => ["timeline", kind, id] as const,
};

/** What changed. Each kind makes a known set of queries stale. */
export type Change =
  | { type: "organization"; id?: number; deleted?: boolean }
  | { type: "contact"; id?: number; deleted?: boolean }
  | { type: "deal"; id?: number; deleted?: boolean }
  | { type: "move"; id?: number }
  | { type: "activity" };

const P = {
  organizations: ["organizations"],
  organization: ["organization"],
  contacts: ["contacts"],
  contact: ["contact"],
  deals: ["deals"],
  deal: ["deal"],
  pipeline: ["pipeline"],
  dashboard: ["dashboard"],
  timeline: ["timeline"],
} as const satisfies Record<string, QueryKey>;

/** The query-key prefixes a change makes stale. */
export function staleKeys(change: Change): QueryKey[] {
  switch (change.type) {
    case "organization":
      return [
        P.organizations,
        P.organization,
        P.contacts,
        P.contact,
        P.deals,
        P.deal,
        P.timeline,
        P.pipeline,
        P.dashboard,
      ];
    case "contact":
      return [
        P.contacts,
        P.contact,
        P.organizations,
        P.organization,
        P.deals,
        P.deal,
        P.timeline,
        P.pipeline,
        P.dashboard,
      ];
    case "deal":
      return [
        P.deals,
        P.deal,
        P.organizations,
        P.organization,
        P.contacts,
        P.contact,
        P.timeline,
        P.pipeline,
        P.dashboard,
      ];
    case "move":
      // A win can upgrade the main contact, so contacts are stale too.
      return [
        P.pipeline,
        P.deals,
        P.deal,
        P.timeline,
        P.dashboard,
        P.contacts,
        P.contact,
        P.organizations,
        P.organization,
      ];
    case "activity":
      return [P.timeline, P.dashboard];
  }
}

const TIMELINE_KIND = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
} as const;

/** The queries that belong to a record that was just deleted. They must not be fetched again (it would be a 404). */
function ownKeys(change: Change): ((key: QueryKey) => boolean) | null {
  if (!("deleted" in change) || !change.deleted || change.id === undefined) return null;
  const { type, id } = change;
  return (key) =>
    (key[0] === type && key[1] === id) ||
    (key[0] === "timeline" && key[1] === TIMELINE_KIND[type] && key[2] === id);
}

export async function invalidateAfter(qc: QueryClient, change: Change): Promise<unknown> {
  const isOwn = ownKeys(change);
  if (isOwn) {
    await qc.invalidateQueries({ predicate: (q) => isOwn(q.queryKey), refetchType: "none" });
  }
  return Promise.all(
    staleKeys(change).map((queryKey) =>
      qc.invalidateQueries({ queryKey, predicate: isOwn ? (q) => !isOwn(q.queryKey) : undefined }),
    ),
  );
}
