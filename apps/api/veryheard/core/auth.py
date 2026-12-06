"""Supabase access tokens, verified locally against the project's JWKS (D-128).

A request is authenticated only by an ES256 token whose `kid` names a key in the project's key set, signed by it, for
`iss` = SUPABASE_JWT_ISSUER and `aud` = "authenticated", unexpired, already valid, with role `authenticated` and a
UUID `sub`. The key set is cached for 10 minutes and fetched again, at most once a minimum gap, when a token names a
key the cache does not hold (rotation). An unreachable key set is a 503, never a reason to sign anyone out and never
a reason to keep trusting an expired copy. Tokens are never logged.
"""

from __future__ import annotations

import threading
import time
import uuid
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol

import httpx
import jwt
import structlog
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from rest_framework.authentication import BaseAuthentication
from rest_framework.request import Request

from veryheard.core.errors import ApiError

log = structlog.get_logger(__name__)

ALGORITHM = "ES256"
AUDIENCE = "authenticated"
MAX_TOKEN_LENGTH = 8192
MAX_KID_LENGTH = 200
LEEWAY_SECONDS = 5  # clock skew between Supabase Auth and Vercel
REQUIRED_CLAIMS = ["exp", "iat", "sub", "aud", "iss", "role"]
JWKS_TTL_SECONDS = 600
JWKS_MIN_REFRESH_SECONDS = 30
JWKS_MAX_BYTES = 65_536
JWKS_TIMEOUT_SECONDS = 3.0


class UnknownKeyError(Exception):
    """The key set has no usable ES256 key with this kid."""


class KeysUnavailableError(Exception):
    """The key set could not be fetched (or held no usable key) and no fresh copy is cached."""


def _fetch_jwks(url: str) -> dict[str, Any]:
    response = httpx.get(
        url, timeout=JWKS_TIMEOUT_SECONDS, follow_redirects=False, headers={"Accept": "application/json"}
    )
    response.raise_for_status()
    if len(response.content) > JWKS_MAX_BYTES:
        raise ValueError("key set too large")
    body = response.json()
    if not isinstance(body, dict):
        raise TypeError("key set is not an object")
    return body


def _usable_keys(document: Mapping[str, Any]) -> dict[str, jwt.PyJWK]:
    """ES256 P-256 verification keys only; anything else in the set is ignored."""
    keys: dict[str, jwt.PyJWK] = {}
    for entry in document.get("keys") or []:
        if not isinstance(entry, dict):
            continue
        kid = entry.get("kid")
        if not isinstance(kid, str) or not kid:
            continue
        if entry.get("kty") != "EC" or entry.get("crv") != "P-256" or entry.get("alg", ALGORITHM) != ALGORITHM:
            continue
        if entry.get("use", "sig") != "sig" or "verify" not in entry.get("key_ops", ["verify"]):
            continue
        try:
            keys[kid] = jwt.PyJWK(entry, algorithm=ALGORITHM)
        except jwt.PyJWTError, ValueError, TypeError:
            log.warning("jwks_key_unusable", kid=kid)
    return keys


class JWKSCache:
    def __init__(
        self,
        url: str,
        *,
        ttl_seconds: float = JWKS_TTL_SECONDS,
        min_refresh_seconds: float = JWKS_MIN_REFRESH_SECONDS,
        fetch: Callable[[str], Mapping[str, Any]] | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._url = url
        self._ttl = ttl_seconds
        self._min_refresh = min_refresh_seconds
        self._fetch = fetch or _fetch_jwks
        self._clock = clock
        self._lock = threading.Lock()
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._last_attempt: float | None = None

    def _refresh(self, now: float) -> None:
        """Replaces the keys only with a set that holds at least one usable key; otherwise raises and keeps them."""
        self._last_attempt = now
        try:
            keys = _usable_keys(self._fetch(self._url))
        except Exception as exc:
            # Error level: a Sentry event (D-208). At most one per minimum gap per instance, so an outage cannot flood.
            log.error("jwks_fetch_failed", error=type(exc).__name__)
            raise KeysUnavailableError from exc
        if not keys:
            # An empty set (a project still on the shared secret, a bad body) must not sign everyone out: 503, not 401.
            log.error("jwks_without_usable_keys")
            raise KeysUnavailableError
        self._keys = keys
        self._fetched_at = now

    def _ensure_fresh(self, now: float) -> None:
        if self._fetched_at is not None and now - self._fetched_at < self._ttl:
            return
        # No stale keys: a key Supabase removed must stop working once the cache would have expired.
        self._keys = {}
        self._fetched_at = None
        # During an outage, fetch at most once per minimum gap; the requests in between get 503 without waiting.
        if self._last_attempt is not None and now - self._last_attempt < self._min_refresh:
            raise KeysUnavailableError
        self._refresh(now)

    def get_key(self, kid: str) -> jwt.PyJWK:
        now = self._clock()
        with self._lock:
            self._ensure_fresh(now)
            key = self._keys.get(kid)
            if key is None and (self._last_attempt is None or now - self._last_attempt >= self._min_refresh):
                self._refresh(now)
                key = self._keys.get(kid)
        if key is None:
            raise UnknownKeyError(kid)
        return key

    def check(self) -> bool:
        """For GET /v1/health: a fresh key set with at least one usable key."""
        try:
            with self._lock:
                self._ensure_fresh(self._clock())
                return bool(self._keys)
        except KeysUnavailableError:
            return False


_cache: JWKSCache | None = None
_cache_lock = threading.Lock()


def get_jwks_cache() -> JWKSCache:
    global _cache  # noqa: PLW0603
    with _cache_lock:
        if _cache is None:
            if not settings.SUPABASE_JWKS_URL:
                raise ImproperlyConfigured("SUPABASE_JWKS_URL is not set")
            _cache = JWKSCache(settings.SUPABASE_JWKS_URL)
        return _cache


def set_jwks_cache(cache: JWKSCache | None) -> None:
    global _cache  # noqa: PLW0603
    with _cache_lock:
        _cache = cache


@dataclass(frozen=True, slots=True)
class TokenClaims:
    user_id: uuid.UUID
    aal: Literal["aal1", "aal2"]
    session_id: uuid.UUID | None
    is_anonymous: bool
    claims: Mapping[str, Any] = field(repr=False)  # the verified payload, for request.jwt.claims; never logged


class TokenUser:
    """request.user for a verified token. Django's `is_anonymous` means "not signed in", so it is always False here;
    a Supabase anonymous user (D-087) is `claims.is_anonymous`."""

    is_authenticated = True
    is_anonymous = False

    def __init__(self, claims: TokenClaims) -> None:
        self.claims = claims
        self.id = self.pk = claims.user_id


def _refused(reason: str) -> ApiError:
    log.info("token_refused", reason=reason)
    return ApiError("NOT_AUTHENTICATED")


def _uuid(value: Any) -> uuid.UUID | None:
    if not isinstance(value, str):
        return None
    try:
        return uuid.UUID(value)
    except ValueError:
        return None


def verify_token(token: str) -> TokenClaims:
    if not token or len(token) > MAX_TOKEN_LENGTH:
        raise _refused("length")
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise _refused("malformed") from exc
    if header.get("alg") != ALGORITHM:
        raise _refused("algorithm")
    kid = header.get("kid")
    if not isinstance(kid, str) or not 0 < len(kid) <= MAX_KID_LENGTH:
        raise _refused("kid")
    try:
        key = get_jwks_cache().get_key(kid)
    except UnknownKeyError as exc:
        raise _refused("unknown_kid") from exc
    except KeysUnavailableError as exc:
        raise ApiError("UPSTREAM_UNAVAILABLE") from exc
    try:
        claims: dict[str, Any] = jwt.decode(
            token,
            key=key,
            algorithms=[ALGORITHM],
            audience=AUDIENCE,
            issuer=settings.SUPABASE_JWT_ISSUER,
            leeway=LEEWAY_SECONDS,
            options={"require": REQUIRED_CLAIMS, "strict_aud": True},
        )
    except jwt.InvalidTokenError as exc:
        raise _refused(type(exc).__name__) from exc

    if claims.get("role") != "authenticated":
        raise _refused("role")
    user_id = _uuid(claims.get("sub"))
    if user_id is None:
        raise _refused("sub")
    aal = claims.get("aal")
    if aal not in {"aal1", "aal2"}:
        raise _refused("aal")
    session_id = _uuid(claims["session_id"]) if "session_id" in claims else None
    if "session_id" in claims and session_id is None:
        raise _refused("session_id")
    is_anonymous = claims.get("is_anonymous", False)
    if not isinstance(is_anonymous, bool):
        raise _refused("is_anonymous")
    return TokenClaims(user_id=user_id, aal=aal, session_id=session_id, is_anonymous=is_anonymous, claims=claims)


class SupabaseJWTAuthentication(BaseAuthentication):
    """`Authorization: Bearer <Supabase access token>`; nothing else is accepted."""

    def authenticate(self, request: Request) -> tuple[TokenUser, TokenClaims] | None:
        header = request.META.get("HTTP_AUTHORIZATION")
        if header is None:
            return None
        parts = header.split(" ")
        if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1]:  # noqa: PLR2004
            raise _refused("header")
        claims = verify_token(parts[1])
        return TokenUser(claims), claims

    def authenticate_header(self, request: Request) -> str:
        return 'Bearer realm="api"'


# --- Session check (D-128): revoked sessions stop at once on sensitive endpoints ---------------------------------


class SessionChecker(Protocol):
    def is_live(self, *, user_id: uuid.UUID, session_id: uuid.UUID) -> bool: ...


_session_checker: SessionChecker | None = None


def set_session_checker(checker: SessionChecker | None) -> None:
    """M1.4 installs the checker backed by the sessions function (D-202 point 7); tests install fakes."""
    global _session_checker  # noqa: PLW0603
    _session_checker = checker


def require_live_session(request: Request) -> None:
    """For endpoints that change access, money, exports or security settings: the token's session must still exist."""
    claims = request.auth
    if not isinstance(claims, TokenClaims) or claims.session_id is None:
        raise ApiError("NOT_AUTHENTICATED")
    if _session_checker is None:
        raise ImproperlyConfigured("no session checker is installed (M1.4 wires it to the sessions function)")
    if not _session_checker.is_live(user_id=claims.user_id, session_id=claims.session_id):
        log.info("session_revoked")
        raise ApiError("NOT_AUTHENTICATED")
