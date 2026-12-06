"""GET /v1/health (docs/contracts/http/paths/public.yaml › health; internal.md; D-202 point 6).

Public, no token, run as `anon`: 200 with the component states when the database and the key set answer, otherwise
503 problem+json naming only the failing components.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest
import yaml
from django.db import OperationalError
from django.test import Client

from tests.conftest import FakeJWKS, ProbeUsers
from veryheard.core import health

CONTRACT = Path(__file__).resolve().parents[3] / "docs" / "contracts" / "http"
HEALTH_200 = yaml.safe_load((CONTRACT / "paths" / "public.yaml").read_text())["health"]["get"]["responses"]["200"]
HEALTH_PROPERTIES = set(HEALTH_200["content"]["application/json"]["schema"]["properties"])


@pytest.mark.database
def test_health_is_ok_with_the_contract_shape(client: Client, database: ProbeUsers) -> None:
    response = client.get("/v1/health", secure=True)
    assert response.status_code == 200, response.content
    body = response.json()
    assert set(body) == HEALTH_PROPERTIES
    assert body == {"status": "ok", "db": "ok", "queues": "ok", "jwks": "ok", "version": "test"}
    assert response["Cache-Control"] == "no-store"


@pytest.mark.database
def test_health_ignores_any_token(client: Client, database: ProbeUsers) -> None:
    response = client.get("/v1/health", secure=True, HTTP_AUTHORIZATION="Bearer not.a.jwt")
    assert response.status_code == 200


@pytest.mark.database
def test_health_runs_as_anon(client: Client, database: ProbeUsers, monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[Any] = []
    real = health.request_transaction

    @contextmanager
    def spy(claims: Any) -> Iterator[None]:
        seen.append(claims)
        with real(claims):
            yield

    monkeypatch.setattr(health, "request_transaction", spy)
    client.get("/v1/health", secure=True)
    assert seen == [None]


@pytest.mark.database
def test_health_is_503_when_the_key_set_is_unreachable(client: Client, database: ProbeUsers, jwks: FakeJWKS) -> None:
    jwks.fail = True
    response = client.get("/v1/health", secure=True)
    assert response.status_code == 503
    assert response["Content-Type"] == "application/problem+json"
    body = response.json()
    assert body["code"] == "UPSTREAM_UNAVAILABLE"
    assert body["detail"] == "Unavailable: jwks"


def test_health_is_503_when_the_database_is_down(client: Client, monkeypatch: pytest.MonkeyPatch) -> None:
    @contextmanager
    def down(_claims: Any) -> Iterator[None]:
        raise OperationalError("connection refused to host db.internal")
        yield

    monkeypatch.setattr(health, "request_transaction", down)
    response = client.get("/v1/health", secure=True)
    assert response.status_code == 503
    body = response.json()
    assert body["code"] == "UPSTREAM_UNAVAILABLE"
    assert body["detail"] == "Unavailable: db, queues"
    assert "db.internal" not in response.content.decode()
