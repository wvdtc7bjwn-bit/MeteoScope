// Poll the public snapshot only while the corresponding socket is unavailable.
export function createWolfxSnapshotFallback({
  url, onSnapshot, onFailure = () => {}, fetchImpl = globalThis.fetch?.bind(globalThis),
  setTimer = setTimeout, clearTimer = clearTimeout, random = Math.random
}) {
  let running = false, generation = 0, timer = null, timeout = null, controller = null;

  async function poll(token) {
    if (!running || generation !== token || !fetchImpl) return;
    const current = new AbortController();
    controller = current;
    timeout = setTimer(() => current.abort(), 15000);
    try {
      const response = await fetchImpl(url, { cache: "no-store", signal: current.signal });
      if (!response.ok) throw new Error("HTTP snapshot unavailable");
      const payload = await response.json();
      if (running && generation === token && !current.signal.aborted) onSnapshot(payload);
    } catch {
      if (running && generation === token) onFailure();
      // Retain the last valid report until the next attempt.
    }
    finally {
      if (generation !== token) return;
      clearTimer(timeout); timeout = null; controller = null;
      if (running) {
        const delay = Math.round(60000 * (1 + Math.max(0, Math.min(1, random())) * 0.2));
        timer = setTimer(() => { timer = null; void poll(token); }, delay);
      }
    }
  }
  return {
    start() {
      if (running || !fetchImpl) return;
      running = true;
      void poll(++generation);
    },
    stop() {
      running = false; generation++;
      if (timer !== null) clearTimer(timer);
      if (timeout !== null) clearTimer(timeout);
      controller?.abort();
      timer = timeout = controller = null;
    }
  };
}
