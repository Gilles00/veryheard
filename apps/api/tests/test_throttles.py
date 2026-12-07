"""Throttles (D-131, D-199; api-boundary.md §2 step 4; security-testing.md › rate limits).

Written from the contract before the implementation. Each limit is counted by private.rate_limit_hit in its own
transaction, committed before the request's own, as the request's role (anon or authenticated): a request that fails
later has still been counted, and a refused one is not. Over the limit is 429 RATE_LIMITED with Retry-After from
retry_after_seconds. Personal-data subjects (IP, IP prefix) reach the database only as an HMAC.
"""

from __future__ import annotations

import random
import re
import uuid
from typing import Any

import pytest
from django.test import Client
from pytest_django.fixtures import Settings as SettingsWrapper

from tests.conftest import ProbeUsers, TokenFactory, admin_query, bearer
from veryheard.core import throttles

pytestmark = [pytest.mark.urls("tests.probe_urls")]


def an_ip() -> str:
    """A fresh documentation-range address per test, so counts in the shared test database never collide."""
    return f"198.51.100.{random.randint(1, 254)}"


@pytest.fixture
def limits(settings: SettingsWrapper) -> None:
    settings.THROTTLES_ENABLED = True
    settings.THROTTLE_SCOPES = {
        **settings.THROTTLE_SCOPES,
        "probe_tiny": [("ip", 2, 60)],
        "probe_tiny_fail": [("ip", 1, 60)],
        "probe_user": [("user", 2, 60)],
    }


def get(client: Client, path: str, ip: str, **headers: Any) -> Any:
    return client.get(path, secure=True, REMOTE_ADDR=ip, **headers)


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_over_the_limit_is_429_with_retry_after(client: Client, database: ProbeUsers) -> None:
    ip = an_ip()
    assert get(client, "/probe/throttled", ip).status_code == 200
    assert get(client, "/probe/throttled", ip).status_code == 200
    response = get(client, "/probe/throttled", ip)
    assert response.status_code == 429
    assert response["Content-Type"] == "application/problem+json"
    assert response.json()["code"] == "RATE_LIMITED"
    assert 1 <= int(response["Retry-After"]) <= 60
    # Another address has its own count.
    assert get(client, "/probe/throttled", an_ip()).status_code == 200


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_refused_requests_are_not_counted(client: Client, database: ProbeUsers) -> None:
    ip = an_ip()
    for _ in range(2):
        get(client, "/probe/throttled", ip)
    for _ in range(5):
        assert get(client, "/probe/throttled", ip).status_code == 429
    key = throttles.limit_key("probe_tiny", "ip", ip)
    rows = admin_query("select cardinality(hits) from private.rate_limit_buckets where key = %s", (key,))
    assert rows == [(2,)]


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_a_request_that_fails_after_the_throttle_is_still_counted(client: Client, database: ProbeUsers) -> None:
    """D-199: the hit commits in its own transaction before the request's, so failing later does not undo it."""
    ip = an_ip()
    assert get(client, "/probe/throttled-then-fails", ip).status_code == 500
    assert get(client, "/probe/throttled-then-fails", ip).status_code == 429


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_ip_subjects_reach_the_database_only_as_an_hmac(client: Client, database: ProbeUsers) -> None:
    ip = an_ip()
    get(client, "/probe/throttled", ip)
    keys = [
        key for (key,) in admin_query("select key from private.rate_limit_buckets where key like %s", ("probe_tiny:%",))
    ]
    assert keys
    assert not [key for key in keys if ip in key]
    assert throttles.limit_key("probe_tiny", "ip", ip) in keys
    assert all(re.fullmatch(r"probe_tiny:ip\.[0-9a-f]{64}", key) for key in keys)


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_bearer_scopes_count_per_user(client: Client, make_token: TokenFactory, database: ProbeUsers) -> None:
    ip = an_ip()
    user_a, user_b = make_token(sub=str(uuid.uuid4())), make_token(sub=str(uuid.uuid4()))
    for _ in range(2):
        assert get(client, "/probe/throttled-user", ip, **bearer(user_a)).status_code == 200
    assert get(client, "/probe/throttled-user", ip, **bearer(user_a)).status_code == 429
    assert get(client, "/probe/throttled-user", ip, **bearer(user_b)).status_code == 200


@pytest.mark.database
@pytest.mark.usefixtures("limits")
def test_an_unauthenticated_request_is_refused_before_it_is_counted(client: Client, database: ProbeUsers) -> None:
    ip = an_ip()
    for _ in range(5):
        assert get(client, "/probe/throttled-user", ip).status_code == 401


@pytest.mark.database
def test_public_pages_allow_60_a_minute_per_ip(client: Client, database: ProbeUsers, settings: SettingsWrapper) -> None:
    """The DEFAULT of trust-and-safety › Rate limits for /v1/public/* and health (D-202 point 6)."""
    settings.THROTTLES_ENABLED = True
    assert ("ip", 60, 60) in [tuple(limit) for limit in settings.THROTTLE_SCOPES["public_ip"]]
    ip = an_ip()
    statuses = [get(client, "/v1/health", ip).status_code for _ in range(61)]
    assert statuses[:60] == [200] * 60
    assert statuses[60] == 429


def test_the_subject_hmac_is_keyed_and_stable(settings: SettingsWrapper) -> None:
    first = throttles.limit_key("public_ip", "ip", "203.0.113.7")
    assert first == throttles.limit_key("public_ip", "ip", "203.0.113.7")
    assert first != throttles.limit_key("public_ip", "ip", "203.0.113.8")
    settings.RATE_LIMIT_SUBJECT_PEPPER = "another-pepper-" + "x" * 40
    assert throttles.limit_key("public_ip", "ip", "203.0.113.7") != first


def test_user_subjects_are_the_user_id(settings: SettingsWrapper) -> None:
    user_id = str(uuid.uuid4())
    assert throttles.limit_key("probe_user", "user", user_id) == f"probe_user:user.{user_id}"


@pytest.mark.parametrize(
    ("address", "prefix"),
    [("203.0.113.77", "203.0.113.0/24"), ("2001:db8:1234:5678:9abc::1", "2001:db8:1234:5678::/64")],
)
def test_ip_prefixes(address: str, prefix: str) -> None:
    assert throttles.ip_prefix(address) == prefix


def test_every_scope_is_well_formed(settings: SettingsWrapper) -> None:
    for scope, scope_limits in settings.THROTTLE_SCOPES.items():
        assert re.fullmatch(r"[a-z][a-z0-9_]*", scope)
        for subject, count, window in scope_limits:
            assert subject in throttles.SUBJECTS
            assert 1 <= count <= 1000
            assert 1 <= window <= 604800


@pytest.mark.database
def test_a_request_one_limit_refuses_is_counted_by_none(
    client: Client, database: ProbeUsers, settings: SettingsWrapper
) -> None:
    """D-199 point 5 with several limits: the refused request leaves the other limits' counts as they were."""
    settings.THROTTLES_ENABLED = True
    settings.THROTTLE_SCOPES = {**settings.THROTTLE_SCOPES, "probe_tiny": [("ip", 5, 60), ("ip_prefix", 1, 60)]}
    ip = an_ip()
    assert get(client, "/probe/throttled", ip).status_code == 200
    assert get(client, "/probe/throttled", ip).status_code == 429  # refused by the prefix limit
    assert get(client, "/probe/throttled", ip).status_code == 429
    key = throttles.limit_key("probe_tiny", "ip", ip)
    assert admin_query("select cardinality(hits) from private.rate_limit_buckets where key = %s", (key,)) == [(1,)]


# --- Where the client's address comes from -------------------------------------------------------------------------


def a_request(**meta: str) -> Any:
    from rest_framework.request import Request
    from rest_framework.test import APIRequestFactory

    return Request(APIRequestFactory().get("/", **meta))


@pytest.fixture
def on_vercel(settings: SettingsWrapper) -> None:
    settings.CLIENT_IP_META_KEY = "HTTP_X_VERCEL_FORWARDED_FOR"


@pytest.mark.usefixtures("on_vercel")
def test_on_vercel_the_address_is_the_header_vercel_overwrites() -> None:
    request = a_request(
        HTTP_X_VERCEL_FORWARDED_FOR="203.0.113.5",
        HTTP_X_FORWARDED_FOR="198.51.100.66",  # sent by the client: ignored
        HTTP_X_REAL_IP="198.51.100.67",
        REMOTE_ADDR="10.0.0.1",
    )
    assert throttles.client_ip(request) == "203.0.113.5"


@pytest.mark.usefixtures("on_vercel")
@pytest.mark.parametrize(
    ("header", "expected"),
    [
        ("203.0.113.5, 10.0.0.1", "203.0.113.5"),
        ("2001:DB8::0001", "2001:db8::1"),
        ("::ffff:203.0.113.5", "203.0.113.5"),
        ("fe80::1%eth0", "fe80::1"),
    ],
)
def test_on_vercel_the_address_is_normalised(header: str, expected: str) -> None:
    assert throttles.client_ip(a_request(HTTP_X_VERCEL_FORWARDED_FOR=header, REMOTE_ADDR="10.0.0.1")) == expected


@pytest.mark.usefixtures("on_vercel")
@pytest.mark.parametrize("header", [None, "", "not-an-ip", "999.1.1.1"])
def test_on_vercel_a_missing_or_malformed_header_falls_back_to_the_socket(header: str | None) -> None:
    meta = {"REMOTE_ADDR": "10.0.0.1", "HTTP_X_FORWARDED_FOR": "198.51.100.66"}
    if header is not None:
        meta["HTTP_X_VERCEL_FORWARDED_FOR"] = header
    assert throttles.client_ip(a_request(**meta)) == "10.0.0.1"


def test_prod_reads_the_vercel_header() -> None:
    from pathlib import Path

    prod = (Path(throttles.__file__).resolve().parents[1] / "settings" / "prod.py").read_text()
    assert 'CLIENT_IP_META_KEY = "HTTP_X_VERCEL_FORWARDED_FOR"' in prod


def test_a_mapped_address_has_its_ipv4_prefix() -> None:
    assert throttles.ip_prefix(throttles.normalise_ip("::ffff:203.0.113.77") or "") == "203.0.113.0/24"
