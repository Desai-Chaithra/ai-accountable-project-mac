import { expect, test, type Locator, type Page } from "./fixtures";

async function boxes(page: Page, name: string) {
  const column = page.getByRole("region", { name });
  await expect(column).toBeVisible();
  return column.boundingBox();
}

async function card(page: Page, name: string): Promise<Locator> {
  return page.getByRole("button", { name: `Deal ${name}` });
}

async function dragTo(page: Page, source: Locator, x: number, y: number) {
  await source.scrollIntoViewIfNeeded();
  const box = (await source.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 12, box.y + 14, { steps: 5 });
  await page.mouse.move(x, y, { steps: 20 });
  await page.mouse.up();
}

async function pipeline(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch("/api/pipeline");
    return response.json();
  });
}

test("dragging a card across columns changes stage and probability, and survives a refresh", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const proposal = await boxes(page, "Proposal column");

  const source = await card(page, "CRM extension");
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" && response.url().includes("/move"),
  );
  await dragTo(page, source, proposal!.x + proposal!.width / 2, proposal!.y + proposal!.height - 30);
  await saved;

  const movedCard = page.getByRole("region", { name: "Proposal column" }).getByRole("button", {
    name: "Deal CRM extension",
  });
  await expect(movedCard).toBeVisible();
  await expect(movedCard.locator(".prob")).toHaveText("50%");

  await page.reload();
  await expect(
    page.getByRole("region", { name: "Proposal column" }).getByRole("button", {
      name: "Deal CRM extension",
    }),
  ).toBeVisible();

  const board = await pipeline(page);
  const moved = board.columns
    .flatMap((column: { cards: { id: number; name: string; stage: string; probability: number }[] }) =>
      column.cards,
    )
    .find((item: { name: string }) => item.name === "CRM extension");
  expect(moved.stage).toBe("proposal");
  expect(moved.probability).toBe(50);
});

test("dragging within a column reorders it and the order survives a refresh", async ({ page }) => {
  await page.goto("/pipeline");
  const qualified = await boxes(page, "Qualified column");
  const first = page
    .getByRole("region", { name: "Qualified column" })
    .getByRole("button", { name: /^Deal / })
    .first();
  const firstName = (await first.getAttribute("aria-label"))!.replace("Deal ", "");

  const last = page
    .getByRole("region", { name: "Qualified column" })
    .getByRole("button", { name: /^Deal / })
    .last();

  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" && response.url().includes("/move"),
  );
  await dragTo(
    page,
    first,
    qualified!.x + qualified!.width / 2,
    qualified!.y + qualified!.height - 20,
  );
  await saved;

  await page.reload();
  const after = page
    .getByRole("region", { name: "Qualified column" })
    .getByRole("button", { name: /^Deal / });
  await expect(after.last()).toHaveAttribute("aria-label", `Deal ${firstName}`);
  expect(await last.getAttribute("aria-label")).toBeTruthy();
});

test("keyboard drag moves a card and Escape cancels", async ({ page }) => {
  await page.goto("/pipeline");
  const column = page.getByRole("region", { name: "Qualified column" });
  const first = column.getByRole("button", { name: /^Deal / }).first();
  const firstName = (await first.getAttribute("aria-label"))!.replace("Deal ", "");

  await first.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(column.getByRole("button", { name: /^Deal / }).first()).toHaveAttribute(
    "aria-label",
    `Deal ${firstName}`,
  );

  await column.getByRole("button", { name: /^Deal / }).first().focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(200);
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" && response.url().includes("/move"),
  );
  await page.keyboard.press("Space");
  await saved;
  await page.reload();
  await expect(column.getByRole("button", { name: /^Deal / }).nth(1)).toHaveAttribute(
    "aria-label",
    `Deal ${firstName}`,
  );
});

test("a failed save rolls the card back, shows a toast and leaves totals alone", async ({ page }) => {
  await page.goto("/pipeline");
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "server_error", message: "Nope", fields: {}, details: null },
      }),
    }),
  );

  const proposal = await boxes(page, "Proposal column");
  const totalsBefore = await page.getByLabel("Open pipeline totals").locator("b").allInnerTexts();

  await dragTo(
    page,
    await card(page, "CRM extension"),
    proposal!.x + proposal!.width / 2,
    proposal!.y + proposal!.height - 30,
  );

  await expect(page.getByText(/Move was not saved/)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Qualified column" }).getByRole("button", {
      name: "Deal CRM extension",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Open pipeline totals").locator("b")).toHaveText(totalsBefore);
});

test("dropping a card back where it started sends no request and no toast", async ({ page }) => {
  const moves: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PATCH" && request.url().includes("/move")) moves.push(request.url());
  });

  await page.goto("/pipeline");
  const column = page.getByRole("region", { name: "Qualified column" });
  const first = column.getByRole("button", { name: /^Deal / }).first();
  const firstName = await first.getAttribute("aria-label");

  await first.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await page.waitForTimeout(600);

  expect(moves).toEqual([]);
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(column.getByRole("button", { name: /^Deal / }).first()).toHaveAttribute(
    "aria-label",
    firstName!,
  );
});

test("adds a deal at the top of a column with the stage pre-filled", async ({ page }) => {
  await page.goto("/pipeline");
  const column = page.getByRole("region", { name: "Negotiation column" });
  await column.getByRole("button", { name: "+ Add deal" }).click();

  await expect(page.getByLabel("Stage")).toHaveValue("negotiation");
  await page.getByLabel("Name").fill("Board deal");
  await page.getByLabel("Main contact").selectOption({ label: "Priya Nair — Northwind Retail" });
  await page.getByLabel("Value").fill("15000");
  await page.getByRole("button", { name: "Create deal" }).click();
  await expect(page.getByText("Deal created")).toBeVisible();

  const cards = page.getByRole("region", { name: "Negotiation column" }).getByRole("button", {
    name: /^Deal /,
  });
  await expect(cards.first()).toHaveAttribute("aria-label", "Deal Board deal");
});
