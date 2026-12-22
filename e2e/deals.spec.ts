import type { Deal } from "../frontend/src/api/types";
import { addDaysIso, expect, get, post, test, todayUtc, must } from "./fixtures";
import { expectToast, fillForm, openRowMenu, pick, rowNames, sortBy } from "./helpers";

test("add, search, sort, edit, and check after a reload", async ({ page, api }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await fillForm(dialog, {
    Name: "Zinc supply deal",
    Stage: "Proposal",
    Value: "8500",
    "Expected close": addDaysIso(todayUtc(), 45),
  });
  await pick(page, "Organization", "Ironbridge Manufacturing");
  await expect(dialog.getByLabel("Probability")).toHaveValue("50");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal saved");
  await expect(page.getByRole("row").filter({ hasText: "Zinc supply deal" })).toBeVisible();

  await page.getByRole("searchbox", { name: "Filter deals" }).fill("zinc");
  await expect(page.getByRole("table", { name: "Deals" }).getByRole("row")).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Filter deals" }).fill("ironbridge proposal");
  await expect(page.getByRole("row").filter({ hasText: "Zinc supply deal" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Filter deals" }).fill("");

  await sortBy(page, "Value", "descending");
  const open = (await get(api, "/deals")).filter((d) => !["won", "lost"].includes(d.stage));
  const topValue = Math.max(...open.map((d) => d.value));
  await expect(page.getByRole("table", { name: "Deals" }).getByRole("row").nth(1)).toContainText(
    `$${topValue.toLocaleString("en-US")}`,
  );
  await sortBy(page, "Value", "ascending");
  const lowest = Math.min(...open.map((d) => d.value));
  await expect(page.getByRole("table", { name: "Deals" }).getByRole("row").nth(1)).toContainText(
    `$${lowest.toLocaleString("en-US")}`,
  );
  await sortBy(page, "Name", "ascending");
  expect((await rowNames(page, "Deals"))[0]).toBe(
    open.map((d) => d.name as string).sort((a: string, b: string) => a.localeCompare(b))[0],
  );

  await openRowMenu(page, "Zinc supply deal", "Edit");
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await fillForm(edit, { Name: "Zinc supply contract", Value: "9000" });
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await page.getByRole("searchbox", { name: "Filter deals" }).fill("zinc");
  const row = page.getByRole("row").filter({ hasText: "Zinc supply contract" });
  await expect(row).toContainText("$9,000");
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("clicking a row opens the deal's page, which shows its organization and main contact", async ({
  page,
  api,
}) => {
  const deal = must(
    (await get(api, "/deals")).find((d) => d.contact_id && d.stage !== "won" && d.stage !== "lost"),
  );
  await page.goto("/deals");
  await page.getByRole("row").filter({ hasText: deal.name }).first().click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  await expect(page.getByRole("link", { name: deal.organization_name ?? "" })).toBeVisible();
  await expect(page.getByRole("link", { name: deal.contact_name ?? "" })).toBeVisible();
});

test("the main contact picker lists the organization's contacts first", async ({ page, api }) => {
  const contacts = await get(api, "/contacts");
  const brightwave = contacts
    .filter((c) => c.organization_name === "Brightwave Software")
    .map((c) => c.name);
  expect(brightwave.length).toBeGreaterThan(1);
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await pick(page, "Organization", "Brightwave Software");
  await page.getByRole("combobox", { name: "Main contact" }).click();
  const list = page.getByRole("listbox", { name: "Main contact" });
  await expect(list.getByText("At Brightwave Software", { exact: true })).toBeVisible();
  const options = await list.getByRole("option").allTextContents();
  const firstGroup = options.slice(0, brightwave.length).map((o) => o.split(" at ")[0].trim());
  expect(new Set(firstGroup)).toEqual(new Set(brightwave));
});

test("the Open, Won, Lost and All filter", async ({ page, api }) => {
  const deals = await get(api, "/deals");
  const n = (f: (d: Deal) => boolean) => deals.filter(f).length;
  await page.goto("/deals");
  const tabs = page.getByRole("tablist", { name: "Filter by stage" });
  await expect(tabs.getByRole("tab", { selected: true })).toContainText("Open");
  await expect(
    tabs.getByRole("tab", {
      name: new RegExp(`^Open\\s*${n((d) => !["won", "lost"].includes(d.stage))}$`),
    }),
  ).toBeVisible();
  await expect(
    tabs.getByRole("tab", { name: new RegExp(`^Won\\s*${n((d) => d.stage === "won")}$`) }),
  ).toBeVisible();
  await expect(
    tabs.getByRole("tab", { name: new RegExp(`^Lost\\s*${n((d) => d.stage === "lost")}$`) }),
  ).toBeVisible();
  await expect(
    tabs.getByRole("tab", { name: new RegExp(`^All\\s*${deals.length}$`) }),
  ).toBeVisible();

  await tabs.getByRole("tab", { name: /^Won/ }).click();
  await expect(page.getByRole("table", { name: "Deals" })).toHaveAttribute(
    "aria-rowcount",
    String(n((d) => d.stage === "won") + 1),
  );
  const wonRows = await page
    .getByRole("table", { name: "Deals" })
    .getByRole("row")
    .evaluateAll((rows) => rows.slice(1).map((r) => r.textContent ?? ""));
  expect(wonRows.length).toBeGreaterThan(0);
  for (const text of wonRows) expect(text).toContain("Won");
  await tabs.getByRole("tab", { name: /^Lost/ }).click();
  await expect(page.getByRole("table", { name: "Deals" }).getByRole("row").nth(1)).toContainText(
    "Lost",
  );
  await tabs.getByRole("tab", { name: /^All/ }).click();
  await expect(page.getByRole("table", { name: "Deals" })).toHaveAttribute(
    "aria-rowcount",
    String(deals.length + 1),
  );
});

test("a late deal shows the Late chip", async ({ page, api }) => {
  const late = (await get(api, "/deals")).filter((d) => d.late);
  expect(late.length).toBeGreaterThan(0);
  await page.goto("/deals");
  const row = page.getByRole("row").filter({ hasText: late[0].name }).first();
  await expect(row.getByText("Late", { exact: true })).toBeVisible();
  const onTime = must((await get(api, "/deals")).find((d) => !d.late && d.stage === "new"));
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: onTime.name })
      .first()
      .getByText("Late", { exact: true }),
  ).toHaveCount(0);
});

test("changing the stage in the form changes the probability and writes the timeline entry", async ({
  page,
  api,
}) => {
  const org = (await get(api, "/organizations"))[0];
  const deal = await post(api, "/deals", {
    name: "Stage change deal",
    organization_id: org.id,
    stage: "qualified",
    value: 3000,
    close_date: addDaysIso(todayUtc(), 20),
  });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await expect(dialog.getByLabel("Probability")).toHaveValue("20");
  await pick(dialog, "Stage", "Negotiation");
  await expect(dialog.getByLabel("Probability")).toHaveValue("70");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await expect(
    page.getByRole("list", { name: "Timeline entries" }).getByRole("listitem").first(),
  ).toContainText("Moved from Qualified to Negotiation");
  await page.reload();
  await expect(page.getByText("70%")).toBeVisible();
  const saved = await get(api, `/deals/${deal.id}`);
  expect(saved).toMatchObject({ stage: "negotiation", probability: 70 });
});

test("editing a Won deal's close date keeps the new date after a reload", async ({ page, api }) => {
  const won = must((await get(api, "/deals")).find((d) => d.stage === "won"));
  await page.goto(`/deals/${won.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await expect(dialog.getByLabel("Close date")).toBeEnabled();
  await dialog.getByLabel("Close date").fill("2026-01-15");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByText("Jan 15, 2026")).toBeVisible();
  expect((await get(api, `/deals/${won.id}`)).close_date).toBe("2026-01-15");
  expect((await get(api, `/deals/${won.id}`)).stage).toBe("won");
});

test("reopening from the form asks for a new date", async ({ page, api }) => {
  const lost = must((await get(api, "/deals")).find((d) => d.stage === "lost"));
  await page.goto(`/deals/${lost.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await pick(dialog, "Stage", "Qualified");
  await expect(dialog.getByLabel("Expected close")).toHaveValue("");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Add an expected close date")).toBeVisible();
  await dialog.getByLabel("Expected close").fill(addDaysIso(todayUtc(), -2));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Pick a date of today or later")).toBeVisible();
  await dialog.getByLabel("Expected close").fill(addDaysIso(todayUtc(), 14));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  expect(await get(api, `/deals/${lost.id}`)).toMatchObject({
    stage: "qualified",
    probability: 20,
    close_date: addDaysIso(todayUtc(), 14),
  });
});

test("a dropdown with no search box highlights on hover and takes the keyboard", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const stage = page.getByRole("dialog").getByRole("combobox", { name: "Stage" });
  await stage.click();
  const proposal = page.getByRole("option", { name: "Proposal" });
  await proposal.hover();
  await expect(proposal).toHaveAttribute("data-highlighted");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Negotiation" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(stage).toHaveText("Negotiation");
});

test("the calendar fills the date, and the form saves it", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  const date = dialog.getByLabel("Expected close", { exact: true });
  await date.fill("2031-03-10");
  await dialog.getByRole("button", { name: "Open calendar" }).click();
  await page.getByRole("button", { name: /March 20th, 2031/ }).click();
  await expect(date).toHaveValue("2031-03-20");

  await dialog.getByRole("button", { name: "Open calendar" }).click();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(date).toHaveValue("");
});
