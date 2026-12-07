"""M0.4 spike endpoints (docs/architecture/decisions/stack-and-architecture.md › M0 spike results).

Only on the spike/m0-api branch and its Vercel preview (behind Vercel Authentication); never merged.
"""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import Iterator
from typing import Any

import structlog
from django.db import connection, connections
from django.http import StreamingHttpResponse
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from veryheard.core.views import ApiView, AuthMode

log = structlog.get_logger(__name__)


def _identity() -> dict[str, Any]:
    with connection.cursor() as cursor:
        cursor.execute(
            "select current_user, auth.uid()::text, current_setting('request.jwt.claims', true),"
            " current_setting('statement_timeout'), current_setting('TimeZone')"
        )
        user, uid, claims, timeout, zone = cursor.fetchone()
    claims = json.loads(claims) if claims else None
    return {
        "current_user": user,
        "uid": uid,
        "claims_sub": (claims or {}).get("sub"),
        "statement_timeout": timeout,
        "time_zone": zone,
    }


class WhoAmI(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes = (IsAuthenticated,)
    throttle_scope = None

    def get(self, request: Request) -> Response:
        return Response(_identity())


class Remember(ApiView):
    """Spike (b) step 5 on dev: the idempotency store holds one row per caller (private.uid()), D-202 point 4."""

    auth_mode = AuthMode.BEARER
    permission_classes = (IsAuthenticated,)
    throttle_scope = None
    idempotent = True

    def post(self, request: Request) -> Response:
        return Response({"user": _identity()["uid"], "at": time.time()}, status=201)


class PoolState(ApiView):
    """Spike (b) step 3: what the next borrower of each pooled connection would see, outside any request."""

    auth_mode = AuthMode.NONE
    permission_classes = (AllowAny,)
    throttle_scope = None
    uses_database = False

    def get(self, request: Request) -> Response:
        connections["default"].close()
        pool = connections["default"].pool
        borrowed = []
        states = []
        try:
            for _ in range(pool.max_size):
                borrowed.append(pool.getconn(timeout=5))
            for raw in borrowed:
                row = raw.execute(
                    "select current_user, current_setting('role'), coalesce(current_setting('request.jwt.claims',"
                    " true), ''), current_setting('statement_timeout'), current_setting('TimeZone')"
                ).fetchone()
                states.append(
                    {
                        "current_user": row[0],
                        "role": row[1],
                        "claims": row[2],
                        "statement_timeout": row[3],
                        "time_zone": row[4],
                        "parameter_status_time_zone": raw.info.parameter_status("TimeZone"),
                    }
                )
        finally:
            for raw in borrowed:
                pool.putconn(raw)
        return Response({"pool_max_size": pool.max_size, "connections": states})


class Fail(ApiView):
    auth_mode = AuthMode.BEARER
    permission_classes = (IsAuthenticated,)
    throttle_scope = None

    def get(self, request: Request) -> Response:
        mode = request.query_params.get("mode")
        with connection.cursor() as cursor:
            if mode == "sql":
                cursor.execute("select 1 / 0")
            elif mode == "python":
                cursor.execute("select 1")
                raise RuntimeError("spike: a failure after a query")
            elif mode == "sleep":
                cursor.execute("select pg_sleep(6)")
        return Response({"mode": mode})


def _events(seconds: float, interval: float) -> Iterator[bytes]:
    started = time.monotonic()
    count = 0
    try:
        yield b": stream open\n\n"
        while time.monotonic() - started < seconds:
            count += 1
            data = json.dumps({"n": count, "server_s": round(time.monotonic() - started, 3)})
            yield f"event: delta\ndata: {data}\n\n".encode()
            time.sleep(interval)
        yield b"event: done\ndata: {}\n\n"
        log.info("spike_stream_done", events=count, seconds=round(time.monotonic() - started, 2))
    except GeneratorExit:
        log.info("spike_stream_closed_by_client", events=count, seconds=round(time.monotonic() - started, 2))
        raise


class Stream(ApiView):
    """Spike (c): one delta every 200 ms for 60 s, then done (WSGI StreamingHttpResponse)."""

    auth_mode = AuthMode.NONE
    permission_classes = (AllowAny,)
    throttle_scope = None
    uses_database = False

    def get(self, request: Request) -> StreamingHttpResponse:
        seconds = min(float(request.query_params.get("seconds", "60")), 120.0)
        response = StreamingHttpResponse(_events(seconds, 0.2), content_type="text/event-stream")
        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"
        return response


async def astream(request: Any) -> StreamingHttpResponse:
    """Spike (c) under ASGI: the same events from an async generator, which Django cancels when the client leaves."""
    seconds = min(float(request.GET.get("seconds", "60")), 120.0)

    async def events() -> Any:
        started = time.monotonic()
        count = 0
        try:
            yield b": stream open\n\n"
            while time.monotonic() - started < seconds:
                count += 1
                data = json.dumps({"n": count, "server_s": round(time.monotonic() - started, 3)})
                yield f"event: delta\ndata: {data}\n\n".encode()
                await asyncio.sleep(0.2)
            yield b"event: done\ndata: {}\n\n"
            log.info("spike_astream_done", events=count, seconds=round(time.monotonic() - started, 2))
        except asyncio.CancelledError:
            log.info("spike_astream_closed_by_client", events=count, seconds=round(time.monotonic() - started, 2))
            raise

    response = StreamingHttpResponse(events(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response
