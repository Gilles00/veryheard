"""GET /.well-known/security.txt (RFC 9116; work item M0.9c).

The same text as `packages/core/src/security/security-txt.ts`, which the web apps serve; `scripts/security-txt.test.mjs`
keeps the two equal, warns 30 days before `Expires` and fails once it has passed (docs/delivery/runbooks/
observability.md › Renewals). Outside /v1 and the contract: public, no token, no database but the per-IP limiter, and
plain text instead of JSON.
"""

from __future__ import annotations

from django.http import HttpResponse
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.request import Request

from veryheard.core.views import ApiView, AuthMode

SECURITY_TXT = """\
Contact: mailto:security@veryheard.com
Expires: 2027-12-01T00:00:00.000Z
Preferred-Languages: en
Canonical: https://veryheard.com/.well-known/security.txt
Canonical: https://work.veryheard.com/.well-known/security.txt
Canonical: https://api.veryheard.com/.well-known/security.txt
"""


class SecurityTxtView(ApiView):
    auth_mode = AuthMode.NONE
    permission_classes = (AllowAny,)
    throttle_scope = "public_ip"
    throttle_fail_open = True  # a constant text: it stays readable when the limiter's database cannot answer
    uses_database = False

    @extend_schema(exclude=True)
    def get(self, request: Request) -> HttpResponse:
        # A Django response, so DRF's JSON renderer leaves it as it is; the middleware still adds the D-129 headers.
        return HttpResponse(SECURITY_TXT, content_type="text/plain; charset=utf-8")
