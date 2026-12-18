// Keep the existing app_records format readable by older deployments.
export const FEEDBACK_KEY = "user-feedback";

export async function mutateFeedback(db, change) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await db.prepare("SELECT value FROM app_records WHERE key = ?").bind(FEEDBACK_KEY).first();
    const raw = row?.value ?? null;
    const entries = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(entries)) throw new Error("Invalid feedback storage");
    const result = change(entries);
    if (!result.next) return result;
    const value = JSON.stringify(result.next);
    const now = new Date().toISOString();
    const update = raw === null
      ? db.prepare("INSERT OR IGNORE INTO app_records (key, value, updated_at) VALUES (?, ?, ?)").bind(FEEDBACK_KEY, value, now)
      : db.prepare("UPDATE app_records SET value = ?, updated_at = ? WHERE key = ? AND value = ?").bind(value, now, FEEDBACK_KEY, raw);
    const written = await update.run();
    if (Number(written.meta?.changes ?? written.changes) === 1) return result;
  }
  throw new Error("Feedback storage conflict");
}
