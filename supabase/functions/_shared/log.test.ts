import assert from 'node:assert/strict';
import { jsonLog, rateLimitedLog } from './log.ts';
import type { Capture } from './sentry.ts';

function setup(withSentry = true) {
  const lines: string[] = [];
  const captures: Capture[] = [];
  const background: Promise<void>[] = [];
  const report = (capture: Capture) => {
    captures.push(capture);
    return Promise.resolve();
  };
  const log = jsonLog(withSentry ? report : null, (work) => background.push(work), (text) => lines.push(text));
  return { log, lines, captures, background };
}

Deno.test('every line is one JSON line; only error lines go to Sentry, in the background, named by event', () => {
  const { log, lines, captures, background } = setup();
  const crash = new Error('boom');
  log({ logger: 'f', level: 'info', event: 'sent' });
  log({ logger: 'f', level: 'warn', event: 'bad_signature' });
  log({ logger: 'f', level: 'error', route: 'any', event: 'internal' }, crash);
  assert.deepEqual(lines.map((l) => JSON.parse(l).event), ['sent', 'bad_signature', 'internal']);
  assert.match(JSON.parse(lines[0]!).timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(captures.length, 1);
  assert.equal(background.length, 1);
  assert.equal(captures[0]!.name, 'internal');
  assert.equal(captures[0]!.error, crash);
  assert.deepEqual(captures[0]!.context, { logger: 'f', level: 'error', route: 'any', event: 'internal' });
});

Deno.test('without a DSN nothing goes to Sentry', () => {
  const { log, lines, background } = setup(false);
  log({ logger: 'f', level: 'error', event: 'internal' }, new Error('boom'));
  assert.equal(lines.length, 1);
  assert.equal(background.length, 0);
});

Deno.test('rate-limited lines are warnings unless they say otherwise', () => {
  const out: Record<string, string | number>[] = [];
  const note = rateLimitedLog('f', (line) => out.push(line), () => 0);
  note('a', { event: 'bad_signature' });
  note('b', { event: 'db_error', level: 'error' });
  assert.deepEqual(out.map((l) => l.level), ['warn', 'error']);
});

Deno.test('a failing write or a refused background send never throws into the caller', () => {
  const report = () => Promise.resolve();
  const refusing = jsonLog(report, () => {
    throw new Error('worker shutting down');
  }, () => {
    throw new Error('stdout closed');
  });
  refusing({ logger: 'f', level: 'error', event: 'internal' }, new Error('boom'));
});
