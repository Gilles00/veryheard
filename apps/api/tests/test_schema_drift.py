"""Drift between the code and the contract (D-115; api-boundary.md §6; work item M0.4 step 6).

The schema drf-spectacular generates from the views must match docs/contracts/http for every implemented /v1 path:
same methods, operationIds, response codes, response media types and top-level response properties. Every /v1 route
the API serves is in the contract. /internal/* is not public and stays out of both.
"""

from __future__ import annotations

import re
from typing import Any

from drf_spectacular.generators import SchemaGenerator

from tests.contract import contract

METHODS = {"get", "post", "put", "patch", "delete"}


def generated() -> dict[str, Any]:
    schema: dict[str, Any] = SchemaGenerator(urlconf="veryheard.urls").get_schema(request=None, public=True)
    return schema


def _resolve_local(node: Any, root: dict[str, Any]) -> Any:
    if isinstance(node, dict) and "$ref" in node:
        value: Any = root
        for part in node["$ref"].lstrip("#/").split("/"):
            value = value[part]
        return _resolve_local(value, root)
    return node


def _properties(response: dict[str, Any], root: dict[str, Any], media: str) -> set[str]:
    schema = _resolve_local(response.get("content", {}).get(media, {}).get("schema", {}), root)
    return set(schema.get("properties", {}))


def test_every_served_v1_route_is_in_the_contract() -> None:
    served = {path for path in generated()["paths"] if path.startswith("/v1/")}
    assert served
    assert served <= set(contract()["paths"]), served - set(contract()["paths"])


def test_internal_routes_stay_out_of_the_public_schema() -> None:
    assert not [path for path in generated()["paths"] if path.startswith("/internal/")]


def test_each_implemented_operation_matches_the_contract() -> None:
    schema = generated()
    for path, item in schema["paths"].items():
        promised = contract()["paths"][path]
        assert {m for m in item if m in METHODS} == {m for m in promised if m in METHODS}, path
        for method, operation in item.items():
            if method not in METHODS:
                continue
            expected = promised[method]
            where = f"{method.upper()} {path}"
            assert operation["operationId"] == expected["operationId"], where
            assert set(operation["responses"]) == set(expected["responses"]), where
            for code, raw in operation["responses"].items():
                response = _resolve_local(raw, schema)
                media = set(response.get("content", {}))
                assert media == set(expected["responses"][code].get("content", {})), f"{where} {code}"
                for kind in media:
                    assert _properties(response, schema, kind) == _properties(
                        expected["responses"][code], contract(), kind
                    ), f"{where} {code} {kind}"


def _served_views() -> dict[str, type]:
    """The view class behind each served path, keyed like the contract (`<uuid:org_id>` becomes `{org_id}`)."""
    from django.urls import URLPattern, get_resolver

    views: dict[str, type] = {}
    for entry in get_resolver("veryheard.urls").url_patterns:
        if isinstance(entry, URLPattern):
            route = re.sub(r"<(?:\w+:)?(\w+)>", r"{\1}", str(entry.pattern))
            views["/" + route] = entry.callback.view_class  # type: ignore[attr-defined]
    return views


def test_each_operation_declares_the_contracts_throttle_turnstile_and_idempotency() -> None:
    """The contract's x-throttle, x-turnstile and Idempotency-Key are what the view enforces (D-115, D-131, D-199)."""
    views = _served_views()
    for path, item in generated()["paths"].items():
        view = views[path]
        for method in (m for m in item if m in METHODS):
            expected = contract()["paths"][path][method]
            where = f"{method.upper()} {path}"
            assert view.throttle_scope == expected.get("x-throttle"), where
            assert view.turnstile == (expected.get("x-turnstile") == "required"), where
            names = {parameter.get("name") for parameter in expected.get("parameters", [])}
            assert view.idempotent == ("Idempotency-Key" in names), where
