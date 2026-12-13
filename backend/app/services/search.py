"""Shared query helpers: escaped search, sort allowlists, null ordering."""

from __future__ import annotations

from collections.abc import Iterable, Mapping

from sqlalchemy import Column, Select, case, func, or_

from .. import errors

DIRECTIONS = ("asc", "desc")


def escape_like(value: str) -> str:
    """Make user text safe inside a LIKE pattern."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def pattern(value: str) -> str:
    return f"%{escape_like(value.strip().lower())}%"


def apply_search(statement: Select, columns: Iterable[Column], query: str | None) -> Select:
    """Case-insensitive match on any of the given columns, OR'd together."""
    if not query or not query.strip():
        return statement
    needle = pattern(query)
    clauses = [func.lower(column).like(needle, escape="\\") for column in columns]
    return statement.where(or_(*clauses))


def resolve_sort(
    sort: str | None,
    direction: str | None,
    allowlist: Mapping[str, Column],
    default: str,
) -> tuple[str, int]:
    if sort not in (None, "") and sort not in allowlist:
        raise errors.validation({"sort": "Sort by a documented column."})
    key = sort if sort in allowlist else default
    turn = -1 if (direction or "asc").lower() == "desc" else 1
    return key, turn


def apply_sort(
    statement: Select,
    sort: str | None,
    direction: str | None,
    allowlist: Mapping[str, Column],
    default: str,
    null_column: Column | None = None,
) -> Select:
    """Order by an allowlisted column.

    `null_column` marks the column that decides the "No organization" group.
    Sorting by that column puts its nulls last in both directions; sorting by
    anything else keeps them last among rows that otherwise tie, so a status
    sort still reads as one ordered list.
    """
    key, turn = resolve_sort(sort, direction, allowlist, default)
    column = allowlist[key]
    ordered = column.desc() if turn < 0 else column.asc()
    if null_column is None:
        return statement.order_by(ordered, column.asc())

    nulls = case((null_column.is_(None), 1), else_=0)
    if column is null_column:
        return statement.order_by(nulls, ordered)
    return statement.order_by(ordered, nulls, column.asc())


def sort_allowlist(**columns: Column) -> dict[str, Column]:
    return dict(columns)
