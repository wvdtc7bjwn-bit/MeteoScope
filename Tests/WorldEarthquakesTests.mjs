import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { formatWorldEarthquakeDepth, getNextWorldEarthquakeColorChange, getWorldEarthquakePlace, isRecentWorldEarthquake, normalizeWorldEarthquakes, WORLD_EARTHQUAKE_MARKER_COLOR, WORLD_EARTHQUAKE_RECENT_COLOR, WORLD_EARTHQUAKE_SELECTED_COLOR } from "../src/earthquake/worldEarthquakes.js";
import { unwrapLongitudeNear } from "../src/map/geoLine.js";
import { escapeHtmlString as escapeHtml } from "../src/utils/html.js";
import { buildRecentEarthquakeScopeToggle, buildWorldEarthquakesList, getWorldEarthquakeStatusText } from "../src/ui/panels/worldEarthquakesPanel.js";

const time = Date.parse("2026-11-27T15:05:00Z");
function event(id, properties = {}, coordinates = [179.5, 52.2, 0]) {
  return {
    type: "Feature",
    id,
    properties: { type: "earthquake", mag: 4.5, time, ...properties },
    geometry: { type: "Point", coordinates }
  };
}

const events = normalizeWorldEarthquakes({
  type: "FeatureCollection",
  features: [
    event("us01", { place: "Old name", updated: time + 1000 }),
    event("us02", { time: time + 2000, mag: 6.3, place: "<img>", mmi: 5.2 }, [-179.5, -32, null]),
    event("us01", { place: "Revised name", updated: time + 3000 }),
    event("small", { mag: 4.49 }),
    event("missing", { time: null }),
    event("invalid", {}, [0, 91, 9]),
    event("other", { type: "quarry blast", mag: 4.8 }),
    event("deleted", { status: "deleted" })
  ]
});

assert.deepEqual(events.map(({ id }) => id), ["us02", "us01"]);
assert.equal(events[1].place, "Revised name");
assert.equal(events[1].depthKm, 0);
assert.equal(events[0].depthKm, null);
assert.deepEqual(events[0].coordinates, [-179.5, -32]);
assert.match(events[0].eventTime, /2026\/11\/28.*00:05/u, "display uses JST across midnight");
assert.equal(events[0].datetime, "2026-11-27T15:05:02.000Z");
assert.throws(() => normalizeWorldEarthquakes({ features: [] }), /Invalid USGS/u);

const placeNames = [
  "62 km NNW of Yelizovo, Russia",
  "164 km NW of Tobelo, Indonesia",
  "5 km SW of Manhattan Beach, CA",
  "284 km ESE of Attu Station, Alaska",
  "18 km ESE of Güvercinlik, Turkey",
  "central Mid-Atlantic Ridge",
  "Pagan region, Northern Mariana Islands"
];
const namedEvents = normalizeWorldEarthquakes({
  type: "FeatureCollection",
  features: placeNames.map((place, index) => event(`place${index}`, { place, time: time - index }))
});
for (const [index, place] of placeNames.entries()) {
  assert.equal(getWorldEarthquakePlace(namedEvents[index], true), place);
  assert.equal(getWorldEarthquakePlace(namedEvents[index], false), place);
}
assert.equal(getWorldEarthquakePlace({ place: "" }, true), "Unknown epicenter");
assert.equal(getWorldEarthquakePlace({ place: "" }, false), "震央地名不明");

const list = buildWorldEarthquakesList({ status: "ok", events }, "us02");
assert.match(list, /data-world-earthquake-id="us02" aria-pressed="true"/u);
assert.match(list, /https:\/\/earthquake\.usgs\.gov\/earthquakes\/eventpage\/us02\/executive/u);
assert.match(list, /MMI<\/abbr> 5\.2/u);
assert.match(list, /&lt;img&gt;/u);
assert.match(buildWorldEarthquakesList({ status: "error", events: [] }), /data-world-earthquakes-retry/u);
const namedState = { status: "ok", events: namedEvents };
const namedList = buildWorldEarthquakesList(namedState, "place0");
for (const place of placeNames) assert.ok(namedList.includes(`<strong>${place}</strong>`));
const compactScope = buildRecentEarthquakeScopeToggle("japan", true);
assert.match(compactScope, /aria-pressed="true">JMA<\/button>/u);
assert.match(compactScope, /aria-pressed="false">USGS<\/button>/u);
const detailScope = buildRecentEarthquakeScopeToggle("world");
assert.match(detailScope, /aria-pressed="false">JMA<\/button>/u);
assert.match(detailScope, /aria-pressed="true">USGS<\/button>/u);

const panel = readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const context = vm.createContext({
  escapeHtml, formatWorldEarthquakeDepth, getWorldEarthquakePlace, getWorldEarthquakeStatusText, buildRecentEarthquakeScopeToggle,
  getCurrentLanguage: () => "ja", localizeText: (text) => text, formatMobileEarthquakeTime: (text) => text
});
vm.runInContext(panel.slice(panel.indexOf("function buildMobileDockLoadingStatus("),
  panel.indexOf("function getActiveTyphoonSelection(")), context);
vm.runInContext(panel.slice(panel.indexOf("function getEarthquakeDepthMetric("),
  panel.indexOf("function getTyphoonClassificationItems(")), context);
vm.runInContext(panel.slice(panel.indexOf("function buildEarthquakeMobileViewSwitch("),
  panel.indexOf("function renderExpandedEarthquakeSummary(")), context);
const summary = context.buildWorldEarthquakeEventSummary({ status: "ok", events }, "us01");
const recentMarkup = context.buildEarthquakeMobileRecentContent("world", summary);
assert.match(recentMarkup,
  /mobile-dock-earthquake-view-header mobile-dock-switch-row[^]*role="tablist"[^]*data-earthquake-view="recent" aria-selected="true"[^]*mobile-dock-switch-slot[^]*role="group"[^]*data-earthquake-recent-scope="world" aria-pressed="true"[^]*is-world-event/u);
for (const view of ["distribution", "history"]) {
  assert.doesNotMatch(context.buildEarthquakeMobileViewSwitch(view), /data-earthquake-recent-scope/u);
}
assert.doesNotMatch(context.buildEarthquakeMobileViewSwitch("recent", null), /data-earthquake-recent-scope/u,
  "Guests see the recent earthquakes view without the source switch");
assert.match(summary, /発生時刻：[^]*Revised name[^]*mobile-dock-earthquake-fact-value">4\.5[^]*mobile-dock-earthquake-depth-value">0[^]*mobile-dock-earthquake-depth-unit">km/u);
assert.doesNotMatch(summary, /最大震度|mobile-dock-earthquake-intensity|MMI/u);
for (const { id, place } of namedEvents) {
  assert.ok(context.buildWorldEarthquakeEventSummary(namedState, id).includes(`>${place}</strong>`));
}
assert.match(context.buildWorldEarthquakeEventSummary({ status: "loading" }),
  /mobile-dock-loading-status[^]*USGSの地震情報を読み込み中/u);
assert.doesNotMatch(context.buildWorldEarthquakeEventSummary({ status: "error" }), /mobile-dock-loading-status/u);
assert.doesNotMatch(context.buildWorldEarthquakeEventSummary({ status: "ok", events: [] }), /mobile-dock-loading-status/u);
assert.match(context.buildWorldEarthquakeEventSummary({ ...namedState, status: "refreshing" }), /62 km NNW of Yelizovo, Russia/u);

const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const idleWorldEarthquakeState = { status: "idle", events: [], requestedAt: 0 };
const worldRequests = [];
let resolveWorldRequest;
const access = vm.createContext({
  AbortController, CustomEvent, earlyAccessEnabled: false, activeTab: "earthquake",
  earthquakeContentMode: "earthquake", earthquakeView: "recent", earthquakeSummaryPage: "earthquake",
  recentEarthquakeScope: "japan", earthquakeNearbySearchActive: false,
  idleWorldEarthquakeState, worldEarthquakeState: idleWorldEarthquakeState, worldEarthquakeRequest: null,
  selectedWorldEarthquakeId: "", simulationController: null, weatherMap: null,
  WORLD_EARTHQUAKE_REFRESH_MS: 60_000, TABS: [{ id: "earthquake" }], latestDataByTab: {},
  document: { hidden: false, documentElement: { dataset: {} }, dispatchEvent() {} },
  hasTemperatureEstimationAccess: () => true, syncSkiResortUi() {}, syncEewEarlyAccess() {}, applyActiveFaultDataSource() {},
  refreshWeatherChartAccessMode() {}, syncSimulationButton() {}, refreshSettingsModalView() {},
  focusSelectedEarthquake() {}, updateCurrentView() {},
  fetchWorldEarthquakes({ signal }) {
    worldRequests.push(signal);
    return new Promise(resolve => { resolveWorldRequest = resolve; });
  }
});
vm.runInContext(app.slice(app.indexOf("  function applyEarlyAccessState("), app.indexOf("  function canChooseActiveFaultSource(")), access);
vm.runInContext(app.slice(app.indexOf("  function isWorldEarthquakeView("), app.indexOf("  function selectWorldEarthquake(")), access);
access.selectRecentEarthquakeScope("world");
assert.equal(access.recentEarthquakeScope, "japan");
access.recentEarthquakeScope = "world";
assert.equal(access.refreshWorldEarthquakes({ force: true }), null);
assert.deepEqual(worldRequests, []);
access.recentEarthquakeScope = "japan";
access.earlyAccessEnabled = true;
access.selectRecentEarthquakeScope("world");
const worldRequest = access.refreshWorldEarthquakes();
assert.equal(worldRequests.length, 1);
access.earlyAccessEnabled = false;
access.applyEarlyAccessState(true);
assert.equal(access.recentEarthquakeScope, "japan");
assert.equal(worldRequests[0].aborted, true);
resolveWorldRequest(events);
await worldRequest;
assert.equal(access.worldEarthquakeState, idleWorldEarthquakeState, "An earlier request cannot restore USGS after revocation");
assert.equal(access.getDisplayedWorldEarthquakeId(), "");

access.earlyAccessEnabled = true;
access.selectRecentEarthquakeScope("world");
const initialRequest = access.refreshWorldEarthquakes();
resolveWorldRequest(events);
await initialRequest;
assert.equal(access.getDisplayedWorldEarthquakeId(), "us02", "the newest event is marked on first opening USGS");
assert.equal(access.selectedWorldEarthquakeId, "", "the default marker does not pin the event");

const newerEvent = { ...events[0], id: "newer", time: events[0].time + 1 };
async function refreshUSGS(nextEvents) {
  const request = access.refreshWorldEarthquakes({ force: true });
  resolveWorldRequest(nextEvents);
  await request;
}
await refreshUSGS([newerEvent, ...events]);
assert.equal(access.getDisplayedWorldEarthquakeId(), "newer", "the default marker follows the newest event");
access.selectedWorldEarthquakeId = "us01";
await refreshUSGS([newerEvent, ...events]);
assert.equal(access.getDisplayedWorldEarthquakeId(), "us01", "a manual choice stays selected while it is in the feed");
await refreshUSGS([newerEvent, events[0]]);
assert.equal(access.getDisplayedWorldEarthquakeId(), "newer", "an expired selection falls back to the newest event");

const map = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const justExpired = { ...events[0], time: time - 3_600_001 };
const exactlyOneHour = { ...events[1], time: time - 3_600_000 };
const future = { ...events[0], id: "future", time: time + 500 };
assert.equal(getNextWorldEarthquakeColorChange([justExpired, exactlyOneHour, future], time), time + 1);
assert.equal(getNextWorldEarthquakeColorChange([justExpired, exactlyOneHour, future], time + 1), future.time);
assert.equal(getNextWorldEarthquakeColorChange([justExpired, exactlyOneHour], time + 1), 0);
const { buildEarthquakeMapCard } = await import("../src/map/mapDetailCard.js");
const markerContext = vm.createContext({
  buildEarthquakeMapCard,
  getEarthquakeMapView: () => "world", getCurrentLanguage: () => "ja", escapePopup: escapeHtml,
  clampNumber: (value, min, max) => Math.min(max, Math.max(min, value)),
  formatWorldEarthquakeDepth, getWorldEarthquakePlace, isRecentWorldEarthquake,
  WORLD_EARTHQUAKE_MARKER_COLOR, WORLD_EARTHQUAKE_RECENT_COLOR, WORLD_EARTHQUAKE_SELECTED_COLOR
});
const markerStart = map.indexOf("function createEarthquakeFeatures(");
vm.runInContext(map.slice(markerStart, map.indexOf("\nfunction ", markerStart + 1)), markerContext);
const worldData = { worldEarthquakes: [justExpired, exactlyOneHour, future], selectedWorldEarthquakeId: exactlyOneHour.id };
const [olderMarker, recentMarker, futureMarker] = markerContext.createEarthquakeFeatures(worldData, time).map(({ properties }) => properties);
assert.equal(olderMarker.color, WORLD_EARTHQUAKE_MARKER_COLOR);
assert.equal(recentMarker.color, WORLD_EARTHQUAKE_RECENT_COLOR);
assert.equal(recentMarker.strokeColor, WORLD_EARTHQUAKE_SELECTED_COLOR);
assert.deepEqual([olderMarker, recentMarker, futureMarker].map(({ worldEarthquakeSelected }) => worldEarthquakeSelected), [false, true, false]);
assert.equal(futureMarker.color, WORLD_EARTHQUAKE_MARKER_COLOR);
assert.match(olderMarker.popup, /earthquake-map-popup[^]*<dt>規模<\/dt>[^]*<dt>深さ<\/dt>[^]*USGS/u);
assert.doesNotMatch(olderMarker.popup, /<dt>最大震度<\/dt>/u);
const namedMarkers = markerContext.createEarthquakeFeatures({ worldEarthquakes: namedEvents }, time);
for (const [index, place] of placeNames.entries()) assert.ok(namedMarkers[index].properties.popup.includes(`>${place}</h3>`));
assert.equal(markerContext.createEarthquakeFeatures(worldData, time + 1)[1].properties.color, WORLD_EARTHQUAKE_SELECTED_COLOR);

const cameraMoves = [];
const refreshedSelections = [];
const openedCards = [];
let mapClick;
const selection = vm.createContext({
  window: new EventTarget(), CustomEvent, unwrapLongitudeNear,
  isWorldEarthquakeView: () => true,
  worldEarthquakeState: { events }, selectedWorldEarthquakeId: "us02",
  refreshWorldEarthquakeView() { refreshedSelections.push(selection.selectedWorldEarthquakeId); },
  weatherMap: { flyToLocation: (coordinates) => cameraMoves.push(coordinates) },
  customization: { controls: { earthquakeZoom: 7.4 } },
  activeMode: "earthquake", EARTHQUAKE_INTERACTIVE_LAYERS: ["sample-circle"],
  TSUNAMI_OBSERVATION_LAYERS: ["sample-tsunami-point", "sample-tsunami-observation-bar"],
  TIDE_STATION_HIT_LAYER_ID: "sample-tide-station-hit",
  COASTAL_OBSERVATION_LAYERS: ["sample-tide-station-hit", "sample-tsunami-point", "sample-tsunami-observation-bar"],
  map: {
    on(type, layer, listener) { if (type === "click" && layer === "sample-circle") mapClick = listener; },
    queryRenderedFeatures: () => []
  },
  showMapInfo(...args) { openedCards.push(args); }
});
vm.runInContext(app.slice(app.indexOf("  function selectWorldEarthquake("),
  app.indexOf("  async function ensureEarthquakeDistributionPlateData(")), selection);
vm.runInContext(app.slice(app.indexOf('    window.addEventListener("world-earthquake-select"'),
  app.indexOf('    window.addEventListener("earthquake-history-select"')), selection);
vm.runInContext(map.slice(map.indexOf("  function setupEarthquakeDistributionInfo("),
  map.indexOf("  function setupMapInfo(")), selection);
selection.setupEarthquakeDistributionInfo();
mapClick({ lngLat: { lng: -180.5 }, features: [{
  geometry: { coordinates: [179.5, 52.2] },
  properties: { markerType: "world-earthquake", worldEarthquakeId: "us01", popup: "USGS" }
}] });
assert.deepEqual(refreshedSelections, ["us01"], "map clicks refresh the summary and selection");
assert.deepEqual(cameraMoves, [], "map clicks keep the current viewport");
assert.equal(openedCards[0][3], "world-earthquake");
assert.deepEqual(Array.from(openedCards[0][1]), [-180.5, 52.2], "the card opens near the epicenter on the visible map copy");
assert.equal(openedCards[0][4], null, "the selected epicenter has no connector line");
selection.selectWorldEarthquake("us01");
assert.deepEqual(cameraMoves, [[179.5, 52.2]], "list selection still focuses an already-selected epicenter");

console.log("World earthquakes: data, presentation and map-to-summary selection tests passed");
