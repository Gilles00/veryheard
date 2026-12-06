"""Errors as application/problem+json (docs/contracts/http/README.md › Errors; D-205).

Written from the contract before the implementation: every error has `type`, `title`, `status`, `code` and
`request_id`, its `code` is one of the contract's `ErrorCode` values, and no response carries a stack trace or
exception text. No database is needed.
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

import pytest
import yaml
from django.test import Client
from rest_framework import exceptions

from tests.conftest import TokenFactory, bearer
from veryheard.core.errors import ERROR_STATUS, ApiError, exception_handler

pytestmark = pytest.mark.urls("tests.probe_urls")

CONTRACT = Path(__file__).resolve().parents[3] / "docs" / "contracts" / "http"
CONTRACT_CODES = set(yaml.safe_load((CONTRACT / "components" / "errors.yaml").read_text())["ErrorCode"]["enum"])


def assert_problem(response: Any, status: int, code: str) -> dict[str, Any]:
    assert response.status_code == status, response.content
    assert response["Content-Type"] == "application/problem+json"
    body: dict[str, Any] = response.json()
    assert {"type", "title", "status", "code", "request_id"} <= body.keys()
    assert set(body) <= {"type", "title", "status", "code", "detail", "fields", "request_id"}
    assert body["status"] == status
    assert body["code"] == code
    assert body["code"] in CONTRACT_CODES
    assert body["type"].startswith("https://api.veryheard.com/problems/")
    assert body["request_id"] == response["X-Request-Id"]
    assert response["Cache-Control"] == "no-store"
    return body


def test_every_code_the_api_knows_is_in_the_contract_and_back() -> None:
    assert set(ERROR_STATUS) == CONTRACT_CODES


@pytest.mark.parametrize(
    ("code", "status"),
    [
        ("NOT_AUTHENTICATED", 401),
        ("AUTH_REQUIRED", 401),
        ("FORBIDDEN", 403),
        ("MFA_REQUIRED", 403),
        ("PAYMENT_REQUIRED", 402),
        ("NOT_FOUND", 404),
        ("LINK_EXPIRED", 410),
        ("CONFLICT", 409),
        ("VALIDATION_FAILED", 422),
        ("IDEMPOTENCY_MISMATCH", 422),
        ("RATE_LIMITED", 429),
        ("UPSTREAM_UNAVAILABLE", 503),
        ("INTERNAL", 500),
        ("BAD_REQUEST", 400),
        ("METHOD_NOT_ALLOWED", 405),
        ("EMAIL_MISMATCH", 403),
        ("LAST_OWNER", 409),
    ],
)
def test_status_for_each_code_follows_the_contract(code: str, status: int) -> None:
    assert ERROR_STATUS[code] == status


def test_unknown_url_is_not_found(client: Client) -> None:
    assert_problem(client.get("/v1/nothing-here", secure=True), 404, "NOT_FOUND")


def test_unsupported_method_is_405_with_allow(client: Client, make_token: TokenFactory) -> None:
    response = client.delete("/probe/token", secure=True, **bearer(make_token()))
    assert_problem(response, 405, "METHOD_NOT_ALLOWED")
    assert "GET" in response["Allow"]


def test_options_is_not_answered(client: Client, make_token: TokenFactory) -> None:
    """No DRF metadata: OPTIONS would publish the view's docstring and is not in the contract."""
    for path in ("/v1/health", "/probe/token"):
        response = client.options(path, secure=True, **bearer(make_token()))
        body = assert_problem(response, 405, "METHOD_NOT_ALLOWED")
        assert "description" not in body
        assert "OPTIONS" not in response["Allow"]


@pytest.mark.parametrize("length", ["²", "abc", "-1", "1e3", " 12"])
def test_a_malformed_content_length_is_bad_request(client: Client, make_token: TokenFactory, length: str) -> None:
    response = client.post(
        "/probe/body",
        data="{}",
        content_type="application/json",
        secure=True,
        CONTENT_LENGTH=length,
        **bearer(make_token()),
    )
    assert_problem(response, 400, "BAD_REQUEST")


def test_malformed_json_is_bad_request(client: Client, make_token: TokenFactory) -> None:
    response = client.post(
        "/probe/body", data="{not json", content_type="application/json", secure=True, **bearer(make_token())
    )
    assert_problem(response, 400, "BAD_REQUEST")


@pytest.mark.parametrize("depth", [65, 1_000, 100_000])
def test_json_nested_beyond_the_limit_is_bad_request(client: Client, make_token: TokenFactory, depth: int) -> None:
    body = "[" * depth + "]" * depth
    response = client.post(
        "/probe/body", data=body, content_type="application/json", secure=True, **bearer(make_token())
    )
    assert_problem(response, 400, "BAD_REQUEST")


def test_json_within_the_limit_and_brackets_inside_strings_are_fine(client: Client, make_token: TokenFactory) -> None:
    body = "[" * 64 + '"[[[[{{{{ \\\\ ]]"' + "]" * 64  # brackets and an escaped backslash inside a string
    response = client.post(
        "/probe/body", data=body, content_type="application/json", secure=True, **bearer(make_token())
    )
    assert response.status_code == 200, response.content


def test_the_depth_scan_is_linear(client: Client, make_token: TokenFactory) -> None:
    """A body of escaped quotes made a regex rescan to the end at every quote: quadratic. One pass now."""
    body = '"' + '\\"' * 500_000  # about 1 MB, an unterminated string of escaped quotes
    started = time.perf_counter()
    response = client.post(
        "/probe/body", data=body, content_type="application/json", secure=True, **bearer(make_token())
    )
    assert time.perf_counter() - started < 2.0
    assert_problem(response, 400, "BAD_REQUEST")


@pytest.mark.parametrize(
    ("charset", "body"),
    [
        # Text: the test client encodes it with the declared charset, as a hostile client would.
        ("utf-16-le", '["\\"", ' + "[" * 2000 + "]" * 2000 + ', "x"]'),
        ("cp037", "[" * 2000 + "]" * 2000),
        ("latin-1", '{"a": "Zoë"}'),
    ],
)
def test_only_utf8_bodies_are_read(client: Client, make_token: TokenFactory, charset: str, body: str) -> None:
    """A charset the depth scan does not read would let deep nesting past it (RFC 8259: JSON is UTF-8)."""
    response = client.post(
        "/probe/body",
        data=body,
        content_type=f"application/json; charset={charset}",
        secure=True,
        **bearer(make_token()),
    )
    assert_problem(response, 415, "BAD_REQUEST")


def test_bytes_that_are_not_utf8_are_bad_request(client: Client, make_token: TokenFactory) -> None:
    response = client.post(
        "/probe/body", data=b'{"a": "\xff\xfe"}', content_type="application/json", secure=True, **bearer(make_token())
    )
    assert_problem(response, 400, "BAD_REQUEST")


def test_utf8_named_explicitly_is_fine(client: Client, make_token: TokenFactory) -> None:
    response = client.post(
        "/probe/body",
        data='{"name": "Zoë"}'.encode(),
        content_type="application/json; charset=UTF-8",
        secure=True,
        **bearer(make_token()),
    )
    assert response.status_code == 200
    assert response.json() == {"received": {"name": "Zoë"}}


def test_deeply_nested_json_is_bad_request_not_an_error(
    client: Client, make_token: TokenFactory, caplog: pytest.LogCaptureFixture
) -> None:
    body = "[" * 100_000 + "]" * 100_000
    with caplog.at_level("ERROR"):
        response = client.post(
            "/probe/body", data=body, content_type="application/json", secure=True, **bearer(make_token())
        )
    assert_problem(response, 400, "BAD_REQUEST")
    assert not [record for record in caplog.records if record.levelname == "ERROR"]


def test_a_body_that_is_not_json_is_415(client: Client, make_token: TokenFactory) -> None:
    response = client.post(
        "/probe/body", data="a=b", content_type="application/x-www-form-urlencoded", secure=True, **bearer(make_token())
    )
    assert_problem(response, 415, "BAD_REQUEST")


def test_a_body_over_one_megabyte_is_413(client: Client, make_token: TokenFactory) -> None:
    big = '{"x": "' + "a" * (1024 * 1024) + '"}'
    response = client.post(
        "/probe/body", data=big, content_type="application/json", secure=True, **bearer(make_token())
    )
    assert_problem(response, 413, "BAD_REQUEST")


def test_a_body_just_under_the_limit_is_accepted(client: Client, make_token: TokenFactory) -> None:
    payload = '{"x": "' + "a" * (1024 * 1024 - 20) + '"}'
    response = client.post(
        "/probe/body", data=payload, content_type="application/json", secure=True, **bearer(make_token())
    )
    assert response.status_code == 200


def test_the_api_answers_json_whatever_the_accept_header(client: Client, make_token: TokenFactory) -> None:
    response = client.get("/probe/token", secure=True, HTTP_ACCEPT="text/html", **bearer(make_token()))
    assert response.status_code == 200
    assert response["Content-Type"] == "application/json"


def test_drf_validation_errors_become_validation_failed_with_reason_keys() -> None:
    error = exceptions.ValidationError({"business_name": [exceptions.ErrorDetail("x", code="required")]})
    response = exception_handler(error, {})
    assert response is not None
    assert response.status_code == 422
    assert response.data["code"] == "VALIDATION_FAILED"
    assert response.data["fields"] == {"business_name": ["REQUIRED"]}


def test_api_error_keeps_its_fields_and_detail() -> None:
    response = exception_handler(
        ApiError("VALIDATION_FAILED", detail="Name is reserved", fields={"business_name": ["NAME_RESERVED"]}), {}
    )
    assert response is not None
    assert response.status_code == 422
    assert response.data["fields"] == {"business_name": ["NAME_RESERVED"]}
    assert response.data["detail"] == "Name is reserved"


def test_unknown_code_is_refused_at_raise_time() -> None:
    with pytest.raises(ValueError, match="unknown error code"):
        ApiError("MADE_UP")


def test_unexpected_exception_is_internal_without_its_text() -> None:
    response = exception_handler(RuntimeError("password=hunter2 at line 42"), {})
    assert response is not None
    assert response.status_code == 500
    assert response.data["code"] == "INTERNAL"
    assert "hunter2" not in str(response.data)
