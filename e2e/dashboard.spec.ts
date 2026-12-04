import { addDaysIso, expect, get, post, test, todayUtc, must } from "./fixtures";
import { fillForm, pick } from "./helpers";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

test("loads at / with the sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByTestId("headline")).toBeVisible();
  await expect(page.getByTestId("pipeline-blocks")).toBeVisible();
  await expect(page.getByTestId("revenue-chart").locator("svg.recharts-surface")).toBeVisible();
  await expect(page.getByTestId("won-chart").locator("svg.recharts-surface")).toBeVisible();
  await expect(page.getByTestId("funnel").getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
});

test("the headline, charts and pipeline blocks match /api/dashboard", async ({ page, api }) => {
  const data = await get(api, "/dashboard");
  await page.goto("/");
  const h = data.headline;
  await expect(page.getByTestId("headline-expected")).toHaveText(usd(h.expected_revenue));
  await expect(page.getByTestId("headline-open-value")).toHaveText(usd(h.open_value));
  await expect(page.getByTestId("headline-open-count")).toHaveText(String(h.open_count));
  await expect(page.getByTestId("headline-won")).toHaveText(usd(h.won_this_month));
  await expect(page.getByTestId("headline-win-rate")).toHaveText(
    `${Math.round(must(h.win_rate))}%`,
  );
  await expect(page.getByTestId("headline-late")).toHaveText(String(h.late_count));

  for (const block of data.pipeline) {
    const el = page.getByTestId(`pipeline-block-${block.stage}`);
    await expect(el).toContainText(usd(block.value));
    await expect(el).toContainText(`${block.count} ${block.count === 1 ? "deal" : "deals"}`);
    await expect(el).toContainText(`${usd(block.expected)} exp.`);
  }

  // The charts draw one point and one bar slot per month.
  await expect(page.getByTestId("revenue-chart").locator(".recharts-area-dots circle")).toHaveCount(
    12,
  );
  await expect(page.getByTestId("won-chart").locator(".recharts-bar-rectangle")).toHaveCount(
    data.months.filter((m) => m.count > 0).length,
  );
  for (const step of data.funnel) {
    await expect(page.getByTestId(`funnel-${step.stage}`)).toContainText(
      step.value >= 1_000_000 ? "M" : usd(step.value),
    );
  }
});

test("hovering a chart point shows a tooltip with the exact figure", async ({ page, api }) => {
  const { months } = await get(api, "/dashboard");
  const best = months.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const index = months.indexOf(best);
  await page.goto("/");
  await page.getByTestId("revenue-chart").locator(".recharts-area-dots circle").nth(index).hover();
  const tip = page.getByTestId("chart-tooltip").first();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText(usd(best.revenue));

  const withCount = months.findIndex((m) => m.count > 0);
  const bars = page.getByTestId("won-chart").locator(".recharts-bar-rectangle");
  await bars.first().hover();
  await expect(page.getByTestId("chart-tooltip").first()).toContainText(
    `${months[withCount].count} ${months[withCount].count === 1 ? "deal" : "deals"} won`,
  );
});

test("ticking a follow-up removes it", async ({ page, api }) => {
  const before = (await get(api, "/dashboard")).follow_ups;
  expect(before.length).toBeGreaterThan(0);
  const ticked = before[0]; // overdue ones come first, so this is the top row
  await page.goto("/");
  const rows = page.getByTestId("follow-up");
  await expect(rows.first()).toBeVisible();
  const shown = await rows.count();
  await rows.first().getByRole("checkbox").click();
  await expect(rows).toHaveCount(shown - 1);
  await expect
    .poll(async () => (await get(api, "/dashboard")).follow_ups.map((f) => f.id))
    .toEqual(before.slice(1).map((f) => f.id));
  await page.reload();
  await expect(rows.first()).toBeVisible();
  expect((await get(api, "/dashboard")).follow_ups.map((f) => f.id)).not.toContain(ticked.id);
});

test("with more than 10 follow-ups due, Show all lists them all", async ({ page, api }) => {
  const contacts = await get(api, "/contacts");
  for (let i = 0; i < 12; i++) {
    await post(api, "/activities", {
      kind: "call",
      description: `Extra follow-up ${i}`,
      date: todayUtc(),
      contact_id: contacts[0].id,
      follow_up_date: addDaysIso(todayUtc(), 1 + (i % 10)),
    });
  }
  const total = (await get(api, "/dashboard")).follow_ups.length;
  expect(total).toBeGreaterThan(10);
  await page.goto("/");
  await expect(page.getByTestId("follow-up")).toHaveCount(10);
  await page.getByRole("button", { name: `Show all (${total})` }).click();
  await expect(page.getByTestId("follow-up")).toHaveCount(total);
});

test("a $2,000,000 deal makes the open value use the short form, with the full figure in a tooltip", async ({
  page,
  api,
}) => {
  const before = (await get(api, "/dashboard")).headline.open_value;
  const orgs = await get(api, "/organizations");
  await post(api, "/deals", {
    name: "Mega deal",
    organization_id: orgs[0].id,
    stage: "new",
    value: 2_000_000,
    close_date: addDaysIso(todayUtc(), 60),
  });
  const total = before + 2_000_000;
  await page.goto("/");
  const figure = page.getByTestId("headline-open-value");
  await expect(figure).toHaveText(`$${(Math.round(total / 100_000) / 10).toFixed(1)}M`);
  await figure.hover();
  await expect(page.getByTestId("money-tooltip")).toHaveText(usd(total));
});

test("quick search finds a contact by part of its name and opens its page", async ({
  page,
  api,
}) => {
  const contacts = await get(api, "/contacts");
  const target = must(contacts.find((c) => c.name === "Daniel Okoro"));
  await page.goto("/");
  await page.getByRole("combobox", { name: "Quick search" }).fill("OKOR");
  const list = page.getByRole("listbox", { name: "Search results" });
  await expect(list.getByText("Contacts")).toBeVisible();
  await list.getByRole("option", { name: /Daniel Okoro/ }).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${target.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Daniel Okoro" })).toBeVisible();
});

test("Log activity logs a call on a deal picked in the form, and it shows in recent activity", async ({
  page,
  api,
}) => {
  const deal = (await get(api, "/deals"))[0];
  await page.goto("/");
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByRole("radio", { name: "Call" }).click();
  await fillForm(dialog, { "Log on a": "Deal", Description: "Called about the renewal" });
  await pick(page, "Deal", deal.name);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  const recent = page.getByTestId("recent").first();
  await expect(recent).toContainText("Called about the renewal");
  await expect(recent).toContainText(deal.name);
  const timeline = await get(api, `/deals/${deal.id}/timeline`);
  expect(timeline.items[0]).toMatchObject({
    kind: "call",
    description: "Called about the renewal",
  });
});

test("Add deal adds a deal, and the open totals change", async ({ page, api }) => {
  const before = (await get(api, "/dashboard")).headline;
  await page.goto("/");
  await expect(page.getByTestId("headline-open-count")).toHaveText(String(before.open_count));
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await fillForm(dialog, { Name: "Dashboard deal", Value: "4000" });
  await pick(page, "Organization", "Brightwave Software");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("headline-open-count")).toHaveText(String(before.open_count + 1));
  await expect(page.getByTestId("headline-open-value")).toHaveText(usd(before.open_value + 4000));
});

test("shows 'No closed deals' when the win rate has nothing to divide", async ({ page, api }) => {
  for (const d of await get(api, "/deals")) {
    if (d.stage === "won" || d.stage === "lost") await api.delete(`deals/${d.id}`);
  }
  await page.goto("/");
  await expect(page.getByTestId("headline-win-rate")).toHaveText("No closed deals");
});
