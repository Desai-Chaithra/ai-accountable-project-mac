from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Connection

from .. import dates, errors
from ..db import get_connection
from ..schemas import ActivityDelete, ActivityIn, ActivityOut, ActivityPatch
from ..tables import activities, contacts, deals

router = APIRouter(tags=["activities"])


def _out(row) -> dict:
    return {
        "id": row.id,
        "type": row.type,
        "contact_id": row.contact_id,
        "deal_id": row.deal_id,
        "description": row.description,
        "occurred_on": row.occurred_on,
        "follow_up_on": row.follow_up_on,
        "follow_up_done": bool(row.follow_up_done),
    }


def _get(connection: Connection, activity_id: int):
    return connection.execute(
        select(activities).where(activities.c.id == activity_id)
    ).first()


@router.post("/activities", response_model=ActivityOut, status_code=201)
def create_activity(
    payload: ActivityIn,
    connection: Connection = Depends(get_connection),
) -> dict:
    if payload.contact_id is not None:
        exists = connection.execute(
            select(contacts.c.id).where(contacts.c.id == payload.contact_id)
        ).first()
        if exists is None:
            raise errors.validation({"contact_id": "That contact no longer exists."})
    if payload.deal_id is not None:
        exists = connection.execute(
            select(deals.c.id).where(deals.c.id == payload.deal_id)
        ).first()
        if exists is None:
            raise errors.validation({"deal_id": "That deal no longer exists."})

    stamp = dates.now_stamp()
    result = connection.execute(
        insert(activities).values(
            type=payload.type,
            contact_id=payload.contact_id,
            deal_id=payload.deal_id,
            description=payload.description,
            occurred_on=payload.occurred_on.isoformat(),
            follow_up_on=payload.follow_up_on.isoformat() if payload.follow_up_on else None,
            follow_up_done=1 if payload.follow_up_done else 0,
            created_at=stamp,
            updated_at=stamp,
        )
    )
    activity_id = int(result.inserted_primary_key[0])
    connection.commit()
    row = _get(connection, activity_id)
    assert row is not None
    return _out(row)


@router.patch("/activities/{activity_id}", response_model=ActivityOut)
def update_activity(
    activity_id: int,
    payload: ActivityPatch,
    connection: Connection = Depends(get_connection),
) -> dict:
    row = _get(connection, activity_id)
    if row is None:
        raise errors.not_found("Activity")

    data = payload.model_dump(exclude_unset=True)
    values: dict = {}
    for field in ("type", "description"):
        if field in data:
            values[field] = data[field]
    if "occurred_on" in data and data["occurred_on"] is not None:
        values["occurred_on"] = data["occurred_on"].isoformat()

    clearing_follow_up = "follow_up_on" in data and data["follow_up_on"] is None
    if "follow_up_on" in data:
        values["follow_up_on"] = (
            data["follow_up_on"].isoformat() if data["follow_up_on"] else None
        )
    if clearing_follow_up:
        values["follow_up_done"] = 0
    elif data.get("follow_up_done") is not None:
        if row.follow_up_on is None and "follow_up_on" not in data:
            raise errors.validation(
                {"follow_up_done": "Set a follow-up date before marking it done."}
            )
        values["follow_up_done"] = 1 if data["follow_up_done"] else 0
    elif "follow_up_on" in data and data["follow_up_on"] is not None and row.follow_up_on is None:
        values.setdefault("follow_up_done", 0)

    if values:
        values["updated_at"] = dates.now_stamp()
        connection.execute(
            update(activities).where(activities.c.id == activity_id).values(**values)
        )
        connection.commit()
    updated = _get(connection, activity_id)
    assert updated is not None
    return _out(updated)


@router.delete("/activities/{activity_id}", response_model=ActivityDelete)
def delete_activity(
    activity_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    if _get(connection, activity_id) is None:
        raise errors.not_found("Activity")
    connection.execute(delete(activities).where(activities.c.id == activity_id))
    connection.commit()
    return {"deleted": True}
