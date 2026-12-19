CREATE TABLE IF NOT EXISTS discord_message_rewrites (
  event_id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  payload_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  lease_until TEXT,
  last_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_discord_message_rewrites_pending
ON discord_message_rewrites(status, next_attempt_at);

-- Only existing messages with a known webhook message ID can be edited.
INSERT OR IGNORE INTO discord_message_rewrites (event_id, message_id, payload_json)
SELECT event_id, discord_message_id, payload_json
FROM discord_earthquake_notifications
WHERE status = 'sent' AND discord_message_id IS NOT NULL AND discord_message_id <> '';
