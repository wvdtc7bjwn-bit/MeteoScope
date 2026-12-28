import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { recordDailyUsage, readDailyUsage, cleanupDailyUsage } from '../functions/_shared/dailyUsage.js';

const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../migrations/0014_daily_usage.sql', import.meta.url), 'utf8'));
const db = { prepare(query) {
  const statement = sql.prepare(query);
  let values = [];
  return { bind(...args) { values = args; return this; }, async run() { return statement.run(...values); },
    async all() { return { results: statement.all(...values) }; } };
} };
const today = new Date('2026-12-28T12:00:00Z');
const a = 'a'.repeat(32), b = 'b'.repeat(32);
await recordDailyUsage(db, a, 'radar', today);
await recordDailyUsage(db, a, 'radar', today);
await recordDailyUsage(db, a, 'earthquake', today);
await recordDailyUsage(db, b, 'radar', today);
assert.equal(await recordDailyUsage(db, a, 'invalid', today), false);
assert.equal(await recordDailyUsage(db, 'invalid', 'radar', today), false);
const usage = await readDailyUsage(db, today);
assert.equal(usage.days[0].users, 2);
assert.equal(usage.tabs.find(row => row.tab === 'radar').users, 2);
assert.equal(usage.tabs.find(row => row.tab === 'earthquake').users, 1);
await cleanupDailyUsage(db, new Date('2027-04-01T00:00:00Z'));
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM daily_tab_usage').get().n, 0);
console.log('Daily usage tests passed');
