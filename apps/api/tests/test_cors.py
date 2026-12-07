"""CORS (D-129: an allow-list of our own origins; api-boundary.md §2 step 2). Written before the implementation.

Only origins in CORS_ALLOWED_ORIGINS get CORS headers, only on /v1/*, never with credentials (the API takes bearer
tokens, not cookies). A preflight is answered before any view, so OPTIONS stays 405 for everything else.
"""

from __future__ import annotations

from typing import Any

import pytest
from django.test import Client
from pytest_django.fixtures import Settings as SettingsWrapper

pytestmark = pytest.mark.urls("tests.probe_urls")
ALLOWED = "https://app.veryheard.test"


@pytest.fixture(autouse=True)
def origins(settings: SettingsWrapper) -> None:
    settings.CORS_ALLOWED_ORIGINS = [ALLOWED]


def preflight(client: Client, path: str, origin: str, headers: str = "authorization, idempotency-key") -> Any:
    return client.options(
        path,
        secure=True,
        HTTP_ORIGIN=origin,
        HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS=headers,
    )


def test_a_preflight_from_our_origin_is_allowed(client: Client) -> None:
    response = preflight(client, "/v1/health", ALLOWED, "authorization, idempotency-key, cf-turnstile-token")
    assert response.status_code == 200
    assert response["Access-Control-Allow-Origin"] == ALLOWED
    allowed = response["Access-Control-Allow-Headers"].lower()
    for header in ("authorization", "content-type", "idempotency-key", "cf-turnstile-token", "x-request-id"):
        assert header in allowed
    assert "Access-Control-Allow-Credentials" not in response


def test_another_origin_gets_no_cors_headers(client: Client) -> None:
    response = preflight(client, "/v1/health", "https://evil.example")
    assert "Access-Control-Allow-Origin" not in response


def test_internal_endpoints_get_no_cors_headers(client: Client) -> None:
    response = preflight(client, "/internal/jobs/notify", ALLOWED)
    assert "Access-Control-Allow-Origin" not in response


def test_a_simple_request_exposes_what_clients_need(client: Client) -> None:
    response = client.get("/probe/public", secure=True, HTTP_ORIGIN=ALLOWED)
    assert "Access-Control-Allow-Origin" not in response  # /probe is not /v1
    response = client.get("/v1/nothing-here", secure=True, HTTP_ORIGIN=ALLOWED)
    assert response["Access-Control-Allow-Origin"] == ALLOWED
    exposed = response["Access-Control-Expose-Headers"].lower()
    for header in ("retry-after", "x-request-id", "etag"):
        assert header in exposed


def test_options_without_a_preflight_is_still_405(client: Client) -> None:
    assert client.options("/v1/health", secure=True).status_code == 405
