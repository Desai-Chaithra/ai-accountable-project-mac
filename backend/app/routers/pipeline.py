from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.engine import Connection

from ..db import get_connection
from ..schemas import Pipeline
from ..services import pipeline as pipeline_service

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline(connection: Connection = Depends(get_connection)) -> dict:
    return pipeline_service.board(connection)
