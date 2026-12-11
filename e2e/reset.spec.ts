import { execSync } from "node:child_process";
import { join } from "node:path";

import { E2E_DB, expect, test } from "./fixtures";

test("npm run seed restores the sample data and drops changes", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByLabel("Name").fill("Temporary Co");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByText("Organization created")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("Temporary");
  await expect(page.getByRole("table", { name: "Organizations" })).toContainText("Temporary Co");

  execSync("uv run python -m app.seed", {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: `sqlite:///${join(E2E_DB).replace(/\\/g, "/")}`,
    },
    stdio: "ignore",
  });

  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table.locator("tbody tr")).toHaveCount(12);
  await expect(table).not.toContainText("Temporary Co");
});
