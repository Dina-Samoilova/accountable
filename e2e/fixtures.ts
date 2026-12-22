import fs from "node:fs";
import { type APIRequestContext, type Page, expect, test as base } from "@playwright/test";
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  Organization,
  OrganizationDetail,
  OrganizationListItem,
  Pipeline,
  TimelinePage,
} from "../frontend/src/api/types";
import { JANE } from "./people";

export const API = "http://localhost:8001/api";

// Chrome logs a console error for every 4xx the API sends. A 409 or 422 is the app saying "no" to a form,
// which the screen handles, so those two don't count. Any other console error fails the test.
const EXPECTED_REFUSALS =
  /Failed to load resource: the server responded with a status of (409|422)/;

/** The token the setup got by signing in, for calling the API without the browser. */
function savedToken(sessionFile: string): string {
  const saved = JSON.parse(fs.readFileSync(sessionFile, "utf8"));
  const entry = saved.origins[0].localStorage.find((item: { name: string }) =>
    item.name.endsWith("-auth-token"),
  );
  return JSON.parse(entry.value).access_token;
}

interface Extras {
  api: APIRequestContext;
}

const allowed: RegExp[] = [];

/** Let one more kind of console error through, for a test that provokes it on purpose */
export function allowConsoleError(pattern: RegExp) {
  allowed.push(pattern);
}

export const test = base.extend<Extras>({
  api: async ({ playwright }, provide) => {
    const ctx = await playwright.request.newContext({
      baseURL: API + "/",
      extraHTTPHeaders: { Authorization: `Bearer ${savedToken(JANE.savedSession)}` },
    });
    await provide(ctx);
    await ctx.dispose();
  },
  page: async ({ page, playwright }, provide) => {
    allowed.length = 0;
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (EXPECTED_REFUSALS.test(text) || allowed.some((p) => p.test(text))) return;
      problems.push(`console error: ${text}`);
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));

    // The app works offline: anything that isn't localhost is a failure.
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (["localhost", "127.0.0.1"].includes(url.hostname)) return route.continue();
      problems.push(`request outside localhost: ${url.href}`);
      return route.abort();
    });

    const ctx = await playwright.request.newContext();
    const reset = await ctx.post(`${API}/_test/reset`);
    expect(reset.ok(), "the test database should reset").toBe(true);
    await ctx.dispose();

    await provide(page);
    expect(problems, "console errors and outside requests").toEqual([]);
  },
});

export { expect };
export type { Page };

/** What each API path returns, so the tests read typed records. */
type Response<P extends string> = P extends `/${string}/timeline`
  ? TimelinePage
  : P extends "/organizations"
    ? OrganizationListItem[]
    : P extends `/organizations/${number}`
      ? OrganizationDetail
      : P extends "/contacts"
        ? Contact[]
        : P extends `/contacts/${number}`
          ? ContactDetail
          : P extends `/deals${"" | `?${string}`}`
            ? Deal[]
            : P extends `/deals/${number}`
              ? Deal
              : P extends "/activities"
                ? Activity[]
                : P extends `/pipeline${string}`
                  ? Pipeline
                  : P extends "/dashboard"
                    ? Dashboard
                    : unknown;

/** What a POST returns. */
type Created<P extends string> = P extends "/organizations"
  ? Organization
  : P extends "/contacts"
    ? Contact
    : P extends "/deals" | `/deals/${number}/move`
      ? Deal
      : P extends "/activities"
        ? Activity
        : unknown;

/** Small helpers over the API, for setting up a test faster than clicking through forms. */
export async function post<P extends string>(
  api: APIRequestContext,
  path: P,
  body: unknown,
): Promise<Created<P>> {
  const res = await api.post(path.replace(/^\//, ""), { data: body });
  expect(res.ok(), `${path}: ${await res.text()}`).toBe(true);
  return res.json();
}

export async function get<P extends string>(api: APIRequestContext, path: P): Promise<Response<P>> {
  const res = await api.get(path.replace(/^\//, ""), { headers: { "X-Client-Date": todayUtc() } });
  expect(res.ok(), `${path}: ${await res.text()}`).toBe(true);
  return res.json();
}

/** The browser runs in UTC, so the UTC date is "today" in the tests. */
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A record the test expects to exist: fails with a clear message instead of a type error later. */
export function must<T>(value: T | null | undefined, what = "record"): T {
  if (value === null || value === undefined) throw new Error(`expected a ${what}`);
  return value;
}
