import { accountSessionToken } from "../../_shared/accountAuth.js";
import { hashQuizToken } from "../../_shared/quizSecurity.js";
import { KYOSHIN_SOCKET_PROTOCOL } from "../../../src/kyoshin/protocol.js";

export async function onRequest({ request, env }) {
  const respond = status => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "GET") return respond(405);
  const origin = request.headers.get("Origin");
  if (origin !== new URL(request.url).origin && origin !== "https://wvdtc7bjwn-bit.github.io") return respond(403);
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return respond(426);
  const [protocol, bearer, extra] = (request.headers.get("Sec-WebSocket-Protocol") || "").split(",").map(value => value.trim());
  if (protocol !== KYOSHIN_SOCKET_PROTOCOL || extra !== undefined) return respond(400);
  const token = bearer ?? accountSessionToken(request).token;
  if (!/^[\w-]{43}$/u.test(token)) return respond(401);
  if (!env.KYOSHIN_FEED) return respond(503);
  return env.KYOSHIN_FEED.fetch(new Request("https://kyoshin.internal/kyoshin/ws", {
    headers: { Upgrade: "websocket", "X-Kyoshin-Session-Hash": await hashQuizToken(token) }
  }));
}
