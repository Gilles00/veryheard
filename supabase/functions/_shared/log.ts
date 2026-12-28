// Log lines for the edge functions: fixed vocabulary only (route, outcome, codes), never a value from a request.

export type LogLine = Record<string, string | number>;

const WINDOW_SECONDS = 60;

// One line per key per minute at most, carrying how many were held back since the last one. Callers build keys from
// a fixed set of strings, so the map stays small.
export function rateLimitedLog(fn: string, log: (line: LogLine) => void, now: () => number) {
  const windows = new Map<string, { start: number; held: number }>();
  return (key: string, line: LogLine) => {
    const window = windows.get(key);
    const t = now();
    if (window && t - window.start < WINDOW_SECONDS) {
      window.held++;
      return;
    }
    log({ fn, ...line, held_back: window?.held ?? 0 });
    windows.set(key, { start: t, held: 0 });
  };
}
