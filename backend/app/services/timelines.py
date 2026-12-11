"""Timelines: activities and stage changes as one ordered list.

A contact's timeline also includes stage changes on deals where they are the
main contact. Ties break by creation time, newest first.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import Integer, Text, case, func, literal, select, union_all
from sqlalchemy.engine import Connection

from .. import dates
from ..tables import activities, contacts, deal_stage_changes, deals, organizations

STAGE_WORDS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}


def _activity_branch():
    owner_contact = contacts.alias("a_owner_contact")
    owner_deal = deals.alias("a_owner_deal")
    contact_org = organizations.alias("a_contact_org")
    deal_org = organizations.alias("a_deal_org")
    return (
        select(
            literal("activity").label("kind"),
            activities.c.id.label("id"),
            activities.c.type.label("type"),
            activities.c.description.label("text"),
            literal(None, Text).label("from_stage"),
            literal(None, Text).label("to_stage"),
            activities.c.occurred_on.label("occurred_on"),
            activities.c.created_at.label("stamp"),
            case(
                (activities.c.contact_id.is_not(None), literal("contact")),
                else_=literal("deal"),
            ).label("record_type"),
            func.coalesce(activities.c.contact_id, activities.c.deal_id).label("record_id"),
            func.coalesce(owner_contact.c.name, owner_deal.c.name).label("record_name"),
            func.coalesce(contact_org.c.name, deal_org.c.name).label("context"),
            activities.c.follow_up_on.label("follow_up_on"),
            activities.c.follow_up_done.label("follow_up_done"),
            activities.c.contact_id.label("contact_id"),
            activities.c.deal_id.label("deal_id"),
        )
        .select_from(
            activities.outerjoin(
                owner_contact, owner_contact.c.id == activities.c.contact_id
            )
            .outerjoin(owner_deal, owner_deal.c.id == activities.c.deal_id)
            .outerjoin(contact_org, contact_org.c.id == owner_contact.c.organization_id)
            .outerjoin(deal_org, deal_org.c.id == owner_deal.c.organization_id)
        )
    )


def _stage_branch():
    owner_deal = deals.alias("s_deal")
    deal_org = organizations.alias("s_org")
    return (
        select(
            literal("stage").label("kind"),
            deal_stage_changes.c.id.label("id"),
            literal("stage").label("type"),
            literal(None, Text).label("text"),
            deal_stage_changes.c.from_stage.label("from_stage"),
            deal_stage_changes.c.to_stage.label("to_stage"),
            func.substr(deal_stage_changes.c.changed_at, 1, 10).label("occurred_on"),
            deal_stage_changes.c.changed_at.label("stamp"),
            literal("deal").label("record_type"),
            deal_stage_changes.c.deal_id.label("record_id"),
            owner_deal.c.name.label("record_name"),
            deal_org.c.name.label("context"),
            literal(None).label("follow_up_on"),
            literal(0).label("follow_up_done"),
            literal(None, Integer).label("contact_id"),
            deal_stage_changes.c.deal_id.label("deal_id"),
        )
        .select_from(
            deal_stage_changes.join(
                owner_deal, owner_deal.c.id == deal_stage_changes.c.deal_id
            ).outerjoin(deal_org, deal_org.c.id == owner_deal.c.organization_id)
        )
    )


def _event(row) -> dict:
    if row.kind == "stage":
        if row.from_stage is None:
            text = f"Moved to {STAGE_WORDS[row.to_stage]}"
        else:
            text = f"Moved from {STAGE_WORDS[row.from_stage]} to {STAGE_WORDS[row.to_stage]}"
    else:
        text = row.text
    return {
        "kind": row.kind,
        "id": row.id,
        "type": row.type,
        "text": text,
        "record_type": row.record_type,
        "record_id": row.record_id,
        "record_name": row.record_name,
        "context": row.context,
        "occurred_on": row.occurred_on,
        "follow_up_on": row.follow_up_on,
        "follow_up_done": bool(row.follow_up_done),
        "editable": row.kind == "activity",
    }


def events(
    conn: Connection,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    limit: int | None = None,
) -> list[dict]:
    activity = _activity_branch()
    stage = _stage_branch()
    if contact_id is not None:
        activity = activity.where(activities.c.contact_id == contact_id)
        owned_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
        stage = stage.where(stage.selected_columns.record_id.in_(owned_deals))
    if deal_id is not None:
        activity = activity.where(activities.c.deal_id == deal_id)
        stage = stage.where(stage.selected_columns.record_id == deal_id)

    combined = union_all(activity, stage).subquery()
    statement = select(combined).order_by(
        combined.c.occurred_on.desc(), combined.c.stamp.desc(), combined.c.id.desc()
    )
    if limit is not None:
        statement = statement.limit(limit)
    return [_event(row) for row in conn.execute(statement).all()]


def follow_up_groups(conn: Connection) -> dict[str, list[dict]]:
    rows = conn.execute(
        _follow_up_select().order_by(activities.c.follow_up_on, activities.c.id)
    ).all()
    today = dates.today()
    horizon = today + timedelta(days=7)
    overdue: list[dict] = []
    upcoming: list[dict] = []
    for row in rows:
        item = {
            "id": row.id,
            "description": row.description,
            "record_type": row.record_type,
            "record_id": row.record_id,
            "record_name": row.record_name,
            "due_on": row.follow_up_on,
            "overdue": row.follow_up_on < today.isoformat(),
        }
        due = date.fromisoformat(row.follow_up_on)
        if due < today:
            overdue.append(item)
        elif due <= horizon:
            upcoming.append(item)
    return {"overdue": overdue, "upcoming": upcoming}


def _follow_up_select():
    owner_contact = contacts.alias("f_contact")
    owner_deal = deals.alias("f_deal")
    return (
        select(
            activities.c.id,
            activities.c.description,
            activities.c.follow_up_on,
            case(
                (activities.c.contact_id.is_not(None), literal("contact")),
                else_=literal("deal"),
            ).label("record_type"),
            func.coalesce(activities.c.contact_id, activities.c.deal_id).label("record_id"),
            func.coalesce(owner_contact.c.name, owner_deal.c.name).label("record_name"),
        )
        .select_from(
            activities.outerjoin(owner_contact, owner_contact.c.id == activities.c.contact_id)
            .outerjoin(owner_deal, owner_deal.c.id == activities.c.deal_id)
        )
        .where(activities.c.follow_up_on.is_not(None), activities.c.follow_up_done == 0)
    )
