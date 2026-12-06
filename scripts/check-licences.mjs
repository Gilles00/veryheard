// Licence check for dependencies, run by ci.yml's `security` job: JS (the root workspace and the CI-only
// .github/deploy-tools) by default, Python (apps/api, after `uv sync --locked`) with --python (D-192, D-203). It stands
// in for the licence half of GitHub's dependency review, which needs paid GitHub Code Security on a private
// repository; osv-scanner covers known vulnerabilities. The allow-list and the named exceptions are read from the
// dependency-review step in ci.yml, so both checks use one list.
// Usage: node scripts/check-licences.mjs [--python]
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
 * The `allow-dependencies-licenses:` package URLs of the same step (`pkg:npm/<name>`, `pkg:pypi/<name>`): packages
 * allowed by name whatever their licence (D-203). Missing line → no exceptions.
 */
export function licenceExceptions(workflow) {
  const line = /^\s*allow-dependencies-licenses:\s*(.+)$/m.exec(workflow)?.[1] ?? '';
  return new Set(
    line
      .split(',')
      .map((purl) => purl.trim())
      .filter(Boolean)
      .map((purl) => (purl.startsWith('pkg:pypi/') ? `pkg:pypi/${pypiName(purl.slice('pkg:pypi/'.length))}` : purl)),
  );
}

/** PEP 503 name: lower case, runs of `-`, `_` and `.` as one `-`. */
export function pypiName(name) {
  return name.toLowerCase().replace(/[-_.]+/g, '-');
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

/** `name@version (licence)` for every package whose licence is not allowed and that is not an exception. */
export function refused(listing, allowed, exceptions = new Set()) {
  return Object.entries(listing).flatMap(([licence, packages]) =>
    isAllowed(licence, allowed)
      ? []
      : packages
          .filter((pkg) => !exceptions.has(`pkg:npm/${pkg.name}`))
          .map((pkg) => `${pkg.name}@${pkg.versions.join(', ')} (${licence})`),
  );
}

// Licence classifiers (PyPI trove) for packages without an SPDX `License-Expression`. "BSD License" does not say which
// BSD, so it passes only when both are allowed.
const CLASSIFIERS = new Map([
  ['License :: OSI Approved :: MIT License', 'MIT'],
  ['License :: OSI Approved :: MIT No Attribution License (MIT-0)', 'MIT-0'],
  ['License :: OSI Approved :: Apache Software License', 'Apache-2.0'],
  ['License :: OSI Approved :: BSD License', '(BSD-2-Clause AND BSD-3-Clause)'],
  ['License :: OSI Approved :: ISC License (ISCL)', 'ISC'],
  ['License :: OSI Approved :: Mozilla Public License 2.0 (MPL 2.0)', 'MPL-2.0'],
  ['License :: OSI Approved :: Python Software Foundation License', 'PSF-2.0'],
  ['License :: OSI Approved :: The Unlicense (Unlicense)', 'Unlicense'],
  ['License :: OSI Approved :: Zero-Clause BSD (0BSD)', '0BSD'],
  ['License :: CC0 1.0 Universal (CC0 1.0) Public Domain Dedication', 'CC0-1.0'],
]);

// Free-text `License` fields seen in the wild, spelled as SPDX identifiers.
const FREE_TEXT = [
  [/\bBSD 3-Clause\b/g, 'BSD-3-Clause'],
  [/\bBSD 2-Clause\b/g, 'BSD-2-Clause'],
  [/\bApache (?:License )?2\.0\b/g, 'Apache-2.0'],
];

/**
 * The licence of one installed Python package as an SPDX expression: `License-Expression` (PEP 639) first, then its
 * licence classifiers (two or more mean a choice, so OR), then the free-text `License` field. Anything that does not
 * come out as an allowed expression is refused, unknown or custom text included.
 */
export function pythonLicence(pkg) {
  if (pkg.expression) return pkg.expression.trim();
  const classifiers = (pkg.classifiers ?? []).filter((c) => c.startsWith('License ::'));
  if (classifiers.length > 0) {
    return classifiers.map((c) => CLASSIFIERS.get(c) ?? `LicenseRef-unknown(${c})`).join(' OR ');
  }
  let text = (pkg.license ?? '').trim();
  for (const [pattern, spdx] of FREE_TEXT) text = text.replace(pattern, spdx);
  return text;
}

/** `name@version (licence)` for every Python package whose licence is not allowed and that is not an exception. */
export function refusedPython(packages, allowed, exceptions = new Set()) {
  return packages.flatMap((pkg) => {
    if (exceptions.has(`pkg:pypi/${pypiName(pkg.name)}`)) return [];
    const licence = pythonLicence(pkg);
    return isAllowed(licence, allowed) ? [] : [`${pkg.name}@${pkg.version} (${licence || 'no licence'})`];
  });
}

// Run inside apps/api's environment: one JSON line with each installed distribution's licence metadata.
const DUMP_PYTHON = `
import importlib.metadata as m, json
rows = []
for d in m.distributions():
    md = d.metadata
    rows.append({"name": md["Name"], "version": md["Version"], "expression": md.get("License-Expression"),
                 "license": md.get("License"), "classifiers": md.get_all("Classifier") or []})
print(json.dumps(rows))
`;

function listPython() {
  const output = execFileSync('uv', ['run', '--locked', '--directory', 'apps/api', 'python', '-I', '-c', DUMP_PYTHON], {
    cwd: root,
    encoding: 'utf8',
  });
  const packages = JSON.parse(output || '[]');
  // apps/api has dependencies: an empty listing means the environment was not built, not that all is well.
  if (packages.length === 0) throw new Error('apps/api listed no installed Python packages');
  return packages;
}

// Run only when called as a script (the tests import the functions). Compared as file URLs of real paths, so a path
// with spaces or a symlink cannot make the check skip itself and exit 0.
const invoked = process.argv[1] === undefined ? '' : pathToFileURL(realpathSync(process.argv[1])).href;
if (import.meta.url === invoked) {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const allowed = allowedLicences(workflow);
  const exceptions = licenceExceptions(workflow);
  const python = process.argv.includes('--python');
  const problems = python
    ? refusedPython(listPython(), allowed, exceptions)
    : [
        ...refused(listLicences(['--recursive']), allowed, exceptions),
        ...refused(listLicences(['--dir', '.github/deploy-tools']), allowed, exceptions),
      ];
  if (problems.length > 0) {
    console.error(`Licences outside the allow-list in ci.yml:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Every ${python ? 'Python' : 'JS'} dependency has an allowed licence.`);
}
