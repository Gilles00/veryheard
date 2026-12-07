"""GET /v1/health (docs/contracts/http/paths/public.yaml › health; internal.md; D-202 point 6).

Public and token-free, for uptime checks. The database is checked as `anon` through the same request transaction as
any public request, so a broken role switch or pooler shows here. `queues` reports whether pgmq is installed until the
first queue exists. A failure is a 503 naming only the failing components.
"""

from __future__ import annotations

from typing import Any

import structlog
from django.conf import settings
from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema
from psycopg_pool import PoolTimeout
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from veryheard.core.auth import get_jwks_cache
from veryheard.core.db import request_transaction
from veryheard.core.errors import ApiError
from veryheard.core.schema import problems
from veryheard.core.views import ApiView, AuthMode

log = structlog.get_logger(__name__)


class HealthSerializer(serializers.Serializer[Any]):
    status = serializers.CharField()
    db = serializers.CharField()
    queues = serializers.CharField()
    jwks = serializers.CharField()
    version = serializers.CharField()


class HealthView(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes = (AllowAny,)
    throttle_scope = "public_ip"
    # When the limiter's database cannot answer, health still runs and reports `db` as failing.
    throttle_fail_open = True
    uses_database = False  # opens its own transaction, so a database failure is a 503 that names `db`

    @extend_schema(operation_id="getHealth", responses={200: HealthSerializer, **problems(429, 503)})
    def get(self, request: Request) -> Response:
        components = {"db": "fail", "queues": "fail", "jwks": "fail"}
        try:
            with request_transaction(None), connection.cursor() as cursor:
                cursor.execute("select exists (select 1 from pg_catalog.pg_extension where extname = 'pgmq')")
                row = cursor.fetchone()
            components["db"] = "ok"
            components["queues"] = "ok" if row and row[0] else "fail"
        except (DatabaseError, PoolTimeout) as exc:
            log.error("health_database_failed", error=type(exc).__name__)  # a Sentry event (D-208)
        components["jwks"] = "ok" if get_jwks_cache().check() else "fail"

        failing = [name for name, state in components.items() if state != "ok"]
        if failing:
            raise ApiError("UPSTREAM_UNAVAILABLE", detail="Unavailable: " + ", ".join(failing))
        return Response({"status": "ok", **components, "version": settings.APP_VERSION})
