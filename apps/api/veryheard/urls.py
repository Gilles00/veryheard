"""The API's routes. Every /v1 path is in docs/contracts/http/openapi.yaml (tests/test_schema_drift.py keeps them
equal); /internal/* is documented in docs/contracts/http/internal.md."""

from django.urls import include, path

from veryheard.core.health import HealthView
from veryheard.domains.governance.views import AppConfigView
from veryheard.jobs.views import InternalJobsView

urlpatterns = [
    path("v1/health", HealthView.as_view(), name="health"),
    path("v1/public/app-config", AppConfigView.as_view(), name="app-config"),
    path("internal/jobs/<str:queue>", InternalJobsView.as_view(), name="internal-jobs"),
    path("", include("veryheard.spike.urls")),  # spike branch only
]

handler400 = "veryheard.core.errors.bad_request"
handler403 = "veryheard.core.errors.permission_denied"
handler404 = "veryheard.core.errors.not_found"
handler500 = "veryheard.core.errors.server_error"
