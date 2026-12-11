"""FastAPI app: schema, first-run seed, routers and one error shape."""

from __future__ import annotations

import logging
import traceback
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import errors
from .db import connect, create_schema, has_data
from .seed import seed

logger = logging.getLogger("accountable")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    create_schema()
    if not has_data():
        with connect() as connection, connection.begin():
            seed(connection)
    yield


app = FastAPI(title="Accountable API", version="0.1.0", lifespan=lifespan)


@app.exception_handler(errors.ApiError)
async def handle_api_error(_request: Request, exc: errors.ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content=errors.body(exc))


@app.exception_handler(RequestValidationError)
async def handle_validation_error(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    fields: dict[str, str] = {}
    for item in exc.errors():
        location = [str(part) for part in item["loc"] if part not in ("body", "query", "path")]
        name = location[-1] if location else "request"
        fields.setdefault(name, item["msg"].removeprefix("Value error, "))
    error = errors.ApiError(
        "validation_error", "Check the highlighted fields.", fields=fields
    )
    return JSONResponse(status_code=422, content=errors.body(error))


@app.exception_handler(Exception)
async def handle_unexpected(_request: Request, exc: Exception) -> JSONResponse:
    logger.error("unhandled error: %s\n%s", exc, traceback.format_exc())
    error = errors.ApiError("server_error", "Something went wrong. Nothing was saved.")
    return JSONResponse(status_code=500, content=errors.body(error))


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


from .routers import (  # noqa: E402
    activities,
    contacts,
    dashboard,
    deals,
    options,
    organizations,
    pipeline,
)

app.include_router(dashboard.router, prefix="/api")
app.include_router(pipeline.router, prefix="/api")
app.include_router(organizations.router, prefix="/api")
app.include_router(contacts.router, prefix="/api")
app.include_router(deals.router, prefix="/api")
app.include_router(activities.router, prefix="/api")
app.include_router(options.router, prefix="/api")
