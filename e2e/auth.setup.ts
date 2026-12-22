import { expect, test as setup } from "@playwright/test";
import { signIn } from "./helpers";
import { JANE, SAM } from "./people";

for (const person of [JANE, SAM]) {
  setup(`sign in as ${person.name}`, async ({ page }) => {
    await page.goto("/");
    await signIn(page, person.email);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await page.context().storageState({ path: person.savedSession });
  });
}
