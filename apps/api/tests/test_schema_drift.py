"""Drift between the code and the contract (D-115; api-boundary.md §6; work item M0.4 step 6).

The schema drf-spectacular generates from the views must match docs/contracts/http for every implemented /v1 path:
same methods, operationIds, response codes, response media types and top-level response properties. Every /v1 route
the API serves is in the contract. /internal/* is not public and stays out of both.
"""

from __future__ import annotations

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
