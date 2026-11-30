import { constantTimeEqual } from "./quizSecurity.js";

const PUSH_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com"]);
const PUSH_HOST_SUFFIXES = [".push.apple.com", ".notify.windows.com", ".notify.live.net"];

export function parseWebPushEndpoint(value) {
  if (typeof value !== "string" || value.length > 4096 || !value.startsWith("https://")
      || /[\s\p{Cc}\\#]/u.test(value)) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port || url.pathname === "/") return null;
  const host = url.hostname;
  if (!PUSH_HOSTS.has(host) && !PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;
  return url;
}

export function isAuthorizedPushCheck(request, env) {
  const token = request.headers.get("X-Push-Check-Token");
  return Boolean(env.PUSH_CHECK_TOKEN && token && constantTimeEqual(token, env.PUSH_CHECK_TOKEN));
}
