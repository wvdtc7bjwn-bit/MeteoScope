import assert from "node:assert/strict";
import { createWolfxSnapshotFallback } from "../src/utils/wolfxSnapshotFallback.js";
import { createWolfxEarthquakeClient } from "../src/earthquake/wolfxEarthquake.js";
import { createWolfxTsunamiObservationClient } from "../src/tsunami/wolfxObservations.js";

const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
let id = 0, resolveRequest, requestSignal, received = [];
const timers = new Map();
const setTimer = (fn, ms) => { timers.set(++id, { fn, ms }); return id; };
const clearTimer = key => timers.delete(key);
const fallback = createWolfxSnapshotFallback({
  url: "https://api.wolfx.jp/test", setTimer, clearTimer, random: () => 0,
  fetchImpl: (_url, { signal }) => {
    requestSignal = signal;
    return new Promise(resolve => { resolveRequest = resolve; });
  },
  onSnapshot: value => received.push(value)
});
fallback.start();
fallback.start();
assert.equal(timers.size, 1, "only one request is in flight");
fallback.stop();
assert.equal(requestSignal.aborted, true);
resolveRequest({ ok: true, json: async () => ({ stale: true }) });
await flush();
assert.deepEqual(received, [], "late responses after reconnection are ignored");
assert.equal(timers.size, 0);
fallback.start();
resolveRequest({ ok: true, json: async () => ({ current: true }) });
await flush();
assert.deepEqual(received, [{ current: true }]);
assert.equal([...timers.values()][0].ms, 60000);
fallback.stop();
assert.equal(timers.size, 0);

class Socket {
  static latest;
  constructor() { Socket.latest = this; this.readyState = 0; }
  send() {}
  close() { this.readyState = 3; this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
}
const row = { EventID: "20261218215400", Title: "震度速報", time_full: "2026/12/18 21:54:00",
  latitude: 43, longitude: 147, location: "北海道東方沖", shindo: "5+", magnitude: 7.4 };
let earthquakeUpdates = 0;
const quake = createWolfxEarthquakeClient({ WebSocketImpl: Socket,
  fetchImpl: async url => ({ ok: true, json: async () => url.endsWith("jma_eqlist.json")
    ? { No1: row } : { events: [] } }),
  onUpdate: () => earthquakeUpdates++
});
quake.start();
Socket.latest.close();
await flush();
assert.equal(quake.getEarthquakes()[0]?.eventId, row.EventID);
assert.ok(earthquakeUpdates > 0);
quake.stop();

let tsunamiUpdates = 0;
const tsunami = createWolfxTsunamiObservationClient({ WebSocketImpl: Socket, setTimer, clearTimer,
  fetchImpl: async () => ({ ok: true, json: async () => ({
    status: "unknown", trusted: false, observations: []
  }) }), onUpdate: () => tsunamiUpdates++
});
tsunami.start();
Socket.latest.close();
await flush();
assert.equal(tsunamiUpdates, 1);
tsunami.stop();
assert.equal(timers.size, 0);
console.log("Wolfx snapshot fallback and cancellation tests passed");
