import { expect, test } from "./fixtures";

test("organizations list loads from the API with counts", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/organizations");

  await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();

  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table).toBeVisible();
  await expect(table.locator("tbody tr")).toHaveCount(12);
  await expect(table.getByRole("cell", { name: /Northwind Retail/ }).first()).toBeVisible();

  const northwind = table.locator("tbody tr", { hasText: "Northwind Retail" });
  await expect(northwind.locator("td").nth(2)).toHaveText("3");

  expect(errors).toEqual([]);
});

test("search narrows the list and survives a refresh", async ({ page }) => {
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table.locator("tbody tr")).toHaveCount(12);

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("helix");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table).toContainText("Helix Manufacturing");
  expect(page.url()).toContain("q=helix");

  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toHaveValue(
    "helix",
  );
  await expect(page.getByRole("table", { name: "Organizations" }).locator("tbody tr")).toHaveCount(
    1,
  );
});

test("sorts by name in both directions from the column heading", async ({ page }) => {
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table.locator("tbody tr")).toHaveCount(12);

  const first = table.locator("tbody tr").first();
  const ascendingFirst = await first.locator(".cell-name").innerText();

  await page.getByRole("button", { name: /^Name/ }).click();
  await expect(table.locator("tbody tr").first().locator(".cell-name")).not.toHaveText(
    ascendingFirst,
  );
  await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "descending",
  );

  await page.getByRole("button", { name: /^Name/ }).click();
  await expect(table.locator("tbody tr").first().locator(".cell-name")).toHaveText(ascendingFirst);
  await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
});

test("adds, edits and deletes an organization, and each survives a refresh", async ({ page }) => {
  await page.goto("/organizations");

  // Add.
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByLabel("Name").fill("Lumen Labs");
  await page.getByLabel("Industry").fill("Research");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByText("Organization created")).toBeVisible();

  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("Lumen");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table).toContainText("Lumen Labs");

  await page.reload();
  await expect(page.getByRole("table", { name: "Organizations" })).toContainText("Lumen Labs");

  // Edit.
  await page.getByRole("button", { name: "Edit Lumen Labs" }).click();
  await page.getByLabel("Industry").fill("Life sciences");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("table", { name: "Organizations" })).toContainText("Life sciences");

  // Delete.
  await page.getByRole("button", { name: "Delete Lumen Labs" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete Lumen Labs?");
  await expect(dialog).toContainText("0 contacts");
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await expect(page.getByText("No matches")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("table", { name: "Organizations" })).toHaveCount(0);
});

test("organization detail lists its contacts and deals and links through", async ({ page }) => {
  await page.goto("/organizations/1");
  await expect(page.getByRole("heading", { name: "Northwind Retail", level: 1 })).toBeVisible();

  for (const name of ["Priya Nair", "Noah Patel", "Lucas Meyer"]) {
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
  for (const name of ["CRM rollout", "Website rebuild", "Mobile app phase 2"]) {
    await expect(page.getByRole("link", { name })).toBeVisible();
  }

  await page.getByRole("link", { name: "Priya Nair" }).click();
  await expect(page.getByRole("heading", { name: "Priya Nair", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Northwind Retail" }).first()).toBeVisible();
});

test("deleting an organization leaves its contacts and deals with no organization", async ({
  page,
}) => {
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete Northwind Retail?");
  await expect(dialog).toContainText("keeps 3 contacts and 3 deals");
  await dialog.getByRole("button", { name: "Delete organization" }).click();

  await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
  await expect(page.getByRole("table", { name: "Organizations" })).not.toContainText(
    "Northwind Retail",
  );

  await page.goto("/contacts/1");
  await expect(page.getByText("No organization").first()).toBeVisible();

  await page.goto("/deals/1");
  await expect(page.getByText("No organization").first()).toBeVisible();
});

test("the drawer traps focus and closes on Escape", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();

  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();

  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press("Tab");
    await expect(drawer.locator(":focus")).toHaveCount(1);
  }

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New organization" })).toBeVisible();
});

test("a failed save keeps the drawer open with the API message", async ({ page }) => {
  await page.route("**/api/organizations", (route) => {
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

  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByLabel("Name").fill("Lost Cause Ltd");
  await page.getByRole("button", { name: "Create organization" }).click();

  await expect(page.getByText("The database is unavailable.")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "New organization" })).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Lost Cause Ltd");
});

test("self-hosted fonts are used with no network font requests", async ({ page }) => {
  const remote = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname !== "localhost" && /font|woff/i.test(request.url())) {
      remote.add(request.url());
    }
  });

  await page.goto("/organizations");
  await page.evaluate(() => document.fonts.ready);

  await expect(page.getByRole("table", { name: "Organizations" })).toBeVisible();
  const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(family).toContain("Instrument Sans");
  expect([...remote]).toEqual([]);
});
