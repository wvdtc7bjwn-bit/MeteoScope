import { isWolfxTsunamiPayload } from "./sourceStore.js";

export const WOLFX_TSUNAMI_WS_URL = "wss://ws-api.wolfx.jp/jma_tsunami";

export function createWolfxTsunamiObservationClient({
  onUpdate = () => {}, onStatus = () => {}, WebSocketImpl = globalThis.WebSocket,
  setTimer = setTimeout, clearTimer = clearTimeout, now = () => Date.now(), random = Math.random
} = {}) {
  let running = false, generation = 0, socket = null, watchdog = null, retry = null;
  let freshnessTimer = null, freshnessVersion = 0, attempts = 0, lastMessageAt = 0;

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
      if (now() - lastMessageAt >= 150000) { current.close(); return; }
      try { current.send("ping"); } catch { current.close(); return; }
      armWatchdog(token, current, 60000);
    }, timeout);
  }
  function scheduleReconnect(token) {
    if (!running || generation !== token || retry != null) return;
    const delay = Math.min(60000, 1000 * 2 ** Math.min(attempts++, 6)) * (0.75 + random() * 0.5);
    retry = setTimer(() => { retry = null; connect(token); }, delay);
  }
  function connect(token) {
    if (!running || generation !== token || socket) return;
    if (!WebSocketImpl) { onStatus("error"); return; }
    try { socket = new WebSocketImpl(WOLFX_TSUNAMI_WS_URL); }
    catch { onStatus("error"); scheduleReconnect(token); return; }
    const current = socket;
    watchdog = setTimer(() => {
      watchdog = null;
      if (running && generation === token && socket === current && current.readyState !== 1) current.close();
    }, 15000);
    current.onopen = () => {
      if (!running || generation !== token || socket !== current) return;
      attempts = 0; lastMessageAt = now();
      cancel(watchdog); watchdog = null;
      onStatus("connected");
      try { current.send("query_jmatsunami"); } catch { current.close(); return; }
      armWatchdog(token, current);
    };
    current.onmessage = event => {
      if (!running || generation !== token || socket !== current) return;
      lastMessageAt = now();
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
      socket = null; cancel(watchdog); watchdog = null;
      if (!running || generation !== token) return;
      onStatus("error"); scheduleReconnect(token);
    };
  }
  return {
    start() {
      if (running) return;
      running = true;
      generation++;
      connect(generation);
    },
    stop() {
      running = false; generation++; freshnessVersion++;
      cancel(watchdog); cancel(retry); cancel(freshnessTimer);
      watchdog = retry = freshnessTimer = null;
      const old = socket; socket = null; old?.close();
    },
    refresh() {
      if (!running || socket?.readyState !== 1) return;
      try { socket.send("query_jmatsunami"); } catch { socket.close(); }
    }
  };
}
