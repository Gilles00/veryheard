import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemForBranch, itemsForBranch, progressOf, statusOf } from './agent-status.mjs';

const item = `# M0.5a — Redocly lint

Status: IN PROGRESS
Kind: infra · Effort: high · Branch: \`chore/m0-contracts-lint\` · Depends on: M0.4

## Why

x

## Progress

- [x] 1. Plan
- [ ] 2. Config

**Next**: write redocly.yaml

## Open questions

- none
`;

test('finds the work item by its Branch line', () => {
  const items = [
    { file: 'a.md', text: '# A\n\nBranch: `chore/other`\n' },
    { file: 'b.md', text: item },
  ];
  assert.equal(itemForBranch(items, 'chore/m0-contracts-lint')?.file, 'b.md');
  assert.equal(itemForBranch(items, 'chore/m0-contracts'), null);
});

test('reads the status and the Progress section', () => {
  assert.equal(statusOf(item), 'IN PROGRESS');
  assert.equal(progressOf(item), '- [x] 1. Plan\n- [ ] 2. Config\n\n**Next**: write redocly.yaml');
  assert.equal(progressOf('# x\n\n## Why\n'), null);
});

test('a PR group lists every item on the branch, the one with Progress first', () => {
  const a = { file: 'm1/a.md', text: '# A\n\nBranch: `db/g` (one PR with B)\n' };
  const b = { file: 'm1/b.md', text: '# B\n\nBranch: `db/g` (one PR with A)\n\n## Progress\n\n- [ ] 1\n' };
  assert.deepEqual(
    itemsForBranch([a, b], 'db/g').map((i) => i.file),
    ['m1/b.md', 'm1/a.md'],
  );
});
