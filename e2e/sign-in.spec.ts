import { allowConsoleError, expect, test } from "./fixtures";
import { signIn } from "./helpers";
import { JANE } from "./people";

test.use({ storageState: { cookies: [], origins: [] } }); // signed out

const PAGES = ["/", "/organizations", "/organizations/1", "/contacts/1", "/deals", "/pipeline"];

test("signed out, every page shows the sign-in screen and no records", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) asked.push(pathname);
  });
  for (const address of PAGES) {
    await page.goto(address);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
  }
  expect(new Set(asked)).toEqual(new Set(["/api/config"]));
});

test("a wrong password is refused", async ({ page }) => {
  allowConsoleError(/status of 400/);
  await page.goto("/");
  await signIn(page, JANE.email, "wrong");
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("signing in opens the page that was asked for, and a reload keeps the session", async ({
  page,
}) => {
  await page.goto("/deals");
  await signIn(page, JANE.email);
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/deals$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
});

test("a token the API refuses ends the session and says so", async ({ page }) => {
  allowConsoleError(/status of 401/);
  await page.goto("/deals");
  await signIn(page, JANE.email);
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await page.route("**/api/contacts", (route) => route.fulfill({ status: 401, json: {} }));
  await page.getByRole("navigation").getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("Your session has ended. Sign in again.")).toBeVisible();
});

test("signing out goes back to the sign-in screen, and stays there", async ({ page }) => {
  await page.goto("/deals");
  await signIn(page, JANE.email);
  await page.getByRole("button", { name: `Account menu for ${JANE.name}` }).click();
  await expect(page.getByRole("menu")).toContainText(JANE.email);
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText(/session has ended/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});
