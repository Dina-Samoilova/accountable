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

const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });
const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });

async function goDark(page: Page) {
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
}

test("starts in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(toDark(page)).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the toggle switches the mode", async ({ page }) => {
  await page.goto("/");
  await goDark(page);
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  expect(await backgroundOf(page.locator("main section").first())).toBe(DARK_PANEL);
});

test("the choice is remembered after a reload", async ({ page }) => {
  await page.goto("/");
  await goDark(page);
  await page.reload();
  await expect(toLight(page)).toBeVisible();
  expect(await pageBackground(page)).toBe(DARK_PAGE);

  await toLight(page).click();
  await page.reload();
  await expect(toDark(page)).toBeVisible();
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("dark mode and the toggle stay on every page", async ({ page }) => {
  await page.goto("/");
  await goDark(page);

  for (const section of ["Orgs", "Contacts", "Deals", "Pipeline"]) {
    await page.getByRole("link", { name: section }).click();
    await expect(toLight(page), section).toBeVisible();
    expect(await pageBackground(page), section).toBe(DARK_PAGE);
  }

  await page.getByRole("link", { name: "Orgs" }).click();
  await page.getByRole("row").nth(1).click();
  await expect(page).toHaveURL(/\/organizations\/\d+/);
  await expect(toLight(page)).toBeVisible();
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});

test("dialogs and messages follow the mode", async ({ page }) => {
  await page.goto("/deals");
  await goDark(page);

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
  await goDark(page);

  await openRowMenu(page, "Ironbridge Manufacturing", "Delete");
  const dialog = page.getByRole("dialog", { name: /^Delete / });
  await expect(dialog).toBeVisible();
  expect(brightness(await backgroundOf(dialog))).toBeLessThan(0.4);
});

test("the reopen dialog follows the mode", async ({ page, api }) => {
  const won = must((await get(api, "/pipeline")).columns.find((c) => c.stage === "won")).cards[0];
  await page.goto("/pipeline");
  await goDark(page);

  // Not by role: Radix hides the page from the accessibility tree while a dialog is open
  const target = page.locator('section[data-stage="qualified"]').getByTestId("card").first();
  await dragCard(page, page.getByTestId("card").filter({ hasText: won.name }), target, "above");
  const dialog = page.getByRole("dialog", { name: "Reopen deal" });
  await expect(dialog).toBeVisible();
  expect(brightness(await backgroundOf(dialog))).toBeLessThan(0.4);
});

test("the saved mode is on the page before the app has rendered", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  // With the app's script replaced by an empty one, only the script in index.html can have set the mode
  await page.route("**/src/app/main.tsx*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#root")).toBeEmpty();
});
