"""The /internal/* request signature (contracts/http/internal.md; api-boundary.md §3; D-199 point 4).

`X-VH-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256>` over `t + "." + nonce + "." + raw body`, with the nonce from
`X-VH-Nonce`, so a captured request cannot be sent again under a new nonce. Accepted within 300 seconds of now, with the
current secret or, during a rotation, the previous one. The nonce's single use is checked afterwards in the database
(private.nonce_seen). The signer is pg_cron through pg_net (M1.2b); `sign` documents the format.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import time
from collections.abc import Callable, Iterable

MAX_SKEW_SECONDS = 300
NONCE = re.compile(r"[A-Za-z0-9+/=_.:-]{16,256}")  # the shape private.nonce_seen accepts
_HEADER = re.compile(r"t=(?P<t>[0-9]{1,12}),v1=(?P<v1>[0-9a-f]{64})")

# The clock the endpoint checks `t` against; tests freeze it.
clock: Callable[[], float] = time.time


def sign(secret: str, t: int, nonce: str, body: bytes) -> str:
    digest = hmac.new(secret.encode(), f"{t}.{nonce}.".encode() + body, hashlib.sha256).hexdigest()
    return f"t={t},v1={digest}"


def verify(header: str | None, nonce: str | None, body: bytes, secrets: Iterable[str], now: int) -> bool:
    """True only for a well-formed, current signature made with one of `secrets` (empty ones are skipped)."""
    if not header or not nonce or not NONCE.fullmatch(nonce):
        return False
    match = _HEADER.fullmatch(header.strip())
    if match is None:
        return False
    t = int(match["t"])
    if abs(now - t) > MAX_SKEW_SECONDS:
        return False
    expected = [sign(secret, t, nonce, body).split("v1=", 1)[1] for secret in secrets if secret]
    # Compare against every secret, so the time taken does not tell which one matched.
    results = [hmac.compare_digest(match["v1"], candidate) for candidate in expected]
    return any(results)
