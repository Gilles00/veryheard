// Log lines for the edge functions: fixed vocabulary only (route, event, codes), never a value from a request.
// Each line has a `level`; error lines also become Sentry events (D-208), named after their `event`.

import type { Reporter } from './sentry.ts';

export type LogLine = Record<string, string | number>;
// `error` is a caught exception, passed only where its message cannot quote a request or a row (D-207).
export type Log = (line: LogLine, error?: unknown) => void;

const WINDOW_SECONDS = 60;

// One line per key per minute at most, carrying how many were held back since the last one. Callers build keys from
// a fixed set of strings, so the map stays small. Lines are warnings unless they say otherwise.
export function rateLimitedLog(fn: string, log: Log, now: () => number) {
  const windows = new Map<string, { start: number; held: number }>();
  return (key: string, line: LogLine) => {
    const window = windows.get(key);
    const t = now();
    if (window && t - window.start < WINDOW_SECONDS) {
      window.held++;
      return;
    }
    log({ logger: fn, level: 'warn', ...line, held_back: window?.held ?? 0 });
    windows.set(key, { start: t, held: 0 });
  };
}

type Background = (work: Promise<void>) => void;

// Supabase's runtime keeps a worker alive for work handed to EdgeRuntime.waitUntil after the answer is sent.
const edgeRuntime = (globalThis as { EdgeRuntime?: { waitUntil(work: Promise<unknown>): void } }).EdgeRuntime;
export const inBackground: Background = (work) => edgeRuntime ? edgeRuntime.waitUntil(work) : void work;

/** The functions' logger: one JSON line on stdout with the fields every runtime shares (observability.md §1a); error lines also go to Sentry, sent after the answer. */
export function jsonLog(report: Reporter | null, background: Background = inBackground, write = console.log): Log {
  // Called from the handlers' catch blocks, so it never throws: a failure here must not change a function's answer.
  return (line, error) => {
    try {
      write(JSON.stringify({ timestamp: new Date().toISOString(), ...line }));
    } catch {
      // stdout unavailable: nothing else to try
    }
    if (report === null || line.level !== 'error') return;
    try {
      background(report({ name: String(line.event ?? 'error'), error, context: line }));
    } catch {
      // EdgeRuntime.waitUntil can refuse work while the worker shuts down; the event is dropped
    }
  };
}
