import { expect, get, must, test } from "./fixtures";

test("the top bar finds an organization, a contact and a deal, and opens each", async ({
  page,
  api,
}) => {
  const organization = (await get(api, "/organizations"))[0];
  const contact = must((await get(api, "/contacts")).find((c) => c.name === "Daniel Okoro"));
  const deal = (await get(api, "/deals"))[0];
  await page.goto("/");

  for (const [kind, title, record] of [
    ["organizations", "Organizations", organization],
    ["contacts", "Contacts", contact],
    ["deals", "Deals", deal],
  ] as const) {
    // Part of the name, in the wrong case, from whatever page the last one opened
    await page
      .getByRole("combobox", { name: "Find an organization, contact or deal" })
      .fill(record.name.slice(1).toUpperCase());
    await page
      .getByRole("listbox", { name: "Search results" })
      .getByRole("group", { name: title })
      .getByRole("option", { name: record.name })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/${kind}/${record.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: record.name })).toBeVisible();
  }
});
