"""Cloudflare Turnstile on marked endpoints (D-120, D-131; contracts/http/README.md › Bot checks).

The token from the CF-Turnstile-Token header is verified server-side with Cloudflare's siteverify, together with the
caller's address. Cloudflare accepts a token once (a reuse answers `timeout-or-duplicate`). A missing or refused token
is 403 TURNSTILE_FAILED; Cloudflare unreachable, an answer that is not JSON, or no secret configured is 503
UPSTREAM_UNAVAILABLE, never a pass. Neither the secret nor the token is logged.
"""

from __future__ import annotations

import uuid
from typing import Any

import httpx
import structlog
from django.conf import settings

from veryheard.core.errors import ApiError

log = structlog.get_logger(__name__)

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
HEADER = "HTTP_CF_TURNSTILE_TOKEN"
MAX_TOKEN_LENGTH = 2048  # Cloudflare's tokens are about 700 characters
TIMEOUT_SECONDS = 5.0
# Answers that mean our configuration is wrong, not the caller's token.
_OUR_FAULT = frozenset({"missing-input-secret", "invalid-input-secret"})

# Tests replace the transport; production uses httpx's default.
transport: httpx.BaseTransport | None = None


def verify(token: str | None, remote_ip: str) -> None:
    if not token or len(token) > MAX_TOKEN_LENGTH:
        log.info("turnstile_refused", reason="missing" if not token else "too_long")
        raise ApiError("TURNSTILE_FAILED")
    secret = settings.TURNSTILE_SECRET_KEY
    if not secret:
        log.error("turnstile_not_configured")
        raise ApiError("UPSTREAM_UNAVAILABLE")
    form = {"secret": secret, "response": token, "remoteip": remote_ip, "idempotency_key": str(uuid.uuid4())}
    try:
        with httpx.Client(
            transport=transport, timeout=TIMEOUT_SECONDS, follow_redirects=False, trust_env=False
        ) as client:
            response = client.post(VERIFY_URL, data=form)
        response.raise_for_status()
        answer: Any = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        log.error("turnstile_unavailable", error=type(exc).__name__)
        raise ApiError("UPSTREAM_UNAVAILABLE") from exc
    if not isinstance(answer, dict):
        log.error("turnstile_unavailable", error="not_an_object")
        raise ApiError("UPSTREAM_UNAVAILABLE")
    codes = [code for code in answer.get("error-codes", []) if isinstance(code, str)][:5]
    if _OUR_FAULT & set(codes):
        log.error("turnstile_misconfigured", codes=codes)
        raise ApiError("UPSTREAM_UNAVAILABLE")
    if answer.get("success") is not True:
        log.info("turnstile_refused", codes=codes)
        raise ApiError("TURNSTILE_FAILED")
