"""safe_fetch: the one way the API fetches a URL a user or a third party supplied (security-architecture §3, SSRF).

Written from the contract before the implementation: HTTPS on port 443 only; the host resolved once, every address it
resolves to checked against private, loopback, link-local, metadata, shared, multicast, reserved and mapped ranges,
and the connection pinned to the checked address (no second lookup a DNS rebinding could change); redirects followed
by hand and checked again at every hop; 2 MB and 5 s limits; a content-type allow-list. No network is used: DNS and the
server are replaced.
"""

from __future__ import annotations

from collections.abc import Callable

import httpx
import pytest

from veryheard.core.safe_fetch import SafeFetchError, safe_fetch

PUBLIC = "93.184.215.14"
HTML = ("text/html",)


class World:
    """DNS answers and server responses, keyed by host name."""

    def __init__(self) -> None:
        self.dns: dict[str, list[str]] = {"example.com": [PUBLIC]}
        self.lookups: list[str] = []
        self.requests: list[httpx.Request] = []
        self.respond: Callable[[httpx.Request], httpx.Response] = lambda _request: httpx.Response(
            200, headers={"content-type": "text/html; charset=utf-8"}, content=b"<html>ok</html>"
        )

    def resolve(self, host: str, port: int) -> list[str]:
        assert port == 443
        self.lookups.append(host)
        return self.dns.get(host, [])

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.respond(request)


@pytest.fixture
def world() -> World:
    return World()


def fetch(world: World, url: str, **options: object) -> object:
    return safe_fetch(
        url,
        content_types=options.pop("content_types", HTML),  # type: ignore[arg-type]
        resolve=world.resolve,
        transport=httpx.MockTransport(world.handler),
        **options,  # type: ignore[arg-type]
    )


def refused(world: World, url: str, reason: str, **options: object) -> None:
    with pytest.raises(SafeFetchError) as caught:
        fetch(world, url, **options)
    assert caught.value.reason == reason


def test_a_public_https_page_is_fetched_through_the_checked_address(world: World) -> None:
    result = fetch(world, "https://example.com/page?q=1")
    assert result.body == b"<html>ok</html>"  # type: ignore[attr-defined]
    assert result.url == "https://example.com/page?q=1"  # type: ignore[attr-defined]
    request = world.requests[0]
    assert request.url.host == PUBLIC  # pinned: no second lookup
    assert request.url.path == "/page"
    assert request.headers["host"] == "example.com"
    assert request.extensions["sni_hostname"] == "example.com"  # TLS still checks example.com's certificate
    assert world.lookups == ["example.com"]


@pytest.mark.parametrize(
    "url",
    ["http://example.com/", "ftp://example.com/", "file:///etc/passwd", "gopher://example.com/", "//example.com/"],
)
def test_only_https(world: World, url: str) -> None:
    refused(world, url, "scheme")
    assert world.requests == []


@pytest.mark.parametrize("url", ["https://example.com:8443/", "https://example.com:80/", "https://example.com:22/"])
def test_only_port_443(world: World, url: str) -> None:
    refused(world, url, "port")


def test_no_credentials_in_the_url(world: World) -> None:
    refused(world, "https://user:secret@example.com/", "credentials")


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.1.2.3",
        "172.16.0.1",
        "192.168.1.1",
        "169.254.169.254",  # cloud metadata
        "100.64.0.1",  # shared address space
        "0.0.0.0",  # noqa: S104
        "224.0.0.1",
        "255.255.255.255",
        "::1",
        "::",
        "fe80::1",
        "fc00::1",
        "fd00:ec2::254",  # AWS metadata over IPv6
        "::ffff:127.0.0.1",  # IPv4-mapped
        "::ffff:169.254.169.254",
        "64:ff9b::7f00:1",  # NAT64 of 127.0.0.1
        "2002:7f00:1::",  # 6to4 of 127.0.0.1
        "2001:db8::1",  # documentation
    ],
)
def test_private_and_special_addresses_are_refused(world: World, address: str) -> None:
    world.dns["internal.example"] = [address]
    refused(world, "https://internal.example/", "address")
    assert world.requests == []


@pytest.mark.parametrize("address", ["127.0.0.1", "10.0.0.1", "[::1]", "[::ffff:127.0.0.1]", "169.254.169.254"])
def test_private_address_literals_are_refused(world: World, address: str) -> None:
    refused(world, f"https://{address}/", "address")
    assert world.requests == []


def test_one_private_address_among_public_ones_is_refused(world: World) -> None:
    world.dns["mixed.example"] = [PUBLIC, "10.0.0.5"]
    refused(world, "https://mixed.example/", "address")


def test_a_name_that_does_not_resolve_is_refused(world: World) -> None:
    refused(world, "https://nowhere.example/", "address")


def test_redirects_are_followed_and_checked_at_every_hop(world: World) -> None:
    world.dns["other.example"] = ["93.184.215.15"]

    def respond(request: httpx.Request) -> httpx.Response:
        if request.headers["host"] == "example.com":
            return httpx.Response(302, headers={"location": "https://other.example/final"})
        return httpx.Response(200, headers={"content-type": "text/html"}, content=b"final")

    world.respond = respond
    result = fetch(world, "https://example.com/start")
    assert result.body == b"final"  # type: ignore[attr-defined]
    assert result.url == "https://other.example/final"  # type: ignore[attr-defined]
    assert world.lookups == ["example.com", "other.example"]


@pytest.mark.parametrize(
    ("location", "reason"),
    [
        ("https://metadata.example/latest", "address"),
        ("http://example.com/plain", "scheme"),
        ("https://example.com:8443/", "port"),
    ],
)
def test_a_redirect_to_somewhere_refused_is_refused(world: World, location: str, reason: str) -> None:
    world.dns["metadata.example"] = ["169.254.169.254"]
    world.respond = lambda _request: httpx.Response(301, headers={"location": location})
    refused(world, "https://example.com/", reason)
    assert len(world.requests) == 1


def test_a_relative_redirect_stays_on_the_checked_host(world: World) -> None:
    def respond(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/a":
            return httpx.Response(307, headers={"location": "/b"})
        return httpx.Response(200, headers={"content-type": "text/html"}, content=b"b")

    world.respond = respond
    assert fetch(world, "https://example.com/a").url == "https://example.com/b"  # type: ignore[attr-defined]


def test_redirect_loops_stop(world: World) -> None:
    world.respond = lambda _request: httpx.Response(302, headers={"location": "https://example.com/again"})
    refused(world, "https://example.com/", "redirect")
    assert len(world.requests) == 4  # the first request and three redirects


def test_a_body_over_the_limit_is_refused_while_streaming(world: World) -> None:
    world.respond = lambda _request: httpx.Response(
        200, headers={"content-type": "text/html"}, content=iter([b"x" * 1_000_000] * 3)
    )
    refused(world, "https://example.com/", "size")


def test_a_declared_length_over_the_limit_is_refused_before_reading(world: World) -> None:
    world.respond = lambda _request: httpx.Response(
        200, headers={"content-type": "text/html", "content-length": "3000000"}, content=b"x"
    )
    refused(world, "https://example.com/", "size")


def test_a_content_type_outside_the_list_is_refused(world: World) -> None:
    world.respond = lambda _request: httpx.Response(
        200, headers={"content-type": "application/x-msdownload"}, content=b"MZ"
    )
    refused(world, "https://example.com/", "content_type")
    refused(world, "https://example.com/", "content_type", content_types=("image/png",))


def test_a_timeout_is_refused(world: World) -> None:
    def respond(_request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    world.respond = respond
    refused(world, "https://example.com/", "timeout")


def test_an_error_status_is_refused(world: World) -> None:
    world.respond = lambda _request: httpx.Response(404, headers={"content-type": "text/html"}, content=b"no")
    refused(world, "https://example.com/", "status")
