"""Turnstile on marked endpoints (D-120, D-131; contracts/http/README.md › Bot checks; parameters › TurnstileToken).

Written from the contract before the implementation. An endpoint marked for Turnstile needs a CF-Turnstile-Token
header, verified server-side with Cloudflare's siteverify (the secret never leaves the server or reaches a log).
Missing or refused tokens are 403 TURNSTILE_FAILED; Cloudflare unreachable is 503 UPSTREAM_UNAVAILABLE, never a pass.
No database is needed; Cloudflare is replaced by a mock transport.
"""

from __future__ import annotations

import json
import secrets
from collections.abc import Callable
from typing import Any
from urllib.parse import parse_qs

import httpx
import pytest
from django.test import Client
from pytest_django.fixtures import Settings as SettingsWrapper

from veryheard.core import turnstile

pytestmark = pytest.mark.urls("tests.probe_urls")

SECRET = "0x4" + secrets.token_hex(16)  # made at run time


class Cloudflare:
    def __init__(self) -> None:
        self.calls: list[dict[str, list[str]]] = []
        self.answer: Callable[[], httpx.Response] = lambda: httpx.Response(200, json={"success": True})

    def handler(self, request: httpx.Request) -> httpx.Response:
        assert str(request.url) == turnstile.VERIFY_URL
        self.calls.append(parse_qs(request.content.decode()))
        return self.answer()


@pytest.fixture
def cloudflare(settings: SettingsWrapper, monkeypatch: pytest.MonkeyPatch) -> Cloudflare:
    settings.TURNSTILE_SECRET_KEY = SECRET
    fake = Cloudflare()
    monkeypatch.setattr(turnstile, "transport", httpx.MockTransport(fake.handler))
    return fake


def post(client: Client, token: str | None = None) -> Any:
    headers = {"HTTP_CF_TURNSTILE_TOKEN": token} if token is not None else {}
    return client.post(
        "/probe/turnstile", data={}, content_type="application/json", secure=True, REMOTE_ADDR="203.0.113.9", **headers
    )


def assert_refused(response: Any, status: int, code: str) -> None:
    assert response.status_code == status
    assert response["Content-Type"] == "application/problem+json"
    assert response.json()["code"] == code


def test_a_valid_token_passes_and_is_verified_with_the_secret(client: Client, cloudflare: Cloudflare) -> None:
    assert post(client, "token-from-the-widget").status_code == 200
    assert len(cloudflare.calls) == 1
    call = cloudflare.calls[0]
    assert call["secret"] == [SECRET]
    assert call["response"] == ["token-from-the-widget"]
    assert call["remoteip"] == ["203.0.113.9"]


def test_a_missing_token_is_refused_without_calling_cloudflare(client: Client, cloudflare: Cloudflare) -> None:
    assert_refused(post(client), 403, "TURNSTILE_FAILED")
    assert_refused(post(client, ""), 403, "TURNSTILE_FAILED")
    assert cloudflare.calls == []


def test_an_oversized_token_is_refused_without_calling_cloudflare(client: Client, cloudflare: Cloudflare) -> None:
    assert_refused(post(client, "x" * 4096), 403, "TURNSTILE_FAILED")
    assert cloudflare.calls == []


@pytest.mark.parametrize(
    "answer",
    [
        {"success": False, "error-codes": ["invalid-input-response"]},
        {"success": False, "error-codes": ["timeout-or-duplicate"]},  # a token used once already
        {"success": "true"},  # not a JSON true
        {},
    ],
)
def test_a_refused_token_is_403(client: Client, cloudflare: Cloudflare, answer: dict[str, Any]) -> None:
    cloudflare.answer = lambda: httpx.Response(200, json=answer)
    assert_refused(post(client, "token"), 403, "TURNSTILE_FAILED")


@pytest.mark.parametrize(
    "answer",
    [
        lambda: httpx.Response(500, json={"success": True}),
        lambda: httpx.Response(200, content=b"<html>not json</html>"),
    ],
)
def test_a_broken_answer_from_cloudflare_is_503_never_a_pass(
    client: Client, cloudflare: Cloudflare, answer: Callable[[], httpx.Response]
) -> None:
    cloudflare.answer = answer
    assert_refused(post(client, "token"), 503, "UPSTREAM_UNAVAILABLE")


def test_cloudflare_unreachable_is_503_never_a_pass(client: Client, cloudflare: Cloudflare) -> None:
    def down() -> httpx.Response:
        raise httpx.ConnectError("unreachable")

    cloudflare.answer = down
    assert_refused(post(client, "token"), 503, "UPSTREAM_UNAVAILABLE")


def test_without_a_secret_turnstile_fails_closed(
    client: Client, cloudflare: Cloudflare, settings: SettingsWrapper
) -> None:
    settings.TURNSTILE_SECRET_KEY = ""
    assert_refused(post(client, "token"), 503, "UPSTREAM_UNAVAILABLE")
    assert cloudflare.calls == []


def test_the_secret_and_token_never_reach_the_logs(
    client: Client, cloudflare: Cloudflare, caplog: pytest.LogCaptureFixture
) -> None:
    cloudflare.answer = lambda: httpx.Response(200, json={"success": False, "error-codes": ["invalid-input-secret"]})
    with caplog.at_level("DEBUG"):
        post(client, "token-abc-123")
    logged = json.dumps([str(record.msg) for record in caplog.records])
    assert SECRET not in logged
    assert "token-abc-123" not in logged
