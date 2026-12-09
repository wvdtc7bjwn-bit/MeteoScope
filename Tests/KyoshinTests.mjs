import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import stations from "../src/kyoshin/stations.json" with { type: "json" };
import { createKyoshinClient } from "../src/kyoshin/client.js";
import { createDemoStationFrame } from "../src/kyoshin/demo.js";
import { createKyoshinMapLayer } from "../src/kyoshin/layer.js";
import { resolveKyoshinConfig } from "../src/kyoshin/control.js";
import { FRAME_FRESH_MS, IMAGE_SIZE, KYOSHIN_ACCESS_REVOKED, KYOSHIN_SOCKET_PROTOCOL, readStationMessage } from "../src/kyoshin/protocol.js";
import { getAuthorizedKyoshinSessions, setAccountEarlyAccess, setAccountKyoshin } from "../functions/_shared/accountEarlyAccess.js";
import { hashQuizToken } from "../functions/_shared/quizSecurity.js";
import { onRequest as pagesWebSocket } from "../functions/api/kyoshin/ws.js";
import worker, { KyoshinHub } from "../workers/kyoshin/src/index.js";
import { fetchBoundedBytes, fetchStationFrame, getFeedConfig, isAllowedOrigin } from "../workers/kyoshin/src/feed.js";
import { parseKyoshinGif } from "../workers/kyoshin/src/gif.js";

const baseTime = Date.parse("2026-12-09T02:00:00Z");
const version = "sha256:" + createHash("sha256").update(JSON.stringify(stations.rows)).digest("hex");
assert.equal(stations.version, version);
assert.equal(stations.rows.length, 1632);
assert.ok(stations.rows.every(([x, y, lon, lat]) => Number.isInteger(x) && Number.isInteger(y)
  && x >= 0 && x < 352 && y >= 0 && y < 400 && Math.abs(lon) <= 180 && Math.abs(lat) <= 90));
assert.match(readFileSync(new URL("../public/licenses/kyoshin-observation-points-MIT.txt", import.meta.url), "utf8"),
  /MIT License[\s\S]*Copyright \(c\) 2025 ingen084/);

// Single offset subimage with a local palette and a transparent pixel.
// Every sample emits a clear code, then the index, so all codes are three bits.
function fixtureGif({ interlaced = false, paletteIndex = [1, 2, 3, 1, 2, 3, 1, 2] } = {}) {
  const codes = [...paletteIndex.flatMap(index => [4, index]), 5];
  const packed = new Uint8Array(Math.ceil(codes.length * 3 / 8));
  for (let i = 0; i < codes.length; i++) {
    for (let bit = 0; bit < 3; bit++) {
      const position = i * 3 + bit;
      packed[position >> 3] |= ((codes[i] >> bit) & 1) << (position & 7);
    }
  }
  return new Uint8Array([
    ...Buffer.from("GIF89a"), 96, 1, 144, 1, 0, 0, 0,
    0x21, 0xf9, 4, 1, 0, 0, 2, 0,
    0x2c, 10, 0, 20, 0, 2, 0, 4, 0, interlaced ? 0xc1 : 0x81,
    0, 0, 0, 50, 100, 200, 30, 60, 90, 180, 140, 20,
    2, packed.length, ...packed, 0, 0x3b
  ]);
}
const fixture = fixtureGif();
const fixtureStations = { version: "test", rows: [
  [10, 20, 141, 39], [11, 20, 142, 39], [10, 21, 141, 38], [8, 20, 141, 37], [10, 22, 142, 38]
] };
assert.deepEqual(parseKyoshinGif(fixture, fixtureStations.rows), [[0, 50, 100, 200], [2, 180, 140, 20]]);
assert.deepEqual(parseKyoshinGif(fixtureGif({ interlaced: true }), fixtureStations.rows),
  [[0, 50, 100, 200], [4, 180, 140, 20]]);
assert.throws(() => parseKyoshinGif(fixture.subarray(0, fixture.length - 2), fixtureStations.rows), /gif_/);
assert.throws(() => parseKyoshinGif(fixtureGif({ paletteIndex: [1, 2, 3] }), fixtureStations.rows), /gif_invalid_pixel_stream/);
const animated = new Uint8Array([...fixture.slice(0, -1), ...fixture.slice(21)]);
assert.throws(() => parseKyoshinGif(animated, fixtureStations.rows), /gif_animated_image/);

const gifConfig = { mode: "gif", url: "https://upstream.example" };
let calls = [];
const recovered = await fetchStationFrame(gifConfig, fixtureStations, async (url, options) => {
  calls.push([url, options.redirect]);
  if (calls.length === 1) return new Response(null, { status: 404 });
  return new Response(fixture, { headers: { "content-type": "image/gif" } });
}, () => baseTime);
assert.equal(recovered.t, baseTime - 4000);
assert.deepEqual(recovered.p, parseKyoshinGif(fixture, fixtureStations.rows));
assert.deepEqual(calls.map(([, redirect]) => redirect), ["error", "error"]);
assert.match(calls[0][0], /20261209\/20261209105957\.jma_s\.gif$/);
await assert.rejects(fetchBoundedBytes(async () => new Response(fixture, { headers: { "content-type": "image/gif" } }),
  "https://upstream.example", { timeout: 100, maxBytes: 2, accepts: "image/gif" }), /too_large/);
let aborted = false;
await assert.rejects(fetchBoundedBytes(async (_, { signal }) => {
  signal.addEventListener("abort", () => { aborted = true; });
  return new Response(new ReadableStream({ start() {} }), { headers: { "content-type": "image/gif" } });
}, "https://upstream.example", { timeout: 5, maxBytes: 1024, accepts: "image/gif" }), /timeout/);
assert.equal(aborted, true);

const wire = (data) => JSON.stringify({ type: "kyoshin", source: "kyoshin", data });
const frameAt = (t, p = [[0, 10, 50, 90]]) => ({ t, s: IMAGE_SIZE, v: fixtureStations.version, p });
assert.equal(readStationMessage(wire({ ...frameAt(baseTime), v: "other" }), fixtureStations, baseTime), null);
assert.equal(readStationMessage(wire(frameAt(baseTime + 3000)), fixtureStations, baseTime), null);
assert.equal(readStationMessage(wire(frameAt(baseTime, [[0, 256, 0, 0], [99, 2, 4, 6]])), fixtureStations, baseTime), null);
assert.deepEqual(readStationMessage(wire(frameAt(baseTime, [[0, 10, 50, 90], [0, 0, 0, 0], [1, 1, 2, 3]])),
  fixtureStations, baseTime).p, [[0, 10, 50, 90], [1, 1, 2, 3]]);

let now = baseTime;
const timers = new Map();
const frames = [];
const statuses = [];
const sockets = [];
function advance(ms) {
  const until = now + ms;
  while (true) {
    const due = [...timers].sort((a, b) => a[1].time - b[1].time)[0];
    if (!due || due[1].time > until) break;
    timers.delete(due[0]);
    now = due[1].time;
    due[1].handler();
  }
  now = until;
}
const client = createKyoshinClient({
  stationTable: fixtureStations, now: () => now, random: () => 0,
  schedule: (handler, delay) => { timers.set(handler, { handler, time: now + delay }); return handler; },
  cancel: handler => timers.delete(handler),
  connect: () => {
    const socket = new EventTarget();
    socket.close = () => socket.dispatchEvent(new Event("close"));
    sockets.push(socket);
    return socket;
  },
  onFrame: (frame) => frames.push(frame), onStatus: (status) => statuses.push(status)
});
const receive = (data, socket = sockets.at(-1)) => socket.dispatchEvent(new MessageEvent("message", { data: wire(data) }));
client.setActive(true);
receive(frameAt(now - FRAME_FRESH_MS));
assert.equal(statuses.at(-1), "stale");
assert.equal(frames.length, 0);
receive(frameAt(now));
receive(frameAt(now));
receive(frameAt(now - 1));
assert.equal(frames.length, 1);
advance(FRAME_FRESH_MS);
assert.equal(frames.at(-1), null);
assert.equal(statuses.at(-1), "stale");
sockets[0].close();
assert.equal(statuses.at(-1), "reconnecting");
advance(499);
assert.equal(sockets.length, 1);
advance(1);
assert.equal(sockets.length, 2);
receive(frameAt(now), sockets[0]);
assert.equal(frames.at(-1), null);
receive(frameAt(now));
assert.equal(statuses.at(-1), "live");
client.setActive(false);
assert.equal(timers.size, 0);
assert.equal(statuses.at(-1), "stopped");
client.setActive(true);
assert.equal(sockets.length, 3);
client.setActive(false);

const layers = new Map();
const sources = new Map();
const mapEvents = new Map();
let writes = 0;
const map = {
  isStyleLoaded: () => false, on: (name, handler) => mapEvents.set(name, handler),
  getLayer: id => layers.get(id), getSource: id => sources.get(id),
  addLayer: ({ id, ...rest }) => layers.set(id, rest),
  addSource: (id, { data }) => sources.set(id, { data, setData(next) { this.data = next; writes++; } })
};
const setFrame = createKyoshinMapLayer(map);
setFrame(frameAt(now), fixtureStations);
assert.equal(sources.size, 0);
mapEvents.get("load")();
assert.equal(sources.size, 1);
const dataSource = () => sources.values().next().value.data;
assert.deepEqual(dataSource().features[0].geometry.coordinates, [141, 39]);
assert.equal(dataSource().features[0].properties.color, "rgb(10,50,90)");
setFrame(frameAt(now + 1), fixtureStations);
assert.equal(writes, 0);
layers.clear();
sources.clear();
mapEvents.get("style.load")();
assert.equal(dataSource().features.length, 1);
setFrame(null, fixtureStations);
assert.equal(dataSource().features.length, 0);

assert.equal(getFeedConfig({ KYOSHIN_SOURCE_MODE: "gif", KYOSHIN_GIF_BASE_URL: "https://example.com" }), null);
assert.equal(isAllowedOrigin("https://example.com", "https://example.com", { mode: "demo" }), false);
assert.deepEqual(resolveKyoshinConfig({ DEV: true }, { hostname: "localhost", search: "?kyoshin=demo" }), { local: true, demo: true });
assert.deepEqual(resolveKyoshinConfig({ DEV: true }, { hostname: "localhost", search: "?tab=earthquake" }), { local: true, live: true });
assert.deepEqual(resolveKyoshinConfig({ DEV: false }, { protocol: "https:", hostname: "meteoscope.pages.dev", host: "meteoscope.pages.dev", search: "?kyoshin=demo" }),
  { external: false, url: "wss://meteoscope.pages.dev/api/kyoshin/ws" });
assert.equal(resolveKyoshinConfig({ DEV: false }, { hostname: "localhost", search: "?tab=earthquake" }), null);
assert.equal(resolveKyoshinConfig({ DEV: false }, { hostname: "localhost", search: "?kyoshin=demo" }), null);
assert.equal(resolveKyoshinConfig({ DEV: false }, { hostname: "localhost", search: "?kyoshin=worker" }), null);
assert.equal(resolveKyoshinConfig({ DEV: true }, { hostname: "localhost", search: "?kyoshin=worker" }).url,
  "ws://127.0.0.1:8787/kyoshin/ws");
const env = { KYOSHIN_SOURCE_MODE: "demo", KYOSHIN_ALLOWED_ORIGINS: "http://localhost:5173", KYOSHIN_LOCAL_DEMO: "true" };
const route = (origin) => new Request("http://localhost:8787/kyoshin/ws", { headers: { origin, upgrade: "websocket" } });
assert.equal(worker.fetch(route("https://example.com"), env).status, 403);
let forward = 0;
assert.equal(worker.fetch(route("http://localhost:5173"), {
  ...env, KYOSHIN_HUB: { idFromName: name => name, get: name => {
    assert.equal(name, "global");
    return { fetch: () => { forward++; return new Response(null, { status: 200 }); } };
  } }
}).status, 200);
assert.equal(forward, 1);

let subscriptions = [];
const alarms = [];
let reads = 0;
const messages = [];
const state = {
  getWebSockets: () => subscriptions,
  storage: { setAlarm: when => alarms.push(when) }
};
const listeners = () => ({ readyState: 1, deserializeAttachment: () => ({ local: true }),
  send: message => messages.push(message) });
let removeClients = false;
const testOptions = {
  now: () => now,
  read: async () => { reads++; return createDemoStationFrame(stations, now); },
  pause: async (delay) => { now += delay; if (removeClients) subscriptions = []; }
};
const hub = new KyoshinHub(state, env, testOptions);
await hub.alarm();
assert.equal(reads + alarms.length, 0);
subscriptions = [listeners(), listeners()];
await hub.alarm();
assert.equal(reads, 15, "subscribers share an upstream read");
assert.equal(messages.length, 30);
assert.equal(messages[0], messages[1], "both clients receive the same serialized frame");
assert.equal(alarms.length, 1);
removeClients = true;
await hub.alarm();
assert.equal(reads, 16);
assert.equal(alarms.length, 1, "the final disconnect prevents rescheduling");
subscriptions = [listeners()];
now += 1000;
await new KyoshinHub(state, env, testOptions).alarm();
assert.equal(reads, 17, "a recreated object discovers the socket from its attachment");

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`CREATE TABLE quiz_accounts (id TEXT PRIMARY KEY);
  CREATE TABLE quiz_sessions (token_hash TEXT PRIMARY KEY, account_id TEXT, expires_at TEXT);
  CREATE TABLE app_records (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
  INSERT INTO quiz_accounts VALUES ('account-a'), ('account-b');`);
const db = { prepare(sql) {
  const statement = sqlite.prepare(sql);
  return { bind(...values) {
    const params = Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value]));
    const numbered = /\?\d/u.test(sql);
    const args = numbered ? [params] : values;
    return {
      run: () => statement.run(...args),
      all: () => ({ results: statement.all(...args) })
    };
  } };
} };
const tokenA = "a".repeat(43);
const hashA = await hashQuizToken(tokenA);
const hashB = await hashQuizToken("b".repeat(43));
const addSession = sqlite.prepare("INSERT INTO quiz_sessions VALUES (?, ?, ?)");
addSession.run(hashA, "account-a", new Date(now + 60_000).toISOString());
addSession.run(hashB, "account-b", new Date(now + 60_000).toISOString());
await assert.rejects(setAccountKyoshin(db, "account-a", true), TypeError);
await setAccountEarlyAccess(db, "account-a", true);
await setAccountEarlyAccess(db, "account-b", true);
assert.deepEqual(await getAuthorizedKyoshinSessions(db, [hashA, hashB], now), new Set());
await setAccountKyoshin(db, "account-a", true);
await setAccountEarlyAccess(db, "account-a", true);
assert.deepEqual(await getAuthorizedKyoshinSessions(db, [hashA, hashB], now), new Set([hashA]));
assert.deepEqual(await getAuthorizedKyoshinSessions(db, [hashA], now + 60_000), new Set());

let forwarded;
const pagesEnv = { KYOSHIN_FEED: { fetch(request) { forwarded = request; return new Response(); } } };
const upgrade = (origin, protocol) => pagesWebSocket({ env: pagesEnv, request: new Request("https://meteoscope.pages.dev/api/kyoshin/ws", {
  headers: { Origin: origin, Upgrade: "websocket", "Sec-WebSocket-Protocol": protocol }
}) });
assert.equal((await upgrade("https://meteoscope.pages.dev", KYOSHIN_SOCKET_PROTOCOL)).status, 401);
assert.equal((await upgrade("https://example.com", `${KYOSHIN_SOCKET_PROTOCOL}, ${tokenA}`)).status, 403);
assert.equal(forwarded, undefined);
assert.equal((await upgrade("https://wvdtc7bjwn-bit.github.io", `${KYOSHIN_SOCKET_PROTOCOL}, ${tokenA}`)).status, 200);
assert.equal(forwarded.headers.get("X-Kyoshin-Session-Hash"), hashA);
assert.ok(!JSON.stringify([...forwarded.headers]).includes(tokenA));
assert.ok(!forwarded.url.includes(tokenA));

const revoked = [];
const productionFrames = [];
const subscriber = hash => ({ readyState: 1, deserializeAttachment: () => ({ hash }),
  send: data => productionFrames.push({ hash, data }), close: code => revoked.push({ hash, code }) });
subscriptions = [subscriber(hashA), subscriber(hashB)];
const productionHub = new KyoshinHub(state, { KYOSHIN_SOURCE_MODE: "demo", NOTIFICATIONS_DB: db }, testOptions);
await productionHub.poll();
assert.deepEqual(productionFrames.map(frame => frame.hash), [hashA]);
assert.deepEqual(revoked, [{ hash: hashB, code: KYOSHIN_ACCESS_REVOKED }]);
await setAccountEarlyAccess(db, "account-a", false);
await setAccountEarlyAccess(db, "account-a", true);
subscriptions = [subscriber(hashA)];
now += 1_000;
await productionHub.poll();
assert.equal(productionFrames.length, 1, "the first frame after revocation is withheld");
assert.deepEqual(revoked.at(-1), { hash: hashA, code: KYOSHIN_ACCESS_REVOKED });
sqlite.close();
console.log("Kyoshin station mapping, route, subscription, reconnect, GIF and style-restoration tests passed");
