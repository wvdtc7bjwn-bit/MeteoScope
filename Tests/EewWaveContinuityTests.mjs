import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const start = source.indexOf("function createEewFeatureCollection(");
const end = source.indexOf("function getJma2001WaveDistances(", start);
const context = vm.createContext({
  getJma2001WaveDistances: () => ({ pDistanceKm: 20, sDistanceKm: 10 }),
  createGeodesicCircle: (center, radius) => [[...center], [radius, 0], [...center]]
});
vm.runInContext(source.slice(start, end), context);
const event = { eventId: "new", waveOnly: true, canRenderWaves: true, coordinates: [140, 35],
  originTime: "2026-12-19T12:00:00+09:00", depth: 30 };
const now = Date.parse(event.originTime) + 180_000;
const waves = [];
const collection = context.createEewFeatureCollection([event], now, value => waves.push(value.eventId));
assert.deepEqual(Array.from(collection.features, feature => feature.properties.featureType), ["wave", "wave", "hypocenter"]);
assert.deepEqual(waves, ["new"]);
assert.deepEqual(Array.from(collection.features.at(-1).geometry.coordinates), [140, 35]);
context.getJma2001WaveDistances = () => ({ pDistanceKm: null, sDistanceKm: null });
const expired = context.createEewFeatureCollection([event], now, () => assert.fail("expired waves"));
assert.equal(expired.features.length, 0, "継続波の範囲外では震源を残さない");
const active = context.createEewFeatureCollection([{ ...event, waveOnly: false }], now);
assert.equal(active.features[0].properties.featureType, "hypocenter", "発表中の震源は波の範囲外でも維持");
console.log("EEW wave continuity tests passed.");
