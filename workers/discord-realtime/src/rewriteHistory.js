import { normalizeDiscordNotificationPayload, parseDiscordWebhookUrl } from "../../earthquake-realtime/src/discordEarthquakeNotifications.js";

const MAX_ATTEMPTS = 8;
const LEASE_MS = 60_000;

// The migration snapshots known message IDs. This path only edits existing
// messages and never creates a new Discord message.
export async function rewriteDiscordMessageHistory(env, options = {}) {
  const webhook = parseDiscordWebhookUrl(env?.DISCORD_EARTHQUAKE_WEBHOOK_URL);
  if (!webhook || !env.EQ_D1) return { enabled: false };
  const db = env.EQ_D1;
  const now = Number(options.now ?? Date.now());
  const timestamp = new Date(now).toISOString();
  const lease = new Date(now + LEASE_MS).toISOString();
  const rows = await db.prepare(`
    SELECT event_id, message_id, payload_json, attempts FROM discord_message_rewrites
    WHERE (status = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
       OR (status = 'sending' AND lease_until <= ?)
    ORDER BY event_id LIMIT 4
  `).bind(timestamp, timestamp).all();
  const stats = { edited: 0, missing: 0, retry: 0, failed: 0 };
  for (const row of rows?.results ?? []) {
    const claim = await db.prepare(`
      UPDATE discord_message_rewrites SET status = 'sending', lease_until = ?
      WHERE event_id = ? AND ((status = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
        OR (status = 'sending' AND lease_until <= ?))
    `).bind(lease, row.event_id, timestamp, timestamp).run();
    if (Number(claim?.meta?.changes) !== 1) continue;
    const attempts = Number(row.attempts) + 1;
    let status = "failed", reason = "invalid_payload", next = null;
    try {
      const payload = normalizeDiscordNotificationPayload(JSON.parse(row.payload_json));
      if (!Array.isArray(payload?.embeds) || !/^\d+$/u.test(String(row.message_id))) throw new Error("invalid_payload");
      const url = new URL(webhook);
      url.pathname = `${url.pathname.replace(/\/$/u, "")}/messages/${row.message_id}`;
      const response = await (options.fetchImpl ?? fetch)(url, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: payload.content, embeds: payload.embeds,
          allowed_mentions: { parse: [] }, attachments: [] }), signal: AbortSignal.timeout(8000)
      });
      if (response.ok) { status = "edited"; reason = null; }
      else if (response.status === 404) { status = "missing"; reason = "discord_404"; }
      else {
        reason = `discord_${response.status}`;
        if ((response.status === 429 || response.status >= 500) && attempts < MAX_ATTEMPTS) {
          status = "retry";
          let seconds = Number(response.headers.get("retry-after"));
          if (response.status === 429) {
            const body = await response.json().catch(() => null);
            seconds = Number(body?.retry_after) || seconds;
          }
          next = new Date(now + Math.max(60_000, Number.isFinite(seconds) ? seconds * 1000 : 0)).toISOString();
        }
      }
    } catch {
      if (attempts < MAX_ATTEMPTS) {
        status = "retry"; reason = "rewrite_error"; next = new Date(now + 60_000).toISOString();
      }
    }
    await db.prepare(`
      UPDATE discord_message_rewrites SET status = ?, attempts = ?, next_attempt_at = ?,
        lease_until = NULL, last_error = ?, payload_json = CASE WHEN ? IN ('edited', 'missing', 'failed') THEN NULL ELSE payload_json END
      WHERE event_id = ? AND status = 'sending' AND lease_until = ?
    `).bind(status === "retry" ? "pending" : status, attempts, next, reason, status, row.event_id, lease).run();
    stats[status]++;
  }
  return stats;
}
