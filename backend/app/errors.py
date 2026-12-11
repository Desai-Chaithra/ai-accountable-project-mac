"""One error shape for the whole API.

Every response that is not a success looks like:
{"error": {"code", "message", "fields", "details"}}
"""

from __future__ import annotations

from typing import Any

STATUS_BY_CODE = {
    "validation_error": 422,
    "not_found": 404,
    "contact_in_use": 409,
    "conflict": 409,
    "server_error": 500,
}


class ApiError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        fields: dict[str, str] | None = None,
        details: Any = None,
        status: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.fields = fields
        self.details = details
        self.status = status or STATUS_BY_CODE.get(code, 500)


def not_found(what: str) -> ApiError:
    return ApiError("not_found", f"{what} not found.")


def validation(fields: dict[str, str], message: str = "Check the highlighted fields.") -> ApiError:
    return ApiError("validation_error", message, fields=fields)


def conflict(message: str, details: Any = None) -> ApiError:
    return ApiError("conflict", message, details=details)


def body(error: ApiError) -> dict[str, Any]:
    return {
        "error": {
            "code": error.code,
            "message": error.message,
            "fields": error.fields,
            "details": error.details,
        }
    }
