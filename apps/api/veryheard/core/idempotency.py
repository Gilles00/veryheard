"""Idempotent creates (D-115, D-199 point 2; contracts/http/README.md › Creates).

Both calls run inside the request's one transaction: private.idempotency_begin first (it locks the caller's route and
key until the transaction ends, and returns the stored response or nothing), private.idempotency_finish last (it stores
a 2xx response). A failed request rolls back and stores nothing, so its retry runs again; a duplicate in flight waits on
the lock, then replays. The route is the method and the concrete path, so another organisation's path is another key.
Values that can be personal data (the stored response) are bound on the server (core/db.py).
"""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Any

from rest_framework.renderers import JSONRenderer
from rest_framework.request import Request
from rest_framework.response import Response

from veryheard.core.db import execute_bound
from veryheard.core.errors import ApiError

HEADER = "HTTP_IDEMPOTENCY_KEY"


def key_from(request: Request) -> uuid.UUID:
    raw = str(request.META.get(HEADER) or "").strip()
    if not raw:
        raise ApiError("VALIDATION_FAILED", fields={"idempotency_key": ["REQUIRED"]})
    try:
        return uuid.UUID(raw)
    except ValueError as exc:
        raise ApiError("VALIDATION_FAILED", fields={"idempotency_key": ["INVALID"]}) from exc


def route(request: Request) -> str:
    return f"{request.method} {request.path}"


def request_hash(request: Request) -> str:
    """SHA-256 of the body as canonical JSON: the same JSON written differently is the same request."""
    data = request.data
    if hasattr(data, "dict"):  # an empty body parses to an empty QueryDict
        data = data.dict()
    canonical = json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str)
    return hashlib.sha256(canonical.encode()).hexdigest()


def begin(route_: str, key: uuid.UUID, hash_: str) -> Response | None:
    """The stored response for a replay, or None for a new request."""
    (stored,) = execute_bound("select private.idempotency_begin(%s, %s, %s)::text", (route_, key, hash_))[0]
    if stored is None:
        return None
    value: dict[str, Any] = json.loads(stored)
    return Response(value["response"], status=int(value["status_code"]))


def finish(route_: str, key: uuid.UUID, hash_: str, response: Response) -> None:
    """Store a 2xx response, last in the request's transaction; anything else is not stored."""
    if not 200 <= response.status_code < 300:  # noqa: PLR2004
        return
    body = JSONRenderer().render(response.data).decode() if response.data is not None else "null"
    execute_bound(
        "select private.idempotency_finish(%s, %s, %s, %s, %s::jsonb)", (route_, key, hash_, response.status_code, body)
    )
