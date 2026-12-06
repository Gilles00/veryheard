"""Platform governance: public configuration the apps read before anything else (contracts/http/paths/public.yaml)."""

from __future__ import annotations

import hashlib
import json
from typing import Any

from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from veryheard.core.schema import problems
from veryheard.core.views import ApiView, AuthMode


class AppConfigSerializer(serializers.Serializer[Any]):
    """components/schemas.yaml › AppConfig."""

    min_app_version_android = serializers.CharField()
    min_app_version_ios = serializers.CharField()
    maintenance_message = serializers.CharField(allow_null=True)
    flags = serializers.DictField(child=serializers.BooleanField())


def _etag(body: dict[str, Any]) -> str:
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":")).encode()
    return '"' + hashlib.sha256(canonical).hexdigest()[:32] + '"'


def _matches(if_none_match: str | None, etag: str) -> bool:
    if not if_none_match:
        return False
    candidates = {candidate.strip().removeprefix("W/") for candidate in if_none_match.split(",")}
    return etag in candidates or "*" in candidates


class AppConfigView(ApiView):
    """GET /v1/public/app-config: minimum app versions, maintenance message and public flags, signed out (M0: stub
    values from settings; the console edits them from M1). Caches may keep it but revalidate with the ETag."""

    auth_mode = AuthMode.NONE
    permission_classes = (AllowAny,)
    throttle_scope = "public_ip"
    uses_database = False

    @extend_schema(operation_id="getAppConfig", responses={200: AppConfigSerializer, **problems(429)})
    def get(self, request: Request) -> Response:
        body = AppConfigSerializer(dict(settings.APP_CONFIG)).data
        etag = _etag(dict(body))
        response = Response(status=304) if _matches(request.headers.get("If-None-Match"), etag) else Response(body)
        response["ETag"] = etag
        response["Cache-Control"] = "no-cache"
        return response
