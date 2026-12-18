import { readJson } from "../../_shared/d1Store.js";
import { FEEDBACK_KEY, mutateFeedback } from "../../_shared/feedbackStore.js";
import { requestRateLimit } from "../../_shared/requestRateLimit.js";
import { readBoundedJson, RequestBodyError } from "../../_shared/requestBody.js";
import {
  createFeedbackRecord,
  isFeedbackEmail,
  isFeedbackId,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  publicFeedbackStatus
} from "../../_shared/feedbackSupport.js";

const MAX_FEEDBACK_ITEMS = 250;
const MAX_STATUS_IDS = 8;

export async function onRequestPost({ request, env }) {
  try {
    if (!env.NOTIFICATIONS_DB) {
      return json({ ok: false, error: "Feedback storage is not configured." }, { status: 503 });
    }
    if (!isSameOriginRequest(request)) {
      return json({ ok: false, error: "Unsupported request origin." }, { status: 403 });
    }
    if (!env.FEEDBACK_RATE_LIMIT_SECRET) {
      return json({ ok: false, error: "Feedback rate limiting is not configured." }, { status: 503 });
    }
    const rate = await requestRateLimit(request, env.NOTIFICATIONS_DB, {
      action: "feedback-submit", limit: 5, windowSeconds: 600, secret: env.FEEDBACK_RATE_LIMIT_SECRET
    });
    if (!rate.allowed) return json({ ok: false, error: "Too many requests." }, {
      status: 429, headers: { "Retry-After": String(rate.retryAfter) }
    });
    const payload = await readBoundedJson(request, 8192);
    if (typeof payload.message !== "string" || payload.message.trim().length > MAX_FEEDBACK_MESSAGE_LENGTH
      || (payload.email != null && (typeof payload.email !== "string" || payload.email.trim().length > 254))
      || (payload.expected != null && (typeof payload.expected !== "string" || payload.expected.trim().length > 500))) {
      return json({ ok: false, error: "Invalid feedback fields." }, { status: 400 });
    }
    const message = String(payload.message || "").trim().slice(0, MAX_FEEDBACK_MESSAGE_LENGTH);
    if (message.length < 2) {
      return json({ ok: false, error: "Message is too short." }, { status: 400 });
    }
    if (!isFeedbackEmail(payload.email)) {
      return json({ ok: false, error: "Enter a valid reply email or leave it blank." }, { status: 400 });
    }

    const createdAt = new Date().toISOString();
    const feedback = createFeedbackRecord(
      { ...payload, message },
      { id: crypto.randomUUID(), now: createdAt }
    );

    await mutateFeedback(env.NOTIFICATIONS_DB, current => ({
      next: [feedback, ...current].slice(0, MAX_FEEDBACK_ITEMS)
    }));

    return json({ ok: true, id: feedback.id, createdAt: feedback.createdAt, status: feedback.status });
  } catch (error) {
    if (error instanceof RequestBodyError) {
      const message = error.status === 413 ? "Request is too large." : "Invalid request.";
      return json({ ok: false, error: message }, { status: error.status });
    }
    console.error("[Feedback API] submission failed");
    return json({ ok: false, error: "Feedback could not be saved." }, { status: 500 });
  }
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env.NOTIFICATIONS_DB) {
      return json({ ok: false, error: "Feedback storage is not configured." }, { status: 503 });
    }
    const ids = [...new Set(new URL(request.url).searchParams.getAll("id"))]
      .filter(isFeedbackId)
      .slice(0, MAX_STATUS_IDS);
    if (!ids.length) return json({ ok: false, error: "A support ticket is required." }, { status: 400 });

    const feedback = await readJson(env.NOTIFICATIONS_DB, FEEDBACK_KEY, []);
    const items = Array.isArray(feedback) ? feedback : [];
    const byId = new Map(items.map((item) => [String(item?.id || ""), item]));
    return json({
      ok: true,
      feedback: ids.map((id) => byId.get(id)).filter(Boolean).map(publicFeedbackStatus)
    });
  } catch {
    console.error("[Feedback API] status lookup failed");
    return json({ ok: false, error: "Feedback status could not be loaded." }, { status: 500 });
  }
}

function json(payload, init = {}) {
  return new Response(JSON.stringify(payload), {
    ...init,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      ...(init.headers || {})
    }
  });
}

function isSameOriginRequest(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
