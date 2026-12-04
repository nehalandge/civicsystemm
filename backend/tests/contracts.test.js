import test from 'node:test';
import assert from 'node:assert/strict';
import { categories, categoryDepartment, departments, roles, statuses, transitions, wards } from '../src/constants.js';
import { app } from '../src/app.js';

test('pilot enums stay aligned with the documented product vocabulary', () => {
  assert.equal(categories.length, 4); assert.equal(wards.length, 4); assert.equal(departments.length, 4);
  assert.ok(roles.includes('operations_lead')); assert.ok(statuses.includes('pending_verification'));
  assert.equal(categoryDepartment.Streetlights, 'Electrical / Streetlights');
});

test('case lifecycle only permits declared transitions', () => {
  assert.deepEqual(transitions.submitted, ['under_triage', 'assigned', 'info_requested', 'rejected', 'withdrawn']);
  assert.ok(transitions.pending_verification.includes('resolved'));
  assert.deepEqual(transitions.withdrawn, []);
});

test('unknown API routes use the standard error envelope and correlation ID', async (t) => {
  const server = app.listen(0); t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/no-such-route`, { headers: { 'x-correlation-id': 'corr-test-123' } });
  assert.equal(response.status, 404); assert.equal(response.headers.get('x-correlation-id'), 'corr-test-123');
  const body = await response.json(); assert.equal(body.success, false); assert.equal(body.code, 'NOT_FOUND'); assert.equal(body.correlationId, 'corr-test-123');
});

test('case endpoints reject anonymous callers before accessing case data', async (t) => {
  const server = app.listen(0); t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/cases`);
  assert.equal(response.status, 401); assert.equal((await response.json()).code, 'UNAUTHENTICATED');
});

test('self-registration rejects privilege fields before touching persistence', async (t) => {
  const server = app.listen(0); t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Citizen', email: 'citizen@example.org', password: 'secure-password', role: 'admin' }),
  });
  assert.equal(response.status, 400); assert.equal((await response.json()).code, 'VALIDATION_ERROR');
});
