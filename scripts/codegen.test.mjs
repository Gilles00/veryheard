// Tests for `pnpm codegen` (M0.5b): the templates write the package files, the committed package matches them, and
// the generated client builds the URL of `GET /v1/health`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import { generatorConfig, PACKAGE_DIR, TEMPLATE_FILES, TEMPLATES, writeTemplates } from './codegen/index.mjs';

const read = (path) => readFileSync(path, 'utf8');

describe('codegen templates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vh-codegen-'));
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('writes package.json, tsconfig files, README.md and src/index.ts', () => {
    writeTemplates(dir);
    assert.deepEqual(TEMPLATE_FILES.toSorted(), [
      'README.md',
      'package.json',
      'src/index.ts',
      'tsconfig.build.json',
      'tsconfig.json',
    ]);
    for (const file of TEMPLATE_FILES) assert.equal(read(join(dir, file)), read(join(TEMPLATES, file)), file);
  });

  it('the committed package holds exactly the template files (nobody edited them by hand)', () => {
    for (const file of TEMPLATE_FILES) assert.equal(read(join(PACKAGE_DIR, file)), read(join(TEMPLATES, file)), file);
  });

  it('the package says it is generated and exports the compiled dist/', () => {
    assert.match(read(join(TEMPLATES, 'README.md')), /Generated\. Do not edit\./);
    const pkg = JSON.parse(read(join(TEMPLATES, 'package.json')));
    assert.deepEqual(pkg.exports['.'], { types: './dist/index.d.ts', default: './dist/index.js' });
    assert.deepEqual(Object.keys(pkg.dependencies ?? {}), [], 'the generated client has no runtime dependencies');
  });

  it('src/index.ts reads no environment', () => {
    assert.doesNotMatch(read(join(TEMPLATES, 'src', 'index.ts')), /process\.env|import\.meta\.env/);
  });
});

describe('generator config', () => {
  it('uses the fetch client with no base URL baked in, and the bundled contract as input', () => {
    const config = generatorConfig();
    assert.equal(config.input, join(PACKAGE_DIR, '..', '..', 'build', 'openapi.json'));
    assert.equal(config.output.path, join(PACKAGE_DIR, 'src', 'generated'));
    assert.deepEqual(config.plugins[0], { name: '@hey-api/client-fetch', baseUrl: false });
  });
});

describe('generated client', () => {
  it('builds the URL of GET /v1/health from the base URL the app passes', async () => {
    const { createApiClient, getHealth } = await import(join(PACKAGE_DIR, 'dist', 'index.js'));
    const seen = [];
    const fetch = async (request) => {
      seen.push(request);
      return Response.json({ status: 'ok' });
    };
    const client = createApiClient({ baseUrl: 'https://api.staging.veryheard.com', fetch });

    const { data, error } = await getHealth({ client });

    assert.equal(error, undefined);
    assert.deepEqual(data, { status: 'ok' });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].method, 'GET');
    assert.equal(seen[0].url, 'https://api.staging.veryheard.com/v1/health');
  });
});
