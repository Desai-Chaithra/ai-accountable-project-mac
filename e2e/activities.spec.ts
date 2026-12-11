import { expect, test, type Page } from "./fixtures";

async function logActivity(
  page: Page,
  options: { type?: string; text: string; followUpOn?: string },
) {
  await page.getByRole("button", { name: "+ Log activity" }).click();
  const drawer = page.getByRole("dialog", { name: "Log activity" });
  await expect(drawer).toBeVisible();
  if (options.type) await drawer.getByLabel("Type").selectOption(options.type);
  await drawer.getByLabel("What happened").fill(options.text);
  if (options.followUpOn) await drawer.getByLabel("Follow up on").fill(options.followUpOn);
  await drawer.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

test("an activity lands on its owner's timeline only", async ({ page }) => {
  await page.goto("/contacts/1");
  await logActivity(page, { type: "note", text: "Contact-only note" });
  await expect(page.locator(".timeline-item", { hasText: "Contact-only note" })).toBeVisible();

  await page.goto("/deals/15");
  await logActivity(page, { type: "call", text: "Deal-only call" });
  await expect(page.locator(".timeline-item", { hasText: "Deal-only call" })).toBeVisible();
  await expect(page.locator(".timeline-item", { hasText: "Contact-only note" })).toHaveCount(0);

  await page.goto("/contacts/1");
  await expect(page.locator(".timeline-item", { hasText: "Contact-only note" })).toBeVisible();
  await expect(page.locator(".timeline-item", { hasText: "Deal-only call" })).toHaveCount(0);
});

test("an activity can be edited and deleted with confirmation", async ({ page }) => {
  await page.goto("/contacts/1");
  await logActivity(page, { text: "First draft" });

  const item = page.locator(".timeline-item", { hasText: "First draft" });
  await item.getByRole("button", { name: "Actions for First draft" }).click();
  await item.getByRole("button", { name: "Edit" }).click();

  const drawer = page.getByRole("dialog", { name: "Edit activity" });
  await drawer.getByLabel("What happened").fill("Second draft");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Activity saved")).toBeVisible();
  await expect(page.locator(".timeline-item", { hasText: "Second draft" })).toBeVisible();

  const edited = page.locator(".timeline-item", { hasText: "Second draft" });
  await edited.getByRole("button", { name: "Actions for Second draft" }).click();
  await edited.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Activity deleted")).toBeVisible();
  await expect(page.locator(".timeline-item", { hasText: "Second draft" })).toHaveCount(0);
});

test("a follow-up can be marked done from the timeline, and clearing the date clears done", async ({
  page,
}) => {
  const today = todayIso();
  await page.goto("/contacts/1");
  await logActivity(page, { text: "Send the proposal", followUpOn: today });

  const item = page.locator(".timeline-item", { hasText: "Send the proposal" });
  const done = item.getByRole("checkbox");
  await expect(done).not.toBeChecked();
  await done.click();
  await expect(item).toContainText("(done)");

  await page.reload();
  const afterReload = page.locator(".timeline-item", { hasText: "Send the proposal" });
  await expect(afterReload.getByRole("checkbox")).toBeChecked();

  // Clearing the date clears done as well.
  await afterReload.getByRole("button", { name: "Actions for Send the proposal" }).click();
  await afterReload.getByRole("button", { name: "Edit" }).click();
  const drawer = page.getByRole("dialog", { name: "Edit activity" });
  await drawer.getByLabel("Follow up on").fill("");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Activity saved")).toBeVisible();

  const cleared = page.locator(".timeline-item", { hasText: "Send the proposal" });
  await expect(cleared.getByRole("checkbox")).toHaveCount(0);
  await expect(cleared).not.toContainText("(done)");
});
