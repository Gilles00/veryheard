"""ApiView: the base of every endpoint (docs/architecture/api-boundary.md §2, request lifecycle).

Order: request id and headers (middleware) → authentication by the declared mode → throttles → one database
transaction as the caller (veryheard.core.db) → permission classes → handler. Every error, wherever it is raised,
becomes problem+json. An endpoint must declare `auth_mode` and `permission_classes` itself
(tests/test_static_rules.py).
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from enum import StrEnum
from typing import Any, ClassVar

import structlog
from django.conf import settings
from django.http import HttpRequest
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from veryheard.core import idempotency, throttles, turnstile
from veryheard.core.auth import TokenClaims
from veryheard.core.db import request_transaction
from veryheard.core.errors import ApiError, exception_handler


class AuthMode(StrEnum):
    """The contract's security schemes (docs/contracts/http/README.md › Auth)."""

    BEARER = "bearer"  # a signed-in account; Supabase anonymous users get AUTH_REQUIRED
    BEARER_OR_ANONYMOUS = "bearer-or-anonymous"  # any valid token, anonymous Supabase users included (D-087)
    NONE = "none"  # public: no token read at all, runs as `anon`


class ApiView(APIView):
    """The base of every endpoint. Each declares `auth_mode`, `permission_classes` and `throttle_scope` itself."""

    # OPTIONS is not part of the contract: it answers 405 like any other unsupported method, and `Allow` does not list
    # it. CORS preflight is answered by the CORS middleware before any view.
    http_method_names: ClassVar[list[str]] = ["get", "post", "put", "patch", "delete", "head"]  # type: ignore[misc]
    auth_mode: ClassVar[AuthMode]
    # The scope in settings.THROTTLE_SCOPES, or None for an endpoint with its own control (the /internal signature).
    throttle_scope: ClassVar[str | None] = None
    # True only where a request must get through when the limiter's database cannot answer (health reports it).
    throttle_fail_open: ClassVar[bool] = False
    # A Turnstile token is required (x-turnstile: required in the contract).
    turnstile: ClassVar[bool] = False
    # A create: an Idempotency-Key is required and a replay returns the stored response (D-199 point 2).
    idempotent: ClassVar[bool] = False
    # False only for endpoints that never touch the database, or that open their own transaction to report its
    # failure (health).
    uses_database: ClassVar[bool] = True

    def __init_subclass__(cls, **kwargs: Any) -> None:
        super().__init_subclass__(**kwargs)
        if cls.idempotent and not cls.uses_database:
            raise TypeError(f"{cls.__name__}: an idempotent create needs the request transaction (uses_database)")

    def get_authenticators(self) -> list[Any]:
        if self.auth_mode is AuthMode.NONE:
            return []
        return list(super().get_authenticators())

    def initial(self, request: Request, *args: Any, **kwargs: Any) -> None:
        """DRF's initial() with our order (api-boundary.md §2): authentication, throttles, Turnstile. Permissions run
        later, inside the request transaction."""
        self.format_kwarg = self.get_format_suffix(**kwargs)
        request.accepted_renderer, request.accepted_media_type = self.perform_content_negotiation(request)
        request.version, request.versioning_scheme = self.determine_version(request, *args, **kwargs)
        self.perform_authentication(request)
        self.check_auth_mode(request)
        self.check_throttles(request)
        if self.turnstile:
            turnstile.verify(request.META.get(turnstile.HEADER), throttles.client_ip(request))

    def check_auth_mode(self, request: Request) -> None:
        if self.auth_mode is AuthMode.NONE:
            return
        claims = request.auth
        if not isinstance(claims, TokenClaims):
            raise ApiError("NOT_AUTHENTICATED")
        structlog.contextvars.bind_contextvars(user_id=str(claims.user_id))
        if claims.is_anonymous and self.auth_mode is AuthMode.BEARER:
            raise ApiError("AUTH_REQUIRED")

    def check_throttles(self, request: Request) -> None:
        if self.throttle_scope is None or not settings.THROTTLES_ENABLED:
            return
        throttles.check(self.throttle_scope, request, _claims(request), fail_open=self.throttle_fail_open)

    def _handler(self, request: Request) -> Callable[..., Response]:
        method = (request.method or "").lower()
        if method in self.http_method_names:
            handler: Callable[..., Response] = getattr(self, method, self.http_method_not_allowed)
            return handler
        return self.http_method_not_allowed

    def dispatch(self, request: HttpRequest, *args: Any, **kwargs: Any) -> Response:
        self.args = args
        self.kwargs = kwargs
        drf_request = self.initialize_request(request, *args, **kwargs)
        self.request = drf_request
        self.headers = self.default_response_headers
        try:
            handler = self._handler(drf_request)
            if handler == self.http_method_not_allowed:
                # Before authentication and throttles: a method the path does not support costs no database work.
                self.http_method_not_allowed(drf_request, *args, **kwargs)
            self.initial(drf_request, *args, **kwargs)
            if self.uses_database:
                response = self._in_transaction(drf_request, handler, *args, **kwargs)
            else:
                self.check_permissions(drf_request)
                response = handler(drf_request, *args, **kwargs)
        except Exception as exc:  # noqa: BLE001 — every failure becomes problem+json
            response = self.handle_exception(exc)
        self.response = self.finalize_response(drf_request, response, *args, **kwargs)
        return self.response

    def _in_transaction(
        self, request: Request, handler: Callable[..., Response], *args: Any, **kwargs: Any
    ) -> Response:
        """The request's one transaction (D-113): begin the idempotency key first, permissions, the handler, then store
        a 2xx response last, so a failure anywhere rolls all of it back (D-199 point 2)."""
        key = idempotency.key_from(request) if self.idempotent else None
        hash_ = idempotency.request_hash(request) if key is not None else ""
        route = idempotency.route(request)
        with request_transaction(_claims(request)):
            if key is not None:
                stored = idempotency.begin(route, key, hash_)
                if stored is not None:
                    return stored
            self.check_permissions(request)
            response = handler(request, *args, **kwargs)
            if key is not None:
                idempotency.finish(route, key, hash_, response)
            return response

    def handle_exception(self, exc: Exception) -> Response:
        response = exception_handler(exc, self.get_exception_handler_context())
        response.exception = True
        return response


def _claims(request: Request) -> Mapping[str, Any] | None:
    return request.auth.claims if isinstance(request.auth, TokenClaims) else None
