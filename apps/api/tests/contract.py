"""The HTTP contract (docs/contracts/http/openapi.yaml), with every $ref across its files resolved."""

from __future__ import annotations

import functools
from pathlib import Path
from typing import Any

import yaml

CONTRACT_DIR = Path(__file__).resolve().parents[3] / "docs" / "contracts" / "http"


@functools.cache
def _load(path: Path) -> Any:
    return yaml.safe_load(path.read_text())


def _resolve(node: Any, base: Path, depth: int = 0) -> Any:
    if depth > 50:
        raise RecursionError("$ref cycle in the contract")
    if isinstance(node, dict):
        if "$ref" in node:
            target, _, pointer = node["$ref"].partition("#")
            path = (base.parent / target).resolve() if target else base
            value = _load(path)
            for part in [p for p in pointer.split("/") if p]:
                value = value[part.replace("~1", "/").replace("~0", "~")]
            return _resolve(value, path, depth + 1)
        return {key: _resolve(value, base, depth) for key, value in node.items()}
    if isinstance(node, list):
        return [_resolve(item, base, depth) for item in node]
    return node


@functools.cache
def contract() -> dict[str, Any]:
    root = CONTRACT_DIR / "openapi.yaml"
    resolved: dict[str, Any] = _resolve(_load(root), root)
    return resolved


def operation(path: str, method: str) -> dict[str, Any]:
    result: dict[str, Any] = contract()["paths"][path][method]
    return result
