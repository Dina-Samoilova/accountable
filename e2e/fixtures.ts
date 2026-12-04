import { type APIRequestContext, type Page, expect, test as base } from "@playwright/test";

export const API = "http://localhost:8001/api";

// Chrome logs a console error for every 4xx the API sends. A 409 or 422 is the app saying "no" to a form,
// which the screen handles, so those two don't count. Any other console error fails the test.
const EXPECTED_REFUSALS = /Failed to load resource: the server responded with a status of (409|422)/;

interface Extras {
  /** Let one more kind of console error through, for a test that provokes it on purpose */
  allowConsoleError: (pattern: RegExp) => void;
  api: APIRequestContext;
}

export const test = base.extend<Extras>({
  allowConsoleError: async ({}, use) => {
    // Filled in by the page fixture below through a shared list.
    await use((pattern) => allowed.push(pattern));
  },
  api: async ({ playwright }, use) => {
    const ctx = await playwright.request.newContext({ baseURL: API + "/" });
    await use(ctx);
    await ctx.dispose();
  },
  page: async ({ page, playwright }, use) => {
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

    await use(page);
    expect(problems, "console errors and outside requests").toEqual([]);
  },
});

const allowed: RegExp[] = [];

export { expect };
export type { Page };

/** Small helpers over the API, for setting up a test faster than clicking through forms. */
export async function post<T = any>(api: APIRequestContext, path: string, body: unknown): Promise<T> {
  const res = await api.post(path.replace(/^\//, ""), { data: body });
  expect(res.ok(), `${path}: ${await res.text()}`).toBe(true);
  return res.json();
}

export async function get<T = any>(api: APIRequestContext, path: string): Promise<T> {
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
