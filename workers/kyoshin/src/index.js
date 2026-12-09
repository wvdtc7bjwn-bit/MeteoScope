import stations from "../../../src/kyoshin/stations.json" with { type: "json" };
import { FRAME_FRESH_MS, KYOSHIN_SOCKET_PROTOCOL, KYOSHIN_ACCESS_REVOKED } from "../../../src/kyoshin/protocol.js";
import { getAuthorizedKyoshinSessions } from "../../../functions/_shared/accountEarlyAccess.js";
import { fetchStationFrame, getFeedConfig, isAllowedOrigin } from "./feed.js";

const SUBSCRIBERS = "kyoshin";
const MAX_SUBSCRIBERS = 128;
const TICKS_PER_ALARM = 15;
const TICK_MS = 1_000;

function gate(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/kyoshin/ws" || request.method !== "GET") return 404;
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return 426;
  const feed = getFeedConfig(env);
  if (!feed) return 503;
  if (isLocalDemo(request, env, feed)) return 0;
  return url.hostname === "kyoshin.internal" && /^[\w-]{43}$/u.test(sessionHash(request)) ? 0 : 403;
}

function isLocalDemo(request, env, feed) {
  return env.KYOSHIN_LOCAL_DEMO === "true" && feed?.mode === "demo"
    && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)
    && isAllowedOrigin(request.headers.get("Origin"), env.KYOSHIN_ALLOWED_ORIGINS, feed);
}

const sessionHash = request => request.headers.get("X-Kyoshin-Session-Hash") || "";

export default {
  fetch(request, env) {
    const status = gate(request, env);
    if (status) return new Response(null, { status });
    const hub = env.KYOSHIN_HUB.get(env.KYOSHIN_HUB.idFromName("global"));
    return hub.fetch(request);
  }
};

export class KyoshinHub {
  constructor(state, env, { now = Date.now, read = fetchStationFrame, authorize = getAuthorizedKyoshinSessions,
    pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
    this.state = state;
    this.env = env;
    this.feed = getFeedConfig(env);
    this.now = now;
    this.read = read;
    this.authorize = authorize;
    this.pause = pause;
    this.lastTimestamp = 0;
    this.nextAttempt = 0;
    this.failures = 0;
    this.running = false;
  }

  subscribers() {
    return this.state.getWebSockets(SUBSCRIBERS)
      .filter(socket => socket.readyState === 1);
  }

  async fetch(request) {
    const status = gate(request, this.env);
    if (status) return new Response(null, { status });
    const local = isLocalDemo(request, this.env, this.feed);
    const hash = local ? "" : sessionHash(request);
    if (!local) {
      try {
        const allowed = await this.authorize(this.env.NOTIFICATIONS_DB, [hash], this.now());
        if (!allowed.has(hash)) return new Response(null, { status: 403 });
      } catch {
        return new Response(null, { status: 503 });
      }
    }
    if (this.subscribers().length >= MAX_SUBSCRIBERS) return new Response(null, { status: 503 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.state.acceptWebSocket(server, [SUBSCRIBERS]);
    server.serializeAttachment({ hash, local });
    // An existing alarm is shared by all subscribers. The first one wakes it.
    try {
      if (!this.running && await this.state.storage.getAlarm() === null) {
        await this.state.storage.setAlarm(this.now());
      }
    } catch {
      server.close(1011, "feed unavailable");
      return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 101, webSocket: client,
      headers: local ? undefined : { "Sec-WebSocket-Protocol": KYOSHIN_SOCKET_PROTOCOL } });
  }

  async alarm() {
    if (this.running || !this.feed) return;
    this.running = true;
    try {
      for (let tick = 0; tick < TICKS_PER_ALARM; tick += 1) {
        if (!this.subscribers().length) break;
        const started = this.now();
        if (started >= this.nextAttempt) await this.poll();
        if (!this.subscribers().length) break;
        if (tick + 1 < TICKS_PER_ALARM) await this.pause(Math.max(0, TICK_MS - (this.now() - started)));
      }
    } finally {
      this.running = false;
      if (this.subscribers().length) await this.state.storage.setAlarm(this.now() + TICK_MS);
      else {
        this.nextAttempt = 0;
        this.failures = 0;
      }
    }
  }

  async poll() {
    const peers = this.subscribers().map(socket => ({ socket, ...socket.deserializeAttachment() }));
    try {
      const frame = await this.read(this.feed, stations);
      if (!frame || this.now() - frame.t >= FRAME_FRESH_MS) throw new Error("kyoshin_stale_upstream");
      this.nextAttempt = 0;
      this.failures = 0;
      if (frame.t <= this.lastTimestamp) return;
      const hashes = [...new Set(peers.filter(peer => peer.hash).map(peer => peer.hash))];
      const authorized = hashes.length ? await this.authorize(this.env.NOTIFICATIONS_DB, hashes, this.now()) : new Set();
      this.lastTimestamp = frame.t;
      const payload = JSON.stringify({ type: "kyoshin", source: "kyoshin", data: frame,
        ...(this.feed.mode === "demo" ? { demo: true } : {}),
        timestamp: new Date(this.now()).toISOString() });
      for (const { socket, hash, local } of peers) {
        if (socket.readyState !== 1) continue;
        if (!authorized.has(hash) && !(local && this.env.KYOSHIN_LOCAL_DEMO === "true" && this.feed.mode === "demo")) {
          socket.close(KYOSHIN_ACCESS_REVOKED, "access revoked");
          continue;
        }
        try {
          socket.send(payload);
        } catch {
          try { socket.close(1011, "send failed"); } catch { /* Already closed. */ }
        }
      }
    } catch {
      this.failures += 1;
      this.nextAttempt = this.now() + Math.min(30_000, 1_000 * 2 ** Math.min(this.failures, 5));
    }
  }

  webSocketMessage(socket) {
    socket.close(1008, "receive only");
  }

  webSocketClose(socket) {
    if (socket.readyState !== 3) socket.close();
  }

  webSocketError(socket) {
    if (socket.readyState !== 3) socket.close(1011, "connection error");
  }
}
