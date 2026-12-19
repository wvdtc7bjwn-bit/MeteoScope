// One subscription per tab for the always-on JMA earthquake and tsunami feeds.
// Other feeds are excluded so they are not received without being enabled.
export const WOLFX_SHARED_URL = "wss://ws-api.wolfx.jp/all_eew?exclude=sc_eew,fj_eew,cq_eew,cenc_eew,cenc_eqlist,jma_eew,jma_special_eq";

export function createWolfxSharedSocketClass({ WebSocketImpl = globalThis.WebSocket, now = Date.now } = {}) {
  let upstream = null, lastPingAt = -Infinity;
  const subscribers = new Set();
  function closeUpstream() {
    const old = upstream; upstream = null; lastPingAt = -Infinity;
    if (old) { old.onopen = old.onmessage = old.onerror = old.onclose = null; old.close(); }
  }
  function ensureUpstream() {
    if (upstream) return;
    const current = new WebSocketImpl(WOLFX_SHARED_URL);
    upstream = current;
    current.onopen = () => {
      if (upstream !== current) return;
      for (const subscriber of [...subscribers]) subscriber.open();
    };
    current.onmessage = event => {
      if (upstream !== current) return;
      let type = "";
      try { type = JSON.parse(event.data)?.type ?? ""; } catch { /* raw control frame */ }
      for (const subscriber of [...subscribers]) {
        if (type === "jma_eqlist" && subscriber.feed !== "jma_eqlist") continue;
        if (type === "jma_tsunami" && subscriber.feed !== "jma_tsunami") continue;
        subscriber.onmessage?.(event);
      }
    };
    current.onerror = event => {
      if (upstream !== current) return;
      for (const subscriber of [...subscribers]) subscriber.onerror?.(event);
    };
    current.onclose = event => {
      if (upstream !== current) return;
      upstream = null; lastPingAt = -Infinity;
      const closed = [...subscribers]; subscribers.clear();
      for (const subscriber of closed) subscriber.closed(event);
    };
  }
  return class WolfxSharedSocket {
    static invalidate() {
      closeUpstream();
      const closed = [...subscribers]; subscribers.clear();
      for (const subscriber of closed) subscriber.closed();
    }
    terminate() { WolfxSharedSocket.invalidate(); }
    readyState = 0;
    constructor(url) {
      this.feed = new URL(url).pathname.slice(1);
      if (!["jma_eqlist", "jma_tsunami"].includes(this.feed)) throw new Error("Unsupported Wolfx feed");
      ensureUpstream();
      subscribers.add(this);
      if (upstream.readyState === 1) queueMicrotask(() => { if (subscribers.has(this)) this.open(); });
    }
    open() { if (this.readyState !== 0) return; this.readyState = 1; this.onopen?.(); }
    send(message) {
      if (this.readyState !== 1 || upstream?.readyState !== 1) throw new Error("Wolfx socket is not open");
      if (message === "ping") {
        if (now() - lastPingAt < 55000) return;
        lastPingAt = now();
      }
      upstream.send(message);
    }
    closed(event) { this.readyState = 3; this.onclose?.(event); }
    close() {
      if (this.readyState === 3) return;
      subscribers.delete(this);
      if (!subscribers.size) closeUpstream();
      this.closed();
    }
  };
}

export const WolfxSharedSocket = createWolfxSharedSocketClass();
