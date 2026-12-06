"""Logs and Sentry events carry no email, token, code or message text (security-testing.md › test_log_scrubbing.py;
security-architecture §6). Written before the implementation. No database is needed.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from typing import Any

import pytest
from django.test import Client
from veryheard.core.logging import json_formatter, scrub, scrub_sentry_event

from tests.conftest import TokenFactory, bearer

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
