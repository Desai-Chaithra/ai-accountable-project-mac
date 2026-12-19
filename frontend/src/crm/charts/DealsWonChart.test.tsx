import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Dashboard } from "../queries";
import { DealsWonChart } from "./DealsWonChart";

type Month = Dashboard["months"][number];

const LABELS = ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];

function months(deals: number[] = [3, 5, 2, 7, 4, 9, 6, 1, 2, 8, 2, 4]): Month[] {
  return deals.map((value, index) => ({
    month: `${index < 3 ? 2025 : 2026}-${String(((index + 9) % 12) + 1).padStart(2, "0")}`,
    label: LABELS[index],
    revenue: value * 1000,
    deals: value,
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

describe("DealsWonChart", () => {
  it("describes itself with the last month's deals", () => {
    render(<DealsWonChart months={months()} />);

    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Deals won per month for the last 12 months, with 4 so far this month",
    );
  });

  it("leaves the chart out until it knows its size", () => {
    const { container } = render(<DealsWonChart months={months()} />);

    expect(container.querySelector("svg")).toBeNull();
  });

  it("draws the bars and axes once it has a size", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months()} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(12);
    expect(container.textContent).toContain("so far");
    // Every other month is labelled, from the newest backwards.
    for (const label of ["Nov", "Jan", "Mar", "May", "Jul", "Sep"]) {
      expect(container.textContent).toContain(label);
    }
    expect(container.textContent).not.toContain("Oct");
  });

  it("marks only the newest bar softly", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months()} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const bars = [...container.querySelectorAll<SVGElement>(".recharts-bar-rectangle path")];
    expect(bars).toHaveLength(12);
    expect(bars[11].getAttribute("fill")).toBe("var(--color-bar-soft)");
    expect(bars[10].getAttribute("fill")).toBe("var(--color-ink)");
  });

  it("shows a deal count and month name on hover", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months()} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const wrapper = container.querySelector(".recharts-wrapper");
    expect(wrapper).not.toBeNull();
    fireEvent.mouseMove(wrapper!, { clientX: 70, clientY: 200 });

    await waitFor(() => expect(container.textContent).toContain("3 deals"));
    expect(container.textContent).toContain("Oct");
  });

  it("says the newest month is not finished when hovered", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months()} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const wrapper = container.querySelector(".recharts-wrapper");
    fireEvent.mouseMove(wrapper!, { clientX: 966, clientY: 200 });

    await waitFor(() => expect(container.textContent).toContain("4 deals"));
    expect(container.textContent).toContain("Sep so far");
  });

  it("keeps a single step and no bars above it when every month is zero", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months(new Array(12).fill(0))} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(12);
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("with 0 so far this month");
  });

  it("gives at most three whole-number steps", async () => {
    withSize(992, 320);
    const { container } = render(<DealsWonChart months={months([100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])} />);

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const ticks = [...container.querySelectorAll("text")]
      .map((tick) => tick.textContent ?? "")
      .filter((text) => /^\d+$/.test(text));
    expect(ticks.length).toBeLessThanOrEqual(3);
    expect(Number(ticks[ticks.length - 1])).toBeGreaterThanOrEqual(100);
    for (const tick of ticks) expect(Number.isInteger(Number(tick))).toBe(true);
  });
});
