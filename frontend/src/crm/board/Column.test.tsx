import { DndContext } from "@dnd-kit/core";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { user } from "../../test-utils";
import type { Deal } from "../queries";
import { Column } from "./Column";

const TODAY = "2026-10-31";

function deal(id: number, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Harbor & Pine",
    main_contact_id: 11,
    main_contact_name: "Sam Carter",
    stage: "proposal",
    value: 1000,
    probability: 20,
    expected_revenue: 200,
    close_date: "2026-12-18",
    position: id,
    ...extra,
  };
}

type Props = Parameters<typeof Column>[0];

function show(props: Partial<Props> = {}) {
  const onAdd = vi.fn();
  const listRef = vi.fn();
  const view = render(
    <MemoryRouter>
      <DndContext>
        <Column
          stage="proposal"
          deals={[deal(1), deal(2, { value: 2000, probability: 50, expected_revenue: 1000 })]}
          today={TODAY}
          draggingId={null}
          landedId={null}
          place={null}
          step={0}
          onAdd={onAdd}
          listRef={listRef}
          {...props}
        />
      </DndContext>
    </MemoryRouter>,
  );
  return { ...view, onAdd, listRef };
}

function cards() {
  return within(screen.getByTestId("column-proposal")).queryAllByTestId("deal-card");
}

describe("a column", () => {
  it("is named for its stage", () => {
    show();
    expect(screen.getByRole("region", { name: "Proposal" })).toBeTruthy();
  });

  it("counts its deals and adds up their value and expected revenue", () => {
    show();
    expect(screen.getByTestId("column-count").textContent).toBe("2");
    expect(screen.getByTestId("column-value").textContent).toBe("$3,000");
    expect(screen.getByTestId("column-expected").textContent).toBe("Expected $1,200");
  });

  it("shows zeros for an empty column", () => {
    show({ deals: [] });
    expect(screen.getByTestId("column-count").textContent).toBe("0");
    expect(screen.getByTestId("column-value").textContent).toBe("$0");
    expect(screen.getByTestId("column-expected").textContent).toBe("Expected $0");
    expect(cards()).toHaveLength(0);
  });

  it.each([
    ["won", "Won"],
    ["lost", "Lost"],
  ] as const)("leaves expected revenue off %s", (stage, name) => {
    show({ stage, deals: [deal(1, { stage })] });
    expect(screen.getByRole("region", { name })).toBeTruthy();
    expect(screen.queryByTestId("column-expected")).toBeNull();
  });

  it("offers to add a deal at its stage", async () => {
    const { onAdd } = show();
    await user().click(screen.getByRole("button", { name: "Add deal to Proposal" }));
    expect(onAdd).toHaveBeenCalledWith("proposal");
  });

  it("registers its scrolling list", () => {
    const { listRef } = show();
    expect(listRef).toHaveBeenCalledWith("proposal", expect.any(HTMLDivElement));
  });

  it("shows each card", () => {
    show();
    expect(screen.getByText("Deal 1")).toBeTruthy();
    expect(screen.getByText("Deal 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Deal 2/ }).getAttribute("href")).toBe("/deals/2");
  });

  it("marks the card being dragged", () => {
    show({ draggingId: 1 });
    expect(cards()[0].className).toContain("opacity-0");
    expect(cards()[1].className).not.toContain("opacity-0");
  });

  it("animates the card that just landed", () => {
    show({ landedId: 2 });
    expect(cards()[1].className).toContain("animate-settle");
    expect(cards()[0].className).not.toContain("animate-settle");
  });

  it("opens a gap where a dragged card would land", () => {
    show({ place: 1, step: 80 });
    const gap = screen.getByTestId("drop-gap");
    expect(gap.style.height).toBe("72px");
    expect(gap.style.transform).toBe("translateY(88px)");
  });

  it("shows no gap without a place", () => {
    show({ place: null, step: 80 });
    expect(screen.queryByTestId("drop-gap")).toBeNull();
  });

  it("shows no gap before a step is known", () => {
    show({ place: 0, step: 0 });
    expect(screen.queryByTestId("drop-gap")).toBeNull();
  });

  it("slides later cards up to close the gap left behind", () => {
    show({ deals: [deal(1), deal(2), deal(3)], draggingId: 1, place: 1, step: 100 });
    expect(cards()[1].style.transform).toBe("translateY(-100px)");
    expect(cards()[2].style.transform).toBe("");
  });

  it("slides every card down for one arriving from another column", () => {
    show({ deals: [deal(1), deal(2)], place: 0, step: 100 });
    expect(cards()[0].style.transform).toBe("translateY(100px)");
    expect(cards()[1].style.transform).toBe("translateY(100px)");
  });
});
