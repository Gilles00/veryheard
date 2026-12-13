"""Shared setup for the M0.4 spike scripts (docs/architecture/decisions/stack-and-architecture.md › M0 spike results).

They run from this Mac against the spike branch's Vercel preview, which reads veryheard-dev (D-202). Values come from
the root .env.local, read here and never printed: SUPABASE_DEV_PROJECT_REF, SUPABASE_DEV_PUBLISHABLE_KEY,
DEV_TEST_PASSWORD (the spike users) and VERCEL_AUTOMATION_BYPASS_SECRET (the preview sits behind Vercel
Authentication). The preview's address comes from the environment as SPIKE_BASE_URL.
"""

from __future__ import annotations

import os
import socket
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path

import httpx

ENV_FILE_NAME = ".env.local"


def _root_env() -> Path:
    """The root env file of this checkout, or of the main checkout when this one is a git worktree."""
    here = Path(__file__).resolve().parents[4]
    if (here / ENV_FILE_NAME).is_file():
        return here / ENV_FILE_NAME
    common = subprocess.run(
        ["git", "-C", str(here), "rev-parse", "--path-format=absolute", "--git-common-dir"],
        capture_output=True,
        text=True,
        check=False,
    ).stdout.strip()
    return Path(common).parent / ENV_FILE_NAME if common else here / ENV_FILE_NAME


ROOT_ENV = _root_env()
USERS = ("spike-a@veryheard.test", "spike-b@veryheard.test")


def local_values() -> dict[str, str]:
    values: dict[str, str] = {}
    if ROOT_ENV.is_file():
        for line in ROOT_ENV.read_text().splitlines():
            name, sep, value = line.partition("=")
            if sep and not name.lstrip().startswith("#"):
                values[name.strip()] = value.strip().strip('"').strip("'")
    return values


# The exact API previews the spikes run against. No pattern can prove that a vercel.app host is ours: another
# account can own a branch alias under a team slug ending in -airmes-projects, or name a project so its
# <project>.vercel.app looks like one of our deployment URLs (security review of #18). So each host is listed, after
# checking with `vercel inspect <host> --scope airmes-projects` that it is a preview of veryheard-api, and a new
# spike adds its host here in a reviewed change.
PREVIEW_HOSTS = frozenset(
    {
        "veryheard-api-git-spike-m0-api-airmes-projects.vercel.app",  # spike/m0-api branch alias (344cd5b, ASGI)
        "veryheard-5912zqwx3-airmes-projects.vercel.app",  # spike/m0-api at 3639188 (WSGI), spike (d) cold start
    }
)


def base_url() -> str:
    return os.environ.get("SPIKE_BASE_URL", "").rstrip("/")


def check_preview_url(url: str) -> None:
    """Refuse every URL but https to a listed API preview (D-053): the scripts send the project's bypass secret and
    live dev-user tokens to it, so production, staging, a custom domain, another account or a typo gets nothing."""
    parsed = httpx.URL(url)
    if parsed.scheme != "https" or parsed.userinfo or parsed.port is not None or parsed.host not in PREVIEW_HOSTS:
        raise RuntimeError(
            "SPIKE_BASE_URL must be https:// and one of PREVIEW_HOSTS in tests/spikes/common.py; refusing"
        )


def public_dns(host: str) -> str:
    """The host's first IPv4 address from Cloudflare's DNS-over-HTTPS. Gordon approved this for the spike preview
    only (2026-12-07): this Mac's provider DNS answers NXDOMAIN for every vercel.app name."""
    response = httpx.get(
        "https://cloudflare-dns.com/dns-query",
        params={"name": host, "type": "A"},
        headers={"accept": "application/dns-json"},
        timeout=10,
    )
    response.raise_for_status()
    answers = [answer["data"] for answer in response.json().get("Answer", []) if answer.get("type") == 1]
    if not answers:
        raise RuntimeError(f"{host} does not resolve")
    return str(answers[0])


class PinnedTransport(httpx.HTTPTransport):
    """Sends requests for one host to the address found through public DNS; TLS still checks the host name (SNI)."""

    def __init__(self, host: str, address: str) -> None:
        super().__init__()
        self.host = host
        self.address = address

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        if request.url.host == self.host:
            request.url = request.url.copy_with(host=self.address)
            request.headers["Host"] = self.host
            request.extensions["sni_hostname"] = self.host
        return super().handle_request(request)


def preview_client(timeout: float = 30.0) -> httpx.Client:
    """An httpx client for the spike preview: the local resolver when it answers, else public DNS for that host."""
    check_preview_url(base_url())
    host = httpx.URL(base_url()).host
    try:
        socket.getaddrinfo(host, 443)
        transport: httpx.HTTPTransport = httpx.HTTPTransport()
    except OSError:
        transport = PinnedTransport(host, public_dns(host))
    return httpx.Client(transport=transport, timeout=timeout)


@dataclass
class Spike:
    base: str
    supabase: str
    publishable_key: str
    password: str
    bypass: str
    tokens: dict[str, tuple[str, float]] = field(default_factory=dict)

    def headers(self, user: str | None = None) -> dict[str, str]:
        headers = {"x-vercel-protection-bypass": self.bypass}
        if user is not None:
            headers["Authorization"] = f"Bearer {self.token(user)}"
        return headers

    def token(self, user: str) -> str:
        """A fresh access token for a spike user, signed in with a password through Supabase Auth."""
        cached = self.tokens.get(user)
        if cached and cached[1] > time.time() + 60:
            return cached[0]
        response = httpx.post(
            f"{self.supabase}/auth/v1/token",
            params={"grant_type": "password"},
            headers={"apikey": self.publishable_key},
            json={"email": user, "password": self.password},
            timeout=10,
        )
        response.raise_for_status()
        body = response.json()
        self.tokens[user] = (body["access_token"], time.time() + int(body["expires_in"]))
        return str(body["access_token"])


def spike() -> Spike:
    values = local_values()
    missing = [
        name
        for name in (
            "SUPABASE_DEV_PROJECT_REF",
            "SUPABASE_DEV_PUBLISHABLE_KEY",
            "DEV_TEST_PASSWORD",
            "VERCEL_AUTOMATION_BYPASS_SECRET",
        )
        if not values.get(name)
    ]
    if not base_url() or missing:
        raise RuntimeError(f"SPIKE_BASE_URL and the root .env.local values are needed; missing: {missing}")
    check_preview_url(base_url())
    return Spike(
        base=base_url(),
        supabase=f"https://{values['SUPABASE_DEV_PROJECT_REF']}.supabase.co",
        publishable_key=values["SUPABASE_DEV_PUBLISHABLE_KEY"],
        password=values["DEV_TEST_PASSWORD"],
        bypass=values["VERCEL_AUTOMATION_BYPASS_SECRET"],
    )
