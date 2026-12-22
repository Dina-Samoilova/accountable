import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import type { Dashboard, Deal, Person, Pipeline, Stage, TimelineEntry } from "./api/types";

/** Renders with a query cache, router and tooltip provider. Seed the cache with `seed`. */
export function renderWithApp(ui: ReactElement, seed?: (qc: QueryClient) => void, route = "/") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } },
  });
  seed?.(qc);
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  };
}

export interface Reply {
  status?: number;
  body?: unknown;
}

export interface Call {
  /** "METHOD /path", without the /api prefix or the query string */
  key: string;
  body: unknown;
}

type Route = Reply | ((body: unknown) => Reply);

/**
 * Replaces fetch with answers from a table of "METHOD /path" routes (no query string in the key).
 * A call with no route gets a 404. Returns the calls made, in order.
 */
export function stubApi(routes: Record<string, Route>): Call[] {
  const calls: Call[] = [];
  const answer = async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)
      .replace(/^\/api/, "")
      .split("?")[0];
    const key = `${init?.method ?? "GET"} ${path}`;
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ key, body });
    const route = routes[key];
    if (!route) {
      return new Response(JSON.stringify({ message: `No route for ${key}` }), { status: 404 });
    }
    const reply = typeof route === "function" ? route(body) : route;
    const status = reply.status ?? 200;
    const text = reply.body === undefined ? null : JSON.stringify(reply.body);
    return new Response(status === 204 ? null : text, { status });
  };
  vi.stubGlobal("fetch", vi.fn(answer));
  return calls;
}

/** The body sent with the first call to a route, for checking what the app sent. */
export function sentBody(calls: Call[], key: string): unknown {
  return calls.find((call) => call.key === key)?.body;
}

export const EmptyTimeline: Reply = { body: { items: [], next_cursor: null } };

/** jsdom has no layout, so charts see a zero-size box. Gives every element a size. */
export function stubLayout(height = 900, width = 1200) {
  const define = (name: string, value: number) =>
    vi.spyOn(HTMLElement.prototype, name as "offsetHeight", "get").mockReturnValue(value);
  define("offsetHeight", height);
  define("offsetWidth", width);
  define("clientHeight", height);
  define("clientWidth", width);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width,
    height,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

/** jsdom has no matchMedia. Stands in for a device whose light or dark setting a test can change. */
export function stubDevice(isDark: boolean) {
  const followers = new Set<() => void>();
  const query = {
    matches: isDark,
    addEventListener: (_event: string, follow: () => void) => followers.add(follow),
    removeEventListener: (_event: string, follow: () => void) => followers.delete(follow),
  };
  vi.stubGlobal("matchMedia", () => query);
  return {
    change(isNowDark: boolean) {
      query.matches = isNowDark;
      followers.forEach((follow) => follow());
    },
  };
}

export const STAGE_ORDER: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

export const JANE: Person = { name: "Jane Smith", email: "jane.smith@acme.com" };
export const SAM: Person = { name: "Sam Lee", email: "sam.lee@acme.com" };

/** Who added and last changed a record, and when: what every record from the API carries. */
export const STAMPS = {
  created_by: JANE,
  updated_by: JANE,
  created_at: "2026-01-10T10:00:00Z",
  updated_at: "2026-01-10T10:00:00Z",
};

export function makeDeal(id: number, overrides: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Acme",
    contact_id: 5,
    contact_name: "Cara Contact",
    stage: "new",
    value: 1000 * id,
    probability: 5,
    close_date: "2099-01-01",
    late: false,
    position: id,
    ...STAMPS,
    ...overrides,
  };
}

/** A board with the given deals placed in their stage columns. */
export function makeBoard(deals: Deal[]): Pipeline {
  const columns = STAGE_ORDER.map((stage) => {
    const cards = deals.filter((d) => d.stage === stage);
    const total = cards.reduce((sum, d) => sum + d.value, 0);
    const expected = cards.reduce((sum, d) => sum + (d.value * d.probability) / 100, 0);
    return { stage, cards, count: cards.length, total, expected, hidden_count: 0 };
  });
  const open = columns.filter((c) => c.stage !== "won" && c.stage !== "lost");
  return {
    columns,
    open_value: open.reduce((s, c) => s + c.total, 0),
    expected_revenue: open.reduce((s, c) => s + c.expected, 0),
    open_count: open.reduce((s, c) => s + c.count, 0),
    late_count: deals.filter((d) => d.late).length,
  };
}

export function makeEntry(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    id: 1,
    kind: "call",
    description: "Called about pricing",
    date: "2026-01-10",
    follow_up_date: null,
    done: false,
    is_automatic: false,
    contact_id: 5,
    deal_id: null,
    from_value: null,
    to_value: null,
    ...STAMPS,
    label: null,
    label_id: null,
    label_type: null,
    ...overrides,
  };
}

export function makeDashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    headline: {
      expected_revenue: 12000,
      open_value: 40000,
      open_count: 3,
      won_this_month: 5000,
      win_rate: 50,
      late_count: 1,
    },
    pipeline: [
      { stage: "new", count: 1, value: 10000, expected: 500 },
      { stage: "qualified", count: 2, value: 30000, expected: 6000 },
    ],
    months: [
      { month: "2026-01", revenue: 1000, count: 1 },
      { month: "2026-02", revenue: 3000, count: 2 },
    ],
    funnel: [
      { stage: "new", count: 10, value: 100000, share: null },
      { stage: "qualified", count: 5, value: 50000, share: 50 },
    ],
    follow_ups: [],
    recent_activity: [],
    ...overrides,
  } as Dashboard;
}
