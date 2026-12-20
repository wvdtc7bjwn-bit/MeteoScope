import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createExpression } from "@maplibre/maplibre-gl-style-spec";
import { createLocalEewTestEvent, createLocalEewTestEvents } from "../src/eew/localEewTest.js";
import { normalizeWolfxEew } from "../src/eew/wolfxEew.js";
import { localizeText } from "../src/ui/locale.js";
import { HYPOCENTER_CROSS_IMAGE, HYPOCENTER_UNCERTAIN_IMAGE } from "../src/map/hypocenterMarker.js";

const now = Date.parse("2026-11-15T12:00:00+09:00");
const source = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const layers = new Map();
let waveCalls = 0;
let language = "ja";
const context = vm.createContext({ HYPOCENTER_CROSS_IMAGE, HYPOCENTER_UNCERTAIN_IMAGE, map: { addLayer: layer => layers.set(layer.id, layer) }, EEW_SOURCE_ID: "eew", SAMPLE_SOURCE_ID: "sample", localizeText: value => localizeText(value, language),
  getJma2001WaveDistances: () => { waveCalls++; return { pDistanceKm: 10, sDistanceKm: 5 }; },
  createGeodesicCircle: () => [[0, 0], [1, 0], [1, 1], [0, 0]] });
vm.runInContext(source.slice(source.indexOf("const HYPOCENTER_CROSS_ICON_SIZE ="), source.indexOf("let jma2001WaveDistanceCalculator")), context);
for (const id of ["eew-hypocenter-cross", "sample-cross"]) {
  const position = source.indexOf(`id: "${id}"`);
  const start = source.lastIndexOf("    map.addLayer({", position);
  vm.runInContext(source.slice(start, source.indexOf("\n    });", position) + 8), context);
}
vm.runInContext(source.slice(source.indexOf("function createEewFeatureCollection("), source.indexOf("function getJma2001WaveDistances(")), context);
const frame = event => context.createEewFeatureCollection(Array.isArray(event) ? event : [event], now);
const style = (expression, feature) => {
  const compiled = createExpression(expression, "layers.eew-hypocenter");
  assert.equal(compiled.result, "success");
  return compiled.value.evaluate({ zoom: 6 }, feature);
};
const marker = layers.get("eew-hypocenter-cross");
assert.equal(marker.layout["icon-pitch-alignment"], "map");
assert.equal(marker.layout["icon-rotation-alignment"], "map");
assert.equal(layers.get("sample-cross").layout["icon-pitch-alignment"], "map");
assert.equal(layers.get("sample-cross").layout["icon-rotation-alignment"], "map");
const one = createLocalEewTestEvent("transition-one", { now });
const first = frame(one).features[0];
assert.equal(one.isAssumption, false, "one-point estimates retain the reported M/depth rather than becoming assumed values");
assert.equal(one.canRenderWaves, false);
assert.equal(first.properties.positionLabel, undefined, "地図上には震源ラベル文字を出さない");
assert.equal(style(marker.layout["icon-image"], first), HYPOCENTER_UNCERTAIN_IMAGE);
assert.equal(marker.paint["icon-opacity"], 1);
assert.equal(waveCalls, 0, "one-point cases do not enter wave rendering");

const multiple = createLocalEewTestEvent("transition-one", { now, step: 1 });
assert.equal(one.eventId, multiple.eventId);
const updated = frame(multiple);
assert.equal(updated.features[0].properties.uncertain, false);
assert.equal(style(marker.layout["icon-image"], updated.features[0]), HYPOCENTER_CROSS_IMAGE);
assert.equal(updated.features.filter(f => f.properties.waveType).length, 2, "usable later estimates can draw P/S waves");

for (const scenario of ["assumption", "plum"]) {
  const event = createLocalEewTestEvent(scenario, { now });
  const features = frame(event).features;
  assert.equal(features.length, 1);
  assert.equal(features[0].properties.uncertain, true);
  assert.equal(features[0].properties.positionLabel, undefined);
}
const plumOnly = normalizeWolfxEew({ EventID: "plum-only", OriginalText: "PLUM法による緊急地震速報（警報）", Latitude: 36, Longitude: 140 }, { receivedAt: now });
const simultaneous = createLocalEewTestEvents("two-earthquakes", { now });
const simultaneousFeatures = frame(simultaneous).features;
assert.equal(simultaneousFeatures.filter(feature => feature.properties.featureType === "hypocenter").length, 2, "2件同時テストは2つの震源マーカーを表示する");
for (const event of simultaneous) {
  const eventWaves = simultaneousFeatures.filter(feature => feature.properties.eventId === event.eventId && feature.properties.waveType);
  assert.deepEqual([...new Set(eventWaves.map(feature => feature.properties.waveType))].sort(), ["P", "S"], `${event.hypocenter} のP波とS波をそれぞれ描画する`);
}
const level = createLocalEewTestEvent("level", { now });
const levelFeatures = frame(level).features;
assert.equal(levelFeatures.length, 1, "CodeType level reports with compatible source values must not draw waves");
  assert.equal(style(marker.layout["icon-image"], levelFeatures[0]), HYPOCENTER_UNCERTAIN_IMAGE);
assert.equal(levelFeatures[0].properties.positionLabel, undefined);
assert.equal(level.isAssumption, false);
assert.equal(frame(plumOnly).features[0].properties.positionLabel, undefined);
assert.equal(frame({ ...plumOnly, coordinates: null }).features.length, 0, "never fabricate a location without coordinates");
assert.equal(frame({ ...one, isCancel: true }).features.length, 0, "cancellation removes both the marker and its label");
assert.equal(frame(createLocalEewTestEvent("forecast", { now })).features[0].properties.uncertain, false, "serial 1 is not proof of one-point detection");
assert.equal(frame(createLocalEewTestEvent("mixed", { now })).features[0].properties.uncertain, false, "mixed PLUM/IPF is not classified as an assumed position");
language = "en";
assert.equal(frame(one).features[0].properties.positionLabel, undefined);
assert.equal(frame(plumOnly).features[0].properties.positionLabel, undefined);
assert.equal(frame(level).features[0].properties.positionLabel, undefined);

const cameraMoves = [];
const final = createLocalEewTestEvent("final", { now });
let finishLoadingTravelTimes;
Object.assign(context, {
  activeMode: "earthquake",
  eewMapEvents: [final],
  document: { hidden: false },
  userCameraRevision: 0,
  jma2001WaveDistanceCalculator: () => {},
  loadJma2001WaveDistanceCalculator: () => new Promise(resolve => { finishLoadingTravelTimes = resolve; }),
  unwrapLongitudeNear: longitude => longitude,
  fitToCoordinates: coordinates => cameraMoves.push({ type: "fit", coordinates }),
  flyToLocation: coordinates => cameraMoves.push({ type: "fly", coordinates })
});
vm.runInContext(source.slice(source.indexOf("async function focusEmergencyEarthquakeWarning("), source.indexOf("function setEmergencyEarthquakeWarnings(")), context);
await context.focusEmergencyEarthquakeWarning(final);
assert.equal(cameraMoves.at(-1).type, "fit", "最終報から表示するときは描画する波面を含める");
assert.equal(cameraMoves.at(-1).coordinates.length, 8, "P波とS波の両方を表示範囲に使う");
await context.focusEmergencyEarthquakeWarning({ ...final, isFinal: false });
assert.equal(cameraMoves.at(-1).type, "fly", "続報を待っているときは従来どおり震源へ移動する");

context.jma2001WaveDistanceCalculator = null;
const delayedFocus = context.focusEmergencyEarthquakeWarning(final);
context.userCameraRevision += 1;
finishLoadingTravelTimes();
await delayedFocus;
assert.equal(cameraMoves.length, 2, "走時表の読み込み中に手動で地図を動かしたら再フォーカスしない");
console.log("EEW marker: evaluated red markers without map text labels, report replacement, P/S gates, PLUM distinction, absent coordinates and cancellation");
