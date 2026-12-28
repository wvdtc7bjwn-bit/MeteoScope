import { FEEDBACK_KEY, mutateFeedback } from "../../_shared/feedbackStore.js";
import { readJson, writeJson, requireD1 } from "../../_shared/d1Store.js";
import { readCloudflareFreeTierUsage } from "../../_shared/cloudflareFreeTierAnalytics.js";
import { readWarningChatOperationalMetrics } from "../../_shared/warningChatQuota.js";
import { readQuizOperationalMetrics } from "../../_shared/quizMaintenance.js";
import { readCommunityReportOperationalMetrics } from "../../_shared/communityReports.js";
import { deleteMeteoScopeAccount, listMeteoScopeAccounts, normalizeAccountID } from "../../_shared/adminManagement.js";
import { setAccountActiveFaultSource, setAccountEarlyAccess } from "../../_shared/accountEarlyAccess.js";
import { invalidateAllQuizLeaderboardCaches } from "../../_shared/quizLeaderboardCache.js";
import { constantTimeEqual } from "../../_shared/quizSecurity.js";
import { readAdminPassword, verifyAdminPassword, updateAdminPassword } from "../../_shared/adminPassword.js";
import { readDailyUsage } from "../../_shared/dailyUsage.js";
import { requestRateLimit } from "../../_shared/requestRateLimit.js";
import { readBoundedBody, readBoundedJson, RequestBodyError } from "../../_shared/requestBody.js";
import {
  deleteAdminPushBroadcast, listAdminPushBroadcasts, queueAdminPushBroadcast, runAdminPushBroadcasts
} from "../push/[[path]].js";
import {
  isFeedbackId, normalizeFeedbackRecord, updateFeedbackRecord
} from "../../_shared/feedbackSupport.js";

const CONFIG_KEY = "app-config";
const NOTICES_KEY = "app-notices";
const PDF_OBJECT_KEY = "admin/disaster-map.pdf";
const SESSION_COOKIE = "weather_viewer_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const ADMIN_JSON_MAX_BYTES = 32 * 1024;
const ADMIN_PDF_MAX_BYTES = 10 * 1024 * 1024;

const DEFAULT_CONFIG = {
  maintenance: {
    enabled: false,
    message: ""
  },
  settings: {}
};

export async function onRequest(context) {
  const { request, env } = context;
  try {
    const url = new URL(request.url);
    const route = url.pathname.replace(/^\/api\/admin\/?/, "");
    const method = request.method.toUpperCase();
    const origin = request.headers.get("Origin");
    if (method !== "GET" && origin !== null && origin !== url.origin) {
      return json({ error: "許可されていない接続元です。" }, { status: 403 });
    }

    if (route === "login" && method === "POST") return await login(request, env);
    if (route === "logout" && method === "POST") return logout();
    if (route === "session" && method === "GET") return await sessionStatus(request, env);

    const auth = await isAuthenticated(request, env);
    if (!auth.ok) return json({ error: "認証が必要です。" }, { status: 401 });

    if (route === "password" && method === "PUT") {
      if (origin !== url.origin) return json({ error: "許可されていない接続元です。" }, { status: 403 });
      return await changePassword(request, env);
    }
    if (route === "daily-usage" && method === "GET") return json(await readDailyUsage(requireDb(env)));

    if ((route === "" || route === "status") && method === "GET") return await status(env);
    if (route === "quota" && method === "GET") return await quota(env);
    if (route === "config" && method === "GET") return await getConfig(env);
    if (route === "config" && method === "PUT") return await putConfig(request, env);
    if (route === "notices" && method === "GET") return await getNotices(env);
    if (route === "notices" && method === "PUT") return await putNotices(request, env);
    if (route === "accounts" && method === "GET") return await getAccounts(url, env);
    const accountAccessRoute = route.match(/^accounts\/([^/]+)\/early-access$/u);
    if (accountAccessRoute && method === "PUT") return await updateAccountGrant(request, env, accountAccessRoute[1]);
    const activeFaultRoute = route.match(/^accounts\/([^/]+)\/active-fault-source$/u);
    if (activeFaultRoute && method === "PUT") return await updateAccountActiveFaultSource(request, env, activeFaultRoute[1]);
    if (route.startsWith("accounts/") && method === "DELETE") {
      return await deleteAccount(route.slice("accounts/".length), env);
    }
    if (route === "push/broadcasts" && method === "GET") return await getPushBroadcasts(env);
    if (route === "push/broadcasts" && method === "POST") return await postPushBroadcast(request, env, context);
    if (route === "discord/test" && method === "POST") return await postDiscordTest(env);
    if (route.startsWith("push/broadcasts/") && method === "DELETE") {
      return await deletePushBroadcast(route.slice("push/broadcasts/".length), env);
    }
    if (route === "feedback" && method === "GET") return await getFeedback(env);
    const feedbackRoute = route.match(/^feedback\/([^/]+)$/u);
    if (feedbackRoute && method === "PUT") {
      return await updateFeedback(request, env, decodeURIComponent(feedbackRoute[1]));
    }
    if (feedbackRoute && method === "DELETE") {
      return await deleteFeedback(env, decodeURIComponent(feedbackRoute[1]));
    }
    if (route === "disaster-map" && method === "GET") return await getDisasterMapInfo(env);
    if (route === "disaster-map" && method === "POST") return await putDisasterMap(request, env);
    if (route === "disaster-map" && method === "DELETE") return await deleteDisasterMap(env);
    if (route === "disaster-map/file" && method === "GET") return await getDisasterMapFile(env);
    if (route === "cache/purge" && method === "POST") return await purgeCache(env);

    return json({ error: "Not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof RequestBodyError) return json({ error: error.message }, { status: error.status });
    console.error("[Admin API] request failed");
    return json({ error: "管理APIでエラーが発生しました。" }, { status: 500 });
  }
}

async function login(request, env) {
  if (!adminCredentialsConfigured(env)) {
    return json({ error: "管理者認証の設定を確認してください。" }, { status: 503 });
  }
  const payload = await readBoundedJson(request, 4096);
  const rate = await requestRateLimit(request, requireDb(env), {
    action: "admin-login",
    limit: 5,
    windowSeconds: 15 * 60,
    secret: `meteoscope:admin-login:${env.ADMIN_SESSION_SECRET}`
  });
  if (!rate.allowed) {
    return json({ error: "ログイン試行が続いたため、しばらく待ってから再試行してください。" }, {
      status: 429, headers: { "Retry-After": String(rate.retryAfter) }
    });
  }
  const credential = await readAdminPassword(env);
  if (!await verifyAdminPassword(payload.password, env, credential)) {
    return json({ error: "パスワードが違います。" }, { status: 401 });
  }
  const token = await createSessionToken(env, credential?.version);
  return json(
    { authenticated: true },
    {
      headers: {
        "Set-Cookie": buildSessionCookie(token)
      }
    }
  );
}

async function changePassword(request, env) {
  const payload = await readBoundedJson(request, 4096);
  if (typeof payload.newPassword !== "string" || payload.newPassword.length < 12 || payload.newPassword.length > 128
      || payload.newPassword !== payload.confirmPassword) {
    return json({ error: "新しいパスワードは12〜128文字で入力し、確認欄と一致させてください。" }, { status: 400 });
  }
  const rate = await requestRateLimit(request, requireDb(env), {
    action: "admin-password-change", limit: 5, windowSeconds: 15 * 60,
    secret: `meteoscope:admin-login:${env.ADMIN_SESSION_SECRET}`
  });
  if (!rate.allowed) return json({ error: "しばらく待ってから再試行してください。" }, { status: 429 });
  const previous = await readAdminPassword(env);
  if (!await verifyAdminPassword(payload.currentPassword, env, previous)) {
    return json({ error: "現在のパスワードが違います。" }, { status: 403 });
  }
  if (payload.newPassword === payload.currentPassword) return json({ error: "異なるパスワードを入力してください。" }, { status: 400 });
  const updated = await updateAdminPassword(env, previous, payload.newPassword);
  if (!updated) return json({ error: "別の変更が行われました。再ログインしてください。" }, { status: 409 });
  const token = await createSessionToken(env, updated.version);
  return json({ updated: true }, { headers: { "Set-Cookie": buildSessionCookie(token) } });
}

function logout() {
  return json(
    { authenticated: false },
    {
      headers: {
        "Set-Cookie": `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=0`
      }
    }
  );
}

async function sessionStatus(request, env) {
  const auth = await isAuthenticated(request, env);
  return json({
    authenticated: auth.ok,
    setup: {
      passwordConfigured: adminCredentialsConfigured(env),
      d1: Boolean(env.NOTIFICATIONS_DB),
      r2: Boolean(env.DISASTER_MAPS),
      cachePurge: Boolean(env.CLOUDFLARE_ZONE_ID && env.CLOUDFLARE_API_TOKEN)
    }
  });
}

async function status(env) {
  const [config, quiz, communityReports] = await Promise.all([
    readJson(env.NOTIFICATIONS_DB, CONFIG_KEY, DEFAULT_CONFIG),
    readQuizOperationalMetrics(env),
    readCommunityReportOperationalMetrics(env)
  ]);
  return json({
    ok: true,
    nowJst: new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      dateStyle: "medium",
      timeStyle: "medium"
    }).format(new Date()),
    configUpdatedAt: config?.updatedAt || "--",
    quiz,
    communityReports,
    bindings: {
      d1: Boolean(env.NOTIFICATIONS_DB),
      r2: Boolean(env.DISASTER_MAPS),
      cachePurge: Boolean(env.CLOUDFLARE_ZONE_ID && env.CLOUDFLARE_API_TOKEN),
      d1Analytics: Boolean(
        env.CLOUDFLARE_ACCOUNT_ID
          && (env.CLOUDFLARE_ANALYTICS_API_TOKEN || env.CLOUDFLARE_API_TOKEN)
      )
    }
  });
}

async function postDiscordTest(env) {
  if (!env.HYPOCENTER_ARCHIVE || !env.METEOSCOPE_ADMIN_SERVICE_TOKEN) {
    return json({ error: "Discordテスト投稿の内部接続が未設定です。" }, { status: 503 });
  }
  const response = await env.HYPOCENTER_ARCHIVE.fetch(new Request(
    "https://earthquake-worker.internal/api/earthquakes/internal/discord/test-previous",
    {
      method: "POST",
      headers: {
        "x-meteoscope-admin-token": env.METEOSCOPE_ADMIN_SERVICE_TOKEN
      }
    }
  ));
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return json({
      error: String(payload.error || "Discordテスト投稿に失敗しました。")
    }, { status: response.status });
  }
  return json({
    ok: true,
    sentAt: payload.sentAt || new Date().toISOString(),
    eventId: payload.eventId,
    messageId: payload.messageId,
    imageAttached: payload.imageAttached === true
  });
}

async function quota(env) {
  const [usage, warningChat] = await Promise.all([
    readCloudflareFreeTierUsage(env), readWarningChatOperationalMetrics(env)
  ]);
  return json({ usage, warningChat });
}

async function getConfig(env) {
  const config = await readJson(env.NOTIFICATIONS_DB, CONFIG_KEY, DEFAULT_CONFIG);
  return json({ config: normalizeConfig(config) });
}

async function putConfig(request, env) {
  const db = requireDb(env);
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  const config = normalizeConfig(payload.config);
  config.updatedAt = new Date().toISOString();
  await writeJson(db, CONFIG_KEY, config);
  return json({ config });
}

async function getNotices(env) {
  const notices = await readJson(env.NOTIFICATIONS_DB, NOTICES_KEY, []);
  return json({ notices: Array.isArray(notices) ? notices.map(normalizeNotice) : [] });
}

async function putNotices(request, env) {
  const db = requireDb(env);
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  const notices = Array.isArray(payload.notices)
    ? payload.notices.slice(0, 10).map(normalizeNotice)
    : [];
  await writeJson(db, NOTICES_KEY, notices);
  return json({ notices });
}

async function getPushBroadcasts(env) {
  const broadcasts = await listAdminPushBroadcasts(env, 50);
  return json({ broadcasts });
}

async function getAccounts(url, env) {
  const db = requireDb(env);
  const result = await listMeteoScopeAccounts(db, {
    limit: url.searchParams.get("limit"),
    offset: url.searchParams.get("offset")
  });
  return json(result);
}

async function updateAccountGrant(request, env, rawAccountId) {
  let id;
  try { id = normalizeAccountID(rawAccountId); } catch { return json({ error: "アカウントIDが正しくありません。" }, { status: 400 }); }
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  if (typeof payload?.allowed !== "boolean") return json({ error: "許可状態が正しくありません。" }, { status: 400 });
  const db = requireDb(env);
  const account = await db.prepare("SELECT id FROM quiz_accounts WHERE id = ?1").bind(id).first();
  if (!account) return json({ error: "アカウントが見つかりません。" }, { status: 404 });
  try {
    await setAccountEarlyAccess(db, id, payload.allowed);
  } catch (error) {
    if (error instanceof TypeError) return json({ error: "先行機能を許可したアカウントのみ設定できます。" }, { status: 409 });
    throw error;
  }
  return json({ accountId: id, allowed: payload.allowed });
}

async function updateAccountActiveFaultSource(request, env, rawAccountId) {
  let id;
  try { id = normalizeAccountID(rawAccountId); } catch { return json({ error: "アカウントIDが正しくありません。" }, { status: 400 }); }
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  if (payload?.source !== "jshis" && payload?.source !== "gsj") return json({ error: "断層データの種類が正しくありません。" }, { status: 400 });
  const db = requireDb(env);
  const account = await db.prepare("SELECT id FROM quiz_accounts WHERE id = ?1").bind(id).first();
  if (!account) return json({ error: "アカウントが見つかりません。" }, { status: 404 });
  try {
    await setAccountActiveFaultSource(db, id, payload.source);
  } catch (error) {
    if (error instanceof TypeError) return json({ error: "先行機能の利用を許可したアカウントのみ設定できます。" }, { status: 409 });
    throw error;
  }
  return json({ accountId: id, source: payload.source });
}

async function deleteAccount(accountID, env) {
  const db = requireDb(env);
  try {
    const result = await deleteMeteoScopeAccount(db, accountID);
    if (!result) return json({ error: "アカウントが見つかりません。" }, { status: 404 });
    await invalidateAllQuizLeaderboardCaches();
    return json({ deleted: true, ...result });
  } catch (error) {
    if (error instanceof TypeError) return json({ error: "アカウントIDが正しくありません。" }, { status: 400 });
    throw error;
  }
}

async function postPushBroadcast(request, env, context) {
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  const broadcast = await queueAdminPushBroadcast(env, payload);
  if (broadcast?.status === "queued" && typeof context.waitUntil === "function") {
    context.waitUntil(runAdminPushBroadcasts(env, { broadcastID: broadcast.id }).catch(() => {
      console.error("[Admin API] background push processing failed");
    }));
  }
  const broadcasts = await listAdminPushBroadcasts(env, 50);
  return json({ broadcast, broadcasts }, { status: 202 });
}

async function deletePushBroadcast(broadcastID, env) {
  try {
    const result = await deleteAdminPushBroadcast(env, broadcastID);
    if (!result) return json({ error: "通知履歴が見つかりません。" }, { status: 404 });
    if (!result.deleted && result.reason === "in-progress") {
      return json({ error: "配信中または配信待ちの通知は削除できません。" }, { status: 409 });
    }
    const broadcasts = await listAdminPushBroadcasts(env, 50);
    return json({ ...result, broadcasts });
  } catch (error) {
    if (error instanceof TypeError) return json({ error: "通知IDが正しくありません。" }, { status: 400 });
    throw error;
  }
}

async function getFeedback(env) {
  const feedback = await readJson(env.NOTIFICATIONS_DB, FEEDBACK_KEY, []);
  return json({
    feedback: Array.isArray(feedback)
      ? feedback.slice(0, 250).map(normalizeFeedbackRecord)
      : []
  });
}

async function updateFeedback(request, env, id) {
  if (!isFeedbackId(id)) return json({ error: "Invalid feedback ticket." }, { status: 400 });
  const payload = await readBoundedJson(request, ADMIN_JSON_MAX_BYTES);
  const result = await mutateFeedback(env.NOTIFICATIONS_DB, entries => {
    const index = entries.findIndex(item => String(item?.id || "") === id);
    if (index < 0) return {};
    const next = [...entries];
    next[index] = updateFeedbackRecord(next[index], payload, new Date().toISOString());
    return { next, feedback: normalizeFeedbackRecord(next[index]) };
  });
  return result.feedback ? json({ feedback: result.feedback })
    : json({ error: "Feedback ticket was not found." }, { status: 404 });
}

async function deleteFeedback(env, id) {
  if (!isFeedbackId(id)) return json({ error: "Invalid feedback ticket." }, { status: 400 });
  const result = await mutateFeedback(env.NOTIFICATIONS_DB, entries => {
    const next = entries.filter((item) => String(item?.id || "") !== id);
    return next.length === entries.length ? {} : { next };
  });
  return result.next ? json({ ok: true, id })
    : json({ error: "Feedback ticket was not found." }, { status: 404 });
}

async function getDisasterMapInfo(env) {
  if (!env.DISASTER_MAPS) return json({ hasFile: false, configured: false });
  const object = await env.DISASTER_MAPS.head(PDF_OBJECT_KEY);
  return json({
    hasFile: Boolean(object),
    configured: true,
    meta: object ? objectMeta(object) : null
  });
}

async function putDisasterMap(request, env) {
  const bucket = requireR2(env);
  const contentType = request.headers.get("Content-Type") || "";
  if (!/^multipart\/form-data\s*;/iu.test(contentType)) {
    return json({ error: "PDFファイルを選択してください。" }, { status: 415 });
  }
  const bytes = await readBoundedBody(request, ADMIN_PDF_MAX_BYTES + 16 * 1024);
  const formData = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData().catch(() => null);
  if (!formData) return json({ error: "ファイルの送信形式が不正です。" }, { status: 400 });
  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return json({ error: "PDFファイルを選択してください。" }, { status: 400 });
  }
  if (file.size > ADMIN_PDF_MAX_BYTES) {
    return json({ error: "PDFは10 MiBまで保存できます。" }, { status: 413 });
  }
  const signature = await file.slice(0, 8).text();
  if ((file.type && file.type !== "application/pdf") || !/^%PDF-[12]\.\d/u.test(signature)) {
    return json({ error: "PDFファイルのみ保存できます。" }, { status: 400 });
  }
  await bucket.put(PDF_OBJECT_KEY, file.stream(), {
    httpMetadata: {
      contentType: "application/pdf"
    },
    customMetadata: {
      name: sanitizeFilename(file.name || "disaster-map.pdf").slice(0, 160),
      size: String(file.size || 0),
      updatedAt: new Date().toISOString()
    }
  });
  return await getDisasterMapInfo(env);
}

async function deleteDisasterMap(env) {
  const bucket = requireR2(env);
  await bucket.delete(PDF_OBJECT_KEY);
  return json({ hasFile: false, configured: true, meta: null });
}

async function getDisasterMapFile(env) {
  const bucket = requireR2(env);
  const object = await bucket.get(PDF_OBJECT_KEY);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType || "application/pdf",
      "Content-Disposition": `inline; filename="${sanitizeFilename(object.customMetadata?.name || "disaster-map.pdf")}"`,
      "Cache-Control": "private, max-age=60"
    }
  });
}

async function purgeCache(env) {
  if (!env.CLOUDFLARE_ZONE_ID || !env.CLOUDFLARE_API_TOKEN) {
    return json({
      ok: false,
      message: "Cloudflare の Zone ID または API Token が未設定です。"
    });
  }
  const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${env.CLOUDFLARE_ZONE_ID}/purge_cache`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ purge_everything: true })
  });
  const result = await response.json().catch(() => ({}));
  return json(
    {
      ok: response.ok,
      message: response.ok ? "Cloudflare キャッシュを削除しました。" : "キャッシュ削除に失敗しました。",
      result
    },
    { status: response.ok ? 200 : 502 }
  );
}

function normalizeConfig(config) {
  return {
    ...DEFAULT_CONFIG,
    ...(config || {}),
    maintenance: {
      ...DEFAULT_CONFIG.maintenance,
      ...(config?.maintenance || {}),
      enabled: Boolean(config?.maintenance?.enabled),
      message: String(config?.maintenance?.message || "").slice(0, 300)
    },
    settings: config?.settings && typeof config.settings === "object" ? config.settings : {}
  };
}

function normalizeNotice(notice) {
  return {
    id: String(notice.id || crypto.randomUUID()),
    title: String(notice.title || "お知らせ").slice(0, 80),
    body: String(notice.body || "").slice(0, 500),
    level: ["info", "warning", "critical"].includes(notice.level) ? notice.level : "info",
    enabled: notice.enabled !== false,
    isTicker: Boolean(notice.isTicker),
    tickerSpeed: ["slow", "normal", "fast"].includes(notice.tickerSpeed) ? notice.tickerSpeed : "normal",
    tickerDirection: notice.tickerDirection === "right" ? "right" : "left",
    updatedAt: notice.updatedAt || new Date().toISOString()
  };
}

function requireDb(env) {
  try { return requireD1(env.NOTIFICATIONS_DB); }
  catch { throw json({ error: "NOTIFICATIONS_DB が未設定です。" }, { status: 503 }); }
}

function requireR2(env) {
  if (!env.DISASTER_MAPS) {
    throw json({ error: "DISASTER_MAPS が未設定です。" }, { status: 503 });
  }
  return env.DISASTER_MAPS;
}

function objectMeta(object) {
  return {
    name: object.customMetadata?.name || "disaster-map.pdf",
    size: Number(object.customMetadata?.size || object.size || 0),
    updatedAt: object.customMetadata?.updatedAt || object.uploaded?.toISOString?.() || null
  };
}

function sanitizeFilename(name) {
  return String(name).replace(/["\\\r\n]/g, "_");
}

function adminCredentialsConfigured(env) {
  return Boolean(env.ADMIN_PASSWORD && typeof env.ADMIN_SESSION_SECRET === "string"
    && env.ADMIN_SESSION_SECRET.length >= 32 && env.ADMIN_SESSION_SECRET !== env.ADMIN_PASSWORD);
}

async function isAuthenticated(request, env) {
  if (!adminCredentialsConfigured(env)) return { ok: false };
  const cookies = parseCookies(request.headers.get("Cookie") || "");
  const token = cookies[SESSION_COOKIE];
  if (!token) return { ok: false };
  return { ok: await verifySessionToken(token, env) };
}

async function createSessionToken(env, version) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    version: version ?? null
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = await sign(encodedPayload, env);
  return `${encodedPayload}.${signature}`;
}

async function verifySessionToken(token, env) {
  if (!/^[\w-]{1,128}\.[\w-]{43}$/u.test(token)) return false;
  const [encodedPayload, signature] = token.split(".");
  const expected = await sign(encodedPayload, env);
  if (!constantTimeEqual(signature, expected)) return false;
  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (Number(payload.exp || 0) <= Math.floor(Date.now() / 1000)) return false;
    const credential = await readAdminPassword(env);
    return (payload.version ?? null) === (credential?.version ?? null);
  } catch {
    return false;
  }
}

async function sign(value, env) {
  const keyData = new TextEncoder().encode(env.ADMIN_SESSION_SECRET);
  const key = await crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return base64UrlEncodeBytes(new Uint8Array(signature));
}

function buildSessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${SESSION_TTL_SECONDS}`;
}

function parseCookies(header) {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        return index === -1
          ? [part, ""]
          : [part.slice(0, index), part.slice(index + 1)];
      })
  );
}

function base64UrlEncode(value) {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function base64UrlEncodeBytes(bytes) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function json(payload, init = {}) {
  return new Response(JSON.stringify(payload), {
    ...init,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      ...(init.headers || {})
    }
  });
}
