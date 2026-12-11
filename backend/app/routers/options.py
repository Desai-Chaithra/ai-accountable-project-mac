from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.engine import Connection

from ..db import get_connection
from ..schemas import ContactOptions, Options
from ..services.records import org_alias
from ..tables import contacts, organizations

router = APIRouter(tags=["options"])


@router.get("/options/organizations", response_model=Options)
def organization_options(connection: Connection = Depends(get_connection)) -> dict:
    rows = connection.execute(
        select(organizations.c.id, organizations.c.name).order_by(organizations.c.name)
    ).all()
    return {"items": [{"id": row.id, "name": row.name} for row in rows]}


@router.get("/options/contacts", response_model=ContactOptions)
def contact_options(connection: Connection = Depends(get_connection)) -> dict:
    rows = connection.execute(
        select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.organization_id,
            org_alias.c.name.label("organization_name"),
        )
        .select_from(
            contacts.join(org_alias, contacts.c.organization_id == org_alias.c.id, isouter=True)
        )
        .order_by(contacts.c.name)
    ).all()
    return {
        "items": [
            {
                "id": row.id,
                "name": row.name,
                "organization_id": row.organization_id,
                "organization_name": row.organization_name,
            }
            for row in rows
        ]
    }
