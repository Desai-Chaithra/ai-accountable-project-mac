"""Deal rules: stage probability, close date, board positions, totals.

All of it works on a connection the caller has already opened, so a move and
its stage-change entry share one transaction.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, insert, select, update
from sqlalchemy.engine import Connection, Row

from .. import dates, errors
from ..tables import (
    CLOSED_STAGES,
    STAGE_PROBABILITY,
    STAGES,
    contacts,
    deal_stage_changes,
    deals,
    organizations,
)
from .records import deal_out, get_deal


def next_position(conn: Connection, stage: str) -> int:
    current = conn.execute(
        select(func.max(deals.c.position)).where(deals.c.stage == stage)
    ).scalar_one_or_none()
    return 0 if current is None else int(current) + 1


def _ids_in_stage(conn: Connection, stage: str) -> list[int]:
    return list(
        conn.execute(
            select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
        ).scalars()
    )


def renumber(conn: Connection, stage: str) -> None:
    """Rewrite a column's positions as 0..n-1 in their current order."""
    for index, deal_id in enumerate(_ids_in_stage(conn, stage)):
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id, deals.c.position != index)
            .values(position=index)
        )


def write_change(
    conn: Connection, deal_id: int, from_stage: str | None, to_stage: str
) -> None:
    conn.execute(
        insert(deal_stage_changes).values(
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            changed_at=dates.now_stamp(),
        )
    )


def _require_contact(conn: Connection, contact_id: int) -> Row:
    row = conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
    if row is None:
        raise errors.validation({"main_contact_id": "Choose a main contact."})
    return row


def _require_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    row = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if row is None:
        raise errors.validation({"organization_id": "That organization no longer exists."})


def _apply_stage(
    conn: Connection, deal_id: int, old_stage: str, new_stage: str
) -> dict[str, Any]:
    """Rules that fire on a real stage change (R5.3, R5.4, R6.5)."""
    changes: dict[str, Any] = {
        "stage": new_stage,
        "probability": STAGE_PROBABILITY[new_stage],
    }
    if new_stage in CLOSED_STAGES:
        changes["close_date"] = dates.today().isoformat()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes))
    write_change(conn, deal_id, old_stage, new_stage)
    return changes


def create_deal(conn: Connection, data: dict[str, Any]) -> dict:
    _require_contact(conn, data["main_contact_id"])
    _require_organization(conn, data.get("organization_id"))
    stage = data["stage"]
    close_date = data["close_date"]
    # R5.3: a new deal takes the stage's probability; a typed value is ignored.
    probability = STAGE_PROBABILITY[stage]
    if stage in CLOSED_STAGES:
        close_date = dates.today().isoformat()

    conn.execute(
        update(deals)
        .where(deals.c.stage == stage, deals.c.position >= 0)
        .values(position=deals.c.position + 1)
    )
    stamp = dates.now_stamp()
    result = conn.execute(
        insert(deals).values(
            name=data["name"],
            organization_id=data.get("organization_id"),
            main_contact_id=data["main_contact_id"],
            stage=stage,
            value_cents=data["value_cents"],
            probability=probability,
            close_date=close_date,
            position=0,
            created_at=stamp,
            updated_at=stamp,
        )
    )
    deal_id = int(result.inserted_primary_key[0])
    write_change(conn, deal_id, None, stage)
    renumber(conn, stage)
    row = get_deal(conn, deal_id)
    assert row is not None
    return deal_out(row)


def update_deal(conn: Connection, deal_id: int, data: dict[str, Any]) -> dict:
    row = get_deal(conn, deal_id)
    if row is None:
        raise errors.not_found("Deal")

    values: dict[str, Any] = {}
    for field in ("name", "organization_id", "value_cents", "probability", "close_date"):
        if field in data:
            values[field] = data[field]
    if "main_contact_id" in data:
        _require_contact(conn, data["main_contact_id"])
        values["main_contact_id"] = data["main_contact_id"]
    if "organization_id" in data:
        _require_organization(conn, data["organization_id"])

    new_stage = data.get("stage")
    stage_changed = new_stage is not None and new_stage != row.stage
    if stage_changed:
        assert new_stage is not None
        values.pop("probability", None)
        # R5.4: only a move into Won or Lost forces today's date. A close date
        # edited in the same patch survives an open-stage move.
        if new_stage in CLOSED_STAGES:
            values.pop("close_date", None)
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(stage=new_stage, position=0)
        )
        _apply_stage(conn, deal_id, row.stage, new_stage)
        conn.execute(
            update(deals)
            .where(deals.c.stage == new_stage, deals.c.id != deal_id, deals.c.position >= 0)
            .values(position=deals.c.position + 1)
        )
        renumber(conn, row.stage)
        renumber(conn, new_stage)

    if values:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(updated_at=dates.now_stamp())
    )
    updated = get_deal(conn, deal_id)
    assert updated is not None
    return deal_out(updated)


def move_deal(conn: Connection, deal_id: int, target_stage: str, index: int) -> dict:
    row = get_deal(conn, deal_id)
    if row is None:
        raise errors.not_found("Deal")
    target_stage = target_stage if target_stage in STAGES else row.stage

    old_ids = _ids_in_stage(conn, row.stage)
    target_ids = _ids_in_stage(conn, target_stage)
    staying = target_stage == row.stage

    if staying:
        if index == row.position:
            return deal_out(row)
        order = [deal_id_value for deal_id_value in old_ids if deal_id_value != deal_id]
        order.insert(min(index, len(order)), deal_id)
        for position, value in enumerate(order):
            conn.execute(
                update(deals)
                .where(deals.c.id == value, deals.c.position != position)
                .values(position=position)
            )
        updated = get_deal(conn, deal_id)
        assert updated is not None
        return deal_out(updated)

    order = [value for value in target_ids if value != deal_id]
    order.insert(min(index, len(order)), deal_id)
    for position, value in enumerate(order):
        conn.execute(
            update(deals)
            .where(deals.c.id == value, deals.c.position != position)
            .values(position=position)
        )
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(stage=target_stage)
    )
    _apply_stage(conn, deal_id, row.stage, target_stage)
    renumber(conn, row.stage)
    renumber(conn, target_stage)
    updated = get_deal(conn, deal_id)
    assert updated is not None
    return deal_out(updated)


def open_totals(conn: Connection) -> dict[str, int]:
    row = conn.execute(
        select(
            func.count(),
            func.coalesce(func.sum(deals.c.value_cents), 0),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0),
        ).where(deals.c.stage.not_in(CLOSED_STAGES))
    ).one()
    return {
        "open_count": int(row[0]),
        "open_pipeline_cents": int(row[1]),
        "open_expected_cents": round(int(row[2]) / 100),
    }


def column_totals(conn: Connection, stage: str) -> dict[str, int]:
    row = conn.execute(
        select(
            func.count(),
            func.coalesce(func.sum(deals.c.value_cents), 0),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0),
        ).where(deals.c.stage == stage)
    ).one()
    expected = 0 if stage in CLOSED_STAGES else round(int(row[2]) / 100)
    return {
        "count": int(row[0]),
        "value_cents": int(row[1]),
        "expected_cents": expected,
    }
