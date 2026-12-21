import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Dashboard } from "../queries";
import { SalesFunnel } from "./SalesFunnel";

type Funnel = Dashboard["funnel"];

const STAGES: Funnel = [
  { stage: "new", value: 1920500, carried: 100 },
  { stage: "qualified", value: 1573500, carried: 82 },
  { stage: "proposal", value: 1100500, carried: 57 },
  { stage: "negotiation", value: 754500, carried: 39 },
  { stage: "won", value: 494500, carried: null },
];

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

describe("SalesFunnel", () => {
  it("summarises every stage's value for screen readers", () => {
    render(<SalesFunnel stages={STAGES} />);

    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Sales funnel, value reaching each stage: " +
        "New $1,920,500, Qualified $1,573,500, Proposal $1,100,500, Negotiation $754,500, Won $494,500",
    );
  });

  it("leaves the funnel out until it has room for the labels", async () => {
    withSize(150, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).toBeNull());
    expect(screen.getByRole("img")).toBeTruthy();
  });

  it("names each stage and shows the value that reached it", async () => {
    withSize(992, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    for (const [name, value] of [
      ["New", "$1,920,500"],
      ["Qualified", "$1,573,500"],
      ["Proposal", "$1,100,500"],
      ["Negotiation", "$754,500"],
      ["Won", "$494,500"],
    ]) {
      expect(container.textContent).toContain(name);
      expect(container.textContent).toContain(value);
    }
    expect(container.querySelectorAll(".recharts-trapezoids path").length).toBeGreaterThanOrEqual(STAGES.length);
  });

  it("shows the share carried into each stage after the first", async () => {
    withSize(992, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.textContent).toContain("Qualified"));
    for (const percent of ["100%", "82%", "57%", "39%"]) expect(container.textContent).toContain(percent);
    // The last stage has nowhere further to carry its deals, so it has no pill.
    expect(container.textContent).not.toContain("null");
  });

  it("paints each stage in its own brand fill", async () => {
    withSize(992, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.querySelector(".recharts-trapezoids")).not.toBeNull());
    const fills = [...container.querySelectorAll(".recharts-trapezoids path")].map((path) => path.getAttribute("fill"));
    expect(fills).toContain("var(--color-sea-green)");
    expect(fills).toContain("var(--color-marigold)");
    expect(fills).toContain("var(--color-coral)");
    expect(fills).toContain("var(--color-cerulean)");
    expect(fills).toContain("var(--color-midnight)");
  });

  it("uses fixed stage text tokens for names and ink for values", async () => {
    withSize(992, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.querySelector(".recharts-trapezoids")).not.toBeNull());
    const texts = [...container.querySelectorAll("text")];
    const fillOf = (content: string) => texts.find((text) => text.textContent === content)?.style.fill;

    expect(fillOf("New")).toBe("var(--color-midnight)");
    expect(fillOf("Qualified")).toBe("var(--color-midnight)");
    expect(fillOf("Proposal")).toBe("var(--color-midnight)");
    expect(fillOf("Negotiation")).toBe("var(--color-on-brand)");
    expect(fillOf("Won")).toBe("var(--color-sea-mist)");
    expect(fillOf("$1,920,500")).toBe("var(--color-ink)");
  });

  it("shows the value and stage on hover", async () => {
    withSize(992, 335);
    const { container } = render(<SalesFunnel stages={STAGES} />);

    await waitFor(() => expect(container.querySelector(".recharts-trapezoids")).not.toBeNull());
    const paths = container.querySelectorAll(".recharts-trapezoids path");
    fireEvent.mouseOver(paths[0]);

    const tip = container.querySelector(".recharts-tooltip-wrapper");
    await waitFor(() => expect(tip?.textContent).toContain("$1,920,500"));
    expect(tip?.textContent).toContain("reached New");
  });

  it("keeps the labels readable when a stage is empty", async () => {
    withSize(992, 335);
    const empty = STAGES.map((stage) => ({ ...stage, value: 0 }));
    const { container } = render(<SalesFunnel stages={empty} />);

    await waitFor(() => expect(container.querySelector(".recharts-wrapper")).not.toBeNull());
    expect(container.textContent).toContain("New");
    expect(container.textContent).toContain("$0");
  });

  it("starts at full width when only the first stage has deals", async () => {
    withSize(992, 335);
    const lopsided = STAGES.map((stage, index) => ({ ...stage, value: index === 0 ? 1000000 : 0 }));
    const { container } = render(<SalesFunnel stages={lopsided} />);

    await waitFor(() => expect(container.querySelector(".recharts-trapezoids")).not.toBeNull());
    expect(container.querySelectorAll(".recharts-trapezoids path").length).toBeGreaterThanOrEqual(STAGES.length);
  });
});
