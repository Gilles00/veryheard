"""Request body parsing (its own module: DRF reads parser classes while defining APIView)."""

from __future__ import annotations

import codecs
import io
import re
from collections.abc import Mapping
from typing import IO, Any

from rest_framework import parsers
from rest_framework.exceptions import ParseError, UnsupportedMediaType

# The contract's bodies are a few levels deep. A depth limit checked before decoding the JSON behaves the same on
# every platform; how deep the decoder itself can go depends on the machine's stack.
MAX_JSON_DEPTH = 64
# Only these characters change the scan's state; a character class cannot backtrack.
_SPECIAL = re.compile(r'[\[\]{}"\\]')


def too_deep(text: str, limit: int = MAX_JSON_DEPTH) -> bool:
    """Whether brackets outside strings nest deeper than `limit`. One pass over the special characters only, so the
    cost grows with the body's length and no input makes it rescan (an unterminated string just ends the scan)."""
    depth = 0
    in_string = False
    escaped = -1  # index of the character a backslash escapes
    for match in _SPECIAL.finditer(text):
        position = match.start()
        if position == escaped:
            continue
        character = text[position]
        if in_string:
            if character == "\\":
                escaped = position + 1
            elif character == '"':
                in_string = False
        elif character == '"':
            in_string = True
        elif character in "[{":
            depth += 1
            if depth > limit:
                return True
        elif character in "]}":
            depth -= 1
    return False


class JSONParser(parsers.JSONParser):
    """DRF's JSON parser for UTF-8 bodies only (RFC 8259 §8.1), refusing nesting deeper than MAX_JSON_DEPTH before the
    JSON is decoded: 415 BAD_REQUEST for another charset, 400 BAD_REQUEST for bad UTF-8 or too deep a body.

    The body is at most 1 MB here: RequestGuardMiddleware refuses anything larger from Content-Length.
    """

    def parse(
        self, stream: IO[Any], media_type: str | None = None, parser_context: Mapping[str, Any] | None = None
    ) -> Any:
        encoding = (parser_context or {}).get("encoding") or "utf-8"
        try:
            utf8 = codecs.lookup(encoding).name == "utf-8"
        except LookupError:
            utf8 = False
        if not utf8:
            raise UnsupportedMediaType(media_type or "")
        raw = stream.read()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ParseError("The body is not UTF-8") from exc
        if too_deep(text):
            raise ParseError("JSON nested too deeply")
        try:
            return super().parse(io.BytesIO(raw), media_type, {**(parser_context or {}), "encoding": "utf-8"})
        except RecursionError as exc:
            raise ParseError("JSON nested too deeply") from exc
