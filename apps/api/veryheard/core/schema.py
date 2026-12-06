"""Shapes for the generated OpenAPI schema, which the drift test compares with docs/contracts/http (D-115)."""

from __future__ import annotations

from typing import Any

from drf_spectacular.utils import OpenApiResponse

PROBLEM = "application/problem+json"

# components/errors.yaml › Problem, as a plain schema: a serializer cannot have a field called `fields`.
PROBLEM_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["type", "title", "status", "code", "request_id"],
    "properties": {
        "type": {"type": "string", "format": "uri"},
        "title": {"type": "string"},
        "status": {"type": "integer"},
        "code": {"type": "string"},
        "detail": {"type": "string"},
        "fields": {"type": "object", "additionalProperties": {"type": "array", "items": {"type": "string"}}},
        "request_id": {"type": "string"},
    },
}


def problems(*statuses: int) -> dict[tuple[int, str], OpenApiResponse]:
    """`extend_schema(responses=...)` entries for problem+json answers."""
    return {(status, PROBLEM): OpenApiResponse(response=PROBLEM_SCHEMA) for status in statuses}
