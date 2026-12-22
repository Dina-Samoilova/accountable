import { expect, get, post, test } from "./fixtures";
import { expectToast, fillForm, openRowMenu, rowNames, sortBy } from "./helpers";

test("add, search, sort both ways, edit, and check after a reload", async ({ page, api }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await fillForm(dialog, {
    Name: "Zebra Industries",
    Website: "zebra.example",
    Industry: "Mining",
    Notes: "Met at the expo",
  });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Organization saved");
  await expect(page.getByRole("row").filter({ hasText: "Zebra Industries" })).toBeVisible();

  // search
  await page.getByRole("searchbox", { name: "Filter organizations" }).fill("ZEBRA");
  await expect(page.getByRole("table", { name: "Organizations" }).getByRole("row")).toHaveCount(2); // header + 1
  await page.getByRole("searchbox", { name: "Filter organizations" }).fill("mining");
  await expect(page.getByRole("row").filter({ hasText: "Zebra Industries" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Filter organizations" }).fill("");

  // sort both ways
  const all = (await get(api, "/organizations")).map((o) => o.name as string);
  const asc = [...all].sort((a, b) => a.localeCompare(b));
  await sortBy(page, "Name", "ascending");
  expect(await rowNames(page, "Organizations")).toEqual(asc);
  await sortBy(page, "Name", "descending");
  expect(await rowNames(page, "Organizations")).toEqual([...asc].reverse());
  await sortBy(page, "Industry", "ascending");
  const byIndustry = await rowNames(page, "Organizations");
  expect(byIndustry).toHaveLength(all.length);

  // edit
  await openRowMenu(page, "Zebra Industries", "Edit");
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await expect(edit.getByLabel("Name")).toHaveValue("Zebra Industries");
  await fillForm(edit, { Name: "Zebra Industries Ltd", Industry: "Retail" });
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  const row = page.getByRole("row").filter({ hasText: "Zebra Industries Ltd" });
  await expect(row).toContainText("Retail");
  const saved = (await get(api, "/organizations")).find((o) => o.name === "Zebra Industries Ltd");
  expect(saved).toMatchObject({
    website: "https://zebra.example",
    industry: "Retail",
    notes: "Met at the expo",
  });
});

test("clicking a row opens the organization's page", async ({ page, api }) => {
  const org = (await get(api, "/organizations"))[0];
  await page.goto("/organizations");
  await page.getByRole("row").filter({ hasText: org.name }).first().click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: org.name })).toBeVisible();
});

test("the industry field suggests an industry already used, once", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  const industry = dialog.getByRole("combobox", { name: "Industry" });
  await industry.click();
  const list = page.getByRole("listbox", { name: "Industry" });
  const options = await list.getByRole("option").allTextContents();
  expect(options).toContain("Software");
  expect(options).toContain("Healthcare");
  expect(new Set(options.map((o) => o.toLowerCase())).size).toBe(options.length);

  await industry.fill("soft");
  await expect(list.getByRole("option")).toHaveText(["Software"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(industry).toHaveValue("Software");
  await expect(list).toBeHidden();

  // Escape closes the list and leaves the form open
  await industry.click();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(dialog).toBeVisible();

  // A new industry can still be typed
  await industry.fill("Farming");
  await expect(industry).toHaveValue("Farming");
});

test("a duplicate name shows 'Acme Corp already exists.' with a link to it", async ({
  page,
  api,
}) => {
  const acme = await post(api, "/organizations", { name: "Acme Corp" });
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await fillForm(dialog, { Name: "  acme CORP " });
  await dialog.getByRole("button", { name: "Save" }).click();
  const notice = dialog.getByRole("alert");
  await expect(notice).toHaveText("Acme Corp already exists.");
  await notice.getByRole("link", { name: "Acme Corp" }).click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${acme.id}$`));
});

test("a missing name shows 'Add a name'", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Add a name")).toBeVisible();
  await fillForm(dialog, { Name: "X", Website: "nodot" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a website like example.com")).toBeVisible();
});

test("the organization page shows its contacts, deals and combined timeline, with labels", async ({
  page,
  api,
}) => {
  const org = await post(api, "/organizations", { name: "Timeline Test Co" });
  const jane = await post(api, "/contacts", {
    name: "Jane Timeline",
    email: "jane@timeline.example",
    status: "lead",
    organization_id: org.id,
  });
  const deal = await post(api, "/deals", {
    name: "Timeline deal",
    organization_id: org.id,
    contact_id: jane.id,
    stage: "new",
    value: 1200,
    close_date: "2027-03-01",
  });
  await post(api, "/activities", {
    kind: "note",
    description: "Note on Jane",
    date: "2026-12-01",
    contact_id: jane.id,
  });
  await post(api, "/activities", {
    kind: "call",
    description: "Call on the deal",
    date: "2026-12-02",
    deal_id: deal.id,
  });

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: "Contacts (1)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deals (1)" })).toBeVisible();
  const entries = page.getByRole("list", { name: "Timeline entries" });
  const note = entries.getByRole("listitem").filter({ hasText: "Note on Jane" });
  await expect(note.getByRole("link", { name: "Jane Timeline" })).toBeVisible();
  const call = entries.getByRole("listitem").filter({ hasText: "Call on the deal" });
  await expect(call.getByRole("link", { name: "Timeline deal" })).toBeVisible();
  // newest first
  await expect(entries.getByRole("listitem").first()).toContainText("Call on the deal");
});
