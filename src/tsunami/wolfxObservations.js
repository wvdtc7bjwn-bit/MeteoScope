import { isWolfxTsunamiPayload } from "./sourceStore.js";
import { createWolfxSnapshotFallback } from "../utils/wolfxSnapshotFallback.js";
import { WolfxSharedSocket } from "../utils/wolfxSharedSocket.js";

export const WOLFX_TSUNAMI_WS_URL = "wss://ws-api.wolfx.jp/jma_tsunami";

export function createWolfxTsunamiObservationClient({
  onUpdate = () => {}, onStatus = () => {}, onConnection = () => {}, WebSocketImpl = globalThis.WebSocket ? WolfxSharedSocket : undefined,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  setTimer = setTimeout, clearTimer = clearTimeout, now = () => Date.now(), random = Math.random
} = {}) {
  let running = false, generation = 0, socket = null, watchdog = null, retry = null;
  let freshnessTimer = null, fallbackTimer = null, freshnessVersion = 0, attempts = 0, lastMessageAt = 0;
  const fallback = createWolfxSnapshotFallback({
    url: "https://api.wolfx.jp/jma_tsunami.json", fetchImpl, setTimer, clearTimer, random,
    onSnapshot(payload) {
      if (!running) return;
      if (!isWolfxTsunamiPayload(payload)) { onConnection({ httpFailed: true }); return; }
      onConnection({ lastHttpSuccessAt: new Date(now()).toISOString(), httpFailed: false });
      onUpdate(payload);
      onStatus("http");
      trackFreshness(payload, generation);
    },
    onFailure: () => onConnection({ httpFailed: true })
  });

  const cancel = id => { if (id != null) clearTimer(id); };
  function trackFreshness(payload, token) {
    if (!isWolfxTsunamiPayload(payload)) return;
    const version = ++freshnessVersion;
    cancel(freshnessTimer); freshnessTimer = null;
    const deadline = Date.parse(payload.validUntil);
    if (payload.trusted !== true || !Number.isFinite(deadline) || deadline <= now()) return;
    freshnessTimer = setTimer(() => {
      if (!running || generation !== token || version !== freshnessVersion) return;
      freshnessTimer = null;
      if (deadline > now()) { trackFreshness(payload, token); return; }
      onUpdate(payload);
      onStatus("expired");
    }, Math.min(2147483647, Math.max(1, deadline - now() + 1)));
  }
  function armWatchdog(token, current, timeout = 150000) {
    cancel(watchdog);
    watchdog = setTimer(() => {
      watchdog = null;
      if (!running || generation !== token || socket !== current) return;
      if (now() - lastMessageAt >= 150000) {
        if (current.terminate) current.terminate(); else current.close();
        return;
      }
      try { current.send("ping"); } catch { current.close(); return; }
      armWatchdog(token, current, 60000);
    }, timeout);
  }
  function scheduleReconnect(token) {
    if (!running || generation !== token || retry != null) return;
    const delay = Math.min(300000, 10000 * 2 ** Math.min(attempts++, 5)) * (1 + random() * 0.25);
    retry = setTimer(() => { retry = null; connect(token); }, delay);
  }
  function connect(token) {
    if (!running || generation !== token || socket) return;
    fallbackTimer = setTimer(() => { fallbackTimer = null; fallback.start(); }, 3000);
    if (!WebSocketImpl) { onConnection({ status: "unsupported" }); onStatus("error"); fallback.start(); return; }
    onConnection({ status: "connecting" });
    try { socket = new WebSocketImpl(WOLFX_TSUNAMI_WS_URL); }
    catch { onConnection({ status: "reconnecting" }); onStatus("error"); fallback.start(); scheduleReconnect(token); return; }
    const current = socket;
    let openedAt = null;
    watchdog = setTimer(() => {
      watchdog = null;
      if (running && generation === token && socket === current && current.readyState !== 1) current.close();
    }, 15000);
    current.onopen = () => {
      if (!running || generation !== token || socket !== current) return;
      cancel(fallbackTimer); fallbackTimer = null;
      fallback.stop();
      onConnection({ status: "connected" });
      openedAt = lastMessageAt = now();
      cancel(watchdog); watchdog = null;
      onStatus("connected");
      try { current.send("query_jmatsunami"); } catch { current.close(); return; }
      armWatchdog(token, current);
    };
    current.onmessage = event => {
      if (!running || generation !== token || socket !== current) return;
      lastMessageAt = now();
      if (openedAt !== null && lastMessageAt - openedAt >= 60000) attempts = 0;
      if (event.data === "ping") { try { current.send("pong"); } catch { current.close(); } return; }
      if (event.data === "pong") return;
      let payload;
      try { payload = JSON.parse(event.data); } catch { return; }
      if (payload?.type === "heartbeat" || payload?.type === "pong") {
        onStatus("connected");
        return;
      }
      if (payload?.type && payload.type !== "jma_tsunami") return;
      if (!isWolfxTsunamiPayload(payload)) return;
      onUpdate(payload); onStatus("connected"); trackFreshness(payload, token);
    };
    current.onerror = () => { if (socket === current) current.close(); };
    current.onclose = () => {
      if (socket !== current) return;
      cancel(fallbackTimer); fallbackTimer = null;
      socket = null; cancel(watchdog); watchdog = null;
      if (!running || generation !== token) return;
      onConnection({ status: "reconnecting" });
      onStatus("error"); fallback.start(); scheduleReconnect(token);
    };
  }
  return {
    start() {
      if (running) return;
      running = true;
      generation++;
      connect(generation);
    },
    resume({ reconnect = false } = {}) {
      if (!running) { this.start(); return; }
      if (!reconnect && socket?.readyState === 1) { this.refresh(); return; }
      if (!reconnect && socket?.readyState === 0) return;
      this.stop(); attempts = 0; this.start();
    },
    stop() {
      running = false; generation++; freshnessVersion++;
      onConnection({ status: "stopped" });
      fallback.stop();
      cancel(watchdog); cancel(retry); cancel(freshnessTimer); cancel(fallbackTimer);
      watchdog = retry = freshnessTimer = fallbackTimer = null;
      const old = socket; socket = null; old?.close();
    },
    refresh() {
      if (!running || socket?.readyState !== 1) return;
      try { socket.send("query_jmatsunami"); } catch { socket.close(); }
    }
  };
}
