import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { versionMapGeometryUrl } from "../src/map/baseMapTiles.js";
import { baseMapTileManifest } from "../src/map/data/baseMapTileManifest.js";

const url = versionMapGeometryUrl("/data/japan-prefectures-map.geojson", "prefectures");
assert.match(url, /mapVersion=[a-f0-9]{64}$/u);
assert.throws(() => versionMapGeometryUrl("/data/unknown.geojson", "unknown"));

const handlers = new Map(), entries = new Map();
let requests = 0;
const cacheFor = name => ({
  match: async request => entries.get(name)?.get(request.url)?.clone(),
  put: async (request, response) => {
    if (!entries.has(name)) entries.set(name, new Map());
    entries.get(name).set(request.url, response.clone());
  },
  keys: async () => [...(entries.get(name)?.keys() ?? [])].map(key => new Request(key)),
  delete: async request => entries.get(name)?.delete(request.url)
});
const context = vm.createContext({
  self: { location: { origin: "https://example.test" },
    addEventListener: (event, handler) => handlers.set(event, handler) },
  caches: { open: async name => cacheFor(name) },
  fetch: async () => { requests += 1; return new Response("stored geometry"); },
  URL, Request, Response
});
vm.runInContext(await readFile(new URL("../public/sw.js", import.meta.url), "utf8"), context);
async function requestGeometry(path) {
  let responsePromise;
  const tasks = [];
  const request = new Request(new URL(path, "https://example.test"));
  handlers.get("fetch")({
    request,
    respondWith: promise => { responsePromise = promise; },
    waitUntil: promise => tasks.push(promise)
  });
  assert.ok(responsePromise);
  const response = await responsePromise;
  assert.equal(await response.text(), "stored geometry");
  await Promise.all(tasks);
}
await requestGeometry(url);
await requestGeometry(url);
const tileUrl = `/data/base-map-tiles/${baseMapTileManifest.version}/5/26/13.pbf`;
await requestGeometry(tileUrl);
await requestGeometry(tileUrl);
assert.equal(requests, 2, "geometry and tiles are reused after the first request");
for (let x = 0; x < 300; x++) {
  await requestGeometry(`/data/base-map-tiles/${baseMapTileManifest.version}/10/${x}/0.pbf`);
}
const requestsAfterPan = requests;
await requestGeometry(tileUrl);
assert.equal(requests, requestsAfterPan, "a visited tile is retained after more than 256 other tiles");
console.log("Versioned map geometry survives a later request");
