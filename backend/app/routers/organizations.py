from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Connection

from .. import dates, errors
from ..db import get_connection
from ..schemas import (
    OrganizationDelete,
    OrganizationDetail,
    OrganizationIn,
    OrganizationList,
    OrganizationOut,
    OrganizationPatch,
)
from ..services import search
from ..services.records import (
    contact_out,
    contact_select,
    deal_out,
    deal_select,
    get_organization,
    organization_out,
    organization_select,
)
from ..tables import contacts, deals, organizations

router = APIRouter(tags=["organizations"])

SORTABLE = {
    "name": organizations.c.name,
    "industry": organizations.c.industry,
}


@router.get("/organizations", response_model=OrganizationList)
def list_organizations(
    q: str | None = None,
    sort: str | None = None,
    dir: str = "asc",
    connection: Connection = Depends(get_connection),
) -> dict:
    statement = organization_select()
    statement = search.apply_search(
        statement,
        [organizations.c.name, organizations.c.industry, organizations.c.website],
        q,
    )
    statement = search.apply_sort(statement, sort, dir, SORTABLE, "name")
    rows = connection.execute(statement).all()
    return {"items": [organization_out(row) for row in rows], "total": len(rows)}


@router.post("/organizations", response_model=OrganizationOut, status_code=201)
def create_organization(
    payload: OrganizationIn,
    connection: Connection = Depends(get_connection),
) -> dict:
    stamp = dates.now_stamp()
    result = connection.execute(
        insert(organizations).values(
            name=payload.name,
            website=payload.website,
            industry=payload.industry,
            notes=payload.notes,
            created_at=stamp,
            updated_at=stamp,
        )
    )
    org_id = int(result.inserted_primary_key[0])
    connection.commit()
    row = get_organization(connection, org_id)
    assert row is not None
    return organization_out(row)


@router.get("/organizations/{org_id}", response_model=OrganizationDetail)
def get_organization_detail(
    org_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    row = get_organization(connection, org_id)
    if row is None:
        raise errors.not_found("Organization")
    contact_rows = connection.execute(
        contact_select()
        .where(contacts.c.organization_id == org_id)
        .order_by(contacts.c.name)
    ).all()
    deal_rows = connection.execute(
        deal_select()
        .where(deals.c.organization_id == org_id)
        .order_by(deals.c.stage, deals.c.position)
    ).all()
    return {
        "organization": organization_out(row),
        "contacts": [contact_out(item) for item in contact_rows],
        "deals": [deal_out(item) for item in deal_rows],
    }


@router.patch("/organizations/{org_id}", response_model=OrganizationOut)
def update_organization(
    org_id: int,
    payload: OrganizationPatch,
    connection: Connection = Depends(get_connection),
) -> dict:
    if get_organization(connection, org_id) is None:
        raise errors.not_found("Organization")
    values = payload.model_dump(exclude_unset=True)
    if values:
        values["updated_at"] = dates.now_stamp()
        connection.execute(
            update(organizations).where(organizations.c.id == org_id).values(**values)
        )
        connection.commit()
    row = get_organization(connection, org_id)
    assert row is not None
    return organization_out(row)


@router.delete("/organizations/{org_id}", response_model=OrganizationDelete)
def delete_organization(
    org_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    if get_organization(connection, org_id) is None:
        raise errors.not_found("Organization")
    contact_ids = connection.execute(
        select(contacts.c.id).where(contacts.c.organization_id == org_id)
    ).all()
    deal_ids = connection.execute(
        select(deals.c.id).where(deals.c.organization_id == org_id)
    ).all()
    connection.execute(delete(organizations).where(organizations.c.id == org_id))
    connection.commit()
    return {"deleted": True, "contacts": len(contact_ids), "deals": len(deal_ids)}
