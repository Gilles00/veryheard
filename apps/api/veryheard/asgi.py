"""The ASGI application, for spike (c)'s second try (D-110: ASGI only where streaming needs it)."""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "veryheard.settings.prod")

application = get_asgi_application()
