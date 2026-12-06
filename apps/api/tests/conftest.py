"""Shared fixtures: signing keys and tokens made here, an in-memory JWKS, and the local Supabase stack.

Tokens are signed with keys these fixtures generate and served from an in-memory key set, so the token matrix runs
anywhere without Supabase. Database tests need the local stack that CI's api job starts with every migration applied
(D-195): `TEST_ADMIN_DATABASE_URL` points at it. On a machine without it they are skipped, and in CI a missing database
fails the run instead.
"""

from __future__ import annotations

import base64
import json
import os
import secrets
import time
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from typing import Any

import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from django.conf import settings
from django.db import connections
from psycopg import sql

from veryheard.core import auth

ISSUER = "https://auth.veryheard.test/auth/v1"


# --- Keys and tokens ---------------------------------------------------------------------------------------------


@dataclass
class SigningKeys:
    current: ec.EllipticCurvePrivateKey
    standby: ec.EllipticCurvePrivateKey
    rogue: ec.EllipticCurvePrivateKey  # never published in the JWKS


@pytest.fixture(scope="session")
def signing_keys() -> SigningKeys:
    return SigningKeys(*(ec.generate_private_key(ec.SECP256R1()) for _ in range(3)))


def public_jwk(private_key: ec.EllipticCurvePrivateKey, kid: str, alg: str = "ES256") -> dict[str, Any]:
    jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(private_key.public_key()))
    return {**jwk, "kid": kid, "alg": alg, "use": "sig", "key_ops": ["verify"], "ext": True}


@dataclass
class FakeJWKS:
    """The key set the API sees: what Supabase would serve at /auth/v1/.well-known/jwks.json."""

    keys: list[dict[str, Any]]
    fetches: int = 0
    fail: bool = False
    now: float = field(default_factory=time.monotonic)

    def fetch(self, url: str) -> dict[str, Any]:
        assert url == settings.SUPABASE_JWKS_URL
        self.fetches += 1
        if self.fail:
            raise OSError("jwks unreachable")
        return {"keys": list(self.keys)}

    def clock(self) -> float:
        return self.now


@pytest.fixture(autouse=True)
def jwks(signing_keys: SigningKeys) -> Iterator[FakeJWKS]:
    fake = FakeJWKS(
        keys=[public_jwk(signing_keys.current, "kid-current"), public_jwk(signing_keys.standby, "kid-standby")]
    )
    previous = auth.get_jwks_cache()
    auth.set_jwks_cache(auth.JWKSCache(settings.SUPABASE_JWKS_URL, fetch=fake.fetch, clock=fake.clock))
    yield fake
    auth.set_jwks_cache(previous)


TokenFactory = Callable[..., str]


@pytest.fixture
def make_token(signing_keys: SigningKeys) -> TokenFactory:
    """A Supabase-shaped access token. Keyword arguments override claims; `None` removes one."""

    def factory(
        *,
        key: ec.EllipticCurvePrivateKey | None = None,
        kid: str = "kid-current",
        headers: dict[str, Any] | None = None,
        **overrides: Any,
    ) -> str:
        now = int(time.time())
        claims: dict[str, Any] = {
            "iss": ISSUER,
            "aud": "authenticated",
            "sub": str(uuid.uuid4()),
            "role": "authenticated",
            "aal": "aal1",
            "session_id": str(uuid.uuid4()),
            "is_anonymous": False,
            "iat": now,
            "exp": now + 900,
            "email": "maya.chen@veryheard.test",
        }
        claims.update(overrides)
        claims = {name: value for name, value in claims.items() if value is not None}
        return jwt.encode(
            claims, key or signing_keys.current, algorithm="ES256", headers={"kid": kid, **(headers or {})}
        )

    return factory


def unsigned_token(claims: dict[str, Any], header: dict[str, Any]) -> str:
    """A token with any header, for alg=none and similar forgeries: base64url parts, empty signature."""

    def part(value: dict[str, Any]) -> str:
        return base64.urlsafe_b64encode(json.dumps(value).encode()).rstrip(b"=").decode()

    return f"{part(header)}.{part(claims)}."


def bearer(token: str) -> dict[str, str]:
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


# --- The local Supabase stack ------------------------------------------------------------------------------------

ADMIN_URL = os.environ.get("TEST_ADMIN_DATABASE_URL", "")
IN_CI = os.environ.get("CI") == "true"

# A probe schema with Row Level Security keyed by the caller, created for the run and dropped after it. It exists only
# in the throwaway database of the test run, never in a migration.
PROBE_SCHEMA = """
create schema api_test;
grant usage on schema api_test to authenticated, anon;
create table api_test.rows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  label text not null
);
alter table api_test.rows enable row level security, force row level security;
grant select on api_test.rows to authenticated, anon;
create policy rows_owner_reads on api_test.rows for select to authenticated using (owner_id = (select auth.uid()));
create function api_test.raise_code(p_code text) returns void language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = 'internal detail for logs only';
end;
$$;
grant execute on function api_test.raise_code(text) to authenticated;
"""


@dataclass(frozen=True)
class ProbeUsers:
    a: uuid.UUID
    b: uuid.UUID


@pytest.fixture(scope="session")
def _database(django_db_blocker: Any) -> Iterator[ProbeUsers]:
    if not ADMIN_URL:
        if IN_CI:
            pytest.fail("TEST_ADMIN_DATABASE_URL is not set: CI must run the database tests")
        pytest.skip("no local Supabase stack (TEST_ADMIN_DATABASE_URL); database tests run in CI (D-195)")

    users = ProbeUsers(uuid.uuid4(), uuid.uuid4())
    password = secrets.token_urlsafe(30)
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        # A SCRAM verifier made here, never the password itself, as D-198 does for real environments.
        verifier = admin.pgconn.encrypt_password(password.encode(), b"veryheard_api", b"scram-sha-256").decode()
        admin.execute(sql.SQL("alter role veryheard_api with password {}").format(sql.Literal(verifier)))
        admin.execute("drop schema if exists api_test cascade")
        admin.execute(PROBE_SCHEMA)
        admin.execute(
            "insert into api_test.rows (owner_id, label) values (%s, 'a1'), (%s, 'a2'), (%s, 'b1')",
            (users.a, users.a, users.b),
        )

    connection = connections["default"]
    connection.settings_dict["PASSWORD"] = password
    connection.close_pool()
    with django_db_blocker.unblock():
        yield users
        connection.close()
        connection.close_pool()

    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute("drop schema if exists api_test cascade")


@pytest.fixture
def database(_database: ProbeUsers, django_db_blocker: Any) -> Iterator[ProbeUsers]:
    with django_db_blocker.unblock():
        yield _database


@pytest.fixture(scope="session")
def django_db_setup() -> None:
    """Use the database as it is: Supabase owns the schema (D-112), so pytest-django creates no test database."""


def admin_query(query: str, params: tuple[Any, ...] = ()) -> list[tuple[Any, ...]]:
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        return admin.execute(query, params).fetchall()
