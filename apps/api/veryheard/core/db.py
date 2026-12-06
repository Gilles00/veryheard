"""Who the database sees (D-113).

The API logs in as `veryheard_api`, which owns nothing and has no privileges of its own. Every request runs in one
transaction that first switches, for that transaction only, to the caller's role (`authenticated`, or `anon` for
public endpoints) with the caller's verified claims, so `auth.uid()`, RLS and the SQL commands see the caller as if
they had connected themselves. Nothing is set for the session: through Supavisor's transaction mode the next
transaction on the server connection may be someone else's.

`service_worker` (system functions only) is reachable only from functions decorated `@system_task` (jobs, webhooks).
This module is the only place in the API that switches roles (tests/test_static_rules.py).
"""

from __future__ import annotations

import functools
import json
from collections.abc import Callable, Iterator, Mapping, Sequence
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

import psycopg
from django.core.exceptions import ImproperlyConfigured
from django.db import connection, transaction

REQUEST_STATEMENT_TIMEOUT = "5s"  # AI and exports use job queues instead of long statements
SYSTEM_STATEMENT_TIMEOUT = "30s"

# One round trip, everything local to the transaction (is_local = true): the role, the claims, the timeout, and the
# legacy claim settings cleared, because Supabase's auth.jwt(), auth.uid(), auth.role() and auth.email() read those
# first; a session-level value left on a pooled connection (by injected SQL, D-199 note) can then never decide who the
# caller is.
_SET_TRANSACTION_CONTEXT = (
    "select set_config('role', %s, true), set_config('request.jwt.claims', %s, true),"
    " set_config('request.jwt.claim', '', true), set_config('request.jwt.claim.sub', '', true),"
    " set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claim.email', '', true),"
    " set_config('statement_timeout', %s, true)"
)

_in_system_task: ContextVar[bool] = ContextVar("veryheard_in_system_task", default=False)


def execute_bound(sql: str, params: Sequence[Any]) -> list[tuple[Any, ...]]:
    """Run one statement with its parameters bound on the server and return its rows.

    psycopg's own cursor binds on the server, so values that can be personal data (the claims, a stored response)
    travel as bind parameters and never appear in the statement text that pg_stat_activity and the server's error log
    show; Django's cursors bind on the client. No statement is prepared (prepare_threshold is None), which transaction
    pooling needs. wrap_database_errors turns psycopg's errors into Django's, as Django's own cursors do, so a dropped
    or stale connection is a 503 UPSTREAM_UNAVAILABLE like any other database failure, not a 500.
    """
    connection.ensure_connection()
    with connection.wrap_database_errors, psycopg.Cursor(connection.connection) as cursor:
        cursor.execute(sql, params)
        return cursor.fetchall() if cursor.description else []


def _begin(role: str, claims: Mapping[str, Any], statement_timeout: str) -> None:
    execute_bound(
        _SET_TRANSACTION_CONTEXT,
        (role, json.dumps(dict(claims), separators=(",", ":"), default=str), statement_timeout),
    )


@contextmanager
def request_transaction(claims: Mapping[str, Any] | None) -> Iterator[None]:
    """The request's one transaction: as `authenticated` with the verified claims, or as `anon` when claims is None."""
    if connection.in_atomic_block:
        raise RuntimeError("the request transaction must be the outermost transaction")
    if claims is not None and claims.get("role") != "authenticated":
        raise RuntimeError("request claims must come from a verified token for role authenticated")
    role = "authenticated" if claims is not None else "anon"
    with transaction.atomic():
        _begin(role, claims if claims is not None else {"role": "anon"}, REQUEST_STATEMENT_TIMEOUT)
        yield


def system_task[**P, R](func: Callable[P, R]) -> Callable[P, R]:
    """Marks code that may act as `service_worker` (D-113): job consumers and webhook processing, never a request
    handler. Writes made this way are audited with actor `system` by the SQL functions they call."""

    @functools.wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        token = _in_system_task.set(True)
        try:
            return func(*args, **kwargs)
        finally:
            _in_system_task.reset(token)

    wrapper.__veryheard_system_task__ = True  # type: ignore[attr-defined]
    return wrapper


@contextmanager
def system_transaction(statement_timeout: str = SYSTEM_STATEMENT_TIMEOUT) -> Iterator[None]:
    """A transaction as `service_worker`. Refused outside a @system_task function."""
    if not _in_system_task.get():
        raise ImproperlyConfigured("service_worker is only available inside a @system_task function (D-113)")
    if connection.in_atomic_block:
        raise RuntimeError("the system transaction must be the outermost transaction")
    with transaction.atomic():
        _begin("service_worker", {"role": "service_worker"}, statement_timeout)
        yield
