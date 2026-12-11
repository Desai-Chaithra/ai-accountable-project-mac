import { describe, expect, it } from "vitest";

import type { Deal, StageColumn } from "../api/types";
import { boardTotals, locate, moveCard, reconcile } from "./board";

function card(id: number, stage: Deal["stage"], value: number, probability: number): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: 1,
    main_contact_name: "Person One",
    stage,
    value_cents: value,
    probability,
    close_date: "2026-12-20",
    position: 0,
    late: false,
  };
}

function columns(): StageColumn[] {
  return reconcile([
    {
      stage: "qualified",
      count: 0,
      value_cents: 0,
      expected_cents: 0,
      cards: [card(1, "qualified", 100_00, 25), card(2, "qualified", 200_00, 25)],
    },
    {
      stage: "proposal",
      count: 0,
      value_cents: 0,
      expected_cents: 0,
      cards: [card(3, "proposal", 400_00, 50)],
    },
    {
      stage: "won",
      count: 0,
      value_cents: 0,
      expected_cents: 0,
      cards: [card(4, "won", 800_00, 100)],
    },
  ]);
}

const order = (list: StageColumn[], stage: string) =>
  list.find((column) => column.stage === stage)!.cards.map((item) => item.id);

describe("reconcile", () => {
  it("numbers positions contiguously and totals each column", () => {
    const board = columns();
    expect(board[0]!.cards.map((item) => item.position)).toEqual([0, 1]);
    expect(board[0]!.count).toBe(2);
    expect(board[0]!.value_cents).toBe(300_00);
    expect(board[0]!.expected_cents).toBe(75_00);
  });

  it("gives closed columns no expected revenue", () => {
    expect(columns()[2]!.expected_cents).toBe(0);
  });
});

describe("moveCard", () => {
  it("moves a card across columns at the requested index", () => {
    const next = moveCard(columns(), 1, "proposal", 0);
    expect(order(next, "qualified")).toEqual([2]);
    expect(order(next, "proposal")).toEqual([1, 3]);
    expect(next[0]!.count).toBe(1);
    expect(next[1]!.count).toBe(2);
    expect(next.flatMap((column) => column.cards).find((item) => item.id === 1)?.stage).toBe(
      "proposal",
    );
  });

  it("clamps an index past the end", () => {
    const next = moveCard(columns(), 1, "proposal", 99);
    expect(order(next, "proposal")).toEqual([3, 1]);
  });

  it("reorders within a column", () => {
    const next = moveCard(columns(), 2, "qualified", 0);
    expect(order(next, "qualified")).toEqual([2, 1]);
  });

  it("is reversible, so a failed save can roll back exactly", () => {
    const before = columns();
    const after = moveCard(before, 1, "proposal", 1);
    const back = moveCard(after, 1, "qualified", 0);
    expect(order(back, "qualified")).toEqual(order(before, "qualified"));
    expect(order(back, "proposal")).toEqual(order(before, "proposal"));
    expect(back.map((column) => column.value_cents)).toEqual(
      before.map((column) => column.value_cents),
    );
  });

  it("returns the same board when the card is unknown", () => {
    const before = columns();
    expect(moveCard(before, 999, "proposal", 0)).toBe(before);
  });
});

describe("locate", () => {
  it("finds a card's stage and index", () => {
    expect(locate(columns(), 3)).toEqual({ stage: "proposal", index: 0 });
    expect(locate(columns(), 99)).toBeNull();
  });
});

describe("boardTotals", () => {
  it("excludes won and lost from open figures", () => {
    expect(boardTotals(columns())).toEqual({
      open_count: 3,
      open_pipeline_cents: 700_00,
      open_expected_cents: 275_00,
    });
  });
});
