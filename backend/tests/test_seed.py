"""The sample data looks alive, is internally consistent and is relative to today."""

from __future__ import annotations

from datetime import date, timedelta

from app import db, seed
from app.seed import STAGE_ORDER
from app.tables import (
    activities,
    contacts,
    deal_stage_changes,
    deals,
    organizations,
)
from sqlalchemy import func, select, text


def count(table) -> int:
    with db.connect() as connection:
        return connection.execute(select(func.count()).select_from(table)).scalar_one()


def rows(table, *where, order_by=None):
    statement = select(table)
    if where:
        statement = statement.where(*where)
    if order_by is not None:
        statement = statement.order_by(order_by)
    with db.connect() as connection:
        return connection.execute(statement).all()


def test_counts_match_the_spec(seeded):
    assert count(organizations) == 12
    assert count(contacts) == 26
    assert count(deals) == 32
    assert count(activities) == 40


def test_foreign_keys_are_enforced(seeded):
    with db.connect() as connection:
        assert connection.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def test_two_contacts_and_one_deal_have_no_organization(seeded):
    assert len(rows(contacts, contacts.c.organization_id.is_(None))) == 2
    assert len(rows(deals, deals.c.organization_id.is_(None))) == 1


def test_seed_follow_up_rules(seeded):
    with db.connect() as connection:
        open_follow_ups = connection.execute(
            select(activities.c.follow_up_on, activities.c.follow_up_done).where(
                activities.c.follow_up_on.is_not(None)
            )
        ).all()
    today = date(2026, 12, 10)
    overdue = [
        value
        for value, done in open_follow_ups
        if done == 0 and value < today.isoformat()
    ]
    upcoming = [
        value
        for value, done in open_follow_ups
        if done == 0 and today.isoformat() <= value <= (today + timedelta(days=7)).isoformat()
    ]
    assert len(overdue) == 3
    assert len(upcoming) == 3
    assert any(done == 1 for _, done in open_follow_ups)


def test_deal_stage_spread(seeded):
    with db.connect() as connection:
        stages = connection.execute(select(deals.c.stage)).scalars().all()
        closed_dates = connection.execute(
            select(deals.c.close_date, deals.c.stage).where(deals.c.stage.in_(["won", "lost"]))
        ).all()
    assert stages.count("won") == 8
    assert stages.count("lost") == 3
    assert len(stages) - 11 == 21
    today = date(2026, 12, 10)
    window_start = (today - timedelta(days=365)).isoformat()
    won_dates = [close for close, stage in closed_dates if stage == "won"]
    assert all(close >= window_start for close in won_dates)


def test_three_open_deals_are_late(seeded):
    today = date(2026, 12, 10).isoformat()
    late = rows(
        deals,
        deals.c.close_date < today,
        deals.c.stage.not_in(["won", "lost"]),
    )
    assert len(late) == 3


def test_lost_deals_never_pass_through_won(seeded):
    lost_ids = {
        row.id for row in rows(deals, deals.c.stage == "lost")
    }
    history = rows(
        deal_stage_changes,
        deal_stage_changes.c.deal_id.in_(lost_ids),
        order_by=deal_stage_changes.c.id,
    )
    assert history
    assert all(change.to_stage != "won" for change in history)
    assert all(change.from_stage != "won" for change in history)
    for deal_id in lost_ids:
        final = [c for c in history if c.deal_id == deal_id][-1]
        assert final.to_stage == "lost"
        assert final.from_stage == "negotiation"


def test_positions_are_contiguous_per_stage(seeded):
    for stage in STAGE_ORDER:
        positions = sorted(
            row.position for row in rows(deals, deals.c.stage == stage)
        )
        assert positions == list(range(len(positions))), stage


def test_dates_are_relative_to_today(tmp_path, monkeypatch, clock):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'r.db').as_posix()}")
    db.reset_engine()
    seed.reseed(clock)
    with db.connect() as connection:
        furthest = connection.execute(select(func.max(deals.c.close_date))).scalar_one()
        oldest_won = connection.execute(
            select(func.min(deals.c.close_date)).where(deals.c.stage == "won")
        ).scalar_one()
    assert furthest > clock.isoformat()
    assert oldest_won < clock.isoformat()
    assert date.fromisoformat(furthest) <= clock + timedelta(days=200)
    db.reset_engine()


def test_reseed_replaces_instead_of_appending(seeded):
    first = seed.reseed()
    second = seed.reseed()
    assert first["deals"] == second["deals"] == 32
    assert count(deals) == 32


def test_every_deal_has_a_main_contact(seeded):
    with db.connect() as connection:
        orphans = connection.execute(
            select(deals.c.id).where(
                ~deals.c.main_contact_id.in_(select(contacts.c.id))
            )
        ).all()
    assert orphans == []


def test_boundary_dates_around_today(tmp_path, monkeypatch, clock):
    """The seed is generated from today, so a different clock moves every date."""
    later = clock + timedelta(days=90)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 's.db').as_posix()}")
    db.reset_engine()
    from app import dates

    dates.set_today(later)
    try:
        seed.reseed(later)
        with db.connect() as connection:
            furthest = connection.execute(select(func.max(deals.c.close_date))).scalar_one()
            late = connection.execute(
                select(func.count())
                .select_from(deals)
                .where(deals.c.close_date < later.isoformat(), deals.c.stage.not_in(["won", "lost"]))
            ).scalar_one()
        assert furthest > later.isoformat()
        assert late == 3
    finally:
        dates.set_today(clock)
        db.reset_engine()
