import { runPushMaintenance } from "../functions/api/push/[[path]].js";
import { runQuizMaintenance } from "../functions/_shared/quizMaintenance.js";
import { isAuthorizedPushCheck } from "../functions/_shared/pushSecurity.js";

const QUIZ_MAINTENANCE_UTC_HOUR = 15;
const QUIZ_MAINTENANCE_UTC_MINUTE = 0;

export default {
  async scheduled(controller, env, ctx) {
    const scheduledAt = new Date(controller?.scheduledTime ?? Date.now());
    const tasks = [runPushMaintenance(env, { now: scheduledAt })];
    if (shouldRunQuizMaintenance(scheduledAt)) {
      tasks.push(runQuizMaintenance(env, { now: scheduledAt }));
    }
    ctx.waitUntil(Promise.all(tasks));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/check") {
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    if (!isAuthorizedPushCheck(request, env)) return new Response("Forbidden", { status: 403 });
    const result = await runPushMaintenance(env);
    return new Response(JSON.stringify({ ok: true, ...result }), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
};

export function shouldRunQuizMaintenance(date) {
  return date.getUTCHours() === QUIZ_MAINTENANCE_UTC_HOUR
    && date.getUTCMinutes() === QUIZ_MAINTENANCE_UTC_MINUTE;
}
