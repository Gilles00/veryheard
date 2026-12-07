"""safe_fetch: the one way the API fetches a URL a user or a third party supplied (security-architecture §3, SSRF).

Written from the contract before the implementation: HTTPS on port 443 only; the host resolved once, every address it
resolves to checked against private, loopback, link-local, metadata, shared, multicast, reserved and mapped ranges,
and the connection pinned to the checked address (no second lookup a DNS rebinding could change); redirects followed
by hand and checked again at every hop; 2 MB and 5 s limits; a content-type allow-list. No network is used: DNS and the
server are replaced.
"""

from __future__ import annotations

import time
from collections.abc import Callable

import httpcore
import httpx
import pytest

from veryheard.core.safe_fetch import SafeFetchError, _Deadline, _DeadlineStream, resolve_host, safe_fetch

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
        _transport=httpx.MockTransport(world.handler),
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
        "::7f00:1",  # IPv4-compatible 127.0.0.1
        "::ffff:0:7f00:1",  # SIIT 127.0.0.1
        "fec0::1",  # site-local
        "::a9fe:a9fe",  # IPv4-compatible 169.254.169.254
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


PUBLIC_V6 = "2606:4700:4700::1111"


def test_a_public_ipv6_literal_is_fetched_with_a_bracketed_host(world: World) -> None:
    result = fetch(world, f"https://[{PUBLIC_V6}]/page")
    assert result.body == b"<html>ok</html>"  # type: ignore[attr-defined]
    request = world.requests[0]
    assert request.url.host == PUBLIC_V6
    assert request.headers["host"] == f"[{PUBLIC_V6}]"
    assert world.lookups == []  # a literal is not looked up


def test_a_redirect_to_a_public_ipv6_literal_is_followed(world: World) -> None:
    def respond(request: httpx.Request) -> httpx.Response:
        if request.headers["host"] == "example.com":
            return httpx.Response(302, headers={"location": f"https://[{PUBLIC_V6}]/next"})
        return httpx.Response(200, headers={"content-type": "text/html"}, content=b"v6")

    world.respond = respond
    assert fetch(world, "https://example.com/").body == b"v6"  # type: ignore[attr-defined]


def test_a_host_label_too_long_to_resolve_is_refused() -> None:
    assert resolve_host("a" * 64 + ".example", 443) == []


def test_only_uncompressed_bodies_are_read(world: World) -> None:
    # A streamed body, as from the network: httpx would decode a body given as bytes when the response is built.
    world.respond = lambda _request: httpx.Response(
        200, headers={"content-type": "text/html", "content-encoding": "gzip, gzip"}, content=iter([b"\x1f\x8b..."])
    )
    refused(world, "https://example.com/", "encoding")
    assert world.requests[0].headers["accept-encoding"] == "identity"


def test_one_deadline_covers_every_hop(world: World) -> None:
    def respond(request: httpx.Request) -> httpx.Response:
        time.sleep(0.2)
        return httpx.Response(302, headers={"location": f"https://example.com/{len(world.requests)}"})

    world.respond = respond
    started = time.monotonic()
    refused(world, "https://example.com/", "timeout", timeout=0.5)
    assert time.monotonic() - started < 1.0
    assert len(world.requests) <= 3


def test_a_slow_dns_lookup_hits_the_deadline(world: World) -> None:
    def slow(host: str, port: int) -> list[str]:
        time.sleep(1.0)
        return [PUBLIC]

    started = time.monotonic()
    with pytest.raises(SafeFetchError) as caught:
        safe_fetch(
            "https://example.com/",
            content_types=HTML,
            resolve=slow,
            _transport=httpx.MockTransport(world.handler),
            timeout=0.3,
        )
    assert caught.value.reason == "timeout"
    assert time.monotonic() - started < 0.8


class SlowStream(httpcore.NetworkStream):
    """A server that sends one byte per read, and the timeouts it was asked to respect."""

    def __init__(self) -> None:
        self.timeouts: list[float | None] = []

    def read(self, max_bytes: int, timeout: float | None = None) -> bytes:
        self.timeouts.append(timeout)
        time.sleep(0.05)
        return b"x"

    def write(self, buffer: bytes, timeout: float | None = None) -> None:
        self.timeouts.append(timeout)

    def close(self) -> None:
        return None


def test_every_socket_read_gets_only_the_time_left() -> None:
    """A server sending headers one byte at a time cannot outlast the fetch: each read's timeout shrinks to the
    deadline, and a read after it fails."""
    inner = SlowStream()
    stream = _DeadlineStream(inner, _Deadline(0.3))

    def read_until_refused() -> None:
        for _ in range(100):
            stream.read(1, timeout=5.0)

    with pytest.raises(httpcore.ReadTimeout):
        read_until_refused()
    assert all(timeout is not None and timeout <= 0.3 for timeout in inner.timeouts)
    assert len(inner.timeouts) < 10


def test_an_international_host_name_is_fetched_by_its_ascii_form(world: World) -> None:
    world.dns["xn--exmple-cua.com"] = [PUBLIC]
    result = fetch(world, "https://exämple.com/")
    assert result.body == b"<html>ok</html>"  # type: ignore[attr-defined]
    assert world.lookups == ["xn--exmple-cua.com"]
    assert world.requests[0].headers["host"] == "xn--exmple-cua.com"
    assert world.requests[0].extensions["sni_hostname"] == "xn--exmple-cua.com"


def test_a_host_name_that_cannot_be_spelled_in_ascii_is_refused(world: World) -> None:
    refused(world, "https://" + "ä" * 70 + ".com/", "address")


def test_a_non_ascii_path_and_query_are_percent_encoded(world: World) -> None:
    fetch(world, "https://example.com/wiki/Zoë?q=ä&x=%41")
    request = world.requests[0]
    assert request.url.raw_path == b"/wiki/Zo%C3%AB?q=%C3%A4&x=%41"


def test_international_host_names_are_spelled_as_browsers_spell_them(world: World) -> None:
    """UTS 46 non-transitional: straße.de is xn--strae-oqa.de, not strasse.de (a different site)."""
    world.dns["xn--strae-oqa.de"] = [PUBLIC]
    world.dns["strasse.de"] = [PUBLIC]
    fetch(world, "https://straße.de/")
    assert world.lookups == ["xn--strae-oqa.de"]


@pytest.mark.parametrize("host", ["exa\u200dmple.com", "example.com\x00.evil.test", "exa mple.com", "ex*ample.com"])
def test_hosts_with_invisible_or_stray_characters_are_refused(world: World, host: str) -> None:
    refused(world, f"https://{host}/", "address")
    assert world.lookups == []


def test_full_width_digits_are_the_literal_they_spell(world: World) -> None:
    refused(world, "https://１２７。０。０。１/", "address")


def test_a_url_without_a_query_sends_no_question_mark(world: World) -> None:
    fetch(world, "https://example.com/page")
    assert world.requests[0].url.raw_path == b"/page"
