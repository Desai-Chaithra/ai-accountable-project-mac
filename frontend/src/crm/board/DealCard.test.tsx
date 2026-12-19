import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { Deal } from "../queries";
import { DealCard, DealCardLifted } from "./DealCard";

const TODAY = "2026-10-31";

function deal(extra: Partial<Deal> = {}): Deal {
  return {
    id: 5,
    name: "Annual support",
    organization_id: 1,
    organization_name: "Harbor & Pine",
    main_contact_id: 11,
    main_contact_name: "Sam Carter",
    stage: "proposal",
    value: 48000,
    probability: 40,
    expected_revenue: 19200,
    close_date: "2031-05-06",
    position: 0,
    ...extra,
  };
}

function show(extra: Partial<Deal> = {}, props: Partial<Parameters<typeof DealCard>[0]> = {}) {
  render(
    <MemoryRouter>
      <DealCard deal={deal(extra)} today={TODAY} dragging={false} landed={false} offset={0} {...props} />
    </MemoryRouter>,
  );
  return screen.getByTestId("deal-card");
}

describe("DealCard", () => {
  it("shows the value, name, organization, contact, probability and close date", () => {
    show();
    const card = screen.getByTestId("deal-card");
    expect(card.textContent).toContain("$48,000");
    expect(card.textContent).toContain("Annual support");
    expect(card.textContent).toContain("Harbor & Pine");
    expect(card.textContent).toContain("Sam Carter");
    expect(card.textContent).toContain("40%");
    expect(card.textContent).toContain("May 6, 2031");
  });

  it("links to the deal and describes dragging", () => {
    const card = show();
    expect(card.getAttribute("href")).toBe("/deals/5");
    expect(card.getAttribute("aria-roledescription")).toBe("draggable deal");
    expect(card.getAttribute("aria-describedby")).toBe("board-instructions");
    expect(card.getAttribute("title")).toBe("Annual support, Harbor & Pine");
  });

  it("shows None for a missing organization and contact", () => {
    show({ organization_name: null, main_contact_name: null, organization_id: null, main_contact_id: null });
    expect(screen.getAllByText("None")).toHaveLength(2);
    expect(screen.getByTestId("deal-card").getAttribute("title")).toBe("Annual support, no organization");
  });

  it("marks an open deal past its close date as late", () => {
    show({ close_date: "2026-10-30" });
    expect(screen.getByText("Late")).toBeTruthy();
    expect(screen.getByTestId("deal-card").className).toContain("bg-late-tint");
  });

  it("doesn't mark a closed deal as late", () => {
    show({ stage: "won", close_date: "2026-10-30" });
    expect(screen.queryByText("Late")).toBeNull();
    expect(screen.getByTestId("deal-card").className).toContain("bg-panel");
  });

  it("shows a deal due today as on time", () => {
    show({ close_date: TODAY });
    expect(screen.queryByText("Late")).toBeNull();
  });

  it("hides the card while it is being dragged", () => {
    show({}, { dragging: true });
    expect(screen.getByTestId("deal-card").className).toContain("opacity-0");
  });

  it("animates on landing", () => {
    show({}, { landed: true });
    expect(screen.getByTestId("deal-card").className).toContain("animate-settle");
  });

  it("moves aside by the offset it is given", () => {
    show({}, { offset: -80 });
    expect(screen.getByTestId("deal-card").style.transform).toBe("translateY(-80px)");
  });

  it("doesn't set a transform when it stays put", () => {
    show();
    expect(screen.getByTestId("deal-card").style.transform).toBe("");
  });
});

describe("DealCardLifted", () => {
  it("shows the same fields without a link", () => {
    render(
      <MemoryRouter>
        <DealCardLifted deal={deal({ close_date: "2026-10-30" })} today={TODAY} />
      </MemoryRouter>,
    );
    expect(screen.getByText("$48,000")).toBeTruthy();
    expect(screen.getByText("Annual support")).toBeTruthy();
    expect(screen.getByText("Late")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
