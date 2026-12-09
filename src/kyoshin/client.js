import { FRAME_FRESH_MS, KYOSHIN_ACCESS_REVOKED, readStationMessage } from "./protocol.js";

const CONNECTION_TIMEOUT_MS = 20_000;
const MAX_RECONNECT_MS = 30_000;

export function createKyoshinClient({ connect, stationTable, onFrame, onStatus, onAccessRevoked,
  now = Date.now, schedule = setTimeout, cancel = clearTimeout, random = Math.random }) {
  let active = false;
  let socket;
  let retry;
  let freshness;
  let watchdog;
  let attempt = 0;
  let observedAt = 0;

  function resetSocket() {
    cancel(freshness);
    cancel(watchdog);
    const closing = socket;
    socket = undefined;
    closing?.close();
  }

  function reconnect() {
    resetSocket();
    onFrame(null);
    onStatus("reconnecting", observedAt);
    const ceiling = Math.min(MAX_RECONNECT_MS, 1_000 * 2 ** Math.min(attempt++, 5));
    retry = schedule(open, Math.round(ceiling * (0.5 + random() * 0.5)));
  }

  function open() {
    if (!active) return;
    let opened;
    try {
      opened = connect();
    } catch {
      reconnect();
      return;
    }
    socket = opened;
    const isCurrent = () => active && socket === opened;
    const closed = (event) => {
      if (!isCurrent()) return;
      if (event?.code === KYOSHIN_ACCESS_REVOKED) {
        onAccessRevoked?.();
        return;
      }
      reconnect();
    };
    const armWatchdog = () => {
      cancel(watchdog);
      watchdog = schedule(closed, CONNECTION_TIMEOUT_MS);
    };
    armWatchdog();
    opened.addEventListener("close", closed);
    opened.addEventListener("error", closed);
    opened.addEventListener("message", ({ data }) => {
      if (!isCurrent()) return;
      const currentTime = now();
      const frame = readStationMessage(data, stationTable, currentTime);
      if (!frame || frame.t <= observedAt) return;
      if (currentTime - frame.t >= FRAME_FRESH_MS) {
        if (!observedAt || currentTime - observedAt >= FRAME_FRESH_MS) onStatus("stale", observedAt || frame.t);
        return;
      }
      observedAt = frame.t;
      attempt = 0;
      armWatchdog();
      onFrame(frame);
      onStatus("live", observedAt);
      cancel(freshness);
      freshness = schedule(() => {
        onFrame(null);
        onStatus("stale", observedAt);
      }, FRAME_FRESH_MS - (currentTime - observedAt));
    });
  }

  return {
    setActive(next) {
      if (next === active) return;
      active = next;
      if (next) {
        onStatus("connecting", observedAt);
        open();
      } else {
        cancel(retry);
        resetSocket();
        attempt = 0;
        observedAt = 0;
        onFrame(null);
        onStatus("stopped", observedAt);
      }
    }
  };
}
