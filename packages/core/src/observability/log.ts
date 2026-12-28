// A JSON logger for Next.js server code (route handlers, server actions, the proxy), writing the fields every runtime
// shares (observability.md §1a): `timestamp`, `level`, `logger`, `event`, then context such as `request_id`, `route`,
// `status` and `duration_ms`. `event` is a fixed name (`session_refresh_failed`), never a sentence with values in it.
// Keys that can hold personal data are dropped and every string is redacted, as in Sentry events (D-207). Warnings
// and errors go to `console.warn` and `console.error`, which Sentry Logs reads (D-236).

import { isSensitiveKey, redact } from './index.ts';

export type LogFields = Record<string, string | number | boolean | null | undefined>;
type Level = 'info' | 'warn' | 'error';
type Write = (level: Level, line: string) => void;

const consoleWrite: Write = (level, line) => {
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

function exception(error: unknown): Record<string, string> {
  if (!(error instanceof Error)) return { type: 'NonError' };
  const stack = (error.stack ?? '').split('\n').slice(1, 21).join('\n');
  // First line only: database and provider errors can quote values on later lines (D-207).
  return { type: error.name, message: redact(error.message.split('\n', 1)[0] ?? ''), stack: redact(stack) };
}

export function createLogger(logger: string, write: Write = consoleWrite, now: () => Date = () => new Date()) {
  const emit = (level: Level, event: string, fields: LogFields = {}, error?: unknown) => {
    const line: Record<string, unknown> = { timestamp: now().toISOString(), level, logger, event };
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined || isSensitiveKey(key) || key in line) continue;
      line[key] = typeof value === 'string' ? redact(value) : value;
    }
    if (error !== undefined) line['exception'] = exception(error);
    write(level, JSON.stringify(line));
  };
  return {
    info(event: string, fields?: LogFields): void {
      emit('info', event, fields);
    },
    warn(event: string, fields?: LogFields, error?: unknown): void {
      emit('warn', event, fields, error);
    },
    error(event: string, fields?: LogFields, error?: unknown): void {
      emit('error', event, fields, error);
    },
  };
}
