import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { onRequest as adminRequest } from "../functions/api/admin/[[path]].js";
import { onRequest as pushRequest, queueAdminPushBroadcast, runAdminPushBroadcasts } from "../functions/api/push/[[path]].js";

const sqlite = new DatabaseSync(":memory:");
class TestD1Statement {
  constructor(sql, values = []) { this.sql = sql; this.values = values; }
  bind(...values) { return new TestD1Statement(this.sql, values); }
  async first() { return sqlite.prepare(this.sql).get(...this.values) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.values) }; }
  async run() { return { meta: { changes: Number(sqlite.prepare(this.sql).run(...this.values).changes) } }; }
}
const db = {
  prepare: sql => new TestD1Statement(sql),
  async batch(statements) {
    sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) { sqlite.exec("ROLLBACK"); throw error; }
  }
};
const env = {
  NOTIFICATIONS_DB: db,
  ADMIN_PASSWORD: "test-password",
  ADMIN_SESSION_SECRET: "local-test-session-secret-32-characters"
};
const originalFetch = globalThis.fetch;
try {
  for (const name of ["0001_notification_storage.sql", "0002_app_storage.sql", "0003_admin_push_broadcasts.sql"]) {
    sqlite.exec(await readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  }
  const configs = await Promise.all(Array.from({ length: 2 }, () =>
    pushRequest({ request: new Request("https://example.test/api/push/config"), env }).then(response => response.json())));
  assert.equal(configs[0].enabled, true);
  assert.equal(configs[0].publicKey, configs[1].publicKey);
  const endpoint = "https://fcm.googleapis.com/fcm/send/test";
  const subscriptionId = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))
    .toString("base64url").slice(0, 32);
  sqlite.prepare("INSERT INTO push_subscriptions (id, data, updated_at) VALUES (?, ?, ?)")
    .run(subscriptionId, JSON.stringify({ id: subscriptionId, pushSubscription: { endpoint }, preferences: { adminBroadcast: true } }), new Date().toISOString());

  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 60 })).toString("base64url");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.ADMIN_SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))).toString("base64url");
  let release;
  let pushStarted;
  const started = new Promise(resolve => { pushStarted = resolve; });
  const responseGate = new Promise(resolve => { release = resolve; });
  let sends = 0;
  globalThis.fetch = async (url, options) => {
    // Workers with the project's compatibility date reject redirect: "error".
    assert.equal(typeof url, "string");
    assert.equal(options.redirect, "manual");
    sends += 1;
    pushStarted();
    await responseGate;
    return new Response(null, { status: 201 });
  };
  const tasks = [];
  const response = await adminRequest({
    request: new Request("https://example.test/api/admin/push/broadcasts", {
      method: "POST",
      headers: { Cookie: `weather_viewer_admin=${payload}.${signature}`, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Test", body: "Local test", url: "/" })
    }),
    env,
    waitUntil(task) { tasks.push(task); }
  });
  assert.equal(response.status, 202);
  const { broadcast } = await response.json();
  assert.equal(broadcast.status, "queued");
  assert.equal(tasks.length, 1);
  await started;
  assert.equal((await runAdminPushBroadcasts(env)).busy, true);
  release();
  await Promise.all(tasks);
  assert.equal(sends, 1);
  assert.equal(sqlite.prepare("SELECT status FROM admin_push_broadcasts").get().status, "completed");
  const pending = await pushRequest({
    request: new Request("https://example.test/api/push/pending", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint })
    }), env
  });
  assert.equal((await pending.json()).messages[0].title, "Test");

  globalThis.fetch = async () => new Response(null, { status: 503 });
  const retry = await queueAdminPushBroadcast(env, { title: "Retry", body: "Local test" });
  for (let i = 0; i < 3; i += 1) await runAdminPushBroadcasts(env, { broadcastID: retry.id });
  assert.deepEqual(
    { status: sqlite.prepare("SELECT status FROM admin_push_broadcasts WHERE id = ?").get(retry.id).status,
      failed: sqlite.prepare("SELECT failed_count FROM admin_push_broadcasts WHERE id = ?").get(retry.id).failed_count },
    { status: "completed", failed: 1 }
  );
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM push_pending_messages").get().count, 0);

  globalThis.fetch = async () => new Response(null, { status: 410 });
  const expired = await queueAdminPushBroadcast(env, { title: "Expired", body: "Local test" });
  await runAdminPushBroadcasts(env, { broadcastID: expired.id });
  assert.equal(sqlite.prepare("SELECT removed_count FROM admin_push_broadcasts WHERE id = ?").get(expired.id).removed_count, 1);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM push_subscriptions").get().count, 0);
} finally {
  globalThis.fetch = originalFetch;
  sqlite.close();
}
console.log("Admin push broadcast: queued response, exclusive delivery and pending message passed.");
