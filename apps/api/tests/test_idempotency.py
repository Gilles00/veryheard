"""Idempotent creates (D-115, D-199 point 2; contracts/http/README.md › Creates).

Written from the contract before the implementation. A create needs an Idempotency-Key (UUID). Inside the request's
one transaction the key is begun first and finished last: a replay of the same key, route and body returns the stored
response; the same key with another body is 422 IDEMPOTENCY_MISMATCH; the route is the method and the concrete path,
so the same key and body under another organisation's path is a new request; only a 2xx is stored, so a failed request
leaves nothing and its retry runs again.
"""

from __future__ import annotations

import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from django.db import connections
from django.test import Client

from tests.conftest import ProbeUsers, TokenFactory, admin_query, bearer

pytestmark = [pytest.mark.urls("tests.probe_urls"), pytest.mark.database]


def create(
    client: Client, token: str, org_id: uuid.UUID, key: str | None, body: dict[str, Any], query: str = ""
) -> Any:
    headers = bearer(token) | ({"HTTP_IDEMPOTENCY_KEY": key} if key is not None else {})
    return client.post(
        f"/probe/orgs/{org_id}/things{query}", data=body, content_type="application/json", secure=True, **headers
    )


def stored(key: str) -> int:
    return admin_query("select count(*) from private.idempotency_keys where key = %s::uuid", (key,))[0][0]


def test_a_replay_returns_the_stored_response(client: Client, make_token: TokenFactory, database: ProbeUsers) -> None:
    token, org, key = make_token(), uuid.uuid4(), str(uuid.uuid4())
    first = create(client, token, org, key, {"name": "Returns desk"})
    assert first.status_code == 201
    again = create(client, token, org, key, {"name": "Returns desk"})
    assert again.status_code == 201
    assert again.json() == first.json()  # the same new id: the handler did not run twice
    assert stored(key) == 1


def test_the_same_key_with_another_body_is_a_mismatch(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    token, org, key = make_token(), uuid.uuid4(), str(uuid.uuid4())
    assert create(client, token, org, key, {"name": "Returns desk"}).status_code == 201
    response = create(client, token, org, key, {"name": "Billing desk"})
    assert response.status_code == 422
    assert response.json()["code"] == "IDEMPOTENCY_MISMATCH"


def test_the_body_is_compared_as_json_not_as_bytes(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    token, org, key = make_token(), uuid.uuid4(), str(uuid.uuid4())
    path = f"/probe/orgs/{org}/things"
    headers = bearer(token) | {"HTTP_IDEMPOTENCY_KEY": key}
    first = client.post(path, data='{"name": "A", "size": 1}', content_type="application/json", secure=True, **headers)
    again = client.post(path, data='{"size":1,"name":"A"}', content_type="application/json", secure=True, **headers)
    assert again.status_code == 201
    assert again.json() == first.json()


def test_the_same_key_under_another_organisations_path_is_a_new_request(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    token, key = make_token(), str(uuid.uuid4())
    first = create(client, token, uuid.uuid4(), key, {"name": "Returns desk"})
    other_org = uuid.uuid4()
    second = create(client, token, other_org, key, {"name": "Returns desk"})
    assert second.status_code == 201
    assert second.json()["org_id"] == str(other_org)
    assert second.json()["id"] != first.json()["id"]
    assert stored(key) == 2


def test_another_caller_with_the_same_key_is_a_new_request(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    org, key = uuid.uuid4(), str(uuid.uuid4())
    first = create(client, make_token(), org, key, {"name": "Returns desk"})
    second = create(client, make_token(), org, key, {"name": "Returns desk"})
    assert second.json()["id"] != first.json()["id"]


def test_a_failed_request_stores_nothing_and_its_retry_runs(
    client: Client, make_token: TokenFactory, database: ProbeUsers
) -> None:
    token, org, key = make_token(), uuid.uuid4(), str(uuid.uuid4())
    assert create(client, token, org, key, {"name": "Returns desk"}, query="?fail=1").status_code == 500
    assert create(client, token, org, key, {"name": "Returns desk"}, query="?status=409").status_code == 409
    assert stored(key) == 0
    assert create(client, token, org, key, {"name": "Returns desk"}).status_code == 201
    assert stored(key) == 1


@pytest.mark.parametrize("key", [None, "", "not-a-uuid", "123"])
def test_a_create_needs_a_uuid_idempotency_key(
    client: Client, make_token: TokenFactory, database: ProbeUsers, key: str | None
) -> None:
    response = create(client, make_token(), uuid.uuid4(), key, {"name": "Returns desk"})
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_FAILED"
    assert body["fields"] == {"idempotency_key": ["REQUIRED" if not key else "INVALID"]}


def test_duplicates_in_flight_run_the_create_once(make_token: TokenFactory, database: ProbeUsers) -> None:
    """A duplicate waits on the first one's lock, then replays its response (D-199 point 2)."""
    token, org, key = make_token(), uuid.uuid4(), str(uuid.uuid4())

    def send(_: int) -> dict[str, Any]:
        try:
            return create(Client(), token, org, key, {"name": "Returns desk"}).json()  # type: ignore[no-any-return]
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(send, range(4)))
    assert len({result["id"] for result in results}) == 1
    assert stored(key) == 1
