from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.engine import Connection

from ..db import get_connection
from ..schemas import Dashboard
from ..services import dashboard as dashboard_service

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard(connection: Connection = Depends(get_connection)) -> dict:
    return dashboard_service.summary(connection)
