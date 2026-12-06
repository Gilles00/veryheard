"""Middleware around every request: request id and access log, security headers (D-129), host and body checks."""

from __future__ import annotations

import re
import time
import uuid
from collections.abc import Callable

import structlog
from django.conf import settings
from django.core.exceptions import DisallowedHost
from django.http import HttpRequest, HttpResponseBase

from veryheard.core.errors import ApiError, problem_http_response

log = structlog.get_logger("veryheard.request")

_REQUEST_ID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

# The API serves JSON only: nothing may be framed, scripted, embedded or prefetched from its responses.
CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=()"

Handler = Callable[[HttpRequest], HttpResponseBase]


class RequestContextMiddleware:
    """Outermost: a request id for every response and one access line per request (no query string, no body)."""

    def __init__(self, get_response: Handler) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponseBase:
        incoming = request.META.get("HTTP_X_REQUEST_ID", "")
        request_id = incoming if _REQUEST_ID.match(incoming) else str(uuid.uuid4())
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(request_id=request_id)
        started = time.perf_counter()
        try:
            response = self.get_response(request)
            response["X-Request-Id"] = request_id
            # Spike (d): the time spent inside the API, readable by the load-test client.
            response["Server-Timing"] = f"app;dur={(time.perf_counter() - started) * 1000:.1f}"
            match = request.resolver_match
            log.info(
                "request",
                method=request.method,
                route=match.route if match else None,
                status=response.status_code,
                duration_ms=round((time.perf_counter() - started) * 1000, 1),
            )
            return response
        finally:
            structlog.contextvars.clear_contextvars()


class ApiHeadersMiddleware:
    """Headers Django's SecurityMiddleware does not set (it sets HSTS, nosniff, Referrer-Policy and COOP)."""

    def __init__(self, get_response: Handler) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponseBase:
        response = self.get_response(request)
        response["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
        response["Permissions-Policy"] = PERMISSIONS_POLICY
        response["X-Frame-Options"] = "DENY"
        # Authenticated responses are never stored; a public endpoint with an ETag sets its own (README › Caching).
        response.setdefault("Cache-Control", "no-store")
        return response


class RequestGuardMiddleware:
    """Refuses a request for a host outside ALLOWED_HOSTS and a body over API_MAX_BODY_BYTES before any view runs.

    Django checks the Host header only when something asks for it, so it is asked here. DRF reads JSON bodies from the
    stream, around Django's own size check, so the limit is enforced here from Content-Length; without one, WSGI gives
    the view an empty body.
    """

    def __init__(self, get_response: Handler) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponseBase:
        try:
            request.get_host()
        except DisallowedHost:
            log.info("disallowed_host")
            return problem_http_response(ApiError("BAD_REQUEST"))
        length = request.META.get("CONTENT_LENGTH") or "0"
        # ASCII digits only: str.isdigit() also accepts characters like "²" that int() refuses.
        if not (length.isascii() and length.isdigit()):
            return problem_http_response(ApiError("BAD_REQUEST"))
        if int(length) > settings.API_MAX_BODY_BYTES:
            return problem_http_response(ApiError("BAD_REQUEST", status=413, detail="The body is larger than 1 MB"))
        return self.get_response(request)
