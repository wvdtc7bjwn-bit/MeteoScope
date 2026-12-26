// One connection per tab for JMA EEW, earthquake and tsunami feeds.
// Other feeds are excluded so they are not received without being enabled.
export const WOLFX_SHARED_URL = "wss://ws-api.wolfx.jp/all_eew?exclude=sc_eew,fj_eew,cq_eew,cenc_eew,cenc_eqlist,jma_special_eq";

export function createWolfxSharedSocketClass({ WebSocketImpl = globalThis.WebSocket, now = Date.now } = {}) {
  let upstream = null, lastPingAt = -Infinity, connectTimer = null;
  const subscribers = new Set();
  function closeUpstream() {
    const old = upstream; upstream = null; lastPingAt = -Infinity;
    if (connectTimer !== null) clearTimeout(connectTimer);
    connectTimer = null;
    if (old) {
      old.onopen = old.onmessage = old.onerror = old.onclose = null;
      try { old.close(); } catch { /* Some browsers reject closing a connecting socket. */ }
    }
  }
  function finishUpstream(current, event, failed = false) {
    if (upstream !== current) return;
    closeUpstream();
    const closed = [...subscribers]; subscribers.clear();
    for (const subscriber of closed) subscriber.closed(event, failed);
  }
  function ensureUpstream() {
    if (upstream) return;
    const current = new WebSocketImpl(WOLFX_SHARED_URL);
    upstream = current;
    // A stalled handshake may never emit an error or close in some browsers.
    connectTimer = setTimeout(() => finishUpstream(current, { type: "timeout" }, true), 12000);
    current.onopen = () => {
      if (upstream !== current) return;
      clearTimeout(connectTimer); connectTimer = null;
      for (const subscriber of [...subscribers]) subscriber.open();
    };
    current.onmessage = event => {
      if (upstream !== current) return;
      let type = "";
      try { type = JSON.parse(event.data)?.type ?? ""; } catch { /* raw control frame */ }
      if (type === "heartbeat" && now() - lastPingAt >= 55000) {
        try { current.send("ping"); lastPingAt = now(); }
        catch { finishUpstream(current, undefined, true); return; }
      }
      for (const subscriber of [...subscribers]) {
        if (["jma_eqlist", "jma_tsunami", "jma_eew"].includes(type) && subscriber.feed !== type) continue;
        subscriber.dispatch("message", event);
      }
    };
    current.onerror = event => {
      if (upstream !== current) return;
      finishUpstream(current, event, true);
    };
    current.onclose = event => {
      if (upstream !== current) return;
      finishUpstream(current, event);
    };
  }
  return class WolfxSharedSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSED = 3;
    CONNECTING = 0;
    OPEN = 1;
    CLOSED = 3;
    listeners = new Map();
    static invalidate() {
      closeUpstream();
      const closed = [...subscribers]; subscribers.clear();
      for (const subscriber of closed) subscriber.closed();
    }
    terminate() { WolfxSharedSocket.invalidate(); }
    readyState = 0;
    constructor(url) {
      this.feed = new URL(url).pathname.slice(1);
      if (!["jma_eqlist", "jma_tsunami", "jma_eew"].includes(this.feed)) throw new Error("Unsupported Wolfx feed");
      ensureUpstream();
      subscribers.add(this);
      if (upstream.readyState === 1) queueMicrotask(() => { if (subscribers.has(this)) this.open(); });
    }
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(listener);
    }
    removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
    dispatch(type, event) {
      this[`on${type}`]?.(event);
      for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event);
    }
    open() { if (this.readyState !== 0) return; this.readyState = 1; this.dispatch("open"); }
    send(message) {
      if (this.readyState !== 1 || upstream?.readyState !== 1) throw new Error("Wolfx socket is not open");
      if (message === "ping") {
        if (now() - lastPingAt < 55000) return;
      }
      upstream.send(message);
      if (message === "ping") lastPingAt = now();
    }
    closed(event, failed = false) {
      if (this.readyState === 3) return;
      this.readyState = 3;
      try { if (failed) this.dispatch("error", event); }
      finally { this.dispatch("close", event); }
    }
    close() {
      if (this.readyState === 3) return;
      subscribers.delete(this);
      if (!subscribers.size) closeUpstream();
      this.closed();
    }
  };
}

export const WolfxSharedSocket = createWolfxSharedSocketClass();
