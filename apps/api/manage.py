#!/usr/bin/env python
"""Django's command-line utility. Settings default to prod (what Vercel runs); `pnpm api:dev` and pytest set theirs."""

import os
import sys


def main() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "veryheard.settings.prod")
    from django.core.management import execute_from_command_line  # noqa: PLC0415

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
