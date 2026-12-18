import assert from "node:assert/strict";
import { createWolfxEarthquakeClient, normalizeWolfxEarthquakeList } from "../src/earthquake/wolfxEarthquake.js";
import { normalizeP2pEarthquake, mergeRealtimeEarthquakes } from "../src/earthquake/realtimeEarthquake.js";

const row = { EventID: "20261218215508", Title: "震源・震度情報", time_full: "2026/12/18 21:54:00",
  location: "北海道東方沖", latitude: "43.7", longitude: "147.0", magnitude: "7.2",
  depth: "40km", shindo: "5+", max_lpgm: "2" };
const list = { type: "jma_eqlist", No1: row };
assert.equal(normalizeWolfxEarthquakeList(list)[0].wolfxMaxLongPeriod, 2);
assert.equal(normalizeWolfxEarthquakeList({ type: "heartbeat" }).length, 0);
assert.equal(normalizeWolfxEarthquakeList({ No1: { ...row, EventID: "" } }).length, 0);

let socket, updates = 0, requests = 0;
class FakeSocket {
  readyState = 1;
  sent = [];
  constructor() { socket = this; }
  send(value) { this.sent.push(value); }
  close() { this.onclose?.(); }
}
const detail = { events: [{ eventId: row.EventID, status: "reported",
  hypocenters: [{ name: row.location, latitude: 43.7, longitude: 147, depth: 40 }],
  reports: [
    { id: "quake", product: "VXSE53", status: "issued", issuedAt: "2026-12-18T13:00:00Z",
      originTime: "2026-12-18T12:54:00Z", hypocenter: 0, magnitude: 7.2,
      observation: { maxIntensity: "5+", prefs: [{ name: "北海道" }],
        areas: [{ code: "166", name: "根室地方中部", int: "5+", pref: 0,
          stations: [{ code: "0169100", name: "別海町常盤", int: "5+" }] }] } },
    { id: "long", product: "VXSE62", status: "issued", issuedAt: "2026-12-18T13:05:08Z",
      observation: { maxLongPeriod: "2", prefs: [{ name: "北海道" }],
        areas: [{ code: "166", name: "根室地方中部", lg: "2", pref: 0,
          stations: [{ code: "0169100", name: "別海町常盤", lg: "2", sva: 27.8 }] }] } }
  ] }] };
const client = createWolfxEarthquakeClient({ WebSocketImpl: FakeSocket, onUpdate: () => updates++,
  fetchImpl: async () => { requests++; return Response.json(detail); } });
client.start();
try {
  socket.onopen();
  assert.deepEqual(socket.sent, ["query_jmaeqlist"]);
  socket.onmessage({ data: JSON.stringify(list) });
  for (let i = 0; i < 100 && updates < 2; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(requests, 1);
  assert.equal(client.getEarthquakes()[0].intensityStations[0].stationName, "別海町常盤");
  const p2p = normalizeP2pEarthquake({ code: 551, id: "p2p", issue: { type: "ScaleAndDestination",
    time: "2026/12/18 22:00:00" }, earthquake: { time: "2026/12/18 21:55:00", maxScale: 50,
    hypocenter: { name: row.location, latitude: 43.7, longitude: 147, depth: 40, magnitude: 7.2 } } });
  assert.equal(mergeRealtimeEarthquakes([p2p], client.getEarthquakes())[0].source, "p2p");
  const enriched = client.attachLongPeriod([p2p])[0];
  assert.equal(enriched.longPeriod.maxClass, 2);
  assert.equal(enriched.longPeriod.stations[0].code, "0169100");
  assert.equal(enriched.longPeriod.areas[0].prefecture, "北海道");
  assert.equal(client.attachLongPeriod([{ ...p2p, coordinates: [130, 32] }])[0].longPeriod ?? null, null);
  socket.onmessage({ data: JSON.stringify(list) });
  assert.equal(requests, 1, "同じ一覧では詳細を再取得しない");
} finally { client.stop(); }
console.log("Wolfx earthquake tests passed");
