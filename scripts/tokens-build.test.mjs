import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { run } from './tokens-build.mjs';

const tokens = readFileSync(new URL('../packages/ui/tokens.json', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../packages/ui/src/theme.css', import.meta.url), 'utf8');

/** A fake file system: tokens.json plus the given theme (undefined: no theme file yet). */
function files(currentTheme) {
  const written = [];
  const logs = [];
  const read = (path) => {
    if (path.endsWith('tokens.json')) return tokens;
    if (currentTheme === undefined) throw new Error('ENOENT');
    return currentTheme;
  };
  const write = (path, content) => written.push({ path, content });
  return { io: { read, write, log: (line) => logs.push(line) }, written, logs };
}

test('--check passes on the committed theme and writes nothing', () => {
  const fs = files(theme);
  assert.equal(run(['--check'], fs.io), 0);
  assert.equal(fs.written.length, 0);
});

test('--check fails on a stale or missing theme, names the fix and writes nothing', () => {
  for (const current of [theme.replace('#1C1C1C', '#000000'), undefined]) {
    const fs = files(current);
    assert.equal(run(['--check'], fs.io), 1);
    assert.equal(fs.written.length, 0);
    assert.match(fs.logs.join('\n'), /pnpm tokens:build/);
  }
});

test('a build writes theme.css only when it changed', () => {
  const stale = files('old');
  assert.equal(run([], stale.io), 0);
  assert.equal(stale.written.length, 1);
  assert.ok(stale.written[0].path.endsWith('packages/ui/src/theme.css'));
  assert.equal(stale.written[0].content, theme);

  const fresh = files(theme);
  assert.equal(run([], fresh.io), 0);
  assert.equal(fresh.written.length, 0);
});
