"""Logs and Sentry events carry no email, token, code or message text (security-testing.md › test_log_scrubbing.py;
security-architecture §6). Written before the implementation. No database is needed.
"""

from __future__ import annotations

import json
import logging
import os
import sysconfig
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import psycopg
import pytest
import sentry_sdk
import structlog
from django.db import OperationalError
from django.test import Client
from sentry_sdk.transport import Transport

from tests.conftest import FakeJWKS, TokenFactory, bearer
from veryheard.core import health
from veryheard.core import logging as veryheard_logging
from veryheard.core.errors import to_api_error
from veryheard.core.logging import (
    RepeatLimiter,
    exception_message,
    init_sentry,
    json_formatter,
    scrub,
    scrub_sentry_event,
)

pytestmark = pytest.mark.urls("tests.probe_urls")

EMAIL = "maya.chen@veryheard.test"


class Collect(logging.Handler):
    def __init__(self) -> None:
        super().__init__(level=logging.DEBUG)
        self.setFormatter(json_formatter())
        self.lines: list[str] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.lines.append(self.format(record))


@pytest.fixture
def logs() -> Iterator[Collect]:
    handler = Collect()
    root = logging.getLogger()
    root.addHandler(handler)
    previous = root.level
    root.setLevel(logging.DEBUG)
    yield handler
    root.removeHandler(handler)
    root.setLevel(previous)


def test_requests_leave_no_token_email_or_body_in_the_logs(
    client: Client, make_token: TokenFactory, logs: Collect
) -> None:
    token = make_token(email=EMAIL)
    client.post(
        f"/probe/body?email={EMAIL}&code=123456",
        data={"email": EMAIL, "message": "my card is 4111 1111 1111 1111"},
        content_type="application/json",
        secure=True,
        **bearer(token),
    )
    client.get(f"/probe/token?email={EMAIL}", secure=True, HTTP_AUTHORIZATION=f"Bearer {token}x")
    output = "\n".join(logs.lines)
    assert logs.lines, "requests must be logged"
    assert token not in output
    assert token.split(".")[1] not in output
    assert EMAIL not in output
    assert "123456" not in output
    assert "4111" not in output


def test_the_access_line_has_what_operations_need(client: Client, make_token: TokenFactory, logs: Collect) -> None:
    response = client.get("/probe/token", secure=True, **bearer(make_token()))
    lines = [json.loads(line) for line in logs.lines]
    access = [line for line in lines if line.get("event") == "request"]
    assert len(access) == 1
    entry = access[0]
    assert entry["request_id"] == response["X-Request-Id"]
    assert entry["method"] == "GET"
    assert entry["route"] == "probe/token"
    assert entry["status"] == 200
    assert isinstance(entry["duration_ms"], (int, float))
    assert entry["user_id"] == response.json()["user_id"]
    assert "?" not in json.dumps(entry)


@pytest.mark.parametrize(
    "event",
    [
        {"event": "x", "authorization": "Bearer abc"},
        {"event": "x", "token": "abc"},
        {"event": "x", "password": "hunter2"},
        {"event": "x", "body": {"text": "hello"}},
        {"event": "x", "email": EMAIL},
        {"event": "x", "phone": "+1 555 0100"},
        {"event": "x", "code": "123456"},
        {"event": "x", "claims": {"email": EMAIL}},
        {"event": "x", "prompt": "summarise this chat"},
    ],
)
def test_sensitive_keys_are_dropped(event: dict[str, Any]) -> None:
    cleaned = scrub(None, "info", dict(event))
    rendered = json.dumps(cleaned)
    for key, value in event.items():
        if key != "event":
            assert str(value) not in rendered or value == "x"


def test_sensitive_values_are_redacted_wherever_they_appear(make_token: TokenFactory) -> None:
    token = make_token()
    cleaned = scrub(None, "info", {"event": f"failed for {EMAIL} with {token}", "path": f"/x?e={EMAIL}"})
    rendered = json.dumps(cleaned)
    assert EMAIL not in rendered
    assert token not in rendered


def test_sentry_events_are_scrubbed(make_token: TokenFactory) -> None:
    token = make_token()
    event = {
        "request": {
            "url": "https://api.veryheard.com/v1/me",
            "query_string": f"email={EMAIL}",
            "headers": {"Authorization": f"Bearer {token}", "Cookie": "a=b", "User-Agent": "ua"},
            "data": {"message": "hello"},
            "cookies": {"a": "b"},
        },
        "user": {"id": "u1", "email": EMAIL, "ip_address": "203.0.113.9"},
        "exception": {"values": [{"type": "ValueError", "value": f"bad {EMAIL} {token}"}]},
        "breadcrumbs": {"values": [{"message": f"select * where email = '{EMAIL}'"}]},
    }
    cleaned = scrub_sentry_event(event, {})
    assert cleaned is not None
    rendered = json.dumps(cleaned)
    assert EMAIL not in rendered
    assert token not in rendered
    assert "203.0.113.9" not in rendered
    assert "hello" not in rendered
    assert cleaned["user"] == {"id": "u1"}


class CapturingTransport(Transport):
    def __init__(self, options: dict[str, Any] | None = None) -> None:
        super().__init__(options)
        self.payloads: list[Any] = []

    def capture_envelope(self, envelope: Any) -> None:
        for item in envelope.items:
            self.payloads.append(item.payload.json if item.payload.json is not None else item.payload.bytes)

    def flush(self, *args: Any, **kwargs: Any) -> None:
        return None

    def kill(self) -> None:
        return None


@pytest.fixture
def sentry(monkeypatch: pytest.MonkeyPatch) -> Iterator[CapturingTransport]:
    """The real init_sentry (options, integrations, scrubbers) with a transport that keeps what would be sent."""
    monkeypatch.setattr(veryheard_logging, "sentry_repeats", RepeatLimiter(clock=Clock()))
    transport = CapturingTransport()
    real_init = sentry_sdk.init
    monkeypatch.setattr(
        sentry_sdk, "init", lambda *args, **kwargs: real_init(*args, **{**kwargs, "transport": transport})
    )
    init_sentry("https://public@o0.ingest.invalid/1", environment="test", release="test")
    yield transport
    sentry_sdk.get_client().close()
    real_init(dsn="")  # an empty DSN turns Sentry off (None would fall back to SENTRY_DSN)


def test_sentry_events_from_a_failing_request_carry_no_personal_data(
    client: Client, make_token: TokenFactory, sentry: CapturingTransport
) -> None:
    token = make_token(email=EMAIL)
    response = client.post(
        f"/probe/crash?email={EMAIL}&code=123456",
        data={"email": EMAIL, "message": "my order never arrived"},
        content_type="application/json",
        secure=True,
        HTTP_COOKIE="session=abc123secret",
        **bearer(token),
    )
    assert response.status_code == 500
    sentry_sdk.flush()
    sent = json.dumps(sentry.payloads, default=str)
    assert sentry.payloads, "the failure must reach Sentry"
    # The crash keeps its type, message (redacted) and stack (D-207).
    assert "RuntimeError" in sent
    assert "failed for [email] at step 3" in sent
    assert "probe_urls.py" in sent
    # No token, email, code, body or cookie.
    for needle in (token, token.split(".")[1], EMAIL, "123456", "my order never arrived", "abc123secret"):
        assert needle not in sent, needle


def test_crash_logs_keep_the_message_redacted(client: Client, make_token: TokenFactory, logs: Collect) -> None:
    client.post(
        "/probe/crash",
        data={"email": EMAIL},
        content_type="application/json",
        secure=True,
        **bearer(make_token()),
    )
    output = "\n".join(logs.lines)
    assert "builtins.RuntimeError: failed for [email] at step 3" in output
    assert EMAIL not in output


def test_database_errors_keep_their_first_line_only() -> None:
    error = psycopg.errors.UniqueViolation(
        'duplicate key value violates unique constraint "profiles_handle_key"'
        "\nDETAIL:  Key (handle)=(maya-chen) exists."
    )
    assert exception_message(error) == 'duplicate key value violates unique constraint "profiles_handle_key"'
    event = {"exception": {"values": [{"type": "UniqueViolation", "module": "psycopg.errors", "value": str(error)}]}}
    cleaned = scrub_sentry_event(event, {})
    assert cleaned is not None
    assert "maya-chen" not in json.dumps(cleaned)
    assert "profiles_handle_key" in json.dumps(cleaned)


def sentry_events(transport: CapturingTransport) -> list[dict[str, Any]]:
    return [payload for payload in transport.payloads if isinstance(payload, dict) and "event_id" in payload]


def test_a_crash_is_exactly_one_sentry_event_with_its_stack(
    client: Client, make_token: TokenFactory, sentry: CapturingTransport
) -> None:
    client.post(
        "/probe/crash", data={"email": EMAIL}, content_type="application/json", secure=True, **bearer(make_token())
    )
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert len(events) == 1
    exception = events[0]["exception"]["values"][-1]
    assert exception["type"] == "RuntimeError"
    assert exception["value"] == "failed for [email] at step 3"
    assert exception["stacktrace"]["frames"]


def test_an_error_line_without_an_exception_is_a_message_event(sentry: CapturingTransport) -> None:
    structlog.get_logger("veryheard.test").error(
        "database_unavailable", error="OperationalError", email=EMAIL, note=f"while serving {EMAIL}"
    )
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert len(events) == 1
    event = events[0]
    assert event["level"] == "error"
    assert event["message"] == "database_unavailable" or event["logentry"]["message"] == "database_unavailable"
    assert event["contexts"]["log"]["error"] == "OperationalError"
    assert EMAIL not in json.dumps(event, default=str)


def test_warnings_and_info_lines_send_no_event(sentry: CapturingTransport) -> None:
    log = structlog.get_logger("veryheard.test")
    log.warning("sql_statement_timeout")
    log.info("request", status=200)
    sentry_sdk.flush()
    assert sentry_events(sentry) == []


def test_another_librarys_error_log_is_an_event_too_redacted(sentry: CapturingTransport) -> None:
    logging.getLogger("psycopg.pool").error("connection failed for %s", EMAIL)
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert len(events) == 1
    assert EMAIL not in json.dumps(events[0], default=str)
    assert "connection failed for [email]" in json.dumps(events[0], default=str)


def test_database_detail_lines_reach_sentry_nowhere(sentry: CapturingTransport) -> None:
    """Postgres DETAIL lines quote row values: not in the event, not in the breadcrumbs before it (D-207)."""
    detail_error = psycopg.errors.UniqueViolation(
        'duplicate key value violates unique constraint "orgs_name_key"'
        "\nDETAIL:  Key (name)=(Maya Chen) already exists."
    )
    structlog.get_logger("veryheard.test").info("retrying", exc_info=detail_error)  # becomes a breadcrumb
    to_api_error(detail_error)  # unwrapped: the unhandled-exception branch logs it at error level
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert len(events) == 1
    sent = json.dumps(sentry.payloads, default=str)
    assert "Maya Chen" not in sent
    assert "orgs_name_key" in sent
    assert events[0].get("breadcrumbs"), "the earlier line must ride along as a breadcrumb"


def test_an_unreachable_key_set_is_a_sentry_event(
    client: Client, make_token: TokenFactory, jwks: FakeJWKS, sentry: CapturingTransport
) -> None:
    jwks.fail = True
    assert client.get("/probe/token", secure=True, **bearer(make_token())).status_code == 503
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert [event["message"] for event in events] == ["jwks_fetch_failed"]


def test_a_database_outage_seen_by_health_is_a_sentry_event(
    client: Client, sentry: CapturingTransport, monkeypatch: pytest.MonkeyPatch
) -> None:
    @contextmanager
    def down(_claims: Any) -> Iterator[None]:
        raise OperationalError("connection refused")
        yield

    monkeypatch.setattr(health, "request_transaction", down)
    assert client.get("/v1/health", secure=True).status_code == 503
    sentry_sdk.flush()
    assert [event["message"] for event in sentry_events(sentry)] == ["health_database_failed"]


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def test_repeats_of_one_error_send_one_event_per_minute(sentry: CapturingTransport) -> None:
    clock = veryheard_logging.sentry_repeats.clock
    log = structlog.get_logger("veryheard.test")
    for _ in range(5):
        log.error("database_unavailable", error="OperationalError")
    sentry_sdk.flush()
    assert len(sentry_events(sentry)) == 1
    assert sentry_events(sentry)[0]["contexts"]["log"]["repeats_held_back"] == 0

    clock.now += 61  # type: ignore[attr-defined]
    log.error("database_unavailable", error="OperationalError")
    sentry_sdk.flush()
    events = sentry_events(sentry)
    assert len(events) == 2
    assert events[1]["contexts"]["log"]["repeats_held_back"] == 4


def test_different_errors_in_one_minute_are_each_reported(sentry: CapturingTransport) -> None:
    log = structlog.get_logger("veryheard.test")
    log.error("database_unavailable")
    log.error("database_pool_timeout")
    sentry_sdk.flush()
    assert sorted(event["message"] for event in sentry_events(sentry)) == [
        "database_pool_timeout",
        "database_unavailable",
    ]


def test_two_different_crashes_in_one_minute_are_both_reported(sentry: CapturingTransport) -> None:
    def crash(kind: type[Exception]) -> None:
        try:
            raise kind("boom")
        except Exception as exc:  # noqa: BLE001
            to_api_error(exc)

    crash(KeyError)
    crash(ValueError)
    crash(ValueError)  # the same crash again, same place: held back
    sentry_sdk.flush()
    types = [event["exception"]["values"][-1]["type"] for event in sentry_events(sentry)]
    assert types == ["KeyError", "ValueError"]


def test_the_limiter_forgets_old_keys_when_full() -> None:
    clock = Clock()
    limiter = RepeatLimiter(window_seconds=60, max_keys=2, clock=clock)
    assert limiter.admit("a") == 0
    assert limiter.admit("b") == 0
    assert limiter.admit("c") == 0  # full: the oldest goes
    assert len(limiter._seen) == 2
    assert limiter.admit("c") is None


def _library_raiser() -> Callable[[], None]:
    """A function that lives in site-packages, as a database driver does, raising from one fixed line."""
    library_file = str(Path(sysconfig.get_paths()["purelib"]) / "fake_driver.py")
    namespace: dict[str, Any] = {}
    exec(compile("def run():\n    raise ValueError('duplicate key')\n", library_file, "exec"), namespace)  # noqa: S102
    return namespace["run"]  # type: ignore[no-any-return]


@pytest.fixture
def tests_count_as_our_code(monkeypatch: pytest.MonkeyPatch) -> None:
    """In production our code is the veryheard package; these tests stand in for it from tests/."""
    monkeypatch.setattr(veryheard_logging, "OUR_CODE_ROOTS", (*veryheard_logging.OUR_CODE_ROOTS, Path(__file__).parent))


@pytest.mark.usefixtures("tests_count_as_our_code")
def test_errors_raised_inside_a_library_are_told_apart_by_our_call_site(sentry: CapturingTransport) -> None:
    run = _library_raiser()

    def endpoint_a() -> None:
        try:
            run()
        except ValueError as exc:
            to_api_error(exc)

    def endpoint_b() -> None:
        try:
            run()
        except ValueError as exc:
            to_api_error(exc)

    endpoint_a()
    endpoint_b()
    endpoint_a()  # the same crash again: held back
    sentry_sdk.flush()
    assert len(sentry_events(sentry)) == 2


def test_sql_errors_are_told_apart_by_state_and_constraint() -> None:
    base = {"event": "sql_error", "sqlstate": "23505", "table": "orgs"}
    assert veryheard_logging._sentry_key(
        {**base, "constraint": "orgs_name_key"}, None
    ) != veryheard_logging._sentry_key({**base, "constraint": "orgs_slug_key"}, None)
    assert veryheard_logging._sentry_key({**base, "sqlstate": "23503"}, None) != veryheard_logging._sentry_key(
        base, None
    )


@pytest.mark.usefixtures("tests_count_as_our_code")
def test_errors_from_frozen_standard_library_modules_are_told_apart(sentry: CapturingTransport) -> None:
    """os.environ raises from "<frozen os>", a pseudo-file: never taken for our code."""

    def setting_a() -> None:
        try:
            os.environ["VERYHEARD_TEST_UNSET_A"]
        except KeyError as exc:
            to_api_error(exc)

    def setting_b() -> None:
        try:
            os.environ["VERYHEARD_TEST_UNSET_B"]
        except KeyError as exc:
            to_api_error(exc)

    setting_a()
    setting_b()
    sentry_sdk.flush()
    assert len(sentry_events(sentry)) == 2


def test_our_code_is_the_veryheard_package_only() -> None:
    package = veryheard_logging.OUR_CODE_ROOTS[0]
    assert package.name == "veryheard"
    assert veryheard_logging._is_ours(str(package / "core" / "errors.py"))
    assert not veryheard_logging._is_ours("<frozen os>")
    assert not veryheard_logging._is_ours(psycopg.__file__)
    assert not veryheard_logging._is_ours(__file__)
