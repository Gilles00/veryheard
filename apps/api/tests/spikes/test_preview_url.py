"""The spike scripts send the Vercel bypass secret and live dev-user tokens only to an API preview (D-053)."""

from __future__ import annotations

import pytest

from tests.spikes.common import check_preview_url

ALLOWED = [
    "https://veryheard-api-git-spike-m0-api-airmes-projects.vercel.app",
    "https://veryheard-api-git-spike-m0-api-airmes-projects.vercel.app/",
    "https://veryheard-5912zqwx3-airmes-projects.vercel.app",
    "https://VERYHEARD-5912ZQWX3-airmes-projects.vercel.app",
]

REFUSED = [
    "https://api.veryheard.com",
    "https://api.staging.veryheard.com",
    "https://veryheard-api-airmes-projects.vercel.app",
    "https://veryheard-api.vercel.app",
    "http://veryheard-5912zqwx3-airmes-projects.vercel.app",
    "https://veryheard-5912zqwx3-airmes-projects.vercel.app:8443",
    "https://user:pass@veryheard-5912zqwx3-airmes-projects.vercel.app",
    "https://veryheard-5912zqwx3-airmes-projects.vercel.app.evil.example",
    "https://veryheard-5912zqwx3-airmes-projects.vercel.app.",
    "https://x.veryheard-5912zqwx3-airmes-projects.vercel.app",
    # Another account's branch alias: a team slug ending in -airmes-projects (security review of #18).
    "https://veryheard-api-git-x-evil-airmes-projects.vercel.app",
    # Another account's project named so that its <project>.vercel.app looks like one of our deployments.
    "https://veryheard-abcdefghi-airmes-projects.vercel.app",
    # A real deployment of ours that is not on the list (any deployment, preview or production, is refused).
    "https://veryheard-dw855rirv-airmes-projects.vercel.app",
    "https://veryheard-api-git-x-other-team.vercel.app",
    "",
]


@pytest.mark.parametrize("url", ALLOWED)
def test_listed_api_previews_are_allowed(url: str) -> None:
    check_preview_url(url)


@pytest.mark.parametrize("url", REFUSED)
def test_every_other_url_is_refused(url: str) -> None:
    with pytest.raises(RuntimeError, match="refusing"):
        check_preview_url(url)
