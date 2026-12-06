"""Every error as application/problem+json with a stable `code` (docs/contracts/http/README.md › Errors; D-205).

Codes and statuses are the contract's (`components/errors.yaml` › ErrorCode); tests/test_errors.py keeps the two lists
equal. SQL commands raise the same codes as P0001 errors (`message` = code); the SQL `detail` goes to the logs only.
A response never carries a stack trace, SQL text or an exception's message.
"""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from typing import Any

import sentry_sdk
import structlog
from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.core.exceptions import RequestDataTooBig, SuspiciousOperation
from django.db import DatabaseError
from django.http import Http404, HttpRequest, HttpResponse
from psycopg_pool import PoolTimeout
from rest_framework import exceptions
from rest_framework.response import Response

from veryheard.core.logging import current_request_id

log = structlog.get_logger(__name__)

ERROR_STATUS: dict[str, int] = {
    "NOT_AUTHENTICATED": 401,
    "AUTH_REQUIRED": 401,
    "ACCOUNT_INACTIVE": 403,
    "ORG_INACTIVE": 403,
    "NOT_MEMBER": 403,
    "FORBIDDEN": 403,
    "MFA_REQUIRED": 403,
    "GRANT_REQUIRED": 403,
    "BLOCKED": 403,
    "TURNSTILE_FAILED": 403,
    "PLAN_LIMIT": 403,
    "PAYMENT_REQUIRED": 402,
    "NOT_FOUND": 404,
    "LINK_EXPIRED": 410,
    "INVALID_STATE": 409,
    "CONFLICT": 409,
    "IN_USE": 409,
    "ALREADY_CLAIMED": 409,
    "NOT_REACHABLE": 409,
    "WINDOW_CLOSED": 409,
    "CHANNEL_WINDOW_CLOSED": 409,
    "VALIDATION_FAILED": 422,
    "CODE_INVALID": 422,
    "IDEMPOTENCY_MISMATCH": 422,
    "EMAIL_MISMATCH": 403,
    "EMAIL_NOT_VERIFIED": 403,
    "LAST_OWNER": 409,
    "LAST_REQUIRED_METHOD": 409,
    "RECOVERY_LOCKED": 409,
    "AI_KEY_REJECTED": 422,
    "RATE_LIMITED": 429,
    "AI_UNAVAILABLE": 503,
    "UPSTREAM_UNAVAILABLE": 503,
    "INTERNAL": 500,
    "BAD_REQUEST": 400,
    "METHOD_NOT_ALLOWED": 405,
}

# Statuses a code may use besides its own (D-205: BAD_REQUEST is 400, 413 or 415).
_OTHER_STATUSES: dict[str, frozenset[int]] = {"BAD_REQUEST": frozenset({413, 415})}

_TITLES: dict[str, str] = {
    "NOT_AUTHENTICATED": "Not signed in",
    "AUTH_REQUIRED": "An account is needed",
    "ACCOUNT_INACTIVE": "Account not active",
    "ORG_INACTIVE": "Organisation not active",
    "NOT_MEMBER": "Not a member",
    "FORBIDDEN": "Not allowed",
    "MFA_REQUIRED": "Two-step sign-in needed",
    "GRANT_REQUIRED": "Access grant needed",
    "BLOCKED": "Blocked",
    "TURNSTILE_FAILED": "Bot check failed",
    "PLAN_LIMIT": "Plan limit reached",
    "PAYMENT_REQUIRED": "Payment needed",
    "NOT_FOUND": "Not found",
    "LINK_EXPIRED": "Link expired",
    "INVALID_STATE": "Not possible in this state",
    "CONFLICT": "Conflict",
    "IN_USE": "In use",
    "ALREADY_CLAIMED": "Already claimed",
    "NOT_REACHABLE": "Not reachable",
    "WINDOW_CLOSED": "Window closed",
    "CHANNEL_WINDOW_CLOSED": "Channel window closed",
    "VALIDATION_FAILED": "Validation failed",
    "CODE_INVALID": "Code not valid",
    "IDEMPOTENCY_MISMATCH": "Idempotency key reused with another request",
    "EMAIL_MISMATCH": "Signed in with another email",
    "EMAIL_NOT_VERIFIED": "Email not verified",
    "LAST_OWNER": "Last owner",
    "LAST_REQUIRED_METHOD": "Last two-step method",
    "RECOVERY_LOCKED": "Recovery locked",
    "AI_KEY_REJECTED": "AI provider key not accepted",
    "RATE_LIMITED": "Too many requests",
    "AI_UNAVAILABLE": "AI unavailable",
    "UPSTREAM_UNAVAILABLE": "Service unavailable",
    "INTERNAL": "Something went wrong",
    "BAD_REQUEST": "Bad request",
    "METHOD_NOT_ALLOWED": "Method not allowed",
}

_PROBLEM_TYPE = "https://api.veryheard.com/problems/"
_AUTHENTICATE = 'Bearer realm="api"'
_REASON_KEY = re.compile(r"[^A-Z0-9]+")


class ApiError(exceptions.APIException):
    """An error with a contract code. Raise it anywhere in a request; the handler turns it into problem+json."""

    def __init__(
        self,
        code: str,
        *,
        status: int | None = None,
        detail: str | None = None,
        fields: Mapping[str, list[str]] | None = None,
        headers: Mapping[str, str] | None = None,
    ) -> None:
        if code not in ERROR_STATUS:
            raise ValueError(f"unknown error code {code!r}: add it to the contract first")
        status = ERROR_STATUS[code] if status is None else status
        if status != ERROR_STATUS[code] and status not in _OTHER_STATUSES.get(code, frozenset()):
            raise ValueError(f"{code} cannot use status {status}")
        super().__init__(detail=detail or _TITLES[code], code=code)
        self.code = code
        self.status_code = status
        self.problem_detail = detail
        self.fields = dict(fields) if fields else None
        self.extra_headers = dict(headers) if headers else {}


def problem_body(error: ApiError) -> dict[str, Any]:
    body: dict[str, Any] = {
        "type": _PROBLEM_TYPE + error.code.lower().replace("_", "-"),
        "title": _TITLES[error.code],
        "status": error.status_code,
        "code": error.code,
    }
    if error.problem_detail:
        body["detail"] = error.problem_detail
    if error.fields:
        body["fields"] = error.fields
    body["request_id"] = current_request_id()
    return body


def _headers(error: ApiError) -> dict[str, str]:
    headers = {"Cache-Control": "no-store", **error.extra_headers}
    if error.status_code == ERROR_STATUS["NOT_AUTHENTICATED"]:
        headers["WWW-Authenticate"] = _AUTHENTICATE
    return headers


def problem_response(error: ApiError) -> Response:
    """For DRF views."""
    return Response(
        problem_body(error),
        status=error.status_code,
        headers=_headers(error),
        content_type="application/problem+json",
    )


def problem_http_response(error: ApiError) -> HttpResponse:
    """For middleware and Django's own error views, outside DRF."""
    response = HttpResponse(
        json.dumps(problem_body(error)), status=error.status_code, content_type="application/problem+json"
    )
    for name, value in _headers(error).items():
        response[name] = value
    return response


def _reason_keys(codes: Any, prefix: str = "") -> dict[str, list[str]]:
    """DRF validation codes ("required", "max_length") as the contract's UPPER_SNAKE reason keys, per field."""
    if isinstance(codes, dict):
        found: dict[str, list[str]] = {}
        for name, value in codes.items():
            found |= _reason_keys(value, f"{prefix}{name}" if not prefix else f"{prefix}.{name}")
        return found
    items = codes if isinstance(codes, list) else [codes]
    keys = [
        _REASON_KEY.sub("_", str(item).upper()).strip("_") or "INVALID"
        for item in items
        if not isinstance(item, (dict, list))
    ]
    nested: dict[str, list[str]] = {}
    for index, item in enumerate(items):
        if isinstance(item, (dict, list)):
            nested |= _reason_keys(item, f"{prefix}.{index}" if prefix else str(index))
    return ({prefix or "non_field_errors": keys} if keys else {}) | nested


def _from_database(exc: DatabaseError) -> ApiError:
    cause = exc.__cause__
    sqlstate = getattr(cause, "sqlstate", None)
    if sqlstate == "P0001":
        diag = getattr(cause, "diag", None)
        code = getattr(diag, "message_primary", None) or ""
        if code in ERROR_STATUS:
            log.info("sql_error_code", code=code)
            return ApiError(code)
        log.error("sql_error_unknown_code", sqlstate=sqlstate)
        return ApiError("INTERNAL")
    if sqlstate == "57014":  # query_canceled: statement_timeout
        log.warning("sql_statement_timeout")
        return ApiError("UPSTREAM_UNAVAILABLE")
    if sqlstate == "42501":  # insufficient_privilege, including a refused RLS check
        log.warning("sql_insufficient_privilege")
        return ApiError("FORBIDDEN")
    if sqlstate in {"40001", "40P01"}:  # serialization failure, deadlock: the client may retry
        log.warning("sql_conflict", sqlstate=sqlstate)
        return ApiError("CONFLICT")
    if sqlstate is None or str(sqlstate).startswith("08"):  # no server answer, or a connection failure
        log.error("database_unavailable", error=type(cause or exc).__name__)
        return ApiError("UPSTREAM_UNAVAILABLE")
    # Postgres messages can quote the values of a row, so only the state and the object names are logged; Sentry
    # receives the stack with the message blanked (veryheard.core.logging.scrub_sentry_event).
    diag = getattr(cause, "diag", None)
    log.error(
        "sql_error",
        sqlstate=sqlstate,
        error=type(cause).__name__,
        table=getattr(diag, "table_name", None),
        constraint=getattr(diag, "constraint_name", None),
    )
    sentry_sdk.capture_exception(exc)
    return ApiError("INTERNAL")


def to_api_error(exc: BaseException, view: Any = None) -> ApiError:  # noqa: PLR0912 — one case per exception kind
    """The contract error for any exception raised while handling a request."""
    match exc:
        case ApiError():
            return exc
        case exceptions.NotAuthenticated() | exceptions.AuthenticationFailed():
            return ApiError("NOT_AUTHENTICATED")
        case exceptions.PermissionDenied() | DjangoPermissionDenied():
            return ApiError("FORBIDDEN")
        case exceptions.NotFound() | Http404():
            return ApiError("NOT_FOUND")
        case exceptions.MethodNotAllowed():
            allowed = ", ".join(getattr(view, "allowed_methods", []) or [])
            return ApiError("METHOD_NOT_ALLOWED", headers={"Allow": allowed} if allowed else None)
        case exceptions.UnsupportedMediaType():
            return ApiError("BAD_REQUEST", status=415, detail="The body must be JSON")
        case exceptions.ParseError() | exceptions.NotAcceptable():
            return ApiError("BAD_REQUEST", detail="The body is not valid JSON")
        case RequestDataTooBig():
            return ApiError("BAD_REQUEST", status=413, detail="The body is larger than 1 MB")
        case SuspiciousOperation():
            return ApiError("BAD_REQUEST")
        case exceptions.Throttled():
            wait = max(1, int(getattr(exc, "wait", None) or 1))
            return ApiError("RATE_LIMITED", headers={"Retry-After": str(wait)})
        case exceptions.ValidationError():
            return ApiError("VALIDATION_FAILED", fields=_reason_keys(exc.get_codes()))
        case PoolTimeout():
            log.error("database_pool_timeout")
            return ApiError("UPSTREAM_UNAVAILABLE")
        case DatabaseError():
            return _from_database(exc)
        case _:
            log.error("unhandled_exception", error=type(exc).__name__, exc_info=exc)
            sentry_sdk.capture_exception(exc)
            return ApiError("INTERNAL")


def exception_handler(exc: Exception, context: Mapping[str, Any]) -> Response:
    """REST_FRAMEWORK['EXCEPTION_HANDLER']: every exception becomes a problem response; none is re-raised."""
    return problem_response(to_api_error(exc, context.get("view")))


# Django's own error views (urls.py): unmatched URLs, disallowed hosts, uncaught errors outside DRF.


def not_found(request: HttpRequest, exception: Exception | None = None) -> HttpResponse:
    return problem_http_response(ApiError("NOT_FOUND"))


def bad_request(request: HttpRequest, exception: Exception | None = None) -> HttpResponse:
    return problem_http_response(ApiError("BAD_REQUEST"))


def permission_denied(request: HttpRequest, exception: Exception | None = None) -> HttpResponse:
    return problem_http_response(ApiError("FORBIDDEN"))


def server_error(request: HttpRequest) -> HttpResponse:
    return problem_http_response(ApiError("INTERNAL"))
