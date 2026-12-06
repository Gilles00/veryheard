"""Settings for `pnpm api:dev` on this machine, against the veryheard-dev project (D-053).

`pnpm api:dev` loads apps/api/.env.local (git-ignored): DATABASE_URL (the transaction pooler, user veryheard_api),
SUPABASE_URL, SUPABASE_JWKS_URL and SUPABASE_JWT_ISSUER.
"""

import secrets

from veryheard.settings.base import *  # noqa: F403
from veryheard.settings.env import Env, database_from_url

env = Env()

DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]
# Nothing is signed with it in M0; a fresh key per run keeps a real one off this machine.
SECRET_KEY = env.text("DJANGO_SECRET_KEY", secrets.token_urlsafe(50))
DATABASES = {"default": database_from_url(env, "DATABASE_URL", pool_max_size=2)}

# Fresh per run unless set: nothing outside this machine uses them.
RATE_LIMIT_SUBJECT_PEPPER = env.text("RATE_LIMIT_SUBJECT_PEPPER", secrets.token_hex(32))
INTERNAL_JOBS_HMAC_SECRET = env.text("INTERNAL_JOBS_HMAC_SECRET", secrets.token_hex(32))
TURNSTILE_SECRET_KEY = env.text("TURNSTILE_SECRET_KEY", "")
CORS_ALLOWED_ORIGINS = env.items("CORS_ALLOWED_ORIGINS", [])

SUPABASE_URL = env.url("SUPABASE_URL")
SUPABASE_JWKS_URL = env.url("SUPABASE_JWKS_URL")
SUPABASE_JWT_ISSUER = env.url("SUPABASE_JWT_ISSUER")

env.check()
