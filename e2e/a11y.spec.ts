import { expect, test, type Locator } from "./fixtures";

async function assertLabelled(scope: Locator) {
  const controls = scope.locator("input, select, textarea");
  const count = await controls.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const control = controls.nth(index);
    const name = await control.evaluate((element) => {
      const field = element as HTMLInputElement;
      const label = field.labels?.[0]?.textContent?.trim();
      return (
        field.getAttribute("aria-label") ??
        field.getAttribute("aria-labelledby") ??
        label ??
        ""
      );
    });
    expect(name, `control ${index} in ${await scope.getAttribute("class")}`).not.toBe("");
  }
}

test("keyboard tab reaches the navigation with a visible focus ring", async ({ page }) => {
  await page.goto("/organizations");
  await page.locator("body").click({ position: { x: 4, y: 4 } });

  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toBeVisible();
  const outline = await focused.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(outline.style).toBe("solid");
  expect(outline.width).not.toBe("0px");

  const labels: string[] = [];
  for (let index = 0; index < 5; index += 1) {
    const name = await page.locator(":focus").innerText();
    labels.push(name.trim());
    await page.keyboard.press("Tab");
  }
  for (const expected of ["Dashboard", "Pipeline", "Organizations", "Contacts", "Deals"]) {
    expect(labels.some((label) => label.includes(expected))).toBe(true);
  }
});

test("drawers and dialogs trap focus, close on Escape and keep the page inert", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  const drawer = page.getByRole("dialog", { name: "New organization" });
  await expect(drawer).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();

  for (let index = 0; index < 5; index += 1) {
    await page.keyboard.press("Tab");
    await expect(drawer.locator(":focus")).toHaveCount(1);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The confirm dialog behaves the same way and names the consequence.
  await page.getByRole("button", { name: "Delete Northwind Retail" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("keeps 3 contacts and 3 deals");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("every form control has an accessible name", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await assertLabelled(page.getByRole("dialog", { name: "New organization" }));
  await page.keyboard.press("Escape");

  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await assertLabelled(page.getByRole("dialog", { name: "New deal" }));
  await page.keyboard.press("Escape");

  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "+ Log activity" }).click();
  await assertLabelled(page.getByRole("dialog", { name: "Log activity" }));
  await page.keyboard.press("Escape");
});

test("charts carry a text alternative", async ({ page }) => {
  await page.goto("/");
  const revenue = page.getByRole("group", { name: /^Revenue won per month/ });
  const won = page.getByRole("group", { name: /^Deals won per month/ });
  await expect(revenue).toBeVisible();
  await expect(won).toBeVisible();
  await expect(revenue.locator(".visually-hidden")).toContainText("Revenue won per month");
  await expect(won.locator(".visually-hidden")).toContainText("Deals won per month");
});

test("the layout fits at 1024px without page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  for (const path of ["/", "/pipeline", "/organizations", "/contacts", "/deals"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);
  }
});

test("no-match offers a clear search that brings the rows back", async ({ page }) => {
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table.locator("tbody tr")).toHaveCount(12);

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("zzzz");
  await expect(page.getByText("No matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(table.locator("tbody tr")).toHaveCount(12);
});
