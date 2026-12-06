"""Typed reading of environment variables for the settings modules.

Every problem is collected and reported at once, naming the variable and never its value, so a deploy with a
missing or malformed variable fails at start-up with one readable message (docs/architecture/environments-and-config.md
§3). Values are never logged.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured

_MISSING: Any = object()

# Supabase's root CA, downloaded from the dashboard (Project Settings → Database → SSL Configuration). Public, not a
# secret; it signs the certificates of the database and the Supavisor poolers (D-206).
SUPABASE_ROOT_CERTIFICATE = Path(__file__).resolve().parent.parent / "certs" / "supabase-ca.crt"


class Env:
    def __init__(self, environ: Mapping[str, str] | None = None) -> None:
        self._environ = os.environ if environ is None else environ
        self._problems: list[str] = []

    def _raw(self, name: str) -> str | None:
        value = self._environ.get(name)
        if value is None or value.strip() == "":
            return None
        return value.strip()

    def text(self, name: str, default: Any = _MISSING, *, min_length: int = 1) -> Any:
        value = self._raw(name)
        if value is None:
            if default is _MISSING:
                self._problems.append(f"{name} is not set")
                return ""
            return default
        if len(value) < min_length:
            self._problems.append(f"{name} must be at least {min_length} characters")
            return ""
        return value

    def url(self, name: str, *, schemes: tuple[str, ...] = ("https",), default: Any = _MISSING) -> Any:
        value = self.text(name, default)
        if value is default or value == "":
            return value
        parts = urlsplit(value)
        if parts.scheme not in schemes or not parts.hostname:
            self._problems.append(f"{name} must be a {' or '.join(schemes)} URL")
            return ""
        return value

    def number(self, name: str, default: int, *, minimum: int, maximum: int) -> int:
        value = self._raw(name)
        if value is None:
            return default
        try:
            number = int(value)
        except ValueError:
            self._problems.append(f"{name} must be a whole number")
            return default
        if not minimum <= number <= maximum:
            self._problems.append(f"{name} must be between {minimum} and {maximum}")
            return default
        return number

    def items(self, name: str, default: list[str] | None = None) -> list[str]:
        value = self._raw(name)
        if value is None:
            if default is None:
                self._problems.append(f"{name} is not set")
                return []
            return list(default)
        return [item.strip() for item in value.split(",") if item.strip()]

    def problem(self, message: str) -> None:
        self._problems.append(message)

    def check(self) -> None:
        if self._problems:
            raise ImproperlyConfigured("Environment: " + "; ".join(self._problems))


def database_from_url(env: Env, name: str, *, pool_max_size: int, pool_min_size: int = 0) -> dict[str, Any]:
    """DATABASES['default'] from a postgresql:// URL (D-113: the Supavisor transaction pooler, user veryheard_api).

    Prepared statements stay off (Django's default for psycopg 3, needed by transaction pooling) and the connection
    pool hands each request one connection. Any host but this machine is reached with sslmode=verify-full against
    Supabase's root certificate shipped with the API (D-206): encrypted, and the server's certificate and host name
    checked, so nothing in the middle can pose as the database. A URL asking for less is refused.
    """
    url = env.text(name)
    if not url:
        return {}
    parts = urlsplit(url)
    if parts.scheme not in {"postgres", "postgresql"} or not parts.hostname or not parts.path.strip("/"):
        env.problem(f"{name} must be a postgresql://user:password@host:port/database URL")
        return {}
    query = dict(parse_qsl(parts.query))
    local = parts.hostname in {"127.0.0.1", "localhost", "::1"}
    tls: dict[str, str] = {"sslmode": query.get("sslmode", "prefer")}
    if not local:
        if query.get("sslmode", "verify-full") != "verify-full":
            env.problem(f"{name} must not ask for an sslmode other than verify-full (D-206)")
        if not SUPABASE_ROOT_CERTIFICATE.is_file():
            env.problem(f"Supabase's root certificate is missing at {SUPABASE_ROOT_CERTIFICATE.name} (D-206)")
        tls = {"sslmode": "verify-full", "sslrootcert": str(SUPABASE_ROOT_CERTIFICATE)}
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(parts.path.lstrip("/")),
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "HOST": parts.hostname,
        "PORT": str(parts.port or 5432),
        # A pool returns the connection at the end of each request; persistent connections are not allowed with it.
        "CONN_MAX_AGE": 0,
        "CONN_HEALTH_CHECKS": False,
        "ATOMIC_REQUESTS": False,
        "OPTIONS": {
            **tls,
            "connect_timeout": 5,
            "application_name": "veryheard-api",
            "prepare_threshold": None,
            "pool": {
                "min_size": pool_min_size,
                "max_size": pool_max_size,
                "timeout": 5,
                "max_idle": 60,
                "max_lifetime": 1800,
            },
        },
    }
