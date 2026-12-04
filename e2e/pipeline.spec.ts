import { addDaysIso, expect, get, post, test, todayUtc, must } from "./fixtures";
import { dragCard, expectToast, pick, fillForm } from "./helpers";
import type { APIRequestContext, Page } from "@playwright/test";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const num = (s: string | null) => Number((s ?? "").replace(/[^0-9.-]/g, ""));

// Not by role: Radix hides the page from the accessibility tree while a dialog is open.
const column = (page: Page, stage: string) =>
  page.locator(`section[data-stage="${stage.toLowerCase()}"]`);
const card = (page: Page, name: string) => page.getByTestId("card").filter({ hasText: name });
const columnTotal = async (page: Page, stage: string) =>
  num(await column(page, stage).getByTestId("column-total").textContent());
const boardNumbers = async (page: Page) => ({
  open: num(await page.getByTestId("board-open-value").textContent()),
  expected: num(await page.getByTestId("board-expected").textContent()),
  count: num(await page.getByTestId("board-open-count").textContent()),
  late: num(await page.getByTestId("board-late").textContent()),
});

/** Four cards of ours: two in Qualified, one in Proposal, one in Won, so the drops have known neighbours. */
async function setup(api: APIRequestContext) {
  const org = (await get(api, "/organizations"))[0];
  const mk = (name: string, stage: string, value: number, extra: Record<string, unknown> = {}) =>
    post(api, "/deals", {
      name,
      organization_id: org.id,
      stage,
      value,
      close_date: addDaysIso(todayUtc(), 40),
      ...extra,
    });
  const a = await mk("Pipe A", "qualified", 4000);
  const b = await mk("Pipe B", "qualified", 6000);
  const p = await mk("Pipe P", "proposal", 2000);
  return { org, a, b, p, mk };
}

test("drag a card to another open column: the column and board totals change at once, and it holds after a reload", async ({
  page,
  api,
}) => {
  const { a } = await setup(api);
  await page.goto("/pipeline");
  await expect(card(page, "Pipe A")).toBeVisible();

  const before = await boardNumbers(page);
  const qBefore = await columnTotal(page, "Qualified");
  const pBefore = await columnTotal(page, "Proposal");

  // hold the server's answer so only the optimistic update can explain the change
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  await dragCard(page, card(page, "Pipe A"), card(page, "Pipe P"), "above");

  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toBeVisible();
  expect(await columnTotal(page, "Qualified")).toBe(qBefore - 4000);
  expect(await columnTotal(page, "Proposal")).toBe(pBefore + 4000);
  const during = await boardNumbers(page);
  expect(during.open).toBe(before.open);
  expect(during.count).toBe(before.count);
  expect(during.expected).toBe(before.expected + 4000 * 0.3); // 20% became 50%
  release();

  await expect.poll(async () => (await get(api, `/deals/${a.id}`)).stage).toBe("proposal");
  await page.reload();
  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toBeVisible();
  expect(await columnTotal(page, "Proposal")).toBe(pBefore + 4000);

  // the deals list shows the new stage and probability
  await page.goto("/deals");
  const row = page.getByRole("row").filter({ hasText: "Pipe A" });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("drag within a column to the middle: the order holds after a reload", async ({
  page,
  api,
}) => {
  const { mk } = await setup(api);
  await mk("Pipe C", "qualified", 1000);
  await mk("Pipe D", "qualified", 1000);
  // top to bottom: D, C, B, A (new cards go on top)
  await page.goto("/pipeline");
  const names = async () =>
    (await column(page, "Qualified").getByTestId("card").allTextContents()).flatMap(
      (t) => /Pipe [A-D]/.exec(t) ?? [],
    );
  await expect(card(page, "Pipe D")).toBeVisible();
  const start = await names();
  expect(start).toEqual(["Pipe D", "Pipe C", "Pipe B", "Pipe A"]);

  await dragCard(page, card(page, "Pipe D"), card(page, "Pipe B"), "below"); // D goes between B and A
  await expect
    .poll(async () => (await names()).join())
    .toBe(["Pipe C", "Pipe B", "Pipe D", "Pipe A"].join());
  await expect
    .poll(async () =>
      (await get(api, "/pipeline")).columns[1].cards
        .map((c) => c.name)
        .filter((n: string) => n.startsWith("Pipe ")),
    )
    .toEqual(["Pipe C", "Pipe B", "Pipe D", "Pipe A"]);
  await page.reload();
  await expect(card(page, "Pipe D")).toBeVisible();
  expect((await names()).join()).toBe(["Pipe C", "Pipe B", "Pipe D", "Pipe A"].join());
});

test("drag a Won card to an open column and cancel: the card is back in Won and nothing changed", async ({
  page,
  api,
}) => {
  const won = must((await get(api, "/pipeline")).columns.find((c) => c.stage === "won")).cards[0];
  await page.goto("/pipeline");
  const wonTotal = await columnTotal(page, "Won");
  await dragCard(
    page,
    card(page, won.name),
    column(page, "Qualified").getByTestId("card").first(),
    "above",
  );

  const dialog = page.getByRole("dialog", { name: "Reopen deal" });
  await expect(dialog).toBeVisible();
  // nothing moved yet
  await expect(column(page, "Won").getByTestId("card").filter({ hasText: won.name })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(column(page, "Won").getByTestId("card").filter({ hasText: won.name })).toBeVisible();
  expect(await columnTotal(page, "Won")).toBe(wonTotal);
  await page.reload();
  await expect(column(page, "Won").getByTestId("card").filter({ hasText: won.name })).toBeVisible();
  expect(await get(api, `/deals/${won.id}`)).toMatchObject({
    stage: "won",
    close_date: won.close_date,
    probability: 100,
  });
});

test("drag a Won card to an open column and confirm with a date: the deal is open with that date", async ({
  page,
  api,
}) => {
  const won = must((await get(api, "/pipeline")).columns.find((c) => c.stage === "won")).cards[0];
  const date = addDaysIso(todayUtc(), 21);
  await page.goto("/pipeline");
  await dragCard(
    page,
    card(page, won.name),
    column(page, "Proposal").getByTestId("card").first(),
    "above",
  );
  const dialog = page.getByRole("dialog", { name: "Reopen deal" });
  await dialog.getByLabel("Expected close date").fill(addDaysIso(todayUtc(), -1));
  await dialog.getByRole("button", { name: "Reopen deal" }).click();
  await expect(dialog.getByText("Pick a date of today or later")).toBeVisible();
  await dialog.getByLabel("Expected close date").fill(date);
  await dialog.getByRole("button", { name: "Reopen deal" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: won.name }),
  ).toBeVisible();
  expect(await get(api, `/deals/${won.id}`)).toMatchObject({
    stage: "proposal",
    close_date: date,
    probability: 50,
  });
});

test("the move appears in the dashboard's recent activity", async ({ page, api }) => {
  const { a } = await setup(api);
  await page.goto("/pipeline");
  await dragCard(page, card(page, "Pipe A"), card(page, "Pipe P"), "below");
  await expect.poll(async () => (await get(api, `/deals/${a.id}`)).stage).toBe("proposal");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  const first = page.getByTestId("recent").first();
  await expect(first).toContainText("Moved from Qualified to Proposal");
  await expect(first).toContainText("Pipe A");
});

test("winning a deal whose main contact is a Lead makes them a Customer and raises 'won this month'", async ({
  page,
  api,
}) => {
  const org = (await get(api, "/organizations"))[0];
  const lead = await post(api, "/contacts", {
    name: "Lena Lead",
    email: "lena@lead.example",
    status: "lead",
    organization_id: org.id,
  });
  const deal = await post(api, "/deals", {
    name: "Pipe Big Win",
    organization_id: org.id,
    contact_id: lead.id,
    stage: "negotiation",
    value: 7000,
    close_date: addDaysIso(todayUtc(), 10),
  });
  const wonBefore = (await get(api, "/dashboard")).headline.won_this_month;
  await page.goto("/pipeline");
  await dragCard(
    page,
    card(page, "Pipe Big Win"),
    column(page, "Won").getByTestId("card").first(),
    "above",
  );
  await expect.poll(async () => (await get(api, `/deals/${deal.id}`)).stage).toBe("won");

  const contact = await get(api, `/contacts/${lead.id}`);
  expect(contact.status).toBe("customer");
  const timeline = await get(api, `/contacts/${lead.id}/timeline`);
  expect(timeline.items.map((i) => i.description)).toContain(
    "Status changed from Lead to Customer (Pipe Big Win won)",
  );

  await page.goto("/");
  await expect(page.getByTestId("headline-won")).toHaveText(money(wonBefore + 7000));
  await page.goto(`/contacts/${lead.id}`);
  await expect(page.getByText("Customer").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline entries" })).toContainText(
    "Status changed from Lead to Customer",
  );
});

test("when the server refuses a move, the card goes back and a message explains why", async ({
  page,
  api,
}) => {
  const { a } = await setup(api);
  await page.goto("/pipeline");
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({ errors: { stage: "That move is not allowed right now" } }),
    }),
  );
  const before = await columnTotal(page, "Proposal");
  await dragCard(page, card(page, "Pipe A"), card(page, "Pipe P"), "above");
  await expectToast(page, "Pipe A was not moved. That move is not allowed right now");
  await expect(
    column(page, "Qualified").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toBeVisible();
  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toHaveCount(0);
  expect(await columnTotal(page, "Proposal")).toBe(before);
  expect((await get(api, `/deals/${a.id}`)).stage).toBe("qualified");
});

test("a late deal's card shows the Late chip", async ({ page, api }) => {
  const board = await get(api, "/pipeline");
  const late = board.columns.flatMap((c) => c.cards).filter((c) => c.late);
  expect(late.length).toBeGreaterThan(0);
  await page.goto("/pipeline");
  await expect(card(page, late[0].name).getByText("Late", { exact: true })).toBeVisible();
  await expect(
    page.getByTestId("card").filter({ has: page.getByText("Late", { exact: true }) }),
  ).toHaveCount(late.length);
  await expect(page.getByTestId("board-late")).toHaveText(String(board.late_count));
});

test("typing in the filter box leaves only the matching cards", async ({ page, api }) => {
  const { mk } = await setup(api);
  await mk("Quokka rollout", "new", 900);
  await page.goto("/pipeline");
  await expect(card(page, "Quokka rollout")).toBeVisible();
  const all = await page.getByTestId("card").count();
  expect(all).toBeGreaterThan(5);
  await page.getByRole("searchbox", { name: "Filter cards" }).fill("QUOKKA");
  await expect(page.getByTestId("card")).toHaveCount(1);
  await expect(card(page, "Quokka rollout")).toBeVisible();
  await page.getByRole("searchbox", { name: "Filter cards" }).fill("");
  await expect(page.getByTestId("card")).toHaveCount(all);
});

test('"+" on a column adds a deal at that stage', async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await expect(dialog.getByLabel("Probability")).toHaveValue("50");
  await fillForm(dialog, { Name: "Pipe plus deal", Value: "3300" });
  await pick(page, "Organization", "Brightwave Software");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(column(page, "Proposal").getByTestId("card").first()).toContainText(
    "Pipe plus deal",
  );
});

test('"Show all" on Won shows older deals', async ({ page, api }) => {
  const recent = must((await get(api, "/pipeline")).columns.find((c) => c.stage === "won"));
  const all = must(
    (await get(api, "/pipeline?closed_days=all")).columns.find((c) => c.stage === "won"),
  );
  expect(all.cards.length).toBeGreaterThan(recent.cards.length);
  await page.goto("/pipeline");
  await expect(column(page, "Won").getByTestId("card")).toHaveCount(recent.cards.length);
  await expect(column(page, "Won")).toContainText("Showing last 90 days");
  await column(page, "Won").getByRole("button", { name: "Show all" }).click();
  await expect(column(page, "Won").getByTestId("card")).toHaveCount(all.cards.length);
  // the totals never depended on the 90 day limit
  expect(await columnTotal(page, "Won")).toBe(all.total);
});

test("one move done with the keyboard", async ({ page, api }) => {
  const { a } = await setup(api);
  await page.goto("/pipeline");
  const target = card(page, "Pipe A");
  await expect(target).toBeVisible();
  await target.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  // the card follows the keys: wait for it to show in the next column, then drop it
  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect.poll(async () => (await get(api, `/deals/${a.id}`)).stage).toBe("proposal");
  await expect(
    column(page, "Proposal").getByTestId("card").filter({ hasText: "Pipe A" }),
  ).toBeVisible();
});

test("a plain click on a card still opens the deal", async ({ page, api }) => {
  const { a } = await setup(api);
  await page.goto("/pipeline");
  await card(page, "Pipe A").click();
  await expect(page).toHaveURL(new RegExp(`/deals/${a.id}$`));
});
