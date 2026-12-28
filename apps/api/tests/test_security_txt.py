"""GET /.well-known/security.txt (RFC 9116; work item M0.9c): public, plain text, the web apps' text, D-129 headers."""

from __future__ import annotations

import pytest
from django.test import Client

from tests.conftest import bearer
from tests.test_headers import assert_security_headers
from veryheard.core.security_txt import SECURITY_TXT

PATH = "/.well-known/security.txt"


def test_served_as_plain_text_without_a_token(client: Client) -> None:
    response = client.get(PATH, secure=True)
    assert response.status_code == 200
    assert response["Content-Type"] == "text/plain; charset=utf-8"
    assert response.content.decode() == SECURITY_TXT
    assert_security_headers(response)


def test_any_token_is_ignored(client: Client) -> None:
    response = client.get(PATH, secure=True, **bearer("not.a.jwt"))
    assert response.status_code == 200
    assert response.content.decode() == SECURITY_TXT


def test_the_rfc_9116_fields() -> None:
    lines = SECURITY_TXT.splitlines()
    assert "Contact: mailto:security@veryheard.com" in lines
    assert sum(line.startswith("Expires: ") for line in lines) == 1
    assert "Preferred-Languages: en" in lines
    assert "Canonical: https://api.veryheard.com/.well-known/security.txt" in lines


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_other_methods_are_refused(client: Client, method: str) -> None:
    response = getattr(client, method)(PATH, secure=True)
    assert response.status_code == 405
    assert response["Content-Type"].startswith("application/problem+json")
