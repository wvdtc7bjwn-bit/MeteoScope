import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { rewriteDiscordMessageHistory } from "../workers/discord-realtime/src/rewriteHistory.js";

const sqlite = new DatabaseSync(":memory:");
const migration = name => readFile(new URL(`../workers/earthquake-realtime/migrations/${name}`, import.meta.url), "utf8");
sqlite.exec(await migration("0005_discord_earthquake_notifications.sql"));
const payload = JSON.stringify({ content: "地震情報\n<@&123456789012345678>",
  allowed_mentions: { roles: ["123456789012345678"] }, embeds: [{ title: "地震情報" }] });
const insert = sqlite.prepare(`INSERT INTO discord_earthquake_notifications
  (event_id, source_date, entry_url, entry_updated, payload_json, status, discord_message_id, created_at, updated_at)
  VALUES (?, '2026-12-19', '', '', ?, ?, ?, '', '')`);
for (const [id, status, message] of [["a", "sent", "111"], ["b", "sent", "222"], ["c", "pending", null]]) {
  insert.run(id, payload, status, message);
}
sqlite.exec(await migration("0007_discord_message_rewrites.sql"));
const db = { prepare(sql) {
  const statement = sqlite.prepare(sql); let args = [];
  return { bind(...values) { args = values; return this; },
    async all() { return { results: statement.all(...args) }; },
    async run() { return { meta: { changes: Number(statement.run(...args).changes) } }; } };
} };
const env = { EQ_D1: db, DISCORD_EARTHQUAKE_WEBHOOK_URL: "https://discord.com/api/webhooks/123/token" };
const now = Date.parse("2026-12-19T00:00:00Z");
const calls = [];
const fetchImpl = async (url, init) => {
  calls.push(String(url));
  assert.equal(init.method, "PATCH");
  const body = JSON.parse(init.body);
  assert.equal(body.content, "地震情報");
  assert.deepEqual(body.allowed_mentions, { parse: [] });
  return String(url).endsWith("/222") ? Response.json({ retry_after: 90 }, { status: 429 }) : Response.json({ id: "111" });
};
assert.deepEqual(await rewriteDiscordMessageHistory(env, { now, fetchImpl }), { edited: 1, missing: 0, retry: 1, failed: 0 });
assert.equal(calls.length, 2);
assert.deepEqual(await rewriteDiscordMessageHistory(env, { now, fetchImpl }), { edited: 0, missing: 0, retry: 0, failed: 0 });
const missing = await rewriteDiscordMessageHistory(env, { now: now + 91_000, fetchImpl: async () => new Response(null, { status: 404 }) });
assert.equal(missing.missing, 1);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM discord_message_rewrites WHERE payload_json IS NOT NULL").get().n, 0);
sqlite.close();
console.log("Discord historical message edits passed.");
