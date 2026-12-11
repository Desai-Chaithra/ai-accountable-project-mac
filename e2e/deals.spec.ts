import type { Locator } from "@playwright/test";

import { expect, test } from "./fixtures";

test("a late deal shows the badge and won deals do not", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });
  await expect(table.locator("tbody tr").first()).toBeVisible();

  const late = table.locator("tbody tr", { hasText: "Marketing automation" });
  await expect(late.getByText("LATE")).toBeVisible();

  const won = table.locator("tbody tr", { hasText: "CRM rollout" });
  await expect(won).toContainText("Won");
  await expect(won.getByText("LATE")).toHaveCount(0);
});

test("picking a contact fills the organization, follows contact changes and can be cleared", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();

  await page.getByLabel("Name").fill("Renewal plan");
  await page.getByLabel("Value").fill("12000");

  const contact = page.getByLabel("Main contact");
  const organization = page.getByLabel("Organization");

  await contact.selectOption({ label: "Tom Becker — Helix Manufacturing" });
  await expect(organization).toHaveValue(await optionValue(organization, "Helix Manufacturing"));

  await contact.selectOption({ label: "Grace Kim — Solstice Technology" });
  await expect(organization).toHaveValue(await optionValue(organization, "Solstice Technology"));

  await organization.selectOption({ label: "No organization" });
  await expect(organization).toHaveValue("");

  await page.getByRole("button", { name: "Create deal" }).click();
  await expect(page.getByText("Deal created")).toBeVisible();
  await expect(page.getByRole("table", { name: "Deals" })).toContainText("Renewal plan");
});

test("a stage change from the deal page applies the probability and one timeline entry", async ({
  page,
}) => {
  await page.goto("/deals/15");
  await expect(page.getByRole("heading", { name: "Mobile app phase 2", level: 1 })).toBeVisible();

  const probability = page.locator(".tile", { hasText: "Probability" }).locator(".value");
  await expect(probability).toHaveText("50%");

  await page.getByRole("button", { name: "Negotiation" }).click();
  await expect(page.getByText("Moved to Negotiation")).toBeVisible();
  await expect(probability).toHaveText("75%");
  await expect(page.getByRole("button", { name: "Negotiation" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await expect(page.getByText("Moved from Proposal to Negotiation")).toHaveCount(1);

  await page.reload();
  await expect(page.locator(".tile", { hasText: "Probability" }).locator(".value")).toHaveText(
    "75%",
  );
});

test("moving to Won sets the close date to today", async ({ page }) => {
  await page.goto("/deals/13");
  const close = page.locator(".tile", { hasText: "Close date" }).locator(".value");
  const before = await close.innerText();

  await page.getByRole("button", { name: "Won" }).click();
  await expect(page.getByText("Moved to Won")).toBeVisible();

  const today = await page.evaluate(() => {
    const now = new Date();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  });
  await expect(close).toHaveText(today);
  await expect(close).not.toHaveText(before);
});

test("deleting a deal removes it and its timeline", async ({ page }) => {
  await page.goto("/deals/21");
  await expect(page.getByRole("heading", { name: "Store website rebuild", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await expect(page.getByRole("table", { name: "Deals" })).not.toContainText(
    "Store website rebuild",
  );
});

test("a failed deal save keeps the drawer open with the API message", async ({ page }) => {
  await page.route("**/api/deals", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    return route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "server_error",
          message: "The database is unavailable.",
          fields: {},
          details: null,
        },
      }),
    });
  });

  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await page.getByLabel("Name").fill("Lost deal");
  await page.getByLabel("Value").fill("5000");
  await page.getByLabel("Main contact").selectOption({ label: "Priya Nair — Northwind Retail" });
  await page.getByRole("button", { name: "Create deal" }).click();

  await expect(page.getByText("The database is unavailable.")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "New deal" })).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Lost deal");
});

/** The value attribute of the option with this label. */
async function optionValue(select: Locator, label: string): Promise<string> {
  return (await select.locator("option", { hasText: label }).first().getAttribute("value")) ?? "";
}
