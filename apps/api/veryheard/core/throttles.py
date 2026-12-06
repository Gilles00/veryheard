"""Throttles by scope (D-131, D-199; api-boundary.md §2 step 4; limits: docs/features/trust-and-safety/README.md).

A scope is a list of limits, each `(subject, count, window_seconds)`. Every limit is counted by
private.rate_limit_hit (an exact rolling window) in a transaction of its own, as the request's role, committed before
the request's own transaction: a request that fails later has still been counted, and a refused one is not. Over any
limit is 429 RATE_LIMITED with Retry-After from the function's retry_after_seconds.

Subjects that are personal data (IP, IP prefix) reach the database only as an HMAC-SHA256 with
RATE_LIMIT_SUBJECT_PEPPER (D-199 point 3, D-202 point 5); the user subject is the user's id.
"""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
from collections.abc import Mapping, Sequence
from typing import Any

import structlog
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import DatabaseError
from psycopg_pool import PoolTimeout
from rest_framework.request import Request

from veryheard.core.db import execute_bound, request_transaction
from veryheard.core.errors import ApiError

log = structlog.get_logger(__name__)

SUBJECTS = ("ip", "ip_prefix", "user")
_HASHED = frozenset({"ip", "ip_prefix"})


def normalise_ip(raw: str) -> str | None:
    """One spelling per address: zone id dropped, IPv4-mapped IPv6 as plain IPv4. None when it is not an address."""
    try:
        ip = ipaddress.ip_address(raw.strip().split("%", 1)[0])
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        return str(ip.ipv4_mapped)
    return str(ip)


def client_ip(request: Request) -> str:
    """The caller's address: on Vercel the header Vercel overwrites on every request (CLIENT_IP_META_KEY), so a client
    cannot choose it; on this machine REMOTE_ADDR. Client-sent X-Forwarded-For or X-Real-IP are never read."""
    address = normalise_ip(str(request.META.get(settings.CLIENT_IP_META_KEY) or "").split(",", 1)[0])
    if address is not None:
        return address
    if settings.CLIENT_IP_META_KEY != "REMOTE_ADDR":
        log.warning("client_ip_missing", header=settings.CLIENT_IP_META_KEY)
    return normalise_ip(str(request.META.get("REMOTE_ADDR") or "")) or "unknown"


def ip_prefix(address: str) -> str:
    """The network a household or office usually shares: /24 for IPv4, /64 for IPv6."""
    ip = ipaddress.ip_address(address)
    length = 24 if ip.version == 4 else 64  # noqa: PLR2004
    return str(ipaddress.ip_network(f"{ip}/{length}", strict=False))


def limit_key(scope: str, subject: str, value: str) -> str:
    """`<scope>:<subject>.<value>`, the value an HMAC for personal-data subjects; the shape private.rate_limit_hit
    accepts (`^[a-z][a-z0-9_]*:[A-Za-z0-9_.:-]+$`, at most 200 characters)."""
    if subject in _HASHED:
        pepper = settings.RATE_LIMIT_SUBJECT_PEPPER
        if not pepper:
            raise ImproperlyConfigured("RATE_LIMIT_SUBJECT_PEPPER is not set")
        value = hmac.new(pepper.encode(), f"{subject}:{value}".encode(), hashlib.sha256).hexdigest()
    return f"{scope}:{subject}.{value}"


def _subject_value(subject: str, request: Request, claims: Mapping[str, Any] | None) -> str:
    if subject == "ip":
        return client_ip(request)
    if subject == "ip_prefix":
        address = client_ip(request)
        return ip_prefix(address) if address != "unknown" else address
    if subject == "user":
        if claims is None:
            raise ImproperlyConfigured("a per-user limit needs an authenticated endpoint")
        return str(claims["sub"])
    raise ImproperlyConfigured(f"unknown throttle subject {subject!r}")


def check(scope: str, request: Request, claims: Mapping[str, Any] | None, *, fail_open: bool = False) -> None:
    """Count this request under every limit of `scope`; raise RATE_LIMITED when any refuses it."""
    limits: Sequence[Sequence[Any]] = settings.THROTTLE_SCOPES[scope]
    hits = [
        (limit_key(scope, subject, _subject_value(subject, request, claims)), int(count), int(window))
        for subject, count, window in limits
    ]
    try:
        with request_transaction(claims):
            results = [
                execute_bound("select allowed, retry_after_seconds from private.rate_limit_hit(%s, %s, %s)", hit)[0]
                for hit in hits
            ]
            waits = [int(retry_after) for allowed, retry_after in results if not allowed]
            if waits:
                # Raised inside the transaction, so it rolls back: a request one limit refuses is counted by none
                # of the scope's other limits either (D-199 point 5).
                log.info("throttled", scope=scope)
                raise ApiError("RATE_LIMITED", headers={"Retry-After": str(max(1, *waits))})
    except (DatabaseError, PoolTimeout) as exc:
        if fail_open:
            log.warning("throttle_unavailable_let_through", scope=scope, error=type(exc).__name__)
            return
        raise
