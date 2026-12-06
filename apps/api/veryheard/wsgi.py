"""The WSGI application Vercel runs as the API's one function (docs/delivery/runbooks/vercel.md)."""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "veryheard.settings.prod")

application = get_wsgi_application()
