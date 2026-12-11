"""Row → response mapping, kept in one place so every endpoint agrees.

`organization_name` is `None` for records with no organization; the client
renders "No organization".
"""

from __future__ import annotations

from sqlalchemy import Column, Select, func, select
from sqlalchemy.engine import Connection, Row

from .. import dates
from ..tables import contacts, deals, organizations

org_alias = organizations.alias("org")
contact_alias = contacts.alias("contact")

CONTACT_COUNT = (
    select(func.count())
    .select_from(contacts)
    .where(contacts.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)
DEAL_COUNT = (
    select(func.count())
    .select_from(deals)
    .where(deals.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)


def organization_select() -> Select:
    return select(
        organizations.c.id,
        organizations.c.name,
        organizations.c.website,
        organizations.c.industry,
        organizations.c.notes,
        CONTACT_COUNT.label("contact_count"),
        DEAL_COUNT.label("deal_count"),
    )


def contact_select() -> Select:
    return (
        select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            contacts.c.organization_id,
            contacts.c.status,
            org_alias.c.name.label("organization_name"),
        )
        .select_from(
            contacts.join(org_alias, contacts.c.organization_id == org_alias.c.id, isouter=True)
        )
    )


def deal_select() -> Select:
    return (
        select(
            deals.c.id,
            deals.c.name,
            deals.c.organization_id,
            deals.c.main_contact_id,
            deals.c.stage,
            deals.c.value_cents,
            deals.c.probability,
            deals.c.close_date,
            deals.c.position,
            org_alias.c.name.label("organization_name"),
            contact_alias.c.name.label("main_contact_name"),
        )
        .select_from(
            deals.join(org_alias, deals.c.organization_id == org_alias.c.id, isouter=True).join(
                contact_alias, deals.c.main_contact_id == contact_alias.c.id
            )
        )
    )


def organization_out(row: Row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "notes": row.notes,
        "contact_count": row.contact_count,
        "deal_count": row.deal_count,
    }


def contact_out(row: Row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "status": row.status,
    }


def deal_out(row: Row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "organization_id": row.organization_id,
        "organization_name": row.organization_name,
        "main_contact_id": row.main_contact_id,
        "main_contact_name": row.main_contact_name,
        "stage": row.stage,
        "value_cents": row.value_cents,
        "probability": row.probability,
        "close_date": row.close_date,
        "position": row.position,
        "late": dates.is_late(row.close_date, row.stage),
    }


def get_organization(conn: Connection, org_id: int) -> Row | None:
    return conn.execute(organization_select().where(organizations.c.id == org_id)).first()


def get_contact(conn: Connection, contact_id: int) -> Row | None:
    return conn.execute(contact_select().where(contacts.c.id == contact_id)).first()


def get_deal(conn: Connection, deal_id: int) -> Row | None:
    return conn.execute(deal_select().where(deals.c.id == deal_id)).first()


def sortable(*pairs: tuple[str, Column]) -> dict[str, Column]:
    return dict(pairs)
