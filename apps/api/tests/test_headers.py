"""Security headers on every API response (D-129; security-testing.md › security headers test). No database."""

from __future__ import annotations

import re
import uuid
from typing import Any

import pytest
from django.test import Client

from tests.conftest import TokenFactory, bearer

pytestmark = pytest.mark.urls("tests.probe_urls")

EXPECTED = {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Cross-Origin-Opener-Policy": "same-origin",
}


def assert_security_headers(response: Any) -> None:
    for name, value in EXPECTED.items():
        assert response[name] == value, name
    csp = response["Content-Security-Policy"]
    assert "default-src 'none'" in csp
    assert "frame-ancestors 'none'" in csp
    assert "camera=()" in response["Permissions-Policy"]
    assert "microphone=()" in response["Permissions-Policy"]
    assert re.fullmatch(r"[0-9a-f-]{36}", response["X-Request-Id"])


def test_headers_on_a_successful_response(client: Client, make_token: TokenFactory) -> None:
    response = client.get("/probe/token", secure=True, **bearer(make_token()))
    assert response.status_code == 200
    assert_security_headers(response)
    assert response["Cache-Control"] == "no-store"


def test_headers_on_errors_too(client: Client) -> None:
    for response in (client.get("/probe/token", secure=True), client.get("/v1/nothing", secure=True)):
        assert response.status_code in {401, 404}
        assert_security_headers(response)


def test_a_well_formed_request_id_is_kept(client: Client) -> None:
    request_id = str(uuid.uuid4())
    response = client.get("/probe/public", secure=True, HTTP_X_REQUEST_ID=request_id)
    assert response["X-Request-Id"] == request_id


@pytest.mark.parametrize("bad", ["", "x" * 200, "abc\ndef", "<script>", "not-a-uuid"])
def test_any_other_request_id_is_replaced(client: Client, bad: str) -> None:
    response = client.get("/probe/public", secure=True, HTTP_X_REQUEST_ID=bad)
    assert response["X-Request-Id"] != bad
    assert re.fullmatch(r"[0-9a-f-]{36}", response["X-Request-Id"])


def test_hosts_outside_the_allow_list_are_refused(client: Client) -> None:
    response = client.get("/probe/public", secure=True, HTTP_HOST="evil.example")
    assert response.status_code == 400
    assert response["Content-Type"] == "application/problem+json"
    assert response.json()["code"] == "BAD_REQUEST"
