import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/api/admin/[[path]].js';

const sql = new DatabaseSync(':memory:');
sql.exec('CREATE TABLE app_records(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)');
sql.exec(readFileSync(new URL('../migrations/0005_quiz_accounts.sql', import.meta.url), 'utf8'));
const db = { prepare(query) {
  const statement = sql.prepare(query);
  let values = [];
  return { bind(...args) { values = args; return this; }, async first() { return statement.get(...values) ?? null; },
    async run() { return statement.run(...values); } };
} };
const env = { NOTIFICATIONS_DB: db, ADMIN_PASSWORD: 'initial-test-password', ADMIN_SESSION_SECRET: 'test-only-secret-32-characters-long' };
const origin = 'https://example.test';
async function call(route, method, body, cookie, requestOrigin = origin) {
  return onRequest({ env, request: new Request(`${origin}/api/admin/${route}`, {
    method, headers: { Origin: requestOrigin, ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {})
  }) });
}
const cookieOf = response => response.headers.get('set-cookie').split(';')[0];
const login = password => call('login', 'POST', { password });
const initial = await login(env.ADMIN_PASSWORD);
assert.equal(initial.status, 200);
const oldCookie = cookieOf(initial);
const body = { currentPassword: env.ADMIN_PASSWORD, newPassword: 'new-test-password-123', confirmPassword: 'new-test-password-123' };
assert.equal((await call('password', 'PUT', body)).status, 401);
assert.equal((await call('password', 'PUT', body, oldCookie, 'https://other.test')).status, 403);
assert.equal((await call('password', 'PUT', { ...body, currentPassword: 'wrong' }, oldCookie)).status, 403);
const changed = await call('password', 'PUT', body, oldCookie);
assert.equal(changed.status, 200);
const newCookie = cookieOf(changed);
assert.equal((await call('session', 'GET', null, oldCookie)).status, 200);
assert.equal((await (await call('session', 'GET', null, oldCookie)).json()).authenticated, false);
assert.equal((await (await call('session', 'GET', null, newCookie)).json()).authenticated, true);
assert.equal((await login(env.ADMIN_PASSWORD)).status, 401);
assert.equal((await login(body.newPassword)).status, 200);
const stored = sql.prepare('SELECT value FROM app_records').get().value;
assert.ok(!stored.includes(body.newPassword));
console.log('Admin password change tests passed');
