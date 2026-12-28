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

Deno.test('every line is one JSON line; only error lines go to Sentry, in the background, named by outcome', () => {
  const { log, lines, captures, background } = setup();
  const crash = new Error('boom');
  log({ fn: 'f', level: 'info', outcome: 'sent' });
  log({ fn: 'f', level: 'warn', outcome: 'bad_signature' });
  log({ fn: 'f', level: 'error', route: 'any', outcome: 'internal' }, crash);
  assert.deepEqual(lines.map((l) => JSON.parse(l).outcome), ['sent', 'bad_signature', 'internal']);
  assert.equal(captures.length, 1);
  assert.equal(background.length, 1);
  assert.equal(captures[0]!.name, 'internal');
  assert.equal(captures[0]!.error, crash);
  assert.deepEqual(captures[0]!.context, { fn: 'f', level: 'error', route: 'any', outcome: 'internal' });
});

Deno.test('without a DSN nothing goes to Sentry', () => {
  const { log, lines, background } = setup(false);
  log({ fn: 'f', level: 'error', outcome: 'internal' }, new Error('boom'));
  assert.equal(lines.length, 1);
  assert.equal(background.length, 0);
});

Deno.test('rate-limited lines are warnings unless they say otherwise', () => {
  const out: Record<string, string | number>[] = [];
  const note = rateLimitedLog('f', (line) => out.push(line), () => 0);
  note('a', { outcome: 'bad_signature' });
  note('b', { outcome: 'db_error', level: 'error' });
  assert.deepEqual(out.map((l) => l.level), ['warn', 'error']);
});
