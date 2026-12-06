"""POST /internal/jobs/{queue}: the job consumers pg_cron wakes (contracts/http/internal.md; events-and-jobs.md §2).

Not part of the public contract and never called by clients. The signature is the authentication and is checked first,
on the raw body; then the nonce, once, as service_worker; then the queue and the body. M0.4 drains nothing: no queue
exists yet, so every count is 0.
"""

from __future__ import annotations

import json
import time
from typing import Any

import structlog
from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from veryheard.core.db import execute_bound, system_task, system_transaction
from veryheard.core.errors import ApiError
from veryheard.core.views import ApiView, AuthMode
from veryheard.jobs import signature

log = structlog.get_logger(__name__)

# docs/contracts/http/internal.md › Queues.
QUEUES = frozenset(
    {
        "notify",
        "outbound",
        "inbox",
        "ai",
        "embed",
        "scan",
        "outreach",
        "billing",
        "webhooks_out",
        "exports",
        "deletions",
        "security",
    }
)
DEFAULT_MAX_MESSAGES = 50
MAX_MESSAGES = 100


@system_task
def nonce_seen(nonce: str) -> bool:
    with system_transaction():
        (seen,) = execute_bound("select private.nonce_seen(%s)", (nonce,))[0]
    return bool(seen)


@system_task
def run_consumer(queue: str, max_messages: int) -> dict[str, int]:
    """No queue has messages or a consumer before M1.2b; the contract's counts, all zero."""
    log.info("job_run", queue=queue, max_messages=max_messages)
    return {"processed": 0, "retried": 0, "dead_lettered": 0, "remaining": 0}


def _max_messages(raw: bytes) -> int:
    if not raw.strip():
        return DEFAULT_MAX_MESSAGES
    try:
        body: Any = json.loads(raw)
    except ValueError as exc:
        raise ApiError("BAD_REQUEST", detail="The body is not valid JSON") from exc
    if not isinstance(body, dict):
        raise ApiError("VALIDATION_FAILED", fields={"non_field_errors": ["INVALID"]})
    value = body.get("max_messages", DEFAULT_MAX_MESSAGES)
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= MAX_MESSAGES:
        raise ApiError("VALIDATION_FAILED", fields={"max_messages": ["INVALID"]})
    return value


class InternalJobsView(ApiView):
    auth_mode = AuthMode.NONE  # no bearer token: the HMAC signature below is the authentication
    permission_classes = (AllowAny,)
    throttle_scope = None  # only pg_cron and Vercel Cron call it; the signature and the firewall are the controls
    uses_database = False  # the nonce check runs as service_worker in a system transaction

    @extend_schema(exclude=True)
    def post(self, request: Request, queue: str) -> Response:
        raw = request.body
        secrets = (settings.INTERNAL_JOBS_HMAC_SECRET, settings.INTERNAL_JOBS_HMAC_SECRET_PREVIOUS)
        nonce = request.META.get("HTTP_X_VH_NONCE")
        if not signature.verify(request.META.get("HTTP_X_VH_SIGNATURE"), nonce, raw, secrets, int(time.time())):
            log.warning("internal_signature_refused")
            raise ApiError("NOT_AUTHENTICATED")
        if nonce_seen(str(nonce)):
            log.warning("internal_nonce_replayed")
            raise ApiError("NOT_AUTHENTICATED")
        if queue not in QUEUES:
            raise ApiError("NOT_FOUND")
        return Response(run_consumer(queue, _max_messages(raw)))
