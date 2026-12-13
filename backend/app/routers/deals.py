from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import case, delete
from sqlalchemy.engine import Connection

from .. import errors
from ..db import get_connection
from ..schemas import (
    DealDelete,
    DealDetail,
    DealIn,
    DealList,
    DealMove,
    DealMoveResult,
    DealOut,
    DealPatch,
)
from ..services import deals as deal_rules
from ..services import search, timelines
from ..services.records import (
    contact_out,
    deal_out,
    deal_select,
    get_contact,
    get_deal,
    get_organization,
    org_alias,
    organization_out,
)
from ..tables import STAGES, deals

router = APIRouter(tags=["deals"])

STAGE_RANK = case({stage: index for index, stage in enumerate(STAGES)}, value=deals.c.stage)
SORTABLE = {
    "name": deals.c.name,
    "stage": STAGE_RANK,
    "value_cents": deals.c.value_cents,
    "probability": deals.c.probability,
    "close_date": deals.c.close_date,
}


@router.get("/deals", response_model=DealList)
def list_deals(
    q: str | None = None,
    stage: str | None = None,
    sort: str | None = None,
    dir: str = "asc",
    connection: Connection = Depends(get_connection),
) -> dict:
    statement = deal_select()
    statement = search.apply_search(statement, [deals.c.name, org_alias.c.name], q)
    if stage in STAGES:
        statement = statement.where(deals.c.stage == stage)
    statement = search.apply_sort(
        statement,
        sort,
        dir,
        SORTABLE,
        "close_date",
        null_column=deals.c.organization_id,
    )
    rows = connection.execute(statement).all()
    return {"items": [deal_out(row) for row in rows], "total": len(rows)}


@router.post("/deals", response_model=DealOut, status_code=201)
def create_deal(
    payload: DealIn,
    connection: Connection = Depends(get_connection),
) -> dict:
    data = payload.model_dump()
    data["close_date"] = payload.close_date.isoformat()
    created = deal_rules.create_deal(connection, data)
    connection.commit()
    return created


@router.get("/deals/{deal_id}", response_model=DealDetail)
def get_deal_detail(
    deal_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    row = get_deal(connection, deal_id)
    if row is None:
        raise errors.not_found("Deal")
    contact_row = get_contact(connection, row.main_contact_id)
    assert contact_row is not None
    organization = None
    if row.organization_id is not None:
        org_row = get_organization(connection, row.organization_id)
        if org_row is not None:
            organization = organization_out(org_row)
    return {
        "deal": deal_out(row),
        "organization": organization,
        "main_contact": contact_out(contact_row),
        "timeline": timelines.events(connection, deal_id=deal_id),
    }


@router.patch("/deals/{deal_id}", response_model=DealOut)
def update_deal(
    deal_id: int,
    payload: DealPatch,
    connection: Connection = Depends(get_connection),
) -> dict:
    data = payload.model_dump(exclude_unset=True)
    if "close_date" in data and data["close_date"] is not None:
        data["close_date"] = data["close_date"].isoformat()
    updated = deal_rules.update_deal(connection, deal_id, data)
    connection.commit()
    return updated


@router.patch("/deals/{deal_id}/move", response_model=DealMoveResult)
def move_deal(
    deal_id: int,
    payload: DealMove,
    connection: Connection = Depends(get_connection),
) -> dict:
    row = get_deal(connection, deal_id)
    if row is None:
        raise errors.not_found("Deal")
    from_stage = row.stage
    moved = deal_rules.move_deal(connection, deal_id, payload.stage, payload.index)
    # §3.5: return the two affected columns' new totals, not the board totals.
    totals = {
        "from": deal_rules.column_totals(connection, from_stage),
        "to": deal_rules.column_totals(connection, moved["stage"]),
    }
    connection.commit()
    return {"deal": moved, "totals": totals}


@router.delete("/deals/{deal_id}", response_model=DealDelete)
def delete_deal(deal_id: int, connection: Connection = Depends(get_connection)) -> dict:
    if get_deal(connection, deal_id) is None:
        raise errors.not_found("Deal")
    connection.execute(delete(deals).where(deals.c.id == deal_id))
    connection.commit()
    return {"deleted": True}
