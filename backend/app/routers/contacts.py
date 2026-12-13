from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Connection

from .. import dates, errors
from ..db import get_connection
from ..schemas import (
    ContactDelete,
    ContactDetail,
    ContactIn,
    ContactList,
    ContactOut,
    ContactPatch,
)
from ..services import search, timelines
from ..services.records import (
    contact_out,
    contact_select,
    get_contact,
    get_organization,
    org_alias,
    organization_out,
)
from ..tables import contacts, deals, organizations

router = APIRouter(tags=["contacts"])

SORTABLE = {
    "name": contacts.c.name,
    "status": contacts.c.status,
}


def _require_organization(connection: Connection, org_id: int | None) -> None:
    if org_id is None:
        raise errors.validation({"organization_id": "Choose an organization."})
    row = connection.execute(
        select(organizations.c.id).where(organizations.c.id == org_id)
    ).first()
    if row is None:
        raise errors.validation({"organization_id": "That organization no longer exists."})


@router.get("/contacts", response_model=ContactList)
def list_contacts(
    q: str | None = None,
    status: str | None = None,
    sort: str | None = None,
    dir: str = "asc",
    connection: Connection = Depends(get_connection),
) -> dict:
    statement = contact_select()
    statement = search.apply_search(
        statement,
        [contacts.c.name, org_alias.c.name],
        q,
    )
    if status in ("lead", "qualified", "customer"):
        statement = statement.where(contacts.c.status == status)
    statement = search.apply_sort(
        statement,
        sort,
        dir,
        SORTABLE,
        "name",
        null_column=contacts.c.organization_id,
    )
    rows = connection.execute(statement).all()
    return {"items": [contact_out(row) for row in rows], "total": len(rows)}


@router.post("/contacts", response_model=ContactOut, status_code=201)
def create_contact(
    payload: ContactIn,
    connection: Connection = Depends(get_connection),
) -> dict:
    _require_organization(connection, payload.organization_id)
    stamp = dates.now_stamp()
    result = connection.execute(
        insert(contacts).values(
            name=payload.name,
            email=payload.email,
            phone=payload.phone,
            job_title=payload.job_title,
            organization_id=payload.organization_id,
            status=payload.status,
            created_at=stamp,
            updated_at=stamp,
        )
    )
    contact_id = int(result.inserted_primary_key[0])
    connection.commit()
    row = get_contact(connection, contact_id)
    assert row is not None
    return contact_out(row)


@router.get("/contacts/{contact_id}", response_model=ContactDetail)
def get_contact_detail(
    contact_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    row = get_contact(connection, contact_id)
    if row is None:
        raise errors.not_found("Contact")
    organization = None
    if row.organization_id is not None:
        org_row = get_organization(connection, row.organization_id)
        if org_row is not None:
            organization = organization_out(org_row)
    return {
        "contact": contact_out(row),
        "organization": organization,
        "timeline": timelines.events(connection, contact_id=contact_id),
    }


@router.patch("/contacts/{contact_id}", response_model=ContactOut)
def update_contact(
    contact_id: int,
    payload: ContactPatch,
    connection: Connection = Depends(get_connection),
) -> dict:
    existing = get_contact(connection, contact_id)
    if existing is None:
        raise errors.not_found("Contact")
    values = payload.model_dump(exclude_unset=True)
    # R4.6: a contact saved without an organization is not allowed, even when
    # the patch only edits other fields.
    resulting_org = values.get("organization_id", existing.organization_id)
    _require_organization(connection, resulting_org)
    if values:
        values["updated_at"] = dates.now_stamp()
        connection.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**values)
        )
        connection.commit()
    row = get_contact(connection, contact_id)
    assert row is not None
    return contact_out(row)


@router.delete("/contacts/{contact_id}", response_model=ContactDelete)
def delete_contact(
    contact_id: int, connection: Connection = Depends(get_connection)
) -> dict:
    if get_contact(connection, contact_id) is None:
        raise errors.not_found("Contact")
    blocking = connection.execute(
        select(deals.c.id, deals.c.name)
        .where(deals.c.main_contact_id == contact_id)
        .order_by(deals.c.name)
    ).all()
    if blocking:
        raise errors.ApiError(
            "contact_in_use",
            "This contact is the main contact on "
            f"{len(blocking)} deal{'s' if len(blocking) != 1 else ''}. "
            "Give those deals another contact first.",
            details={"deals": [{"id": row.id, "name": row.name} for row in blocking]},
        )
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))
    connection.commit()
    return {"deleted": True}
