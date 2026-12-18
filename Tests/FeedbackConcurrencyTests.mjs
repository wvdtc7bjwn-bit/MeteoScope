import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestPost, onRequestGet } from "../functions/api/public/feedback.js";
import { mutateFeedback } from "../functions/_shared/feedbackStore.js";

// Exercise the actual SQL, including conditional updates and the rate-limit upsert.
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
  CREATE TABLE app_records (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE quiz_rate_limits (
    bucket TEXT NOT NULL, client_hash TEXT NOT NULL, request_count INTEGER NOT NULL,
    expires_at TEXT NOT NULL, PRIMARY KEY (bucket, client_hash)
  );
`);
const db = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bind = (...values) => ({
      async first() { return statement.get(...values) ?? null; },
      async run() { return { meta: { changes: Number(statement.run(...values).changes) } }; }
    });
    return { bind };
  }
};
const env = { NOTIFICATIONS_DB: db, FEEDBACK_RATE_LIMIT_SECRET: "test-only-secret" };
function request(message, ip = "192.0.2.1") {
  return new Request("https://meteoscope.pages.dev/api/public/feedback", {
    method: "POST",
    headers: { Origin: "https://meteoscope.pages.dev", "CF-Connecting-IP": ip },
    body: JSON.stringify({ message })
  });
}
const responses = await Promise.all(Array.from({ length: 5 }, (_, index) =>
  onRequestPost({ request: request(`Report ${index}`), env })));
assert.deepEqual(responses.map(response => response.status), [200, 200, 200, 200, 200]);
const tickets = await Promise.all(responses.map(response => response.json()));
assert.equal(new Set(tickets.map(ticket => ticket.id)).size, 5);
const stored = () => JSON.parse(sqlite.prepare("SELECT value FROM app_records WHERE key = 'user-feedback'").get().value);
assert.equal(stored().length, 5);
assert.equal((await onRequestPost({ request: request("Another report"), env })).status, 429);
assert.equal((await onRequestPost({ request: request(42, "192.0.2.2"), env })).status, 400);
assert.equal((await onRequestPost({ request: request("Missing secret"), env: { NOTIFICATIONS_DB: db } })).status, 503);
const oversized = new Request("https://meteoscope.pages.dev/api/public/feedback", {
  method: "POST", headers: { "CF-Connecting-IP": "192.0.2.3" }, body: "x".repeat(8193)
});
assert.equal((await onRequestPost({ request: oversized, env })).status, 413);

// An admin edit racing with a submission must preserve both changes.
await Promise.all([
  mutateFeedback(db, entries => ({
    next: entries.map(entry => entry.id === tickets[0].id ? { ...entry, status: "reviewing" } : entry)
  })),
  onRequestPost({ request: request("Concurrent report", "192.0.2.4"), env })
]);
assert.equal(stored().length, 6);
assert.equal(stored().find(entry => entry.id === tickets[0].id).status, "reviewing");
const lookup = await onRequestGet({
  request: new Request(`https://meteoscope.pages.dev/api/public/feedback?id=${tickets[0].id}`), env
});
assert.equal((await lookup.json()).feedback[0].status, "reviewing");
sqlite.prepare("UPDATE app_records SET value = ? WHERE key = ?").run("{invalid", "user-feedback");
await assert.rejects(mutateFeedback(db, () => ({ next: [] })));
assert.equal(sqlite.prepare("SELECT value FROM app_records WHERE key = 'user-feedback'").get().value, "{invalid");
sqlite.close();
console.log("Feedback concurrency, validation and rate limit tests passed.");
