import { describe, expect, it } from 'vitest';

import { createLogger } from './log.ts';

function setup() {
  const lines: [string, Record<string, unknown>][] = [];
  const log = createLogger(
    'customer.session',
    (level, line) => lines.push([level, JSON.parse(line) as Record<string, unknown>]),
    () => new Date('2026-12-28T10:00:00.000Z'),
  );
  return { log, lines };
}

describe('createLogger', () => {
  it('writes the shared fields first, then context, on the stream for its level', () => {
    const { log, lines } = setup();
    log.info('session_refreshed', { request_id: 'req-1', route: '/auth/callback', status: 302, duration_ms: 41 });
    log.warn('session_refresh_failed');
    expect(lines).toEqual([
      [
        'info',
        {
          timestamp: '2026-12-28T10:00:00.000Z',
          level: 'info',
          logger: 'customer.session',
          event: 'session_refreshed',
          request_id: 'req-1',
          route: '/auth/callback',
          status: 302,
          duration_ms: 41,
        },
      ],
      [
        'warn',
        {
          timestamp: '2026-12-28T10:00:00.000Z',
          level: 'warn',
          logger: 'customer.session',
          event: 'session_refresh_failed',
        },
      ],
    ]);
  });

  it('drops personal and secret fields, redacts strings, and never lets context overwrite the shared fields', () => {
    const { log, lines } = setup();
    log.warn('lookup_failed', {
      email: 'maya.chen@veryheard.test',
      token: 'abc',
      Authorization: 'Bearer x',
      note: 'for maya.chen@veryheard.test',
      level: 'debug',
      event: 'other',
      user_id: undefined,
    });
    const [, line] = lines[0] ?? [];
    expect(line).toEqual({
      timestamp: '2026-12-28T10:00:00.000Z',
      level: 'warn',
      logger: 'customer.session',
      event: 'lookup_failed',
      note: 'for [email]',
    });
  });

  it('keeps an exception’s type, first line redacted and stack (D-207)', () => {
    const { log, lines } = setup();
    log.error('api_call_failed', { status: 500 }, new TypeError('bad maya.chen@veryheard.test\nDETAIL: (email)=(x)'));
    const [level, line = {}] = lines[0] ?? [];
    expect(level).toBe('error');
    const exception = line['exception'] as Record<string, string>;
    expect(exception['type']).toBe('TypeError');
    expect(exception['message']).toBe('bad [email]');
    expect(exception['stack']).toContain('log.test.ts');
    expect(JSON.stringify(line)).not.toContain('maya.chen');
  });
});
