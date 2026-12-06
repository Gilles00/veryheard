"""Settings for pytest (CI's api job and this machine).

Database tests run against the local Supabase stack that CI starts with every migration applied (D-195), connected as
veryheard_api like production; tests/conftest.py gives that role a fresh password for the run. Tokens are signed by
keys the tests make, served from an in-memory key set, never Supabase's.
"""

import secrets

from veryheard.settings.base import *  # noqa: F403

DEBUG = False
ALLOWED_HOSTS = ["testserver", "api.veryheard.test"]
SECRET_KEY = "test-only-key-not-used-anywhere-else-0123456789-abcdefghijklmnop"  # noqa: S105  # nosec B105

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "postgres",
        "USER": "veryheard_api",
        # Set by tests/conftest.py for the run.
        "PASSWORD": "",  # nosec B105
        "HOST": "127.0.0.1",
        "PORT": "54322",
        "CONN_MAX_AGE": 0,
        "CONN_HEALTH_CHECKS": False,
        "ATOMIC_REQUESTS": False,
        "OPTIONS": {
            "sslmode": "disable",
            "connect_timeout": 5,
            "application_name": "veryheard-api-tests",
            "prepare_threshold": None,
            # Two connections, as in spike (b): concurrent requests share them.
            "pool": {"min_size": 0, "max_size": 2, "timeout": 10, "max_idle": 60},
        },
        "TEST": {"NAME": "postgres"},
    }
}

SUPABASE_URL = "https://auth.veryheard.test"
SUPABASE_JWKS_URL = "https://auth.veryheard.test/auth/v1/.well-known/jwks.json"
SUPABASE_JWT_ISSUER = "https://auth.veryheard.test/auth/v1"

APP_VERSION = "test"

# Off in tests; tests/test_throttles.py and the throttle cases elsewhere switch them on.
THROTTLES_ENABLED = False
# Made at start-up, so no value in the repository looks like a secret.
RATE_LIMIT_SUBJECT_PEPPER = secrets.token_hex(32)
INTERNAL_JOBS_HMAC_SECRET = secrets.token_hex(32)
