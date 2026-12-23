#!/usr/bin/env node
// PreToolUse guard for Claude Code in the Veryheard repository (D-169, D-188).
// Runs before every Bash, file and MCP tool call, in the main session and in every subagent.
// Four outcomes:
//   deny  → exit 2 and the reason goes to Claude. Never allowed, not even with Gordon's approval in a prompt.
//   ask   → JSON permissionDecision "ask": Claude Code shows Gordon a prompt with the reason; he approves or refuses.
//           Subagents cannot ask Gordon (the main session owns every question to him, D-169), so inside a subagent
//           an "ask" becomes a deny that tells it to hand the step back to the main session.
//   allow → JSON permissionDecision "allow", only when the whole line is one routine `git push` to a feature branch
//           or one `gh api` read of, or reply on, this repository's pull requests and issues, written in plain words
//           (ALLOW_LINES) and found free by every check below. `git push` and `gh api` are not on the settings
//           allow list, so any other form falls through to a normal prompt instead of running unseen.
//   none  → exit 0 and the normal permission flow (.claude/settings.json allow / ask / deny) continues.
// Commands are split and tokenised like a shell does (quotes, backslashes, comments, ; & | ( ) `, heredocs,
// bash -c, eval, wrappers and package runners), and the whole line is also scanned with regular expressions; the
// strictest result wins. This is a seatbelt against mistakes, not a sandbox: code started through allowed tools
// (pnpm, uv run, node --test) can still do things the guard never sees.
// Agents may not edit this file or .claude/settings.json; Gordon changes them by hand.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NEVER = 'Never allowed, even with approval (CLAUDE.md › Never, D-169, D-188). Tell Gordon what you need instead.';
const PROTECTED = new Set(['main', 'develop']);
const GORDON = { name: 'Gordon', email: 'gmatsiko@byanyuma.com' }; // D-186
const deny = (reason) => ({ decision: 'deny', reason });
const ask = (reason) => ({ decision: 'ask', reason });
const allow = (reason) => ({ decision: 'allow', reason });
const FREE = 'free';

// Commands no agent may run, wherever they appear in a command line (also inside bash -c, $(…), && chains).
export const DENY_RULES = [
  [/\bgit\s+(commit|push|merge|rebase|cherry-pick)\b[^;&|\n]*\s--no-verify\b/, '--no-verify'],
  [/\bgit\s+commit\b[^;&|\n]*\s-[a-zA-Z]*n[a-zA-Z]*\b/, 'git commit -n skips hooks'],
  [/\bgit\s+(filter-branch|filter-repo|reflog\s+expire)\b/, 'rewriting history'],
  [/\bgh\s+secret\b/, 'GitHub secrets are set by Gordon (D-055)'],
  [/\bgh\s+auth\s+(token|logout|refresh)\b/, 'GitHub credentials'],
  [/\bgh\s+auth\s+status\b[^;&|\n]*\s(-t|--show-token)\b/, 'printing the GitHub token'],
  [/\bgh\s+(auth\s+git-credential|config\s+get\b[^;&|\n]*\btoken)\b/, 'reading the GitHub token'],
  [/\bgit\s+credential(-[\w-]+)?\s+(fill|get)\b/, 'reading git credentials (the GitHub token)'],
  [/\bsecurity\s+(find-(generic|internet)-password|dump-keychain|export)\b/, 'reading secrets from the macOS keychain'],
  [/\bgh\s+repo\s+(delete|rename|archive|unarchive)\b/, 'deleting, renaming or archiving the repository'],
  [/\bgh\s+repo\s+edit\b[^;&|\n]*--(visibility|accept-visibility-change-consequences)\b/, 'changing the repository’s visibility'],
  [/\bgh\s+ruleset\s+(?!(list|view|check)\b)/, 'changing branch rules'],
  [/\bplaywright\s+install\b/, 'downloading browsers (D-142)'],
  [/\bxcodebuild\b[^;&|\n]*-download(Platform|AllPlatforms)\b/, 'downloading Xcode platforms (D-144)'],
  [/\bxcrun\s+simctl\s+runtime\s+add\b/, 'adding simulator runtimes (D-144)'],
  [/\b(curl|wget)\b[^;&\n]*\|\s*(sudo\s+)?(ba|z|da)?sh\b/, 'piping a download into a shell'],
  [/\brm\s+-[a-zA-Z]*(rf|fr)[a-zA-Z]*\s+['"]?(\/(\s|$|\*)|~\/?(\s|$)|\$HOME\/?(\s|$)|\.git\b|\.\/?(\s|$)|\*(\s|$))/, 'recursive delete of the repository, home or root'],
  [/(^|[\s'"=<>:(])(\.\/)?([\w.\/-]*\/)?\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s'";|&)])/, 'reading or writing .env files (secrets, D-130)'],
  [/\b(sed\s+-i|tee|cp|mv|rm)\b[^;&|\n]*(packages\/api-client\/|apps\/mobile\/packages\/api_client\/|database\.types\.)/, 'editing generated files: change the contract and run `pnpm codegen`'],
  [/(\.claude\/settings(\.local)?\.json|\.claude\/hooks\/)[^;&|\n]*$/, null], // checked below: only reading is allowed
  [/(\.agents\/|\.codex\/|\.opencode\/|opencode\.jsonc?\b)[^;&|\n]*$/, null], // the Codex and OpenCode guardrails (D-212), same check
  // Backstops for D-186 and the Vercel CLI; the tokenised checks below do the precise work.
  [/(^|[;&|(\s])(export\s+)?GIT_(AUTHOR|COMMITTER)_(NAME|EMAIL)=/, 'overriding the commit identity through GIT_AUTHOR_* or GIT_COMMITTER_* (D-186)'],
  [/(^|[;&|(\s])(export\s+)?GIT_CONFIG_(COUNT|PARAMETERS|KEY_\d+|VALUE_\d+)=/, 'setting git configuration through GIT_CONFIG_* (D-186)'],
];

// Commands that show Gordon a prompt every time (D-188). Backstop for the tokenised `gh` check below.
export const ASK_RULES = [
  [/\bgh\s+pr\s+merge\b/, 'merging a pull request (D-051: Gordon approves every merge)'],
  [/\bgh\s+workflow\s+(run|enable|disable)\b/, 'running a workflow or switching one on or off (deploys are CI’s, D-055)'],
  [/\bgh\s+run\s+rerun\b/, 're-running a workflow run (a `ci` run on develop or main includes the deploy jobs, D-055)'],
  [/\bgh\s+release\s+(create|edit|delete|upload|delete-asset)\b/, 'changing a release'],
  [/\bgh\s+repo\s+(edit|create|fork)\b/, 'changing repository settings or creating a repository'],
  [/\bgh\s+variable\s+(set|delete)\b/, 'changing a GitHub Actions variable'],
  [/\bgh\s+(issue|pr)\s+(delete|transfer)\b/, 'deleting or transferring an issue or pull request'],
  [/\bgh\s+gist\s+create\b/, 'publishing a gist'],
  // Supabase and Vercel writes prompt Gordon every time, production included (D-211, amends D-053 and D-055 for agents).
  [/\bsupabase\s+db\s+push\b/, 'supabase db push: check which project is linked; `pnpm db:push` only reaches dev (D-211)'],
  [/\bsupabase\s+functions\s+deploy\b/, 'deploying edge functions (D-211)'],
  [/\bsupabase\s+link\b/, 'supabase link: check the project ref; `pnpm db:link` only reaches dev (D-211)'],
  [/\bsupabase\s+db\s+reset\b[^;&|\n]*--linked\b/, 'resetting a linked cloud database (D-211)'],
  [/\bsupabase\s+(secrets\s+(set|unset)|projects\s+(create|delete)|branches\s+(create|delete))\b/, 'changing Supabase projects, branches or secrets (D-211)'],
  [/\bnode\s+(?:\S*\/)?vercel\/\S+/, 'running the Vercel CLI through node (D-211)'],
];

// The only lines the guard approves by itself (D-188 "free"), matched against the whole command. Anything else that
// pushes or calls gh api gets the normal prompt. Single-quoted values are literal to the shell, so a jq filter or a
// reply body in single quotes cannot hide a command.
const OWN_REPO = String.raw`repos/(?:\{owner\}/\{repo\}|Gilles00/veryheard)`;
const SQ = String.raw`'[^'\n]*'`;
const JQ = String.raw`'(?![^']*\benv\b)[^'\n$]*'`; // no $ENV, $__loc__ or env: a jq filter must not print the environment
export const ALLOW_LINES = [
  new RegExp(String.raw`^git push(?: (?:-u|--set-upstream|--force-with-lease))* origin (?:HEAD|[a-z]+/[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*)$`),
  new RegExp(String.raw`^gh api (?:--paginate )?${OWN_REPO}/(?:pulls|issues)(?:/[0-9]+(?:/(?:comments|reviews|files|commits|events|timeline))?|/comments(?:/[0-9]+)?)?(?: --paginate)?(?: (?:--jq|-q) ${JQ})?$`),
  new RegExp(String.raw`^gh api (?:-X POST )?${OWN_REPO}/pulls/[0-9]+/comments/[0-9]+/replies -f body=${SQ}$`),
  new RegExp(String.raw`^gh api (?:-X POST )?${OWN_REPO}/issues/[0-9]+/comments -f body=${SQ}$`),
];

// ---------------------------------------------------------------------------------------------------------------
// Shell parsing

const SEPARATORS = new Set([';', '&', '|', '\n', '(', ')', '`']);
// Reserved words of bash and zsh: in bash a `(` straight after one opens a subshell (`{(…)`, `then(…)`, `time(…)`).
const RESERVED = new Set(['!', '{', '}', 'if', 'then', 'else', 'elif', 'fi', 'do', 'done', 'while', 'until', 'for', 'case',
  'esac', 'in', 'select', 'function', 'time', 'coproc', 'repeat', 'foreach', 'end', 'nocorrect', '[[', ']]']);
// Work the parser may still do while one Bash command is decided, in characters read: group and brace scans, text
// read again (substitutions, qualifier code, nested shells) and, per simple command found, PER_COMMAND. A crafted
// line (`a(a(a(…`, `{{{…`, many substitutions inside one pair of double quotes) costs the square of its length or
// more; past this budget the command goes to Gordon unread (`decide`). Parsing costs about 0.1–0.25 µs a character
// and checking about 30 µs a command, so the hook answers within about 2.5 s, far inside the 30 s Codex timeout.
const SCAN_BUDGET = 10_000_000;
const PER_COMMAND = 500;
let scanLeft = Infinity;
const TOO_COMPLEX = new Error('a command too complex for the guard to read in time');
const charge = (n) => { if ((scanLeft -= n) < 0) throw TOO_COMPLEX; };

// Reads one simple command from `start`, honouring quotes, backslashes and comments; stops at an unquoted
// separator. `dynamic` is true when the shell would compute part of it ($, `, brace or arithmetic expansion).
// Index of the `)` that closes the `$(` whose `(` is at `open`, skipping quoted text and nested parentheses.
function closeParen(cmd, open) {
  let depth = 0;
  for (let k = open; k < cmd.length; k++) {
    const ch = cmd[k];
    if (ch === '\\') { k++; continue; }
    if (ch === "'") { const e = cmd.indexOf("'", k + 1); k = e < 0 ? cmd.length : e; continue; }
    if (ch === '"') { k++; while (k < cmd.length && cmd[k] !== '"') { if (cmd[k] === '\\') k++; k++; } continue; }
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return k;
  }
  return cmd.length;
}

// $'…' (ANSI-C quoting): the shell decodes escapes and the result is literal.
function ansiC(cmd, i) {
  let out = '';
  let k = i + 2;
  const map = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?' };
  for (; k < cmd.length && cmd[k] !== "'"; k++) {
    if (cmd[k] !== '\\') { out += cmd[k]; continue; }
    const n = cmd[k + 1];
    if (n in map) { out += map[n]; k++; continue; }
    let m;
    if ((m = /^x([0-9a-fA-F]{1,2})/.exec(cmd.slice(k + 1)))) { out += String.fromCharCode(parseInt(m[1], 16)); k += m[0].length; continue; }
    if ((m = /^u([0-9a-fA-F]{1,4})/.exec(cmd.slice(k + 1)))) { out += String.fromCharCode(parseInt(m[1], 16)); k += m[0].length; continue; }
    if ((m = /^U([0-9a-fA-F]{1,8})/.exec(cmd.slice(k + 1)))) { out += String.fromCodePoint(parseInt(m[1], 16)); k += m[0].length; continue; }
    if ((m = /^([0-7]{1,3})/.exec(cmd.slice(k + 1)))) { out += String.fromCharCode(parseInt(m[1], 8)); k += m[0].length; continue; }
    if ((m = /^c(.)/.exec(cmd.slice(k + 1)))) { out += String.fromCharCode(m[1].charCodeAt(0) & 31); k += 2; continue; }
    out += '\\';
  }
  return { text: out, end: k };
}

export function tokenize(cmd, start = 0) {
  const tokens = [];
  const tokDyn = []; // per token: does the shell compute part of it?
  const tokBrace = []; // per token: does it hold an unquoted `{` (brace expansion)?
  const heredocs = [];
  const inner = []; // $(…) and `…` found inside double quotes
  const rests = []; // and, from each, the rest of the line: read again in case the count was fooled
  let cur = '';
  let has = false;
  let curDyn = false;
  let curBrace = false;
  let dynamic = false;
  let braceOpen = false;
  let i = start;
  const markDyn = () => { dynamic = true; curDyn = true; };
  for (; i < cmd.length; i++) {
    const c = cmd[i];
    if (c === '$' && cmd[i + 1] === "'") {
      const { text, end } = ansiC(cmd, i);
      cur += text;
      has = true;
      i = end;
      continue;
    }
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1);
      const end = j < 0 ? cmd.length : j;
      cur += cmd.slice(i + 1, end);
      has = true;
      i = end;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < cmd.length && cmd[j] !== '"') {
        if (cmd[j] === '\\' && j + 1 < cmd.length) { if (cmd[j + 1] !== '\n') cur += cmd[j + 1]; j += 2; continue; }
        if (cmd[j] === '$' && cmd[j + 1] === '(') {
          const k = closeParen(cmd, j + 1);
          inner.push(cmd.slice(j + 2, k));
          rests.push(cmd.slice(j + 2)); // if the parenthesis count is fooled (case patterns, escapes), still read what follows
          cur += cmd.slice(j, k + 1);
          markDyn();
          j = k + 1;
          continue;
        }
        if (cmd[j] === '`') {
          const k = cmd.indexOf('`', j + 1);
          inner.push(cmd.slice(j + 1, k < 0 ? cmd.length : k));
          rests.push(cmd.slice(j + 1));
          if (k >= 0) { // as in bash, the substitution ends at its closing backtick, which opens nothing
            cur += cmd.slice(j, k + 1);
            markDyn();
            j = k + 1;
            continue;
          }
        }
        if (cmd[j] === '$' || cmd[j] === '`') markDyn();
        cur += cmd[j];
        j++;
      }
      has = true;
      i = j;
      continue;
    }
    if (c === '\\') {
      // An unquoted backslash-newline joins the lines with nothing in between; any other backslash escapes a char.
      if (i + 1 < cmd.length && cmd[i + 1] !== '\n') { cur += cmd[i + 1]; has = true; }
      i++;
      continue;
    }
    if (c === '#' && !has) { // a comment runs to the end of the line
      const nl = cmd.indexOf('\n', i);
      i = (nl < 0 ? cmd.length : nl) - 1;
      continue;
    }
    if (c === '$' && cmd[i + 1] === '[') { // $[…] arithmetic
      const k = cmd.indexOf(']', i);
      cur += cmd.slice(i, k < 0 ? cmd.length : k + 1);
      has = true; markDyn();
      i = k < 0 ? cmd.length : k;
      continue;
    }
    if (c === '$' && cmd[i + 1] === '(' && cmd[i + 2] === '(') { // $((…)) arithmetic
      const k = cmd.indexOf('))', i + 3);
      cur += cmd.slice(i, k < 0 ? cmd.length : k + 2);
      has = true; markDyn();
      i = k < 0 ? cmd.length : k + 1;
      continue;
    }
    if (c === '<' && cmd[i + 1] === '<' && cmd[i + 2] !== '<') {
      if (has) { tokens.push(cur); tokDyn.push(curDyn); tokBrace.push(curBrace); cur = ''; has = false; curDyn = false; curBrace = false; }
      let j = i + 2;
      if (cmd[j] === '-') j++;
      while (cmd[j] === ' ' || cmd[j] === '\t') j++;
      let raw = '';
      while (j < cmd.length && !/[\s;&|()<>]/.test(cmd[j])) {
        if (cmd[j] === "'" || cmd[j] === '"') { const k = cmd.indexOf(cmd[j], j + 1); raw += cmd.slice(j, k < 0 ? cmd.length : k + 1); j = k < 0 ? cmd.length : k + 1; continue; }
        raw += cmd[j++];
      }
      // The shell removes quotes and backslashes from the delimiter; any of them means the body is not expanded.
      heredocs.push({ word: raw.replace(/['"\\]/g, ''), quoted: /['"\\]/.test(raw) });
      i = j - 1;
      continue;
    }
    if (c === '&' && (cmd[i - 1] === '>' || cmd[i - 1] === '<' || cmd[i + 1] === '>')) { cur += c; has = true; continue; }
    if (c === '|' && cmd[i - 1] === '>' && cur.endsWith('>')) { cur += c; has = true; continue; } // >| and >>| are redirects
    if (c === '$' || c === '`') markDyn();
    if (c === '{') { braceOpen = true; curBrace = true; }
    if (c === ',' && braceOpen) markDyn(); // brace expansion: {a,b}
    // In zsh a `(` inside a word is a glob group (`.(claude|x)`, `.cl(a|b)ude`) or glob qualifiers (`*(.)`), not a
    // subshell; bash refuses the line. Read a short group as part of the word. `$(`, `<(`, `>(`, `=(`, `a=(` and `()`
    // stay separators, and so does a group holding spaces, quotes or another command's syntax. After a reserved word
    // (`{(…)`, `then(…)`, `time(…)`) bash opens a subshell and zsh may read a glob, so the group is read as a subshell
    // and its qualifier code is read as well; so is the code of a group glued to the `)` of one (`then(.)(e:…:)`).
    if (c === '(' && (has || cmd[i - 1] === ')') && !/[$<>=]$/.test(cur) && cmd[i + 1] !== ')') {
      const k = closeParen(cmd, i);
      charge(k - i);
      const group = cmd.slice(i + 1, k);
      // Glob qualifiers that run code, on by default in zsh: `*(e:CODE:)`, `*(+CMD)`, `(#qe:CODE:)`. Read the code as
      // commands, as written and with its quotes removed. The code may hold a `|`; reading an alternation such as
      // `(here|there)` this way only adds harmless commands.
      if (!group.startsWith('#') || group.startsWith('#q')) {
        for (const m of group.matchAll(/e([^\w\s])/g)) {
          const end = group.indexOf({ '(': ')', '[': ']', '{': '}', '<': '>' }[m[1]] ?? m[1], m.index + 2);
          const code = group.slice(m.index + 2, end < 0 ? group.length : end);
          charge(2 * code.length);
          inner.push(code, tokenize(code).tokens.join(' '));
        }
        for (const m of group.matchAll(/\+([\w-]+)/g)) inner.push(m[1]);
      }
      if (has && !RESERVED.has(cur)) {
        if (k < cmd.length && !/[\s;&`$<>'"\\]/.test(group)) {
          cur += cmd.slice(i, k + 1);
          i = k;
          continue;
        }
        // Qualifiers split off their word (they hold quotes or spaces) still turn GLOB_DOTS on with a D, and so do the
        // groups glued after them (`*(#qe:'a b':.)(#qD)`): keep a mark.
        let dots = group.includes('D');
        for (let e = k; !dots && cmd[e + 1] === '('; ) {
          const f = closeParen(cmd, e + 1);
          charge(f - e);
          dots = cmd.slice(e + 2, f).includes('D');
          e = f;
        }
        if (dots) cur += '(D)';
      }
    }
    if (SEPARATORS.has(c)) break;
    if (/\s/.test(c)) {
      if (has) { tokens.push(cur); tokDyn.push(curDyn); tokBrace.push(curBrace); cur = ''; has = false; curDyn = false; curBrace = false; }
      braceOpen = false;
      continue;
    }
    cur += c;
    has = true;
  }
  if (has) { tokens.push(cur); tokDyn.push(curDyn); tokBrace.push(curBrace); }
  return { tokens, tokDyn, tokBrace, dynamic, heredocs, inner, rests, end: i, sep: cmd[i] };
}

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
// Programs that run a program named later in their arguments, and the programs the guard looks for there.
const EXECUTORS = new Set(['script', 'arch', 'find', 'watch', 'parallel', 'flock', 'unbuffer', 'setsid', 'chroot', 'ionice', 'taskset', 'strace', 'dtruss', 'sandbox-exec', 'dotenv', 'op', 'direnv']);
const INNER = new Set(['git', 'gh', 'vercel', 'vc', 'node', 'env', 'bash', 'sh', 'zsh', 'dash', 'ksh', 'npx', 'pnpm', 'yarn', 'uv', 'uvx', 'supabase', 'eval']);
const quote = (a) => `'${String(a).replace(/'/g, `'\\''`)}'`;
const ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*=/;
const KEYWORDS = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', '{', '}', 'done', 'fi', 'esac']);
const base = (p) => String(p).split('/').pop();
// Wrappers that run the rest of the line, with the options of theirs that take a value.
const WRAPPERS = {
  sudo: ['-u', '-g', '-h', '-p', '-C', '-U', '-r', '-t'], env: ['-u', '-C', '-S', '--unset', '--chdir', '--split-string'],
  command: [], builtin: [], exec: ['-a'], nohup: [], time: ['-f', '-o'], nice: ['-n', '--adjustment'],
  caffeinate: ['-t', '-w'], xargs: ['-I', '-n', '-L', '-P', '-d', '-E', '-s', '-a', '--arg-file', '-J', '-R'],
  timeout: ['-s', '-k', '--signal', '--kill-after'], stdbuf: ['-i', '-o', '-e'], doas: ['-u'], chronic: [],
};
// Package runners: `pnpm exec X`, `pnpm dlx X`, `pnpm X`, `npx X`, `uv run X`, `uvx X`, `corepack pnpm …`.
const RUNNER_VALUE_FLAGS = new Set(['--dir', '-C', '--filter', '-F', '--package', '-p', '--prefix', '--cwd', '--workspace',
  '-w', '--reporter', '--with', '--project', '--directory', '--python', '--from', '--group', '--extra', '--env-file']);

// Strips environment assignments, wrappers and package runners from a token list; returns where the program is.
function unwrap(toks) {
  let k = 0;
  const env = [];
  const split = []; // env -S values: command lines of their own
  let hidden = false; // xargs adds arguments the guard cannot see
  for (let guard = 0; guard < 20 && k < toks.length; guard++) {
    while (k < toks.length && KEYWORDS.has(toks[k])) k++; // `do`, `then`, `if` … start a command, they are not one
    while (k < toks.length && ASSIGN.test(toks[k])) env.push(toks[k++]);
    if (k >= toks.length) break;
    const p = base(toks[k]);
    if (Object.hasOwn(WRAPPERS, p)) {
      const valueOpts = WRAPPERS[p];
      if (p === 'xargs') hidden = true;
      k++;
      while (k < toks.length && (toks[k].startsWith('-') || ASSIGN.test(toks[k]))) {
        if (ASSIGN.test(toks[k])) env.push(toks[k]);
        else if (p === 'env' && (toks[k] === '-S' || toks[k] === '--split-string')) { split.push(toks[k + 1] ?? ''); k++; }
        else if (p === 'env' && /^(-S|--split-string=)./.test(toks[k])) split.push(toks[k].replace(/^(-S|--split-string=)/, ''));
        else if (valueOpts.includes(toks[k])) k++;
        k++;
      }
      if (p === 'timeout' && k < toks.length) k++; // the duration
      continue;
    }
    const pos = [];
    const runner = ['pnpm', 'yarn', 'bun', 'npm', 'npx', 'pnpx', 'bunx', 'uv', 'uvx', 'corepack'].includes(p);
    if (!runner) break;
    for (let i = k + 1; i < toks.length; i++) {
      if (toks[i].startsWith('-')) { if (RUNNER_VALUE_FLAGS.has(toks[i])) i++; continue; }
      pos.push(i);
    }
    let next = -1;
    if (['npx', 'pnpx', 'bunx', 'uvx', 'corepack'].includes(p)) next = pos[0] ?? -1;
    else if (p === 'uv') next = toks[pos[0]] === 'run' || toks[pos[0]] === 'tool' ? (toks[pos[0]] === 'tool' ? pos[2] : pos[1]) ?? -1 : -1;
    else if (['exec', 'dlx', 'x'].includes(toks[pos[0]]) || (['yarn', 'bun'].includes(p) && toks[pos[0]] === 'run')) next = pos[1] ?? -1;
    else if (p !== 'npm') next = pos[0] ?? -1;
    if (next < 0) break;
    k = next;
  }
  return { k, env, hidden, split };
}

// Brace expansion, which bash and zsh run by default before anything else (`g{it,} push` runs `git push`): the words
// of one token, nested groups and `{a..e}` or `{1..9}` sequences included. `${…}` is a parameter, not a brace group.
// Past BRACE_MAX words the groups are read as `*`, which errs towards the checks.
const BRACE_MAX = 1000;
function braceSequence(body) {
  const m = /^(-?\d+|[A-Za-z])\.\.(-?\d+|[A-Za-z])(?:\.\.(-?\d+))?$/.exec(body);
  if (!m || /\d/.test(m[1]) !== /\d/.test(m[2])) return null;
  const num = /\d/.test(m[1]);
  const [a, b] = num ? [Number(m[1]), Number(m[2])] : [m[1].charCodeAt(0), m[2].charCodeAt(0)];
  const step = Math.abs(Number(m[3] ?? 1)) || 1;
  if (Math.abs(b - a) / step >= BRACE_MAX) return ['*'];
  const pad = num && (/^-?0\d/.test(m[1]) || /^-?0\d/.test(m[2])) ? Math.max(m[1].length, m[2].length) : 0; // {01..10}
  const out = [];
  for (let v = a; a <= b ? v <= b : v >= b; v += a <= b ? step : -step) {
    out.push(num ? `${v < 0 ? '-' : ''}${String(Math.abs(v)).padStart(pad - (v < 0 ? 1 : 0), '0')}` : String.fromCharCode(v));
  }
  return out;
}
function braces(word) {
  charge(word.length);
  for (let i = 0; i < word.length; i++) {
    if (word[i] !== '{' || word[i - 1] === '$') continue;
    let depth = 0;
    let end = -1;
    const commas = [];
    let j = i;
    for (; j < word.length && end < 0; j++) {
      if (word[j] === '{') depth++;
      else if (word[j] === '}' && --depth === 0) end = j;
      else if (word[j] === ',' && depth === 1) commas.push(j);
    }
    charge(j - i);
    if (end < 0) continue; // no closing `}`: this `{` is plain text
    const parts = commas.length
      ? [i, ...commas].map((from, n) => word.slice(from + 1, n < commas.length ? commas[n] : end))
      : braceSequence(word.slice(i + 1, end));
    if (!parts) continue; // `{}`, `{a}`: plain text
    const out = [];
    for (const p of parts) {
      for (const w of braces(word.slice(0, i) + p + word.slice(end + 1))) {
        if (out.length >= BRACE_MAX) return [...out, word.replace(/\{[^{}]*\}/g, '*')];
        out.push(w);
      }
    }
    return out.filter((w) => w !== ''); // an unquoted empty word is dropped: `{git,} push` is `git push`
  }
  return [word];
}
// The words the shell runs after brace expansion, each with its `dynamic` flag. Quoted braces are not expanded. An
// expanded word is known exactly, so it stays dynamic only for what else it holds (`$`, a backtick, a `*` past BRACE_MAX).
function expandBraces(t) {
  const tokens = [];
  const tokDyn = [];
  t.tokens.forEach((tok, n) => {
    const words = t.tokBrace[n] ? braces(tok) : [tok];
    const expanded = words.length !== 1 || words[0] !== tok;
    for (const w of words) {
      tokens.push(w);
      tokDyn.push(expanded ? t.tokDyn[n] && /[$`*]/.test(w) : t.tokDyn[n]);
    }
  });
  return { tokens, tokDyn };
}

// Every simple command in a command line, with its program and arguments, including bash -c, eval, $(…), `…`,
// heredoc and here-string scripts fed to a shell.
export function simpleCommands(cmd, depth = 0) {
  const out = [];
  if (depth > 6) return out;
  charge(cmd.length);
  let i = 0;
  let pending = [];
  let prevSep = null;
  let inCase = 0; // open `case … esac` blocks
  let patterns = false; // the next words are case patterns, up to `)`
  while (i < cmd.length) {
    const t = tokenize(cmd, i);
    let next = t.end + 1;
    for (const s of t.inner) out.push(...simpleCommands(s, depth + 1));
    // The rest is read with its quotes out of step (the `"` that closed the string now opens one), so its words
    // can be debris such as `" && ls apps/*/src`; its commands are marked `fallback`.
    for (const s of t.rests) for (const e of simpleCommands(s, depth + 1)) out.push({ ...e, fallback: true });
    // A case pattern (`*)`, `a|b)`) is only matched against a word: it never runs and never expands to file names.
    // One plain word per alternative; anything longer, or carrying a heredoc or a substitution, is read as a command,
    // as before, and `esac` always ends the block.
    const pattern = patterns && t.tokens.length === 1 && t.tokens[0] !== 'esac' && (t.sep === ')' || t.sep === '|')
      && !t.heredocs.length && !t.inner.length;
    if (t.tokens.length) patterns = pattern && t.sep === '|';
    else if (t.sep === '`') patterns = false; // `…` where a pattern goes is a command substitution: what follows runs
    else if (inCase > 0 && prevSep === ';' && (t.sep === ';' || t.sep === '&')) patterns = true; // `;;`, `;&`, `;;&`
    if (t.tokens.length && !pattern) {
      if (t.tokens[0] === 'esac') inCase = Math.max(0, inCase - 1);
      const { tokens: toks, tokDyn } = expandBraces(t); // the rules read what the shell runs (`{git,} push`)
      const { k, env, hidden, split } = unwrap(toks);
      charge(PER_COMMAND);
      const entry = {
        program: k < toks.length ? base(toks[k]) : '', programPath: toks[k] ?? '', args: toks.slice(k + 1),
        argDyn: tokDyn.slice(k + 1), programDyn: tokDyn[k] ?? false, env, dynamic: t.dynamic || hidden,
        heredoc: '', wrapped: k > 0, piped: prevSep === '|',
      };
      // Reserved words are read before brace expansion, so a group that expanded never starts a `case`.
      const expanded = toks.length !== t.tokens.length || toks.some((w, n) => w !== t.tokens[n]);
      if (toks[k] === 'case' && !env.length && toks.slice(0, k).every((w) => KEYWORDS.has(w)) && !expanded) {
        // `case WORD in [PATTERN)]`: WORD is the only argument; the patterns follow, up to `)`. Only a `case` with
        // nothing but keywords before it is the shell's; after `A=1`, `env` or `command` it is a program name.
        inCase++;
        const after = toks.slice(k + 2);
        // Patterns follow `in` and a newline or `(`, or `in PATTERN|`. A `$(`, `<(` or backtick after `in` starts a
        // substitution, whose commands run.
        patterns = after[0] === 'in' && (after.length === 1 ? t.sep === '\n' || t.sep === '(' : after.length === 2 && t.sep === '|');
        entry.args = entry.args.slice(0, 1);
        entry.argDyn = entry.argDyn.slice(0, 1);
      }
      out.push(entry);
      for (const line of split) out.push(...simpleCommands(line, depth + 1));
      // Programs that run another program named in their arguments: check that program as well.
      if (EXECUTORS.has(entry.program)) {
        const at = entry.args.findIndex((a) => INNER.has(base(a).replace(/@.*$/, '')));
        if (at >= 0) out.push(...simpleCommands(entry.args.slice(at).map(quote).join(' '), depth + 1));
      }
      if (t.heredocs.length) pending.push(...t.heredocs.map((h) => ({ ...h, entry })));
      if (SHELLS.has(entry.program)) {
        const c = entry.args.findIndex((a) => /^-[a-zA-Z]*c[a-zA-Z]*$/.test(a));
        if (c >= 0 && entry.args[c + 1] !== undefined) out.push(...simpleCommands(entry.args[c + 1], depth + 1));
        for (const a of entry.args) if (a.startsWith('<<<')) out.push(...simpleCommands(a.slice(3), depth + 1));
        entry.stdinScript = c < 0 && !entry.args.some((a) => !a.startsWith('-') && !a.startsWith('<<<'));
      }
      if (entry.program === 'eval') out.push(...simpleCommands(entry.args.join(' '), depth + 1));
    }
    if (pending.length && (t.sep === '\n' || t.sep === undefined)) {
      // Heredoc bodies follow the line that opened them; they belong to that command, not to the shell.
      let pos = next;
      for (const { word, quoted, entry } of pending) {
        const lines = [];
        while (pos < cmd.length) {
          const nl = cmd.indexOf('\n', pos);
          const line = cmd.slice(pos, nl < 0 ? cmd.length : nl);
          pos = nl < 0 ? cmd.length : nl + 1;
          if (line.replace(/^\t+/, '') === word) break;
          lines.push(line);
        }
        const body = lines.join('\n') + '\n';
        entry.heredoc += body;
        if (!quoted) for (const m of body.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) out.push(...simpleCommands(m[1] ?? m[2], depth + 1));
        if (SHELLS.has(entry.program)) {
          out.push(...simpleCommands(body, depth + 1));
          // An unquoted body goes through the outer shell's backslash step first: `\\` becomes `\` and `\⏎` joins
          // lines, so the inner shell can see a command the raw body hides (security review of #19).
          if (!quoted) {
            const outer = body.replace(/\\([\\$`\n])/g, (_, ch) => (ch === '\n' ? '' : ch));
            if (outer !== body) out.push(...simpleCommands(outer, depth + 1));
          }
        }
      }
      pending = [];
      next = pos;
    }
    prevSep = t.sep;
    if (t.end >= cmd.length) break;
    i = next;
  }
  return out;
}

const isRedirect = (t) => /^\d*(&>>?|>>?[|!]?|<<?|<>|>&|<&)/.test(t);

// ---------------------------------------------------------------------------------------------------------------
// git

const GIT_VALUE_OPTS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env', '--super-prefix']);
const IDENTITY_KEY = /^(user|author|committer)\.(name|email)$/i;
const HOOKS_OR_INCLUDE = /^(core\.hookspath|include\.path|includeif\..*|alias\..+|remote\..+\.(mirror|push|pushurl|receivepack)|push\.default)$/i;

function parseGit(args) {
  const global = [];
  let i = 0;
  for (; i < args.length; i++) {
    const t = args[i];
    if (!t.startsWith('-')) break;
    if (GIT_VALUE_OPTS.has(t)) { global.push([t, args[i + 1] ?? '']); i++; continue; }
    if (/^-c./.test(t)) { global.push(['-c', t.slice(2)]); continue; }
    if (/^-C./.test(t)) { global.push(['-C', t.slice(2)]); continue; }
    const eq = t.indexOf('=');
    global.push(eq > 0 ? [t.slice(0, eq), t.slice(eq + 1)] : [t, '']);
  }
  return { global, sub: args[i] ?? '', rest: args.slice(i + 1) };
}

function identityDecision(entry, git) {
  for (const e of entry.env) {
    if (/^GIT_(AUTHOR|COMMITTER)_(NAME|EMAIL)=/.test(e)) return deny('overriding the commit identity through GIT_AUTHOR_* or GIT_COMMITTER_* (D-186)');
    if (/^GIT_CONFIG_(COUNT|PARAMETERS|KEY_\d+|VALUE_\d+)=/.test(e)) return deny('setting git configuration through GIT_CONFIG_* (D-186)');
  }
  for (const [opt, val] of git.global) {
    const key = val.split('=')[0];
    if ((opt === '-c' || opt === '--config-env') && IDENTITY_KEY.test(key)) return deny('overriding the commit identity with -c (D-186)');
    if ((opt === '-c' || opt === '--config-env') && HOOKS_OR_INCLUDE.test(key)) return deny('changing git hooks, aliases, push behaviour or included configuration with -c');
  }
  const { sub, rest } = git;
  if (['commit', 'merge', 'cherry-pick', 'rebase', 'revert', 'am', 'pull', 'push'].includes(sub)) {
    for (const t of rest) {
      if (/^--no-v(e(r(i(fy?)?)?)?)?$/.test(t)) return deny('--no-verify');
      if (sub !== 'push' && /^--au(t(h(or?)?)?)?(=|$)/.test(t)) return deny('setting another commit author (D-186)');
      if (/co-authored-by\s*[:=]/i.test(t)) return deny('no Co-Authored-By trailer for agents (D-187)');
      if (/^(--trailer=)?\s*co-authored-by\b/i.test(t) && (t.startsWith('--trailer=') || rest[rest.indexOf(t) - 1] === '--trailer')) return deny('no Co-Authored-By trailer for agents (D-187)');
    }
    if (/^\s*co-authored-by\s*:/im.test(entry.heredoc)) return deny('no Co-Authored-By trailer for agents (D-187)');
  }
  if (sub === 'config') {
    const pos = [];
    let unset = false;
    for (let i = 0; i < rest.length; i++) {
      const t = rest[i];
      if (isRedirect(t)) { if (/^\d*(>>?|<|&>)$/.test(t)) i++; continue; }
      if (['--unset', '--unset-all', '--remove-section', '--rename-section'].includes(t)) { unset = true; continue; }
      if (['--file', '-f', '--type', '--blob', '--default', '--comment', '--value'].includes(t)) { i++; continue; }
      if (t.startsWith('-')) continue;
      pos.push(t);
    }
    if (['unset', 'remove-section', 'rename-section'].includes(pos[0])) { unset = true; pos.shift(); }
    else if (['set', 'get', 'list', 'edit'].includes(pos[0])) pos.shift();
    const key = pos.findIndex((t) => IDENTITY_KEY.test(t) || /^(user|author|committer)$/i.test(t));
    if (key >= 0) {
      if (unset) return deny('removing the commit identity (D-186)');
      const field = /email$/i.test(pos[key]) ? 'email' : 'name';
      const value = pos.slice(key + 1).join(' ');
      if (value !== '' && (!/^user\./i.test(pos[key]) || value !== GORDON[field])) return deny(`the commit identity is ${GORDON.name} <${GORDON.email}> (D-186)`);
    }
    if (pos.some((t) => HOOKS_OR_INCLUDE.test(t)) && (pos.length > 1 || unset)) return deny('changing git hooks, aliases, push behaviour or included configuration');
  }
  return null;
}

const PUSH_VALUE_FLAGS = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
const PUSH_KNOWN_FLAGS = new Set([
  '--set-upstream', '--verbose', '--quiet', '--dry-run', '--porcelain', '--progress', '--no-progress', '--atomic',
  '--no-atomic', '--signed', '--no-signed', '--recurse-submodules', '--no-recurse-submodules', '--thin', '--no-thin',
  '--ipv4', '--ipv6', '--follow-tags', '--no-follow-tags', '--force-if-includes', '--no-force-if-includes',
  '--no-force-with-lease', '--verify',
]);
const PLAIN_REF = /^[A-Za-z0-9._/-]+$/;
// Every long option of git push, so an abbreviation (`--mir`, `--pru`) is read as the option git will use.
const PUSH_LONG = ['--force', '--force-with-lease', '--force-if-includes', '--no-force-if-includes', '--no-force-with-lease', '--delete',
  '--all', '--branches', '--mirror', '--tags', '--prune', '--receive-pack', '--exec', '--repo', '--set-upstream', '--verbose',
  '--quiet', '--dry-run', '--porcelain', '--progress', '--no-progress', '--atomic', '--no-atomic', '--signed', '--no-signed',
  '--recurse-submodules', '--no-recurse-submodules', '--thin', '--no-thin', '--ipv4', '--ipv6', '--follow-tags',
  '--no-follow-tags', '--verify', '--no-verify', '--push-option'];
const expandPush = (n) => {
  if (PUSH_LONG.includes(n)) return n;
  const c = PUSH_LONG.filter((o) => o.startsWith(n));
  if (c.length === 1) return c[0];
  if (c.some((o) => ['--mirror', '--prune', '--delete', '--force', '--receive-pack', '--exec', '--repo', '--all', '--tags'].includes(o))) return '--ambiguous-dangerous';
  return n;
};

// Returns a decision, FREE (a push the guard understands), or null.
export function pushDecision(args, currentBranch, branchKnown = true, checkRemote = true) {
  let force = false, lease = false, del = false, all = false, mirror = false, tags = false, prune = false, odd = false, exec = false;
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    if (isRedirect(t)) { if (/^\d*(>>?|<|&>)$/.test(t)) i++; continue; }
    if (t === '--') { pos.push(...args.slice(i + 1)); break; }
    if (t.startsWith('--')) {
      const name = expandPush(t.split('=')[0]);
      if (name === '--ambiguous-dangerous') { odd = true; continue; }
      if (name === '--force') force = true;
      else if (name === '--force-with-lease') lease = true;
      else if (name === '--delete') del = true;
      else if (name === '--all' || name === '--branches') all = true;
      else if (name === '--mirror') mirror = true;
      else if (name === '--tags') tags = true;
      else if (name === '--prune') prune = true;
      else if (name === '--receive-pack' || name === '--exec') { exec = true; if (!t.includes('=')) i++; }
      else if (name === '--repo') { odd = true; if (!t.includes('=')) i++; }
      else if (PUSH_VALUE_FLAGS.has(name)) { if (!t.includes('=')) i++; }
      else if (!PUSH_KNOWN_FLAGS.has(name)) odd = true;
      continue;
    }
    if (/^-[a-zA-Z0-9]+$/.test(t)) {
      if (t === '-o') { i++; continue; }
      for (const ch of t.slice(1)) {
        if (ch === 'f') force = true;
        else if (ch === 'd') del = true;
        else if (!'uvqn46'.includes(ch)) odd = true;
      }
      continue;
    }
    pos.push(t);
  }
  if (mirror) return deny('git push --mirror can overwrite or delete every branch');
  if (prune) return deny('git push --prune can delete main or develop on the remote');
  const found = [];
  if (exec) found.push(ask('git push --receive-pack/--exec runs a program'));
  if (all) found.push(ask('pushing every local branch'));
  if (tags) found.push(ask('pushing all tags (tags can start release workflows)'));
  if (odd) found.push(ask('a git push option the guard does not know'));
  if (checkRemote && pos[0] !== undefined && pos[0] !== 'origin') found.push(ask(`pushing to a remote other than origin (${pos[0]})`));

  const here = () => (branchKnown ? currentBranch() : null);
  const refspecs = pos.slice(1);
  const targets = [];
  if (refspecs.length === 0) {
    if (!all && !tags) targets.push({ plus: false, isDel: del, dst: here() });
  } else {
    for (const r of refspecs) {
      if (r.includes('*')) { found.push(ask('a wildcard refspec')); continue; }
      const plus = r.startsWith('+');
      const body = plus ? r.slice(1) : r;
      if (body === ':') { found.push(plus ? deny('force-pushing every matching branch, main and develop included') : ask('pushing every matching branch')); continue; }
      const colon = body.lastIndexOf(':');
      let dst = colon >= 0 ? body.slice(colon + 1) : body;
      const isDel = del || colon === 0;
      if (/^(head|@)$/i.test(dst)) dst = here();
      if (dst !== null && !PLAIN_REF.test(dst)) { found.push(ask(`a push target the guard cannot read (${dst})`)); continue; }
      if (dst) dst = dst.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
      if (dst && /^(refs\/(?!heads\/)|tags\/|remotes\/)/.test(dst)) { found.push(ask(`pushing ${dst}: not a branch (tags can start release workflows)`)); continue; }
      if (dst) dst = dst.replace(/^refs\/heads\//, '').replace(/^heads\//, '');
      targets.push({ plus, isDel, dst });
    }
  }
  for (const { plus, isDel, dst } of targets) {
    if (!dst) { found.push(ask('a push whose target branch the guard cannot tell (name it: `git push origin feat/x`)')); continue; }
    const prot = PROTECTED.has(dst.toLowerCase());
    if (isDel) { found.push(prot ? deny(`deleting ${dst} on the remote`) : ask(`deleting the remote branch ${dst}`)); continue; }
    if (force || plus) {
      found.push(prot
        ? deny(`force-pushing ${dst} without a lease: use --force-with-lease=refs/heads/${dst}:<expected sha>, which Gordon can approve`)
        : ask(`force-pushing ${dst} without a lease (--force-with-lease needs no approval on a feature branch)`));
      continue;
    }
    if (prot) found.push(ask(lease ? `force-pushing ${dst} (with a lease)` : `pushing straight to ${dst} (D-051: normally through a PR)`));
  }
  return found.find((d) => d.decision === 'deny') ?? found[0] ?? FREE;
}

// git configuration keys that make git run a command, change where it pushes, or change who commits.
const DANGEROUS_CONFIG = /^(core\.(hookspath|pager|editor|sshcommand|fsmonitor|askpass|gitproxy|worktree)|sequence\.editor|diff\.external|diff\..+\.(textconv|command)|merge\..+\.driver|filter\..+\.(clean|smudge|process)|gpg\..*program|credential\..*|include\.path|includeif\..+|alias\..+|remote\..+\.(url|pushurl|mirror|push|receivepack|uploadpack|proxy)|url\..+\.(insteadof|pushinsteadof)|push\.default|pager\..+|interactive\.difffilter|uploadpack\..*|protocol\..*|http\..*proxy)$/i;
const MSG_FLAGS = new Set(['-m', '--message', '-F', '--file', '--body', '-b', '--title', '-t', '--body-file', '--notes', '--trailer']);
const COVERS_CLAUDE = (a) => /\.claude/i.test(a) || a === '.' || a === './' || a === ':/' || a.startsWith(':(') || /^\.?[*?[]/.test(a) || /^\.c[*?[]/i.test(a);

// A computed argument outside a message value: the guard cannot know what the shell will pass.
function computedArg(entry) {
  return entry.argDyn.some((d, i) => d && !MSG_FLAGS.has(entry.args[i - 1]) && !/^--(message|body|title|trailer|notes)=/.test(entry.args[i]));
}

function claudeDirtyAt(cwd) {
  const r = spawnSync('git', ['status', '--porcelain', '--', ':/.claude'], { cwd, encoding: 'utf8' }); // :/ = repository top
  return r.status === 0 && r.stdout.trim() !== '';
}

// git accepts any unique prefix of a long option: `--exe` is `--exec`. `min` is the shortest prefix treated as it.
const longOpt = (t, full, min) => { if (!t.startsWith('--')) return false; const n = t.split('=')[0]; return n.length >= min && full.startsWith(n); };
// Files git must never write through --output: .git/, git and shell configuration, anything outside the repository.
const DANGEROUS_OUTPUT = (p) => {
  const n = norm(p);
  return n === '' || n.startsWith('/') || n.startsWith('~') || n.startsWith('$') || /(^|\/)\.\.(\/|$)/.test(n) || /(^|\/)\.git(\/|$)/.test(n)
    || /(^|\/)\.(gitconfig|gitmodules|gitattributes|bashrc|bash_profile|bash_login|zshrc|zprofile|zshenv|zlogin|zlogout|profile|npmrc|netrc)$/.test(n) || TOUCHES_GUARDRAIL(p);
};

const dd0 = (args) => args.indexOf('--');
// Redirect targets no command may write: .git/, git and shell configuration files (temporary files stay fine).
const DANGEROUS_REDIRECT = (p) => {
  const n = norm(p);
  return /(^|\/)\.git(\/|$)/.test(n) || /(^|\/)\.(gitconfig|gitmodules|gitattributes|bashrc|bash_profile|bash_login|zshrc|zprofile|zshenv|zlogin|zlogout|profile|npmrc|netrc)$/.test(n) || /(^|\/)\.config\/git\//.test(n);
};

export function gitDecision(entry, git, ctx) {
  const { sub, rest } = git;
  for (const e of entry.env) {
    if (/^GIT_CONFIG_(GLOBAL|SYSTEM)=/.test(e)) return deny('pointing git at another configuration file (D-186)');
    if (/^(HOME|XDG_CONFIG_HOME|GIT_DIR|GIT_WORK_TREE|GIT_SSH|GIT_SSH_COMMAND|GIT_ASKPASS|GIT_EXEC_PATH|GIT_PAGER|GIT_EDITOR|GIT_SEQUENCE_EDITOR)=/.test(e)) return ask('git with an environment that changes its configuration or runs a program');
  }
  for (const [opt, val] of git.global) {
    const key = val.split('=')[0];
    if ((opt === '-c' || opt === '--config-env') && !IDENTITY_KEY.test(key) && DANGEROUS_CONFIG.test(key)) return deny(`git -c ${key} runs a program, moves where git pushes or changes hooks`);
  }
  const id = identityDecision(entry, git);
  if (id) return id;
  if (git.global.some(([o]) => o === '-c' || o === '--config-env')) return ask('git with -c configuration the guard does not approve by itself');
  if (entry.programDyn) return ask('git run through a computed program name');
  if (['filter-branch', 'filter-repo', 'replace'].includes(sub) || (sub === 'reflog' && rest[0] === 'expire')) return deny('rewriting history');
  if (sub === 'credential' || /^credential-/.test(sub)) return deny('reading git credentials (the GitHub token)');
  if (['commit', 'merge', 'cherry-pick', 'rebase', 'revert', 'am', 'pull'].includes(sub) && rest.some((t) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(t) && sub === 'commit')) return deny('git commit -n skips hooks');
  if (sub === 'rebase' && rest.some((t) => /^-x/.test(t) || /^-[a-zA-Z]*x/.test(t) || longOpt(t, '--exec', 4))) return ask('git rebase --exec runs a shell command for every commit');
  if (rest.some((t) => longOpt(t, '--upload-pack', 3) || longOpt(t, '--receive-pack', 5) || (sub !== 'push' && longOpt(t, '--exec', 4)))) {
    return ask('a git option that runs a program on the remote side');
  }
  if (sub === 'diff') {
    if (rest.some((t) => longOpt(t, '--no-index', 6))) return ask('git diff --no-index can read any file on the machine');
    // git switches to --no-index by itself when a path lies outside the repository.
    const paths = dd0(rest) >= 0 ? rest.slice(dd0(rest) + 1) : rest.filter((t) => !t.startsWith('-'));
    if (paths.some((p) => /^[/~$]/.test(p) || /(^|\/)\.\.(\/|$)/.test(p))) return ask('git diff with a path outside the repository can read any file');
    if (ctx.moves || git.global.some(([o]) => ['-C', '--git-dir', '--work-tree'].includes(o))) return ask('git diff in another directory can read any file');
  }
  // --output writes a file: never into .git/, a git or shell configuration file, or outside the repository.
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i];
    if (!(longOpt(t, '--output', 6) || longOpt(t, '--output-directory', 9) || (sub === 'format-patch' && t === '-o'))) continue;
    const target = t.includes('=') ? t.slice(t.indexOf('=') + 1) : rest[i + 1] ?? '';
    if (DANGEROUS_OUTPUT(target)) return deny(`git --output into ${target}: .git/, configuration files and paths outside the repository are off limits`);
    return ask('git writing its output to a file');
  }
  if ((sub === 'bisect' && rest[0] === 'run') || (sub === 'submodule' && rest.includes('foreach')) || (sub === 'difftool' && rest.some((t) => /^(-x|--extcmd)(=|$)/.test(t))) || (sub === 'grep' && rest.some((t) => /^(-O|--open-files-in-pager)/.test(t)))) {
    return ask('a git command that runs another program');
  }
  if (sub === 'remote') {
    const pos = rest.filter((t) => !t.startsWith('-'));
    if (['set-url', 'rename', 'remove', 'rm'].includes(pos[0]) && pos[1] === 'origin') return deny('changing the origin remote (pushes would go elsewhere)');
    if (['set-url', 'rename', 'remove', 'rm', 'add', 'set-head', 'prune'].includes(pos[0])) return ask('changing git remotes');
  }
  if (sub === 'config') {
    if (rest.some((t) => ['--remove-section', '--rename-section', 'remove-section', 'rename-section'].includes(t))) return deny('removing or renaming a git configuration section');
    const pos = rest.filter((t) => !t.startsWith('-') && !isRedirect(t));
    const keyAt = ['set', 'unset'].includes(pos[0]) ? 1 : 0;
    const key = pos[keyAt] ?? '';
    const writes = pos.length > keyAt + 1 || pos[0] === 'unset' || rest.some((t) => /^--(unset|unset-all|add|replace-all|edit)$/.test(t));
    if (writes && DANGEROUS_CONFIG.test(key)) return deny(`setting ${key}: it runs a program, moves where git pushes or changes hooks`);
  }
  // Commands that rewrite files in the working tree: never onto the guardrails. git itself says which files a
  // checkout or restore would replace (`git diff --name-only [<rev>] -- <pathspecs>`), so pathspec magic, globs and
  // `.//` spellings cannot hide them.
  const dd = rest.indexOf('--');
  const positional = rest.filter((t, i) => !t.startsWith('-') && (dd < 0 || i !== dd));
  const treeWriter = ['checkout', 'restore', 'switch', 'stash', 'reset'].includes(sub)
    && !(sub === 'stash' && ['list', 'show'].includes(rest[0]));
  // The checks below read the repository from the session's directory: a line that moves elsewhere gets a prompt.
  if (treeWriter && (ctx.moves || git.global.some(([o]) => ['-C', '--git-dir', '--work-tree'].includes(o)))) {
    return ask('a checkout, restore, switch, stash or reset run in another directory');
  }
  const forced = (t) => /^-[a-zA-Z]*f/.test(t) || longOpt(t, '--force', 3);
  if (sub === 'checkout' || sub === 'restore') {
    if (rest.some((t) => /\.claude/i.test(t))) return deny('checking out or restoring the guardrail files (D-169)');
    if (rest.some((t) => longOpt(t, '--pathspec-from-file', 11))) return ask('a checkout or restore with pathspecs from a file');
    const before = dd >= 0 ? rest.slice(0, dd) : rest;
    let rev = null;
    let paths = [];
    if (sub === 'restore') {
      for (let i = 0; i < before.length; i++) {
        const t = before[i];
        const m = /^-[a-zA-Z0-9]*?s(.*)$/.exec(t); // -s, -Ws, -qsdevelop: s takes the rest of the word or the next one
        if (m && !t.startsWith('--')) { rev = m[1] !== '' ? m[1] : before[i + 1] ?? ''; if (m[1] === '') i++; continue; }
        if (longOpt(t, '--source', 4)) { rev = t.includes('=') ? t.slice(t.indexOf('=') + 1) : before[++i] ?? ''; continue; }
        if (!t.startsWith('-') && dd < 0) paths.push(t);
      }
      if (dd >= 0) paths = rest.slice(dd + 1);
    } else {
      const creates = before.some((t) => /^-[a-zA-Z]*[bBt]/.test(t) || longOpt(t, '--orphan', 4) || longOpt(t, '--track', 4) || longOpt(t, '--detach', 4));
      const pos = before.filter((t) => !t.startsWith('-'));
      if (dd >= 0) { rev = pos[0] ?? null; paths = rest.slice(dd + 1); }
      else if (!creates && pos.length > 0) {
        // git's own rule: the first word is a source when it names a commit or a tree, otherwise every word is a path.
        if (before.includes('-') || pos[0].includes('...')) return ask('a checkout from the previous branch or a merge base, which the guard does not resolve');
        if (ctx.isRev(pos[0]) || ctx.revTree(pos[0]) !== null) { rev = pos[0]; paths = pos.slice(1); } else paths = pos;
      }
    }
    if (rev !== null && (rev === '' || rev.startsWith('-'))) return deny('a checkout or restore with a source that starts with "-"');
    if (paths.length > 0) {
      const tree = rev === null ? null : ctx.revTree(rev);
      if (rev !== null && tree === null) return ask(`a checkout or restore from ${rev}, which the guard could not resolve to one tree`);
      const changed = ctx.diffNames(tree, paths);
      if (changed === null) return ask('a checkout or restore whose files the guard could not list');
      if (changed.some((f) => TOUCHES_GUARDRAIL(f))) return deny('a checkout or restore that would replace the guardrail files (D-169)');
    }
    if (sub === 'checkout' && before.some(forced) && ctx.claudeDirty()) return deny('a forced checkout would undo Gordon’s uncommitted guardrail edits (D-169)');
  }
  if (sub === 'switch' && rest.some((t) => forced(t) || longOpt(t, '--discard-changes', 4)) && ctx.claudeDirty()) {
    return deny('a forced switch would undo Gordon’s uncommitted guardrail edits (D-169)');
  }
  if (sub === 'stash' && !['list', 'show', 'apply', 'pop', 'branch', 'drop', 'clear', 'create', 'store'].includes(rest[0]) && ctx.claudeDirty()) {
    return deny('stashing would undo Gordon’s uncommitted guardrail edits (D-169)');
  }
  if (sub === 'reset' && rest.some((t) => longOpt(t, '--hard', 4) || longOpt(t, '--merge', 4) || longOpt(t, '--keep', 4))) {
    if (positional.length > 0) return ask('git reset --hard to another commit (it can bring back older guardrail files)');
    if (ctx.claudeDirty()) return deny('git reset --hard would undo Gordon’s uncommitted guardrail edits (D-169)');
  }
  if ((sub === 'apply' || sub === 'am') && !rest.some((t) => /^--(check|stat|numstat|summary)$/.test(t))) return ask('applying a patch (it can change any file, the guardrails included)');
  if (computedArg(entry) && sub !== 'push') return ask('a git command with values the shell computes');
  return null;
}

// The original whole-line push scan, kept as a backstop: it reads `git … push` anywhere in the line, also inside
// quoted strings handed to other programs.
const LEGACY_PUSH = /\bgit['")`]*((?:\s+-[Cc]\s+\S+)*)\s+push\b([^;&|\n]*)/g;
const clean = (t) => t.replace(/^['"(]+|['")`]+$/g, '');
function legacyPushDecision(cmd, currentBranch) {
  const switches = /\bgit\s+(switch|checkout)\b/.test(cmd);
  let worst = null;
  for (const m of cmd.matchAll(LEGACY_PUSH)) {
    const toks = m[2].trim().split(/\s+/).map(clean).filter(Boolean);
    const d = pushDecision(toks, currentBranch, !switches, false);
    if (d === FREE) continue;
    if (d.decision === 'deny') return d;
    worst = worst ?? d;
  }
  return worst;
}

// ---------------------------------------------------------------------------------------------------------------
// gh

const GH_SETTINGS = /(environments|branches\/[^\s/]+\/(protection|rename)|rulesets|actions\/(secrets|permissions|variables|runners)|dependabot\/secrets|codespaces\/secrets|\/hooks\b|collaborators|\/keys\b|\/invitations\b|\/pages\b|\/deployments\b|pending_deployments|tags\/protection|\/transfer\b)/;
const GH_REPO_ROOT = /^(repos\/[^/]+\/[^/]+|repositories\/\d+)\/?$/;
const GH_PROTECTED_REF = /git\/refs\/heads\/(main|develop)\b/i;
const GH_COMMENT = /^repos\/(\{owner\}\/\{repo\}|Gilles00\/veryheard)\/((pulls|issues)\/\d+\/comments|pulls\/\d+\/reviews|pulls\/\d+\/comments\/\d+\/replies|pulls\/comments\/\d+\/replies|(issues|pulls)\/comments\/\d+\/reactions|issues\/\d+\/reactions)$/;
const GQL_NEVER = /\b(deleteRef|updateRefs?|(create|update|delete)BranchProtectionRule|(create|update|delete)RepositoryRuleset|updateRepository|archiveRepository|unarchiveRepository|deleteRepository|transferRepository|(create|update|delete)Environment|(add|remove|update)(Collaborator|DeployKey)|createDeployment|approveDeployments)\b/;
const API_VALUE_SHORT = new Set(['X', 'f', 'F', 'H', 'q', 't', 'p']);
const API_VALUE_LONG = new Set(['--method', '--field', '--raw-field', '--header', '--jq', '--template', '--input', '--hostname', '--cache', '--preview']);
const API_BOOL_LONG = new Set(['--include', '--paginate', '--silent', '--verbose', '--slurp']);

// Returns a decision, FREE (a read or a reply the guard understands), or null.
export function ghApiDecision(args, dynamic = false) {
  let method = null, fields = false, input = false, fileField = false, odd = dynamic, endpoint = null, host = false;
  const values = [];
  const take = (name, v) => {
    if (name === '-X' || name === '--method') method = String(v ?? '').toUpperCase();
    else if (['-f', '-F', '--field', '--raw-field'].includes(name)) {
      fields = true;
      values.push(v ?? '');
      if ((name === '-F' || name === '--field') && /=@/.test(v ?? '')) fileField = true;
    } else if (name === '--input') input = true;
    else if (name === '--hostname') host = true;
  };
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    if (isRedirect(t)) { if (/^\d*(>>?|<|&>)$/.test(t)) i++; continue; }
    if (t.startsWith('--')) {
      const eq = t.indexOf('=');
      const name = eq > 0 ? t.slice(0, eq) : t;
      if (API_VALUE_LONG.has(name)) take(name, eq > 0 ? t.slice(eq + 1) : args[++i]);
      else if (!API_BOOL_LONG.has(name)) odd = true;
      continue;
    }
    if (t.startsWith('-') && t.length > 1) {
      // Short flags combine like gh reads them: `-iXDELETE` is -i, then -X DELETE.
      for (let k = 1; k < t.length; k++) {
        const ch = t[k];
        if (ch === 'i') continue;
        if (API_VALUE_SHORT.has(ch)) { const rest = t.slice(k + 1); take(`-${ch}`, rest !== '' ? rest : args[++i]); break; }
        odd = true;
        break;
      }
      continue;
    }
    if (endpoint === null) endpoint = t; else odd = true;
  }
  if (!method) method = fields || input ? 'POST' : 'GET';
  const rawEp = String(endpoint ?? '');
  let ep = rawEp.replace(/^https?:\/\/[^/]+\//, '').replace(/^\//, '').split('?')[0];
  try { ep = decodeURIComponent(ep); } catch { odd = true; }
  const external = /^https?:\/\//i.test(rawEp) || host;

  if (ep === 'graphql') {
    const query = values.join(' ');
    if (GQL_NEVER.test(query)) return deny('changing GitHub settings, refs, deployments or the repository through GraphQL');
    if (input || fileField || odd || external) return ask('a GraphQL call the guard cannot read');
    return /\bmutation\b/i.test(query) ? ask('a GraphQL mutation') : FREE;
  }
  if (method !== 'GET' && method !== 'HEAD') {
    if (GH_SETTINGS.test(ep)) return deny('changing GitHub settings, secrets, access or deployments through the API');
    if (GH_REPO_ROOT.test(ep)) return deny('changing, renaming, archiving, making public or deleting the repository through the API');
    if (GH_PROTECTED_REF.test(ep)) return deny('moving or deleting main or develop through the API');
    if (/actions\/workflows\/[^/]*deploy[^/]*\/dispatches/i.test(ep)) return deny('dispatching the deploy workflow: deploys start only from a merge (D-055, D-188)');
  }
  if (external) return ask('a gh api call to another host');
  if (fileField || input) return ask('a gh api call that sends a local file');
  if (method === 'GET' || method === 'HEAD') return odd ? ask('a gh api call the guard cannot read') : FREE;
  if (/\/reviews$/.test(ep) && values.some((v) => /^event=(APPROVE|REQUEST_CHANGES)$/i.test(v))) return ask('approving or rejecting a pull request under Gordon’s account');
  if (method === 'POST' && GH_COMMENT.test(ep) && !odd) return FREE;
  return ask(`a ${method} through the GitHub API`);
}

// The original whole-line gh api scan, kept as a backstop.
const LEGACY_GH_SETTINGS = /(environments|branches\/[^\s/]+\/protection|rulesets|actions\/(secrets|permissions|variables)|dependabot\/secrets|codespaces\/secrets|\/hooks\b|collaborators|\/keys\b|\/invitations\b|\/pages\b)/;
const LEGACY_GH_COMMENT = /(pulls|issues)\/\d+\/(comments|reviews)\b|pulls\/comments\/\d+\/replies\b|\/reactions\b/;
function legacyGhApiDecision(cmd) {
  for (const m of cmd.matchAll(/\bgh\s+api\b([^;&|\n]*)/g)) {
    const args = m[1];
    const explicit = /(?:^|\s)(?:-X|--method)[\s=]*['"]?([A-Za-z]+)/.exec(args);
    let method = explicit ? explicit[1].toUpperCase()
      : /(?:^|\s)(-f|-F|--field|--raw-field|--input)\b/.test(args) ? 'POST' : 'GET';
    if (/(^|\s)['"]?graphql\b/.test(args)) method = /\bmutation\b/i.test(args) ? 'POST' : 'GET';
    if (method === 'GET' || method === 'HEAD') continue;
    if (LEGACY_GH_SETTINGS.test(args)) return deny('changing GitHub settings, secrets or access through the API');
    if (method === 'POST' && LEGACY_GH_COMMENT.test(args)) continue;
    return ask(`a ${method} through the GitHub API`);
  }
  return null;
}

function shortFlags(tokens) {
  const flags = new Set();
  for (const t of tokens) {
    if (t.startsWith('--')) flags.add(t.split('=')[0]);
    else if (/^-[a-zA-Z]{2,}$/.test(t)) for (const ch of t.slice(1)) flags.add(`-${ch}`);
    else if (t.startsWith('-')) flags.add(t.split('=')[0]);
  }
  return flags;
}

function ghDecision(entry) {
  const args = [];
  for (let i = 0; i < entry.args.length; i++) {
    const t = entry.args[i];
    if (t === '-R' || t === '--repo') { i++; continue; }
    if (/^(-R.|--repo=)/.test(t)) continue;
    args.push(t);
  }
  const group = args[0] ?? '';
  const rest = args.slice(1);
  if (entry.programDyn) return ask('gh run through a computed program name');
  if (group !== 'api' && computedArg(entry)) return ask('a gh command with values the shell computes');
  const sub = rest.find((t) => !t.startsWith('-')) ?? '';
  const flags = shortFlags(rest);
  switch (group) {
    case 'api': return ghApiDecision(rest, entry.dynamic);
    case 'secret': return deny('GitHub secrets are set by Gordon (D-055)');
    case 'auth':
      if (['token', 'logout', 'refresh', 'login', 'setup-git', 'git-credential', 'switch'].includes(sub)) return deny('GitHub credentials');
      if (sub === 'status' && (flags.has('-t') || flags.has('--show-token'))) return deny('printing the GitHub token');
      return null;
    case 'ruleset': return ['list', 'view', 'check', ''].includes(sub) ? null : deny('changing branch rules');
    case 'config':
      if (rest.some((t) => /oauth_token|token/i.test(t))) return deny('reading the GitHub token from gh config');
      return sub === 'set' ? ask('changing gh configuration') : null;
    case 'repo':
      if (['delete', 'rename', 'archive', 'unarchive', 'deploy-key'].includes(sub)) return deny('deleting, renaming or archiving the repository, or changing its deploy keys');
      if (sub === 'edit' && (flags.has('--visibility') || flags.has('--accept-visibility-change-consequences'))) return deny('changing the repository’s visibility');
      if (['edit', 'create', 'fork', 'deploy-key', 'sync'].includes(sub)) return ask('changing repository settings or creating a repository');
      return null;
    case 'pr':
      if (sub === 'merge') return ask('merging a pull request (D-051: Gordon approves every merge)');
      if (sub === 'close' && (flags.has('-d') || flags.has('--delete-branch'))) return ask('closing a pull request and deleting its branch');
      if (sub === 'review' && (flags.has('-a') || flags.has('--approve') || flags.has('-r') || flags.has('--request-changes'))) return ask('approving or rejecting a pull request under Gordon’s account');
      if (['delete', 'transfer'].includes(sub)) return ask('deleting or transferring a pull request');
      return null;
    case 'issue': return ['delete', 'transfer'].includes(sub) ? ask('deleting or transferring an issue') : null;
    case 'run':
      if (sub === 'rerun') return ask('re-running a workflow run (a `ci` run on develop or main includes the deploy jobs, D-055)');
      if (sub === 'delete') return ask('deleting a workflow run');
      return null;
    case 'workflow':
      if (sub === 'run' && rest.some((t) => /^deploy(\.ya?ml)?$/i.test(t) || /(^|\/)deploy\.ya?ml$/i.test(t))) return deny('dispatching the deploy workflow: deploys start only from a merge (D-055, D-188)');
      return ['run', 'enable', 'disable'].includes(sub) ? ask('running a workflow or switching one on or off (deploys are CI’s, D-055)') : null;
    case 'release': return ['create', 'edit', 'delete', 'upload', 'delete-asset'].includes(sub) ? ask('changing a release') : null;
    case 'variable': return ['set', 'delete'].includes(sub) ? ask('changing a GitHub Actions variable') : null;
    case 'cache': return sub === 'delete' ? ask('deleting Actions caches') : null;
    case 'gist': return ['create', 'edit', 'delete'].includes(sub) ? ask('changing a gist') : null;
    case 'extension': return ['install', 'upgrade', 'exec'].includes(sub) ? ask('installing or running a gh extension') : null;
    default: return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Vercel CLI: only read-only subcommands. A bare `vercel` deploys a preview; `vercel pull` downloads secrets.

const VERCEL_READ = new Set(['ls', 'list', 'logs', 'inspect', 'whoami', 'help', 'link', '--version', '-v', '--help', '-h']);
const VERCEL_NAME = /^(vercel|vc)(@[\w.^~<>=-]+)?$/;
// Global flags that take a value: skip the value so `vercel --scope team list` reads `list` as the subcommand.
const VERCEL_VALUE_FLAGS = new Set(['--scope', '-S', '--team', '-T', '--cwd', '--local-config', '-A', '--global-config', '-Q']);
const vercelSub = (args) => {
  // A token on the command line is a credential in shell history; agents use the CLI's own login.
  if (args.some((a) => /^(--token|-t)(=|$)/.test(a))) return 'vercel --token: a Vercel token on the command line ends up in shell history (D-211)';
  let sub;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (VERCEL_VALUE_FLAGS.has(a)) { i++; continue; }
    if (!a.startsWith('-') || VERCEL_READ.has(a)) { sub = a; break; }
  }
  return !sub || !VERCEL_READ.has(sub) ? `vercel ${sub ?? '(deploy)'}: a Vercel deploy, promotion, env or settings change (D-211)` : null;
};

// Backstop on the raw line: the CLI followed by a subcommand that deploys, changes settings or downloads secrets.
// The tokenised check (vercelEntry) catches every other form, including a bare `vercel` and `vc`.
export function vercelViolation(cmd) {
  const m = /(?:^|[\s;&|(`$])(?:[\w.~${}\/-]*\/)?vercel(?:@[\w.^~-]+)?\s+(deploy|redeploy|promote|rollback|pull|env|alias|remove|rm|domains|dns|certs|secrets|projects?|teams|switch|integration|git|build|--prod|--yes)\b/.exec(cmd);
  return m ? `vercel ${m[1]}: a Vercel deploy, promotion, env or settings change (D-211)` : null;
}

function vercelEntry(entry) {
  if (VERCEL_NAME.test(entry.program)) return vercelSub(entry.args);
  if (entry.program === 'node' && entry.args.some((a) => VERCEL_NAME.test(base(a)) || /(^|\/)vercel\//.test(a))) {
    return 'running the Vercel CLI through node (D-211)';
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Guardrail files: only reading them through Bash is allowed.

// Any argument naming .claude (any case, any spelling of the path) except the editable agents/ and worktrees/.
const norm = (p, lower = true) => (lower ? String(p).toLowerCase() : String(p)).replace(/\/+/g, '/').replace(/\/(\.\/)+/g, '/').replace(/^(\.\/)+/, '');
const GUARDRAIL_PATHS = ['.claude', '.claude/settings.json', '.claude/settings.local.json', '.claude/hooks', '.claude/hooks/guard.mjs', '.claude/hooks/guard.test.mjs', '.agents', '.codex', '.opencode', 'opencode.json', 'opencode.jsonc'];
// The folders that are guardrails all the way down (.claude/agents/ and .claude/worktrees/ excepted), with what each
// holds: under dotglob, GLOB_DOTS or a zsh `(D)` qualifier a `*` also matches dot folders (`*/hooks.json(D)`).
const GUARDRAIL_DIRS = {
  '.claude': ['hooks', 'settings.json', 'settings.local.json'], '.agents': ['guard'],
  '.codex': ['agents', 'config.toml', 'hooks', 'hooks.json', 'rules'], '.opencode': ['agents', 'plugins'],
};
// The Codex and OpenCode guardrails (D-212): the adapters, their configuration and their rules.
const AGENT_GUARDRAIL = /(^|\/)(\.agents|\.codex|\.opencode)(\/|$)|(^|\/)opencode\.jsonc?$/;
const reEsc = (c) => c.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
const validRe = (s) => {
  try {
    new RegExp(s);
    return true;
  } catch {
    return false;
  }
};
// A shell glob as the body of a regular expression. `*` and `?` stay within one segment; a bracket expression is one
// character, read as the shell reads it (`[!x]` and `[^x]` negate, a `]` first is a member: `[]a]`). One it cannot
// read exactly (a POSIX class such as `[[:alpha:]]`, a reversed range such as `[t-e]`) is any character, which errs
// towards the guardrail. A `[` with no closing `]` is a plain character, as in the shell, so inline code such as
// `jq '.[] | .name'` or `node -e "['a','t-e']"` is not read as a path.
// Stars with groups between them that can match nothing (`*(|)*(|)…`) make the regex engine backtrack for minutes.
// No real glob holds more than a few groups, so past MAX_GROUPS each group is read as `*`, which errs towards the
// guardrail. A run of stars is read as one.
const MAX_GROUPS = 4;
function globBody(g, many = (g.match(/\(/g)?.length ?? 0) > MAX_GROUPS) {
  const lastClose = g.lastIndexOf(']');
  let out = '';
  const star = () => { if (!out.endsWith('[^/]*')) out += '[^/]*'; };
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') star();
    else if (c === '?') out += '[^/]';
    else if (c === '(') {
      // A zsh glob group: `(a|b)` is either word, `(#i)` and other glob flags (EXTENDED_GLOB) may change how the rest
      // of the segment matches, and a group that ends the word holds qualifiers (`*(.)`), which only filter matches.
      let j = i;
      for (let depth = 0; j < g.length; j++) if (g[j] === '(') depth++; else if (g[j] === ')' && --depth === 0) break;
      charge(j - i);
      if (j >= g.length) {
        out += '\\(';
        continue;
      }
      if (many) {
        star();
        i = j;
        continue;
      }
      const inside = g.slice(i + 1, j);
      const alts = [];
      for (let k = 0, depth = 0, from = 0; k <= inside.length; k++) {
        if (k === inside.length || (inside[k] === '|' && depth === 0)) { alts.push(inside.slice(from, k)); from = k + 1; }
        else if (inside[k] === '(') depth++;
        else if (inside[k] === ')') depth--;
      }
      if (inside.startsWith('#')) {
        out += '[^/]*';
        const slash = g.indexOf('/', j);
        j = (slash < 0 ? g.length : slash) - 1;
      } else if (alts.length > 1) out += `(?:${alts.map((a) => globBody(a, false)).join('|')})`;
      else if (j < g.length - 1) out += `(?:${globBody(inside, false)})`;
      i = j;
    } else if (c !== '[') out += reEsc(c);
    else {
      let j = i + 1;
      const negate = g[j] === '!' || g[j] === '^';
      if (negate) j++;
      const first = j;
      if (lastClose <= first) { // no `]` can close it: a plain character
        out += '\\[';
        continue;
      }
      let members = '';
      let exact = true;
      for (; j < g.length && !(g[j] === ']' && j > first); j++) {
        const kind = g[j] === '[' && /[:=.]/.test(g[j + 1] ?? '') ? g[j + 1] : '';
        const named = kind ? g.indexOf(`${kind}]`, j + 2) : -1;
        if (kind && named === -1) charge(g.length - j); // the search for its end read the rest of the word
        if (named !== -1) {
          exact = false; // [:alpha:], [=a=], [.a.]
          j = named + 1;
        } else members += g[j] === '-' && j > first && g[j + 1] !== ']' ? '-' : reEsc(g[j]);
      }
      charge(j - i);
      if (j >= g.length) {
        out += '\\[';
        continue;
      }
      const cls = `[${negate ? '^/' : ''}${members}]`;
      out += exact && validRe(cls) ? cls : '[^/]';
      i = j;
    }
  }
  return out;
}
// A zsh glob qualifier group holding D (`*(D)`, `*(#qD.)`) turns GLOB_DOTS on for its pattern: `*` then matches dot
// files and folders too. Read on the word as typed: a lower-case `d` is another qualifier.
// Qualifier groups end the word (`*(D)`, `hooks(/D)`, `*(e:a/b:D)`, `*(#q.)(#qD)`) and may hold a `/`, so they come
// off the word before it is split into segments. A bare group holding `|` or a group is a pattern, a `(#q…)` group is
// qualifiers whatever its code holds (`(#qe:(true):D)`), and a group holding whitespace or after it is prose
// (`… (Deps)`). `tokenize` marks qualifiers it splits off their word (`*(e:'x':D)`). Returns the word without them and
// whether they hold a D. One pass from the end, so a crafted word costs no more than its length.
function quals(a) {
  const w = String(a);
  let end = w.length;
  let dots = false;
  while (w[end - 1] === ')') {
    let o = end - 1;
    for (let depth = 0; o >= 0; o--) if (w[o] === ')') depth++; else if (w[o] === '(' && --depth === 0) break;
    const q = o < 1 ? ')' : w.slice(o + 1, end - 1);
    if ((!q.startsWith('#q') && /[|()]/.test(q)) || /\s/.test(q) || /\s/.test(w[o - 1])) break;
    dots ||= q.includes('D');
    end = o;
  }
  return { word: w.slice(0, end), dots };
}
// The project folder, lower case and without a trailing `/` (set by `decide`), for globs written from it.
let projectRoot = '\0';
const globTouches = (g, dots) => {
  // The glob's last segments could name a guardrail path (`.cl?ude/settings.json`; `*.mjs` run in .claude/hooks) …
  const tail = new RegExp(`(^|/)${globBody(g)}(/|$)`);
  if (GUARDRAIL_PATHS.some((p) => tail.test(p))) return true;
  // … or a folder on its way could be a guardrail folder (`.cod[e]x/hooks.json`). With the default options only a
  // segment that starts with a dot matches a dot folder, and with `(D)` any segment does. A segment such as `*` also
  // counts where it could stand for the folders of the repository or home folder (first, after `..` only, or after the
  // project folder or `~`) and the next segment names what that folder holds (`*/hooks.json`, `/repo/*/hooks.json`):
  // dotglob or GLOB_DOTS may be on. So `apps/*/node_modules`, `*/src` and `/repo/docs/*/rules` do not count.
  const segs = g.split('/');
  const fits = (glob, name) => new RegExp(`^${globBody(glob)}$`).test(name);
  let ups = 0;
  while (segs[ups] === '..') ups++;
  const from = ['~', '$home', '${home}', '$pwd', '${pwd}', projectRoot].find((r) => g.toLowerCase().startsWith(`${r}/`));
  const rootish = (i) => i <= ups || i === from?.split('/').length;
  return segs.some((s, i) => Object.entries(GUARDRAIL_DIRS).some(([d, holds]) => fits(s, d)
    && (s.startsWith('.') || dots || (rootish(i) && i + 1 < segs.length && holds.some((h) => fits(segs[i + 1], h))))
    && !(d === '.claude' && /^(agents|worktrees)$/.test(segs[i + 1] ?? '') && i + 2 < segs.length)));
};
const TOUCHES_GUARDRAIL = (a) => {
  const n = norm(a);
  if (/\.claude/.test(n) && !/\.claude\/(agents|worktrees)\//.test(n)) return true;
  if (AGENT_GUARDRAIL.test(n)) return true;
  if (!/[*?[(]/.test(n)) return false;
  // Lower case, as the checks above read paths, and as typed: the shell matches classes by case (`[!A-Z]` matches a).
  const { word, dots } = quals(a);
  try { return globTouches(norm(word), dots) || globTouches(norm(word, false), dots); } catch (e) { if (e === TOO_COMPLEX) throw e; return true; }
};
// Shell options that change how globs or braces match (`setopt extendedglob`, `shopt -s dotglob`, `zsh -o globdots`).
// The checks above read them with the default options, so turning one on asks Gordon. zsh ignores case and `_`.
const GLOB_OPTION = /^(no)?(extendedglob|globdots|kshglob|caseglob|casematch|extglob|dotglob|nocaseglob|nocasematch|globstar|globsubst|shglob|bareglobqual|braceccl|ignorebraces|rcexpandparam|globassign)$/;
const changesGlobs = (c) => {
  if (['setopt', 'unsetopt', 'shopt', 'emulate'].includes(c.program)) return true;
  if (c.program !== 'set' && !SHELLS.has(c.program)) return false;
  const name = (a) => GLOB_OPTION.test(String(a).toLowerCase().replace(/_/g, ''));
  return c.args.some((a, i) => /^[-+]O$/.test(a) || (/^[-+]o$/.test(a) && name(c.args[i + 1] ?? '')) || (/^--?[a-z_]+$/i.test(a) && name(a.replace(/^--?/, ''))));
};
// A glob whose last segment could expand to a .env file (.en[v], .env.loca?, apps/*/.env*).
const ENV_NAMES = ['.env', '.env.local', '.env.production', '.env.staging', '.env.development', '.env.test', '.env.production.local'];
const ENV_GLOB = (a) => {
  const { word, dots } = quals(a); // a word with qualifiers is a glob even without wildcards (`.env(.)`)
  const segs = norm(word).split('/');
  const last = segs.pop();
  // apps/*/.env, ap[p]s/api/.env.local, apps/{api,x}/.env: a globbed folder in front of an env file name.
  if (segs.some((s) => /[*?[{(]/.test(s)) && /^\.env(\.(?!example$)[\w.-]+)?$/.test(last)) return true;
  if (last.startsWith('.') && last.includes('{')) return true; // .{env,x}, .env.{local,x}
  // A leading * or ? matches a dotfile only with `(D)`, or with an option that changesGlobs asks for.
  const typed = norm(word, false).split('/').pop();
  if ((!/[*?[(]/.test(last) && word === String(a)) || (!last.startsWith('.') && !dots)) return false;
  // Lower case and as typed, as in TOUCHES_GUARDRAIL (`.en[!A-Z]` matches .env).
  try { return [last, typed].some((g) => { const re = new RegExp(`^${globBody(g)}$`); return ENV_NAMES.some((n) => re.test(n)); }); } catch (e) { if (e === TOO_COMPLEX) throw e; return true; }
};
const READERS = new Set(['test', '[', 'cat', 'less', 'more', 'head', 'tail', 'grep', 'egrep', 'fgrep', 'rg', 'wc', 'diff', 'cmp', 'file', 'stat', 'ls', 'bat', 'jq', 'sha256sum', 'shasum', 'md5']);
const GIT_READERS = new Set(['add', 'diff', 'log', 'show', 'status', 'commit', 'blame', 'ls-files', 'check-ignore', 'grep', 'cat-file']);
const WRITES_TO = /^(--output|--test-reporter-destination|-o)(=|$)/;

function guardrailWrite(entry) {
  if (![entry.programPath, ...entry.args].some(TOUCHES_GUARDRAIL)) return null;
  const no = deny('changing agent guardrails (D-169)');
  for (let i = 0; i < entry.args.length; i++) {
    const a = entry.args[i];
    if (/^\d*(>>?|&>|<>)/.test(a) && (TOUCHES_GUARDRAIL(a) || TOUCHES_GUARDRAIL(entry.args[i + 1] ?? ''))) return no;
    if (WRITES_TO.test(a) && entry.program !== 'grep' && entry.program !== 'rg') return no; // e.g. git log --output=…, node --test --test-reporter-destination=…
  }
  const p = entry.program;
  if (READERS.has(p)) return null;
  if (entry.wrapped) return no;
  if (p === 'git' && GIT_READERS.has(parseGit(entry.args).sub) && parseGit(entry.args).global.length === 0) return null;
  if (p === 'node' && entry.args[0] === '--test') return null;
  return no;
}

// ---------------------------------------------------------------------------------------------------------------

const WRITE_VERBS = /\b(sed\s+-i|tee|cp|mv|rm|chmod|truncate|cat\s*>|echo[^|]*>|printf[^|]*>)\b|>>?\s*\S*(\.claude|\.agents|\.codex|\.opencode)\/|>>?\s*\S*opencode\.jsonc?\b/;

// Paths no agent may edit with the file tools.
export const PATH_RULES = [
  [/(^|\/)packages\/api-client\//, 'generated TypeScript client: change the contract and run `pnpm codegen`'],
  [/(^|\/)apps\/mobile\/packages\/api_client\//, 'generated Dart client: change the contract and run `pnpm codegen`'],
  [/(^|\/)[^/]*database\.types\.(ts|dart)$/, 'generated database types: run `pnpm db:types`'],
  [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, '.env files hold secrets (D-130)'],
  [/(^|\/)\.git\//, 'git internals'],
  [/(^|\/)\.claude\/(settings(\.local)?\.json|hooks\/)/, 'agent guardrails are changed by Gordon only (D-169)'],
  [/(^|\/)(\.agents\/|\.codex\/|\.opencode\/|opencode\.jsonc?$)/, 'the Codex and OpenCode guardrails are changed by Gordon only (D-169, D-212)'],
];

// Files no agent may read.
export const READ_RULES = [
  [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, '.env files hold secrets (D-130)'],
  [/\.(pem|p8|p12|jks|keystore|mobileprovision)$/, 'keys and signing material'],
];

// MCP: Supabase and Vercel reads run freely; every other action prompts Gordon (D-211).
const MCP_READ_ONLY = /^mcp__.*(supabase|vercel).*?__(.+)$/i;
const MCP_READ_ACTION = /^(get|list|search|query|read|count|aggregate|generate_typescript_types|web_fetch)/i;

function gitCurrentBranch(cwd) {
  let cached;
  return () => {
    if (cached !== undefined) return cached;
    const r = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, encoding: 'utf8' });
    const b = r.status === 0 ? r.stdout.trim() : '';
    cached = b && b !== 'HEAD' ? b : null;
    return cached;
  };
}

// Before approving a push by itself: origin must be this repository on GitHub, with no push rewrites in git config.
function originSafeAt(cwd) {
  const url = spawnSync('git', ['config', '--get', 'remote.origin.url'], { cwd, encoding: 'utf8' });
  if (url.status !== 0 || !/^(https:\/\/github\.com\/|git@github\.com:)Gilles00\/veryheard(\.git)?$/.test(url.stdout.trim())) return false;
  const risky = spawnSync('git', ['config', '--get-regexp', '^(remote\\.origin\\.(push|pushurl|mirror|receivepack)|url\\..*insteadof|push\\.default|branch\\..*\\.pushremote|remote\\.pushdefault)$'], { cwd, encoding: 'utf8' });
  return risky.status === 1 && risky.stdout.trim() === ''; // exit 1: no such keys
}

function bashDecision(cmd, currentBranch, ctx) {
  const found = [];
  for (const line of new Set([cmd, cmd.replace(/\\\n/g, '')])) {
    const v = vercelViolation(line);
    if (v) found.push(ask(v)); // a prompt, never a pass: the deny rules below still apply to the whole line
    for (const [re, why] of DENY_RULES) {
      if (why === null) {
        if (re.test(line) && WRITE_VERBS.test(line)) return deny('changing agent guardrails (D-169)');
        continue;
      }
      if (re.test(line)) return deny(why);
    }
  }

  // Reading glob groups and brace words takes longer on crafted lines, and a hook that times out lets the command run.
  // No routine line is this long, or this costly to read, so it goes to Gordon unread.
  if (cmd.length > 100_000) return ask('a command too long for the guard to read in time');
  const cmds = simpleCommands(cmd);
  // The rules also read each command as the parser sees it. A nested shell joins a `\`+newline that the outer text
  // keeps (`sh -c "supabase db \\⏎push"`), so the raw line alone can hide a step (security review of #19).
  // A deny still wins over an ask.
  for (const c of cmds) {
    const text = [c.programPath, ...c.args].join(' ');
    for (const [re, why] of DENY_RULES) if (why !== null && re.test(text)) found.push(deny(why));
    for (const [re, why] of ASK_RULES) if (re.test(text)) found.push(ask(why));
  }
  // The branch a bare push targets is only known when nothing in the line moves to another branch or directory.
  const moves = cmds.some((c) => ['cd', 'pushd', 'popd'].includes(c.program)
    || (c.program === 'git' && ['switch', 'checkout', 'worktree'].includes(parseGit(c.args).sub)));
  ctx.moves = cmds.some((c) => ['cd', 'pushd', 'popd'].includes(c.program));
  let free = 0;
  // The Vercel CLI behind a computed path: `node $(which vercel)`, `sh -c "$(which vercel)"`, `$(which vc) --prod`.
  const namesVercel = /(^|[^\w.-])(vercel|vc)([^\w.-]|$)/.test(cmd);
  for (const c of cmds) {
    const ve = vercelEntry(c);
    if (ve) found.push(ask(ve));
    if (namesVercel && (c.programDyn || (['node', 'eval', ...SHELLS].includes(c.program) && c.dynamic))) {
      found.push(ask('the Vercel CLI behind a computed path (D-211)'));
    }
    if (changesGlobs(c)) found.push(ask('a shell option that changes how globs match: the guard reads globs with the default options'));
    // A program word that is a glob (`/usr/bin/g?t`, `gi[t]`, `g(i|j)t`) runs whichever program it matches; the rules
    // read the word as typed, so they cannot tell which one.
    const prog = c.programPath;
    const pair = (a, b) => { const o = prog.indexOf(a); return o >= 0 && prog.indexOf(b, o + 1) > 0; };
    if (!['[', '[['].includes(prog) && !(c.fallback && /\s/.test(prog)) && (/[*?]/.test(prog) || pair('[', ']') || pair('(', ')'))) found.push(ask('a program named by a glob: the guard cannot tell which program runs'));
    const gw = guardrailWrite(c);
    if (gw) return gw;
    if (c.args.some(ENV_GLOB)) return deny('a glob that can expand to a .env file (secrets, D-130)');
    if (c.program === 'node') {
      for (let i = 0; i < c.args.length; i++) {
        const t = c.args[i];
        if (!t.startsWith('--test-reporter-destination')) continue;
        const target = t.includes('=') ? t.slice(t.indexOf('=') + 1) : c.args[i + 1] ?? '';
        if (DANGEROUS_OUTPUT(target)) return deny(`a test report written into ${target}`);
        found.push(ask('a test report written to a file'));
      }
    }
    // A shell redirect into .git/ or a git or shell configuration file, whatever the program (`> .git/config`).
    for (let i = 0; i < c.args.length; i++) {
      const m = /^\d*(&>>?|>&|>>?[|!]?|<>)(.*)$/.exec(c.args[i]);
      if (!m) continue;
      const target = m[2] !== '' ? m[2] : c.args[i + 1] ?? '';
      if (DANGEROUS_REDIRECT(target)) return deny(`a redirect into ${target}: .git/ and configuration files are off limits`);
    }
    // The same targets written by a program instead of a redirect.
    const operands = c.args.filter((a) => !a.startsWith('-') && !isRedirect(a));
    const writes = c.program === 'tee' ? operands
      : ['cp', 'mv', 'install', 'ln', 'rsync'].includes(c.program) ? operands.slice(-1)
      : c.program === 'dd' ? c.args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3)) : [];
    if (writes.some(DANGEROUS_REDIRECT)) return deny(`${c.program} writing into .git/ or a configuration file`);
    let d = null;
    if (c.program === 'git') {
      const git = parseGit(c.args);
      d = gitDecision(c, git, ctx);
      if (!d && git.sub === 'push') {
        const elsewhere = git.global.length > 0 || c.env.length > 0;
        d = pushDecision(git.rest, currentBranch, !moves && !elsewhere && !c.dynamic);
        if (d === FREE && (elsewhere || c.programPath !== 'git')) d = ask('a git push with git options, environment or a program path the guard does not approve by itself');
        if (d === FREE && c.dynamic) d = ask('a git push with values the shell computes ($…, `…`, {a,b})');
      }
    } else if (c.program === 'gh') {
      d = ghDecision(c);
      if (d === FREE && (c.programPath !== 'gh' || c.env.length > 0)) d = ask('a gh call with environment or a program path the guard does not approve by itself');
    } else if (SHELLS.has(c.program) && c.stdinScript && c.piped) {
      d = ask('commands piped into a shell');
    }
    if (d === FREE) { free++; continue; }
    if (d) found.push(d);
  }
  // D-187 across the line: a trailer in any heredoc feeding a commit (`cat <<'EOF' | git commit -F -`).
  const commits = cmds.some((c) => c.program === 'git' && ['commit', 'merge', 'cherry-pick', 'rebase', 'revert', 'am'].includes(parseGit(c.args).sub));
  if (commits && cmds.some((c) => /^\s*co-authored-by\s*:/im.test(c.heredoc))) return deny('no Co-Authored-By trailer for agents (D-187)');
  // A computed message (printf, $(…)) on a line that names the trailer: the guard cannot see the result.
  if (commits && /co-authored-by/i.test(cmd) && cmds.some((c) => c.dynamic)) return deny('no Co-Authored-By trailer for agents (D-187)');
  // Backstops on the whole line: they can only make the result stricter.
  for (const line of new Set([cmd, cmd.replace(/\\\n/g, '')])) {
    const lp = legacyPushDecision(line, currentBranch);
    if (lp) found.push(lp);
    const lg = legacyGhApiDecision(line);
    if (lg) found.push(lg);
  }
  // Ask rules see the command with `\`+newline joined too, as the deny rules do: `supabase db \⏎push`
  // must prompt, not pass (security review of #17).
  for (const line of new Set([cmd, cmd.replace(/\\\n/g, '')])) {
    for (const [re, why] of ASK_RULES) if (re.test(line)) found.push(ask(why));
  }
  const worst = found.find((d) => d.decision === 'deny') ?? found[0];
  if (worst) return worst;
  // Approve by itself only one routine line written in plain words (ALLOW_LINES); everything else gets the prompt.
  const pushed = /^git push(?: \S+)* origin (\S+)$/.exec(cmd)?.[1];
  const localBranch = !pushed || (pushed === 'HEAD' ? Boolean(currentBranch()) : ctx.isLocalBranch(pushed));
  if (free === 1 && cmds.length === 1 && ALLOW_LINES.some((re) => re.test(cmd)) && (!/^git push /.test(cmd) || (ctx.originSafe() && localBranch))) {
    return allow('a routine push to a feature branch, or a read of or reply on this repository’s pull requests and issues');
  }
  return null;
}

// Returns { decision: 'deny' | 'ask' | 'allow', reason } or null (no objection).
// `tree` is a hash from revTreeAt (never text from the command); paths follow `--`, so neither can be an option.
function diffNamesAt(cwd, tree, paths) {
  if (tree !== null && !/^[0-9a-f]{40,64}$/.test(tree)) return null;
  const r = spawnSync('git', ['diff', '--name-only', ...(tree ? [tree] : []), '--', ...paths], { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : null;
}
// One tree for a revision, or null: `A...B`, ranges and anything starting with "-" do not resolve.
function revTreeAt(cwd, rev) {
  if (!rev || rev.startsWith('-')) return null;
  // Resolve the name first (`HEAD~1:` is a tree, and nothing may follow its colon), then peel that hash to a tree.
  const hex = (r) => { const out = (r.stdout ?? '').trim(); return r.status === 0 && /^[0-9a-f]{40,64}$/.test(out) ? out : null; };
  const obj = hex(spawnSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', rev], { cwd, encoding: 'utf8' }));
  return obj && hex(spawnSync('git', ['rev-parse', '--verify', '--quiet', `${obj}^{tree}`], { cwd, encoding: 'utf8' }));
}
function isRevAt(cwd, name) {
  if (!name || name.startsWith('-')) return false;
  return spawnSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${name}^{commit}`], { cwd, encoding: 'utf8' }).status === 0;
}
function isLocalBranchAt(cwd, name) {
  const r = spawnSync('git', ['rev-parse', '--symbolic-full-name', name], { cwd, encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() === `refs/heads/${name}`;
}

export function decide(input, { currentBranch, originSafe, claudeDirty, diffNames, isLocalBranch, isRev, revTree } = {}) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  projectRoot = norm(root).replace(/\/+$/, '') || '\0';

  if (tool === 'Bash') {
    const cmd = String(ti.command ?? '');
    const cwd = input.cwd ?? root;
    const memo = (f) => { let v; return () => (v === undefined ? (v = f()) : v); };
    const ctx = {
      originSafe: originSafe ?? memo(() => originSafeAt(cwd)),
      claudeDirty: claudeDirty ?? memo(() => claudeDirtyAt(cwd)),
      diffNames: diffNames ?? ((rev, paths) => diffNamesAt(cwd, rev, paths)),
      isLocalBranch: isLocalBranch ?? ((name) => isLocalBranchAt(cwd, name)),
      isRev: isRev ?? ((name) => isRevAt(cwd, name)),
      revTree: revTree ?? ((rev) => revTreeAt(cwd, rev)),
    };
    const branch = currentBranch ?? gitCurrentBranch(cwd);
    scanLeft = SCAN_BUDGET;
    try {
      return bashDecision(cmd, branch, ctx);
    } catch (e) {
      if (e !== TOO_COMPLEX) throw e;
      return ask(e.message);
    } finally {
      scanLeft = Infinity;
    }
  }

  const file = ti.file_path ?? ti.notebook_path ?? ti.path;
  if (file && ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const rel = norm(path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/'));
    for (const [re, why] of PATH_RULES) if (re.test(rel)) return deny(why);
    return null;
  }
  if (file && tool === 'Read') {
    const rel = norm(path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/'));
    for (const [re, why] of READ_RULES) if (re.test(rel)) return deny(why);
    return null;
  }

  const m = MCP_READ_ONLY.exec(tool);
  if (m) {
    const action = m[2];
    if (/execute_sql$/i.test(action)) {
      const q = String(ti.query ?? '').trim().toLowerCase();
      return /^(select|with|explain|show)\b/.test(q) && !/\b(insert|update|delete|alter|drop|create|grant|revoke|truncate)\b/.test(q)
        ? null
        : ask('SQL that changes the schema or data through Supabase MCP: check the project; migrations are the normal path (D-211)');
    }
    if (!MCP_READ_ACTION.test(action)) return ask(`${action} through MCP: a Supabase or Vercel change (D-211)`);
  }
  return null;
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    process.stderr.write('guard.mjs: could not read the hook input; blocking to be safe.\n');
    process.exit(2);
  }
  const d = decide(input);
  if (!d) process.exit(0);
  const subagent = input.agent_id ?? input.agent_type;
  const who = subagent ? ` (subagent: ${input.agent_type ?? input.agent_id})` : '';
  if (d.decision === 'ask' && subagent) {
    process.stderr.write(`Blocked by .claude/hooks/guard.mjs${who}: ${d.reason} needs Gordon's approval, and only the main session asks him. Stop and hand this step back to the main session (D-188).\n`);
    process.exit(2);
  }
  if (d.decision === 'ask' || d.decision === 'allow') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: d.decision,
        permissionDecisionReason: d.decision === 'ask'
          ? `Veryheard guard (D-188): ${d.reason}. Approve only if you expected this step.`
          : `Veryheard guard (D-188): ${d.reason}.`,
      },
    }));
    process.exit(0);
  }
  process.stderr.write(`Blocked by .claude/hooks/guard.mjs${who}: ${d.reason}. ${NEVER}\n`);
  process.exit(2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
