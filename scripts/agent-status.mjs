#!/usr/bin/env node
// Where the work stands, for whichever agent starts a session (AGENTS.md › Sessions, D-212): the branch, its work item
// and that item's Progress section, uncommitted and unpushed work, and the other items in flight. Read-only: it runs
// git, and `gh pr list` when gh is signed in. The output is short on purpose; read the files it names for more.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ITEMS = 'docs/delivery/work-items';
const BASE = 'develop';

function run(cmd, args, timeout = 10_000) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout }).trimEnd();
  } catch {
    return null;
  }
}

// The work items whose header names this branch (`Branch: \`chore/m0-x\``), from [{ file, text }]. A PR group
// (D-213) has several; the one with a Progress section comes first.
export function itemsForBranch(items, branch) {
  if (!branch) return [];
  const needle = `\`${branch}\``;
  const found = items.filter(({ text }) =>
    text.split('\n', 12).some((l) => l.includes('Branch:') && l.includes(needle)),
  );
  return found.sort((a, b) => Number(progressOf(b.text) !== null) - Number(progressOf(a.text) !== null));
}

export const itemForBranch = (items, branch) => itemsForBranch(items, branch)[0] ?? null;

export function statusOf(text) {
  return /^Status:\s*([^\n·]+)/m.exec(text)?.[1]?.trim() ?? null;
}

// The `## Progress` section, without its heading, up to the next `## ` heading.
export function progressOf(text) {
  const m = /^## Progress[^\n]*\n/m.exec(text);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const end = rest.search(/^## /m);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

function readItems(root) {
  const out = [];
  const dir = path.join(root, ITEMS);
  for (const m of readdirSync(dir, { withFileTypes: true })) {
    if (!m.isDirectory()) continue;
    for (const f of readdirSync(path.join(dir, m.name))) {
      if (!f.endsWith('.md') || f === 'README.md') continue;
      const file = `${ITEMS}/${m.name}/${f}`;
      out.push({ file, text: readFileSync(path.join(root, file), 'utf8') });
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

function clip(text, lines, more = 'more lines in the file') {
  const all = text.split('\n');
  return all.length > lines ? [...all.slice(0, lines), `… (${all.length - lines} ${more})`] : all;
}

function main() {
  const root = run('git', ['rev-parse', '--show-toplevel']);
  if (!root) {
    console.log('Not inside the Veryheard repository.');
    return;
  }
  process.chdir(root);
  const say = [];
  const branch = run('git', ['branch', '--show-current']) || '(detached HEAD)';
  const last = run('git', ['log', '-1', '--format=%h %s (%cr)']);
  say.push(`Branch: ${branch} · last commit: ${last}`);

  const upstream = run('git', ['rev-parse', '--abbrev-ref', '@{u}']);
  const ahead = upstream ? run('git', ['rev-list', '--count', '@{u}..HEAD']) : null;
  const onBase = run('git', ['rev-list', '--count', `${BASE}..HEAD`]);
  say.push(
    upstream
      ? `Pushed to ${upstream}: ${ahead === '0' ? 'yes' : `no, ${ahead} commit(s) to push`} · ${onBase} commit(s) on top of ${BASE}`
      : `Never pushed (no upstream) · ${onBase ?? '?'} commit(s) on top of ${BASE}`,
  );

  const dirty = (run('git', ['status', '--porcelain']) ?? '').split('\n').filter(Boolean);
  if (dirty.length) {
    say.push(
      `Uncommitted changes (${dirty.length}) — work a cut-off session left; read \`git diff\` before anything else:`,
    );
    say.push(...clip(dirty.map((l) => `  ${l}`).join('\n'), 12, 'more; see `git status`'));
  } else {
    say.push('Working tree clean.');
  }

  const items = readItems(root);
  const mine = itemsForBranch(items, branch);
  const item = mine[0];
  if (item) {
    say.push('', `Work item: ${item.file} · Status: ${statusOf(item.text) ?? '?'}`);
    for (const other of mine.slice(1)) {
      say.push(`Same PR (D-213): ${other.file} · Status: ${statusOf(other.text) ?? '?'}`);
    }
    const progress = progressOf(item.text);
    say.push(
      ...(progress
        ? clip(progress, 30)
        : ['No Progress section yet: write the plan there and commit it before coding (AGENTS.md › Sessions).']),
    );
  } else if (branch !== BASE && branch !== 'main') {
    say.push('', `No work item names \`${branch}\` in its Branch line; ask Gordon which item this branch is for.`);
  }

  // Other local branches whose work item is not DONE on develop (squash-merged branches stay behind locally).
  const inFlight = [];
  const branches = (
    run('git', ['for-each-ref', '--sort=-committerdate', '--count=20', '--format=%(refname:short)', 'refs/heads']) ?? ''
  )
    .split('\n')
    .filter((b) => b && b !== branch && b !== BASE && b !== 'main');
  for (const b of branches) {
    const other = itemForBranch(items, b);
    if (!other || /^(DONE|MOVED)/.test(statusOf(other.text) ?? '')) continue;
    const there = run('git', ['show', `${b}:${other.file}`]);
    inFlight.push(`  ${b} → ${other.file} (${statusOf(there ?? other.text) ?? '?'} on that branch)`);
  }
  if (inFlight.length) say.push('', 'Other items in flight on local branches:', ...inFlight);

  const prs = run(
    'gh',
    ['pr', 'list', '--state', 'open', '--limit', '10', '--json', 'number,title,headRefName,isDraft'],
    8_000,
  );
  if (prs) {
    const list = JSON.parse(prs);
    say.push('', list.length ? 'Open PRs:' : 'No open PRs.');
    for (const p of list) say.push(`  #${p.number}${p.isDraft ? ' (draft)' : ''} ${p.headRefName}: ${p.title}`);
  } else {
    say.push('', 'Open PRs: gh is not reachable here; run `gh pr list` if you need them.');
  }
  console.log(say.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
