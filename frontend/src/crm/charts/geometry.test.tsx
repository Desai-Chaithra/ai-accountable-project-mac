import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { REVENUE_MARGIN, funnelWidths, revenueEdges, useSize } from "./geometry";

// The mockup's funnel figures, and the funnel's width at each window size.
const VALUES = [1920500, 1573500, 1100500, 754500, 494500];
const AT_1440 = 572;
const AT_1280 = 472;

describe("funnelWidths", () => {
  it.each([AT_1440, AT_1280])("keeps every stage in proportion to its value at a width of %i", (width) => {
    const widths = funnelWidths(VALUES, width);
    const room = width - 196 - 6;
    VALUES.forEach((value, index) => {
      expect(widths[index]).toBeCloseTo((value / VALUES[0]) * room, 5);
    });
  });

  it("gives the funnel a spout narrower than its last stage", () => {
    const widths = funnelWidths(VALUES, AT_1280);
    expect(widths).toHaveLength(VALUES.length + 1);
    expect(widths[5]).toBeCloseTo(widths[4] * 0.68, 5);
  });

  it("keeps a small stage wide enough for its name", () => {
    const widths = funnelWidths([1000000, 1000, 1000, 1000, 0], AT_1280);
    expect(widths.slice(1, 4)).toEqual([100, 100, 100]);
    expect(widths[4]).toBe(60);
  });

  it("never gets wider on the way down", () => {
    for (const values of [VALUES, [5000, 5000, 5000, 5000, 5000], [1000000, 900, 800, 700, 0], [0, 0, 0, 0, 0]]) {
      const widths = funnelWidths(values, AT_1280);
      widths.slice(1).forEach((width, index) => {
        expect(width).toBeLessThanOrEqual(widths[index]);
      });
    }
  });

  it("treats an all-zero funnel as a flat minimum-width stack", () => {
    const widths = funnelWidths([0, 0, 0], AT_1280);
    // The widest stage is protected from dividing by zero.
    expect(widths.slice(0, 3)).toEqual([100, 100, 60]);
    expect(widths[3]).toBeCloseTo(40.8, 5);
  });

  it("keeps the floors when the panel is too narrow for the values", () => {
    const widths = funnelWidths([1000, 1, 1], 100);
    expect(widths.slice(0, 2)).toEqual([100, 100]);
    expect(widths[2]).toBe(60);
    expect(widths[3]).toBeCloseTo(40.8, 5);
  });

  it("scales the last stage down faster than the first", () => {
    const widths = funnelWidths([100, 50], AT_1440);
    expect(widths[1]).toBeCloseTo((50 / 100) * (AT_1440 - 202), 5);
    expect(widths[2]).toBeCloseTo(widths[1] * 0.68, 5);
  });
});

describe("revenueEdges", () => {
  const { top, right, bottom, left } = REVENUE_MARGIN;

  it.each([
    [992, 335],
    [832, 261],
  ])("puts the months and the zero line at the same margins at %i by %i", (width, height) => {
    const edges = revenueEdges(width, height, 12, 100000);
    const xAt = (month: number) => ((month - edges.left) / (edges.right - edges.left)) * width;
    const yAt = (value: number) => top + ((100000 - value) / (100000 - edges.bottom)) * (height - top);

    expect(xAt(0)).toBeCloseTo(left, 5);
    expect(xAt(11)).toBeCloseTo(width - right, 5);
    expect(yAt(0)).toBeCloseTo(height - bottom, 5);
  });

  it("runs the fill to the panel edges whichever way the chart is sized", () => {
    for (const [width, height, months, highest] of [
      [600, 200, 3, 10],
      [1400, 500, 24, 5000000],
    ]) {
      const edges = revenueEdges(width, height, months, highest);
      const perMonth = (width - left - right) / (months - 1);
      expect(edges.left * perMonth).toBeCloseTo(-left, 5);
      expect(edges.right).toBeCloseTo(months - 1 + right / perMonth, 5);
      expect(edges.bottom).toBeCloseTo((-highest * bottom) / (height - top - bottom), 5);
    }
  });

  it("puts the zero line below the plot's bottom margin", () => {
    const edges = revenueEdges(992, 335, 12, 50000);
    expect(edges.bottom).toBeLessThan(0);
    expect(edges.left).toBeLessThan(0);
    expect(edges.right).toBeGreaterThan(11);
  });
});

describe("useSize", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function sizedBy() {
    const observer: { callback?: ResizeObserverCallback } = {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(received: ResizeObserverCallback) {
          observer.callback = received;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    return observer;
  }

  function Chart() {
    const { ref, size } = useSize();
    return (
      <div ref={ref} data-testid="chart">
        {size.width} by {size.height}
      </div>
    );
  }

  it("starts with no size until it is observed", () => {
    const observer = sizedBy();
    render(<Chart />);

    expect(screen.getByTestId("chart").textContent).toBe("0 by 0");
    expect(observer.callback).toBeTypeOf("function");
  });

  it("takes the observed content size", () => {
    const observer = sizedBy();
    render(<Chart />);

    act(() => {
      observer.callback!([{ contentRect: { width: 640, height: 320 } } as ResizeObserverEntry], {} as ResizeObserver);
    });

    expect(screen.getByTestId("chart").textContent).toBe("640 by 320");
  });

  it("stops observing when the chart goes", () => {
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect = disconnect;
      },
    );
    const { unmount } = render(<Chart />);

    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
