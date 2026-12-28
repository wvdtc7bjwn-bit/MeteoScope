import { recordDailyUsage } from '../_shared/dailyUsage.js';
import { readBoundedJson } from '../_shared/requestBody.js';
import { requestRateLimit } from '../_shared/requestRateLimit.js';

const GITHUB_ORIGIN = 'https://wvdtc7bjwn-bit.github.io';
export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}
function corsHeaders(request) {
  return request.headers.get('Origin') === GITHUB_ORIGIN
    ? { 'Access-Control-Allow-Origin': GITHUB_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
}

export async function onRequestPost({ request, env }) {
  const origin = new URL(request.url).origin;
  const source = request.headers.get('Origin');
  if (source !== origin && source !== GITHUB_ORIGIN) return new Response(null, { status: 403 });
  if (!env.NOTIFICATIONS_DB || !env.ADMIN_SESSION_SECRET) return new Response(null, { status: 503 });
  try {
    const body = await readBoundedJson(request, 1024);
    if (!/^[a-f0-9]{32}$/u.test(body.visitor ?? '')) return new Response(null, { status: 400 });
    const rate = await requestRateLimit(request, env.NOTIFICATIONS_DB, {
      action: 'daily-usage', limit: 300, windowSeconds: 3600, secret: env.ADMIN_SESSION_SECRET
    });
    if (!rate.allowed) return new Response(null, { status: 429 });
    const valid = await recordDailyUsage(env.NOTIFICATIONS_DB, body.visitor, body.tab);
    return new Response(null, { status: valid ? 204 : 400, headers: corsHeaders(request) });
  } catch { return new Response(null, { status: 503 }); }
}
