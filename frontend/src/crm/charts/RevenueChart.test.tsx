import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Dashboard } from "../queries";
import { RevenueChart } from "./RevenueChart";

type Month = Dashboard["months"][number];

const LABELS = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];

function months(
  revenue: number[] = [12000, 18000, 9000, 26000, 14000, 31000, 22000, 8000, 7000, 35000, 19000, 40000],
): Month[] {
  return revenue.map((value, index) => ({
    month: `${index < 3 ? 2025 : 2026}-${String(((index + 9) % 12) + 1).padStart(2, "0")}`,
    label: LABELS[index],
    revenue: value,
    deals: Math.max(1, Math.round(value / 5000)),
  }));
}

function withSize(width: number, height: number) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe() {
        this.callback([{ contentRect: { width, height } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RevenueChart", () => {
  it("describes itself with the current month's revenue", () => {
    render(<RevenueChart months={months()} />);

    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Revenue won per month for the last 12 months, ending at $40,000 so far this month",
    );
  });

  it("always offers the figures in a table, even before it is drawn", () => {
    render(<RevenueChart months={months()} />);

    expect(screen.getByRole("table", { name: "Revenue and deals won per month" })).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(13);
  });

  it("leaves the chart out until it has room for the axes", async () => {
    withSize(90, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).toBeNull());
    expect(screen.getByRole("img")).toBeTruthy();
  });

  it("draws the area, lines and every month once it has a size", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-area")).not.toBeNull());
    expect(container.querySelectorAll(".recharts-line")).toHaveLength(2);
    for (const label of LABELS) expect(container.textContent).toContain(label);
    expect(container.querySelector(".recharts-area-area")?.getAttribute("d")).toBeTruthy();
    expect(container.querySelector(".recharts-line-curve")?.getAttribute("d")).toBeTruthy();
  });

  it("marks the current month with a dot", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-line")).not.toBeNull());
    const dot = container.querySelector('circle[r="5"]');
    expect(dot).not.toBeNull();
    expect(dot?.getAttribute("fill")).toBe("var(--color-midnight)");
    expect(dot?.getAttribute("stroke")).toBe("var(--color-panel)");
  });

  it("keeps the line and month labels fixed Midnight while the money axis follows ink", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-line")).not.toBeNull());
    const curves = [...container.querySelectorAll(".recharts-line-curve")];
    expect(curves).toHaveLength(2);
    for (const curve of curves) expect(curve.getAttribute("stroke")).toBe("var(--color-midnight)");

    const texts = [...container.querySelectorAll("text")];
    const monthLabels = texts.filter((text) => LABELS.includes(text.textContent ?? ""));
    expect(monthLabels).toHaveLength(LABELS.length);
    for (const label of monthLabels) expect(label.getAttribute("fill")).toBe("var(--color-midnight)");

    const moneyLabels = texts.filter((text) => (text.textContent ?? "").startsWith("$"));
    expect(moneyLabels.length).toBeGreaterThan(0);
    for (const label of moneyLabels) expect(label.style.fill).toBe("var(--color-ink)");
  });

  it("labels the money axis in short form, rounded up to a friendly top", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    const labels = [...container.querySelectorAll("text")].map((text) => text.textContent);
    for (const label of ["$12.5k", "$25k", "$37.5k", "$50k"]) expect(labels).toContain(label);
  });

  it.each([
    [1, ["$0.25", "$0.5", "$0.75", "$1"]],
    [2500000, ["$625k", "$1.25M", "$1.88M", "$2.5M"]],
  ])("picks a friendly top above a largest month of %i", async (largest, expected) => {
    withSize(992, 335);
    const revenue = new Array(12).fill(0);
    revenue[4] = largest;
    const { container } = render(<RevenueChart months={months(revenue)} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    const labels = [...container.querySelectorAll("text")].map((text) => text.textContent);
    for (const label of expected) expect(labels).toContain(label);
  });

  it("shows the month's revenue on hover", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months()} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    const wrapper = container.querySelector(".recharts-wrapper");
    fireEvent.mouseMove(wrapper!, { clientX: 928, clientY: 200 });

    const tip = container.querySelector(".recharts-tooltip-wrapper");
    await waitFor(() => expect(tip?.textContent).toContain("$40,000"));
    expect(tip?.textContent).toContain("Sep so far");
    expect(container.querySelector(".recharts-tooltip-cursor")?.getAttribute("stroke")).toBe("var(--color-midnight)");
  });

  it("draws a flat chart when every month is zero", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months(new Array(12).fill(0))} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    expect(container.querySelector(".recharts-area-area")?.getAttribute("d")).toBeTruthy();
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("ending at $0 so far this month");
  });

  it("handles a single month, which is both the first and the current one", async () => {
    withSize(992, 335);
    const { container } = render(<RevenueChart months={months([5000])} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("ending at $5,000 so far this month");
    expect(container.textContent).toContain("Oct");
  });
});
