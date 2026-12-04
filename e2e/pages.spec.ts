import { allowConsoleError, expect, get, test } from "./fixtures";

const SECTIONS = [
  { path: "/", heading: "Dashboard", rail: "Dashboard" },
  { path: "/organizations", heading: "Organizations", rail: "Orgs" },
  { path: "/contacts", heading: "Contacts", rail: "Contacts" },
  { path: "/deals", heading: "Deals", rail: "Deals" },
  { path: "/pipeline", heading: "Pipeline", rail: "Pipeline" },
];

test.describe("every page", () => {
  for (const s of SECTIONS) {
    test(`${s.heading} loads and the rail marks it`, async ({ page }) => {
      await page.goto(s.path);
      await expect(page.getByRole("heading", { level: 1, name: s.heading })).toBeVisible();
      const rail = page.getByRole("navigation", { name: "Main" });
      await expect(rail.getByRole("link", { name: s.rail })).toHaveAttribute(
        "aria-current",
        "page",
      );
      for (const other of SECTIONS.filter((o) => o.rail !== s.rail)) {
        await expect(rail.getByRole("link", { name: other.rail })).not.toHaveAttribute(
          "aria-current",
          "page",
        );
      }
    });
  }

  test("the rail links to every section", async ({ page }) => {
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Main" });
    for (const s of SECTIONS) {
      await rail.getByRole("link", { name: s.rail }).click();
      await expect(page).toHaveURL(s.path === "/" ? /\/$/ : new RegExp(`${s.path}$`));
      await expect(page.getByRole("heading", { level: 1, name: s.heading })).toBeVisible();
    }
  });

  test("a record page of each kind loads", async ({ page, api }) => {
    const orgs = await get(api, "/organizations");
    const contacts = await get(api, "/contacts");
    const deals = await get(api, "/deals");
    for (const [path, name] of [
      [`/organizations/${orgs[0].id}`, orgs[0].name],
      [`/contacts/${contacts[0].id}`, contacts[0].name],
      [`/deals/${deals[0].id}`, deals[0].name],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
    }
  });

  test("an unknown address shows a not-found page, and an unknown record says so", async ({
    page,
  }) => {
    await page.goto("/nothing-here");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    allowConsoleError(/status of 404/);
    await page.goto("/deals/99999");
    await expect(page.getByText("That deal was not found.")).toBeVisible();
  });

  test("the app makes no requests outside localhost and uses packaged fonts", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("headline-expected")).toBeVisible(); // money is set in JetBrains Mono
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((f) => f.status === "loaded")
        .map((f) => f.family.replace(/"/g, ""));
    });
    expect(fonts).toEqual(expect.arrayContaining(["Instrument Sans", "JetBrains Mono"]));
  });
});
