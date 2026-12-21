import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { resetToSampleData } from "./helpers";

test.beforeAll(resetToSampleData);

const LIGHT = {
  page: "rgb(240, 244, 245)",
  panel: "rgb(255, 255, 255)",
  ink: "rgb(7, 59, 76)",
};

const DARK = {
  page: "rgb(4, 35, 46)",
  panel: "rgb(0, 0, 0)",
  ink: "rgb(205, 216, 219)",
};

async function colors(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector("header");
    const body = getComputedStyle(document.body);
    return {
      page: body.backgroundColor,
      panel: header ? getComputedStyle(header).backgroundColor : "",
      ink: body.color,
    };
  });
}

function themeSwitch(page: Page) {
  return page.getByRole("switch", { name: "Dark mode" });
}

async function recordPaths(page: Page) {
  const get = async (route: string) => (await (await page.request.get(`/api${route}`)).json())[0].id;
  return [
    `/organizations/${await get("/organizations")}`,
    `/contacts/${await get("/contacts")}`,
    `/deals/${await get("/deals")}`,
  ];
}

test("a fresh browser starts in light mode", async ({ page }) => {
  await page.goto("/");

  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colors(page)).toEqual(LIGHT);
});

test("turning dark mode on applies it everywhere and off restores light", async ({ page }) => {
  await page.goto("/");
  const toggle = themeSwitch(page);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await colors(page)).toEqual(DARK);

  const paths = ["/", "/organizations", "/contacts", "/deals", "/pipeline", ...(await recordPaths(page))];
  for (const path of paths) {
    await page.goto(path);
    await expect(themeSwitch(page), path).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("html"), path).toHaveAttribute("data-theme", "dark");
    expect(await colors(page), path).toEqual(DARK);
  }

  await page.goto("/");
  await themeSwitch(page).click();
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colors(page)).toEqual(LIGHT);
});

test("the choice survives a reload and a new page in the same browser", async ({ page, context }) => {
  await page.goto("/");
  await themeSwitch(page).click();
  await page.reload();

  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await colors(page)).toEqual(DARK);

  const second = await context.newPage();
  await second.goto("/");
  await expect(themeSwitch(second)).toHaveAttribute("aria-checked", "true");
  await expect(second.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await colors(second)).toEqual(DARK);

  await themeSwitch(second).click();
  await second.reload();
  await expect(themeSwitch(second)).toHaveAttribute("aria-checked", "false");
  await expect(second.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colors(second)).toEqual(LIGHT);
  await second.close();
});

test("the device's dark setting is ignored", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colors(page)).toEqual(LIGHT);

  await page.evaluate(() => localStorage.setItem("accountable-theme", "light"));
  await page.reload();

  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colors(page)).toEqual(LIGHT);
});

test("dialogs, the record picker and messages follow dark mode", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await themeSwitch(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.getByRole("button", { name: "Add organization" }).click();
  const formDialog = page.getByRole("dialog");
  await expect(formDialog).toBeVisible();
  expect(await page.locator(".bg-scrim").evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0.6)",
  );
  expect(await formDialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(0, 0, 0)");
  expect(await formDialog.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(205, 216, 219)");
  await formDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(formDialog).toHaveCount(0);

  await page
    .getByRole("button", { name: /^Delete / })
    .first()
    .click();
  const deleteDialog = page.getByRole("alertdialog");
  await expect(deleteDialog).toBeVisible();
  expect(await page.locator(".bg-scrim").evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0.6)",
  );
  expect(await deleteDialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(0, 0, 0)");
  expect(await deleteDialog.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(205, 216, 219)");
  await deleteDialog.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/deals");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: "Add deal" }).click();
  const dealDialog = page.getByRole("dialog");
  await dealDialog.getByRole("combobox", { name: "Organization" }).click();
  const picker = page.locator(".shadow-popover");
  await expect(picker).toBeVisible();
  expect(await picker.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(0, 0, 0)");
  const pickerSearch = picker.getByPlaceholder("Search organizations");
  expect(await pickerSearch.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(205, 216, 219)");
  await page.keyboard.press("Escape");
  if (await dealDialog.isVisible().catch(() => false)) {
    await dealDialog.getByRole("button", { name: "Cancel" }).click();
  }

  await page.goto("/organizations");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: "Edit Harbor & Pine" }).click();
  const editDialog = page.getByRole("dialog");
  await editDialog.getByRole("button", { name: "Save organization" }).click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeVisible();
  await expect(toast).toContainText("Organization saved.");
  expect(await toast.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(0, 0, 0)");
  expect(await toast.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(205, 216, 219)");
});

test("charts use fixed brand colours and follow the mode in dark", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();

  async function chartColors() {
    return page.evaluate(() => {
      const area = document.querySelector(".recharts-area-area");
      const lines = [...document.querySelectorAll(".recharts-line-curve")];
      const dot = document.querySelector('circle[r="5"]');
      const bars = [...document.querySelectorAll(".recharts-bar-rectangle path")];
      return {
        area: area ? getComputedStyle(area).fill : null,
        lines: lines.map((line) => getComputedStyle(line).stroke),
        dotFill: dot ? getComputedStyle(dot).fill : null,
        dotStroke: dot ? getComputedStyle(dot).stroke : null,
        bars: bars.map((bar) => getComputedStyle(bar).fill),
      };
    });
  }

  const light = await chartColors();
  expect(light.area).toBe("rgb(6, 214, 160)");
  expect(light.lines.length).toBeGreaterThan(0);
  for (const stroke of light.lines) expect(stroke).toBe("rgb(7, 59, 76)");
  expect(light.dotFill).toBe("rgb(7, 59, 76)");
  expect(light.dotStroke).toBe("rgb(255, 255, 255)");
  expect(light.bars).toContain("rgb(7, 59, 76)");
  expect(light.bars).toContain("rgb(131, 157, 165)");

  await themeSwitch(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const dark = await chartColors();
  expect(dark.area).toBe("rgb(6, 214, 160)");
  expect(dark.lines.length).toBeGreaterThan(0);
  for (const stroke of dark.lines) expect(stroke).toBe("rgb(7, 59, 76)");
  expect(dark.dotFill).toBe("rgb(7, 59, 76)");
  expect(dark.dotStroke).toBe("rgb(0, 0, 0)");
  expect(dark.bars).toContain("rgb(205, 216, 219)");
  expect(dark.bars.filter((fill) => fill === "rgb(231, 239, 241)")).toHaveLength(1);
});

test("the switch works from the keyboard and shows a focus ring in both modes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("summary")).toBeVisible();

  for (let press = 0; press < 10; press += 1) {
    await page.keyboard.press("Tab");
    if (await themeSwitch(page).evaluate((element) => element === document.activeElement)) break;
  }
  await expect(themeSwitch(page)).toBeFocused();

  async function focusRing() {
    return page.evaluate(() => {
      const style = getComputedStyle(document.activeElement as HTMLElement);
      return {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
        color: style.outlineColor,
      };
    });
  }

  expect(await focusRing()).toMatchObject({ style: "solid", color: "rgb(17, 138, 178)" });
  expect((await focusRing()).width).toBeGreaterThanOrEqual(2);

  await page.keyboard.press("Space");
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await focusRing()).toMatchObject({ style: "solid", color: "rgb(17, 138, 178)" });
  expect((await focusRing()).width).toBeGreaterThanOrEqual(2);

  await page.keyboard.press("Space");
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
