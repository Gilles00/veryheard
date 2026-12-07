"""Spike (d): cold start and p95 latency of the API on Vercel in dub1 (D-202 point 3: httpx instead of k6).

Run from apps/api:
  SPIKE_BASE_URL=https://… uv run python -m tests.spikes.latency warm [rps ...] [--seconds 300]
  SPIKE_BASE_URL=https://… uv run python -m tests.spikes.latency cold
`warm` sends GET /v1/health (a database ping as anon) and GET /v1/_spike/whoami (a read through the role switch, with
a spike user's token) at a steady rate, alternating, and reports p50, p95 and p99 at the client (this Mac) and at the
API (the Server-Timing header the spike branch adds). `cold` sends one of each and reports both times; run it after the
preview has been idle (spike row: 30 minutes) or right after a new deployment.
Pass bar (stack-and-architecture.md): warm reads p95 under 300 ms at the API.
"""

from __future__ import annotations

import re
import statistics
import sys
import threading
import time
from dataclasses import dataclass, field

import httpx

from tests.spikes.common import USERS, Spike, preview_client, spike

_SERVER_TIMING = re.compile(r"app;dur=([0-9.]+)")


@dataclass
class Samples:
    client_ms: list[float] = field(default_factory=list)
    server_ms: list[float] = field(default_factory=list)
    errors: int = 0
    throttled: int = 0  # 429 from the endpoint's own limit (public_ip: 60 a minute per address)


def timed(http: httpx.Client, s: Spike, path: str, user: str | None) -> tuple[float, float | None, int]:
    started = time.perf_counter()
    response = http.get(f"{s.base}{path}", headers=s.headers(user))
    client_ms = (time.perf_counter() - started) * 1000
    match = _SERVER_TIMING.search(response.headers.get("server-timing", ""))
    return client_ms, float(match.group(1)) if match else None, response.status_code


def percentiles(values: list[float]) -> str:
    if len(values) < 2:
        return "n/a"
    cuts = statistics.quantiles(values, n=100)
    return f"p50 {statistics.median(values):6.1f}  p95 {cuts[94]:6.1f}  p99 {cuts[98]:6.1f}  (n={len(values)})"


def warm(rps: float, seconds: float) -> None:
    s = spike()
    s.token(USERS[0])
    targets = [("/v1/health", None), ("/v1/_spike/whoami", USERS[0])]
    samples = {path: Samples() for path, _ in targets}
    lock = threading.Lock()
    http = preview_client(timeout=30)
    threads: list[threading.Thread] = []

    def fire(path: str, user: str | None) -> None:
        try:
            client_ms, server_ms, status = timed(http, s, path, user)
        except httpx.HTTPError:
            with lock:
                samples[path].errors += 1
            return
        with lock:
            if status == 200:
                samples[path].client_ms.append(client_ms)
                if server_ms is not None:
                    samples[path].server_ms.append(server_ms)
            elif status == 429:
                samples[path].throttled += 1
            else:
                samples[path].errors += 1

    interval = 1.0 / rps
    started = time.perf_counter()
    index = 0
    while time.perf_counter() - started < seconds:
        path, user = targets[index % len(targets)]
        thread = threading.Thread(target=fire, args=(path, user))
        thread.start()
        threads.append(thread)
        index += 1
        time.sleep(max(0.0, started + index * interval - time.perf_counter()))
    for thread in threads:
        thread.join()
    http.close()
    print(f"\nwarm {rps:g} req/s for {seconds:g} s ({time.strftime('%Y-%m-%d %H:%M:%S')}):")
    for path, sample in samples.items():
        print(f"  {path:20} at the API  {percentiles(sample.server_ms)}")
        print(
            f"  {'':20} at the Mac  {percentiles(sample.client_ms)}  throttled {sample.throttled}"
            f"  errors {sample.errors}"
        )


def cold() -> None:
    s = spike()
    s.token(USERS[0])
    with preview_client(timeout=60) as http:
        for path, user in (("/v1/health", None), ("/v1/_spike/whoami", USERS[0])):
            client_ms, server_ms, status = timed(http, s, path, user)
            print(
                f"cold {time.strftime('%Y-%m-%d %H:%M:%S')} {path:20} status {status}  at the API {server_ms} ms"
                f"  at the Mac {client_ms:.0f} ms"
            )


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "warm"
    if mode == "cold":
        cold()
        return
    args = sys.argv[2:]
    seconds = 300.0
    if "--seconds" in args:
        position = args.index("--seconds")
        seconds = float(args[position + 1])
        args = args[:position] + args[position + 2 :]
    for rps in [float(value) for value in args] or [5.0, 20.0]:
        warm(rps, seconds)


if __name__ == "__main__":
    main()
