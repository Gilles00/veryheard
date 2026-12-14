// `pnpm check:bundles` (M0.6d, D-129, D-221): fails when the browser build of a web app (`.next/static`) holds a
// secret. It looks for secret-shaped strings, the names of server-only variables, and the values of those variables
// when they are set. A finding names the file and the kind, never the matched text: that could be the secret itself.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const APPS = ['customer', 'workspace', 'console'];

/** Server-only variables (docs/architecture/environments-and-config.md §3) that must never reach a browser. */
export const SERVER_ONLY_NAMES = [
  'API_BASE_URL',
  'BREVO_API_KEY',
  'BREVO_WEBHOOK_TOKEN',
  'CLAIM_TOKEN_PEPPER',
  'CRON_SECRET',
  'DATABASE_URL',
  'DEV_TEST_PASSWORD',
  'DJANGO_SECRET_KEY',
  'FCM_SERVICE_ACCOUNT_JSON',
  'GOOGLE_MAPS_SERVER_KEY',
  'INTERNAL_JOBS_HMAC_SECRET',
  'META_APP_SECRET',
  'OTP_PEPPER',
  'R2_SECRET_ACCESS_KEY',
  'RATE_LIMIT_SUBJECT_PEPPER',
  'SEND_EMAIL_HOOK_SECRET',
  'SENTRY_AUTH_TOKEN',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'SUPABASE_ACCESS_TOKEN',
  'SUPABASE_DB_PASSWORD',
  'SUPABASE_SECRET_KEY',
  'TURNSTILE_SECRET_KEY',
  'VAPID_PRIVATE_KEY',
  'VERCEL_AUTOMATION_BYPASS_SECRET',
  'VERCEL_TOKEN',
  'WHATSAPP_VERIFY_TOKEN',
];

/** Secret-shaped strings, whatever variable they came from. */
const PATTERNS = [
  ['a Supabase secret key', /sb_secret_/],
  ['the service_role key or claim', /service_role/],
  ['a JWT', /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/],
  ['a Stripe secret key', /\b[rs]k_(?:live|test)_[\dA-Za-z]{10,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile()) yield path;
  }
}

/** Findings for one browser build directory: `{ file, kind }`, never the matched text. */
export function scan(dir, env = process.env) {
  const values = SERVER_ONLY_NAMES.map((name) => [name, env[name]]).filter(([, value]) => (value ?? '').length >= 8);
  const findings = [];
  for (const file of files(dir)) {
    const text = readFileSync(file, 'utf8');
    for (const [kind, pattern] of PATTERNS) if (pattern.test(text)) findings.push({ file, kind });
    for (const name of SERVER_ONLY_NAMES) {
      if (new RegExp(`\\b${name}\\b`).test(text)) findings.push({ file, kind: `the name ${name}` });
    }
    for (const [name, value] of values) {
      if (text.includes(value)) findings.push({ file, kind: `the value of ${name}` });
    }
  }
  return findings;
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  let failed = false;
  for (const app of APPS) {
    const dir = join(root, 'apps', app, '.next', 'static');
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      console.error(`${app}: no browser build at ${relative(root, dir)}; run pnpm build first`);
      failed = true;
      continue;
    }
    const findings = scan(dir);
    for (const { file, kind } of findings) console.error(`${app}: ${relative(root, file)} holds ${kind}`);
    if (findings.length > 0) failed = true;
    else console.log(`${app}: no secret in the browser build`);
  }
  if (failed) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
