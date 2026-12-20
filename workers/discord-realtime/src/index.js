import { normalizeP2pDiscordReport, processP2pDiscordReports, runP2pDiscordNotifications } from "../../earthquake-realtime/src/p2pDiscordNotifications.js";
import { P2P_WEBSOCKET_URL } from "../../../src/earthquake/realtimeEarthquake.js";
import { parseDiscordWebhookUrl } from "../../earthquake-realtime/src/discordEarthquakeNotifications.js";
import { rewriteDiscordMessageHistory } from "./rewriteHistory.js";

export const P2P_DISCORD_SOCKET_URL = P2P_WEBSOCKET_URL;
export const P2P_DISCORD_WINDOW_MS = 55_000;
const MAX_MESSAGE_BYTES = 2 * 1024 * 1024;

// A bounded connection avoids relying on an indefinitely running Worker.
// History reconciliation covers the gap before the next scheduled window.
export async function runDiscordRealtimeWindow(env, options = {}) {
  if (!env.DISCORD_EARTHQUAKE_WEBHOOK_URL) return { enabled: false };
  const createSocket = options.createSocket ?? (url => new WebSocket(url));
  let queue = Promise.resolve(), received = 0, connected = false, failed = false;
  const enqueue = data => {
    if (typeof data !== "string" || data.length > MAX_MESSAGE_BYTES || !/"code"\s*:\s*551\b/u.test(data)) return;
    let payload;
    try { payload = JSON.parse(data); } catch { return; }
    const report = normalizeP2pDiscordReport(payload, Number(options.now ?? Date.now()));
    if (!report) return;
    received++;
    queue = queue.then(() => processP2pDiscordReports(env, [report], options))
      .catch(() => { console.warn("[MeteoScope] Discord P2P message delivery failed"); });
  };
  const deadline = Date.now() + (options.windowMs ?? P2P_DISCORD_WINDOW_MS);
  const socketDone = (async () => {
    while (Date.now() < deadline) {
      const interrupted = await new Promise(resolve => {
        let socket, timer, finished = false;
        const finish = interrupted => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          try { socket?.close(1000, "window complete"); } catch { /* already closed */ }
          resolve(interrupted);
        };
        try {
          socket = createSocket(P2P_DISCORD_SOCKET_URL);
          socket.addEventListener("open", () => { connected = true; });
          socket.addEventListener("message", event => { if (!finished) enqueue(event.data); });
          socket.addEventListener("error", () => finish(true));
          socket.addEventListener("close", () => finish(true));
          timer = setTimeout(() => finish(false), Math.max(0, deadline - Date.now()));
        } catch { finish(true); }
      });
      if (!interrupted) break;
      failed = true;
      const delay = Math.min(3000, deadline - Date.now());
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    }
  })();
  // Start recovery while the socket connects. Live messages are delivered as
  // soon as they arrive, independently of the history request.
  const recovery = runP2pDiscordNotifications(env, options)
    .catch(() => ({ ok: false }));
  const rewrites = rewriteDiscordMessageHistory(env, options).catch(() => ({ failed: true }));
  await socketDone;
  await queue;
  const history = await recovery;
  return { enabled: true, connected, failed, received, historyOk: history.ok === true, rewrites: await rewrites };
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/run") return new Response(null, { status: 404 });
    const webhook = request.headers.get("x-meteoscope-discord-webhook");
    if (!parseDiscordWebhookUrl(webhook)) return new Response(null, { status: 503 });
    const roles = request.headers.get("x-meteoscope-discord-roles") || env.DISCORD_EARTHQUAKE_ROLE_IDS;
    const result = await runDiscordRealtimeWindow({ EQ_D1: env.EQ_D1,
      DISCORD_EARTHQUAKE_WEBHOOK_URL: webhook, DISCORD_EARTHQUAKE_ROLE_IDS: roles });
    return Response.json(result, { status: result.enabled ? 200 : 503 });
  }
};
