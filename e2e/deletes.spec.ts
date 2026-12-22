import { expect, get, post, test } from "./fixtures";
import { expectToast, fillForm, openRowMenu, pick } from "./helpers";

test("deleting an organization shows the counts, keeps its deals with 'No organization', and asks for one on edit", async ({
  page,
  api,
}) => {
  const org = await post(api, "/organizations", { name: "Doomed Org" });
  const c1 = await post(api, "/contacts", {
    name: "Doomed One",
    email: "one@doomed.example",
    status: "lead",
    organization_id: org.id,
  });
  await post(api, "/contacts", {
    name: "Doomed Two",
    email: "two@doomed.example",
    status: "lead",
    organization_id: org.id,
  });
  const deal = await post(api, "/deals", {
    name: "Doomed deal",
    organization_id: org.id,
    contact_id: c1.id,
    stage: "new",
    value: 500,
    close_date: "2027-02-01",
  });
  await post(api, "/deals", {
    name: "Doomed deal two",
    organization_id: org.id,
    stage: "new",
    value: 500,
    close_date: "2027-02-01",
  });

  await page.goto("/organizations");
  await openRowMenu(page, "Doomed Org", "Delete");
  const confirm = page.getByRole("dialog", { name: "Delete Doomed Org?" });
  await expect(confirm).toContainText(
    "Its 2 contacts and 2 deals will be kept with no organization.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Organization deleted");
  await expect(page.getByRole("row").filter({ hasText: "Doomed Org" })).toHaveCount(0);

  await page.goto("/deals");
  await page.getByRole("searchbox", { name: "Filter deals" }).fill("doomed deal");
  await expect(page.getByRole("row").filter({ hasText: "Doomed deal" }).first()).toContainText(
    "No organization",
  );

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("list", { name: "Timeline entries" })).toContainText(
    "Organization Doomed Org (deleted)",
  );
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Pick an organization");
  await pick(page, "Organization", "Brightwave Software");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  expect((await get(api, `/deals/${deal.id}`)).organization_name).toBe("Brightwave Software");
  const contact = await get(api, `/contacts/${c1.id}`);
  expect(contact.organization_id).toBeNull();
});

test("deleting a contact shows the counts, and its deals show the main-contact note", async ({
  page,
  api,
}) => {
  const org = (await get(api, "/organizations"))[0];
  const jane = await post(api, "/contacts", {
    name: "Jane Doomed",
    job_title: "CFO",
    email: "jane@doomed.example",
    status: "lead",
    organization_id: org.id,
  });
  const d1 = await post(api, "/deals", {
    name: "Jane deal one",
    organization_id: org.id,
    contact_id: jane.id,
    stage: "new",
    value: 100,
    close_date: "2027-02-01",
  });
  await post(api, "/deals", {
    name: "Jane deal two",
    organization_id: org.id,
    contact_id: jane.id,
    stage: "new",
    value: 100,
    close_date: "2027-02-01",
  });
  for (let i = 0; i < 3; i++)
    await post(api, "/activities", {
      kind: "note",
      description: `Jane note ${i}`,
      date: "2026-12-01",
      contact_id: jane.id,
    });

  await page.goto("/contacts");
  await openRowMenu(page, "Jane Doomed", "Delete");
  const confirm = page.getByRole("dialog", { name: "Delete Jane Doomed?" });
  await expect(confirm).toContainText(
    "The 2 deals where Jane Doomed is main contact will be kept with no main contact. Jane Doomed's 3 activities will be deleted.",
  );
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Contact deleted");

  await page.goto(`/deals/${d1.id}`);
  await expect(page.getByRole("list", { name: "Timeline entries" })).toContainText(
    "Main contact Jane Doomed, CFO (deleted)",
  );
  expect((await get(api, `/deals/${d1.id}`)).contact_id).toBeNull();
});

test("deleting a deal removes it and its activities", async ({ page, api }) => {
  const org = (await get(api, "/organizations"))[0];
  const deal = await post(api, "/deals", {
    name: "Short lived deal",
    organization_id: org.id,
    stage: "new",
    value: 100,
    close_date: "2027-02-01",
  });
  await post(api, "/activities", {
    kind: "call",
    description: "Gone with the deal",
    date: "2026-12-01",
    deal_id: deal.id,
  });
  await post(api, "/activities", {
    kind: "note",
    description: "Also gone",
    date: "2026-12-01",
    deal_id: deal.id,
  });

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete Short lived deal?" });
  await expect(confirm).toContainText("Its 2 activities will be deleted.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Deal deleted");
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByRole("row").filter({ hasText: "Short lived deal" })).toHaveCount(0);
  expect((await api.get(`deals/${deal.id}`)).status()).toBe(404);
  const recent = (await get(api, "/dashboard")).recent_activity.map((r) => r.description);
  expect(recent).not.toContain("Gone with the deal");
});

test("cancelling a delete changes nothing", async ({ page, api }) => {
  const org = await post(api, "/organizations", { name: "Keep Me" });
  await page.goto("/organizations");
  await openRowMenu(page, "Keep Me", "Delete");
  await page
    .getByRole("dialog", { name: "Delete Keep Me?" })
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(page.getByRole("row").filter({ hasText: "Keep Me" })).toBeVisible();
  expect((await api.get(`organizations/${org.id}`)).ok()).toBe(true);
  void fillForm;
});
