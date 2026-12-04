#!/usr/bin/env node
// PreToolUse guard for Claude Code in the Veryheard repository (D-169).
// Runs before every Bash, file and MCP tool call, in the main session and in every subagent.
// Exit 2 blocks the call and shows the reason to Claude. Exit 0 lets the normal permission flow continue.
// Agents may not edit this file or .claude/settings.json; Gordon changes them by hand.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ASK = 'Ask Gordon instead (CLAUDE.md › Never, D-169).';

// Commands no agent may run, wherever they appear in a command line (also inside bash -c, $(…), && chains).
export const BASH_RULES = [
  [/\bsupabase\s+db\s+push\b/, 'supabase db push: use `pnpm db:push`, which only reaches the dev project (D-053)'],
  [/\bsupabase\s+functions\s+deploy\b/, 'edge functions are deployed only by the deploy workflow (D-055)'],
  [/\bsupabase\s+link\b/, 'supabase link: use `pnpm db:link`, which refuses every project but dev (D-053)'],
  [/\bsupabase\s+db\s+reset\b[^;&|\n]*--linked\b/, 'resetting a linked cloud database'],
  [/\bsupabase\s+(secrets\s+(set|unset)|projects\s+(create|delete)|branches\s+(create|delete))\b/, 'changing Supabase projects, branches or secrets'],
  [/\bgit\s+push\b[^;&|\n]*(\s--force(-with-lease)?\b|\s-f\b|\s\+\S)/, 'force-pushing'],
  [/\bgit\s+push\b[^;&|\n]*\s(\S+:)?(refs\/heads\/)?(main|develop)\b/, 'pushing to main or develop (PRs only, D-051)'],
  [/\bgit\s+(commit|push|merge|rebase)\b[^;&|\n]*\s--no-verify\b/, '--no-verify'],
  [/\bgit\s+commit\b[^;&|\n]*\s-[a-zA-Z]*n[a-zA-Z]*\b/, 'git commit -n skips hooks'],
  [/\bgit\s+(filter-branch|filter-repo|reflog\s+expire)\b/, 'rewriting history'],
  [/\bgh\s+pr\s+merge\b/, 'merging is Gordon’s (D-051)'],
  [/\bgh\s+(repo\s+(edit|delete|rename|archive)|secret\b|variable\s+(set|delete)|ruleset\b|release\s+(create|delete))/, 'changing GitHub settings, secrets or releases'],
  [/\bgh\s+workflow\s+(run|enable|disable)\b/, 'running or toggling workflows (deploys are CI’s)'],
  [/\bgh\s+api\b[^;&|\n]*(-X|--method)\s*['"]?(PUT|PATCH|DELETE)\b/i, 'changing GitHub state through the API'],
  [/\bgh\s+api\b[^;&|\n]*(environments|branches\/[^\s/]+\/protection|rulesets|actions\/secrets|hooks|collaborators)/, 'GitHub settings through the API'],
  [/\bplaywright\s+install\b/, 'downloading browsers (D-142)'],
  [/\bxcodebuild\b[^;&|\n]*-download(Platform|AllPlatforms)\b/, 'downloading Xcode platforms (D-144)'],
  [/\bxcrun\s+simctl\s+runtime\s+add\b/, 'adding simulator runtimes (D-144)'],
  [/\b(curl|wget)\b[^;&\n]*\|\s*(sudo\s+)?(ba|z|da)?sh\b/, 'piping a download into a shell'],
  [/\brm\s+-[a-zA-Z]*(rf|fr)[a-zA-Z]*\s+['"]?(\/(\s|$|\*)|~\/?(\s|$)|\$HOME\/?(\s|$)|\.git\b|\.\/?(\s|$)|\*(\s|$))/, 'recursive delete of the repository, home or root'],
  [/(^|[\s'"=<>:(])(\.\/)?([\w.\/-]*\/)?\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s'";|&)])/, 'reading or writing .env files (secrets, D-130)'],
  [/\b(sed\s+-i|tee|cp|mv|rm)\b[^;&|\n]*(packages\/api-client\/|apps\/mobile\/packages\/api_client\/|database\.types\.)/, 'editing generated files: change the contract and run `pnpm codegen`'],
  [/(\.claude\/settings(\.local)?\.json|\.claude\/hooks\/)[^;&|\n]*$/, null], // checked below: only reading is allowed
];

// Vercel CLI: only read-only subcommands. A bare `vercel` deploys a preview; `vercel pull` downloads secrets.
const VERCEL_READ = new Set(['ls', 'list', 'logs', 'inspect', 'whoami', 'help', 'link', '--version', '-v', '--help', '-h']);
export function vercelViolation(cmd) {
  const re = /(?:^|[\s;&|(`$])(?:npx\s+|pnpm\s+(?:exec\s+|dlx\s+)?)?vercel(?=\s|$|[;&|)])([^;&|\n]*)/g;
  let m;
  while ((m = re.exec(cmd)) !== null) {
    const args = m[1].trim().split(/\s+/).filter(Boolean);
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

export function decide(input) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();

  if (tool === 'Bash') {
    const cmd = String(ti.command ?? '').replace(/\\\n/g, ' ');
    const v = vercelViolation(cmd);
    if (v) return v;
    for (const [re, why] of BASH_RULES) {
      if (why === null) {
        if (re.test(cmd) && WRITE_VERBS.test(cmd)) return 'changing agent guardrails (D-169)';
        continue;
      }
      if (re.test(cmd)) return why;
    }
    return null;
  }

  const file = ti.file_path ?? ti.notebook_path ?? ti.path;
  if (file && ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const rel = path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/');
    for (const [re, why] of PATH_RULES) if (re.test(rel)) return why;
    return null;
  }
  if (file && tool === 'Read') {
    const rel = path.relative(root, path.resolve(root, String(file))).split(path.sep).join('/');
    for (const [re, why] of READ_RULES) if (re.test(rel)) return why;
    return null;
  }

  const m = MCP_READ_ONLY.exec(tool);
  if (m) {
    const action = m[2];
    if (/execute_sql$/i.test(action)) {
      const q = String(ti.query ?? '').trim().toLowerCase();
      return /^(select|with|explain|show)\b/.test(q) && !/\b(insert|update|delete|alter|drop|create|grant|revoke|truncate)\b/.test(q)
        ? null
        : 'Supabase MCP is for inspecting only; schema and data changes go through migrations';
    }
    if (!MCP_READ_ACTION.test(action)) return `${action} through MCP: Supabase and Vercel are read-only for agents`;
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
  const why = decide(input);
  if (why) {
    const who = input.agent_type ? ` (subagent: ${input.agent_type})` : '';
    process.stderr.write(`Blocked by .claude/hooks/guard.mjs${who}: ${why}. ${ASK}\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
