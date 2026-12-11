"""The one place that knows what "today" is, plus the 12-month window.

Every date rule in Accountable goes through here so a test can freeze the
clock, and so lateness, the dashboard window and the seed all agree.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta

_override: date | None = None


def set_today(day: date | None) -> None:
    """Freeze (or unfreeze) today. Used by the seed and by tests."""
    global _override
    _override = day


def today() -> date:
    return _override or date.today()


def iso(day: date) -> str:
    return day.isoformat()


def parse(value: str) -> date:
    return date.fromisoformat(value)


def shift(days: int) -> date:
    return today() + timedelta(days=days)


def month_start(day: date) -> date:
    return day.replace(day=1)


def add_months(day: date, count: int) -> date:
    """Move a month-start date by whole months, staying on day 1."""
    index = day.year * 12 + (day.month - 1) + count
    return date(index // 12, index % 12 + 1, 1)


def month_window(day: date | None = None) -> list[date]:
    """The current month plus the 11 before it, oldest first."""
    current = month_start(day or today())
    return [add_months(current, -offset) for offset in range(11, -1, -1)]


def month_key(value: str) -> str:
    """`2026-12-04` -> `2026-12`."""
    return value[:7]


def is_late(close_date: str, stage: str, day: date | None = None) -> bool:
    if stage in ("won", "lost"):
        return False
    return close_date < (day or today()).isoformat()


def now_stamp() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def stamp_on(day: date, hour: int = 12) -> str:
    """A stable timestamp on a given day, used by the seed."""
    return datetime(day.year, day.month, day.day, hour, 0, 0).isoformat()
