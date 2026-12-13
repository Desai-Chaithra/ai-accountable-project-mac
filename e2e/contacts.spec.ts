import { expect, test } from "./fixtures";

test("status filter combines with search and survives a refresh", async ({ page }) => {
  await page.goto("/contacts");
  const table = page.getByRole("table", { name: "Contacts" });
  await expect(table.locator("tbody tr").first()).toBeVisible();

  await page.getByRole("button", { name: "Customer" }).click();
  const statuses = table.locator("tbody tr td:nth-child(3)");
  await expect(statuses.first()).toBeVisible();
  const count = await statuses.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    await expect(statuses.nth(index)).toHaveText("Customer");
  }

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("northwind");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table).toContainText("Priya Nair");

  await page.reload();
  await expect(page.getByRole("button", { name: "Customer" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("table", { name: "Contacts" })).toContainText("Priya Nair");
});

test("a main contact cannot be deleted, and the dialog lists the deals", async ({ page }) => {
  await page.goto("/contacts/1");
  await expect(page.getByRole("heading", { name: "Priya Nair", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete Priya Nair?");
  await dialog.getByRole("button", { name: "Delete contact" }).click();
  await expect(dialog).toContainText("This contact is the main contact on 2 deals");
  await expect(dialog.getByRole("link", { name: "CRM rollout" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Mobile app phase 2" })).toBeVisible();

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a contact without deals can be created and deleted", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();

  await page.getByLabel("Name").fill("Nadia Rivera");
  await page.getByLabel("Email").fill("nadia@northwind.example");
  await page.getByLabel("Organization").selectOption({ label: "Northwind Retail" });
  await page.getByRole("button", { name: "Create contact" }).click();
  await expect(page.getByText("Contact created")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Nadia");
  const table = page.getByRole("table", { name: "Contacts" });
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table).toContainText("Nadia Rivera");
  await expect(table).toContainText("Northwind Retail");

  await page.getByRole("button", { name: "Delete Nadia Rivera" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await expect(page.getByText("No matches")).toBeVisible();
});

test("contact detail shows the organization and a newest-first timeline", async ({ page }) => {
  await page.goto("/contacts/1");

  await expect(page.getByRole("link", { name: "Northwind Retail" }).first()).toBeVisible();

  const items = page.locator(".timeline-item");
  await expect(items.first()).toBeVisible();
  const count = await items.count();
  expect(count).toBeGreaterThan(3);

  const dates = await items.locator(".when").allInnerTexts();
  const ordered = dates.map((text) => {
    const [day, month] = text.split(" ");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return Number(month === undefined ? 0 : months.indexOf(month) * 31 + Number(day));
  });
  expect(ordered).toEqual([...ordered].sort((a, b) => b - a));

  // A stage change on one of Priya's deals is read-only: no action menu.
  const stageRow = page.locator('.timeline-item[data-kind="stage"]').first();
  await expect(stageRow).toBeVisible();
  await expect(stageRow.getByRole("button", { name: /Actions for/ })).toHaveCount(0);
});
