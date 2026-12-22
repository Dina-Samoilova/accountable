import { type Locator, type Page, expect } from "@playwright/test";
import { PASSWORD } from "./people";

/**
 * Drags a card with real mouse steps. dnd-kit needs some movement before a drag starts (5px),
 * so this moves a little, then in steps to the target, and waits for the placeholder before dropping.
 * `where` picks the half of the target card to drop on: "above" puts the card before it, "below" after it.
 */
export async function dragCard(
  page: Page,
  card: Locator,
  target: Locator,
  where: "above" | "below" | "inside" = "inside",
) {
  const from = await card.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("dragCard: card or target is not visible");
  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  const endX = to.x + to.width / 2;
  const endY =
    where === "above" ? to.y + 4 : where === "below" ? to.y + to.height - 4 : to.y + to.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 3 }); // past the 5px start distance
  await page.mouse.move(endX, endY, { steps: 25 });
  await expect(page.locator('[data-placeholder="true"]')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('[data-placeholder="true"]')).toHaveCount(0);
}

/** Fills form fields by their labels. Text boxes and dates are typed, dropdowns are picked from. */
export async function fillForm(scope: Page | Locator, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const field = scope.getByLabel(label, { exact: true });
    // Dropdowns are buttons. A text box with suggestions is typed into like any other.
    const isDropdown = await field.evaluate((el) => el.matches('button[role="combobox"]'));
    if (isDropdown) await pick(scope, label, value);
    else await field.fill(value);
  }
}

/** Picks an option in a dropdown such as Stage, Organization or Main contact. */
export async function pick(scope: Page | Locator, label: string, option: string | RegExp) {
  // The list is drawn outside the dialog that opened it, so it is looked up on the whole page.
  const page = "page" in scope ? scope.page() : scope;
  await scope.getByRole("combobox", { name: label, exact: true }).click();
  await page
    .getByRole("listbox", { name: label })
    .getByRole("option", { name: option })
    .first()
    .click();
}

/**
 * Opens the "more" menu on the row that contains `text` and chooses an item. Long tables only draw the rows
 * on screen, so a text match is first narrowed with the filter box, the way a person would.
 */
export async function openRowMenu(page: Page, text: string | RegExp, item: "Edit" | "Delete") {
  if (typeof text === "string") await page.getByRole("searchbox", { name: /^Filter/ }).fill(text);
  const row = page.getByRole("row").filter({ hasText: text }).first();
  await row.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
}

/** Clicks a column heading and waits until the table says it's sorted by it. */
export async function sortBy(page: Page, heading: string, direction: "ascending" | "descending") {
  const header = page.getByRole("columnheader", { name: heading });
  for (let i = 0; i < 3; i++) {
    if ((await header.getAttribute("aria-sort")) === direction) return;
    await header.getByRole("button").click();
  }
  await expect(header).toHaveAttribute("aria-sort", direction);
}

export function rowNames(page: Page, tableLabel: string): Promise<string[]> {
  return page
    .getByRole("table", { name: tableLabel })
    .getByRole("row")
    .evaluateAll((rows) =>
      rows.slice(1).map((r) => (r.querySelector('[role="cell"]')?.textContent ?? "").trim()),
    );
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
