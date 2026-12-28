import { hashQuizPassword, verifyQuizPassword, randomQuizToken, constantTimeEqual } from './quizSecurity.js';

const KEY = 'admin-password-v1';

export async function readAdminPassword(env) {
  const row = await env.NOTIFICATIONS_DB?.prepare('SELECT value FROM app_records WHERE key = ?').bind(KEY).first();
  if (!row) return null;
  const record = JSON.parse(row.value);
  if (!record.salt || !record.hash || !record.version) throw new Error('Invalid admin credential record');
  return record;
}

export async function verifyAdminPassword(password, env, record) {
  if (typeof password !== 'string' || password.length > 128) return false;
  return record ? verifyQuizPassword(password, record.salt, record.hash, env.ADMIN_SESSION_SECRET)
    : constantTimeEqual(password, env.ADMIN_PASSWORD);
}

export async function updateAdminPassword(env, previous, password) {
  if (!env.NOTIFICATIONS_DB) throw new Error('D1 unavailable');
  const salt = randomQuizToken(16);
  const record = { salt, hash: await hashQuizPassword(password, salt, env.ADMIN_SESSION_SECRET), version: randomQuizToken(16) };
  const db = env.NOTIFICATIONS_DB;
  const value = JSON.stringify(record);
  const now = new Date().toISOString();
  const result = previous
    ? await db.prepare('UPDATE app_records SET value = ?, updated_at = ? WHERE key = ? AND value = ?')
      .bind(value, now, KEY, JSON.stringify(previous)).run()
    : await db.prepare('INSERT OR IGNORE INTO app_records (key, value, updated_at) VALUES (?, ?, ?)')
      .bind(KEY, value, now).run();
  return Number(result.meta?.changes ?? result.changes) === 1 ? record : null;
}
