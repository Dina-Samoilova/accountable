import { expect, test } from "./fixtures";
import { fillForm } from "./helpers";
import { JANE, SAM } from "./people";

test("Jane adds a contact, Sam edits it, and both names show", async ({ page, browser }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await fillForm(page.getByRole("dialog"), { Name: "Nora Quinn", Email: "nora@quinn.example" });
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await page.getByRole("searchbox", { name: "Filter contacts" }).fill("Nora Quinn");
  await page.getByRole("row", { name: /Nora Quinn/ }).click();
  await expect(page.getByText("Added by").locator("..")).toContainText(JANE.name);
  await expect(page.getByText("Last changed by").locator("..")).toContainText(JANE.name);

  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByLabel("Description").fill("Met at the fair");
  await form.getByRole("button", { name: "Log activity" }).click();
  const entry = page.getByRole("listitem").filter({ hasText: "Met at the fair" });
  await expect(entry).toContainText(JANE.name);

  const context = await browser.newContext({ storageState: SAM.savedSession });
  const sams = await context.newPage();
  await sams.goto(page.url());
  await sams.getByRole("button", { name: "Edit", exact: true }).click();
  await fillForm(sams.getByRole("dialog"), { Name: "Nora Quinn-Hale" });
  await sams.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(sams.getByText("Last changed by").locator("..")).toContainText(SAM.name);

  await sams.getByRole("button", { name: /^Actions for/ }).click();
  await sams.getByRole("menuitem", { name: "Edit" }).click();
  await fillForm(sams.getByRole("dialog"), { Description: "Met at the spring fair" });
  await sams.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await context.close();

  await page.reload();
  await expect(page.getByText("Added by").locator("..")).toContainText(JANE.name);
  await expect(page.getByText("Last changed by").locator("..")).toContainText(SAM.name);
  const edited = page.getByRole("listitem").filter({ hasText: "Met at the spring fair" });
  await expect(edited).toContainText(JANE.name);
  await expect(edited).toContainText(`changed by ${SAM.name}`);
});
