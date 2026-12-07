"""Rules checked by reading the code (AGENTS.md › Code Review Rules; spike (b) step 1; security-architecture §1).

- No session-level SET anywhere in apps/api: a SET without LOCAL (or set_config(..., false)) would stay on a pooled
  server connection and reach the next request through Supavisor's transaction mode.
- Role switching and `service_worker` live only in veryheard/core/db.py, behind @system_task.
- Every endpoint is an ApiView that declares its authentication mode and its permission classes itself.
- JSON only: no browsable API, no form parsers.
"""

from __future__ import annotations

import ast
import re
from pathlib import Path

from django.conf import settings
from django.urls import URLPattern, URLResolver, get_resolver

from veryheard.core.views import ApiView, AuthMode

PACKAGE = Path(__file__).resolve().parents[1] / "veryheard"
DB_MODULE = PACKAGE / "core" / "db.py"


def string_literals(path: Path) -> list[str]:
    """Every string constant in the module except docstrings (prose, not SQL)."""
    tree = ast.parse(path.read_text())
    docstrings = {
        id(node.body[0].value)
        for node in ast.walk(tree)
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef))
        and node.body
        and isinstance(node.body[0], ast.Expr)
        and isinstance(node.body[0].value, ast.Constant)
    }
    return [
        node.value
        for node in ast.walk(tree)
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in docstrings
    ]


def python_files() -> list[Path]:
    return sorted(PACKAGE.rglob("*.py"))


SESSION_SET = re.compile(r"(^|;)\s*set\s+(?!local\b)[a-z_\"]", re.IGNORECASE | re.MULTILINE)
SESSION_SET_CONFIG = re.compile(r"set_config\s*\([^)]*,\s*false\s*\)", re.IGNORECASE)
ROLE_SWITCH = re.compile(r"\bset\s+(local\s+)?role\b|set_config\s*\(\s*'role'", re.IGNORECASE)


def test_no_session_level_set_in_the_api() -> None:
    offenders = [
        f"{path.relative_to(PACKAGE)}: {literal.strip()[:80]}"
        for path in python_files()
        for literal in string_literals(path)
        if SESSION_SET.search(literal) or SESSION_SET_CONFIG.search(literal)
    ]
    assert offenders == []


def test_the_rule_catches_what_it_should() -> None:
    assert SESSION_SET.search("set role authenticated")
    assert SESSION_SET.search("select 1; SET search_path = public")
    assert SESSION_SET.search("SET SESSION statement_timeout = '5s'")
    assert not SESSION_SET.search("set local role authenticated")
    assert SESSION_SET_CONFIG.search("select set_config('request.jwt.claims', %s, false)")
    assert not SESSION_SET_CONFIG.search("select set_config('request.jwt.claims', %s, true)")


def test_no_assume_role_option() -> None:
    assert "assume_role" not in str(settings.DATABASES)
    for path in python_files():
        assert "assume_role" not in path.read_text(), path


def test_role_switching_and_service_worker_only_in_core_db() -> None:
    for path in python_files():
        if path == DB_MODULE:
            continue
        literals = " ".join(string_literals(path))
        assert "service_worker" not in literals, path
        assert not ROLE_SWITCH.search(literals), path


def _views(resolver: URLResolver, prefix: str = "") -> list[tuple[str, type]]:
    found: list[tuple[str, type]] = []
    for entry in resolver.url_patterns:
        if isinstance(entry, URLResolver):
            found += _views(entry, prefix + str(entry.pattern))
        elif isinstance(entry, URLPattern):
            view_class = getattr(entry.callback, "view_class", None) or getattr(entry.callback, "cls", None)
            found.append((prefix + str(entry.pattern), view_class or type(entry.callback)))
    return found


def test_every_endpoint_declares_authentication_and_permissions() -> None:
    views = _views(get_resolver("veryheard.urls"))
    assert views, "no endpoints found"
    for route, view in views:
        assert isinstance(view, type), route
        assert issubclass(view, ApiView), f"{route}: every endpoint is an ApiView"
        declared = {name for klass in view.__mro__ if klass not in ApiView.__mro__ for name in vars(klass)}
        assert "permission_classes" in declared, f"{route}: permission_classes must be declared on the view"
        assert "auth_mode" in declared, f"{route}: auth_mode must be declared on the view"
        assert "throttle_scope" in declared, f"{route}: throttle_scope must be declared on the view (None if exempt)"
        assert isinstance(view.auth_mode, AuthMode), route


def test_json_only() -> None:
    framework = settings.REST_FRAMEWORK
    assert framework["DEFAULT_RENDERER_CLASSES"] == ["rest_framework.renderers.JSONRenderer"]
    assert framework["DEFAULT_PARSER_CLASSES"] == ["veryheard.core.parsers.JSONParser"]
    assert framework["DEFAULT_PERMISSION_CLASSES"] == ["rest_framework.permissions.IsAuthenticated"]
    assert framework["UNAUTHENTICATED_USER"] is None
    assert framework["DEFAULT_METADATA_CLASS"] is None


def test_django_keeps_no_tables_of_its_own() -> None:
    for app in (
        "django.contrib.auth",
        "django.contrib.admin",
        "django.contrib.sessions",
        "django.contrib.contenttypes",
    ):
        assert app not in settings.INSTALLED_APPS


def test_throttles_are_on_outside_the_tests() -> None:
    """Only the test settings switch throttles off; the throttle tests switch them back on."""
    for module in ("base", "dev", "prod"):
        text = (PACKAGE / "settings" / f"{module}.py").read_text()
        assert "THROTTLES_ENABLED = False" not in text, module
    assert "THROTTLES_ENABLED = True" in (PACKAGE / "settings" / "base.py").read_text()


def test_an_idempotent_view_without_the_database_is_refused_at_definition() -> None:
    import pytest

    with pytest.raises(TypeError, match="idempotent"):

        class Broken(ApiView):  # pyright: ignore[reportUnusedClass]
            auth_mode = AuthMode.BEARER
            idempotent = True
            uses_database = False
