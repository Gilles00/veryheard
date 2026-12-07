"""The one way the API fetches a URL that a user or a third party supplied: link previews, web lookups, logos
(security-architecture §3 › SSRF).

- HTTPS on port 443 only, no credentials in the URL.
- The host is resolved once, and every address it resolves to must be global: no private, loopback, link-local
  (cloud metadata), shared, multicast, reserved, site-local, unspecified or documentation range, also when an IPv4
  address is wrapped in an IPv6 form (mapped, IPv4-compatible, SIIT, 6to4, Teredo, NAT64). The request then goes to
  the checked address itself, with the host name kept for the Host header and for TLS (SNI and certificate check), so
  a second lookup cannot answer differently (DNS rebinding).
- Redirects are followed by hand, at most three, and every hop is checked again from the start.
- At most 2 MB, uncompressed only (no decompression bombs), and only the content types the caller allows.
- One deadline (5 seconds) for everything: DNS, every hop, and every socket connect, read and write, so a server
  that answers one byte at a time cannot hold the fetch open.

Any refusal raises SafeFetchError with a short `reason` the caller may log; the URL itself is never logged.
"""

from __future__ import annotations

import ipaddress
import re
import socket
import ssl
import time
from collections.abc import Callable, Collection, Iterable
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote, urljoin, urlsplit

import httpcore
import httpx
import idna

MAX_BYTES = 2_000_000
TIMEOUT_SECONDS = 5.0
MAX_REDIRECTS = 3
_REDIRECTS = frozenset({301, 302, 303, 307, 308})
# IPv6 ranges whose low 32 bits are an IPv4 address: NAT64 (well-known and local-use), IPv4-compatible, SIIT.
_EMBEDS_IPV4 = tuple(
    ipaddress.ip_network(network) for network in ("64:ff9b::/96", "64:ff9b:1::/48", "::/96", "::ffff:0:0:0/96")
)
_IDENTITY = frozenset({"", "identity"})
_HOST_CHARACTERS = re.compile(r"[a-z0-9_.-]+")

IPAddress = ipaddress.IPv4Address | ipaddress.IPv6Address
Resolver = Callable[[str, int], list[str]]


class SafeFetchError(Exception):
    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


@dataclass(frozen=True)
class Fetched:
    url: str
    status: int
    content_type: str
    body: bytes


def resolve_host(host: str, port: int) -> list[str]:
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except OSError, UnicodeError:
        return []
    addresses: list[str] = []
    for info in infos:
        address = str(info[4][0])
        if address not in addresses:
            addresses.append(address)
    return addresses


def _embedded(ip: IPAddress) -> list[IPAddress]:
    """The address itself and any IPv4 address an IPv6 form carries."""
    found: list[IPAddress] = [ip]
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            found.append(ip.ipv4_mapped)
        if ip.sixtofour is not None:
            found.append(ip.sixtofour)
        if ip.teredo is not None:
            found.extend(ip.teredo)
        if any(ip in network for network in _EMBEDS_IPV4):
            found.append(ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF))
    return found


def _refused(ip: IPAddress) -> bool:
    return (
        not ip.is_global
        or ip.is_multicast
        or ip.is_private
        or ip.is_reserved
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_unspecified
        or (isinstance(ip, ipaddress.IPv6Address) and ip.is_site_local)
    )


def check_address(raw: str) -> IPAddress:
    try:
        ip = ipaddress.ip_address(raw.split("%", 1)[0])
    except ValueError as exc:
        raise SafeFetchError("address") from exc
    if any(_refused(candidate) for candidate in _embedded(ip)):
        raise SafeFetchError("address")
    return ip


class _Deadline:
    def __init__(self, seconds: float) -> None:
        self.at = time.monotonic() + seconds

    def left(self) -> float:
        remaining = self.at - time.monotonic()
        if remaining <= 0:
            raise SafeFetchError("timeout")
        return remaining


def _resolve_in_time(resolve: Resolver, host: str, deadline: _Deadline) -> list[str]:
    """getaddrinfo has no timeout of its own, so the lookup runs aside and is abandoned at the deadline."""
    pool = ThreadPoolExecutor(max_workers=1)
    future = pool.submit(resolve, host, 443)
    try:
        return future.result(timeout=deadline.left())
    except FutureTimeout as exc:
        raise SafeFetchError("timeout") from exc
    finally:
        pool.shutdown(wait=False, cancel_futures=True)


def _ascii_host(raw: str) -> str:
    """One ASCII spelling of the host for DNS, the Host header and TLS (SNI), the one browsers use: UTS 46
    non-transitional (straße.de is xn--strae-oqa.de, as a browser opens it, not strasse.de). IP literals pass as they
    are; any other host may hold only letters, digits, dots, hyphens and underscores (no NUL, no joiners)."""
    try:
        ipaddress.ip_address(raw)
    except ValueError:
        pass
    else:
        return raw
    try:
        host = raw.lower() if raw.isascii() else idna.encode(raw, uts46=True).decode("ascii")
    except (idna.IDNAError, UnicodeError) as exc:
        raise SafeFetchError("address") from exc
    if not _HOST_CHARACTERS.fullmatch(host):
        raise SafeFetchError("address")
    return host


def _checked_target(url: str, resolve: Resolver, deadline: _Deadline) -> tuple[str, str, str, IPAddress]:
    """(host name, path, query, the address to connect to) after every check."""
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError as exc:
        raise SafeFetchError("address") from exc
    if parts.scheme != "https":
        raise SafeFetchError("scheme")
    if parts.username is not None or parts.password is not None:
        raise SafeFetchError("credentials")
    if port not in {None, 443}:
        raise SafeFetchError("port")
    if not parts.hostname:
        raise SafeFetchError("address")
    host = _ascii_host(parts.hostname)
    try:
        literal: IPAddress | None = ipaddress.ip_address(host)
    except ValueError:
        literal = None
    addresses = [str(literal)] if literal is not None else _resolve_in_time(resolve, host, deadline)
    if not addresses:
        raise SafeFetchError("address")
    checked = [check_address(address) for address in addresses]  # every answer, so one bad one refuses the host
    # Non-ASCII paths and queries are percent-encoded (existing escapes kept), as browsers send them.
    path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=-._~")
    query = quote(parts.query, safe="=&%/:?@!$'()*+,;-._~")
    return host, path, query, checked[0]


# --- One deadline for every socket operation -----------------------------------------------------------------------


class _DeadlineStream(httpcore.NetworkStream):
    def __init__(self, inner: httpcore.NetworkStream, deadline: _Deadline) -> None:
        self.inner = inner
        self.deadline = deadline

    def _limit(self, timeout: float | None) -> float:
        try:
            left = self.deadline.left()
        except SafeFetchError as exc:
            raise httpcore.ReadTimeout("deadline") from exc
        return left if timeout is None else min(timeout, left)

    def read(self, max_bytes: int, timeout: float | None = None) -> bytes:
        return self.inner.read(max_bytes, self._limit(timeout))

    def write(self, buffer: bytes, timeout: float | None = None) -> None:
        self.inner.write(buffer, self._limit(timeout))

    def close(self) -> None:
        self.inner.close()

    def start_tls(
        self, ssl_context: ssl.SSLContext, server_hostname: str | None = None, timeout: float | None = None
    ) -> httpcore.NetworkStream:
        return _DeadlineStream(self.inner.start_tls(ssl_context, server_hostname, self._limit(timeout)), self.deadline)

    def get_extra_info(self, info: str) -> Any:
        return self.inner.get_extra_info(info)


class _DeadlineBackend(httpcore.NetworkBackend):
    def __init__(self, deadline: _Deadline) -> None:
        self.inner = httpcore.SyncBackend()
        self.deadline = deadline

    def connect_tcp(
        self,
        host: str,
        port: int,
        timeout: float | None = None,
        local_address: str | None = None,
        socket_options: Iterable[Any] | None = None,
    ) -> httpcore.NetworkStream:
        try:
            left = self.deadline.left()
        except SafeFetchError as exc:
            raise httpcore.ConnectTimeout("deadline") from exc
        limit = left if timeout is None else min(timeout, left)
        stream = self.inner.connect_tcp(host, port, limit, local_address, socket_options)
        return _DeadlineStream(stream, self.deadline)

    def connect_unix_socket(
        self, path: str, timeout: float | None = None, socket_options: Iterable[Any] | None = None
    ) -> httpcore.NetworkStream:
        raise httpcore.ConnectError("unix sockets are not fetched")

    def sleep(self, seconds: float) -> None:
        self.inner.sleep(seconds)


class _DeadlineTransport(httpx.HTTPTransport):
    """httpx's transport, with every socket operation of the connection pool bounded by the fetch's deadline."""

    def __init__(self, deadline: _Deadline) -> None:
        super().__init__(trust_env=False, retries=0)
        self._pool = httpcore.ConnectionPool(
            ssl_context=httpx.create_ssl_context(trust_env=False),
            max_connections=1,
            max_keepalive_connections=0,
            network_backend=_DeadlineBackend(deadline),
        )


# --- Reading -------------------------------------------------------------------------------------------------------


def _raw_chunks(response: httpx.Response) -> Iterable[bytes]:
    """The body as sent (no decoding); a response already held in memory (a test transport) is one chunk."""
    try:
        yield from response.iter_raw()
    except httpx.StreamConsumed:
        yield response.content


def _read(response: httpx.Response, allowed: set[str], max_bytes: int, deadline: _Deadline) -> tuple[str, bytes]:
    """The content type and the body of a final answer, within the status, type, encoding, size and time limits."""
    if not 200 <= response.status_code < 300:  # noqa: PLR2004
        raise SafeFetchError("status")
    content_type = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type not in allowed:
        raise SafeFetchError("content_type")
    if response.headers.get("content-encoding", "").strip().lower() not in _IDENTITY:
        raise SafeFetchError("encoding")  # asked for identity; anything else could expand without bound
    declared = response.headers.get("content-length", "")
    if declared.isascii() and declared.isdigit() and int(declared) > max_bytes:
        raise SafeFetchError("size")
    body = bytearray()
    for chunk in _raw_chunks(response):
        body += chunk
        if len(body) > max_bytes:
            raise SafeFetchError("size")
        deadline.left()
    return content_type, bytes(body)


def _pinned(path: str, query: str, address: IPAddress) -> httpx.URL:
    try:
        # No query, no "?": the request target is exactly what the page's URL says.
        if query:
            return httpx.URL(scheme="https", host=str(address), path=path, query=query.encode())
        return httpx.URL(scheme="https", host=str(address), path=path)
    except (httpx.InvalidURL, ValueError, UnicodeError) as exc:
        raise SafeFetchError("address") from exc


def _host_header(host: str) -> str:
    return f"[{host}]" if ":" in host else host


def safe_fetch(
    url: str,
    *,
    content_types: Collection[str],
    max_bytes: int = MAX_BYTES,
    timeout: float = TIMEOUT_SECONDS,
    max_redirects: int = MAX_REDIRECTS,
    resolve: Resolver = resolve_host,
    _transport: httpx.BaseTransport | None = None,
) -> Fetched:
    """`resolve` and `_transport` are for tests: a transport passed in replaces the per-socket deadline."""
    allowed = {content_type.lower() for content_type in content_types}
    deadline = _Deadline(timeout)
    current = url
    with httpx.Client(
        transport=_transport or _DeadlineTransport(deadline), follow_redirects=False, trust_env=False
    ) as client:
        for _hop in range(max_redirects + 1):
            host, path, query, address = _checked_target(current, resolve, deadline)
            request = client.build_request(
                "GET",
                _pinned(path, query, address),
                headers={
                    "Host": _host_header(host),
                    "Accept": ", ".join(sorted(allowed)),
                    "Accept-Encoding": "identity",
                    "User-Agent": "Veryheard/1.0",
                },
                timeout=httpx.Timeout(deadline.left()),
                extensions={"sni_hostname": host},
            )
            try:
                response = client.send(request, stream=True)
            except httpx.TimeoutException as exc:
                raise SafeFetchError("timeout") from exc
            except httpx.HTTPError as exc:
                raise SafeFetchError("network") from exc
            try:
                if response.status_code in _REDIRECTS:
                    location = response.headers.get("location")
                    if not location:
                        raise SafeFetchError("redirect")
                    current = urljoin(current, location)
                    deadline.left()
                    continue
                content_type, body = _read(response, allowed, max_bytes, deadline)
                return Fetched(url=current, status=response.status_code, content_type=content_type, body=body)
            except httpx.TimeoutException as exc:
                raise SafeFetchError("timeout") from exc
            except httpx.HTTPError as exc:
                raise SafeFetchError("network") from exc
            finally:
                response.close()
    raise SafeFetchError("redirect")
