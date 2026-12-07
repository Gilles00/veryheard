"""Settings shared by every environment. Environment-specific values live in dev.py, test.py and prod.py.

Django keeps nothing in the database of its own (D-112): no auth, admin, sessions or contenttypes apps, no
migrations. Every request is authenticated by a Supabase access token (D-128) and runs in one transaction as the
caller's role (D-113, veryheard.core.db).
"""

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent

DEBUG = False
ALLOWED_HOSTS: list[str] = []

INSTALLED_APPS = [
    "corsheaders",
    "rest_framework",
    "drf_spectacular",
    "veryheard.core",
]

MIDDLEWARE = [
    "veryheard.core.headers.RequestContextMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "veryheard.core.headers.ApiHeadersMiddleware",
    "veryheard.core.headers.RequestGuardMiddleware",
]

ROOT_URLCONF = "veryheard.urls"
WSGI_APPLICATION = "veryheard.wsgi.application"
# Spike (c), second try: Vercel serves ASGI when this is set (spike branch only).
ASGI_APPLICATION = "veryheard.asgi.application"
TEMPLATES: list[dict[str, object]] = []

LANGUAGE_CODE = "en"
USE_I18N = False
# UTC on both sides, so Django never sends a session-level SET TIME ZONE through the pooler (spike (b), step 1).
TIME_ZONE = "UTC"
USE_TZ = True

APPEND_SLASH = False
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
# Django apps that would need tables of their own are not installed (D-112).
MIGRATION_MODULES: dict[str, None] = {}

# Request bodies above 1 MB are refused (security-architecture §4); files go to Storage directly.
API_MAX_BODY_BYTES = 1_048_576
DATA_UPLOAD_MAX_MEMORY_SIZE = API_MAX_BODY_BYTES

# D-129 for the API. HSTS is sent on HTTPS requests; the rest of the headers come from ApiHeadersMiddleware.
SECURE_HSTS_SECONDS = 63_072_000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"

# `manage.py check --deploy` warnings that do not apply to this API:
# - security.W002: X-Frame-Options is set by ApiHeadersMiddleware (DENY), with frame-ancestors 'none' in the CSP.
# - security.W003: no CSRF middleware: the API takes bearer tokens only, never cookies (security-architecture §3).
# - security.W008: Vercel redirects HTTP to HTTPS at the edge and HSTS is sent; the API never sees plain HTTP.
SILENCED_SYSTEM_CHECKS = ["security.W002", "security.W003", "security.W008"]

# The request's own address; prod.py replaces it with the header Vercel overwrites on every request.
CLIENT_IP_META_KEY = "REMOTE_ADDR"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["veryheard.core.auth.SupabaseJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["veryheard.core.parsers.JSONParser"],
    "DEFAULT_CONTENT_NEGOTIATION_CLASS": "veryheard.core.negotiation.JSONOnlyNegotiation",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "veryheard.core.errors.exception_handler",
    # No OPTIONS metadata: it is not in the contract and would publish each view's docstring.
    "DEFAULT_METADATA_CLASS": None,
    "UNAUTHENTICATED_USER": None,
    # A DRF setting, not a password.
    "UNAUTHENTICATED_TOKEN": None,  # nosec B105
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Veryheard API",
    "VERSION": "1.0.0-draft",
    "SERVE_INCLUDE_SCHEMA": False,
}

# CORS (D-129): our own origins only, on /v1 only, never with credentials (bearer tokens, no cookies). Each environment
# lists its web apps' origins in CORS_ALLOWED_ORIGINS; the widget's registered domains join for /v1/widget/* in M11.
CORS_ALLOWED_ORIGINS: list[str] = []
CORS_URLS_REGEX = r"^/v1/"
CORS_ALLOW_CREDENTIALS = False
CORS_ALLOW_HEADERS = ["authorization", "content-type", "idempotency-key", "cf-turnstile-token", "x-request-id"]
CORS_EXPOSE_HEADERS = ["retry-after", "x-request-id", "etag"]
CORS_PREFLIGHT_MAX_AGE = 600

# Throttles (D-131, D-199): scope -> [(subject, count, window_seconds)]. DEFAULT values from
# docs/features/trust-and-safety/README.md › Rate limits; each work item adds the scopes its endpoints use.
THROTTLES_ENABLED = True
THROTTLE_SCOPES: dict[str, list[tuple[str, int, int]]] = {
    "public_ip": [("ip", 60, 60)],
}
# HMAC key for personal-data throttle subjects (D-199 point 3, D-202 point 5); set by each environment module.
RATE_LIMIT_SUBJECT_PEPPER = ""

# /internal/* signature (internal.md, D-199 point 4); the previous secret is accepted during a rotation only.
INTERNAL_JOBS_HMAC_SECRET = ""  # nosec B105
INTERNAL_JOBS_HMAC_SECRET_PREVIOUS = ""  # nosec B105

# Cloudflare Turnstile (D-120); endpoints marked for it fail closed without the secret.
TURNSTILE_SECRET_KEY = ""  # nosec B105

# GET /v1/public/app-config in M0 (stub values); from M1 the console edits them in app.app_config.
APP_CONFIG: dict[str, object] = {
    "min_app_version_android": "0.0.0",
    "min_app_version_ios": "0.0.0",
    "maintenance_message": None,
    "flags": {},
}

# The Supabase project this API trusts (D-128); set by each environment module.
SUPABASE_URL = ""
SUPABASE_JWKS_URL = ""
SUPABASE_JWT_ISSUER = ""

# The deployed commit, shown by GET /v1/health.
APP_VERSION = "dev"

LOGGING_CONFIG = None  # veryheard.core.apps configures logging once (structlog, scrubbed JSON lines).
