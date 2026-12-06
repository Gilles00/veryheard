from django.apps import AppConfig


class CoreConfig(AppConfig):
    name = "veryheard.core"
    label = "veryheard_core"

    def ready(self) -> None:
        from veryheard.core.logging import configure_logging  # noqa: PLC0415

        configure_logging()
