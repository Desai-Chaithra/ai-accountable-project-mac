/** Pure board arithmetic: apply a drop, recompute totals, reverse for rollback. */

import type { Deal, StageColumn } from "../api/types";

const CLOSED = new Set(["won", "lost"]);

function totals(cards: Deal[]): Pick<StageColumn, "count" | "value_cents" | "expected_cents"> {
  const value = cards.reduce((sum, card) => sum + card.value_cents, 0);
  const weighted = cards.reduce(
    (sum, card) => sum + card.value_cents * card.probability,
    0,
  );
  const closed = cards.every((card) => CLOSED.has(card.stage));
  return {
    count: cards.length,
    value_cents: value,
    expected_cents: closed ? 0 : Math.round(weighted / 100),
  };
}

/** Rewrite positions and totals from the card order. */
export function reconcile(columns: StageColumn[]): StageColumn[] {
  return columns.map((column) => {
    const cards = column.cards.map((card, position) => ({ ...card, position }));
    return { ...column, ...totals(cards), cards };
  });
}

/**
 * Move one card to `toStage` at `index` (clamped). Returns new arrays; the
 * input is never mutated, so the caller can keep the previous board to roll
 * back to exactly.
 */
export function moveCard(
  columns: StageColumn[],
  dealId: number,
  toStage: string,
  index: number,
): StageColumn[] {
  let moved: Deal | undefined;
  const without = columns.map((column) => {
    const cards = column.cards.filter((card) => {
      if (card.id === dealId) {
        moved = card;
        return false;
      }
      return true;
    });
    return { ...column, cards };
  });

  if (!moved) return columns;

  const next = without.map((column) => {
    if (column.stage !== toStage) return column;
    const cards = [...column.cards];
    cards.splice(Math.max(0, Math.min(index, cards.length)), 0, {
      ...moved!,
      stage: column.stage as Deal["stage"],
    });
    return { ...column, cards };
  });

  return reconcile(next);
}

/** Where a card sits now: its stage and index. */
export function locate(
  columns: StageColumn[],
  dealId: number,
): { stage: string; index: number } | null {
  for (const column of columns) {
    const index = column.cards.findIndex((card) => card.id === dealId);
    if (index >= 0) return { stage: column.stage, index };
  }
  return null;
}

/** Open pipeline, expected revenue and count, excluding Won and Lost. */
export function boardTotals(columns: StageColumn[]): {
  open_count: number;
  open_pipeline_cents: number;
  open_expected_cents: number;
} {
  const open = columns.filter((column) => !CLOSED.has(column.stage));
  return {
    open_count: open.reduce((sum, column) => sum + column.count, 0),
    open_pipeline_cents: open.reduce((sum, column) => sum + column.value_cents, 0),
    open_expected_cents: open.reduce((sum, column) => sum + column.expected_cents, 0),
  };
}
