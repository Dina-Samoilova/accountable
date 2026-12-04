import type { APIRequestContext } from "@playwright/test";
import { addDaysIso, expect, get, post, test, todayUtc, type Page } from "./fixtures";
import { expectToast, openRowMenu } from "./helpers";

const entries = (page: Page) => page.getByRole("list", { name: "Timeline entries" });

async function setup(api: APIRequestContext) {
  const org = (await get(api, "/organizations"))[0];
  const contact = await post(api, "/contacts", {
    name: "Log Tester",
    email: "log@tester.example",
    status: "lead",
    organization_id: org.id,
  });
  const deal = await post(api, "/deals", {
    name: "Log test deal",
    organization_id: org.id,
    contact_id: contact.id,
    stage: "new",
    value: 1000,
    close_date: addDaysIso(todayUtc(), 30),
  });
  return { org, contact, deal };
}

test("log a call with a follow-up on a deal: it shows on the deal, on its main contact, and on the dashboard", async ({
  page,
  api,
}) => {
  const { contact, deal } = await setup(api);
  await page.goto(`/deals/${deal.id}`);
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("radio", { name: "Call" }).click();
  await form.getByLabel("Description").fill("Pricing call with the team");
  await form.getByLabel("Follow-up date (optional)").fill(addDaysIso(todayUtc(), 3));
  await form.getByRole("button", { name: "Log activity" }).click();
  await expectToast(page, "Activity logged");

  const top = entries(page).getByRole("listitem").first();
  await expect(top).toContainText("Pricing call with the team");
  await expect(top).toContainText("Call");
  await expect(top).toContainText("Follow-up");
  await expect(form.getByLabel("Description")).toHaveValue("");

  await page.goto(`/contacts/${contact.id}`);
  const onContact = entries(page)
    .getByRole("listitem")
    .filter({ hasText: "Pricing call with the team" });
  await expect(onContact.getByRole("link", { name: "Log test deal" })).toBeVisible();

  await page.goto("/");
  await expect(
    page.getByTestId("follow-up").filter({ hasText: "Pricing call with the team" }),
  ).toBeVisible();
});

test("log a note on a contact: the date starts at today and the note is at the top", async ({
  page,
  api,
}) => {
  const { contact } = await setup(api);
  await page.goto(`/contacts/${contact.id}`);
  const form = page.getByRole("form", { name: "Log activity" });
  await expect(form.getByLabel("Date", { exact: true })).toHaveValue(todayUtc());
  await expect(form.getByRole("radio", { name: "Note" })).toBeChecked();
  await form.getByLabel("Description").fill("Prefers email in the mornings");
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(entries(page).getByRole("listitem").first()).toContainText(
    "Prefers email in the mornings",
  );
  await page.reload();
  await expect(entries(page).getByRole("listitem").first()).toContainText(
    "Prefers email in the mornings",
  );
});

test("logging needs a description", async ({ page, api }) => {
  const { contact } = await setup(api);
  await page.goto(`/contacts/${contact.id}`);
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form.getByText("Add a description")).toBeVisible();
});

test("tick a follow-up's Done checkbox: it stays ticked after a reload and leaves the dashboard", async ({
  page,
  api,
}) => {
  const { contact } = await setup(api);
  await post(api, "/activities", {
    kind: "email",
    description: "Send the quote",
    date: todayUtc(),
    contact_id: contact.id,
    follow_up_date: addDaysIso(todayUtc(), 2),
  });
  await page.goto("/");
  await expect(page.getByTestId("follow-up").filter({ hasText: "Send the quote" })).toBeVisible();

  await page.goto(`/contacts/${contact.id}`);
  const entry = entries(page).getByRole("listitem").filter({ hasText: "Send the quote" });
  const done = entry.getByRole("checkbox", { name: "Done" });
  await expect(done).not.toBeChecked();
  await done.click();
  await expect(done).toBeChecked();
  await page.reload();
  await expect(
    entries(page)
      .getByRole("listitem")
      .filter({ hasText: "Send the quote" })
      .getByRole("checkbox", { name: "Done" }),
  ).toBeChecked();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Send the quote" })).toHaveCount(0);
});

test("an overdue follow-up shows an Overdue chip on the timeline", async ({ page, api }) => {
  const { contact } = await setup(api);
  await post(api, "/activities", {
    kind: "call",
    description: "Chase the answer",
    date: addDaysIso(todayUtc(), -6),
    contact_id: contact.id,
    follow_up_date: addDaysIso(todayUtc(), -3),
  });
  await page.goto(`/contacts/${contact.id}`);
  await expect(
    entries(page).getByRole("listitem").filter({ hasText: "Chase the answer" }),
  ).toContainText("Overdue by 3 days");
});

test("edit and delete a logged entry", async ({ page, api }) => {
  const { deal } = await setup(api);
  await post(api, "/activities", {
    kind: "note",
    description: "First draft",
    date: todayUtc(),
    deal_id: deal.id,
  });
  await page.goto(`/deals/${deal.id}`);
  const entry = entries(page).getByRole("listitem").filter({ hasText: "First draft" });
  await entry.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await expect(dialog.getByLabel("Description")).toHaveValue("First draft");
  await dialog.getByRole("radio", { name: "Email" }).click();
  await dialog.getByLabel("Description").fill("Second draft");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  const edited = entries(page).getByRole("listitem").filter({ hasText: "Second draft" });
  await expect(edited).toContainText("Email");
  await expect(entries(page).getByRole("listitem").filter({ hasText: "First draft" })).toHaveCount(
    0,
  );

  await edited.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this activity?" });
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Activity deleted");
  await expect(entries(page).getByRole("listitem").filter({ hasText: "Second draft" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
  void openRowMenu;
});

test("automatic entries have no menu and no checkbox", async ({ page, api }) => {
  const { deal } = await setup(api);
  await post(api, `/deals/${deal.id}/move`, { stage: "qualified" });
  await page.goto(`/deals/${deal.id}`);
  const auto = entries(page).getByRole("listitem").first();
  await expect(auto).toContainText("Moved from New to Qualified");
  await expect(auto.getByRole("button")).toHaveCount(0);
  await expect(auto.getByRole("checkbox")).toHaveCount(0);
});

test("with more than 50 entries, Load more shows the rest and none repeat", async ({
  page,
  api,
}) => {
  const { deal } = await setup(api);
  for (let i = 0; i < 60; i++) {
    await post(api, "/activities", {
      kind: "note",
      description: `Entry number ${String(i).padStart(2, "0")}`,
      date: addDaysIso("2026-01-01", i),
      deal_id: deal.id,
    });
  }
  await page.goto(`/deals/${deal.id}`);
  const items = entries(page).getByRole("listitem");
  await expect(items).toHaveCount(50);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(items).toHaveCount(60);
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0);
  const texts = await items.allTextContents();
  const numbers = texts.map((t: string) => /Entry number (\d\d)/.exec(t)?.[1]);
  expect(new Set(numbers).size).toBe(60);
  expect(numbers[0]).toBe("59"); // newest first
});
