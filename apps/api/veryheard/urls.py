"""The API's routes. Every path here is in docs/contracts/http/openapi.yaml (the drift test keeps them equal, M0.4)."""

from django.urls import path

from veryheard.core.health import HealthView

urlpatterns = [
    path("v1/health", HealthView.as_view(), name="health"),
]

handler400 = "veryheard.core.errors.bad_request"
handler403 = "veryheard.core.errors.permission_denied"
handler404 = "veryheard.core.errors.not_found"
handler500 = "veryheard.core.errors.server_error"
