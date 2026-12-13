"""The spike scripts send the Vercel bypass secret and live dev-user tokens only to an API preview (D-053)."""

from __future__ import annotations

import pytest

from tests.spikes.common import check_preview_url

ALLOWED = [
    "https://veryheard-api-git-spike-m0-api-airmes-projects.vercel.app",
    "https://veryheard-api-git-spike-m0-api-airmes-projects.vercel.app/",
    "https://veryheard-dw855rirv-airmes-projects.vercel.app",
]

REFUSED = [
    "https://api.veryheard.com",
    "https://api.staging.veryheard.com",
    "https://veryheard-api-airmes-projects.vercel.app",
    "https://veryheard-api.vercel.app",
    "http://veryheard-dw855rirv-airmes-projects.vercel.app",
    "https://veryheard-dw855rirv-airmes-projects.vercel.app:8443",
    "https://user:pass@veryheard-dw855rirv-airmes-projects.vercel.app",
    "https://veryheard-dw855rirv-airmes-projects.vercel.app.evil.example",
    "https://x.veryheard-dw855rirv-airmes-projects.vercel.app",
    "https://veryheard-dw855rirv-other-team.vercel.app",
    "https://veryheard-api-git-x-other-team.vercel.app",
    "https://veryheard-toolongid1-airmes-projects.vercel.app",
    "",
]


@pytest.mark.parametrize("url", ALLOWED)
def test_api_previews_in_the_team_are_allowed(url: str) -> None:
    check_preview_url(url)


@pytest.mark.parametrize("url", REFUSED)
def test_every_other_url_is_refused(url: str) -> None:
    with pytest.raises(RuntimeError, match="refusing"):
        check_preview_url(url)
