"""GET /v1/public/app-config (contracts/http/paths/public.yaml › app_config; README › Caching).

Written from the contract before the implementation. Public, no token, throttle scope public_ip. The body is the
contract's AppConfig (stub values in M0; the console edits them from M1). It carries an ETag, and a request with a
matching If-None-Match gets 304 with no body.
"""

from __future__ import annotations

from typing import Any

import pytest
from django.test import Client
from pytest_django.fixtures import Settings as SettingsWrapper

from tests.conftest import ProbeUsers
from tests.contract import operation

pytestmark = pytest.mark.urls("veryheard.urls")
APP_CONFIG = operation("/v1/public/app-config", "get")


def get(client: Client, **headers: Any) -> Any:
    return client.get("/v1/public/app-config", secure=True, **headers)


def test_the_body_matches_the_contract(client: Client) -> None:
    response = get(client)
    assert response.status_code == 200
    schema = APP_CONFIG["responses"]["200"]["content"]["application/json"]["schema"]
    body = response.json()
    assert set(body) == set(schema["properties"])
    assert isinstance(body["min_app_version_android"], str)
    assert isinstance(body["min_app_version_ios"], str)
    assert body["maintenance_message"] is None or isinstance(body["maintenance_message"], str)
    assert all(isinstance(value, bool) for value in body["flags"].values())


def test_no_token_is_needed_and_any_is_ignored(client: Client) -> None:
    assert get(client, HTTP_AUTHORIZATION="Bearer not.a.jwt").status_code == 200


def test_an_etag_and_a_matching_if_none_match_gives_304(client: Client) -> None:
    first = get(client)
    etag = first["ETag"]
    assert etag.startswith('"')
    assert etag.endswith('"')
    again = get(client, HTTP_IF_NONE_MATCH=etag)
    assert again.status_code == 304
    assert again.content == b""
    assert again["ETag"] == etag
    assert get(client, HTTP_IF_NONE_MATCH=f'"other", {etag}').status_code == 304
    assert get(client, HTTP_IF_NONE_MATCH='"other"').status_code == 200


def test_caches_must_revalidate(client: Client) -> None:
    assert get(client)["Cache-Control"] == "no-cache"


@pytest.mark.database
def test_it_is_throttled_per_ip(client: Client, database: ProbeUsers, settings: SettingsWrapper) -> None:
    settings.THROTTLES_ENABLED = True
    settings.THROTTLE_SCOPES = {**settings.THROTTLE_SCOPES, "public_ip": [("ip", 2, 60)]}
    ip = "198.51.100.250"
    assert [get(client, REMOTE_ADDR=ip).status_code for _ in range(3)] == [200, 200, 429]
