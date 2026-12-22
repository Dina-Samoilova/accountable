import { expect, get, test, must } from "./fixtures";
import { expectToast, fillForm, openRowMenu, pick, rowNames, sortBy } from "./helpers";

test("add, search, sort, edit, and check after a reload", async ({ page, api }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await fillForm(dialog, {
    Name: "Zoe Zimmerman",
    "Job title": "Buyer",
    Email: "zoe@zimmerman.example",
    Phone: "555 0199",
    Status: "Qualified",
  });
  await pick(page, "Organization", "Keystone Logistics");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Contact saved");

  await page.getByRole("searchbox", { name: "Filter contacts" }).fill("zimmerman");
  await expect(page.getByRole("table", { name: "Contacts" }).getByRole("row")).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Filter contacts" }).fill("keystone logistics buyer");
  await expect(page.getByRole("row").filter({ hasText: "Zoe Zimmerman" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Filter contacts" }).fill("");

  await sortBy(page, "Name", "descending");
  expect((await rowNames(page, "Contacts"))[0]).toBe("Zoe Zimmerman");
  await sortBy(page, "Name", "ascending");
  const all = (await get(api, "/contacts"))
    .map((c) => c.name as string)
    .sort((a: string, b: string) => a.localeCompare(b));
  expect((await rowNames(page, "Contacts")).slice(0, 5)).toEqual(all.slice(0, 5));

  await openRowMenu(page, "Zoe Zimmerman", "Edit");
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await fillForm(edit, { "Job title": "Head of Buying", Status: "Customer" });
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await page.getByRole("searchbox", { name: "Filter contacts" }).fill("Zoe");
  const row = page.getByRole("row").filter({ hasText: "Zoe Zimmerman" });
  await expect(row).toContainText("Head of Buying");
  await expect(row).toContainText("Customer");
  await expect(row).toContainText("Keystone Logistics");
});

test("clicking a row opens the contact's page, with its organization and deals", async ({
  page,
  api,
}) => {
  const contacts = await get(api, "/contacts");
  const deals = await get(api, "/deals");
  const withDeal = must(contacts.find((c) => deals.some((d) => d.contact_id === c.id)));
  const dealNames = deals.filter((d) => d.contact_id === withDeal.id).map((d) => d.name);
  await page.goto("/contacts");
  await page.getByRole("row").filter({ hasText: withDeal.name }).first().click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${withDeal.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: withDeal.name })).toBeVisible();
  await expect(
    page.getByRole("link", { name: withDeal.organization_name ?? "" }).first(),
  ).toBeVisible();
  const dealsPanel = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /^Deals/ }) });
  for (const name of dealNames) await expect(dealsPanel.getByRole("link", { name })).toBeVisible();
});

test("the status tabs filter the list, with counts", async ({ page, api }) => {
  const contacts = await get(api, "/contacts");
  const count = (s: string) => contacts.filter((c) => c.status === s).length;
  await page.goto("/contacts");
  const tabs = page.getByRole("tablist", { name: "Filter by status" });
  await expect(
    tabs.getByRole("tab", { name: new RegExp(`^All\\s*${contacts.length}$`) }),
  ).toBeVisible();
  for (const [tab, status] of [
    ["Lead", "lead"],
    ["Qualified", "qualified"],
    ["Customer", "customer"],
  ]) {
    await expect(
      tabs.getByRole("tab", { name: new RegExp(`^${tab}\\s*${count(status)}$`) }),
    ).toBeVisible();
    await tabs.getByRole("tab", { name: new RegExp(`^${tab}`) }).click();
    const names = new Set(contacts.filter((c) => c.status === status).map((c) => c.name));
    const shown = await rowNames(page, "Contacts");
    expect(shown.length).toBe(Math.min(names.size, shown.length));
    for (const n of shown) expect(names.has(n)).toBe(true);
    await expect(page.getByRole("tab", { name: new RegExp(`^${tab}`) })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  }
});

test("a contact with no email or phone shows 'Add an email or a phone number'", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await fillForm(dialog, { Name: "No Contact Details" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Add an email or a phone number")).toBeVisible();
  await fillForm(dialog, { Email: "not-an-email" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a valid email like name@example.com")).toBeVisible();
});

test("a duplicate email is refused, with a link to the existing contact", async ({ page, api }) => {
  const maya = must((await get(api, "/contacts")).find((c) => c.name === "Maya Patel"));
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await fillForm(dialog, { Name: "Someone Else", Email: ` ${must(maya.email).toUpperCase()} ` });
  await dialog.getByRole("button", { name: "Save" }).click();
  const notice = dialog.getByRole("alert");
  await expect(notice).toContainText("Maya Patel already uses this email.");
  await notice.getByRole("link", { name: "Maya Patel" }).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${maya.id}$`));
  expect((await get(api, "/contacts")).filter((c) => c.name === "Someone Else")).toHaveLength(0);
});
