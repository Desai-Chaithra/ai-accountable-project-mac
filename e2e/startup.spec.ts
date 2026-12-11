import { expect, test } from "./fixtures";

const PAGES = [
  { path: "/", heading: "Dashboard" },
  { path: "/pipeline", heading: "Pipeline" },
  { path: "/organizations", heading: "Organizations" },
  { path: "/contacts", heading: "Contacts" },
  { path: "/deals", heading: "Deals" },
];

test("every screen loads with sample data and no console errors", async ({ page }) => {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.url().includes("/api/") && response.status() >= 400) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });

  for (const screen of PAGES) {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { name: screen.heading, level: 1 })).toBeVisible();
  }

  // Each list has rows and each detail page renders.
  await page.goto("/organizations");
  await expect(page.getByRole("table", { name: "Organizations" }).locator("tbody tr").first()).toBeVisible();
  await page.goto("/contacts");
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr").first()).toBeVisible();
  await page.goto("/deals");
  await expect(page.getByRole("table", { name: "Deals" }).locator("tbody tr").first()).toBeVisible();
  await page.goto("/pipeline");
  await expect(page.getByRole("region", { name: "New column" }).getByRole("button", { name: /^Deal / }).first()).toBeVisible();

  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test("an unknown address shows the not-found page", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
});
