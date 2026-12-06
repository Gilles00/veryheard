"""Request body parsing (its own module: DRF reads parser classes while defining APIView)."""

from __future__ import annotations

import io
import re
from collections.abc import Mapping
from typing import IO, Any

from rest_framework import parsers
from rest_framework.exceptions import ParseError

# The contract's bodies are a few levels deep. A depth limit checked before decoding behaves the same on every
# platform; how deep the decoder itself can go depends on the machine's stack.
MAX_JSON_DEPTH = 64
_STRUCTURE = re.compile(rb'"(?:\\.|[^"\\])*"|[\[\]{}]')


def too_deep(raw: bytes, limit: int = MAX_JSON_DEPTH) -> bool:
    """Whether brackets outside strings nest deeper than `limit` (strings are skipped whole, escapes included)."""
    depth = 0
    for match in _STRUCTURE.finditer(raw):
        token = match.group()
        if token in {b"[", b"{"}:
            depth += 1
            if depth > limit:
                return True
        elif token in {b"]", b"}"}:
            depth -= 1
    return False


class JSONParser(parsers.JSONParser):
    """DRF's JSON parser, refusing nesting deeper than MAX_JSON_DEPTH with 400 BAD_REQUEST, before decoding.

    The body is at most 1 MB here: RequestGuardMiddleware refuses anything larger from Content-Length.
    """

    def parse(
        self, stream: IO[Any], media_type: str | None = None, parser_context: Mapping[str, Any] | None = None
    ) -> Any:
        raw = stream.read()
        if too_deep(raw):
            raise ParseError("JSON nested too deeply")
        try:
            return super().parse(io.BytesIO(raw), media_type, parser_context)
        except RecursionError as exc:
            raise ParseError("JSON nested too deeply") from exc
