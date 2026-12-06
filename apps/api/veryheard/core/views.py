"""ApiView: the base of every endpoint (docs/architecture/api-boundary.md §2, request lifecycle).

Order: request id and headers (middleware) → authentication by the declared mode → throttles → one database
transaction as the caller (veryheard.core.db) → permission classes → handler. Every error, wherever it is raised,
becomes problem+json. An endpoint must declare `auth_mode` and `permission_classes` itself
(tests/test_static_rules.py).
"""

from __future__ import annotations

from collections.abc import Callable
from enum import StrEnum
from typing import Any, ClassVar

import structlog
from django.http import HttpRequest
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from veryheard.core.auth import TokenClaims
from veryheard.core.db import request_transaction
from veryheard.core.errors import ApiError, exception_handler


class AuthMode(StrEnum):
    """The contract's security schemes (docs/contracts/http/README.md › Auth)."""

    BEARER = "bearer"  # a signed-in account; Supabase anonymous users get AUTH_REQUIRED
    BEARER_OR_ANONYMOUS = "bearer-or-anonymous"  # any valid token, anonymous Supabase users included (D-087)
    NONE = "none"  # public: no token read at all, runs as `anon`


class ApiView(APIView):
    # OPTIONS is not part of the contract: it answers 405 like any other unsupported method, and `Allow` does not list
    # it. CORS preflight is answered by middleware before any view (M0.4 part 2).
    http_method_names: ClassVar[list[str]] = ["get", "post", "put", "patch", "delete", "head"]  # type: ignore[misc]
    auth_mode: ClassVar[AuthMode]
    # False only for endpoints that never touch the database, or that open their own transaction to report its
    # failure (health).
    uses_database: ClassVar[bool] = True

    def get_authenticators(self) -> list[Any]:
        if self.auth_mode is AuthMode.NONE:
            return []
        return list(super().get_authenticators())

    def initial(self, request: Request, *args: Any, **kwargs: Any) -> None:
        """DRF's initial() without the permission check, which runs inside the request transaction instead."""
        self.format_kwarg = self.get_format_suffix(**kwargs)
        request.accepted_renderer, request.accepted_media_type = self.perform_content_negotiation(request)
        request.version, request.versioning_scheme = self.determine_version(request, *args, **kwargs)
        self.perform_authentication(request)
        self.check_auth_mode(request)
        self.check_throttles(request)

    def check_auth_mode(self, request: Request) -> None:
        if self.auth_mode is AuthMode.NONE:
            return
        claims = request.auth
        if not isinstance(claims, TokenClaims):
            raise ApiError("NOT_AUTHENTICATED")
        structlog.contextvars.bind_contextvars(user_id=str(claims.user_id))
        if claims.is_anonymous and self.auth_mode is AuthMode.BEARER:
            raise ApiError("AUTH_REQUIRED")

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
            self.initial(drf_request, *args, **kwargs)
            handler = self._handler(drf_request)
            if self.uses_database and handler != self.http_method_not_allowed:
                claims = drf_request.auth.claims if isinstance(drf_request.auth, TokenClaims) else None
                with request_transaction(claims):
                    self.check_permissions(drf_request)
                    response = handler(drf_request, *args, **kwargs)
            else:
                self.check_permissions(drf_request)
                response = handler(drf_request, *args, **kwargs)
        except Exception as exc:  # noqa: BLE001 — every failure becomes problem+json
            response = self.handle_exception(exc)
        self.response = self.finalize_response(drf_request, response, *args, **kwargs)
        return self.response

    def handle_exception(self, exc: Exception) -> Response:
        response = exception_handler(exc, self.get_exception_handler_context())
        response.exception = True
        return response
