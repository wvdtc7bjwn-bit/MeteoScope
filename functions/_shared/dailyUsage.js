import { hashQuizToken } from './quizSecurity.js';

export const USAGE_TABS = ['amedas', 'warnings', 'radar', 'typhoon', 'earthquake'];
export const USAGE_RETENTION_DAYS = 90;

export async function recordDailyUsage(db, visitor, tab, now = new Date()) {
  if (!USAGE_TABS.includes(tab) || !/^[a-f0-9]{32}$/u.test(visitor)) return false;
  const day = now.toISOString().slice(0, 10);
  const hash = await hashQuizToken(`${day}:${visitor}`);
  await db.prepare('INSERT OR IGNORE INTO daily_tab_usage (day, visitor_hash, tab) VALUES (?, ?, ?)')
    .bind(day, hash, tab).run();
  return true;
}

export async function readDailyUsage(db, now = new Date()) {
  const start = new Date(now.getTime() - 29 * 86400000).toISOString().slice(0, 10);
  const result = await db.prepare(`SELECT day, tab, COUNT(*) AS users FROM daily_tab_usage
    WHERE day >= ? GROUP BY day, tab ORDER BY day DESC`).bind(start).all();
  const totals = await db.prepare(`SELECT day, COUNT(DISTINCT visitor_hash) AS users FROM daily_tab_usage
    WHERE day >= ? GROUP BY day ORDER BY day DESC`).bind(start).all();
  return { tabs: result.results ?? [], days: totals.results ?? [], timezone: 'UTC' };
}

export async function cleanupDailyUsage(db, now = new Date()) {
  const cutoff = new Date(now.getTime() - USAGE_RETENTION_DAYS * 86400000).toISOString().slice(0, 10);
  await db.prepare('DELETE FROM daily_tab_usage WHERE day < ?').bind(cutoff).run();
}
