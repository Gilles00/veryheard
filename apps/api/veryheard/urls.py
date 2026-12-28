"""The API's routes. Every /v1 path is in docs/contracts/http/openapi.yaml (tests/test_schema_drift.py keeps them
equal); /internal/* is documented in docs/contracts/http/internal.md; /.well-known/security.txt is the RFC 9116
contact file (veryheard/core/security_txt.py)."""

from django.urls import path

from veryheard.core.health import HealthView
from veryheard.core.security_txt import SecurityTxtView
from veryheard.domains.governance.views import AppConfigView
from veryheard.jobs.views import InternalJobsView

urlpatterns = [
    path("v1/health", HealthView.as_view(), name="health"),
    path("v1/public/app-config", AppConfigView.as_view(), name="app-config"),
    path(".well-known/security.txt", SecurityTxtView.as_view(), name="security-txt"),
    path("internal/jobs/<str:queue>", InternalJobsView.as_view(), name="internal-jobs"),
]

handler400 = "veryheard.core.errors.bad_request"
handler403 = "veryheard.core.errors.permission_denied"
handler404 = "veryheard.core.errors.not_found"
handler500 = "veryheard.core.errors.server_error"
