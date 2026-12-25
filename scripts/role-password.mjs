// Sets up a database login password without the password ever reaching Supabase (D-198).
//
// Run by Gordon in his own terminal: `pnpm db:role-password veryheard_api` (or `veryheard_ingest`, D-231). It generates
// a long random password and prints it once (for the password manager and the role's secret), then prints an
// `alter role … with password 'SCRAM-SHA-256$…'` statement to paste into the Supabase SQL editor. Postgres stores
// that SCRAM-SHA-256 verifier as it is and checks logins against it, so logs and the editor's history hold only the
// verifier, never the password. Nothing is written to disk, and the script refuses to run without a terminal, so an
// agent or a pipe never sees a password.
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ALLOWED_ROLES = ['veryheard_api', 'veryheard_ingest'];
// Where veryheard_ingest's password goes besides the password manager (D-231, docs/delivery/runbooks/supabase.md);
// these replace the API's two lines in step 1 below.
const INGEST_SAVE_LINES = [
  '1. Password for veryheard_ingest. Save it in your password manager and in INGEST_DATABASE_URL, the transaction',
  '   pooler URL with user veryheard_ingest.<ref>: in the GitHub Environment (on dev, as a function secret on',
  '   veryheard-dev). It is not shown again:',
];
const ITERATIONS = 4096; // Postgres's default scram_iterations

// 30 random bytes → 40 URL-safe base64 characters: no quote, backslash or space, and ASCII only, so SASLprep leaves
// it unchanged and the verifier below is exactly what Postgres computes.
export function generatePassword() {
  return randomBytes(30).toString('base64url');
}

// RFC 5802 / RFC 7677: SCRAM-SHA-256$<iterations>:<salt>$<StoredKey>:<ServerKey>, all base64.
export function scramVerifier(password, salt = randomBytes(16), iterations = ITERATIONS) {
  const salted = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  const clientKey = createHmac('sha256', salted).update('Client Key').digest();
  const storedKey = createHash('sha256').update(clientKey).digest();
  const serverKey = createHmac('sha256', salted).update('Server Key').digest();
  const b64 = (buf) => buf.toString('base64');
  return `SCRAM-SHA-256$${iterations}:${b64(salt)}$${b64(storedKey)}:${b64(serverKey)}`;
}

// Step 1 of the instructions names where the password goes; lines 1 and 2 are the API's, replaced for the ingest role.
export function withSaveLines(role, lines) {
  return role === 'veryheard_ingest' ? [lines[0], ...INGEST_SAVE_LINES, ...lines.slice(3)] : lines;
}

export function alterRoleStatement(role, verifier) {
  if (!ALLOWED_ROLES.includes(role)) throw new Error(`only ${ALLOWED_ROLES.join(', ')} can be set up here`);
  if (!/^SCRAM-SHA-256\$\d+:[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/.test(verifier)) {
    throw new Error('not a SCRAM-SHA-256 verifier');
  }
  return `alter role ${role} with password '${verifier}';`;
}

function main(argv) {
  const role = argv[0] ?? '';
  if (!ALLOWED_ROLES.includes(role)) {
    process.stderr.write(`role-password: only ${ALLOWED_ROLES.join(', ')} can be set up here\n`);
    return 1;
  }
  if (!process.stdout.isTTY || !process.stdin.isTTY) {
    process.stderr.write('role-password: needs a terminal: Gordon runs it himself, never a script or an agent\n');
    return 1;
  }
  const password = generatePassword();
  const sql = alterRoleStatement(role, scramVerifier(password));
  const lines = [
    '',
    `1. Password for ${role}. Save it in your password manager and in Vercel as a sensitive variable (on dev, also in`,
    '   apps/api/.env.local as part of DATABASE_URL). It is not shown again:',
    '',
    `   ${password}`,
    '',
    '2. Paste this into the Supabase SQL editor of the project you are setting up and run it:',
    '',
    `   ${sql}`,
    '',
    '3. Clear this terminal (Cmd+K; in tmux also `tmux clear-history`) once both are saved.',
    '',
  ];
  process.stdout.write(withSaveLines(role, lines).join('\n'));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2));
}
