import assert from "node:assert/strict";
import { getSnowDepthAxisMaximum, splitAmedasChartSegments } from "../src/amedasChart.js";
import { buildAmedasPoints, fetchAmedasLatestTime, getAmedasSnowMapTime } from "../src/jma/amedas.js";
import { AMEDAS_SNOW_LEVELS, JMA_ENDPOINTS, getAmedasObservationColor } from "../src/config.js";

for (const [index, level] of AMEDAS_SNOW_LEVELS.entries()) {
  assert.equal(getAmedasObservationColor("snow", level.min), level.color, `${level.label}の下限は凡例と同じ色`);
  const next = AMEDAS_SNOW_LEVELS[index - 1];
  if (next) assert.equal(getAmedasObservationColor("snow", next.min - 0.01), level.color, `${level.label}の上限直前も凡例と同じ色`);
}

assert.equal(getAmedasSnowMapTime("20261028083000"), "20261028080000");
assert.equal(getAmedasSnowMapTime("20261028000000"), "20261028000000");

const stations = Object.fromEntries(["a", "b", "c", "d"].map((id) => [id, {
  kjName: id,
  lat: [40, 0],
  lon: [140, 0]
}]));
const observations = {
  a: { temp: [3, 0] },
  b: { temp: [4, 0] },
  c: { temp: [5, 0] }
};
const hourly = {
  a: { snow: [37, 0], snow1h: [8, 0] },
  b: { snow: [0, 0] },
  c: { snow: [12, 1], snow1h: [4, 0] },
  d: { snow: [9, 0] }
};
const points = new Map(buildAmedasPoints(observations, stations, hourly).map((point) => [point.id, point]));
assert.equal(points.get("a").values.snow, 37);
assert.equal(points.get("a").values.temperature, 3);
assert.equal(points.get("b").values.snow, 0);
assert.equal(points.get("c").values.snow, null, "品質不良や1時間降雪量を積雪深として扱わない");
assert.equal(points.get("d").values.snow, 9, "毎時データにのみ存在する観測点も表示対象に含める");
assert.equal(buildAmedasPoints(observations, stations, null)[0].values.snow, null);

const requests = [];
const originalFetch = globalThis.fetch;
const pressureResponse = Promise.withResolvers();
const observationsReady = Promise.withResolvers();
globalThis.fetch = async (url) => {
  requests.push(String(url));
  if (url === JMA_ENDPOINTS.amedasTimeList) return new Response("2026-10-28T08:30:00+09:00");
  if (url === JMA_ENDPOINTS.amedasStationTable) return Response.json(stations);
  if (url === `${JMA_ENDPOINTS.amedasMapBase}/20261028083000.json`) return Response.json(observations);
  if (url === `${JMA_ENDPOINTS.amedasMapBase}/20261028080000.json`) return Response.json(hourly);
  if (url === JMA_ENDPOINTS.amedasDailySurface) return pressureResponse.promise;
  return new Response("");
};
try {
  const latest = fetchAmedasLatestTime({ onObservations: observationsReady.resolve });
  const timeout = setTimeout(() => observationsReady.reject(new Error("Observations waited for the pressure ranking")), 2000);
  try {
    const partial = await Promise.race([observationsReady.promise, latest]);
    assert.equal(partial.points.find((point) => point.id === "a").values.temperature, 3);
    assert.equal(partial.snowLatestTime, "2026/10/28 08:00");
    assert.equal(partial.pressureRankings, undefined);
  } finally {
    clearTimeout(timeout);
    pressureResponse.resolve(new Response(""));
  }
  const actual = await latest;
  assert.ok(requests.includes(`${JMA_ENDPOINTS.amedasMapBase}/20261028080000.json`));
  assert.equal(actual.snowLatestTime, "2026/10/28 08:00");
  assert.equal(actual.points.find((point) => point.id === "a").values.snow, 37);
  assert.equal(actual.points.find((point) => point.id === "a").values.temperature, 3);
} finally {
  globalThis.fetch = originalFetch;
}

const snowPoints = [
  { minute: 0, value: 0 }, { minute: 60, value: 0 },
  { minute: 120, value: 2 }, { minute: 240, value: 4 }
];
assert.deepEqual(splitAmedasChartSegments(snowPoints, "value", "snow").map((segment) => segment.length), [3, 1]);
assert.deepEqual(splitAmedasChartSegments(snowPoints, "value", "temperature").map((segment) => segment.length), [1, 1, 1, 1]);
assert.equal(getSnowDepthAxisMaximum(0), 2);
assert.equal(getSnowDepthAxisMaximum(1), 2);
assert.equal(getSnowDepthAxisMaximum(37), 38);
assert.equal(getSnowDepthAxisMaximum(-1), 2);
console.log("AMeDAS snow tests passed");
