"""Test-only endpoints that exercise the request pipeline (never shipped: vercel.json excludes tests/).

Each one is an ApiView like a real endpoint, so the tests go through authentication, the request transaction, the role
switch and the error mapping exactly as production requests do.
"""

from __future__ import annotations

import json
import time
import uuid
from typing import Any, ClassVar

import psycopg
from django.db import connection
from django.urls import path
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from tests.conftest import ADMIN_URL
from veryheard.core.errors import ApiError
from veryheard.core.views import ApiView, AuthMode
from veryheard.urls import handler400, handler403, handler404, handler500  # noqa: F401  (Django reads them here)
from veryheard.urls import urlpatterns as api_urlpatterns


def _identity() -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            "select current_user, auth.uid()::text, nullif(current_setting('request.jwt.claims', true), '')::jsonb,"
            " current_setting('statement_timeout'), auth.jwt() ->> 'sub'"
        )
        user, uid, claims, timeout, jwt_sub = cursor.fetchone()
    # Django loads jsonb as text (its JSONField decodes it), so decode here.
    claims = json.loads(claims) if isinstance(claims, str) else claims
    return {"current_user": user, "uid": uid, "claims": claims, "statement_timeout": timeout, "jwt_sub": jwt_sub}


def _rows() -> list[str]:
    with connection.cursor() as cursor:
        cursor.execute("select label from api_test.rows order by label")
        return [label for (label,) in cursor.fetchall()]


class TokenEcho(ApiView):
    """No database: what the authentication step made of the token."""

    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]
    uses_database = False

    def get(self, request: Request) -> Response:
        claims = request.auth
        return Response(
            {
                "user_id": str(claims.user_id),
                "session_id": str(claims.session_id) if claims.session_id else None,
                "aal": claims.aal,
                "is_anonymous": claims.is_anonymous,
            }
        )


class GuestTokenEcho(TokenEcho):
    auth_mode = AuthMode.BEARER_OR_ANONYMOUS


class PublicEcho(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes: ClassVar = [AllowAny]
    uses_database = False

    def get(self, request: Request) -> Response:
        return Response({"user": None if request.user is None else "someone"})


class BodyEcho(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]
    uses_database = False

    def post(self, request: Request) -> Response:
        return Response({"received": request.data})


class WhoAmI(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response(_identity())


class AnonWhoAmI(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes: ClassVar = [AllowAny]

    def get(self, request: Request) -> Response:
        return Response(_identity())


class Rows(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response({"labels": _rows()})


class AnonRows(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes: ClassVar = [AllowAny]

    def get(self, request: Request) -> Response:
        return Response({"labels": _rows()})


class Fail(ApiView):
    """Fails on purpose inside the request transaction, in the way `mode` says."""

    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        mode = request.query_params.get("mode", "")
        with connection.cursor() as cursor:
            if mode == "sql":
                cursor.execute("select 1 / 0")
            elif mode == "python":
                cursor.execute("select 1")
                raise RuntimeError("secret detail that must not reach the client")
            elif mode.startswith("raise:"):
                cursor.execute("select api_test.raise_code(%s)", [mode.removeprefix("raise:")])
            elif mode == "sleep":
                cursor.execute("select pg_sleep(6)")
            elif mode == "write":
                cursor.execute("insert into api_test.rows (owner_id, label) values (auth.uid(), 'written')")
        return Response({"mode": mode, "at": time.time()})


class Crash(ApiView):
    """No database: fails with an exception whose message quotes an email, as a careless message might."""

    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]
    uses_database = False

    def post(self, request: Request) -> Response:
        raise RuntimeError(f"failed for {request.data.get('email')} at step 3")


class LastStatement(ApiView):
    """The statement text the server holds for this request's backend, read from another session, right after the
    request transaction began: what pg_stat_activity (and the dashboard) would show."""

    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        pid = connection.connection.info.backend_pid
        with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
            row = admin.execute("select query from pg_catalog.pg_stat_activity where pid = %s", (pid,)).fetchone()
        return Response({"query": row[0] if row else None})


urlpatterns = [
    *api_urlpatterns,
    path("probe/token", TokenEcho.as_view()),
    path("probe/guest-token", GuestTokenEcho.as_view()),
    path("probe/public", PublicEcho.as_view()),
    path("probe/body", BodyEcho.as_view()),
    path("probe/whoami", WhoAmI.as_view()),
    path("probe/anon-whoami", AnonWhoAmI.as_view()),
    path("probe/rows", Rows.as_view()),
    path("probe/anon-rows", AnonRows.as_view()),
    path("probe/fail", Fail.as_view()),
    path("probe/last-statement", LastStatement.as_view()),
    path("probe/crash", Crash.as_view()),
]


# --- Part 2: throttles, idempotency, Turnstile ----------------------------------------------------------------------


class ThrottledPublic(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes: ClassVar = [AllowAny]
    throttle_scope = "probe_tiny"
    uses_database = False

    def get(self, request: Request) -> Response:
        return Response({"ok": True})


class ThrottledPublicThenFails(ThrottledPublic):
    throttle_scope = "probe_tiny_fail"

    def get(self, request: Request) -> Response:
        raise RuntimeError("fails after the throttle counted it")


class ThrottledUser(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]
    throttle_scope = "probe_user"
    uses_database = False

    def get(self, request: Request) -> Response:
        return Response({"ok": True})


class CreateThing(ApiView):
    """A create under an organisation's path, as /v1/orgs/{org_id}/... endpoints will be."""

    auth_mode = AuthMode.BEARER
    permission_classes: ClassVar = [IsAuthenticated]
    idempotent = True

    def post(self, request: Request, org_id: uuid.UUID) -> Response:
        if request.query_params.get("fail") == "1":
            raise RuntimeError("the create failed")
        if request.query_params.get("status") == "409":
            raise ApiError("CONFLICT")
        return Response({"id": str(uuid.uuid4()), "org_id": str(org_id), "name": request.data.get("name")}, status=201)


class TurnstileProtected(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes: ClassVar = [AllowAny]
    turnstile = True
    uses_database = False

    def post(self, request: Request) -> Response:
        return Response({"ok": True})


urlpatterns += [
    path("probe/throttled", ThrottledPublic.as_view()),
    path("probe/throttled-then-fails", ThrottledPublicThenFails.as_view()),
    path("probe/throttled-user", ThrottledUser.as_view()),
    path("probe/orgs/<uuid:org_id>/things", CreateThing.as_view()),
    path("probe/turnstile", TurnstileProtected.as_view()),
]
