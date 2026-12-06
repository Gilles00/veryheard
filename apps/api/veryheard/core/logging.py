"""Structured JSON logs and Sentry events with personal data scrubbed (security-architecture §6; D-182, D-207).

Logs carry the request id, user id (UUID), org id, route, status and latency, never message bodies, emails, phones,
tokens, codes or AI prompts. Two layers keep it so: keys that can hold such data are dropped, and every remaining
string is searched for emails, JWTs, bearer tokens and long digit runs (codes, card and phone numbers).
"""

from __future__ import annotations

import logging
import re
import sys
import threading
import time
import traceback
from collections.abc import Callable, MutableMapping
from pathlib import Path
from typing import Any, cast

import sentry_sdk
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


_DB_MODULES = ("psycopg", "django.db")


def exception_message(exc: BaseException) -> str:
    """An exception's message for logs and Sentry (D-207). Database errors keep their first line only: Postgres adds
    DETAIL and CONTEXT lines that quote a row's values. Every message is then redacted like any other text."""
    message = str(exc)
    if type(exc).__module__.startswith(_DB_MODULES):
        message = message.split("\n", 1)[0]
    return message


def render_exception(exc: BaseException) -> str:
    """The traceback of the exception chain: frames, then `module.Type: message` for each exception."""
    parts: list[str] = []
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        frames = "".join(traceback.format_tb(current.__traceback__))
        parts.append(f"{frames}{type(current).__module__}.{type(current).__qualname__}: {exception_message(current)}")
        current = current.__cause__ or (None if current.__suppress_context__ else current.__context__)
    return "\n\nwhile handling:\n".join(reversed(parts))


def format_exception(_logger: Any, _method: str, event_dict: MutableMapping[str, Any]) -> MutableMapping[str, Any]:
    """structlog processor in place of format_exc_info: the traceback, with database detail lines left out. The scrub
    that follows redacts emails, tokens and long numbers in it."""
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


_SENTRY_LEVELS = frozenset({"error", "critical", "exception", "fatal"})
# django.request repeats, as a status line, a crash that is already an event of its own.
_NOT_SENT = ("django.request",)


class RepeatLimiter:
    """One Sentry event per key per window (D-209), counting the repeats it holds back. Per instance: Vercel instances
    share no memory, so N warm instances send at most N events per key per window."""

    def __init__(self, window_seconds: float = 60.0, max_keys: int = 1000, clock: Callable[[], float] = time.monotonic):
        self.window = window_seconds
        self.max_keys = max_keys
        self.clock = clock
        self._lock = threading.Lock()
        self._seen: dict[str, tuple[float, int]] = {}  # key -> (when last sent, repeats held back since)

    def admit(self, key: str) -> int | None:
        """None: hold this one back. Otherwise send it, with the number of repeats held back since the last one."""
        now = self.clock()
        with self._lock:
            last = self._seen.get(key)
            if last is not None and now - last[0] < self.window:
                self._seen[key] = (last[0], last[1] + 1)
                return None
            if last is None and len(self._seen) >= self.max_keys:
                # Forget keys whose window has passed; if all are recent, the oldest goes.
                expired = [name for name, (sent, _) in self._seen.items() if now - sent >= self.window]
                for name in expired or [min(self._seen, key=lambda name: self._seen[name][0])]:
                    del self._seen[name]
            self._seen[key] = (now, 0)
            return last[1] if last is not None else 0


sentry_repeats = RepeatLimiter()


# Our code: the API's own package. Tested positively, so the answer does not depend on where the deployment keeps its
# libraries; pseudo-files such as "<frozen os>" are never ours.
OUR_CODE_ROOTS: tuple[Path, ...] = (Path(__file__).resolve().parents[1],)
# Fields of an error line that name objects (never data) and tell one database error from another.
_KEY_FIELDS = ("sqlstate", "constraint", "table")


def _is_ours(filename: str) -> bool:
    if filename.startswith("<"):
        return False
    path = Path(filename).resolve()
    return any(path.is_relative_to(root) for root in OUR_CODE_ROOTS)


def _our_frame(exc: BaseException) -> str:
    """The innermost place in our code the exception passed: a library raises from the same line for every caller
    (psycopg re-raises every SQL error from one line), so its frames cannot tell two crashes apart. Falls back to the
    innermost frame when the exception never passed through our code."""
    frames = traceback.extract_tb(exc.__traceback__)
    for frame in reversed(frames):
        if _is_ours(frame.filename):
            return f"{frame.filename}:{frame.lineno}"
    return f"{frames[-1].filename}:{frames[-1].lineno}" if frames else ""


def _sentry_key(event_dict: MutableMapping[str, Any], exc: BaseException | None) -> str:
    """The error's name (D-209): the line's event name, its object-name fields (SQL state, constraint, table) and, for
    an exception, its type and the innermost place in our code it passed, so different crashes are told apart."""
    parts = [str(event_dict.get("event", ""))]
    parts += [f"{name}={event_dict[name]}" for name in _KEY_FIELDS if event_dict.get(name) is not None]
    if exc is not None:
        parts += [f"{type(exc).__module__}.{type(exc).__qualname__}", _our_frame(exc)]
    return "|".join(parts)


def send_errors_to_sentry(_logger: Any, method: str, event_dict: MutableMapping[str, Any]) -> MutableMapping[str, Any]:
    """structlog processor: error-level lines become Sentry events (D-208), at most one per error name per minute
    (D-209). With an exception, the event carries its type, message and stack; without one, the line's event name is
    the message, so repeats group into one issue. The line's other fields ride along as context, scrubbed, with the
    number of repeats held back since the last event. Runs while the exception is still an object, before
    format_exception turns it into text, and before the log record exists. The log line itself is always written."""
    if method not in _SENTRY_LEVELS or str(event_dict.get("logger", "")).startswith(_NOT_SENT):
        return event_dict
    if not sentry_sdk.get_client().is_active():
        return event_dict
    exc = _exception(event_dict.get("exc_info"))
    held_back = sentry_repeats.admit(_sentry_key(event_dict, exc))
    if held_back is None:
        return event_dict
    fields = {key: value for key, value in event_dict.items() if not key.startswith("_") and key not in {"exc_info"}}
    context = dict(scrub(None, method, fields))
    context["repeats_held_back"] = held_back
    with sentry_sdk.new_scope() as scope:
        scope.set_tag("log_event", redact(str(event_dict.get("event", ""))))
        scope.set_context("log", context)
        if exc is not None:
            sentry_sdk.capture_exception(exc)
        else:
            sentry_sdk.capture_message(redact(str(event_dict.get("event", ""))), level="error")
    return event_dict


def json_formatter() -> logging.Formatter:
    """One JSON object per line, for structlog and standard-library records alike, scrubbed last."""
    return structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=[*_SHARED, send_errors_to_sentry],
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            format_exception,
            scrub,
            structlog.processors.JSONRenderer(),
        ],
    )


def configure_logging(level: int = logging.INFO) -> None:
    structlog.configure(
        # Errors go to Sentry first, while the exception is still an object; then it becomes text (database errors
        # cut to their first line) and everything is scrubbed, all before the log record exists, so the breadcrumbs
        # Sentry builds from records see only clean text (D-207).
        processors=[
            *_SHARED,
            send_errors_to_sentry,
            format_exception,
            scrub,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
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
    """before_send: keep the exception (type, message, stack) and ids; drop bodies, cookies, query strings and user
    details; redact emails, tokens and long numbers in every text that is left (D-207)."""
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
        if str(value.get("module") or "").startswith(_DB_MODULES):
            value["value"] = str(value.get("value") or "").split("\n", 1)[0]  # Postgres detail lines quote row values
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
        # Error-level lines become events through send_errors_to_sentry (one per line, crashes with their stack).
        # Sentry's own integration adds the INFO-and-up lines before them as breadcrumbs only: its events would carry
        # the whole structlog dict as their title, so nothing would group. Sentry's separate Logs product stays off.
        integrations=[LoggingIntegration(level=None, breadcrumb_level=logging.INFO, event_level=None)],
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
