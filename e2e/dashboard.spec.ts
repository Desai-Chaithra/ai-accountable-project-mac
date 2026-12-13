import { expect, test, type Page } from "./fixtures";

type Api = {
  revenue_won_cents: number;
  deals_won: number;
  open_pipeline_cents: number;
  open_expected_cents: number;
  open_count: number;
  months: { label: string; revenue_cents: number; deals_won: number }[];
  funnel: { stage: string; count: number; value_cents: number; expected_cents: number }[];
  recent: { kind: string; text: string }[];
  follow_ups: { overdue: { id: number; description: string }[]; upcoming: { id: number }[] };
};

async function dashboard(page: Page): Promise<Api> {
  return page.evaluate(async () => {
    const response = await fetch("/api/dashboard");
    return response.json();
  });
}

function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

test("the four tiles match the API figures", async ({ page }) => {
  await page.goto("/");
  const data = await dashboard(page);

  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  const tiles = page.locator(".kpi");
  await expect(tiles).toHaveCount(4);
  await expect(tiles.nth(0).locator(".value")).toHaveText(money(data.revenue_won_cents));
  await expect(tiles.nth(1).locator(".value")).toHaveText(String(data.deals_won));
  await expect(tiles.nth(2).locator(".value")).toHaveText(money(data.open_pipeline_cents));
  await expect(tiles.nth(3).locator(".value")).toHaveText(money(data.open_expected_cents));
});

test("line and bar charts label all 12 months", async ({ page }) => {
  await page.goto("/");
  const revenue = page.getByRole("group", { name: /^Revenue won per month/ });
  const won = page.getByRole("group", { name: /^Deals won per month/ });

  await expect(revenue.locator(".recharts-xAxis .recharts-cartesian-axis-tick-value")).toHaveCount(12);
  await expect(won.locator(".recharts-xAxis .recharts-cartesian-axis-tick-value")).toHaveCount(12);
  for (const month of ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]) {
    await expect(revenue).toContainText(month);
  }
});

test("the funnel shows each stage value and count, Won and Lost included", async ({ page }) => {
  await page.goto("/");
  const data = await dashboard(page);

  const rows = page.locator(".funnel-row");
  await expect(rows).toHaveCount(6);
  for (const [index, stage] of data.funnel.entries()) {
    const row = rows.nth(index);
    await expect(row.locator(".value")).toHaveText(money(stage.value_cents));
    await expect(row).toContainText(`${stage.count} deal`);
    await expect(row.locator(".funnel-expected")).toHaveText(
      stage.stage === "won" || stage.stage === "lost" ? "—" : money(stage.expected_cents),
    );
  }
});

test("recent activity lists the 10 newest entries across records", async ({ page }) => {
  await page.goto("/");
  const data = await dashboard(page);
  const items = page.locator(".activity");
  await expect(items).toHaveCount(10);
  await expect(items.first()).toContainText(data.recent[0].text);
});

test("open totals leave Won and Lost out", async ({ page }) => {
  await page.goto("/");
  const data = await dashboard(page);
  const open = data.funnel
    .filter((row) => row.stage !== "won" && row.stage !== "lost")
    .reduce((sum, row) => sum + row.value_cents, 0);
  expect(open).toBe(data.open_pipeline_cents);

  await expect(page.locator(".kpi").nth(2).locator(".value")).toHaveText(money(open));
});

test("marking a follow-up done removes it without a reload", async ({ page }) => {
  await page.goto("/");
  const data = await dashboard(page);
  test.skip(data.follow_ups.overdue.length === 0, "seed has no overdue follow-ups");

  const first = data.follow_ups.overdue[0];
  const box = page.getByLabel(`Mark ${first.description} done`);
  await expect(box).toBeVisible();

  await box.click();
  await expect(page.getByLabel(`Mark ${first.description} done`)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Overdue follow-ups" })).toBeVisible();
});
