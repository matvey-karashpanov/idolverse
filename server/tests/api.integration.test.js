import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { findFreePort, startTestApi, assertTestConfiguration } from '../test-support.js';

const skipReason = (() => {
  try { assertTestConfiguration(); return false; }
  catch (error) { return error.message; }
})();

describe('REST API integration', { skip: skipReason }, () => {
  let baseUrl;
  let server;
  let adminCookie;

  before(async () => {
    const port = await findFreePort();
    ({ baseUrl, server } = await startTestApi(port));
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_ADMIN_PASSWORD }),
    });
    assert.equal(response.status, 200, 'test admin credentials should log in');
    adminCookie = response.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(adminCookie, 'login should create a session cookie');
  });

  after(() => server?.kill('SIGTERM'));

  it('creates, reads, updates, and deletes a news record through HTTP', async () => {
    const id = `api-test-${randomUUID()}`;
    const request = async (method, body) => fetch(`${baseUrl}/api/admin/news/${id}`, {
      method,
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const created = await request('POST', { title: 'API test article', summary: 'Created by the API integration test.' });
    assert.equal(created.status, 200);
    const listing = await fetch(`${baseUrl}/api/news`);
    assert.equal(listing.status, 200);
    assert.ok((await listing.json()).some((item) => item.id === id && item.title === 'API test article'));

    const updated = await request('PUT', { title: 'Updated API test article', summary: 'Updated by the API integration test.' });
    assert.equal(updated.status, 200);
    const updatedList = await (await fetch(`${baseUrl}/api/news`)).json();
    assert.ok(updatedList.some((item) => item.id === id && item.title === 'Updated API test article'));

    const deleted = await request('DELETE');
    assert.equal(deleted.status, 200);
    const deletedList = await (await fetch(`${baseUrl}/api/news`)).json();
    assert.ok(!deletedList.some((item) => item.id === id));
  });

  it('rejects invalid input and a missing record with clear HTTP codes', async () => {
    const invalid = await fetch(`${baseUrl}/api/admin/news/${randomUUID()}`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).error);

    const missing = await fetch(`${baseUrl}/api/admin/news/${randomUUID()}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(missing.status, 404);
    assert.ok((await missing.json()).error);
  });
});
