import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { DEFAULT_VIEW, JAPAN_OVERVIEW_BOUNDS } from "../src/config.js";
import { createMapStartupRecovery, getStartupPhotoDelay } from "../src/mapStartupRecovery.js";
import { isConstrainedStartupDevice } from "../src/startupDeviceProfile.js";
import { calculateJapanOverviewPadding } from "../src/map/focusViewport.js";

const [html, app, weatherMap, main, serviceWorker, headers, manifestSource] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../public/_headers", import.meta.url), "utf8"),
  readFile(new URL("../public/site.webmanifest", import.meta.url), "utf8")
]);

const manifest = JSON.parse(manifestSource);

assert.equal(isConstrainedStartupDevice({ deviceMemory: 4, hardwareConcurrency: 4 }), true,
  "4GB端末を起動時の低負荷モード対象にする");
assert.equal(isConstrainedStartupDevice({ deviceMemory: 8, hardwareConcurrency: 8 }), false,
  "余力のある端末では現在の起動動作を維持する");
assert.equal(isConstrainedStartupDevice({ hardwareConcurrency: 2 }), true,
  "低コア数端末を対象にする");
assert.equal(isConstrainedStartupDevice({ connection: { saveData: true } }), true,
  "通信節約設定を尊重する");
assert.equal(isConstrainedStartupDevice({}), false,
  "性能情報が取得できない場合は既存動作を維持する");

assert.match(html, /<html lang="ja" class="app-initializing">/);
assert.match(html, /html\.app-initializing #app\s*{\s*visibility: hidden;/);
assert.match(html, /id="app-startup-loader" data-state="loading"/);
assert.match(html, /class="app-startup-message" role="status"/);
assert.match(html, /<meta name="color-scheme" content="dark light"/);
assert.ok(html.indexOf("--startup-background") < html.indexOf('rel="preload"'));
assert.ok(html.indexOf('name="theme-color"') < html.indexOf('src="/theme-init.js"'));
const themeBootstrap = (await readFile(new URL("../public/theme-init.js", import.meta.url), "utf8"))
  .replace(/\r\n?/gu, "\n").trim();
const themeHash = createHash("sha256").update(themeBootstrap).digest("base64");
const scriptPolicy = headers.match(/(?:^|;\s*)script-src ([^;\n]+)/mu)?.[1] ?? "";
assert.equal(scriptPolicy, `'self' 'sha256-${themeHash}'`);

// Fetch hints must use exactly the same paths as the initial map sources.
const config = await readFile(new URL("../src/config.js", import.meta.url), "utf8");
const hints = [...html.matchAll(/<link rel="preload" as="fetch" href="%BASE_URL%([^"<>]+)" crossorigin\s*\/>/g)].map((match) => match[1]);
assert.deepEqual(hints, [
  "data/jma-weather-warning-municipalities-map.geojson",
  "data/japan-prefectures-map.geojson"
]);
assert.equal(new Set(hints).size, hints.length);
for (const path of hints) {
  assert.ok(config.includes(`publicAsset("${path}")`), `Preload must match map endpoint: ${path}`);
}
assert.ok(html.indexOf('rel="preload"') < html.indexOf('<script'));

const appleTouchIcon = html.match(/<link rel="apple-touch-icon"[^>]*>/)?.[0] ?? "";
assert.match(appleTouchIcon, /href="%BASE_URL%icons\/icon-180\.png\?v=20260808-4"/);
assert.doesNotMatch(appleTouchIcon, /data-(?:system-theme|light|dark)-/);
assert.match(html, /href="%BASE_URL%site\.webmanifest\?v=20261204-1"/);
assert.doesNotMatch(html, /site-dark\.webmanifest/);
assert.doesNotMatch(html, /icon-dark-/);
assert.equal(manifest.background_color, "#071225");
assert.equal(manifest.theme_color, "#050914");
assert.deepEqual(manifest.icons.map(({ src }) => src), [
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
]);
assert.deepEqual(manifest.icons.map(({ purpose }) => purpose), ["any", "any", "maskable"]);
assert.match(serviceWorker, /meteoscope-shell-v\d+/);
assert.doesNotMatch(serviceWorker, /site-dark\.webmanifest/);
assert.doesNotMatch(serviceWorker, /icon-dark-/);
assert.match(html, /地図を読み込み中/);
assert.match(html, /class="app-startup-retry"[^>]*hidden/);

const startupPhotos = await readFile(new URL("../public/startup-photos.js", import.meta.url), "utf8");
const photoFiles = await readdir(new URL("../public/startup-photos/", import.meta.url));
assert.equal(photoFiles.filter((name) => /^photo-\d{3}\.webp$/u.test(name)).length, 64);
assert.ok(!photoFiles.includes("photo-043.webp"), "アゲハチョウの写真は削除する");
const startupStorage = new Map();
function launchWithPhoto(landscape, date = "2027-01-15T03:00:00Z", photoMode = "random") {
  const preloads = [];
  const styles = new Map();
  const credit = { textContent: "", hidden: true };
  const media = { matches: landscape, addEventListener: (_, listener) => { media.onChange = listener; } };
  const FixedDate = class extends Date {
    constructor(...args) { super(...(args.length ? args : [date])); }
  };
  const document = {
    currentScript: { src: "https://example.test/startup-photos.js" },
    documentElement: { style: { setProperty: (name, value) => styles.set(name, value) } },
    getElementById: (id) => id === "app-startup-photo-credit" ? credit : null,
    createElement: () => ({}),
    head: { append: (element) => { element.isConnected = true; preloads.push(element); } }
  };
  runInNewContext(startupPhotos, { document, URL, Date: FixedDate, Intl, window: { matchMedia: () => media }, localStorage: {
    getItem: (key) => key === "meteoscope.customization.v1"
      ? JSON.stringify({ startup: { photoMode } }) : startupStorage.get(key) ?? null,
    setItem: (key, value) => startupStorage.set(key, value)
  } });
  assert.equal(preloads.length, 1, "起動時に選んだ写真だけを先読みする");
  assert.equal(preloads[0].as, "image");
  assert.equal(styles.get("--startup-photo"), `url("${preloads[0].href}")`);
  assert.equal(credit.hidden, false);
  assert.ok(credit.textContent && !credit.textContent.startsWith("写真提供："), "起動写真には提供者名だけを表示する");
  return { media, preloads, styles, credit };
}
for (const landscape of [false, true]) {
  const shownPhotos = new Set();
  for (let launch = 0; launch < 64; launch += 1) {
    const { preloads } = launchWithPhoto(landscape);
    const url = preloads[0].href;
    shownPhotos.add(url);
  }
  assert.equal(shownPhotos.size, 64, "ランダム設定では全64枚を重複なく表示する");
}
const winterLandscape = new Set();
for (let launch = 0; launch < 35; launch += 1) {
  const url = launchWithPhoto(true, "2027-01-15T03:00:00Z", "seasonal").preloads[0].href;
  const id = Number(url.match(/photo-(\d{3})\.webp$/u)?.[1]);
  assert.ok(![4, 5, 23, 24, 34, 38, 40, 44, 47, 50, 54, 55, 57, 62].includes(id), "冬は他の季節の写真を表示しない");
  winterLandscape.add(id);
}
assert.equal(winterLandscape.size, 35);
assert.ok([2, 22, 60].every(id => winterLandscape.has(id)), "冬の写真をすべて選べる");
assert.ok(winterLandscape.has(3), "通年の写真も季節設定で表示する");
const springPortrait = new Set();
for (let launch = 0; launch < 50; launch += 1) {
  const url = launchWithPhoto(false, "2027-04-15T03:00:00Z", "seasonal").preloads[0].href;
  springPortrait.add(Number(url.match(/photo-(\d{3})\.webp$/u)?.[1]));
}
assert.equal(springPortrait.size, 50);
assert.ok([24, 47, 54].every(id => springPortrait.has(id)), "指定した3枚は春に表示する");
assert.ok(springPortrait.has(1), "通年の写真も春に表示する");
assert.ok(!springPortrait.has(34), "季節設定の春には夏の写真を表示しない");
assert.doesNotMatch(launchWithPhoto(false, "2027-06-15T03:00:00Z", "seasonal").preloads[0].href,
  /photo-(?:024|047|054)\.webp$/u, "夏には春の写真を表示しない");
assert.match(launchWithPhoto(true, "2027-02-28T15:00:00Z", "seasonal").preloads[0].href,
  /photo-(?!002|022|060)\d{3}\.webp$/u, "日本時間で春になったら冬の写真を表示しない");
const rotatedPhoto = launchWithPhoto(false);
const portraitUrl = rotatedPhoto.preloads[0].href;
rotatedPhoto.media.matches = true;
rotatedPhoto.media.onChange();
const landscapeUrl = rotatedPhoto.preloads[0].href;
assert.notEqual(portraitUrl, landscapeUrl, "横向きに変わったら横長の写真を表示する");
assert.equal(rotatedPhoto.preloads.length, 1, "向きを変えても先読みリンクを増やさない");
rotatedPhoto.media.matches = false;
rotatedPhoto.media.onChange();
assert.equal(rotatedPhoto.preloads[0].href, portraitUrl, "元の向きに戻したら同じ写真を使う");

let pendingTimer = null;
let retryCount = 0;
let canAutoRetry = true;
const recovery = createMapStartupRecovery({
  setTimer: (callback, delay) => {
    assert.equal(delay, 750);
    pendingTimer = callback;
    return 1;
  },
  clearTimer: () => { pendingTimer = null; },
  retryMap: () => { retryCount += 1; },
  canAutoRetry: () => canAutoRetry
});
assert.equal(recovery.schedule(), true);
assert.equal(typeof pendingTimer, "function");
recovery.cancel();
assert.equal(pendingTimer, null);
recovery.schedule();
recovery.retry();
assert.equal(retryCount, 1);
assert.equal(pendingTimer, null);
assert.equal(recovery.schedule(), false, "a failed attempt does not start an automatic retry loop");
canAutoRetry = false;
assert.equal(recovery.schedule({ reset: true }), false, "the page does not retry while hidden or offline");
canAutoRetry = true;
assert.equal(recovery.schedule({ reset: true }), true);
const timerOnResume = pendingTimer;
assert.equal(recovery.schedule({ reset: true }), true);
assert.equal(pendingTimer, timerOnResume, "online and resume signals share one timer");
timerOnResume();
assert.equal(retryCount, 2);
assert.equal(recovery.schedule(), false);

assert.match(weatherMap, /function whenReady\(\)/);
assert.match(weatherMap, /waitForInitialMapGeometry\(map, \{/);
assert.match(weatherMap, /sourceIds: INITIAL_GEOMETRY_SOURCE_IDS/);
assert.match(weatherMap, /layerIds: INITIAL_GEOMETRY_LAYER_IDS/);
assert.doesNotMatch(weatherMap, /revealInitialGeometryLayers|finishAfterPaint/);
assert.match(weatherMap, /return \{ initialize, whenReady,/);
assert.match(weatherMap, /visibility: "visible"/);
assert.match(weatherMap, /if \(!map\.isStyleLoaded\?\.\(\)\) \{[\s\S]*?map\.once\("idle", \(\) => \{[\s\S]*?setMode\(activeMode\);/);

const mapContainer = { clientWidth: 430, clientHeight: 932 };
const overviewFits = [];
let overlayPadding = { top: 62, bottom: 220, left: 26, right: 26 };
const overview = {
  DEFAULT_VIEW,
  JAPAN_OVERVIEW_BOUNDS,
  calculateJapanOverviewPadding,
  showJapanOverview: true,
  japanOverviewLayout: "",
  satelliteGlobePreviousView: null,
  activeEews: [],
  getFocusPadding: () => overlayPadding,
  map: {
    getContainer: () => mapContainer,
    fitBounds: (bounds, options) => overviewFits.push({ bounds, ...options })
  }
};
runInNewContext(weatherMap.slice(
  weatherMap.indexOf("  function fitJapanOverview("),
  weatherMap.indexOf("  function resize()")
), overview);
overview.fitJapanOverview();
assert.deepEqual(overviewFits[0], {
  bounds: JAPAN_OVERVIEW_BOUNDS,
  padding: calculateJapanOverviewPadding({ width: 430, height: 932 }, overlayPadding),
  maxZoom: DEFAULT_VIEW.zoom, duration: 0
});
const portraitPadding = calculateJapanOverviewPadding({ width: 645, height: 1398 },
  { top: 100, bottom: 300, left: 26, right: 26 });
assert.equal(portraitPadding.left, 103);
assert.equal(portraitPadding.bottom, 491, "Portrait overview places Japan above the dock");
const landscapePadding = { top: 60, bottom: 200, left: 26, right: 26 };
assert.deepEqual(calculateJapanOverviewPadding({ width: 1200, height: 800 }, landscapePadding), landscapePadding);
overlayPadding = { ...overlayPadding, bottom: 200 };
overview.fitJapanOverview();
assert.equal(overviewFits.length, 1, "Changing just the panels must not move the overview");
Object.assign(mapContainer, { clientWidth: 932, clientHeight: 430 });
overview.fitJapanOverview();
assert.equal(overviewFits.length, 2, "Resizing the viewport must reframe Japan");
overview.showJapanOverview = false;
Object.assign(mapContainer, { clientWidth: 430, clientHeight: 932 });
overview.fitJapanOverview();
assert.equal(overviewFits.length, 2, "Resizing must preserve a manually focused map");

const locationCameraCalls = [];
let cameraZoom = 3;
let renderedTileZoom = 3;
let cameraIdle;
let endCameraFlight;
let checkCameraPaint;
const locationCamera = {
  AbortController,
  INITIAL_GEOMETRY_SOURCE_IDS: [],
  INITIAL_GEOMETRY_LAYER_IDS: [],
  MUNICIPALITY_SOURCE_ID: "municipalities",
  showJapanOverview: true,
  satelliteGlobePreviousView: null,
  initialLocationPrefetch: null,
  maplibregl: {},
  map: {
    getZoom: () => cameraZoom,
    getContainer: () => mapContainer,
    flyTo(view) {
      endCameraFlight?.();
      locationCameraCalls.push(view);
      cameraIdle = new Promise(resolve => { endCameraFlight = resolve; });
    },
    stop: () => endCameraFlight(),
    on: (_event, listener) => { checkCameraPaint = listener; },
    off: () => { checkCameraPaint = null; }
  },
  registerBaseMapProtocol: () => ({
    prefetchVisible: async () => {}
  }),
  getFocusOffset: () => [0, 0],
  getFlatMapFocusBounds: () => ({}),
  whenCameraIdle: () => cameraIdle,
  getCoarsestRenderedTileZoom: () => renderedTileZoom,
  viewportFocus: { clear() {} },
  customization: { controls: { cameraSpeed: "normal" } },
  cameraDuration: (_speed, duration) => duration,
  window: { setTimeout, clearTimeout }
};
runInNewContext(
  weatherMap.slice(weatherMap.indexOf("  function flyToLocation("), weatherMap.indexOf("  function setWorldEarthquakeMapZoom("))
  + weatherMap.slice(weatherMap.indexOf("\nfunction clampNumber("), weatherMap.indexOf("\nfunction createBaseStyle(")),
  locationCamera
);

function simulateLocationFrames(view, start, end, tilesKeepUp) {
  for (let time = start; time <= end; time += 16) {
    const progress = view.easing(time / view.duration);
    cameraZoom = 3 + (view.zoom - 3) * progress;
    if (tilesKeepUp) renderedTileZoom = Math.floor(cameraZoom);
    checkCameraPaint();
    if (progress === 1) return time;
  }
  return null;
}

const firstFocus = locationCamera.flyToLocation([139.7671, 35.6812], { prefetchBasemap: true });
await new Promise(setImmediate);
const firstView = locationCameraCalls[0];
assert.equal(firstView.zoom, 8.2);
assert.equal(firstView.easing(0), 0);
const reached = simulateLocationFrames(firstView, 16, 1800, true);
assert.ok(reached >= 1650 && reached < 1700, "A ready basemap completes the flight at its normal speed");
await firstFocus;
assert.equal(locationCameraCalls.length, 1, "A ready basemap uses one continuous flight");

async function startDelayedFocus() {
  cameraZoom = 3;
  renderedTileZoom = 3;
  locationCamera.showJapanOverview = true;
  const pending = locationCamera.flyToLocation([139.7671, 35.6812], { prefetchBasemap: true });
  await new Promise(setImmediate);
  return { pending, view: locationCameraCalls.at(-1) };
}
const delayedFocus = await startDelayedFocus();
assert.ok(delayedFocus.view.easing(300 / delayedFocus.view.duration) < 0.002,
  "The camera does not jump ahead after a long frame");
assert.equal(simulateLocationFrames(delayedFocus.view, 316, 2200, false), null);
assert.ok(cameraZoom > 4.5 && cameraZoom < 5.2, "The camera slows before enlarging coarse tiles further");
renderedTileZoom = Math.floor(cameraZoom);
assert.ok(simulateLocationFrames(delayedFocus.view, 2208, 5000, true) > 2200);
await delayedFocus.pending;
assert.equal(locationCameraCalls.length, 2, "The same flight continues after the map catches up");

const supersededFocus = await startDelayedFocus();
locationCamera.flyToLocation([135.5, 34.7]);
await supersededFocus.pending;
assert.equal(locationCameraCalls.length, 4, "A newer camera action cancels an unfinished startup flight");
assert.equal(locationCameraCalls.at(-1).duration, 850);
assert.equal(locationCameraCalls.at(-1).easing, undefined);

assert.match(app, /monitorInitialMapLoad\(weatherMap\.whenReady\(\)\)/);
assert.match(app, /monitorInitialMapLoad\(Promise\.resolve\(\)\.then\(\(\) => weatherMap\.retryInitialLoad\(\)\)\)/);
assert.match(app, /completeMapStartup = \(\) => \{\s*if \(!legalConsent\.showIfRequired\(\)\) startUserServices\(\);/);
assert.match(app, /classList\.remove\("app-initializing"\)/);
assert.match(app, /loader\.hidden = true/);
assert.match(app, /getStartupPhotoDelay\(customization\.startup\.photoDuration/);
assert.equal(getStartupPhotoDelay("minimum3s", 400, 900), 2500);
assert.equal(getStartupPhotoDelay("minimum3s", 400, 3400), 0);
assert.equal(getStartupPhotoDelay("untilReady", 400, 900), 0);
assert.match(app, /function showInitialMapLoadingError\(reset = false\)/);
assert.match(app, /function startLocationWatchOnLaunch\(\)/);
assert.match(app, /requestAndFocusCurrentPosition\(\{\s*announceLoading: false, setBusy: false, flyTo: false\s*\}\)/);
assert.match(app, /focusInitialEarthquake: activeTab === "earthquake" && !launchOptions\.initialView/);
assert.match(app, /focusInitialTyphoon: activeTab === "typhoon" && !launchOptions\.initialView/);
assert.match(app, /function startLocationWatch\([\s\S]*?applyCurrentPosition\(position\)\.catch/);
assert.match(app, /void startLocationWatchOnLaunch\(\)/);

// A background location fix must not move the map. An explicit locate action
// during the same request must still move it once the fix arrives.
for (const manualLocate of [false, true]) {
  let deliverPosition;
  let watchCallback;
  const moves = [];
  const busy = [];
  const locationContext = {
    locationRequest: null, locationFocusRequested: false, locationBusyRequested: false,
    locationWatchId: null, LOCATION_WATCH_OPTIONS: {},
    navigator: { geolocation: { watchPosition: (callback) => { watchCallback = callback; return 1; } } },
    requestCurrentPosition: () => new Promise((resolve) => { deliverPosition = resolve; }),
    applyCurrentPosition: async (position, options = {}) => { if (options.flyTo) moves.push(position); },
    setLocateButtonBusy: (value) => busy.push(value),
    getPositionCoordinates: (position) => position.coordinates,
    weatherMap: { flyToLocation: (coordinates) => moves.push(coordinates) }
  };
  runInNewContext(app.slice(app.indexOf("  async function locateCurrentPosition()"),
    app.indexOf("  async function applyCurrentPosition(")), locationContext);
  const startup = locationContext.startLocationWatchOnLaunch();
  const manual = manualLocate ? locationContext.locateCurrentPosition() : null;
  const position = { coordinates: [139, 35] };
  deliverPosition(position);
  await Promise.all([startup, manual]);
  assert.equal(moves.length, manualLocate ? 1 : 0);
  assert.deepEqual(busy, manualLocate ? [true, false] : []);
  watchCallback(position);
  assert.equal(moves.length, manualLocate ? 1 : 0, "watch updates must not move the camera");
}

assert.match(weatherMap, /registerWorldTileProtocol\(maplibregl\)/);
assert.match(weatherMap, /"world-land": createWorldSource\(\)/);
assert.doesNotMatch(weatherMap, /import\("\.\/data\/worldLandGeoJson\.js"\)/, "full world geometry must not be decoded on the UI thread");
assert.doesNotMatch(weatherMap, /source: "world-countries"/);
assert.doesNotMatch(weatherMap, /\bglyphs\s*:/);
assert.match(weatherMap, /localIdeographFontFamily:/);
assert.match(weatherMap, /\[MUNICIPALITY_SOURCE_ID\]: createMunicipalitySource\(\)/);
assert.match(await readFile(new URL("../src/map/baseMapTiles.js", import.meta.url), "utf8"), /data: versionMapGeometryUrl\(JMA_ENDPOINTS\.warningMunicipalitiesMap, "municipalities"\)/);
assert.match(weatherMap, /data: versionMapGeometryUrl\(JMA_ENDPOINTS\.prefecturesMap, "prefectures"\)/);

assert.match(main, /navigator\.serviceWorker\.register\("\/sw\.js", \{ updateViaCache: "none" \}\)/);
assert.doesNotMatch(main, /window\.location\.reload\(\)/, "worker activation must preserve the running document");
assert.match(main, /registration\.update\(\)\.catch/);
assert.match(serviceWorker, /request\.mode === "navigate"[\s\S]*?url\.pathname === "\/" \|\| url\.pathname === "\/index\.html"/);
assert.match(serviceWorker, /url\.pathname\.startsWith\("\/assets\/"\)/);
assert.match(headers, /Content-Security-Policy:/);
assert.match(headers, /\/sw\.js[\s\S]*?Cache-Control: no-cache, no-store, must-revalidate[\s\S]*?Service-Worker-Allowed: \//);
assert.match(headers, /\/site\.webmanifest[\s\S]*?Cache-Control: max-age=0, must-revalidate/);
assert.match(headers, /\/data\/\*[\s\S]*?max-age=0, must-revalidate/);

console.log("Initial map loading gates: OK");
