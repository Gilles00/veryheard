// Licence check for JS dependencies (the root workspace and the CI-only .github/deploy-tools), run by ci.yml's
// `security` job. It stands in for the licence half of GitHub's dependency review, which needs paid GitHub Code
// Security on a private repository; osv-scanner covers known vulnerabilities. The allow-list is read from the
// dependency-review step in ci.yml, so both checks use one list. Usage: node scripts/check-licences.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The `allow-licenses:` list of the dependency-review step in ci.yml. */
export function allowedLicences(workflow) {
  const line = /^\s*allow-licenses:\s*(.+)$/m.exec(workflow)?.[1];
  if (line === undefined) throw new Error('No allow-licenses list in .github/workflows/ci.yml');
  return new Set(
    line
      .split(',')
      .map((licence) => licence.trim())
      .filter(Boolean),
  );
}

/**
 * Whether an SPDX licence expression is allowed: `A OR B` needs one allowed side, `A AND B` needs both; parentheses
 * group. Anything else (unknown, custom, empty) is refused.
 */
export function isAllowed(expression, allowed) {
  const tokens = expression.replaceAll('(', ' ( ').replaceAll(')', ' ) ').trim().split(/\s+/);
  let position = 0;
  const peek = () => tokens[position];
  function term() {
    const token = tokens[position++];
    if (token === '(') {
      const value = or();
      if (tokens[position++] !== ')') throw new SyntaxError(expression);
      return value;
    }
    if (token === undefined || ['AND', 'OR', ')'].includes(token)) throw new SyntaxError(expression);
    return allowed.has(token);
  }
  function and() {
    let value = term();
    while (peek() === 'AND') {
      position++;
      value = term() && value;
    }
    return value;
  }
  function or() {
    let value = and();
    while (peek() === 'OR') {
      position++;
      value = and() || value;
    }
    return value;
  }
  try {
    const value = or();
    return position === tokens.length && value;
  } catch {
    return false;
  }
}

function listLicences(args) {
  const output = execFileSync('pnpm', ['licenses', 'list', '--json', ...args], { cwd: root, encoding: 'utf8' });
  const listing = JSON.parse(output || '{}');
  // Both workspaces have dependencies: an empty listing means the packages were not fetched, not that all is well.
  if (Object.keys(listing).length === 0) throw new Error(`pnpm licenses list ${args.join(' ')} listed nothing`);
  return listing;
}

/** `name@version (licence)` for every package whose licence is not allowed. */
export function refused(listing, allowed) {
  return Object.entries(listing).flatMap(([licence, packages]) =>
    isAllowed(licence, allowed) ? [] : packages.map((pkg) => `${pkg.name}@${pkg.versions.join(', ')} (${licence})`),
  );
}

// Run only when called as a script (the tests import the functions). Compared as file URLs of real paths, so a path
// with spaces or a symlink cannot make the check skip itself and exit 0.
const invoked = process.argv[1] === undefined ? '' : pathToFileURL(realpathSync(process.argv[1])).href;
if (import.meta.url === invoked) {
  const allowed = allowedLicences(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  const problems = [
    ...refused(listLicences(['--recursive']), allowed),
    ...refused(listLicences(['--dir', '.github/deploy-tools']), allowed),
  ];
  if (problems.length > 0) {
    console.error(`Licences outside the allow-list in ci.yml:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('Every JS dependency has an allowed licence.');
}
