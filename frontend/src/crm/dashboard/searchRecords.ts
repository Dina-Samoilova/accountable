import type { Contact, Deal, OrganizationListItem } from "../../api/types";
import { makeSearcher } from "../../lib/search";

export type ResultType = "organization" | "contact" | "deal";

export interface Result {
  type: ResultType;
  id: number;
  label: string;
  detail: string | null;
  to: string;
}

export interface Group {
  type: ResultType;
  title: string;
  results: Result[];
}

export const MAX_RESULTS = 8;

interface Lists {
  organizations: OrganizationListItem[] | undefined;
  contacts: Contact[] | undefined;
  deals: Deal[] | undefined;
}

/** Matches names (ignoring case), grouped by type, at most 8 results in all. */
export function quickSearch({ organizations, contacts, deals }: Lists, query: string): Group[] {
  if (!query.trim()) return [];
  const orgs = makeSearcher(organizations ?? [], (o) => [o.name])(query);
  const people = makeSearcher(contacts ?? [], (c) => [c.name])(query);
  const sales = makeSearcher(deals ?? [], (d) => [d.name])(query);

  const groups: Group[] = [
    {
      type: "organization",
      title: "Organizations",
      results: orgs.map((o) => ({
        type: "organization",
        id: o.id,
        label: o.name,
        detail: o.industry,
        to: `/organizations/${o.id}`,
      })),
    },
    {
      type: "contact",
      title: "Contacts",
      results: people.map((c) => ({
        type: "contact",
        id: c.id,
        label: c.name,
        detail: c.organization_name,
        to: `/contacts/${c.id}`,
      })),
    },
    {
      type: "deal",
      title: "Deals",
      results: sales.map((d) => ({
        type: "deal",
        id: d.id,
        label: d.name,
        detail: d.organization_name,
        to: `/deals/${d.id}`,
      })),
    },
  ];

  let left = MAX_RESULTS;
  const out: Group[] = [];
  for (const g of groups) {
    const take = g.results.slice(0, left);
    left -= take.length;
    if (take.length) out.push({ ...g, results: take });
  }
  return out;
}
