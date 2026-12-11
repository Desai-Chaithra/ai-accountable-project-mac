"""Engine, connection scope and schema creation.

`DATABASE_URL` is the only setting the backend has, so it is read here rather
than in a settings module.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.engine import URL, Connection

from .tables import metadata

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "backend" / "data" / "accountable.db"

_engine: Engine | None = None
_engine_source: str | None = None


def database_url() -> URL | str:
    raw = os.environ.get("DATABASE_URL")
    if raw:
        return raw
    return URL.create("sqlite", database=str(DEFAULT_DB))


def _source_key() -> str:
    return os.environ.get("DATABASE_URL") or str(DEFAULT_DB)


def _enable_foreign_keys(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def get_engine() -> Engine:
    global _engine, _engine_source
    source = _source_key()
    if _engine is None or _engine_source != source:
        if _engine is not None:
            _engine.dispose()
        url = database_url()
        if not isinstance(url, str):
            Path(url.database).parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(url, future=True)
        event.listen(_engine, "connect", _enable_foreign_keys)
        _engine_source = source
    return _engine


def reset_engine() -> None:
    """Drop the cached engine so a changed `DATABASE_URL` is picked up."""
    global _engine, _engine_source
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_source = None


def create_schema() -> None:
    metadata.create_all(get_engine())


@contextmanager
def connect() -> Iterator[Connection]:
    with get_engine().connect() as connection:
        yield connection


def get_connection() -> Iterator[Connection]:
    """FastAPI dependency: one connection per request."""
    with connect() as connection:
        yield connection


def has_data() -> bool:
    from sqlalchemy import func, select

    from .tables import organizations

    with connect() as connection:
        count = connection.execute(select(func.count()).select_from(organizations)).scalar_one()
    return count > 0
