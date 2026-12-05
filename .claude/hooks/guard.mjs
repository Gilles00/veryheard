#!/usr/bin/env node
// PreToolUse guard for Claude Code in the Veryheard repository (D-169, D-188).
// Runs before every Bash, file and MCP tool call, in the main session and in every subagent.
// Three outcomes:
//   deny → exit 2 and the reason goes to Claude. Never allowed, not even with Gordon's approval in a prompt.
//   ask  → JSON permissionDecision "ask": Claude Code shows Gordon a prompt with the reason; he approves or refuses.
//          Subagents cannot ask Gordon (the main session owns every question to him, D-169), so inside a subagent
//          an "ask" becomes a deny that tells it to hand the step back to the main session.
//   none → exit 0 and the normal permission flow (.claude/settings.json allow / ask / deny) continues.
// Agents may not edit this file or .claude/settings.json; Gordon changes them by hand.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NEVER = 'Never allowed, even with approval (CLAUDE.md › Never, D-169, D-188). Tell Gordon what you need instead.';
const PROTECTED = new Set(['main', 'develop']);
const deny = (reason) => ({ decision: 'deny', reason });
const ask = (reason) => ({ decision: 'ask', reason });

// Commands no agent may run, wherever they appear in a command line (also inside bash -c, $(…), && chains).
export const DENY_RULES = [
  [/\bsupabase\s+db\s+push\b/, 'supabase db push: use `pnpm db:push`, which only reaches the dev project (D-053)'],
  [/\bsupabase\s+functions\s+deploy\b/, 'edge functions are deployed only by the deploy workflow (D-055)'],
  [/\bsupabase\s+link\b/, 'supabase link: use `pnpm db:link`, which refuses every project but dev (D-053)'],
  [/\bsupabase\s+db\s+reset\b[^;&|\n]*--linked\b/, 'resetting a linked cloud database'],
  [/\bsupabase\s+(secrets\s+(set|unset)|projects\s+(create|delete)|branches\s+(create|delete))\b/, 'changing Supabase projects, branches or secrets'],
  [/\bgit\s+(commit|push|merge|rebase|cherry-pick)\b[^;&|\n]*\s--no-verify\b/, '--no-verify'],
  [/\bgit\s+commit\b[^;&|\n]*\s-[a-zA-Z]*n[a-zA-Z]*\b/, 'git commit -n skips hooks'],
  [/\bgit\s+(filter-branch|filter-repo|reflog\s+expire)\b/, 'rewriting history'],
  [/\bgh\s+secret\b/, 'GitHub secrets are set by Gordon (D-055)'],
  [/\bgh\s+auth\s+(token|logout|refresh)\b/, 'GitHub credentials'],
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
  // Every commit is Gordon's (D-186) and carries no agent co-author trailer (D-187).
  [/\bgit\b[^;&|\n]*\s-c\s*['"]?user\.(name|email)=/i, 'overriding the commit identity with -c (D-186)'],
  [/\bGIT_(AUTHOR|COMMITTER)_(NAME|EMAIL)=/, 'overriding the commit identity through GIT_AUTHOR_* or GIT_COMMITTER_* (D-186)'],
  [/\bgit\s+(commit|rebase|cherry-pick)\b[^;&|\n]*\s--author\b/, 'setting another commit author (D-186)'],
  [/\bgit\s+config\b[^;&|\n]*\buser\.name\s+(?!['"]?Gordon['"]?(\s|$))\S/, 'the commit identity is Gordon (D-186)'],
  [/\bgit\s+config\b[^;&|\n]*\buser\.email\s+(?!['"]?gmatsiko@byanyuma\.com['"]?(\s|$))\S/, 'the commit identity is gmatsiko@byanyuma.com (D-186)'],
  [/\bgit\s+(commit|merge|cherry-pick|rebase)\b[\s\S]*co-authored-by\s*[:=]/i, 'no Co-Authored-By trailer for agents (D-187)'],
  // The Vercel CLI run through node, e.g. `node node_modules/vercel/dist/index.js deploy` (D-055).
  [/\bnode\s+(?:\S*\/)?vercel\/\S+/, 'running the Vercel CLI through node: deploys happen only in CI (D-055)'],
];

// Commands that show Gordon a prompt every time (D-188).
export const ASK_RULES = [
  [/\bgh\s+pr\s+merge\b/, 'merging a pull request (D-051: Gordon approves every merge)'],
  [/\bgh\s+workflow\s+(run|enable|disable)\b/, 'running a workflow or switching one on or off (deploys are CI’s, D-055)'],
  [/\bgh\s+release\s+(create|edit|delete|upload|delete-asset)\b/, 'changing a release'],
  [/\bgh\s+repo\s+(edit|create|fork)\b/, 'changing repository settings or creating a repository'],
  [/\bgh\s+variable\s+(set|delete)\b/, 'changing a GitHub Actions variable'],
  [/\bgh\s+(issue|pr)\s+(delete|transfer)\b/, 'deleting or transferring an issue or pull request'],
  [/\bgh\s+gist\s+create\b/, 'publishing a gist'],
];

// git push is parsed, so that only main and develop are gated and feature branches flow freely.
const PUSH = /\bgit((?:\s+-[Cc]\s+\S+)*)\s+push\b([^;&|\n]*)/g;
const VALUE_FLAGS = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
const clean = (t) => t.replace(/^['"(]+|['")`]+$/g, '');

export function gitPushDecision(cmd, currentBranch = () => null) {
  const switches = /\bgit\s+(switch|checkout)\b/.test(cmd);
  const found = [];
  const re = new RegExp(PUSH.source, 'g');
  let m;
  while ((m = re.exec(cmd)) !== null) {
    const toks = m[2].trim().split(/\s+/).map(clean).filter(Boolean);
    let force = false, lease = false, del = false, all = false, mirror = false, tags = false;
    const pos = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t === '--') { pos.push(...toks.slice(i + 1)); break; }
      if (t.startsWith('--')) {
        const name = t.split('=')[0];
        if (name === '--force') force = true;
        else if (name === '--force-with-lease') lease = true;
        else if (name === '--delete') del = true;
        else if (name === '--all' || name === '--branches') all = true;
        else if (name === '--mirror') mirror = true;
        else if (name === '--tags') tags = true;
        else if (VALUE_FLAGS.has(name) && !t.includes('=')) i++;
        continue;
      }
      if (/^-[a-zA-Z]+$/.test(t)) {
        if (t.includes('f')) force = true;
        if (t.includes('d')) del = true;
        if (t === '-o') i++;
        continue;
      }
      pos.push(t);
    }
    if (mirror) { found.push(deny('git push --mirror can overwrite or delete every branch')); continue; }
    if (all) found.push(ask('pushing every local branch'));
    if (tags) found.push(ask('pushing all tags (tags can start release workflows)'));

    const refspecs = pos.slice(1);
    const targets = [];
    if (refspecs.length === 0) {
      if (!all && !tags) targets.push({ plus: false, isDel: del, dst: switches ? null : currentBranch() });
    } else {
      for (const r of refspecs) {
        const plus = r.startsWith('+');
        const body = plus ? r.slice(1) : r;
        const colon = body.lastIndexOf(':');
        let dst = colon >= 0 ? body.slice(colon + 1) : body;
        if (dst === 'HEAD') dst = switches ? null : currentBranch();
        if (dst) dst = dst.replace(/^refs\/heads\//, '');
        targets.push({ plus, isDel: del || colon === 0, dst });
      }
    }
    for (const { plus, isDel, dst } of targets) {
      if (!dst) { found.push(ask('a push whose target branch the guard cannot tell (name it: `git push origin feat/x`)')); continue; }
      const prot = PROTECTED.has(dst);
      if (isDel) { found.push(prot ? deny(`deleting ${dst} on the remote`) : ask(`deleting the remote branch ${dst}`)); continue; }
      if (force || plus) {
        found.push(prot
          ? deny(`force-pushing ${dst} without a lease: use --force-with-lease=refs/heads/${dst}:<expected sha>, which Gordon can approve`)
          : ask(`force-pushing ${dst} without a lease (--force-with-lease needs no approval on a feature branch)`));
        continue;
      }
      if (prot) found.push(ask(lease ? `force-pushing ${dst} (with a lease)` : `pushing straight to ${dst} (D-051: normally through a PR)`));
    }
  }
  return found.find((d) => d.decision === 'deny') ?? found[0] ?? null;
}

// gh api: reads and replies to review comments are free; other writes ask; writes to settings are denied.
const GH_SETTINGS = /(environments|branches\/[^\s/]+\/protection|rulesets|actions\/(secrets|permissions|variables)|dependabot\/secrets|codespaces\/secrets|\/hooks\b|collaborators|\/keys\b|\/invitations\b|\/pages\b)/;
const GH_COMMENT = /(pulls|issues)\/\d+\/(comments|reviews)\b|pulls\/comments\/\d+\/replies\b|\/reactions\b/;
export function ghApiDecision(cmd) {
  const re = /\bgh\s+api\b([^;&|\n]*)/g;
  let m;
  while ((m = re.exec(cmd)) !== null) {
    const args = m[1];
    const explicit = /(?:^|\s)(?:-X|--method)[\s=]*['"]?([A-Za-z]+)/.exec(args);
    let method = explicit ? explicit[1].toUpperCase()
      : /(?:^|\s)(-f|-F|--field|--raw-field|--input)\b/.test(args) ? 'POST' : 'GET';
    if (/(^|\s)['"]?graphql\b/.test(args)) method = /\bmutation\b/i.test(args) ? 'POST' : 'GET';
    if (method === 'GET' || method === 'HEAD') continue;
    if (GH_SETTINGS.test(args)) return deny('changing GitHub settings, secrets or access through the API');
    if (method === 'POST' && GH_COMMENT.test(args)) continue;
    return ask(`a ${method} through the GitHub API`);
  }
  return null;
}

// Vercel CLI: only read-only subcommands. A bare `vercel` deploys a preview; `vercel pull` downloads secrets.
const VERCEL_READ = new Set(['ls', 'list', 'logs', 'inspect', 'whoami', 'help', 'link', '--version', '-v', '--help', '-h']);
export function vercelViolation(cmd) {
  // Also the CLI called by path: ./node_modules/.bin/vercel, "$PWD/.github/deploy-tools/node_modules/.bin/vercel".
  const re = /(?:^|[\s;&|(`$'"])(?:npx\s+|pnpm\s+(?:exec\s+|dlx\s+)?)?(?:[\w.~${}\/-]*\/)?vercel(?=\s|$|[;&|)'"])([^;&|\n]*)/g;
  let m;
  while ((m = re.exec(cmd)) !== null) {
    const args = m[1].trim().split(/\s+/).map((a) => a.replace(/^['"]+|['"]+$/g, '')).filter(Boolean);
    const sub = args.find((a) => !a.startsWith('-') || VERCEL_READ.has(a));
    if (!sub || !VERCEL_READ.has(sub)) return `vercel ${sub ?? '(deploy)'}: Vercel deploys, promotions and env changes happen only in CI (D-055)`;
  }
  return null;
}

const WRITE_VERBS = /\b(sed\s+-i|tee|cp|mv|rm|chmod|truncate|cat\s*>|echo[^|]*>|printf[^|]*>)\b|>>?\s*\S*\.claude\//;

// Paths no agent may edit with the file tools.
export const PATH_RULES = [
  [/(^|\/)packages\/api-client\//, 'generated TypeScript client: change the contract and run `pnpm codegen`'],
  [/(^|\/)apps\/mobile\/packages\/api_client\//, 'generated Dart client: change the contract and run `pnpm codegen`'],
  [/(^|\/)[^/]*database\.types\.(ts|dart)$/, 'generated database types: run `pnpm db:types`'],
  [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, '.env files hold secrets (D-130)'],
  [/(^|\/)\.git\//, 'git internals'],
  [/(^|\/)\.claude\/(settings(\.local)?\.json|hooks\/)/, 'agent guardrails are changed by Gordon only (D-169)'],
];

// Files no agent may read.
export const READ_RULES = [
  [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, '.env files hold secrets (D-130)'],
  [/\.(pem|p8|p12|jks|keystore|mobileprovision)$/, 'keys and signing material'],
];

// MCP: Supabase and Vercel are read-only for agents (CLAUDE.md › Tools).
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

// Returns { decision: 'deny' | 'ask', reason } or null (no objection).
export function decide(input, { currentBranch } = {}) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();

  if (tool === 'Bash') {
    const cmd = String(ti.command ?? '').replace(/\\\n/g, ' ');
    const v = vercelViolation(cmd);
    if (v) return deny(v);
    for (const [re, why] of DENY_RULES) {
      if (why === null) {
        if (re.test(cmd) && WRITE_VERBS.test(cmd)) return deny('changing agent guardrails (D-169)');
        continue;
      }
      if (re.test(cmd)) return deny(why);
    }
    const found = [
      gitPushDecision(cmd, currentBranch ?? gitCurrentBranch(input.cwd ?? root)),
      ghApiDecision(cmd),
      ...ASK_RULES.filter(([re]) => re.test(cmd)).map(([, why]) => ask(why)),
    ].filter(Boolean);
    return found.find((d) => d.decision === 'deny') ?? found[0] ?? null;
  }

  const file = ti.file_path ?? ti.notebook_path ?? ti.path;
  if (file && ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const rel = path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/');
    for (const [re, why] of PATH_RULES) if (re.test(rel)) return deny(why);
    return null;
  }
  if (file && tool === 'Read') {
    const rel = path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/');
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
        : deny('Supabase MCP is for inspecting only; schema and data changes go through migrations');
    }
    if (!MCP_READ_ACTION.test(action)) return deny(`${action} through MCP: Supabase and Vercel are read-only for agents`);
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
  if (d.decision === 'ask') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `Veryheard guard (D-188): ${d.reason}. Approve only if you expected this step.`,
      },
    }));
    process.exit(0);
  }
  process.stderr.write(`Blocked by .claude/hooks/guard.mjs${who}: ${d.reason}. ${NEVER}\n`);
  process.exit(2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
