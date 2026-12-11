"""Dashboard figures, computed in SQL and assembled here.

The frontend renders exactly what this returns; it never recomputes a figure.
"""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.engine import Connection

from .. import dates
from ..tables import CLOSED_STAGES, STAGES, deals
from . import timelines

LABELS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

WINDOW_START = "window_start"


def _window() -> tuple[str, str]:
    window = dates.month_window()
    start = window[0]
    end = dates.add_months(window[-1], 1)
    return start.isoformat(), end.isoformat()


def summary(conn: Connection) -> dict:
    start, end = _window()

    won = conn.execute(
        select(
            func.coalesce(func.sum(deals.c.value_cents), 0),
            func.count(),
        ).where(
            deals.c.stage == "won",
            deals.c.close_date >= start,
            deals.c.close_date < end,
        )
    ).one()

    open_row = conn.execute(
        select(
            func.count(),
            func.coalesce(func.sum(deals.c.value_cents), 0),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0),
        ).where(deals.c.stage.not_in(CLOSED_STAGES))
    ).one()

    monthly = {
        row.month: row
        for row in conn.execute(
            select(
                func.substr(deals.c.close_date, 1, 7).label("month"),
                func.coalesce(func.sum(deals.c.value_cents), 0).label("revenue"),
                func.count().label("wins"),
            )
            .where(
                deals.c.stage == "won",
                deals.c.close_date >= start,
                deals.c.close_date < end,
            )
            .group_by("month")
        ).all()
    }
    months = []
    for month in dates.month_window():
        key = month.strftime("%Y-%m")
        bucket = monthly.get(key)
        months.append(
            {
                "month": key,
                "label": LABELS[month.month - 1],
                "revenue_cents": int(bucket.revenue) if bucket else 0,
                "deals_won": int(bucket.wins) if bucket else 0,
            }
        )

    funnel_rows = {
        row.stage: row
        for row in conn.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.coalesce(func.sum(deals.c.value_cents), 0).label("value_cents"),
                func.coalesce(
                    func.sum(deals.c.value_cents * deals.c.probability), 0
                ).label("weighted"),
            ).group_by(deals.c.stage)
        ).all()
    }
    funnel = []
    for stage in STAGES:
        bucket = funnel_rows.get(stage)
        value = int(bucket.value_cents) if bucket else 0
        weighted = int(bucket.weighted) if bucket else 0
        funnel.append(
            {
                "stage": stage,
                "count": int(bucket.count) if bucket else 0,
                "value_cents": value,
                "expected_cents": 0 if stage in CLOSED_STAGES else round(weighted / 100),
            }
        )

    return {
        "revenue_won_cents": int(won[0]),
        "deals_won": int(won[1]),
        "open_pipeline_cents": int(open_row[1]),
        "open_expected_cents": round(int(open_row[2]) / 100),
        "open_count": int(open_row[0]),
        "months": months,
        "funnel": funnel,
        "recent": timelines.events(conn, limit=10),
        "follow_ups": timelines.follow_up_groups(conn),
    }
