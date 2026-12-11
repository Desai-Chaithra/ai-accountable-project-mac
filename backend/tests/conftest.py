"""Shared fixtures. Every test gets its own SQLite file and a frozen clock."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import dates, db, seed  # noqa: E402

TODAY = dates.date(2026, 12, 10)


@pytest.fixture()
def clock():
    dates.set_today(TODAY)
    yield TODAY
    dates.set_today(None)


@pytest.fixture()
def database(tmp_path, monkeypatch):
    path = tmp_path / "accountable-test.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{path.as_posix()}")
    db.reset_engine()
    db.create_schema()
    yield path
    db.reset_engine()


@pytest.fixture()
def seeded(database, clock):
    with db.connect() as connection, connection.begin():
        seed.seed(connection)
    return database


@pytest.fixture()
def client(seeded):
    from app.main import app
    from fastapi.testclient import TestClient

    with TestClient(app) as test_client:
        yield test_client
