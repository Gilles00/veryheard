"""Settings fail fast and say what is wrong without printing values (environments-and-config.md §3)."""

from __future__ import annotations

import os
import secrets
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

import pytest
from cryptography import x509
from django.core.exceptions import ImproperlyConfigured

from veryheard.settings.env import SUPABASE_ROOT_CERTIFICATE, Env, database_from_url

API_DIR = Path(__file__).resolve().parents[1]

# Made up at run time, so no literal value in this file looks like a credential to a secret scanner.
FILLER = secrets.token_hex(12)


def database_url(user: str, host: str, port: int) -> str:
    return f"postgresql://{user}:{FILLER}@{host}:{port}/postgres"


GOOD = {
    "DJANGO_SECRET_KEY": "k" * 60,
    "DATABASE_URL": database_url("veryheard_api.abc", "pooler.example.invalid", 6543),
    "SUPABASE_URL": "https://abc.supabase.co",
    "SUPABASE_JWKS_URL": "https://abc.supabase.co/auth/v1/.well-known/jwks.json",
    "SUPABASE_JWT_ISSUER": "https://abc.supabase.co/auth/v1",
    "DJANGO_ALLOWED_HOSTS": "api.veryheard.com",
    "RATE_LIMIT_SUBJECT_PEPPER": secrets.token_hex(32),
    "INTERNAL_JOBS_HMAC_SECRET": secrets.token_hex(32),
}


def import_prod(env: dict[str, str]) -> subprocess.CompletedProcess[str]:
    base = {"PATH": os.environ.get("PATH", ""), "HOME": os.environ.get("HOME", "")}
    return subprocess.run(
        [sys.executable, "-c", "import veryheard.settings.prod as s; print(sorted(s.ALLOWED_HOSTS))"],
        cwd=API_DIR,
        env=base | env,
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )


def test_prod_settings_load_with_every_variable() -> None:
    result = import_prod(GOOD)
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "['api.veryheard.com']"


def test_prod_settings_name_every_missing_variable_and_no_value() -> None:
    result = import_prod({"DATABASE_URL": GOOD["DATABASE_URL"]})
    assert result.returncode != 0
    for name in (
        "DJANGO_SECRET_KEY",
        "SUPABASE_URL",
        "SUPABASE_JWKS_URL",
        "SUPABASE_JWT_ISSUER",
        "DJANGO_ALLOWED_HOSTS",
        "RATE_LIMIT_SUBJECT_PEPPER",
        "INTERNAL_JOBS_HMAC_SECRET",
    ):
        assert name in result.stderr
    assert FILLER not in result.stderr


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("SUPABASE_JWKS_URL", "http://abc.supabase.co/auth/v1/.well-known/jwks.json"),
        ("DATABASE_URL", "mysql://x:y@h/db"),
        ("DJANGO_SECRET_KEY", "short"),
    ],
)
def test_prod_settings_refuse_a_malformed_value(name: str, value: str) -> None:
    result = import_prod(GOOD | {name: value})
    assert result.returncode != 0
    assert name in result.stderr
    assert value not in result.stderr


def test_a_preview_adds_its_own_urls_to_the_allowed_hosts() -> None:
    env = {key: value for key, value in GOOD.items() if key != "DJANGO_ALLOWED_HOSTS"}
    env |= {"VERCEL_ENV": "preview", "VERCEL_URL": "api-abc.vercel.app", "VERCEL_BRANCH_URL": "api-git-x.vercel.app"}
    result = import_prod(env)
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "['api-abc.vercel.app', 'api-git-x.vercel.app']"


def test_production_needs_explicit_allowed_hosts() -> None:
    env = {key: value for key, value in GOOD.items() if key != "DJANGO_ALLOWED_HOSTS"} | {"VERCEL_ENV": "production"}
    result = import_prod(env | {"VERCEL_URL": "api-abc.vercel.app"})
    assert result.returncode != 0
    assert "DJANGO_ALLOWED_HOSTS" in result.stderr


def test_database_url_becomes_a_pool_without_prepared_statements() -> None:
    env = Env({"DATABASE_URL": GOOD["DATABASE_URL"]})
    database = database_from_url(env, "DATABASE_URL", pool_max_size=4)
    env.check()
    assert database["USER"] == "veryheard_api.abc"
    assert database["PORT"] == "6543"
    assert database["CONN_MAX_AGE"] == 0
    assert database["OPTIONS"]["sslmode"] == "verify-full"
    assert database["OPTIONS"]["sslrootcert"] == str(SUPABASE_ROOT_CERTIFICATE)
    assert database["OPTIONS"]["prepare_threshold"] is None
    assert database["OPTIONS"]["pool"]["max_size"] == 4
    assert "assume_role" not in database["OPTIONS"]


def test_local_database_does_not_require_ssl() -> None:
    env = Env({"DATABASE_URL": database_url("veryheard_api", "127.0.0.1", 54322)})
    assert database_from_url(env, "DATABASE_URL", pool_max_size=2)["OPTIONS"]["sslmode"] == "prefer"


@pytest.mark.parametrize("weaker", ["disable", "allow", "prefer", "require", "verify-ca"])
def test_a_remote_database_url_cannot_lower_tls(weaker: str) -> None:
    env = Env(
        {"DATABASE_URL": database_url("veryheard_api.abc", "pooler.example.invalid", 6543) + f"?sslmode={weaker}"}
    )
    database_from_url(env, "DATABASE_URL", pool_max_size=2)
    with pytest.raises(ImproperlyConfigured, match="verify-full"):
        env.check()


def test_supabase_root_certificate_is_a_ca_in_date() -> None:
    """The file shipped with the API is an X.509 CA certificate from Supabase, valid now (D-206)."""
    certificate = x509.load_pem_x509_certificate(SUPABASE_ROOT_CERTIFICATE.read_bytes())
    assert certificate.extensions.get_extension_for_class(x509.BasicConstraints).value.ca
    assert "Supabase" in certificate.subject.rfc4514_string()
    now = datetime.now(UTC)
    assert certificate.not_valid_before_utc <= now < certificate.not_valid_after_utc


@pytest.mark.parametrize("origins", ["http://app.veryheard.com", "https://app.veryheard.com/path", "*"])
def test_cors_origins_must_be_https_origins(origins: str) -> None:
    result = import_prod(GOOD | {"CORS_ALLOWED_ORIGINS": origins})
    assert result.returncode != 0
    assert "CORS_ALLOWED_ORIGINS" in result.stderr


@pytest.mark.parametrize("name", ["RATE_LIMIT_SUBJECT_PEPPER", "INTERNAL_JOBS_HMAC_SECRET"])
def test_short_secrets_are_refused(name: str) -> None:
    result = import_prod(GOOD | {name: "too-short"})
    assert result.returncode != 0
    assert name in result.stderr
    assert "too-short" not in result.stderr
