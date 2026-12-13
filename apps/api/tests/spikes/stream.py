"""Spike (c): Server-Sent Events from Django (WSGI StreamingHttpResponse) on Vercel in dub1.

Run from apps/api:  SPIKE_BASE_URL=https://… uv run python -m tests.spikes.stream [runs] [concurrency]
Opens /v1/_spike/stream (one `delta` every 200 ms for 60 s, then `done`) `runs` times and reports, per run and in
total: time to first byte, time to the first event, the largest gap between events, the events received and whether the
stream completed. Then it opens one more stream and closes it after about 2 seconds; the server logs
`spike_stream_closed_by_client` if its generator is stopped by the close, or `spike_stream_done` if it ran to the end
(read it with `vercel logs`).
Pass bar (stack-and-architecture.md): first byte under 1 s at p95, no gap over 1 s, every run completes.
"""

from __future__ import annotations

import os
import statistics
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from tests.spikes.common import preview_client, spike

# /v1/_spike/stream (WSGI) or /v1/_spike/astream (the ASGI try).
STREAM_PATH = os.environ.get("SPIKE_STREAM_PATH", "/v1/_spike/stream")


@dataclass
class Run:
    first_byte: float
    first_event: float
    largest_gap: float
    events: int
    completed: bool
    total: float


def one_run(seconds: float = 60.0) -> Run:
    s = spike()
    started = time.perf_counter()
    first_byte = first_event = 0.0
    last = started
    largest_gap = 0.0
    events = 0
    completed = False
    with (
        preview_client(timeout=seconds + 60) as http,
        http.stream("GET", f"{s.base}{STREAM_PATH}", params={"seconds": seconds}, headers=s.headers()) as response,
    ):
        response.raise_for_status()
        for line in response.iter_lines():
            now = time.perf_counter()
            if not first_byte:
                first_byte = now - started
            if line.startswith("event: delta"):
                events += 1
                if events == 1:
                    first_event = now - started
                else:
                    largest_gap = max(largest_gap, now - last)
                last = now
            elif line.startswith("event: done"):
                completed = True
    return Run(first_byte, first_event, largest_gap, events, completed, time.perf_counter() - started)


def close_early() -> None:
    s = spike()
    with (
        preview_client(timeout=30) as http,
        http.stream("GET", f"{s.base}{STREAM_PATH}", params={"seconds": 60}, headers=s.headers()) as response,
    ):
        opened = time.perf_counter()
        for _line in response.iter_lines():
            if time.perf_counter() - opened > 2:
                break
    print(f"closed one stream after {time.perf_counter() - opened:.1f} s at {time.strftime('%H:%M:%S')}")


def p95(values: list[float]) -> float:
    return statistics.quantiles(values, n=20)[18] if len(values) >= 2 else values[0]


def main() -> None:
    runs = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    concurrency = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        results = list(pool.map(lambda _i: one_run(), range(runs)))
    for index, run in enumerate(results, 1):
        print(
            f"run {index:2}: first byte {run.first_byte * 1000:6.0f} ms, first event {run.first_event * 1000:6.0f} ms,"
            f" largest gap {run.largest_gap * 1000:5.0f} ms, events {run.events}, completed {run.completed},"
            f" total {run.total:5.1f} s"
        )
    first_bytes = [run.first_byte for run in results]
    print(
        f"\n{runs} runs at concurrency {concurrency}: first byte p50 {statistics.median(first_bytes) * 1000:.0f} ms,"
        f" p95 {p95(first_bytes) * 1000:.0f} ms, max {max(first_bytes) * 1000:.0f} ms;"
        f" largest gap {max(run.largest_gap for run in results) * 1000:.0f} ms;"
        f" completed {sum(run.completed for run in results)}/{runs}"
    )
    close_early()


if __name__ == "__main__":
    main()
