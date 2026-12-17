import { fireEvent, screen, within, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderApp } from "../../test-utils";
import { STAGE_NAMES, STAGES } from "../deals";
import type { Deal, Stage } from "../queries";
import { Board } from "./Board";

const TODAY = "2026-10-31";

function deal(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Harbor & Pine",
    main_contact_id: 11,
    main_contact_name: "Sam Carter",
    stage,
    value: 1000 * id,
    probability: 20,
    expected_revenue: 200 * id,
    close_date: "2026-12-18",
    position,
    ...extra,
  };
}

const DEALS = [
  deal(1, "new", 0),
  deal(2, "new", 1),
  deal(3, "new", 2),
  deal(4, "qualified", 0),
  deal(5, "won", 0, { close_date: TODAY }),
];

function show(deals: Deal[] = DEALS) {
  const onMove = vi.fn();
  const onAdd = vi.fn();
  const view = renderApp(<Board deals={deals} today={TODAY} onMove={onMove} onAdd={onAdd} />);
  return { ...view, onMove, onAdd };
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    x: left,
    y: top,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  } as DOMRect;
}

/** jsdom lays nothing out, so give each column and card a real place for dnd-kit to measure. */
function layOut() {
  const columnLeft = (stage: Stage) => STAGES.indexOf(stage) * 220;
  const places = new WeakMap<Element, DOMRect>();

  for (const stage of STAGES) {
    const list = screen.getByTestId(`cards-${stage}`).firstElementChild as HTMLElement;
    places.set(list, rect(columnLeft(stage), 0, 200, 600));

    const cards = within(screen.getByTestId(`cards-${stage}`)).queryAllByTestId("deal-card");
    cards.forEach((card, index) => {
      Object.defineProperty(card, "offsetTop", { configurable: true, value: index * 80 });
      Object.defineProperty(card, "offsetHeight", { configurable: true, value: 72 });
      places.set(card, rect(columnLeft(stage), index * 80, 200, 72));
    });
  }

  // The drag overlay is only in the DOM once a drag starts, so size it as it mounts.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const overlay = this instanceof HTMLElement && this.classList.contains("cursor-grabbing");
    return places.get(this) ?? (overlay ? rect(0, 0, 200, 72) : rect(0, 0, 0, 0));
  });
}

function card(name: string) {
  return document.querySelector<HTMLElement>(`[data-deal="${name}"]`)!;
}

async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 220)));
}

/** The keyboard sensor starts listening for arrow keys one tick after it picks a card up. */
async function tick() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe("the board", () => {
  it("shows six columns in stage order", () => {
    show();
    for (const stage of STAGES) {
      expect(screen.getByRole("region", { name: STAGE_NAMES[stage] })).toBeTruthy();
    }
  });

  it("puts every deal in its stage's column", () => {
    show();
    expect(within(screen.getByTestId("column-new")).getAllByTestId("deal-card")).toHaveLength(3);
    expect(within(screen.getByTestId("column-qualified")).getAllByTestId("deal-card")).toHaveLength(1);
    expect(within(screen.getByTestId("column-won")).getAllByTestId("deal-card")).toHaveLength(1);
    expect(within(screen.getByTestId("column-lost")).queryAllByTestId("deal-card")).toHaveLength(0);
  });

  it("orders a column by position", () => {
    show([deal(1, "new", 2), deal(2, "new", 0), deal(3, "new", 1)]);
    const names = within(screen.getByTestId("column-new"))
      .getAllByTestId("deal-card")
      .map((element) => element.getAttribute("data-deal"));
    expect(names).toEqual(["Deal 2", "Deal 3", "Deal 1"]);
  });

  it("shows the column totals", () => {
    show([deal(1, "proposal", 0), deal(2, "proposal", 1, { value: 500, probability: 40 })]);
    const column = within(screen.getByTestId("column-proposal"));
    expect(column.getByTestId("column-count").textContent).toBe("2");
    expect(column.getByTestId("column-value").textContent).toBe("$1,500");
    expect(column.getByTestId("column-expected").textContent).toBe("Expected $400");
  });

  it("shows empty columns with zeroes", () => {
    show([]);
    for (const stage of STAGES) {
      const column = within(screen.getByTestId(`column-${stage}`));
      expect(column.getByTestId("column-count").textContent).toBe("0");
      expect(column.getByTestId("column-value").textContent).toBe("$0");
    }
  });

  it("adds a deal at the column's stage", async () => {
    const { onAdd } = show();
    await act(async () => {
      screen.getByRole("button", { name: "Add deal to Negotiation" }).click();
    });
    expect(onAdd).toHaveBeenCalledWith("negotiation");
  });

  it("explains how to drag with the keyboard", () => {
    show();
    expect(screen.getByText(/Press Space to pick up a deal/)).toBeTruthy();
  });
});

describe("dragging with a pointer", () => {
  it("moves a card to another column", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");

    fireEvent.pointerDown(moving, { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: 100, clientY: 36 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 320, clientY: 36 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 320, clientY: 36 });
    fireEvent.pointerUp(document, { pointerId: 1, isPrimary: true, button: 0, clientX: 320, clientY: 36 });

    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "qualified", beforeDealId: null });
    await settle();
  });

  it("moves a card down within its own column", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");

    fireEvent.pointerDown(moving, { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: 100, clientY: 36 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 100, clientY: 130 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 100, clientY: 130 });
    fireEvent.pointerUp(document, { pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY: 130 });

    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "new", beforeDealId: 3 });
    await settle();
  });

  it("doesn't move a card dropped back in the same place", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");

    fireEvent.pointerDown(moving, { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: 100, clientY: 36 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 100, clientY: 60 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 100, clientY: 60 });
    fireEvent.pointerUp(document, { pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY: 60 });

    expect(onMove).not.toHaveBeenCalled();
    await settle();
  });

  it("moves a card into an empty column", async () => {
    const { onMove } = show([deal(1, "new", 0)]);
    layOut();
    const moving = card("Deal 1");

    fireEvent.pointerDown(moving, { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: 100, clientY: 36 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 1200, clientY: 200 });
    fireEvent.pointerMove(document, { pointerId: 1, isPrimary: true, buttons: 1, clientX: 1200, clientY: 200 });
    fireEvent.pointerUp(document, { pointerId: 1, isPrimary: true, button: 0, clientX: 1200, clientY: 200 });

    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "lost", beforeDealId: null });
    await settle();
  });
});

describe("dragging with the keyboard", () => {
  it("moves a card one place down", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");
    moving.focus();

    fireEvent.keyDown(moving, { code: "Space", key: " " });
    await tick();
    fireEvent.keyDown(document, { code: "ArrowDown", key: "ArrowDown" });
    await tick();
    fireEvent.keyDown(document, { code: "Space", key: " " });

    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "new", beforeDealId: 3 });
    await settle();
  });

  it("moves a card one column across", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");
    moving.focus();

    fireEvent.keyDown(moving, { code: "Space", key: " " });
    await tick();
    fireEvent.keyDown(document, { code: "ArrowRight", key: "ArrowRight" });
    await tick();
    fireEvent.keyDown(document, { code: "Space", key: " " });

    expect(onMove).toHaveBeenCalledWith({ dealId: 1, stage: "qualified", beforeDealId: null });
    await settle();
  });

  it("puts a picked-up card back on Escape", async () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");
    moving.focus();

    fireEvent.keyDown(moving, { code: "Space", key: " " });
    await tick();
    fireEvent.keyDown(document, { code: "ArrowDown", key: "ArrowDown" });
    await tick();
    fireEvent.keyDown(document, { code: "Escape", key: "Escape" });

    expect(onMove).not.toHaveBeenCalled();
    await settle();
  });

  it("leaves Enter free to open the deal", () => {
    const { onMove } = show();
    layOut();
    const moving = card("Deal 1");
    moving.focus();

    fireEvent.keyDown(moving, { code: "Enter", key: "Enter" });

    expect(onMove).not.toHaveBeenCalled();
  });
});
