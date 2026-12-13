"""Spike (b): tenant identity through the pooled database connection, on Vercel against veryheard-dev.

Run from apps/api with the spike preview's address:  SPIKE_BASE_URL=https://… uv run pytest tests/spikes -s
Skipped otherwise (CI and normal test runs). Steps follow the spike row in stack-and-architecture.md:
1. no session-level SET (static test) and the server's TimeZone is UTC through the pooler;
2. 2,000 requests from two users, interleaved, at concurrency 20 over a pool of 2: every answer matches its token;
3. between requests each pooled connection is back to veryheard_api with empty claims;
4. a request that fails halfway leaves the connections as in 3 and answers problem+json;
5. two users, two rows: the idempotency store keeps one row per caller (D-202 point 4);
6. statement_timeout cancels a 6-second statement at 5 seconds.
"""

from __future__ import annotations

import base64
import json
import statistics
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest

from tests.spikes.common import USERS, Spike, base_url, preview_client, spike

pytestmark = pytest.mark.skipif(not base_url(), reason="spike: set SPIKE_BASE_URL to the spike preview")


HTTP = preview_client() if base_url() else None


@pytest.fixture(scope="module")
def s() -> Spike:
    return spike()


def sub_of(token: str) -> str:
    payload = token.split(".")[1]
    return str(json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))["sub"])


def pool_state(s: Spike) -> dict[str, Any]:
    response = HTTP.get(
        f"{s.base}/v1/_spike/pool-state",
        headers=s.headers(),
    )
    response.raise_for_status()
    return response.json()  # type: ignore[no-any-return]


def assert_clean(state: dict[str, Any]) -> None:
    assert state["connections"], state
    for connection in state["connections"]:
        assert connection["current_user"] == "veryheard_api", connection
        assert connection["role"] == "none", connection
        assert connection["claims"] == "", connection
        assert connection["statement_timeout"] != "5s", connection
        assert connection["time_zone"] == "UTC", connection
        assert connection["parameter_status_time_zone"] == "UTC", connection


def test_step_1_and_3_the_pool_starts_clean_and_in_utc(s: Spike) -> None:
    state = pool_state(s)
    print(f"\npool: max_size={state['pool_max_size']}, connections={len(state['connections'])}")
    assert state["pool_max_size"] == 2
    assert_clean(state)


def test_step_2_interleaved_users_see_only_themselves(s: Spike) -> None:
    tokens = {user: s.token(user) for user in USERS}
    subs = {user: sub_of(token) for user, token in tokens.items()}
    mismatches: list[tuple[str, Any]] = []
    durations: list[float] = []

    def call(index: int) -> None:
        user = USERS[index % 2]
        started = time.perf_counter()
        response = HTTP.get(  # type: ignore[union-attr]
            f"{s.base}/v1/_spike/whoami",
            headers={"x-vercel-protection-bypass": s.bypass, "Authorization": f"Bearer {tokens[user]}"},
        )
        durations.append(time.perf_counter() - started)
        body = response.json() if response.status_code == 200 else {"status": response.status_code}
        if not (
            body.get("uid") == body.get("claims_sub") == subs[user] and body.get("current_user") == "authenticated"
        ):
            mismatches.append((user, body))

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=20) as pool:
        list(pool.map(call, range(2000)))
    elapsed = time.perf_counter() - started
    print(
        f"\n2000 requests in {elapsed:.1f} s; client p50 {statistics.median(durations) * 1000:.0f} ms, "
        f"p95 {statistics.quantiles(durations, n=20)[18] * 1000:.0f} ms; mismatches {len(mismatches)}"
    )
    assert mismatches == []
    assert_clean(pool_state(s))


@pytest.mark.parametrize("mode", ["sql", "python"])
def test_step_4_a_failure_halfway_leaves_the_pool_clean(s: Spike, mode: str) -> None:
    response = HTTP.get(
        f"{s.base}/v1/_spike/fail",
        params={"mode": mode},
        headers=s.headers(USERS[0]),
    )
    assert response.status_code == 500
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json()["code"] == "INTERNAL"
    assert_clean(pool_state(s))


def test_step_5_two_users_two_rows(s: Spike) -> None:
    key = str(uuid.uuid4())

    def remember(user: str) -> dict[str, Any]:
        headers = s.headers(user) | {"Idempotency-Key": key}
        response = HTTP.post(
            f"{s.base}/v1/_spike/remember",
            json={},
            headers=headers,
        )
        assert response.status_code == 201, response.text
        return response.json()  # type: ignore[no-any-return]

    a_first, a_again, b_first = remember(USERS[0]), remember(USERS[0]), remember(USERS[1])
    assert a_first == a_again  # A's own stored row, replayed
    assert a_first["user"] == sub_of(s.token(USERS[0]))
    assert b_first["user"] == sub_of(s.token(USERS[1]))  # B never sees A's row under the same key and route
    assert b_first != a_first


def test_step_6_statement_timeout_holds(s: Spike) -> None:
    started = time.perf_counter()
    response = HTTP.get(
        f"{s.base}/v1/_spike/fail",
        params={"mode": "sleep"},
        headers=s.headers(USERS[0]),
    )
    elapsed = time.perf_counter() - started
    print(f"\npg_sleep(6) answered {response.status_code} after {elapsed:.2f} s")
    assert response.status_code == 503
    assert response.json()["code"] == "UPSTREAM_UNAVAILABLE"
    assert 4.9 < elapsed < 6.5  # 5 s plus the round trip from this Mac
    assert_clean(pool_state(s))
