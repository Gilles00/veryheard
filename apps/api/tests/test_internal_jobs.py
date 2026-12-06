"""POST /internal/jobs/{queue} (contracts/http/internal.md; api-boundary.md §3; D-199 point 4;
security-testing.md › test_internal_jobs.py).

Written from the contract before the implementation. The caller (pg_cron through pg_net) signs
`t + "." + nonce + "." + raw body` with HMAC-SHA256 and INTERNAL_JOBS_HMAC_SECRET; X-VH-Signature carries
`t=<unix>,v1=<hex>` and X-VH-Nonce the nonce. A missing, malformed, wrong, expired (over 300 s either side) or
replayed signature is 401 NOT_AUTHENTICATED; the nonce is checked with private.nonce_seen as service_worker, only after
the signature; an unknown queue is 404 only after a valid signature. The signatures here are computed from the
contract, not by the implementation's own helper.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import time
from typing import Any

import pytest
from django.test import Client
from pytest_django.fixtures import Settings as SettingsWrapper

from tests.conftest import ProbeUsers
from veryheard.jobs import signature

# Made at run time, so no value in the repository looks like a secret.
SECRET = secrets.token_hex(32)
PREVIOUS = secrets.token_hex(32)
pytestmark = pytest.mark.urls("veryheard.urls")


@pytest.fixture(autouse=True)
def jobs_secret(settings: SettingsWrapper) -> None:
    settings.INTERNAL_JOBS_HMAC_SECRET = SECRET
    settings.INTERNAL_JOBS_HMAC_SECRET_PREVIOUS = ""


def signed_headers(
    body: bytes, *, secret: str = SECRET, t: int | None = None, nonce: str | None = None
) -> dict[str, str]:
    t = int(time.time()) if t is None else t
    nonce = secrets.token_urlsafe(24) if nonce is None else nonce
    digest = hmac.new(secret.encode(), f"{t}.{nonce}.".encode() + body, hashlib.sha256).hexdigest()
    return {"HTTP_X_VH_SIGNATURE": f"t={t},v1={digest}", "HTTP_X_VH_NONCE": nonce}


def post(client: Client, body: bytes, headers: dict[str, str], queue: str = "notify") -> Any:
    return client.post(f"/internal/jobs/{queue}", data=body, content_type="application/json", secure=True, **headers)


def assert_problem(response: Any, status: int, code: str) -> None:
    assert response.status_code == status, response.content
    assert response["Content-Type"] == "application/problem+json"
    assert response.json()["code"] == code


BODY = json.dumps({"max_messages": 50}).encode()


# --- Refused before any database work -------------------------------------------------------------------------------


def test_no_signature_is_401(client: Client) -> None:
    assert_problem(post(client, BODY, {}), 401, "NOT_AUTHENTICATED")


@pytest.mark.parametrize(
    "header",
    ["", "t=abc,v1=00", "v1=00", "t=1", "t=1,v1=zz", "t=1,v1=", f"t={int(time.time())},v2=" + "0" * 64, "garbage"],
)
def test_a_malformed_signature_is_401(client: Client, header: str) -> None:
    headers = signed_headers(BODY) | {"HTTP_X_VH_SIGNATURE": header}
    assert_problem(post(client, BODY, headers), 401, "NOT_AUTHENTICATED")


def test_a_wrong_secret_is_401(client: Client) -> None:
    assert_problem(post(client, BODY, signed_headers(BODY, secret="wrong-" + SECRET)), 401, "NOT_AUTHENTICATED")


NOW = 1_800_000_000


@pytest.fixture
def frozen(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(signature, "clock", lambda: float(NOW))


@pytest.mark.usefixtures("frozen")
@pytest.mark.parametrize("offset", [-301, -3600, 301, 3600])
def test_a_timestamp_outside_five_minutes_is_401(client: Client, offset: int) -> None:
    headers = signed_headers(BODY, t=NOW + offset)
    assert_problem(post(client, BODY, headers), 401, "NOT_AUTHENTICATED")


@pytest.mark.parametrize(("offset", "accepted"), [(-300, True), (300, True), (-301, False), (301, False), (0, True)])
def test_the_window_is_exactly_300_seconds(offset: int, accepted: bool) -> None:
    nonce = secrets.token_urlsafe(24)
    header = signature.sign(SECRET, NOW + offset, nonce, BODY)
    assert signature.verify(header, nonce, BODY, [SECRET], NOW) is accepted


@pytest.mark.database
@pytest.mark.usefixtures("frozen")
@pytest.mark.parametrize("offset", [-300, 300])
def test_the_edges_of_the_window_are_accepted(client: Client, database: ProbeUsers, offset: int) -> None:
    assert post(client, BODY, signed_headers(BODY, t=NOW + offset)).status_code == 200


def test_a_changed_body_is_401(client: Client) -> None:
    headers = signed_headers(BODY)
    assert_problem(post(client, json.dumps({"max_messages": 99}).encode(), headers), 401, "NOT_AUTHENTICATED")


def test_the_nonce_is_inside_the_signature(client: Client) -> None:
    """D-199 (4): a captured request cannot be sent again under a fresh nonce."""
    headers = signed_headers(BODY) | {"HTTP_X_VH_NONCE": secrets.token_urlsafe(24)}
    assert_problem(post(client, BODY, headers), 401, "NOT_AUTHENTICATED")


@pytest.mark.parametrize("nonce", ["", "short", "x" * 257, "has spaces in it!!", "bad\nnewline-0123456789"])
def test_a_malformed_nonce_is_401(client: Client, nonce: str) -> None:
    assert_problem(post(client, BODY, signed_headers(BODY, nonce=nonce)), 401, "NOT_AUTHENTICATED")


def test_without_a_configured_secret_everything_is_refused(client: Client, settings: SettingsWrapper) -> None:
    settings.INTERNAL_JOBS_HMAC_SECRET = ""
    assert_problem(post(client, BODY, signed_headers(BODY, secret="")), 401, "NOT_AUTHENTICATED")


def test_get_is_not_served_yet(client: Client) -> None:
    """GET with CRON_SECRET comes with the first real consumer (D-202 point 8)."""
    response = client.get("/internal/jobs/notify", secure=True)
    assert response.status_code == 405


def test_an_unknown_queue_without_a_signature_says_nothing_more(client: Client) -> None:
    assert_problem(post(client, BODY, {}, queue="no_such_queue"), 401, "NOT_AUTHENTICATED")


# --- With the database: the nonce and the consumer ------------------------------------------------------------------


@pytest.mark.database
def test_a_valid_call_runs_the_consumer(client: Client, database: ProbeUsers) -> None:
    response = post(client, BODY, signed_headers(BODY))
    assert response.status_code == 200, response.content
    assert response.json() == {"processed": 0, "retried": 0, "dead_lettered": 0, "remaining": 0}


@pytest.mark.database
def test_a_replayed_nonce_is_401(client: Client, database: ProbeUsers) -> None:
    headers = signed_headers(BODY)
    assert post(client, BODY, headers).status_code == 200
    assert_problem(post(client, BODY, headers), 401, "NOT_AUTHENTICATED")


@pytest.mark.database
def test_the_previous_secret_works_during_rotation(
    client: Client, database: ProbeUsers, settings: SettingsWrapper
) -> None:
    settings.INTERNAL_JOBS_HMAC_SECRET_PREVIOUS = PREVIOUS
    assert post(client, BODY, signed_headers(BODY, secret=PREVIOUS)).status_code == 200
    settings.INTERNAL_JOBS_HMAC_SECRET_PREVIOUS = ""
    assert_problem(post(client, BODY, signed_headers(BODY, secret=PREVIOUS)), 401, "NOT_AUTHENTICATED")


@pytest.mark.database
def test_an_unknown_queue_is_404_after_a_valid_signature(client: Client, database: ProbeUsers) -> None:
    assert_problem(post(client, BODY, signed_headers(BODY), queue="no_such_queue"), 404, "NOT_FOUND")


@pytest.mark.database
@pytest.mark.parametrize("body", [{"max_messages": 0}, {"max_messages": 101}, {"max_messages": "50"}, [1]])
def test_a_bad_body_is_422(client: Client, database: ProbeUsers, body: Any) -> None:
    raw = json.dumps(body).encode()
    assert_problem(post(client, raw, signed_headers(raw)), 422, "VALIDATION_FAILED")


@pytest.mark.database
def test_an_empty_body_uses_the_default(client: Client, database: ProbeUsers) -> None:
    assert post(client, b"", signed_headers(b"")).status_code == 200


@pytest.mark.database
@pytest.mark.parametrize(
    "queue",
    [
        "notify",
        "outbound",
        "inbox",
        "ai",
        "embed",
        "scan",
        "outreach",
        "billing",
        "webhooks_out",
        "exports",
        "deletions",
        "security",
    ],
)
def test_every_queue_in_the_contract_is_served(client: Client, database: ProbeUsers, queue: str) -> None:
    assert post(client, BODY, signed_headers(BODY), queue=queue).status_code == 200
