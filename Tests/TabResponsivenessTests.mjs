import assert from "node:assert/strict";
import { mergeRefreshedData } from "../src/app/refreshedData.js";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { yieldAfterPaint } from "../src/scheduling.js";
import { CUSTOMIZATION_DEFAULTS } from "../src/preferences/customization.js";
import { setupTsunamiObservationBarImages } from "../src/map/tsunamiObservationBars.js";
import { supportsAmedasObservationBars } from "../src/map/amedasObservationBars.js";
import { createViewportFocus } from "../src/map/focusViewport.js";
import { unwrapCoordinatesForBounds } from "../src/map/geoLine.js";

const keys = ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "document"];
const originals = keys.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
try {
  let nextId = 1;
  const frames = new Map();
  const timers = new Map();
  globalThis.requestAnimationFrame = (callback) => { const id = nextId++; frames.set(id, callback); return id; };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  globalThis.setTimeout = (callback, delay) => { const id = nextId++; timers.set(id, { callback, delay }); return id; };
  globalThis.clearTimeout = (id) => timers.delete(id);
  Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: false } });
  const runTimer = (delay) => {
    const [id, timer] = [...timers].find(([, value]) => value.delay === delay);
    timers.delete(id);
    timer.callback();
  };
  let resolved = false;
  const work = yieldAfterPaint().then(() => { resolved = true; });
  assert.equal(resolved, false);
  [...frames.values()][0]();
  await Promise.resolve();
  assert.equal(resolved, false, "heavy work must not run inside the paint callback");
  runTimer(0);
  await work;
  assert.equal(frames.size + timers.size, 0);

  const stalled = yieldAfterPaint();
  runTimer(100);
  await stalled;
  assert.equal(frames.size + timers.size, 0, "suspended rAF must release timers");
  globalThis.document.hidden = true;
  const hidden = yieldAfterPaint();
  assert.equal(frames.size, 0);
  runTimer(0);
  await hidden;
} finally {
  keys.forEach((key, index) => {
    if (originals[index]) Object.defineProperty(globalThis, key, originals[index]);
    else delete globalThis[key];
  });
}

// Execute the actual navigation prelude, including its generation guard.
const source = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const start = source.indexOf("  async function selectTab(");
const end = source.indexOf("    const waitingForInitialEarthquakes =", start);
const pending = [];
const modes = [];
const preparedModes = [];
const closedMapControls = [];
const temperatureStops = [];
const dockTabs = [];
const noop = () => {};
let tabArrival;
const context = vm.createContext({
  trackDailyTab: noop,
  customization: CUSTOMIZATION_DEFAULTS,
  performance, console, TABS: [{ id: "radar" }, { id: "earthquake" }, { id: "amedas" }],
  activeTab: "radar", tabAutoFocusGeneration: 0, activeLoadRequestId: 0,
  latestDataByTab: {}, earthquakeContentMode: "earthquake", volcanoData: null,
  activeAmedasMetric: "temperature", activeAmedasPrecipitationPeriod: "hourly",
  selectedAmedasStationId: null, amedasSummaryChartVisible: false,
  currentLocationInfo: null, earlyAccessEnabled: false, recentEarthquakeScope: null,
  worldEarthquakeState: {}, getDisplayedWorldEarthquakeId: () => null,
  buildDisplayData: (_tab, data) => data, getRecentEarthquakeStatus: () => "loading",
  renderMobileContextDock: (tab) => dockTabs.push(tab.id),
  document: {}, pendingTabMapMode: null, continuedEewWaves: [],
  waitForSegmentedArrival: (_doc, id) => id === "main-tabs" ? tabArrival : undefined,
  closeLegendToggle: () => closedMapControls.push([context.activeTab, "legend"]),
  closeMapLayerToggles: () => closedMapControls.push([context.activeTab, "layers"]),
  tsunamiCoastFocusPending: false, shouldAutoFocusTsunamiCoast: () => false,
  warningDetailsRequest: null, communityReportsVisible: false,
  simulationController: null,
  jmaTemperatureController: { update: input => temperatureStops.push(input.enabled) },
  earthquakeArchiveAreaDrawing: true,
  cancelEarthquakeArchiveAreaDrawing: () => { context.earthquakeArchiveAreaDrawing = false; },
  yieldAfterPaint: () => new Promise((resolve) => pending.push(resolve)),
  weatherMap: { setMode: (mode) => modes.push(mode), prepareTabModeChange: (mode) => preparedModes.push(mode), setCommunityReportsVisible: noop },
  tabControls: { setActiveButton: noop },
  isRainRadarActive: () => false,
  syncEewWaveAnimation: noop, focusEewOnce: noop,
  ...Object.fromEntries(["syncAmedasRadarOverlayButton", "syncSnowDepthButton", "syncTyphoonRadarOverlayButton", "renderCommunityReportLayerToggle",
    "syncSkiResortUi",
    "syncEarlyWarningRefreshTimer", "invalidateScheduledMapRender", "invalidateScheduledPanelRender",
    "syncSimulationButton",
    "syncActiveTabToUrl", "stopRadarPlayback", "stopLightningPlayback", "stopWeatherChartPlayback", "stopWeatherChartSatellitePlayback",
    "stopWeatherDistributionPlayback", "refreshCommunityReports"].map((key) => [key, noop]))
});
vm.runInContext(`${source.slice(start, end)} return requestId; }`, context);
const first = context.selectTab("earthquake");
assert.equal(context.earthquakeArchiveAreaDrawing, false, "tab changes cancel the active history drawing");
const second = context.selectTab("amedas");
assert.deepEqual(preparedModes, ["earthquake", "amedas"], "fault layers are prepared before tab transition paints");
assert.deepEqual(closedMapControls, [["radar", "legend"], ["radar", "layers"], ["earthquake", "legend"], ["earthquake", "layers"]],
  "every tab change closes map controls before yielding for a paint");
assert.equal(context.tabAutoFocusGeneration, 2);
assert.deepEqual(dockTabs, ["earthquake", "amedas"], "rapid switching previews only the selected dock in order");
assert.deepEqual(temperatureStops, [false], "leaving AMeDAS stops pending official temperature work without delaying navigation");
assert.deepEqual(modes, ["amedas"], "the earthquake-to-AMeDAS switch hides the previous map mode immediately");
pending.shift()();
await first;
assert.deepEqual(modes, ["amedas"], "superseded navigation must not restore the earthquake map");
pending.shift()();
await second;
assert.deepEqual(modes, ["amedas"]);
const sameTab = context.selectTab("amedas");
assert.equal(closedMapControls.length, 4, "refreshing the current tab keeps its map controls open");
assert.equal(context.tabAutoFocusGeneration, 2);
pending.shift()();
await sameTab;
const modesBeforeRetarget = modes.length;
context.syncSkiResortUi = () => context.pendingTabMapMode?.();
const guarded = context.selectTab("earthquake");
assert.deepEqual(modes.slice(modesBeforeRetarget), ["earthquake"], "a previously queued map mode cannot run during the next tab's synchronous transition");
context.syncSkiResortUi = noop;
pending.shift()();
await guarded;
modes.pop();

let finishTabArrival;
tabArrival = new Promise(resolve => { finishTabArrival = resolve; });
const sliding = context.selectTab("radar");
pending.shift()();
await sliding;
assert.deepEqual(modes, ["amedas", "amedas"], "mode preparation waits while the main tab slides");
const retargeted = context.selectTab("earthquake");
pending.shift()();
await retargeted;
finishTabArrival();
await new Promise(setImmediate);
assert.deepEqual(modes, ["amedas", "amedas", "earthquake"], "only the most recent tab prepares its mode");
assert.match(source, /function updateCurrentView\(tab, data, options = \{\}\) \{[\s\S]*?if \(!tab \|\| tab.id !== activeTab\) return;/);
console.log("Tab responsiveness tests passed");

// Run real map scheduling with a controlled paint boundary. A rapid tab change
// or a newer report must invalidate the deferred earthquake render.
const frames2 = [];
const paints2 = [];
const renders2 = [];
let mapArrival;
const ctx2 = vm.createContext({
  mapRenderGeneration: 0, scheduledMapRenderFrame: 0, activeTab: "earthquake",
  pendingTabMapMode: null,
  tsunamiCoastFocusPending: false,
  window: { requestAnimationFrame: cb => { frames2.push(cb); return frames2.length; }, cancelAnimationFrame: () => {} },
  waitForSegmentedArrival: () => mapArrival,
  yieldAfterPaint: () => new Promise(resolve => paints2.push(resolve)),
  weatherMap: { renderData: (tab, data) => renders2.push([tab, data]) }
});
const mapStart = source.indexOf("  function scheduleMapRender(tabId, displayData) {");
const mapEnd = source.indexOf("  function invalidateScheduledPanelRender()", mapStart);
const alertStart = source.indexOf("  function hasLiveMapAlert(");
vm.runInContext(source.slice(alertStart, source.indexOf("  function invalidateScheduledMapRender()", alertStart)), ctx2);
vm.runInContext(source.slice(mapStart, mapEnd), ctx2);
ctx2.scheduleMapRender("earthquake", "old");
const oldRender = frames2.shift()();
assert.equal(renders2.length, 0, "summary gets a paint before map work");
ctx2.scheduleMapRender("earthquake", "new");
paints2.shift()(); await oldRender;
assert.equal(renders2.length, 0, "older report cannot overwrite new data");
const newRender = frames2.shift()();
paints2.shift()(); await newRender;
assert.deepEqual(renders2, [["earthquake", "new"]]);
ctx2.scheduleMapRender("earthquake", "abandoned");
const abandoned = frames2.shift()();
ctx2.activeTab = "radar";
paints2.shift()(); await abandoned;
assert.equal(renders2.length, 1, "leaving the tab cancels pending earthquake map work");
ctx2.scheduleMapRender("radar", "radar");
await frames2.shift()();
assert.deepEqual(renders2.at(-1), ["radar", "radar"]);
let finishMapArrival;
mapArrival = new Promise(resolve => { finishMapArrival = resolve; });
ctx2.scheduleMapRender("radar", "after-slide");
const delayedRadar = frames2.shift()();
assert.deepEqual(renders2.at(-1), ["radar", "radar"], "ordinary map work waits for the selected marker");
finishMapArrival();
await new Promise(setImmediate);
assert.deepEqual(renders2.at(-1), ["radar", "radar"], "the arrival frame gets a paint before map work");
paints2.shift()();
await delayedRadar;
assert.deepEqual(renders2.at(-1), ["radar", "after-slide"]);

mapArrival = new Promise(() => {});
ctx2.activeTab = "earthquake";
const liveTsunami = { tsunami: { isActive: true } };
let liveModeApplied = false;
ctx2.pendingTabMapMode = () => { liveModeApplied = true; };
ctx2.scheduleMapRender("earthquake", liveTsunami);
const urgent = frames2.shift()();
assert.equal(liveModeApplied, true, "a live alert applies the pending map mode immediately");
paints2.shift()();
await urgent;
assert.deepEqual(renders2.at(-1), ["earthquake", liveTsunami], "a live alert does not wait for the transition");

const panels = [];
const panelCtx = vm.createContext({
  activeTab: "earthquake", document: {},
  panelRenderGeneration: 0, scheduledPanelRenderFrame: 0, scheduledPanelRenderNextFrame: 0,
  window: ctx2.window,
  renderLeftPanelState: (_tab, state) => panels.push(state),
  waitForSegmentedArrival: () => tabArrival
});
vm.runInContext(source.slice(mapEnd, source.indexOf("  function buildDisplayData(", mapEnd)), panelCtx);
tabArrival = new Promise(resolve => { finishTabArrival = resolve; });
const earthquakeTab = { id: "earthquake" };
panelCtx.schedulePanelRender(earthquakeTab, "old");
panelCtx.schedulePanelRender(earthquakeTab, "new");
assert.equal(frames2.length, 0, "a normal panel rebuild waits for the main tab transition");
finishTabArrival();
await new Promise(setImmediate);
assert.equal(frames2.length, 1, "only the latest panel rebuild is queued");
frames2.shift()();
frames2.shift()();
assert.deepEqual(panels, ["new"]);

const mapSource = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const anchorStart = mapSource.indexOf("const earthquakeAreaAnchorCache =");
const anchorEnd = mapSource.indexOf("function getEarthquakeIntensityMarkerKey", anchorStart);
const anchorCtx = vm.createContext({});
vm.runInContext(mapSource.slice(anchorStart, anchorEnd), anchorCtx);
let scans = 0;
const geometry = { type: "Polygon", get coordinates() { scans++; return [[[0,0],[2,0],[2,2],[0,2],[0,0]]]; } };
const anchor = anchorCtx.getEarthquakeAreaIntensityAnchor(geometry);
assert.equal(JSON.stringify(anchor.coordinates), "[1,1]");
assert.equal(anchorCtx.getEarthquakeAreaIntensityAnchor(geometry), anchor);
assert.equal(scans, 1, "unchanged area geometry must be scanned only once");
assert.equal(anchorCtx.getEarthquakeAreaIntensityAnchor(null), null);
assert.equal(anchorCtx.getEarthquakeAreaIntensityAnchor({type:"Polygon",coordinates:[]}), null);
assert.notEqual(anchorCtx.getEarthquakeAreaIntensityAnchor({type:"Polygon",coordinates:geometry.coordinates}), anchor,
  "replacement geometry must get a fresh calculation");
console.log("Earthquake paint ordering and geometry cache tests passed");

// Returning from overlays must retain the worker's earthquake source. Updates,
// selections and AMeDAS still replace it; EEW visibility remains independent.
let generated = 0, transferred = 0, shapesTransferred = 0;
const sampleSource = { setData() { transferred++; } };
const shapeSource = { setData() { shapesTransferred++; } };
const sourceCache = new WeakMap();
const visibility = [];
const worldZoom = [];
const renderCtx = vm.createContext({
  setupTsunamiObservationBarImages,
  SNOW_DEPTH_ZOOM_LEVELS: [],
  customization: CUSTOMIZATION_DEFAULTS, syncMapInformation: noop,
  amedasBarLayer: { sync: () => false }, amedasFeatures: [], supportsAmedasObservationBars,
  map: {
    getSource: id => id === "shapes" ? shapeSource : sampleSource,
    getLayer: () => true,
    getLayoutProperty: (id, property) => visibility.findLast(([layer, key]) => layer === id && key === property)?.[2],
    setLayoutProperty: (...args) => visibility.push(args)
  },
  viewportFocus: { clear() {} }, EARTHQUAKE_SHAPE_SOURCE_ID: 'shapes', EARTHQUAKE_SHAPE_LAYERS: new Set(['sample-fill']),
  SAMPLE_SOURCE_ID: 'samples', SAMPLE_LAYERS: ['sample-fill'],
  HYPOCENTER_AREA_FILL_LAYER_ID: 'area-fill', HYPOCENTER_AREA_LINE_LAYER_ID: 'area-line',
  EMPTY_GEOJSON: { type: 'FeatureCollection', features: [] },
  hypocenterAreaPolygon: [],
  setHypocenterAreaSelection: polygon => { renderCtx.hypocenterAreaPolygon = polygon; },
  activeEews: [], eewWavesVisible: false, activeMode: 'earthquake', sampleDataMode: null, recentEarthquakeCollectionCache: null, tsunamiCoastAvailable: false,
  observedBulletinFeatures: { features: [] },
  hypocenter3DEnabled: false,
  skiResortsVisible: false,
  lastRenderedMode: null, lastRenderedData: null, buildEarthquakePopup: event => event.id,
  isDistantEarthquakeReport: event => event?.isDistant === true,
  syncSatelliteGlobe: (visible, allowWorldZoom) => worldZoom.push(Boolean(visible || allowWorldZoom)),
  getEarthquakeMapView: data => data.earthquakeMapView ?? 'recent',
  createSampleFeatureCollection: () => { generated++; return { type: 'FeatureCollection', features: [] }; },
  setGeoJsonSourceData: (target, data) => { if (sourceCache.get(target) !== data) { target.setData(data); sourceCache.set(target, data); } },
  ...Object.fromEntries(['syncAmedasValueMarkerVisibility','setupAmedasValueMarkerImages','hideMapInfo','syncTsunamiCoastBlink','updateHypocenter3D','updateTyphoonLayers',
    'updateTsunamiCameraPitch',
    'updateWarningAreaLookup','updateRadarLayer','updateSnowDepthOverview','updateNowcastRasterLayer','updateWeatherDistributionLayer','updateLightningLayer',
    'updateLightningObservationLayer','updateWeatherChartSatelliteLayer','updateWeatherChartLayer',
    'scheduleWorldEarthquakeColorChange','setRadarOverlayZoomLimit','updateKikikuruLayer','updateEstimatedIntensityLayer','updateRiverFloodLayer',
    'updateWarningMunicipalityPaint'].map(key => [key, noop]))
});
const splitStart = mapSource.indexOf("const earthquakeCollectionPartsCache =");
const splitEnd = mapSource.indexOf("\nconst ", mapSource.indexOf("function splitEarthquakeCollection", splitStart));
vm.runInContext(mapSource.slice(splitStart, splitEnd), renderCtx);
vm.runInContext(mapSource.slice(mapSource.indexOf('  function renderData(mode, data) {'), mapSource.indexOf('  function syncTsunamiCoastBlink(')), renderCtx);
vm.runInContext(mapSource.slice(mapSource.indexOf('  function syncSampleVisibility() {'), mapSource.indexOf('  function syncEewVisibility() {')), renderCtx);
const event = { id: '1' }, recent = { selectedEarthquake: event };
renderCtx.renderData('earthquake', recent);
for (const mode of ['radar', 'typhoon', 'warnings']) {
  renderCtx.activeMode = mode; renderCtx.renderData(mode, {});
  assert.equal(visibility.at(-1)[2], 'none');
  renderCtx.activeMode = 'earthquake'; renderCtx.renderData('earthquake', { ...recent });
  assert.equal(visibility.at(-1)[2], 'visible');
}
assert.equal(generated, 1); assert.equal(transferred, 1);
renderCtx.renderData('earthquake', { selectedEarthquake: { id: '2' } });
assert.equal(transferred, 2, 'new event must update source');
renderCtx.activeEews = [{}]; renderCtx.syncSampleVisibility();
assert.equal(visibility.at(-1)[2], 'none', 'EEW must still suppress observed intensity');
renderCtx.activeEews = [];
renderCtx.eewWavesVisible = true;
renderCtx.syncSampleVisibility();
assert.equal(visibility.at(-1)[2], 'none', 'Continuing waves must suppress the previous earthquake');
renderCtx.eewWavesVisible = false;
renderCtx.syncSampleVisibility();
assert.equal(visibility.at(-1)[2], 'visible', 'Restore observations after waves leave range');
renderCtx.activeMode = 'amedas'; renderCtx.renderData('amedas', {});
renderCtx.activeMode = 'earthquake'; renderCtx.renderData('earthquake', recent);
assert.equal(transferred, 4, 'AMeDAS source must be replaced when returning');
assert.equal(shapesTransferred, 3);
renderCtx.activeMode = 'amedas'; renderCtx.renderData('amedas', {});
renderCtx.activeMode = 'earthquake'; renderCtx.renderData('earthquake', recent);
assert.equal(shapesTransferred, 3, 'AMeDAS must not clear or resend earthquake polygons');
renderCtx.renderData('earthquake', { selectedEarthquake: { id: 'distant', isDistant: true } });
assert.equal(worldZoom.at(-1), true, 'Re-rendering a distant report keeps the lower zoom limit');
renderCtx.renderData('earthquake', recent);
assert.equal(worldZoom.at(-1), false, 'Selecting a domestic earthquake restores the usual limit');
console.log('Earthquake source retention and invalidation tests passed');

const historyFocus = [];
let drawerBottom = 500;
const historyViewportFocus = createViewportFocus({
  padding: () => ({ bottom: drawerBottom }),
  refocus: coordinates => historyFocus.push(coordinates)
});
renderCtx.viewportFocus = historyViewportFocus;
const historyDetail = { earthquakeMapView: 'history', historicalEarthquakeDetailVisible: true };
const historicalEpicenter = [[141, 38]];
historyViewportFocus.remember(historicalEpicenter, { followViewport: true });
renderCtx.renderData('earthquake', historyDetail);
drawerBottom = 180;
assert.equal(historyViewportFocus.refresh(), true, 'Closing the drawer refocuses the selected historical earthquake');
assert.deepEqual(historyFocus, [historicalEpicenter]);
renderCtx.renderData('earthquake', { earthquakeMapView: 'history' });
drawerBottom = 500;
assert.equal(historyViewportFocus.refresh(), false, 'Returning to search results clears the saved focus');
historyViewportFocus.remember(historicalEpicenter, { followViewport: true });
renderCtx.renderData('earthquake', historyDetail);
renderCtx.renderData('earthquake', recent);
drawerBottom = 180;
assert.equal(historyViewportFocus.refresh(), false, 'Switching to recent earthquakes cannot refocus an archived event');
console.log('Historical earthquake focus follows the detail drawer and clears on return to results');

const partsCtx = vm.createContext({});
const partsStart = mapSource.indexOf("const earthquakeCollectionPartsCache =");
const partsEnd = mapSource.indexOf("\nconst ", mapSource.indexOf("function splitEarthquakeCollection", partsStart));
vm.runInContext(mapSource.slice(partsStart, partsEnd), partsCtx);
const mixed = {type:"FeatureCollection",features:[{geometry:{type:"Point"}},{geometry:{type:"Polygon"}},{geometry:{type:"LineString"}}]};
const parts = partsCtx.splitEarthquakeCollection(mixed);
assert.equal(parts.points.features.length,1);
assert.equal(parts.shapes.features.length,2);
assert.equal(partsCtx.splitEarthquakeCollection(mixed),parts);
console.log("Earthquake shape and point separation tests passed");

// Returning after XML's refresh interval: focus owns the transition, while
// ordinary reconciliation waits. Explicit refreshes and realtime are separate.
let settleFocus;
let refreshCalls = 0;
const refreshErrors = [];
let earthquakeResponse = async () => ({ earthquakes: [{id:'new'}], earthquakeFeedStatus: 'ok' });
const renderedEarthquakeStatuses = [];
const refreshCtx = vm.createContext({
  simulationEewEvent: null, earthquakeAutoTab: { accept: () => false },
  tabAutoFocusSettled: new Promise(resolve => { settleFocus = resolve; }),
  activeTab: 'earthquake', earthquakeContentMode: 'earthquake', document: { hidden: false },
  earthquakeRefreshRequest: null, lastEarthquakeRefreshStartedAt: 0,
  EARTHQUAKE_REFRESH_INTERVAL_MS: 15000, latestDataByTab: { earthquake: { earthquakes: [] } },
  activeEarthquakeId: '', TABS: [{id:'earthquake'}], console: { warn: (...args) => refreshErrors.push(args) },
  loadRequestsByTab: new Map(), earthquakeFeedLoadFailed: false,
  loaders: { earthquake: () => { refreshCalls++; return earthquakeResponse(); } },
  mergeEarthquakeRealtimeData: async data => data,
  refreshActivePanel: () => refreshCtx.updateCurrentView(null, refreshCtx.latestDataByTab.earthquake),
  updateCurrentView: (_tab, data) => renderedEarthquakeStatuses.push(refreshCtx.getRecentEarthquakeStatus({ status: 'ok', data })),
  mergeRefreshedData
});
const refreshStart = source.indexOf('  async function refreshEarthquakeData(');
const refreshEnd = source.indexOf('  async function locateCurrentPosition()', refreshStart);
vm.runInContext(source.slice(source.indexOf('  function followLatestEarthquakeUpdate('), source.indexOf('  async function mergeEarthquakeRealtimeData(')), refreshCtx);
vm.runInContext(source.slice(source.indexOf('  function getRecentEarthquakeStatus('), source.indexOf('  async function ensureDashboardTabData(')), refreshCtx);
vm.runInContext(source.slice(refreshStart, refreshEnd), refreshCtx);
assert.equal(refreshCtx.getRecentEarthquakeStatus({ status: 'ok', data: { earthquakes: [], tsunamiStatus: 'none' } }), 'loading',
  'Realtime or tsunami data must not make a pending earthquake feed look empty');
const refreshWaiting = refreshCtx.refreshEarthquakeData();
assert.equal(refreshCalls, 0, 'expired XML refresh must wait until camera movement ends');
settleFocus(); await refreshWaiting;
assert.equal(refreshCalls, 1);
refreshCtx.tabAutoFocusSettled = new Promise(() => {});
await refreshCtx.refreshEarthquakeData({force:true});
assert.equal(refreshCalls, 2, 'explicit refresh remains available');
refreshCtx.tabAutoFocusSettled = Promise.resolve();
refreshCtx.activeTab = 'radar';
await refreshCtx.refreshEarthquakeData();
assert.equal(refreshCalls, 2, 'leaving during the wait cancels background reconciliation');
assert.deepEqual(refreshErrors, [], 'refresh must not silently catch missing dependencies');

refreshCtx.activeTab = 'earthquake';
refreshCtx.latestDataByTab.earthquake = { earthquakes: [], tsunamiStatus: 'none' };
earthquakeResponse = async () => { throw new Error('current feed unreachable'); };
await refreshCtx.refreshEarthquakeData({force:true});
assert.deepEqual(renderedEarthquakeStatuses.slice(-2), ['loading', 'error']);
assert.equal(refreshCtx.getRecentEarthquakeStatus({ status: 'ok', data: { earthquakes: [], tsunamiStatus: 'available' } }), 'error',
  'Subsequent unrelated updates must leave the last failure visible');
earthquakeResponse = async () => ({ earthquakes: [], earthquakeFeedStatus: 'ok' });
await refreshCtx.refreshEarthquakeData({force:true});
assert.deepEqual(renderedEarthquakeStatuses.slice(-2), ['loading', 'ok'], 'A successful empty retry clears the failure');

const focusPaints = [];
const focused = [];
let releaseCamera;
const focusCtx = vm.createContext({
  tabAutoFocusSettled: Promise.resolve(), tabAutoFocusGeneration: 1, activeTab: 'earthquake',
  earthquakeContentMode: 'earthquake', earthquakeView: 'recent', recentEarthquakeScope: 'japan',
  earthquakeNearbySearchActive: false, earthquakeSummaryPage: 'earthquake', console,
  yieldAfterPaint: () => new Promise(resolve => focusPaints.push(resolve)),
  waitForSegmentedArrival: () => undefined,
  getDisplayedEewEvents: () => [], continuedEewWaves: [],
  focusEewOnce: () => focused.push('eew'),
  focusSelectedEarthquake: () => focused.push('earthquake'),
  focusSelectedTyphoon: () => focused.push('typhoon'),
  weatherMap: { whenCameraIdle: () => new Promise(resolve => { releaseCamera = resolve; }) }
});
vm.runInContext(source.slice(source.indexOf('  function scheduleTabAutoFocus('), source.indexOf('  function findAmedasStation(')), focusCtx);
focusCtx.scheduleTabAutoFocus('earthquake', 1);
focusPaints.shift()(); await new Promise(setImmediate);
assert.deepEqual(focused, []);
focusPaints.shift()(); await new Promise(setImmediate);
assert.deepEqual(focused, ['earthquake']);
let settled = false;
focusCtx.tabAutoFocusSettled.then(() => { settled = true; });
await Promise.resolve(); assert.equal(settled, false);
releaseCamera(); await focusCtx.tabAutoFocusSettled;
assert.equal(settled, true);
focusCtx.scheduleTabAutoFocus('earthquake', 1);
focusCtx.tabAutoFocusGeneration = 2; focusCtx.activeTab = 'radar';
focusPaints.shift()(); await new Promise(setImmediate);
focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
assert.equal(focused.length, 1, 'cancelled navigation cannot move the camera');

// Return to the earthquake tab while browsing a non-recent view, including
// changing modes during the deferred paint: never focus the latest earthquake.
focusCtx.activeTab = 'earthquake';
focusCtx.weatherMap = { whenCameraIdle: async () => {} };
for (const view of ['distribution', 'history']) {
  focusCtx.earthquakeView = 'recent';
  focusCtx.scheduleTabAutoFocus('earthquake', 2);
  focusPaints.shift()(); await new Promise(setImmediate);
  focusCtx.earthquakeView = view;
  focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
  assert.equal(focused.length, 1, `${view} must preserve its camera on return`);
}
focusCtx.earthquakeView = 'recent';
for (const page of ['tsunami', 'tide']) {
  focusCtx.earthquakeSummaryPage = page;
  focusCtx.scheduleTabAutoFocus('earthquake', 2);
  focusPaints.shift()(); await new Promise(setImmediate);
  focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
  assert.equal(focused.length, 1, `${page} must not focus the latest earthquake`);
}
focusCtx.earthquakeSummaryPage = 'earthquake';
focusCtx.earthquakeNearbySearchActive = true;
focusCtx.scheduleTabAutoFocus('earthquake', 2);
focusPaints.shift()(); await new Promise(setImmediate);
focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
assert.equal(focused.length, 1, 'nearby history search must preserve its camera');
focusCtx.earthquakeNearbySearchActive = false;
focusCtx.recentEarthquakeScope = 'world';
focusCtx.scheduleTabAutoFocus('earthquake', 2);
focusPaints.shift()(); await new Promise(setImmediate);
focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
assert.equal(focused.length, 1, 'returning to world earthquakes must preserve its camera');

focusCtx.continuedEewWaves = [{ eventId: "wave-only", waveOnly: true }];
focusCtx.scheduleTabAutoFocus('earthquake', 2);
focusPaints.shift()(); await new Promise(setImmediate);
focusPaints.shift()(); await focusCtx.tabAutoFocusSettled;
assert.equal(focused.at(-1), 'eew', 'continuing waves take priority over the ordinary earthquake focus');

const cameraListeners = new Map();
const cameraCtx = vm.createContext({map: {
  isMoving: () => true,
  on: (name, callback) => cameraListeners.set(name, callback),
  off: name => cameraListeners.delete(name)
}});
vm.runInContext(mapSource.slice(mapSource.indexOf('  function whenCameraIdle()'), mapSource.indexOf('  function flyToLocation(')), cameraCtx);
const cameraWait = cameraCtx.whenCameraIdle();
assert.equal(cameraListeners.size, 2);
cameraListeners.get('moveend')(); await cameraWait;
assert.equal(cameraListeners.size, 0, 'movement listeners are released');
const removeWait = cameraCtx.whenCameraIdle();
cameraListeners.get('remove')(); await removeWait;
assert.equal(cameraListeners.size, 0, 'map disposal also releases waiters');
console.log('Delayed tab return and camera lifecycle tests passed');

const polygon = [[139,34],[141,34],[141,36],[139,36]];
renderCtx.renderData("earthquake", {earthquakeMapView:"history",earthquakeArchiveFilters:{areaPolygon:polygon}});
assert.deepEqual(renderCtx.hypocenterAreaPolygon, polygon);
renderCtx.renderData("earthquake", {earthquakeMapView:"distribution",distributionFilters:{areaPolygon:[]}});
assert.equal(renderCtx.hypocenterAreaPolygon.length, 0, "history polygon must not leak into distribution");
renderCtx.renderData("earthquake", {earthquakeMapView:"history",earthquakeArchiveFilters:{areaPolygon:polygon}});
assert.deepEqual(renderCtx.hypocenterAreaPolygon, polygon, "returning to history restores its boundary");

// The tsunami camera applies its default once and restores the prior pitch on exit.
const pitchMoves = [];
const pitchCtx = vm.createContext({
  previousTsunamiPitch: null,
  TSUNAMI_DEFAULT_PITCH: 30,
  tsunamiTiltApplied: null,
  map: { getPitch: () => 12, easeTo: options => pitchMoves.push(options) },
  customization: { controls: { cameraSpeed: 'normal', tsunamiTilt: true } },
  cameraDuration: (_speed, duration) => duration,
  window: { matchMedia: () => ({ matches: false }) }
});
vm.runInContext(mapSource.slice(mapSource.indexOf('  function updateTsunamiCameraPitch('),
  mapSource.indexOf('  function updateHypocenter3DPresentation(')), pitchCtx);
pitchCtx.updateTsunamiCameraPitch(true);
pitchCtx.updateTsunamiCameraPitch(true);
assert.equal(pitchMoves.length, 1, 'data refresh must not override manual camera movement');
assert.equal(pitchMoves[0].pitch, 30);
pitchCtx.customization.controls.tsunamiTilt = false;
pitchCtx.updateTsunamiCameraPitch(true);
assert.equal(pitchMoves[1].pitch, 0, 'disabling tilt flattens the tsunami view');
pitchCtx.customization.controls.tsunamiTilt = true;
pitchCtx.updateTsunamiCameraPitch(true);
assert.equal(pitchMoves[2].pitch, 30, 'enabling tilt restores the default angle');
pitchCtx.updateTsunamiCameraPitch(false);
assert.equal(pitchMoves[3].pitch, 12, 'leaving tsunami restores the previous pitch');

// A coastline focus must carry the pitch through fitBounds, which cancels easeTo.
const tsunamiFocusTestMoves = [];
const tsunamiFocusTestContext = vm.createContext({
  unwrapCoordinatesForBounds,
  map: { fitBounds: (_bounds, options) => tsunamiFocusTestMoves.push(options) },
  maplibregl: { LngLatBounds: class { extend() { return this; } } },
  initialLocationPrefetch: null,
  showJapanOverview: false,
  viewportFocus: { clear() {}, remember() {} },
  getFocusPadding: () => 0,
  cameraDuration: (_speed, duration) => duration,
  customization: { controls: { cameraSpeed: 'normal' } },
  window: { matchMedia: () => ({ matches: false }) }
});
vm.runInContext(mapSource.slice(mapSource.indexOf('  function fitToCoordinates('),
  mapSource.indexOf('  function setupSampleLayers(')), tsunamiFocusTestContext);
tsunamiFocusTestContext.fitToCoordinates([[140, 35], [141, 36]], { pitch: 30 });
assert.equal(tsunamiFocusTestMoves[0].pitch, 30, 'coast focus must preserve the requested pitch');
