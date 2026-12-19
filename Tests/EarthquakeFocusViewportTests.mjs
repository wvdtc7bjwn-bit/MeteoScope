import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { calculateFocusPadding, createViewportFocus } from "../src/map/focusViewport.js";
import { buildEarthquakeFocusCoordinates } from "../src/app/focusCoordinates.js";
import { buildHistoricalIntensityAreaFeatures } from "../src/jma/earthquakeHistoryDetail.js";
import { attachEarthquakeMapData, buildEarthquakeAreaLookup } from "../src/jma/earthquakeXml.js";
import { buildStationCoordinateLookup } from "../src/jma/earthquakeStationLookup.js";

// Ogasawara includes Minamitorishima, far east of the stations reporting
// shaking at Chichijima and Hahajima. It must not shift their camera.
const areas = JSON.parse(await readFile(new URL("../public/data/earthquake-areas.geojson", import.meta.url), "utf8"));
const ogasawara = areas.features.find(feature => feature.properties.code === "359");
assert.ok(ogasawara);
const epicenter = [141.7, 27.4];
const stationCoordinates = [[142.18, 27.1], [142.19, 27.09], [142.16, 26.64]];
const event = { coordinates: epicenter, intensityStations: stationCoordinates.map(coordinates => ({ coordinates })),
  intensityAreaFeatures: [ogasawara] };
assert.deepEqual(buildEarthquakeFocusCoordinates(event), [epicenter, ...stationCoordinates],
  "Detailed focus includes all observed stations without unrelated islands");
const preliminary = buildEarthquakeFocusCoordinates({ ...event, intensityStations: [{ coordinates: [NaN, 27] }, { coordinates: null }] });
assert.equal(preliminary.length, 3, "Area-only reports still focus the reported region");
assert.ok(preliminary.some(([longitude]) => longitude > 153), "Unavailable station positions retain the fallback area");
const estimatedBounds = [[140, 25], [144, 29]];
assert.deepEqual(buildEarthquakeFocusCoordinates({ ...event, estimatedIntensity: { bounds: estimatedBounds } }),
  [epicenter, ...stationCoordinates, ...estimatedBounds], "Keep the estimated-intensity distribution in view");
const distantStation = [135, 34];
assert.ok(buildEarthquakeFocusCoordinates({ ...event, intensityStations: [...event.intensityStations, { coordinates: distantStation }] })
  .includes(distantStation), "Actual distant observations must never be discarded");

const aleutian = { title: "遠地地震に関する情報", coordinates: [-172.3, 51.1] };
const aleutianFocus = buildEarthquakeFocusCoordinates(aleutian);
assert.equal(aleutianFocus.length, 3);
assert.deepEqual(aleutianFocus[2], [187.7, 51.1], "Use the copy of the epicenter across the Pacific from Japan");
assert.ok(aleutianFocus[0][0] <= 123 && aleutianFocus[0][1] <= 24, "Keep southwestern Japan in the frame");
assert.ok(aleutianFocus[1][0] >= 146 && aleutianFocus[1][1] >= 45.5, "Keep Hokkaido in the frame");
const chileFocus = buildEarthquakeFocusCoordinates({ isDistant: true, coordinates: [-73, -39] });
assert.deepEqual(chileFocus[2], [287, -39], "Use the shorter longitudinal span even for a far southern epicenter");
assert.deepEqual(buildEarthquakeFocusCoordinates({ issueType: "Foreign", coordinates: null }), [],
  "An unknown distant epicenter does not move the map");

// The 2026-12-01 M4.3 report for area 167 contained one station at Ochiishi.
const nemuro = areas.features.filter(({ properties }) => properties.code === "167");
assert.deepEqual(nemuro.map(({ properties }) => properties.id), [37, 188, 189, 190]);
const ochiishi = { code: "0122322", stationName: "根室市落石東", coordinates: [145.52, 43.19], intensity: "1" };
const eastHokkaido = {
  coordinates: [147.1, 43.3],
  intensityStations: [ochiishi],
  intensityAreas: [{ code: "167", areaName: "根室地方南部", intensity: "1", rank: 1 }]
};
const areaLookup = buildEarthquakeAreaLookup({ features: nemuro });
const catalog = buildStationCoordinateLookup([{ ...ochiishi, name: ochiishi.stationName, longitude: 145.52, latitude: 43.19 }]);
const detailed = attachEarthquakeMapData(eastHokkaido, areaLookup, catalog);
const areaOnly = attachEarthquakeMapData({ ...eastHokkaido, intensityStations: [] }, areaLookup, catalog);
const stationOnly = attachEarthquakeMapData({ ...eastHokkaido, intensityAreas: [] }, areaLookup, catalog);
const historical = buildHistoricalIntensityAreaFeatures([ochiishi], { features: nemuro });
for (const features of [detailed.intensityAreaFeatures, areaOnly.intensityAreaFeatures, stationOnly.intensityAreaFeatures, historical]) {
  assert.deepEqual(features.map(({ properties }) => properties.id), [37], "Keep Nemuro and Habomai, excluding three unobserved islands");
}
const hokkaidoFocus = buildEarthquakeFocusCoordinates(detailed);
assert.deepEqual(hokkaidoFocus.slice(0, 2), [eastHokkaido.coordinates, ochiishi.coordinates]);
assert.ok(hokkaidoFocus.some(([longitude]) => longitude < 145.2), "Focus includes the western edge of the painted area");
assert.ok(hokkaidoFocus.every(([longitude, latitude]) => longitude <= 147.1 && latitude <= 43.66), "Unobserved islands do not widen the frame");
const islandObservation = { coordinates: [146.78, 43.80], intensity: "2" };
const observedIsland = attachEarthquakeMapData({ ...eastHokkaido, intensityStations: [ochiishi, islandObservation] }, areaLookup, catalog);
assert.deepEqual(observedIsland.intensityAreaFeatures.map(({ properties }) => [properties.id, properties.intensity]),
  [[37, "1"], [188, "2"]], "A confirmed island observation is painted with its own intensity");

const closed = { width: 430, height: 932, top: 60, bottom: 202 };
const padding = calculateFocusPadding(closed);
assert.deepEqual(padding, { top: 76, right: 26, bottom: 220, left: 26 });
assert.equal((932 + padding.top - padding.bottom) / 2, 394, "Center the available area above the summary");
for (const viewport of [{ width: 932, height: 430, top: 60, bottom: 210 },
  { width: 320, height: 568, top: 60, bottom: 500 }, { width: 1280, height: 900, top: 70, bottom: 200 }]) {
  const p = calculateFocusPadding(viewport);
  assert.ok(viewport.height - p.top - p.bottom >= Math.min(179, viewport.height * .5 - 1));
}

let currentPadding = padding;
const calls = [];
const controller = createViewportFocus({ padding: () => currentPadding, refocus: (...args) => calls.push(args) });
controller.remember([[130.5, 32.5], [131, 33]], { followViewport: true });
assert.equal(controller.refresh(), false, "Unchanged layout must not move the camera");
currentPadding = calculateFocusPadding({ ...closed, bottom: 590 });
assert.equal(controller.refresh(), true);
assert.equal(controller.refresh(), false, "Resize notifications are coalesced by padding");
controller.clear();
currentPadding = padding;
assert.equal(controller.refresh(), false, "Manual camera input ends viewport following");
assert.equal(calls.length, 1);

const landscape = { width: 932, height: 430, obstructions: [
  { left: 599, right: 922, top: 10, bottom: 50 },
  { left: 20, right: 410, top: 216, bottom: 342 },
  { left: 20, right: 410, top: 342, bottom: 410 },
  { left: 12, right: 56, top: 10, bottom: 54 }
] };
const tall = calculateFocusPadding({ ...landscape, coordinates: [[130.2, 31], [132, 34]] });
assert.ok(tall.left >= 422 && tall.bottom === 16, "A tall distribution uses the space beside the dock");
const wide = calculateFocusPadding({ ...landscape, coordinates: [[130, 33], [144, 36]] });
assert.ok(wide.bottom >= 226 && wide.left < tall.left, "A wide distribution uses the strip above the dock");
const clearMap = calculateFocusPadding({ ...landscape, coordinates: [[130, 33], [144, 36]], preferClearMap: true });
assert.ok(clearMap.left >= 422 && clearMap.bottom === 16,
  "Recent earthquakes use the open map beside the dock instead of the narrow strip above it");
const desktopFocus = calculateFocusPadding({ width: 2160, height: 1350, preferClearMap: true,
  coordinates: [[136.2, 36.1]], obstructions: [
    { left: 30, right: 615, top: 1030, bottom: 1215, dock: true },
    { left: 30, right: 615, top: 1215, bottom: 1320, dock: true },
    { left: 1550, right: 2130, top: 30, bottom: 100 },
    { left: 1780, right: 2130, top: 110, bottom: 165 }
  ] });
assert.ok(desktopFocus.left >= 627, "Desktop focus uses the map to the right of the summary dock");
assert.ok((desktopFocus.left + 2160 - desktopFocus.right) / 2 > 1250,
  "The epicenter is centered in the available map area");
assert.deepEqual(calculateFocusPadding({ ...closed, preferClearMap: true }), padding,
  "Recent-earthquake preference does not alter portrait padding");
for (const p of [tall, wide]) {
  const available = { left: p.left, right: 932 - p.right, top: p.top, bottom: 430 - p.bottom };
  assert.ok(available.right > available.left && available.bottom > available.top);
  assert.ok(available.right - available.left >= 932 / 4, "Avoid a narrow strip beside the clock");
  assert.ok(landscape.obstructions.every(r => available.left >= r.right || available.right <= r.left
    || available.top >= r.bottom || available.bottom <= r.top), "Bounds never intersect visible panels");
}
assert.deepEqual(calculateFocusPadding({ ...closed, obstructions: landscape.obstructions }), padding, "Portrait layout stays unchanged");
const short = calculateFocusPadding({ ...landscape, width: 667, height: 375, coordinates: [[130.2, 31], [132, 34]] });
assert.ok(short.left >= 422 && short.top + short.bottom < 200, "Short landscape retains vertical space");

const source = await readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const rect = (top, bottom, width = 390) => ({ top, bottom, left: 20, right: 20 + width, width, height: bottom - top });
const elements = {
  map: { rect: { ...rect(0, 932, 430), left: 0, right: 430 } },
  clock: { rect: rect(18, 60) },
  "mobile-context-dock": { rect: rect(730, 856) },
  "main-tabs": { rect: rect(855, 924) },
  sidebar: { rect: rect(334, 924), opacity: "0" }
};
let open = false;
const context = vm.createContext({ calculateFocusPadding, window: { innerWidth: 430, innerHeight: 932 },
  document: { getElementById: id => elements[id] && { id, ...elements[id], getBoundingClientRect: () => elements[id].rect },
    documentElement: { classList: { contains: () => open } } },
  getComputedStyle: e => ({ display: "block", visibility: "visible", opacity: e.opacity ?? "1" }) });
vm.runInContext(source.slice(source.indexOf("function getFocusOffset("), source.indexOf("function clampNumber(")), context);
assert.deepEqual({ ...context.getFocusPadding() }, padding, "Ignore invisible detail-sheet geometry");
assert.deepEqual(Array.from(context.getFocusOffset()), [0, -72]);
open = true; elements.sidebar.opacity = "1";
assert.equal(context.getFocusPadding().bottom, 616);
open = false;
assert.deepEqual({ ...context.getFocusPadding() }, padding, "Closing detail restores summary viewport");
elements.map.rect = { left: 0, right: 932, top: 0, bottom: 430, width: 932, height: 430 };
elements.clock.rect = { left: 599, right: 922, top: 10, bottom: 50, width: 323, height: 40 };
elements["mobile-context-dock"].rect = { left: 20, right: 410, top: 216, bottom: 342, width: 390, height: 126 };
elements["main-tabs"].rect = { left: 20, right: 410, top: 342, bottom: 410, width: 390, height: 68 };
const landscapePadding = context.getFocusPadding({ followViewport: true, focusCoordinates: [[130.2, 31], [132, 34]] });
assert.ok(landscapePadding.left >= 422 && landscapePadding.bottom === 16, "DOM measurement reaches the landscape focus calculation");
assert.equal(context.getFocusPadding().left, 48, "Other camera actions retain their existing padding policy");
console.log("Earthquake focus: panel geometry, landscape, layout reflow and manual cancellation passed");
