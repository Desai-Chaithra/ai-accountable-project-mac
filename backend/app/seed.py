"""Sample data, generated relative to the day the database is seeded.

The same function is used by startup (empty database) and by `npm run seed`.
Dates are offsets from today, so the dashboard always shows a live-looking
twelve months, a few late deals and follow-ups that are due and overdue.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import delete, insert, select
from sqlalchemy.engine import Connection

from . import dates
from .db import connect, create_schema, get_engine
from .tables import (
    STAGE_PROBABILITY,
    activities,
    contacts,
    deal_stage_changes,
    deals,
    metadata,
    organizations,
)

STAGE_ORDER = ("new", "qualified", "proposal", "negotiation", "won", "lost")

# (id, name, website, industry, notes)
ORGANIZATIONS = [
    (1, "Northwind Retail", "northwind.example", "Retail", None),
    (2, "Helix Manufacturing", "helix.example", "Manufacturing", None),
    (
        3,
        "Blue Harbor Finance",
        "blueharbor.example",
        "Finance",
        "Long procurement cycle. Budget unlocks in Q1.",
    ),
    (4, "Calder Health", "calder.example", "Healthcare", None),
    (5, "Solstice Technology", "solstice.example", "Technology", None),
    (6, "Vantage Logistics", "vantage.example", "Logistics", None),
    (7, "Meridian Legal", "meridian.example", "Professional services", None),
    (8, "Cedar & Co", "cedar.example", "Retail", None),
    (9, "Aurora Biosciences", "aurora.example", "Healthcare", None),
    (10, "Summit Energy", "summit.example", "Energy", None),
    (11, "Kestrel Media", "kestrel.example", "Media", None),
    (
        12,
        "Orchard Foods",
        "orchard.example",
        "Food & beverage",
        "Uses a competitor today. Renewal decision comes up in spring.",
    ),
]

# (id, name, job_title, organization_id, status, email, phone)
CONTACTS = [
    (1, "Priya Nair", "VP Operations", 1, "customer", "priya@northwind.example", "(415) 555-0134"),
    (2, "Tom Becker", "Plant Director", 2, "qualified", "tom.becker@helix.example", "(312) 555-0177"),
    (3, "Ana Ruiz", "CFO", 3, "customer", "ana.ruiz@blueharbor.example", "(646) 555-0119"),
    (4, "Dr. Lena Ortiz", "Chief Medical Officer", 4, "qualified", "lena.ortiz@calder.example", "(617) 555-0142"),
    (5, "Grace Kim", "Head of Digital", 5, "customer", "grace.kim@solstice.example", "(206) 555-0168"),
    (6, "Marcus Bell", "Security Lead", 6, "qualified", "marcus.bell@vantage.example", "(469) 555-0121"),
    (7, "Evan Ross", "Procurement Manager", 7, "lead", "evan.ross@meridian.example", "(212) 555-0188"),
    (8, "Sofia Marin", "Store Director", 8, "lead", "sofia.marin@cedar.example", "(503) 555-0155"),
    (9, "Noah Patel", "CTO", 1, "qualified", "noah.patel@northwind.example", "(415) 555-0190"),
    (10, "Hannah Weiss", "Finance Director", 2, "lead", "hannah.weiss@helix.example", "(312) 555-0102"),
    (11, "Daniel Cho", "Head of IT", 5, "qualified", "daniel.cho@solstice.example", "(206) 555-0143"),
    (12, "Amara Okono", "Operations Manager", 6, "customer", "amara.okono@vantage.example", "(469) 555-0137"),
    (13, "Lucia Ferreira", "Controller", 3, "qualified", "lucia.ferreira@blueharbor.example", "(646) 555-0164"),
    (14, "Peter Lindqvist", "Facilities Director", 4, "lead", "peter.lindqvist@calder.example", "(617) 555-0179"),
    (15, "Rina Takahashi", "Marketing Director", 11, "lead", "rina.takahashi@kestrel.example", "(323) 555-0118"),
    (16, "Omar Haddad", "Supply Chain Lead", 2, "qualified", "omar.haddad@helix.example", "(312) 555-0196"),
    (17, "Clara Bergman", "General Counsel", 7, "customer", "clara.bergman@meridian.example", "(212) 555-0111"),
    (18, "Victor Osei", "IT Manager", 10, "qualified", "victor.osei@summit.example", "(713) 555-0182"),
    (19, "Meera Shah", "Product Lead", 9, "lead", "meera.shah@aurora.example", "(858) 555-0125"),
    (20, "Julian Roth", "Data Protection Officer", 3, "lead", "julian.roth@blueharbor.example", "(646) 555-0193"),
    (21, "Ella Nguyen", "Store Manager", 8, "lead", "ella.nguyen@cedar.example", "(503) 555-0170"),
    (22, "Samuel Adeyemi", "Head of Revenue", 11, "qualified", "samuel.adeyemi@kestrel.example", "(323) 555-0149"),
    (23, "Nina Petrova", "Quality Manager", 12, "customer", "nina.petrova@orchard.example", "(414) 555-0158"),
    (24, "Lucas Meyer", "Interim CFO", 1, "qualified", "lucas.meyer@northwind.example", "(415) 555-0117"),
    (25, "Theo Martin", "Independent consultant", None, "lead", "theo.martin@example.com", "(917) 555-0106"),
    (26, "Wade Collins", "Advisor", None, "qualified", "wade.collins@example.com", "(917) 555-0129"),
]

# (id, name, organization_id, main_contact_id, stage, value, close_offset, created_offset)
DEALS = [
    (1, "CRM rollout", 1, 1, "won", 100000, -10, -150),
    (2, "Cloud migration", 5, 5, "won", 88000, -35, -190),
    (3, "Website rebuild", 1, 9, "won", 72000, -70, -230),
    (4, "Analytics platform", 3, 3, "won", 64000, -120, -280),
    (5, "Security assessment", 6, 6, "won", 18500, -160, -300),
    (6, "ERP implementation", 2, 2, "won", 118000, -200, -360),
    (7, "Patient portal", 4, 4, "won", 54000, -240, -400),
    (8, "Compliance review", 7, 17, "won", 32000, -305, -430),
    (9, "Payroll integration", 3, 13, "lost", 36000, -30, -170),
    (10, "Field service app", 2, 16, "lost", 48000, -100, -260),
    (11, "Warehouse audit", 6, 12, "lost", 22000, -250, -330),
    (12, "Data warehouse pilot", 2, 2, "qualified", 72000, 12, -40),
    (13, "Support retainer", 3, 3, "new", 24000, 20, -12),
    (14, "ERP discovery", 4, 4, "qualified", 65000, 25, -30),
    (15, "Mobile app phase 2", 1, 1, "proposal", 54000, 18, -55),
    (16, "Commerce replatform", 5, 5, "proposal", 96000, 40, -70),
    (17, "Analytics rollout", 3, 3, "proposal", 42000, 30, -48),
    (18, "Enterprise licence", 6, 6, "negotiation", 120000, 15, -85),
    (19, "Managed services", 4, 4, "negotiation", 84000, 22, -95),
    (20, "Partner portal", 5, 11, "negotiation", 58000, 35, -60),
    (21, "Store website rebuild", 8, 8, "new", 18000, -3, -20),
    (22, "Inventory sync", 12, 23, "qualified", 36000, 50, -25),
    (23, "Route optimisation", 6, 12, "proposal", 47000, 55, -66),
    (24, "Marketing automation", 11, 15, "new", 28000, -8, -18),
    (25, "Data governance", 3, 20, "qualified", 75000, 65, -35),
    (26, "Energy dashboard", 10, 18, "new", 52000, -21, -28),
    (27, "Lab LIMS upgrade", 9, 19, "proposal", 88000, 80, -58),
    (28, "Contract review", 7, 7, "new", 15000, 90, -9),
    (29, "CRM extension", None, 26, "qualified", 30000, 100, -33),
    (30, "Loyalty programme", 8, 21, "proposal", 26000, 110, -45),
    (31, "Renewal", 11, 22, "negotiation", 64000, 130, -75),
    (32, "Facilities audit", 4, 14, "new", 21000, 150, -15),
]

# (id, type, owner_kind, owner_id, description, occurred_offset, follow_up_offset, done)
ACTIVITIES = [
    (1, "call", "contact", 1, "Called about rollout dates for the new stores", -1, 3, 0),
    (2, "note", "deal", 15, "Signed off the scope for phase 2", -1, None, 0),
    (3, "email", "deal", 16, "Sent revised proposal with the new timeline", -2, 5, 0),
    (4, "note", "deal", 14, "Budget approved for Q1", -3, None, 0),
    (5, "call", "contact", 6, "Security questions answered", -6, -2, 0),
    (6, "email", "contact", 5, "Contract redlines returned", -7, None, 0),
    (7, "note", "contact", 2, "Intro call, exploring options", -8, None, 0),
    (8, "call", "deal", 18, "Walked through the licence tiers", -9, 12, 0),
    (9, "email", "deal", 19, "Sent the managed services summary", -10, -4, 0),
    (10, "note", "contact", 3, "Prefers a single invoice per quarter", -11, None, 0),
    (11, "call", "contact", 12, "Checked in on the warehouse audit", -12, -10, 1),
    (12, "email", "deal", 12, "Shared the pilot success criteria", -13, -11, 1),
    (13, "note", "contact", 13, "Moved to a new role in January", -14, None, 0),
    (14, "call", "deal", 20, "Demo of the partner portal", -15, 20, 0),
    (15, "note", "contact", 4, "Wants a clinical safety review first", -16, None, 0),
    (16, "email", "deal", 13, "Follow-up after the intro call", -17, -15, 1),
    (17, "call", "contact", 9, "Discussed the data warehouse pilot", -18, None, 0),
    (18, "note", "deal", 17, "Two stakeholders still undecided", -19, 16, 0),
    (19, "email", "contact", 7, "Sent pricing for the contract review", -20, None, 0),
    (20, "note", "contact", 17, "Legal is comfortable with the terms", -21, -19, 1),
    (21, "call", "deal", 22, "Inventory sync requirements call", -22, 25, 0),
    (22, "email", "deal", 23, "Route optimisation workshop notes", -23, None, 0),
    (23, "note", "contact", 19, "Lab team wants a six-week pilot", -24, None, 0),
    (24, "call", "deal", 25, "Data governance scoping call", -25, 21, 0),
    (25, "email", "contact", 20, "Sent the data protection questionnaire", -26, -24, 1),
    (26, "note", "deal", 27, "Budget holder is on leave until next month", -27, None, 0),
    (27, "call", "contact", 23, "Renewal conversation, positive", -28, 2, 0),
    (28, "email", "deal", 28, "Contract review intro", -29, None, 0),
    (29, "note", "contact", 21, "Loyalty programme ambitions", -30, -28, 1),
    (30, "call", "deal", 30, "Walked through the loyalty pilot", -31, -9, 0),
    (31, "email", "contact", 15, "Marketing automation follow-up", -32, -30, 1),
    (32, "note", "deal", 31, "Renewal paperwork started", -33, None, 0),
    (33, "call", "contact", 14, "Facilities audit scope", -34, -32, 1),
    (34, "email", "deal", 32, "Sent the audit questionnaire", -35, 14, 0),
    (35, "note", "contact", 18, "Energy dashboard requirements", -36, None, 0),
    (36, "call", "deal", 26, "Dashboard demo for the ops team", -37, -35, 1),
    (37, "email", "contact", 11, "Partner portal access details", -38, -36, 1),
    (38, "note", "deal", 21, "Store team keen on a rebuild", -39, None, 0),
    (39, "call", "contact", 25, "Independent consultant intro", -40, None, 0),
    (40, "note", "contact", 24, "Interim CFO settling in", -41, -39, 1),
]


OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")


def _history(stage: str, created_offset: int, close_offset: int) -> list[tuple[str | None, str, int]]:
    """A plausible path from creation to the current stage.

    Open stages move forward through the open pipeline. Won and Lost finish
    their history from Negotiation, so a Lost deal never passes through Won.
    Closed deals finish their history on their close date. Open deals finish a
    few days ago, so no timeline entry is ever in the future.
    """
    if stage == "new":
        return [(None, "new", created_offset)]
    if stage in ("won", "lost"):
        targets = [*OPEN_STAGES[1:], stage]
    else:
        targets = list(OPEN_STAGES[1 : OPEN_STAGES.index(stage) + 1])
    end_offset = close_offset if stage in ("won", "lost") else min(-2, created_offset + 1)
    path: list[tuple[str | None, str, int]] = [(None, "new", created_offset)]
    span = end_offset - created_offset
    previous = "new"
    for index, target in enumerate(targets, start=1):
        offset = created_offset + round(span * index / len(targets))
        path.append((previous, target, offset))
        previous = target
    return path


def build_rows(day: date | None = None) -> dict[str, list[dict]]:
    base = day or dates.today()
    stamp = dates.stamp_on(base)

    org_rows = [
        {
            "id": org_id,
            "name": name,
            "website": website,
            "industry": industry,
            "notes": notes,
            "created_at": stamp,
            "updated_at": stamp,
        }
        for org_id, name, website, industry, notes in ORGANIZATIONS
    ]

    contact_rows = [
        {
            "id": contact_id,
            "name": name,
            "job_title": title,
            "organization_id": org_id,
            "status": status,
            "email": email,
            "phone": phone,
            "created_at": stamp,
            "updated_at": stamp,
        }
        for contact_id, name, title, org_id, status, email, phone in CONTACTS
    ]

    positions: dict[str, int] = {}
    deal_rows = []
    for deal_id, name, org_id, contact_id, stage, value, close_offset, created_offset in DEALS:
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        close = base + timedelta(days=close_offset)
        created = dates.stamp_on(base + timedelta(days=created_offset))
        deal_rows.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": org_id,
                "main_contact_id": contact_id,
                "stage": stage,
                "value_cents": value * 100,
                "probability": STAGE_PROBABILITY[stage],
                "close_date": close.isoformat(),
                "position": position,
                "created_at": created,
                "updated_at": created,
            }
        )

    change_rows = []
    change_id = 1
    for deal_id, _name, _org, _contact, stage, _value, close_offset, created_offset in DEALS:
        for from_stage, to_stage, offset in _history(stage, created_offset, close_offset):
            change_rows.append(
                {
                    "id": change_id,
                    "deal_id": deal_id,
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": dates.stamp_on(base + timedelta(days=offset)),
                }
            )
            change_id += 1

    activity_rows = []
    for activity_id, kind, owner_kind, owner_id, text, offset, follow_up, done in ACTIVITIES:
        day_used = base + timedelta(days=offset)
        activity_rows.append(
            {
                "id": activity_id,
                "type": kind,
                "contact_id": owner_id if owner_kind == "contact" else None,
                "deal_id": owner_id if owner_kind == "deal" else None,
                "description": text,
                "occurred_on": day_used.isoformat(),
                "follow_up_on": (base + timedelta(days=follow_up)).isoformat()
                if follow_up is not None
                else None,
                "follow_up_done": done,
                "created_at": dates.stamp_on(day_used),
                "updated_at": dates.stamp_on(day_used),
            }
        )

    return {
        "organizations": org_rows,
        "contacts": contact_rows,
        "deals": deal_rows,
        "deal_stage_changes": change_rows,
        "activities": activity_rows,
    }


def seed(connection: Connection, day: date | None = None) -> dict[str, int]:
    rows = build_rows(day)
    for table in (activities, deal_stage_changes, deals, contacts, organizations):
        connection.execute(delete(table))
    for name, table in (
        ("organizations", organizations),
        ("contacts", contacts),
        ("deals", deals),
        ("deal_stage_changes", deal_stage_changes),
        ("activities", activities),
    ):
        connection.execute(insert(table), rows[name])
    return {name: len(values) for name, values in rows.items()}


def reseed(day: date | None = None) -> dict[str, int]:
    """Drop, recreate and reload. Used by `npm run seed` and by tests."""
    metadata.drop_all(get_engine())
    create_schema()
    with connect() as connection:
        with connection.begin():
            return seed(connection, day)


def counts() -> dict[str, int]:
    with connect() as connection:
        return {
            table.name: len(connection.execute(select(table)).all())
            for table in (organizations, contacts, deals, activities, deal_stage_changes)
        }


def main() -> None:
    result = reseed()
    print("Accountable sample data loaded:")
    for name in ("organizations", "contacts", "deals", "activities", "deal_stage_changes"):
        print(f"  {name}: {result[name]}")
    print("Dates are relative to today, so the dashboard looks live.")


if __name__ == "__main__":
    main()
