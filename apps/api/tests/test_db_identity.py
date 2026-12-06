"""Request identity in the database (D-113; spike (b) in docs/architecture/decisions/stack-and-architecture.md).

Written from the contract before the implementation. Every request runs in one transaction that starts as the
caller's role with the caller's verified claims, so RLS decides what it sees; nothing of that is left on the pooled
connection afterwards, not even after a failure; `service_worker` is reachable only from `@system_task` code; a
statement runs at most 5 seconds. Needs the local Supabase stack (CI).
"""

from __future__ import annotations

import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import psycopg
import pytest
from django.core.exceptions import ImproperlyConfigured
from django.db import DatabaseError, connection, connections, transaction
from django.test import Client

from tests.conftest import ProbeUsers, TokenFactory, bearer
from veryheard.core import db

pytestmark = [pytest.mark.urls("tests.probe_urls"), pytest.mark.database]


def get(client: Client, path: str, **headers: Any) -> Any:
    return client.get(path, secure=True, **headers)


def pooled_connection_states() -> list[dict[str, Any]]:
    """What the next borrower of each pooled server connection would see, read outside any request transaction.

    The test client keeps this thread's connection between requests, so it goes back to the pool first; then every
    connection the pool can hand out is borrowed at once, so the one that served the request is among them.
    """
    connections["default"].close()
    pool = connections["default"].pool
    assert pool is not None, "the API must use the psycopg pool"
    borrowed = []
    try:
        for _ in range(pool.max_size):
            borrowed.append(pool.getconn(timeout=5))
        states = []
        for raw in borrowed:
            row = raw.execute(
                "select current_user, current_setting('role'), coalesce(current_setting('request.jwt.claims', true),"
                " ''), current_setting('statement_timeout'), current_setting('TimeZone')"
            ).fetchone()
            assert row is not None
            user, role, claims, timeout, zone = row
            states.append(
                {"current_user": user, "role": role, "claims": claims, "statement_timeout": timeout, "time_zone": zone}
            )
        return states
    finally:
        for raw in borrowed:
            pool.putconn(raw)


def assert_clean(states: list[dict[str, Any]]) -> None:
    assert states
    for state in states:
        assert state["current_user"] == "veryheard_api"
        assert state["role"] == "none"
        assert state["claims"] == ""
        assert state["statement_timeout"] != "5s"
        assert state["time_zone"] == "UTC"


def test_the_server_reports_utc_so_django_sends_no_session_set(database: ProbeUsers) -> None:
    """Django sends SET TIME ZONE, a session setting, when the server's zone is not TIME_ZONE (spike (b) step 1)."""
    params = connections["default"].get_connection_params()
    with psycopg.connect(**{key: value for key, value in params.items() if key != "cursor_factory"}) as raw:
        assert raw.info.parameter_status("TimeZone") == "UTC"


def test_request_runs_as_authenticated_with_its_own_claims(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    user_id = uuid.uuid4()
    body = get(client, "/probe/whoami", **bearer(make_token(sub=str(user_id)))).json()
    assert body["current_user"] == "authenticated"
    assert body["uid"] == str(user_id)
    assert body["claims"]["sub"] == str(user_id)
    assert body["claims"]["role"] == "authenticated"
    assert body["statement_timeout"] == "5s"


def test_public_request_runs_as_anon_with_no_user(client: Client, database: ProbeUsers) -> None:
    body = get(client, "/probe/anon-whoami").json()
    assert body["current_user"] == "anon"
    assert body["uid"] is None
    assert body["claims"] == {"role": "anon"}


def test_rls_applies_two_users_two_rows(client: Client, make_token: TokenFactory, database: ProbeUsers) -> None:
    assert get(client, "/probe/rows", **bearer(make_token(sub=str(database.a)))).json() == {"labels": ["a1", "a2"]}
    assert get(client, "/probe/rows", **bearer(make_token(sub=str(database.b)))).json() == {"labels": ["b1"]}
    assert get(client, "/probe/rows", **bearer(make_token())).json() == {"labels": []}
    assert get(client, "/probe/anon-rows").json() == {"labels": []}


def test_a_client_sent_sub_cannot_widen_access(client: Client, make_token: TokenFactory, database: ProbeUsers) -> None:
    """Only the verified token decides who the caller is; headers and query strings do not."""
    response = get(
        client,
        f"/probe/rows?sub={database.a}",
        HTTP_X_USER_ID=str(database.a),
        **bearer(make_token(sub=str(database.b))),
    )
    assert response.json() == {"labels": ["b1"]}


def test_the_claims_never_appear_in_the_statement_text(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    """Bound on the server: pg_stat_activity and the server log show placeholders, not the email or the user id."""
    user_id = uuid.uuid4()
    body = get(
        client, "/probe/last-statement", **bearer(make_token(sub=str(user_id), email="maya.chen@veryheard.test"))
    )
    query = body.json()["query"]
    assert query is not None
    assert query != "<insufficient privilege>", "the test's admin role must be able to read pg_stat_activity"
    assert "set_config('role'" in query
    assert "$2" in query
    assert "maya.chen" not in query
    assert str(user_id) not in query


def test_a_session_level_claim_left_on_a_connection_cannot_change_the_caller(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    """auth.uid() reads request.jwt.claim.sub before request.jwt.claims; the request transaction clears it locally."""
    connections["default"].close()
    pool = connections["default"].pool
    assert pool is not None
    poisoned = [pool.getconn(timeout=5) for _ in range(pool.max_size)]
    try:
        for raw in poisoned:
            raw.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(database.a),))
            raw.execute("select set_config('request.jwt.claim', %s, false)", (json.dumps({"sub": str(database.a)}),))
    finally:
        for raw in poisoned:
            pool.putconn(raw)
    try:
        user_id = uuid.uuid4()
        body = get(client, "/probe/whoami", **bearer(make_token(sub=str(user_id)))).json()
        assert body["uid"] == str(user_id)
        assert body["jwt_sub"] == str(user_id), "auth.jwt() must read this request's claims"
        assert get(client, "/probe/rows", **bearer(make_token(sub=str(user_id)))).json() == {"labels": []}
    finally:
        # Throw the poisoned connections away so no later test inherits them.
        connections["default"].close()
        connections["default"].close_pool()


def test_a_broken_connection_at_the_first_statement_is_503_not_500(
    client: Client, make_token: TokenFactory, database: ProbeUsers, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A stale or dropped pooled connection fails on the request's first statement: 503, like any database outage."""

    class Broken(psycopg.Cursor):  # type: ignore[type-arg]
        def execute(self, *args: Any, **kwargs: Any) -> Any:
            raise psycopg.OperationalError("server closed the connection unexpectedly")

    monkeypatch.setattr(db.psycopg, "Cursor", Broken)
    response = get(client, "/probe/whoami", **bearer(make_token()))
    assert response.status_code == 503
    assert response.json()["code"] == "UPSTREAM_UNAVAILABLE"
    health = client.get("/v1/health", secure=True)
    assert health.status_code == 503
    assert health.json()["detail"] == "Unavailable: db, queues"


def test_nothing_is_left_on_the_pooled_connection(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    for _ in range(3):
        get(client, "/probe/whoami", **bearer(make_token()))
        get(client, "/probe/anon-whoami")
    assert_clean(pooled_connection_states())


@pytest.mark.parametrize(
    ("mode", "status", "code"),
    [("sql", 500, "INTERNAL"), ("python", 500, "INTERNAL"), ("write", 403, "FORBIDDEN")],
)
def test_a_failed_request_rolls_back_and_leaves_the_connection_clean(
    client: Client, make_token: TokenFactory, database: ProbeUsers, mode: str, status: int, code: str
) -> None:
    response = get(client, f"/probe/fail?mode={mode}", **bearer(make_token()))
    assert response.status_code == status
    assert response["Content-Type"] == "application/problem+json"
    body = response.json()
    assert body["code"] == code
    assert "secret detail" not in response.content.decode()
    assert "Traceback" not in response.content.decode()
    assert_clean(pooled_connection_states())
    # The next request on the same pool works normally.
    assert get(client, "/probe/whoami", **bearer(make_token())).status_code == 200


@pytest.mark.parametrize(
    ("raised", "status", "code"),
    [
        ("CONFLICT", 409, "CONFLICT"),
        ("VALIDATION_FAILED", 422, "VALIDATION_FAILED"),
        ("NOT_FOUND", 404, "NOT_FOUND"),
        ("MFA_REQUIRED", 403, "MFA_REQUIRED"),
        ("RATE_LIMITED", 429, "RATE_LIMITED"),
        ("SOMETHING_NEW", 500, "INTERNAL"),
    ],
)
def test_sql_p0001_codes_become_problem_json(
    client: Client, make_token: TokenFactory, database: ProbeUsers, raised: str, status: int, code: str
) -> None:
    response = get(client, f"/probe/fail?mode=raise:{raised}", **bearer(make_token()))
    assert response.status_code == status
    body = response.json()
    assert body["code"] == code
    assert "internal detail" not in response.content.decode(), "SQL detail is for logs, not clients"


def test_statement_timeout_cancels_a_long_statement(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    response = get(client, "/probe/fail?mode=sleep", **bearer(make_token()))
    assert response.status_code == 503
    assert response.json()["code"] == "UPSTREAM_UNAVAILABLE"
    assert_clean(pooled_connection_states())


def test_interleaved_users_each_see_only_themselves(make_token: TokenFactory, database: ProbeUsers) -> None:
    """Spike (b) step 2 in CI: many requests from two users at once over a pool of two connections."""
    tokens = {str(database.a): make_token(sub=str(database.a)), str(database.b): make_token(sub=str(database.b))}

    def call(index: int) -> tuple[str, str, str]:
        expected = str(database.a) if index % 2 == 0 else str(database.b)
        try:
            body = Client().get("/probe/whoami", secure=True, **bearer(tokens[expected])).json()
            return expected, body["uid"], body["claims"]["sub"]
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(call, range(200)))
    mismatches = [result for result in results if not result[0] == result[1] == result[2]]
    assert mismatches == []
    assert_clean(pooled_connection_states())


def test_veryheard_api_alone_can_read_nothing(database: ProbeUsers) -> None:
    """Outside a request transaction the API's login has no privileges: a query that skipped the pipeline fails."""
    with pytest.raises(DatabaseError), connection.cursor() as cursor:
        cursor.execute("select label from api_test.rows")


def test_request_transaction_refuses_to_nest(database: ProbeUsers) -> None:
    with transaction.atomic(), pytest.raises(RuntimeError):  # noqa: SIM117
        with db.request_transaction(None):
            pass


# --- @system_task (D-113) -----------------------------------------------------------------------------------------


def test_service_worker_needs_system_task(database: ProbeUsers) -> None:
    with pytest.raises(ImproperlyConfigured), db.system_transaction():
        pass


def test_system_task_runs_as_service_worker(database: ProbeUsers) -> None:
    @db.system_task
    def job() -> dict[str, Any]:
        with db.system_transaction(), connection.cursor() as cursor:
            cursor.execute("select current_user, current_setting('request.jwt.claims', true)")
            user, claims = cursor.fetchone()
        return {"user": user, "claims": json.loads(claims)}

    assert job() == {"user": "service_worker", "claims": {"role": "service_worker"}}
    assert_clean(pooled_connection_states())


def test_system_task_marking_does_not_leak_to_the_caller(database: ProbeUsers) -> None:
    @db.system_task
    def job() -> None:
        return None

    job()
    with pytest.raises(ImproperlyConfigured), db.system_transaction():
        pass
