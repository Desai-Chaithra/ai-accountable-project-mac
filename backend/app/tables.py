"""SQLAlchemy Core tables, checks, indexes and foreign keys.

Named `tables.py` so it cannot be confused with `schemas.py`, which holds the
Pydantic request and response models.
"""

from __future__ import annotations

from sqlalchemy import (
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
)

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")

STAGE_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    CheckConstraint("length(trim(name)) between 1 and 200", name="ck_org_name"),
    CheckConstraint("website is null or length(website) <= 300", name="ck_org_website"),
    CheckConstraint("industry is null or length(industry) <= 100", name="ck_org_industry"),
    CheckConstraint("notes is null or length(notes) <= 5000", name="ck_org_notes"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", Text, nullable=False, server_default="lead"),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    CheckConstraint("length(trim(name)) between 1 and 200", name="ck_contact_name"),
    CheckConstraint("status in ('lead','qualified','customer')", name="ck_contact_status"),
    Index("ix_contacts_organization", "organization_id"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column(
        "main_contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("stage", Text, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Text, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    CheckConstraint("length(trim(name)) between 1 and 200", name="ck_deal_name"),
    CheckConstraint(
        "stage in ('new','qualified','proposal','negotiation','won','lost')",
        name="ck_deal_stage",
    ),
    CheckConstraint("value_cents >= 0", name="ck_deal_value"),
    CheckConstraint("probability between 0 and 100", name="ck_deal_probability"),
    CheckConstraint("position >= 0", name="ck_deal_position"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_main_contact", "main_contact_id"),
    Index("ix_deals_organization", "organization_id"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_on", Text, nullable=False),
    Column("follow_up_on", Text),
    Column("follow_up_done", Integer, nullable=False, server_default="0"),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
    CheckConstraint("type in ('note','call','email')", name="ck_activity_type"),
    CheckConstraint(
        "(contact_id is null) <> (deal_id is null)",
        name="ck_activity_one_owner",
    ),
    CheckConstraint("length(trim(description)) between 1 and 2000", name="ck_activity_text"),
    CheckConstraint("follow_up_done in (0,1)", name="ck_activity_done"),
    CheckConstraint(
        "(follow_up_on is null and follow_up_done = 0) or follow_up_on is not null",
        name="ck_activity_follow_up",
    ),
    Index("ix_activities_contact", "contact_id"),
    Index("ix_activities_deal", "deal_id"),
)

deal_stage_changes = Table(
    "deal_stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    Column("from_stage", Text),
    Column("to_stage", Text, nullable=False),
    Column("changed_at", Text, nullable=False),
    CheckConstraint("from_stage is null or from_stage in "
                    "('new','qualified','proposal','negotiation','won','lost')",
                    name="ck_stage_change_from"),
    CheckConstraint("to_stage in ('new','qualified','proposal','negotiation','won','lost')",
                    name="ck_stage_change_to"),
    Index("ix_stage_changes_deal", "deal_id"),
)

TABLES = (organizations, contacts, deals, activities, deal_stage_changes)
