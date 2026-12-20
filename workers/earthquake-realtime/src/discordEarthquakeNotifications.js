import {
  getEarthquakeIntensityColor,
  getEarthquakeIntensityLabel,
  getEarthquakeIntensityRank
} from "../../../src/earthquakeIntensity.js";

const DISCORD_NOTIFICATION_LIMIT = 4;
const DISCORD_FETCH_TIMEOUT_MS = 8_000;
const DISCORD_MAX_ATTEMPTS = 8;
const DISCORD_MAX_RETRY_MS = 60 * 60 * 1000;
const DISCORD_DELIVERY_LEASE_MS = 60_000;
const METEOSCOPE_EARTHQUAKE_URL = "https://meteoscope.pages.dev/?tab=earthquake";
const DISCORD_INTENSITY_THRESHOLDS = ["1", "2", "3", "4", "5-", "5+", "6-", "6+", "7"];

export function resolveDiscordEarthquakeRoleMentions(maxIntensity, roleConfig) {
  let config = roleConfig;
  if (typeof config === "string") {
    try { config = JSON.parse(config); } catch { return []; }
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  const rank = getEarthquakeIntensityRank(maxIntensity);
  if (!rank) return [];
  return [...new Set(DISCORD_INTENSITY_THRESHOLDS
    .filter(level => getEarthquakeIntensityRank(level) <= rank)
    .map(level => String(config[level] ?? "").trim())
    .filter(id => /^\d{15,22}$/u.test(id)))];
}
const JST_SHORT_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

export function buildDiscordEarthquakeNotificationUpsert(
  db,
  report,
  entry,
  now,
  serializedPayload = null
) {
  const currentTime = Number(now ?? Date.now());
  const entryUpdated = normalizeIsoTimestamp(entry?.updated || report.reportTime, currentTime);
  const updatedAt = new Date(currentTime).toISOString();
  const payloadJson = serializedPayload ?? JSON.stringify(buildDiscordEarthquakeWebhookPayload(report));
  return db.prepare(`
    INSERT INTO discord_earthquake_notifications (
      event_id, source_date, entry_url, entry_updated, payload_json, status,
      discord_message_id, attempts, next_attempt_at, last_error,
      created_at, updated_at, sent_at
    ) VALUES (?, ?, ?, ?, ?, 'pending', NULL, 0, NULL, NULL, ?, ?, NULL)
    ON CONFLICT(event_id) DO UPDATE SET
      source_date = excluded.source_date,
      entry_url = excluded.entry_url,
      entry_updated = excluded.entry_updated,
      payload_json = excluded.payload_json,
      status = CASE WHEN discord_earthquake_notifications.status = 'sending' THEN 'sending' ELSE 'pending' END,
      attempts = 0,
      next_attempt_at = NULL,
      last_error = NULL,
      updated_at = excluded.updated_at
    WHERE excluded.entry_updated > discord_earthquake_notifications.entry_updated
      OR (
        excluded.entry_updated = discord_earthquake_notifications.entry_updated
        AND excluded.payload_json <> discord_earthquake_notifications.payload_json
        AND NOT (
          COALESCE(json_extract(discord_earthquake_notifications.payload_json, '$._earthquake.source'), 'xml') = 'xml'
          AND json_extract(excluded.payload_json, '$._earthquake.source') = 'p2p'
        )
      )
  `).bind(
    report.eventId,
    report.sourceDate,
    entry?.url || report.sourceUrl || "",
    entryUpdated,
    payloadJson,
    updatedAt,
    updatedAt
  );
}

export function buildDiscordEarthquakeWebhookPayload(report) {
  const maximumIntensity = formatIntensity(report.maxIntensity);
  const place = truncate(String(report.place ?? "").trim() || "震源調査中", 170);
  const magnitudeValue = notificationNumber(report.magnitude, 0, 10.5);
  const depthValue = notificationNumber(report.depthKm, 0, 1000);
  const magnitude = magnitudeValue !== null ? `M${magnitudeValue.toFixed(1)}` : "調査中";
  const depth = depthValue !== null ? formatDepth(depthValue) : "調査中";
  const originTime = formatJstShortDateTime(report.originTime);
  const correction = report.infoType === "訂正" ? "【訂正】" : "";
  const tsunamiText = formatTsunamiText(report.tsunamiText);
  const headline = buildDiscordNotificationHeadline(report, maximumIntensity, place);
  const areaSummary = formatDiscordIntensityAreas(report.intensityAreas);
  return {
    username: "MeteoScope",
    allowed_mentions: { parse: [] },
    content: headline,
    embeds: [{
      author: { name: "地震情報" },
      title: `${correction}最大震度${maximumIntensity}｜${place}`,
      url: METEOSCOPE_EARTHQUAKE_URL,
      color: intensityColor(report.maxIntensity),
      description: originTime ? `発生 ${originTime}頃（日本時間）` : "発生時刻：調査中",
      fields: [
        { name: "規模", value: magnitude, inline: true },
        { name: "深さ", value: depth, inline: true },
        { name: "津波について", value: tsunamiText, inline: false },
        ...(areaSummary ? [{ name: "主な地域の震度", value: areaSummary, inline: false }] : [])
      ],
      footer: { text: report.source === "p2p"
        ? "気象庁・P2P地震情報／MeteoScope · 発表"
        : "気象庁 防災情報XML／MeteoScope · 発表" },
      timestamp: normalizeIsoTimestamp(report.reportTime)
    }],
    _earthquake: {
      maxIntensity: report.maxIntensity,
      source: report.source || "xml",
      sourceEventId: report.sourceEventId || report.eventId,
      originTime: report.originTime,
      coordinates: report.longitude != null && report.latitude != null
        ? [report.longitude, report.latitude] : null,
      place: report.place,
      magnitude: report.magnitude,
      depthKm: report.depthKm
    }
  };
}

function formatDiscordIntensityAreas(areas) {
  const byName = new Map();
  for (const area of Array.isArray(areas) ? areas : []) {
    const name = String(area?.name ?? "").trim().slice(0, 60);
    const intensity = String(area?.intensity ?? "").replace(/^震度/u, "").replace("弱", "-").replace("強", "+");
    const rank = getEarthquakeIntensityRank(intensity);
    if (name && rank > 0 && rank > (byName.get(name)?.rank ?? 0)) byName.set(name, { name, intensity, rank });
  }
  return [...byName.values()].sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name, "ja"))
    .slice(0, 5).map(area => `${area.name}　震度${formatIntensity(area.intensity)}`).join("\n");
}

export function buildDiscordEarthquakeTestWebhookPayload(now = Date.now()) {
  return {
    username: "MeteoScope",
    allowed_mentions: { parse: [] },
    content: "TEST｜Discord通知接続確認",
    embeds: [{
      title: "【TEST】地震情報通知",
      url: METEOSCOPE_EARTHQUAKE_URL,
      color: 0x1768a5,
      description: [
        "管理者画面からの接続テストです",
        "実際の地震情報ではありません。",
        "",
        "通知対象：震源・震度情報（P2P地震情報）",
        "震度速報：通知しません",
        "画像：添付しません"
      ].join("\n"),
      footer: { text: "MeteoScope・Discord通知テスト" },
      timestamp: new Date(Number(now)).toISOString()
    }]
  };
}

export async function sendDiscordEarthquakeTestNotification(env, options = {}) {
  const webhookUrl = parseDiscordWebhookUrl(env?.DISCORD_EARTHQUAKE_WEBHOOK_URL);
  if (!webhookUrl) {
    return { ok: false, status: 503, error: "discord_webhook_not_configured" };
  }

  const requestUrl = new URL(webhookUrl);
  requestUrl.searchParams.set("wait", "true");
  try {
    const response = await fetchWithTimeout(options.fetchImpl ?? fetch, requestUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildDiscordEarthquakeTestWebhookPayload(options.now))
    });
    const responseBody = await readJsonSafely(response);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: response.status === 429
          ? "discord_rate_limited"
          : `discord_http_${response.status}`
      };
    }
    const messageId = String(responseBody?.id ?? "").trim();
    if (!messageId) {
      return { ok: false, status: 502, error: "discord_message_id_missing" };
    }
    return {
      ok: true,
      status: 200,
      messageId,
      sentAt: new Date(Number(options.now ?? Date.now())).toISOString()
    };
  }
  catch (error) {
    return {
      ok: false,
      status: 502,
      error: error?.name === "AbortError" ? "discord_timeout" : "discord_network_error"
    };
  }
}

export async function sendDiscordEarthquakePreviousTestNotification(env, row, options = {}) {
  const webhookUrl = parseDiscordWebhookUrl(env?.DISCORD_EARTHQUAKE_WEBHOOK_URL);
  if (!webhookUrl) return { ok: false, status: 503, error: "discord_webhook_not_configured" };
  const now = Number(options.now ?? Date.now());
  const payload = normalizeDiscordNotificationPayload(JSON.parse(row.payload_json));
  payload.allowed_mentions = { parse: [] };
  payload.content = `【TEST】過去の地震を使った通知テスト`;
  payload.embeds[0].title = `【TEST】${payload.embeds[0].title}`;
  payload.embeds[0].footer = { text: "MeteoScope・過去の地震によるテスト投稿" };
  const url = new URL(webhookUrl);
  url.searchParams.set("wait", "true");
  try {
    const response = await fetchWithTimeout(options.fetchImpl ?? fetch, url, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload)
    });
    const result = await readJsonSafely(response);
    if (!response.ok) return { ok: false, status: response.status, error: `discord_http_${response.status}` };
    if (!result?.id) return { ok: false, status: 502, error: "discord_message_id_missing" };
    return { ok: true, status: 200, messageId: String(result.id),
      eventId: String(row.event_id), sentAt: new Date(now).toISOString() };
  } catch (error) {
    return { ok: false, status: 502,
      error: error?.name === "AbortError" ? "discord_timeout" : "discord_network_error" };
  }
}

export async function deliverPendingDiscordEarthquakeNotifications(env, options = {}) {
  const db = env?.EQ_D1;
  if (!db) throw new Error("earthquake_database_unavailable");
  const webhookUrl = parseDiscordWebhookUrl(env?.DISCORD_EARTHQUAKE_WEBHOOK_URL);
  if (!webhookUrl) {
    return { enabled: false, attempted: 0, sent: 0, retried: 0, failed: 0, skipped: 0 };
  }

  const now = Number(options.now ?? Date.now());
  const source = options.source ?? null;
  const pending = await db.prepare(`
    SELECT event_id, payload_json, discord_message_id, attempts
    FROM discord_earthquake_notifications
    WHERE (status IN ('pending', 'retry') OR (status = 'sending' AND updated_at <= ?))
      AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
      AND (? IS NULL OR json_extract(payload_json, '$._earthquake.source') = ?)
    ORDER BY entry_updated ASC
    LIMIT ?
  `).bind(new Date(now - DISCORD_DELIVERY_LEASE_MS).toISOString(), new Date(now).toISOString(), source, source, DISCORD_NOTIFICATION_LIMIT).all();

  const stats = { enabled: true, attempted: 0, sent: 0, retried: 0, failed: 0, skipped: 0 };
  const fetchImpl = options.fetchImpl ?? fetch;
  for (const row of pending?.results ?? []) {
    stats.attempted += 1;
    const result = await deliverOneNotification({
      db,
      fetchImpl,
      webhookUrl,
      roleConfig: env.DISCORD_EARTHQUAKE_ROLE_IDS,
      row,
      now
    });
    stats[result] += 1;
  }
  return stats;
}

export function computeDiscordRetryDelayMs(attempts, retryAfterSeconds = null) {
  const requestedDelay = Number(retryAfterSeconds) * 1000;
  if (Number.isFinite(requestedDelay) && requestedDelay > 0) {
    return Math.min(DISCORD_MAX_RETRY_MS, Math.max(1_000, requestedDelay));
  }
  const exponent = Math.max(0, Math.min(6, Number(attempts) || 0));
  return Math.min(DISCORD_MAX_RETRY_MS, 15_000 * (2 ** exponent));
}

export function parseDiscordWebhookUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(String(value).trim());
    const allowedHost = url.hostname === "discord.com"
      || url.hostname === "discordapp.com"
      || url.hostname === "ptb.discord.com"
      || url.hostname === "canary.discord.com";
    if (url.protocol !== "https:" || !allowedHost) return null;
    if (!/^\/api\/webhooks\/\d+\/[^/]+\/?$/u.test(url.pathname)) return null;
    if (url.hostname === "discordapp.com") url.hostname = "discord.com";
    url.search = "";
    url.hash = "";
    return url;
  }
  catch {
    return null;
  }
}

async function deliverOneNotification({ db, fetchImpl, webhookUrl, roleConfig, row, now }) {
  const attempts = Math.max(0, Number(row.attempts) || 0);
  let payload;
  try {
    payload = JSON.parse(String(row.payload_json ?? ""));
  }
  catch {
    await markPermanentFailure(db, row.event_id, attempts + 1, "payload_json_invalid", now);
    return "failed";
  }

  const claim = await db.prepare(`
    UPDATE discord_earthquake_notifications SET status = 'sending', updated_at = ?
    WHERE event_id = ? AND payload_json = ?
      AND (status IN ('pending', 'retry') OR (status = 'sending' AND updated_at <= ?))
      AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
  `).bind(new Date(now).toISOString(), row.event_id, row.payload_json,
    new Date(now - DISCORD_DELIVERY_LEASE_MS).toISOString(), new Date(now).toISOString()).run();
  if (Number(claim?.meta?.changes ?? 0) !== 1) return "skipped";

  const messageId = String(row.discord_message_id ?? "").trim();
  const requestUrl = new URL(webhookUrl);
  let method = "POST";
  if (messageId) {
    method = "PATCH";
    requestUrl.pathname = `${requestUrl.pathname.replace(/\/$/u, "")}/messages/${encodeURIComponent(messageId)}`;
  }
  else {
    requestUrl.searchParams.set("wait", "true");
  }

  try {
    const discordPayload = normalizeDiscordNotificationPayload(payload);
    if (method === "PATCH") {
      discordPayload.attachments = [];
      // Updating a source or a correction must not ping the same roles again.
      discordPayload.allowed_mentions = { parse: [] };
    } else {
      // Older queued records predate the explicit intensity metadata.
      const intensity = payload._earthquake?.maxIntensity
        ?? /^.*?最大震度(7|6[+-]|5[+-]|[1-4])(?:｜|　|$)/u.exec(String(payload.embeds?.[0]?.title ?? ""))?.[1];
      const roles = resolveDiscordEarthquakeRoleMentions(intensity, roleConfig);
      if (roles.length) {
        discordPayload.content += `\n${roles.map(id => `<@&${id}>`).join(" ")}`;
        discordPayload.allowed_mentions = { parse: [], roles };
      }
    }
    const response = await fetchWithTimeout(fetchImpl, requestUrl, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(discordPayload)
    });
    const responseBody = await readJsonSafely(response);
    if (response.ok) {
      const returnedMessageId = messageId || String(responseBody?.id ?? "").trim();
      if (!returnedMessageId) {
        await markRetry(db, row.event_id, attempts + 1, "discord_message_id_missing", now);
        return "retried";
      }
      const sentAt = new Date(now).toISOString();
      await db.prepare(`
        UPDATE discord_earthquake_notifications
        SET discord_message_id = ?, attempts = ?,
          status = CASE WHEN payload_json = ? THEN 'sent' ELSE 'pending' END,
          next_attempt_at = NULL, last_error = NULL, sent_at = ?, updated_at = ?
        WHERE event_id = ?
      `).bind(returnedMessageId, attempts + 1, row.payload_json, sentAt, sentAt, row.event_id).run();
      return "sent";
    }

    const errorCode = `discord_http_${response.status}`;
    if (response.status === 404 && messageId) {
      await markDeletedMessageForRepost(db, row.event_id, attempts + 1, now);
      return "retried";
    }
    if (response.status === 429 || response.status >= 500) {
      return await markRetry(
        db,
        row.event_id,
        attempts + 1,
        errorCode,
        now,
        responseBody?.retry_after ?? response.headers.get("Retry-After")
      );
    }
    await markPermanentFailure(db, row.event_id, attempts + 1, errorCode, now);
    return "failed";
  }
  catch (error) {
    const errorCode = error?.name === "AbortError"
      ? "discord_timeout"
      : "discord_network_error";
    return await markRetry(db, row.event_id, attempts + 1, errorCode, now);
  }
}

export function normalizeDiscordNotificationPayload(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.embeds)) {
    return payload;
  }
  return {
    ...Object.fromEntries(Object.entries(payload).filter(([key]) => !key.startsWith("_") && key !== "attachments")),
    allowed_mentions: { parse: [] },
    content: normalizeDiscordPlainText(payload.content).replace(/<@&\d+>/gu, "").trim(),
    embeds: payload.embeds.map((embed) => {
      if (!embed || typeof embed !== "object") return embed;
      const { image, thumbnail, ...textEmbed } = embed;
      return {
        ...textEmbed,
        title: normalizeDiscordPlainText(embed.title).replaceAll("｜", "　"),
        description: normalizeDiscordPlainText(embed.description)
          .replaceAll("　／　", "　")
      };
    })
  };
}

function normalizeDiscordPlainText(value) {
  return String(value ?? "").replaceAll("**", "").trim();
}

async function markDeletedMessageForRepost(db, eventId, attempts, now) {
  const nextAttemptAt = new Date(now + computeDiscordRetryDelayMs(attempts)).toISOString();
  await db.prepare(`
    UPDATE discord_earthquake_notifications
    SET status = 'retry', discord_message_id = NULL, attempts = ?,
      next_attempt_at = ?, last_error = 'discord_message_not_found', updated_at = ?
    WHERE event_id = ?
  `).bind(
    attempts,
    nextAttemptAt,
    new Date(now).toISOString(),
    eventId
  ).run();
}

async function markRetry(db, eventId, attempts, errorCode, now, retryAfterSeconds = null) {
  if (attempts >= DISCORD_MAX_ATTEMPTS) {
    await markPermanentFailure(db, eventId, attempts, errorCode, now);
    return "failed";
  }
  const nextAttemptAt = new Date(
    now + computeDiscordRetryDelayMs(attempts, retryAfterSeconds)
  ).toISOString();
  await db.prepare(`
    UPDATE discord_earthquake_notifications
    SET status = 'retry', attempts = ?, next_attempt_at = ?,
      last_error = ?, updated_at = ?
    WHERE event_id = ?
  `).bind(
    attempts,
    nextAttemptAt,
    errorCode,
    new Date(now).toISOString(),
    eventId
  ).run();
  return "retried";
}

async function markPermanentFailure(db, eventId, attempts, errorCode, now) {
  await db.prepare(`
    UPDATE discord_earthquake_notifications
    SET status = 'failed', attempts = ?, next_attempt_at = NULL,
      last_error = ?, updated_at = ?
    WHERE event_id = ?
  `).bind(attempts, errorCode, new Date(now).toISOString(), eventId).run();
}

async function fetchWithTimeout(fetchImpl, url, init) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DISCORD_FETCH_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  }
  finally {
    clearTimeout(timeout);
  }
}

async function readJsonSafely(response) {
  try {
    return await response.json();
  }
  catch {
    return null;
  }
}

function normalizeIsoTimestamp(value, fallback = Date.now()) {
  const timestamp = Date.parse(String(value ?? ""));
  return new Date(Number.isFinite(timestamp) ? timestamp : fallback).toISOString();
}

function formatJstShortDateTime(value) {
  const timestamp = Date.parse(String(value ?? ""));
  if (!Number.isFinite(timestamp)) return null;
  const parts = JST_SHORT_DATE_TIME_FORMATTER.formatToParts(new Date(timestamp));
  const getPart = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${getPart("month")}月${getPart("day")}日${getPart("hour")}:${getPart("minute")}`;
}

function notificationNumber(value, min, max) {
  if (value == null || typeof value === "boolean" || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

function formatIntensity(value) {
  const normalized = String(value ?? "").trim();
  return getEarthquakeIntensityLabel(normalized)?.replace(/^震度/u, "")
    || normalized
    || "不明";
}

function formatDepth(depthKm) {
  if (depthKm === 0) return "ごく浅い";
  return `${Math.round(depthKm)}km`;
}

function formatTsunamiText(value) {
  const text = String(value ?? "").replace(/\s+/gu, " ").trim();
  if (!text) return "津波情報を確認中です。";
  if (/津波の心配はありません/u.test(text)) {
    return "この地震による津波の心配はありません。";
  }
  return truncate(ensureJapanesePeriod(text), 1_024);
}

function buildDiscordNotificationHeadline(report, maximumIntensity, place) {
  const correction = report.infoType === "訂正" ? "訂正｜" : "";
  const category = getDiscordNotificationCategory(report.tsunamiText);
  return truncate(
    `${correction}${category}｜最大震度${maximumIntensity}｜${place}`,
    200
  );
}

function getDiscordNotificationCategory(value) {
  const text = String(value ?? "").replace(/\s+/gu, " ").trim();
  if (/大津波警報/u.test(text) && !/解除/u.test(text)) {
    return "大津波警報発表中";
  }
  if (/津波警報等[\s\S]*発表中/u.test(text)) {
    return "津波警報等発表中";
  }
  if (/津波警報/u.test(text) && !/解除/u.test(text)) {
    return "津波警報発表中";
  }
  if (/津波注意報/u.test(text) && !/解除/u.test(text)) {
    return "津波注意報発表中";
  }
  return "地震情報";
}

function ensureJapanesePeriod(value) {
  const text = String(value ?? "").trim();
  return !text || /[。！？]$/u.test(text) ? text : `${text}。`;
}

function intensityColor(value) {
  const color = getEarthquakeIntensityColor(String(value ?? "").trim());
  const numeric = Number.parseInt(String(color).replace(/^#/u, ""), 16);
  return Number.isFinite(numeric) ? numeric : 0x4b5563;
}

function truncate(value, maximumLength) {
  const text = String(value ?? "");
  return text.length <= maximumLength
    ? text
    : `${text.slice(0, Math.max(0, maximumLength - 1))}…`;
}
