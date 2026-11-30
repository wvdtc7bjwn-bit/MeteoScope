import { hashQuizRateLimitKey } from "./quizSecurity.js";

export async function requestRateLimit(request, db, { action, limit, windowSeconds, secret }) {
  const clientAddress = request.headers.get("CF-Connecting-IP") || "local";
  const clientHash = await hashQuizRateLimitKey(clientAddress, secret);
  const now = Math.floor(Date.now() / 1000);
  const windowEnd = Math.floor(now / windowSeconds) * windowSeconds + windowSeconds;
  const bucket = `${action}:${windowEnd - windowSeconds}`;
  const expiresAt = new Date((windowEnd + 60) * 1000).toISOString();
  const result = await db.prepare(
    `INSERT INTO quiz_rate_limits (bucket, client_hash, request_count, expires_at)
     VALUES (?1, ?2, 1, ?3)
     ON CONFLICT(bucket, client_hash) DO UPDATE SET request_count = request_count + 1
     WHERE request_count < ?4
     RETURNING request_count`
  ).bind(bucket, clientHash, expiresAt, limit).first();
  return { allowed: Boolean(result), retryAfter: windowEnd - now };
}
