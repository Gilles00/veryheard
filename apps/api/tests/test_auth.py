"""Bearer tokens (D-128; docs/delivery/testing/security-testing.md › test_auth.py).

Written from the contract before the implementation: only a token Supabase signed with an ES256 key in the project's
JWKS, for this issuer and audience, unexpired, for role `authenticated`, gets in. Everything else is 401
NOT_AUTHENTICATED with `WWW-Authenticate: Bearer`, an anonymous user on an account-only endpoint is 401 AUTH_REQUIRED,
and an unreachable key set is 503 (never a sign-out signal). No database is needed.
"""

from __future__ import annotations

import hashlib
import hmac
import time
import uuid
from base64 import urlsafe_b64encode
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.test import Client
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from tests.conftest import ISSUER, FakeJWKS, SigningKeys, TokenFactory, bearer, public_jwk, unsigned_token
from veryheard.core import auth
from veryheard.core.errors import ApiError

pytestmark = pytest.mark.urls("tests.probe_urls")


def get(client: Client, path: str, **headers: Any) -> Any:
    return client.get(path, secure=True, **headers)


def assert_problem(response: Any, status: int, code: str) -> dict[str, Any]:
    assert response.status_code == status, response.content
    assert response["Content-Type"] == "application/problem+json"
    body: dict[str, Any] = response.json()
    assert body["code"] == code
    assert body["status"] == status
    return body


def assert_not_authenticated(response: Any) -> None:
    assert_problem(response, 401, "NOT_AUTHENTICATED")
    assert response["WWW-Authenticate"].startswith("Bearer")


# --- What gets in -------------------------------------------------------------------------------------------------


def test_valid_token_is_accepted_and_exposes_the_caller(client: Client, make_token: TokenFactory) -> None:
    user_id, session_id = uuid.uuid4(), uuid.uuid4()
    response = get(client, "/probe/token", **bearer(make_token(sub=str(user_id), session_id=str(session_id))))
    assert response.status_code == 200, response.content
    assert response.json() == {
        "user_id": str(user_id),
        "session_id": str(session_id),
        "aal": "aal1",
        "is_anonymous": False,
    }


def test_aal2_is_reported_as_the_token_says(client: Client, make_token: TokenFactory) -> None:
    response = get(client, "/probe/token", **bearer(make_token(aal="aal2")))
    assert response.json()["aal"] == "aal2"


def test_a_token_signed_by_the_standby_key_is_accepted(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys
) -> None:
    response = get(client, "/probe/token", **bearer(make_token(key=signing_keys.standby, kid="kid-standby")))
    assert response.status_code == 200


# --- The token matrix -----------------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"exp": int(time.time()) - 60, "iat": int(time.time()) - 960}, id="expired"),
        pytest.param({"iss": "https://evil.example/auth/v1"}, id="wrong-issuer"),
        pytest.param({"iss": None}, id="no-issuer"),
        pytest.param({"aud": "anon"}, id="wrong-audience"),
        pytest.param({"aud": None}, id="no-audience"),
        pytest.param({"role": "service_role"}, id="service-role"),
        pytest.param({"role": "anon"}, id="anon-role"),
        pytest.param({"role": None}, id="no-role"),
        pytest.param({"exp": None}, id="no-expiry"),
        pytest.param({"iat": None}, id="no-issued-at"),
        pytest.param({"nbf": int(time.time()) + 600}, id="not-yet-valid"),
        pytest.param({"iat": int(time.time()) + 600, "exp": int(time.time()) + 1500}, id="issued-in-the-future"),
        pytest.param({"sub": None}, id="no-subject"),
        pytest.param({"sub": "not-a-uuid"}, id="subject-not-a-uuid"),
        pytest.param({"aal": "aal3"}, id="unknown-aal"),
        pytest.param({"session_id": "not-a-uuid"}, id="session-not-a-uuid"),
    ],
)
def test_token_claims_matrix_is_refused(client: Client, make_token: TokenFactory, overrides: dict[str, Any]) -> None:
    assert_not_authenticated(get(client, "/probe/token", **bearer(make_token(**overrides))))


def test_alg_none_is_refused(client: Client, make_token: TokenFactory) -> None:
    claims = jwt.decode(make_token(), options={"verify_signature": False})
    forged = unsigned_token(claims, {"alg": "none", "typ": "JWT", "kid": "kid-current"})
    assert_not_authenticated(get(client, "/probe/token", **bearer(forged)))


def test_hs256_signed_with_the_public_key_is_refused(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys
) -> None:
    """Algorithm confusion: an attacker signs with HMAC, using the published public key as the secret."""
    claims = jwt.decode(make_token(), options={"verify_signature": False})
    public_pem = signing_keys.current.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    forged = unsigned_token(claims, {"alg": "HS256", "typ": "JWT", "kid": "kid-current"})[:-1]
    signature = hmac.new(public_pem, forged.encode(), hashlib.sha256).digest()
    forged = forged + "." + urlsafe_b64encode(signature).rstrip(b"=").decode()
    assert_not_authenticated(get(client, "/probe/token", **bearer(forged)))


def test_signature_from_another_key_under_a_known_kid_is_refused(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys
) -> None:
    assert_not_authenticated(get(client, "/probe/token", **bearer(make_token(key=signing_keys.rogue))))


def test_tampered_payload_is_refused(client: Client, make_token: TokenFactory) -> None:
    header, _payload, signature = make_token().split(".")
    claims = jwt.decode(make_token(), options={"verify_signature": False}) | {"sub": str(uuid.uuid4())}
    other = unsigned_token(claims, {"alg": "ES256", "kid": "kid-current"}).split(".")[1]
    assert_not_authenticated(get(client, "/probe/token", **bearer(f"{header}.{other}.{signature}")))


def test_a_key_of_another_algorithm_in_the_jwks_is_never_used(
    client: Client, make_token: TokenFactory, jwks: FakeJWKS
) -> None:
    rsa_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    rsa_jwk = {**jwt.algorithms.RSAAlgorithm.to_jwk(rsa_key.public_key(), as_dict=True), "kid": "kid-rsa"}
    jwks.keys.append({**rsa_jwk, "alg": "RS256", "use": "sig"})
    claims = jwt.decode(make_token(), options={"verify_signature": False})
    token = jwt.encode(claims, rsa_key, algorithm="RS256", headers={"kid": "kid-rsa"})
    assert_not_authenticated(get(client, "/probe/token", **bearer(token)))


def test_an_es256_key_published_with_another_alg_label_is_not_used(
    client: Client, make_token: TokenFactory, jwks: FakeJWKS, signing_keys: SigningKeys
) -> None:
    jwks.keys = [
        public_jwk(signing_keys.current, "kid-current", alg="ES384"),
        public_jwk(signing_keys.standby, "kid-standby"),
    ]
    assert_not_authenticated(get(client, "/probe/token", **bearer(make_token())))


@pytest.mark.parametrize(
    "header",
    [
        pytest.param("Basic dXNlcjpwYXNz", id="basic"),
        pytest.param("Bearer", id="no-token"),
        pytest.param("Bearer ", id="blank-token"),
        pytest.param("Bearer a b", id="two-parts"),
        pytest.param("Bearer not.a.jwt", id="garbage"),
        pytest.param("Bearer " + "a" * 9000, id="oversized"),
    ],
)
def test_malformed_authorization_is_refused(client: Client, header: str) -> None:
    assert_not_authenticated(get(client, "/probe/token", HTTP_AUTHORIZATION=header))


def test_missing_token_on_a_bearer_route_is_refused(client: Client) -> None:
    assert_not_authenticated(get(client, "/probe/token"))


# --- Unknown kid and the key set --------------------------------------------------------------------------------


def test_unknown_kid_refreshes_the_key_set_once_then_is_refused(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys, jwks: FakeJWKS
) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    assert jwks.fetches == 1

    jwks.now += 60  # past the minimum gap between refreshes, inside the 10-minute cache
    token = make_token(key=signing_keys.rogue, kid="kid-unknown")
    assert_not_authenticated(get(client, "/probe/token", **bearer(token)))
    assert jwks.fetches == 2

    # A burst of unknown kids does not make the API fetch the key set again and again.
    for _ in range(5):
        assert_not_authenticated(get(client, "/probe/token", **bearer(token)))
    assert jwks.fetches == 2


def test_a_newly_published_key_is_picked_up_on_its_first_token(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys, jwks: FakeJWKS
) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    jwks.now += 60
    jwks.keys.append(public_jwk(signing_keys.rogue, "kid-rotated"))
    response = get(client, "/probe/token", **bearer(make_token(key=signing_keys.rogue, kid="kid-rotated")))
    assert response.status_code == 200
    assert jwks.fetches == 2


def test_the_key_set_is_cached_for_ten_minutes(client: Client, make_token: TokenFactory, jwks: FakeJWKS) -> None:
    for _ in range(3):
        get(client, "/probe/token", **bearer(make_token()))
    assert jwks.fetches == 1
    jwks.now += 599
    get(client, "/probe/token", **bearer(make_token()))
    assert jwks.fetches == 1
    jwks.now += 2
    get(client, "/probe/token", **bearer(make_token()))
    assert jwks.fetches == 2


def test_a_key_removed_from_the_set_stops_working_after_the_cache_expires(
    client: Client, make_token: TokenFactory, jwks: FakeJWKS
) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    jwks.keys = [key for key in jwks.keys if key["kid"] != "kid-current"]
    jwks.now += 601
    assert_not_authenticated(get(client, "/probe/token", **bearer(make_token())))


def test_unreachable_key_set_is_503_not_401(client: Client, make_token: TokenFactory, jwks: FakeJWKS) -> None:
    jwks.fail = True
    assert_problem(get(client, "/probe/token", **bearer(make_token())), 503, "UPSTREAM_UNAVAILABLE")


def test_unreachable_key_set_after_expiry_is_503_not_stale_keys(
    client: Client, make_token: TokenFactory, jwks: FakeJWKS
) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    jwks.fail = True
    jwks.now += 601
    assert_problem(get(client, "/probe/token", **bearer(make_token())), 503, "UPSTREAM_UNAVAILABLE")


def test_a_key_set_without_usable_keys_is_503_not_401(client: Client, make_token: TokenFactory, jwks: FakeJWKS) -> None:
    """A project still on the shared secret, or a bad body, must not sign every user out."""
    jwks.keys = []
    assert_problem(get(client, "/probe/token", **bearer(make_token())), 503, "UPSTREAM_UNAVAILABLE")


def test_an_empty_refresh_keeps_the_keys_still_in_date(
    client: Client, make_token: TokenFactory, signing_keys: SigningKeys, jwks: FakeJWKS
) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    kept = list(jwks.keys)
    jwks.keys = []
    jwks.now += 60
    # An unknown kid triggers a refresh that comes back empty: 503, and the cached keys stay usable.
    unknown = make_token(key=signing_keys.rogue, kid="kid-unknown")
    assert_problem(get(client, "/probe/token", **bearer(unknown)), 503, "UPSTREAM_UNAVAILABLE")
    jwks.keys = kept
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200


def test_an_outage_makes_a_bounded_number_of_fetches(client: Client, make_token: TokenFactory, jwks: FakeJWKS) -> None:
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200
    jwks.fail = True
    jwks.now += 601
    for _ in range(10):
        assert_problem(get(client, "/probe/token", **bearer(make_token())), 503, "UPSTREAM_UNAVAILABLE")
    assert jwks.fetches == 2
    jwks.now += 31
    get(client, "/probe/token", **bearer(make_token()))
    assert jwks.fetches == 3
    jwks.fail = False
    jwks.now += 31
    assert get(client, "/probe/token", **bearer(make_token())).status_code == 200


def test_cache_parses_only_es256_p256_signing_keys(signing_keys: SigningKeys) -> None:
    keys = [
        public_jwk(signing_keys.current, "ok"),
        {**public_jwk(signing_keys.standby, "enc"), "use": "enc"},
        {**public_jwk(signing_keys.rogue, "no-verify"), "key_ops": ["sign"]},
        {"kty": "oct", "k": "c2VjcmV0", "kid": "hmac", "alg": "HS256"},
        {"kty": "EC", "kid": "broken", "alg": "ES256", "crv": "P-256", "x": "AA", "y": "AA"},
    ]
    cache = auth.JWKSCache("https://auth.veryheard.test/jwks", fetch=lambda _url: {"keys": keys})
    assert cache.get_key("ok") is not None
    for kid in ("enc", "no-verify", "hmac", "broken"):
        with pytest.raises(auth.UnknownKeyError):
            cache.get_key(kid)


# --- Anonymous Supabase users (D-087) and public endpoints -------------------------------------------------------


def test_anonymous_user_is_refused_on_an_account_only_route(client: Client, make_token: TokenFactory) -> None:
    assert_problem(get(client, "/probe/token", **bearer(make_token(is_anonymous=True))), 401, "AUTH_REQUIRED")


def test_anonymous_user_is_accepted_where_the_endpoint_allows_it(client: Client, make_token: TokenFactory) -> None:
    response = get(client, "/probe/guest-token", **bearer(make_token(is_anonymous=True)))
    assert response.status_code == 200
    assert response.json()["is_anonymous"] is True


def test_bearer_or_anonymous_still_needs_a_valid_token(client: Client) -> None:
    assert_not_authenticated(get(client, "/probe/guest-token"))


def test_public_endpoint_ignores_any_authorization_header(client: Client) -> None:
    for header in ("Bearer not.a.jwt", "Basic x", "Bearer " + "a" * 9000):
        response = get(client, "/probe/public", HTTP_AUTHORIZATION=header)
        assert response.status_code == 200
        assert response.json() == {"user": None}


# --- Session check helper (D-128; wired to SQL in M1.4, D-202) -----------------------------------------------------


def _request_with(make_token: TokenFactory, **claims: Any) -> Request:
    request = Request(APIRequestFactory().get("/", **bearer(make_token(**claims))))
    request.authenticators = (auth.SupabaseJWTAuthentication(),)
    return request


class Sessions:
    def __init__(self, live: bool) -> None:
        self.live = live
        self.asked: list[tuple[uuid.UUID, uuid.UUID]] = []

    def is_live(self, *, user_id: uuid.UUID, session_id: uuid.UUID) -> bool:
        self.asked.append((user_id, session_id))
        return self.live


@pytest.fixture
def sessions() -> Any:
    def install(live: bool) -> Sessions:
        checker = Sessions(live)
        auth.set_session_checker(checker)
        return checker

    yield install
    auth.set_session_checker(None)


def test_session_check_passes_a_live_session(make_token: TokenFactory, sessions: Any) -> None:
    checker = sessions(True)
    user_id, session_id = uuid.uuid4(), uuid.uuid4()
    auth.require_live_session(_request_with(make_token, sub=str(user_id), session_id=str(session_id)))
    assert checker.asked == [(user_id, session_id)]


def test_session_check_refuses_a_revoked_session(make_token: TokenFactory, sessions: Any) -> None:
    sessions(False)
    with pytest.raises(ApiError) as caught:
        auth.require_live_session(_request_with(make_token))
    assert caught.value.code == "NOT_AUTHENTICATED"


def test_session_check_refuses_a_token_without_a_session(make_token: TokenFactory, sessions: Any) -> None:
    sessions(True)
    with pytest.raises(ApiError) as caught:
        auth.require_live_session(_request_with(make_token, session_id=None))
    assert caught.value.code == "NOT_AUTHENTICATED"


def test_session_check_without_a_checker_fails_loudly(make_token: TokenFactory) -> None:
    auth.set_session_checker(None)
    with pytest.raises(ImproperlyConfigured):
        auth.require_live_session(_request_with(make_token))


def test_issuer_fixture_matches_settings() -> None:
    assert settings.SUPABASE_JWT_ISSUER == ISSUER
