import type { Locator, Page } from "@playwright/test";
import { expect, get, must, test } from "./fixtures";
import { dragCard, expectToast, fillForm, openRowMenu, pick } from "./helpers";

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const DARK_PANEL = "rgb(10, 47, 60)";
const WHITE = "rgb(255, 255, 255)";

const backgroundOf = (target: Locator) =>
  target.evaluate((el) => getComputedStyle(el).backgroundColor);

/** 0 (black) to 1 (white). Chrome reports color-mix results as color(srgb ...) and the rest as rgb(...). */
function brightness(css: string): number {
  const numbers = (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  const scale = css.startsWith("color(") ? 1 : 255;
  return Math.max(...numbers) / scale;
}

const pageBackground = (page: Page) => backgroundOf(page.locator("body"));

type Theme = "Light" | "Dark" | "System";

const openMenu = (page: Page) => page.getByRole("button", { name: /^Account menu/ }).click();

async function choose(page: Page, theme: Theme) {
  await openMenu(page);
  await page.getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

async function expectChosen(page: Page, theme: Theme) {
  await openMenu(page);
  await expect(page.getByRole("menuitemradio", { name: theme })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

test("starts in light mode, whatever the device is set to", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expectChosen(page, "Light");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("Dark is kept after a reload, and Light brings it back", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  expect(await backgroundOf(page.locator("main section").first())).toBe(DARK_PANEL);
  await page.reload();
  await expectChosen(page, "Dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);

  await choose(page, "Light");
  await page.reload();
  await expectChosen(page, "Light");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("System follows the device when it changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "System");
  await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => pageBackground(page)).toBe(LIGHT_PAGE);

  await page.reload();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE);
  await expectChosen(page, "System");
});

test("dark mode and the menu stay on every page", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Dark");

  for (const section of ["Orgs", "Contacts", "Deals", "Pipeline"]) {
    await page.getByRole("link", { name: section }).click();
    await expect(page.getByRole("button", { name: /^Account menu/ }), section).toBeVisible();
    expect(await pageBackground(page), section).toBe(DARK_PAGE);
  }

  await page.getByRole("link", { name: "Orgs" }).click();
  await page.getByRole("row").nth(1).click();
  await expect(page).toHaveURL(/\/organizations\/\d+/);
  await expectChosen(page, "Dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});

test("dialogs and messages follow the mode", async ({ page }) => {
  await page.goto("/deals");
  await choose(page, "Dark");

  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  expect(brightness(await backgroundOf(dialog))).toBeLessThan(0.4);

  await fillForm(dialog, { Name: "Dark mode deal", Stage: "New", Value: "1200" });
  await pick(page, "Organization", "Ironbridge Manufacturing");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal saved");
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Deal saved" }).first();
  expect(await backgroundOf(toast)).not.toBe(WHITE);
  expect(brightness(await backgroundOf(toast))).toBeLessThan(0.4);
});

test("the delete dialog follows the mode", async ({ page }) => {
  await page.goto("/organizations");
  await choose(page, "Dark");

  await openRowMenu(page, "Ironbridge Manufacturing", "Delete");
  const dialog = page.getByRole("dialog", { name: /^Delete / });
  await expect(dialog).toBeVisible();
  expect(brightness(await backgroundOf(dialog))).toBeLessThan(0.4);
});

test("the reopen dialog follows the mode", async ({ page, api }) => {
  const won = must((await get(api, "/pipeline")).columns.find((c) => c.stage === "won")).cards[0];
  await page.goto("/pipeline");
  await choose(page, "Dark");

  // Not by role: Radix hides the page from the accessibility tree while a dialog is open
  const target = page.locator('section[data-stage="qualified"]').getByTestId("card").first();
  await dragCard(page, page.getByTestId("card").filter({ hasText: won.name }), target, "above");
  const dialog = page.getByRole("dialog", { name: "Reopen deal" });
  await expect(dialog).toBeVisible();
  expect(brightness(await backgroundOf(dialog))).toBeLessThan(0.4);
});

for (const saved of ["dark", "system"]) {
  test(`with ${saved} saved, the mode is on the page before the app has rendered`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript((theme) => localStorage.setItem("accountable-theme", theme), saved);
    // With the app's script replaced by an empty one, only the script in index.html can have set the mode
    await page.route("**/src/app/main.tsx*", (route) =>
      route.fulfill({ contentType: "text/javascript", body: "" }),
    );
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("#root")).toBeEmpty();
  });
}
