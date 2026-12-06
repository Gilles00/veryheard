"""The one way the API fetches a URL that a user or a third party supplied: link previews, web lookups, logos
(security-architecture §3 › SSRF).

- HTTPS on port 443 only, no credentials in the URL.
- The host is resolved once, and every address it resolves to must be global: no private, loopback, link-local
  (cloud metadata), shared, multicast, reserved or documentation range, also when wrapped in an IPv6 form (mapped,
  6to4, Teredo, NAT64). The request then goes to the checked address itself, with the host name kept for the Host
  header and for TLS (SNI and certificate check), so a second lookup cannot answer differently (DNS rebinding).
- Redirects are followed by hand, at most three, and every hop is checked again from the start.
- At most 2 MB and 5 seconds, and only the content types the caller allows.

Any refusal raises SafeFetchError with a short `reason` the caller may log; the URL itself is never logged.
"""

from __future__ import annotations

import ipaddress
import socket
import time
from collections.abc import Callable, Collection
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import httpx

MAX_BYTES = 2_000_000
TIMEOUT_SECONDS = 5.0
MAX_REDIRECTS = 3
_REDIRECTS = frozenset({301, 302, 303, 307, 308})
_NAT64 = (ipaddress.ip_network("64:ff9b::/96"), ipaddress.ip_network("64:ff9b:1::/48"))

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
    except OSError:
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
        if any(ip in network for network in _NAT64):
            found.append(ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF))
    return found


def check_address(raw: str) -> IPAddress:
    try:
        ip = ipaddress.ip_address(raw.split("%", 1)[0])
    except ValueError as exc:
        raise SafeFetchError("address") from exc
    for candidate in _embedded(ip):
        if not candidate.is_global or candidate.is_multicast:
            raise SafeFetchError("address")
    return ip


def _checked_target(url: str, resolve: Resolver) -> tuple[str, str, IPAddress]:
    """(host name, path and query, the address to connect to) after every check."""
    parts = urlsplit(url)
    if parts.scheme != "https":
        raise SafeFetchError("scheme")
    if parts.username is not None or parts.password is not None:
        raise SafeFetchError("credentials")
    try:
        port = parts.port
    except ValueError as exc:
        raise SafeFetchError("port") from exc
    if port not in {None, 443}:
        raise SafeFetchError("port")
    host = parts.hostname
    if not host:
        raise SafeFetchError("address")
    try:
        literal: IPAddress | None = ipaddress.ip_address(host)
    except ValueError:
        literal = None
    addresses = [str(literal)] if literal is not None else resolve(host, 443)
    if not addresses:
        raise SafeFetchError("address")
    checked = [check_address(address) for address in addresses]  # every answer, so one bad one refuses the host
    target = parts.path or "/"
    if parts.query:
        target = f"{target}?{parts.query}"
    return host, target, checked[0]


def _read(response: httpx.Response, allowed: set[str], max_bytes: int, deadline: float) -> tuple[str, bytes]:
    """The content type and the body of a final answer, within the status, type, size and time limits."""
    if not 200 <= response.status_code < 300:  # noqa: PLR2004
        raise SafeFetchError("status")
    content_type = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type not in allowed:
        raise SafeFetchError("content_type")
    declared = response.headers.get("content-length", "")
    if declared.isascii() and declared.isdigit() and int(declared) > max_bytes:
        raise SafeFetchError("size")
    body = bytearray()
    for chunk in response.iter_bytes():
        body += chunk
        if len(body) > max_bytes:
            raise SafeFetchError("size")
        if time.monotonic() > deadline:
            raise SafeFetchError("timeout")
    return content_type, bytes(body)


def safe_fetch(
    url: str,
    *,
    content_types: Collection[str],
    max_bytes: int = MAX_BYTES,
    timeout: float = TIMEOUT_SECONDS,
    max_redirects: int = MAX_REDIRECTS,
    resolve: Resolver = resolve_host,
    transport: httpx.BaseTransport | None = None,
) -> Fetched:
    allowed = {content_type.lower() for content_type in content_types}
    deadline = time.monotonic() + timeout
    current = url
    with httpx.Client(
        transport=transport, timeout=timeout, follow_redirects=False, trust_env=False, verify=True
    ) as client:
        for _hop in range(max_redirects + 1):
            host, target, address = _checked_target(current, resolve)
            pinned = httpx.URL(f"https://{host}{target}").copy_with(host=str(address))
            request = client.build_request(
                "GET",
                pinned,
                headers={"Host": host, "Accept": ", ".join(sorted(allowed)), "User-Agent": "Veryheard/1.0"},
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
