import { test } from 'node:test';
import assert from 'node:assert/strict';
import veryheardPlugin, { authLists401, isSecured } from './redocly-plugin.mjs';

const UNAUTHORIZED = { $ref: '../components/errors.yaml#/Unauthorized' };

/** Runs one rule over a document's security and one operation; returns the reported messages. */
function run(current, documentSecurity, operation) {
  const reports = [];
  const ctx = {
    location: { child: (path) => path },
    report: (problem) => reports.push(problem),
  };
  const visitor = authLists401(current)();
  visitor.Root.enter({ security: documentSecurity });
  visitor.Operation.enter(operation, ctx);
  return reports;
}

test('an operation without its own security inherits the document security', () => {
  assert.equal(isSecured({}, [{ bearer: [] }]), true);
  assert.equal(isSecured({}, []), false);
  assert.equal(isSecured({}, undefined), false);
});

test('an explicit empty security makes the operation public', () => {
  assert.equal(isSecured({ security: [] }, [{ bearer: [] }]), false);
  assert.equal(isSecured({ security: [{ bearerOrAnonymous: [] }] }, []), true);
});

test('an M1 operation inheriting bearer without 401 is reported at its responses', () => {
  const reports = run(true, [{ bearer: [] }], { 'x-milestone': 'M1', responses: { 200: {} } });
  assert.equal(reports.length, 1);
  assert.deepEqual(reports[0].location, ['responses']);
});

test('an M0 operation with its own security and a 401 passes', () => {
  const operation = {
    'x-milestone': 'M0',
    security: [{ bearerOrAnonymous: [] }],
    responses: { 200: {}, 401: UNAUTHORIZED },
  };
  assert.deepEqual(run(true, [], operation), []);
});

test('a public M1 operation needs no 401', () => {
  const operation = { 'x-milestone': 'M1', security: [], responses: { 200: {} } };
  assert.deepEqual(run(true, [{ bearer: [] }], operation), []);
});

test('the current rule skips later milestones and the later rule skips M0 and M1', () => {
  const later = { 'x-milestone': 'M3', responses: { 200: {} } };
  const now = { 'x-milestone': 'M1', responses: { 200: {} } };
  assert.deepEqual(run(true, [{ bearer: [] }], later), []);
  assert.equal(run(false, [{ bearer: [] }], later).length, 1);
  assert.deepEqual(run(false, [{ bearer: [] }], now), []);
});

test('an operation without x-milestone falls to the later rule', () => {
  const operation = { responses: { 200: {} } };
  assert.deepEqual(run(true, [{ bearer: [] }], operation), []);
  assert.equal(run(false, [{ bearer: [] }], operation).length, 1);
});

test('the plugin registers both rules for OpenAPI 3', () => {
  const plugin = veryheardPlugin();
  assert.equal(plugin.id, 'veryheard');
  assert.deepEqual(Object.keys(plugin.rules.oas3).sort(), ['auth-401-current', 'auth-401-later']);
});
