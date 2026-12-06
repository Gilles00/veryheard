"""Structured JSON logs and Sentry events with personal data scrubbed (security-architecture §6; D-182).

Logs carry the request id, user id (UUID), org id, route, status and latency, never message bodies, emails, phones,
tokens, codes or AI prompts. Two layers keep it so: keys that can hold such data are dropped, and every remaining
string is searched for emails, JWTs, bearer tokens and long digit runs (codes, card and phone numbers).
"""

from __future__ import annotations

import logging
import re
import sys
import traceback
from collections.abc import Callable, MutableMapping
from typing import Any, cast

import structlog
from structlog.contextvars import get_contextvars

# Keys whose values may hold personal data or secrets, wherever they appear.
SENSITIVE_KEYS = frozenset(
    {
        "authorization",
        "cookie",
        "cookies",
        "set-cookie",
        "token",
        "access_token",
        "refresh_token",
        "id_token",
        "jwt",
        "password",
        "secret",
        "api_key",
        "apikey",
        "email",
        "phone",
        "body",
        "data",
        "message",
        "text",
        "content",
        "prompt",
        "completion",
        "code",
        "otp",
        "claims",
        "query",
        "query_string",
        "headers",
        "card",
        "ip",
        "ip_address",
        "env",
    }
)

# Keys the pipeline itself writes, with values that are ids or numbers by construction.
SAFE_KEYS = frozenset(
    {"request_id", "user_id", "org_id", "route", "method", "status", "duration_ms", "level", "timestamp", "logger"}
)

_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*"), "[jwt]"),
    (re.compile(r"(?i)\bbearer\s+\S+"), "Bearer [token]"),
    (re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"), "[email]"),
    (re.compile(r"(?<![\w-])\+?\d(?:[ ().-]?\d){5,}(?![\w-])"), "[number]"),
]


def redact(text: str) -> str:
    for pattern, replacement in _PATTERNS:
        text = pattern.sub(replacement, text)
    return text


def _clean(value: Any) -> Any:
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, dict):
        return {key: _clean(item) for key, item in value.items() if str(key).lower() not in SENSITIVE_KEYS}
    if isinstance(value, (list, tuple)):
        return [_clean(item) for item in value]
    return value


def scrub(_logger: Any, _method: str, event_dict: MutableMapping[str, Any]) -> MutableMapping[str, Any]:
    """structlog processor: drop sensitive keys, redact sensitive values in everything else."""
    for key in list(event_dict):
        if str(key).lower() in SENSITIVE_KEYS:
            del event_dict[key]
        elif key not in SAFE_KEYS:
            event_dict[key] = _clean(event_dict[key])
    return event_dict


def _exception(exc_info: Any) -> BaseException | None:
    if isinstance(exc_info, BaseException):
        return exc_info
    if exc_info is True:
        return sys.exc_info()[1]
    if isinstance(exc_info, tuple) and len(exc_info) == 3:  # noqa: PLR2004
        return exc_info[1]  # type: ignore[no-any-return]
    return None


def render_exception(exc: BaseException) -> str:
    """The stack and the exception types of the chain, never their messages: a message can quote anything (a body, a
    row's values, an input), and no pattern catches free text. The stack shows where; the type shows what."""
    parts: list[str] = []
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        frames = "".join(traceback.format_tb(current.__traceback__))
        parts.append(f"{frames}{type(current).__module__}.{type(current).__qualname__}")
        current = current.__cause__ or (None if current.__suppress_context__ else current.__context__)
    return "\n\nwhile handling:\n".join(reversed(parts))


def format_exc_without_message(
    _logger: Any, _method: str, event_dict: MutableMapping[str, Any]
) -> MutableMapping[str, Any]:
    """structlog processor in place of format_exc_info: the traceback without exception messages."""
    exc = _exception(event_dict.pop("exc_info", None))
    if exc is not None:
        event_dict["exception"] = render_exception(exc)
    return event_dict


_SHARED: list[Callable[..., Any]] = [
    structlog.contextvars.merge_contextvars,
    structlog.stdlib.add_log_level,
    structlog.stdlib.add_logger_name,
    structlog.processors.TimeStamper(fmt="iso", utc=True),
]


def json_formatter() -> logging.Formatter:
    """One JSON object per line, for structlog and standard-library records alike, scrubbed last."""
    return structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=_SHARED,
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            format_exc_without_message,
            scrub,
            structlog.processors.JSONRenderer(),
        ],
    )


def configure_logging(level: int = logging.INFO) -> None:
    structlog.configure(
        processors=[*_SHARED, structlog.stdlib.ProcessorFormatter.wrap_for_formatter],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(json_formatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level)
    # Django logs 4xx and 5xx responses itself; the access line already says it, with the request id.
    logging.getLogger("django.request").setLevel(logging.ERROR)
    logging.getLogger("django.server").setLevel(logging.ERROR)
    # httpx logs every call with its full URL; outbound calls log their own outcome where it matters.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)


def current_request_id() -> str:
    return str(get_contextvars().get("request_id", ""))


# --- Sentry (D-182) -----------------------------------------------------------------------------------------------

_HEADER_ALLOW = frozenset({"content-type", "content-length", "user-agent", "x-request-id"})


def scrub_sentry_event(event: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any] | None:
    """before_send: keep the stack and ids; drop bodies, cookies, query strings, user details; redact text."""
    request = event.get("request")
    if isinstance(request, dict):
        headers = request.get("headers") or {}
        event["request"] = {
            "method": request.get("method"),
            "url": str(request.get("url", "")).split("?", 1)[0],
            "headers": {name: value for name, value in headers.items() if name.lower() in _HEADER_ALLOW},
        }
    user = event.get("user")
    if isinstance(user, dict):
        event["user"] = {"id": user["id"]} if "id" in user else {}
    for value in (event.get("exception") or {}).get("values", []):
        value["value"] = ""  # messages can quote anything (a body, a row, an input); type and stack stay
    for key in ("exception", "breadcrumbs", "logentry", "message", "extra", "contexts", "tags"):
        if key in event:
            event[key] = _sentry_clean(event[key])
    return event


def scrub_sentry_breadcrumb(crumb: dict[str, Any], _hint: dict[str, Any]) -> dict[str, Any] | None:
    crumb.pop("data", None)
    cleaned: dict[str, Any] = _sentry_clean(crumb)
    return cleaned


def _sentry_clean(value: Any) -> Any:
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, dict):
        return {
            key: _sentry_clean(item)
            for key, item in value.items()
            if str(key).lower() not in SENSITIVE_KEYS - {"message", "data", "headers"}
        }
    if isinstance(value, list):
        return [_sentry_clean(item) for item in value]
    return value


def init_sentry(dsn: str, *, environment: str, release: str) -> None:
    import sentry_sdk  # noqa: PLC0415  (only deployed environments with a DSN load it)
    from sentry_sdk.integrations.logging import LoggingIntegration  # noqa: PLC0415

    sentry_sdk.init(
        dsn=dsn,
        # Errors reach Sentry through capture_exception only. Its logging integration would read log records before
        # the scrubbing formatter runs, so it is off.
        disabled_integrations=[LoggingIntegration],
        environment=environment,
        release=release,
        traces_sample_rate=0.0,
        max_request_body_size="never",
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_headers": {"request": {"mode": "allowlist", "terms": sorted(_HEADER_ALLOW)}},
            "http_bodies": [],
            "url_query_params": {"mode": "off"},
            "database_query_data": False,
            "stack_frame_variables": False,
            "gen_ai": {"inputs": False, "outputs": False},
        },
        # Sentry's Event is a TypedDict; the scrubbers treat it as the plain dict it is at run time.
        before_send=cast("Any", scrub_sentry_event),
        before_breadcrumb=cast("Any", scrub_sentry_breadcrumb),
    )
