"""Settings for every Vercel deployment: previews, staging and production (docs/delivery/runbooks/vercel.md).

Values come only from environment variables (Vercel, sensitive where secret); a missing or malformed one stops the
start-up with one message naming every problem.
"""

from veryheard.settings.base import *  # noqa: F403
from veryheard.settings.env import Env, database_from_url

env = Env()

SECRET_KEY = env.text("DJANGO_SECRET_KEY", min_length=50)
DATABASES = {
    "default": database_from_url(
        env, "DATABASE_URL", pool_max_size=env.number("DATABASE_POOL_MAX_SIZE", 2, minimum=1, maximum=20)
    )
}

SUPABASE_URL = env.url("SUPABASE_URL")
SUPABASE_JWKS_URL = env.url("SUPABASE_JWKS_URL")
SUPABASE_JWT_ISSUER = env.url("SUPABASE_JWT_ISSUER")

# Exact hosts only. A preview also answers on its own deployment and branch URLs, which Vercel sets per deployment.
_vercel_env = env.text("VERCEL_ENV", "")
ALLOWED_HOSTS = env.items("DJANGO_ALLOWED_HOSTS", [] if _vercel_env == "preview" else None)
if _vercel_env == "preview":
    ALLOWED_HOSTS += [host for host in (env.text("VERCEL_URL", ""), env.text("VERCEL_BRANCH_URL", "")) if host]
if not ALLOWED_HOSTS:
    env.problem("DJANGO_ALLOWED_HOSTS is empty")

# Vercel terminates TLS and sets X-Forwarded-Proto itself; it overwrites X-Vercel-Forwarded-For with the client's
# address on every request, so a client cannot choose the address its rate limits are counted under.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
CLIENT_IP_META_KEY = "HTTP_X_VERCEL_FORWARDED_FOR"

APP_VERSION = env.text("VERCEL_GIT_COMMIT_SHA", "unknown")

RATE_LIMIT_SUBJECT_PEPPER = env.text("RATE_LIMIT_SUBJECT_PEPPER", min_length=32)
INTERNAL_JOBS_HMAC_SECRET = env.text("INTERNAL_JOBS_HMAC_SECRET", min_length=32)
INTERNAL_JOBS_HMAC_SECRET_PREVIOUS = env.text("INTERNAL_JOBS_HMAC_SECRET_PREVIOUS", "")
if INTERNAL_JOBS_HMAC_SECRET_PREVIOUS and len(INTERNAL_JOBS_HMAC_SECRET_PREVIOUS) < 32:  # noqa: PLR2004
    env.problem("INTERNAL_JOBS_HMAC_SECRET_PREVIOUS must be at least 32 characters")
TURNSTILE_SECRET_KEY = env.text("TURNSTILE_SECRET_KEY", "")
CORS_ALLOWED_ORIGINS = env.items("CORS_ALLOWED_ORIGINS", [])
for _origin in CORS_ALLOWED_ORIGINS:
    if not _origin.startswith("https://") or _origin.count("/") != 2:  # noqa: PLR2004
        env.problem("CORS_ALLOWED_ORIGINS must list https://host origins only")

SENTRY_DSN = env.url("SENTRY_DSN_API", default="")

env.check()

if SENTRY_DSN:
    from veryheard.core.logging import init_sentry

    init_sentry(SENTRY_DSN, environment=_vercel_env or "production", release=APP_VERSION)
