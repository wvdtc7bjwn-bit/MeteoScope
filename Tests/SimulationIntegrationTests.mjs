import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { getWaveDistancesByJma2001 } from "../src/eew/jma2001TravelTime.js";
import { createSimulationMapOverlay } from "../src/map/simulationOverlay.js";
import { exposedWavefrontArcs } from "../src/simulation/wavefrontGeometry.js";
import { destinationPoint } from "../src/typhoonGeometry.js";
import { unwrapLineAtAntimeridian } from "../src/map/geoLine.js";
import { buildSimulationSources, getSimulationPresetOptions } from "../src/simulation/earthquakeSimulation.js";

const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const displayed = app.slice(app.indexOf("  function getDisplayedEewEvents("), app.indexOf("  function requestEewWaveFrame("));
const fake = { eventId: "simulation", isSimulation: true };
const real = { eventId: "real" };
const ctx = vm.createContext({ simulationEewEvent: fake, localEewTestEvent: null, localEewTestEvents: [], eewState: { activeEvents: [] } });
vm.runInContext(displayed, ctx);
assert.equal(ctx.getDisplayedEewEvents()[0], fake);
ctx.eewState.activeEvents = [real]; assert.equal(ctx.getDisplayedEewEvents()[0], real, "real EEW takes precedence immediately");
let stops = 0;
const renderedSummaryPages = [];
Object.assign(ctx, {
  earthquakeAutoTab: { accept: () => false },
  earlyAccessEnabled: true, activeTab: "earthquake", earthquakeContentMode: "earthquake",
  continuedEewWaves: [], getEewSummaryEvents: () => [...ctx.getDisplayedEewEvents(), ...ctx.continuedEewWaves],
  earthquakeSummaryPage: "earthquake", selectedEewEventId: "", TABS: [{ id: "earthquake" }], latestDataByTab: {},
  simulationController: { active: true, stop() { stops++; this.active = false; ctx.simulationEewEvent = null; } },
  syncEewConnectionIndicator() {}, syncEewAlertIndicator() {}, syncEewWaveAnimation() {}, focusEewOnce() {},
  updateCurrentView() { renderedSummaryPages.push(ctx.earthquakeSummaryPage); }
});
const handler = app.slice(app.indexOf("  function handleEewUpdate("), app.indexOf("  function syncEewEarlyAccess("));
vm.runInContext(handler, ctx);
ctx.handleEewUpdate({ activeEvents: [real] });
assert.equal(stops, 1); assert.equal(ctx.getDisplayedEewEvents()[0], real);
for (const [index, page] of ["tsunami", "tide"].entries()) {
  ctx.earthquakeSummaryPage = page;
  const revision = { ...real, serial: index + 2 };
  ctx.handleEewUpdate({ activeEvents: [revision] });
  assert.equal(renderedSummaryPages.at(-1), page, "an EEW revision preserves the selected summary");
  assert.equal(ctx.getDisplayedEewEvents()[0], revision, "the newest EEW remains available");
}

const mapSource = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const featureBuilder = mapSource.slice(mapSource.indexOf("function createEewFeatureCollection("), mapSource.indexOf("function getJma2001WaveDistances("));
const mapCtx = vm.createContext({ getJma2001WaveDistances: getWaveDistancesByJma2001, exposedWavefrontArcs, unwrapLineAtAntimeridian, createGeodesicCircle: (center, radius) => { const ring = Array.from({length: 96}, (_, i) => destinationPoint(center, radius, i * 360 / 96)); return [...ring, ring[0]]; } });
vm.runInContext(featureBuilder, mapCtx);
const simulationEvent = { coordinates: [140, 36], eventId: "s", isSimulation: true, canRenderWaves: true, depth: 20, simulationElapsedSeconds: 30, simulationWaveSources: [{ coordinates: [140, 36], ruptureDelaySec: 0 }, { coordinates: [141, 37], ruptureDelaySec: 40 }] };
const paused1 = mapCtx.createEewFeatureCollection([simulationEvent], 1);
const paused2 = mapCtx.createEewFeatureCollection([simulationEvent], Date.now());
assert.equal(JSON.stringify(paused1), JSON.stringify(paused2), "paused wave fronts ignore real clock");
assert.equal(paused1.features.filter(f => f.properties.featureType === "wave-fill").length, 2, "unruptured source emits no waves");
simulationEvent.simulationWaveDepthKm = 20;
simulationEvent.depth = 70;
assert.equal(JSON.stringify(mapCtx.createEewFeatureCollection([simulationEvent], 1)), JSON.stringify(paused1), "EEW depth revisions never move simulated wave fronts");
simulationEvent.simulationElapsedSeconds = 60;
assert.equal(mapCtx.createEewFeatureCollection([simulationEvent]).features.filter(f => f.properties.featureType === "wave-fill").length, 4, "ruptured sources emit P and S waves");
const live = { coordinates: [140, 36], eventId: "real", canRenderWaves: true, depth: 20, originTime: new Date(100000).toISOString() };
assert.notEqual(JSON.stringify(mapCtx.createEewFeatureCollection([live], 130000)), JSON.stringify(mapCtx.createEewFeatureCollection([live], 160000)), "real EEW clock is unchanged");
simulationEvent.simulationWaveSources = buildSimulationSources(getSimulationPresetOptions("nankai-trough"));
const wavesAt = seconds => {
  simulationEvent.simulationElapsedSeconds = seconds;
  return mapCtx.createEewFeatureCollection([simulationEvent]);
};
const beforeLimit = JSON.stringify(wavesAt(249));
assert.ok(wavesAt(249).features.some(f => f.properties.waveType === "P"));
const late = wavesAt(413);
assert.equal(late.features.filter(f => f.properties.waveType === "P").length, 0, "remove out-of-range P lines and fills, including later sources' interior rings");
assert.ok(late.features.some(f => f.properties.waveType === "S"), "S wave continues in range at the user's 413-second timestamp");
assert.ok(late.features.some(f => f.properties.featureType === "hypocenter"), "source marker remains after wave-front drawing ends");
assert.equal(wavesAt(448).features.filter(f => f.properties.waveType).length, 0);
assert.equal(wavesAt(900).features.filter(f => f.properties.waveType).length, 0, "no frozen boundary circles at late times");
assert.equal(JSON.stringify(wavesAt(249)), beforeLimit, "rewind restores both fronts after they left the range");
assert.equal(mapCtx.createEewFeatureCollection([live], 600000).features.filter(f => f.properties.waveType).length, 0, "the shared live EEW renderer also omits unsupported distances");
const continued = { ...live, waveOnly: true };
let inRange = false;
let continuedFrame = mapCtx.createEewFeatureCollection([continued], 400000, () => { inRange = true; });
assert.deepEqual(Array.from(continuedFrame.features.filter(f => f.properties.waveType), f => f.properties.waveType), ["S"], "P wave ends first");
assert.ok(continuedFrame.features.some(f => f.properties.featureType === "hypocenter"), "S波継続中はEEW震源を維持する");
assert.equal(inRange, true);
inRange = false;
continuedFrame = mapCtx.createEewFeatureCollection([continued], 600000, () => { inRange = true; });
assert.equal(continuedFrame.features.length, 0);
assert.equal(inRange, false, "animation stops when both waves have reached the travel table limit");

const sources = new Map(); const layers = new Map([["eew-wave-fill", {}]]); const listeners = new Map();
const canvas = { style: { cursor: "" } };
let stationHits = [], infoCloses = 0;
const map = {
  getLayer: id => layers.get(id), getSource: id => sources.get(id), getCanvas: () => canvas,
  addSource(id, source) { sources.set(id, { data: source.data, setData(data) { this.data = data; } }); },
  addLayer(layer) { layers.set(layer.id, { ...layer, visibility: "visible" }); },
  setPaintProperty() {}, setLayoutProperty(id, prop, value) { layers.get(id)[prop] = value; },
  queryRenderedFeatures(_point, options) { assert.deepEqual(options.layers, ["simulation-station-points", "simulation-station-labels"]); return stationHits; },
  on(type, ...args) { listeners.set(`${type}:${args.length === 2 ? args[0] : "map"}`, args.at(-1)); },
  off(type, fn) { if (listeners.get(`${type}:map`) === fn) listeners.delete(`${type}:map`); }
};
const stationPopups = [];
const overlay = createSimulationMapOverlay(() => map, (_coordinates, html) => stationPopups.push(html), () => { infoCloses++; });
assert.equal(sources.size, 0, "simulation sources do not delay initial map loading");
const frame = { elapsed: 3, stations: { type: "FeatureCollection", features: [] }, fault: { type: "FeatureCollection", features: [] } };
overlay.render(frame); assert.equal(overlay.active, true); assert.equal(sources.size, 2);
assert.equal(layers.has("simulation-station-pulse"), false, "no decorative station halo or pulsing layer");
assert.equal(layers.get("simulation-station-labels").layout["text-field"], undefined, "circle and number are a single sprite, not independently positioned layers");
assert.deepEqual(layers.get("simulation-station-labels").layout["icon-offset"], [0, 0]);
listeners.get("click:simulation-station-points")({ lngLat: { lng: 140, lat: 36 }, features: [{ properties: {
  name: "<test station>", intensity: "0", recordedIntensity: "6-", pArrivalSec: 2, sArrivalSec: 5, groundArv: null
} }] });
assert.match(stationPopups.at(-1), /現在の揺れ: 0/);
assert.match(stationPopups.at(-1), /<dt>記録最大<\/dt><dd>6-<\/dd>/);
assert.match(stationPopups.at(-1), /&lt;test station&gt;/, "station details escape data while retaining a maximum after shaking settles");
listeners.get("click:simulation-station-points")({ lngLat: { lng: 140, lat: 36 }, features: [{ properties: {
  name: "Deep event site", intensity: "0", recordedIntensity: null, intensityEstimateAvailable: false, pArrivalSec: 90, sArrivalSec: 160
} }] });
assert.match(stationPopups.at(-1), /現在の揺れ: —/);
assert.match(stationPopups.at(-1), /<dt>記録最大<\/dt><dd>—<\/dd>/);
assert.match(stationPopups.at(-1), /深発近似データ未取得/);

const selected = { type: "Feature", geometry: { type: "Point", coordinates: [140, 36] }, properties: {
  id: "001", name: "Live station", currentIntensity: "4", intensity: "4", recordedIntensity: "5+"
} };
const selectStation = () => listeners.get("click:simulation-station-labels")({ lngLat: { lng: 140, lat: 36 }, features: [selected] });
frame.stations.features = [selected]; overlay.render(frame); selectStation();
frame.stations.features = [{ ...selected, properties: { ...selected.properties, currentIntensity: "2", intensity: "2" } }];
overlay.render(frame);
assert.match(stationPopups.at(-1), /現在の揺れ: 2/);
assert.match(stationPopups.at(-1), /<dt>記録最大<\/dt><dd>5\+<\/dd>/);
const updates = stationPopups.length;
overlay.render(frame); assert.equal(stationPopups.length, updates, "unchanged frames do not rebuild the card");
stationHits = [selected];
let closes = infoCloses;
overlay.handleMapClick({ point: { x: 10, y: 10 } });
assert.equal(infoCloses, closes, "the map click that selected a station must not immediately close its card");
stationHits = []; overlay.handleMapClick({ point: { x: 100, y: 100 } });
assert.equal(infoCloses, closes + 1, "an empty-map tap closes the station card");
overlay.render(frame); assert.equal(stationPopups.length, updates, "a dismissed card cannot reopen on the next frame");
selectStation(); overlay.dismissInfo();
const afterClose = stationPopups.length;
overlay.render(frame); assert.equal(stationPopups.length, afterClose, "explicit close remains closed during playback");
selectStation(); frame.stations.features = []; closes = infoCloses; overlay.render(frame);
assert.equal(infoCloses, closes + 1, "a removed station cannot leave an orphaned card");
overlay.render(frame); assert.equal(sources.size, 2, "no duplicate source or layer on subsequent frames");
let chosen;
overlay.pick(point => { chosen = point; }); assert.equal(canvas.style.cursor, "crosshair");
listeners.get("click:map")({ lngLat: { lng: 140.1, lat: 36.2 } });
assert.ok(Math.abs(chosen[0] - 140.1) < 1e-8); assert.equal(chosen[1], 36.2); assert.equal(canvas.style.cursor, "");
overlay.pick(() => { throw new Error("canceled pick"); }); overlay.clear();
assert.equal(listeners.has("click:map"), false); assert.equal(overlay.active, false);
assert.ok([...layers].filter(([id]) => id.startsWith("simulation-")).every(([, layer]) => layer.visibility === "none"));
assert.ok([...sources.values()].every(source => source.data.features.length === 0));
console.log("Simulation integration: real EEW priority, virtual waves, map cleanup and one-shot selection passed");
