"""The pipeline board: six fixed columns, cards in stored order, totals."""

from __future__ import annotations

from sqlalchemy.engine import Connection

from ..tables import CLOSED_STAGES, STAGES, deals
from . import deals as deal_rules
from .records import deal_out, deal_select


def board(conn: Connection) -> dict:
    rows = conn.execute(
        deal_select().order_by(deals.c.stage, deals.c.position, deals.c.id)
    ).all()
    by_stage: dict[str, list[dict]] = {stage: [] for stage in STAGES}
    for row in rows:
        by_stage[row.stage].append(deal_out(row))

    columns = []
    for stage in STAGES:
        totals = deal_rules.column_totals(conn, stage)
        columns.append(
            {
                "stage": stage,
                "count": totals["count"],
                "value_cents": totals["value_cents"],
                "expected_cents": 0 if stage in CLOSED_STAGES else totals["expected_cents"],
                "cards": by_stage[stage],
            }
        )

    return {"columns": columns, "totals": deal_rules.open_totals(conn)}
