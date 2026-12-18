import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import {
  buildHimawariTileUrl,
  fetchHimawariSatelliteFrames,
  findHimawariSwitchFrameIndex,
  HIMAWARI_AREAS,
  HIMAWARI_PRODUCTS,
  isHimawariTimestampEqualToJstTime,
  normalizeHimawariSatelliteFrames
} from "../src/jma/himawariSatellite.js";
import { findRadarObservationFrameIndexAtTime } from "../src/jma/radar.js";
import { getHimawariGlobeTileUrl, getHimawariTileCoverage, HIMAWARI_TILE_SIZE } from "../src/map/himawariGlobeTiles.js";
import { createHimawariSkyProjector } from "../src/map/himawariSky.js";

const frames = normalizeHimawariSatelliteFrames([
  { basetime: "20260918205000" },
  { basetime: "20260918210000" },
  { basetime: "20260918211000" }
]);

assert.equal(frames.length, 3);
assert.equal(buildHimawariTileUrl(frames.at(-1), "fd", "infrared"), "https://www.jma.go.jp/bosai/himawari/data/satimg/20260918211000/fd/20260918211000/B13/TBB/{z}/{x}/{y}.jpg");
assert.equal(buildHimawariTileUrl(null, "fd", "infrared"), "");
assert.equal(buildHimawariTileUrl(frames[0], "fd", "../invalid"), "");
assert.equal(buildHimawariTileUrl(frames[0], "constructor", "infrared"), "");
assert.equal(frames.at(-1)?.observedAt, "2026/09/19 06:10");
assert.equal(isHimawariTimestampEqualToJstTime("20260918211000", "2026/09/19 06:10"), true);
assert.equal(isHimawariTimestampEqualToJstTime("20260918211000", "2026/09/19 06:00"), false);
assert.equal(findRadarObservationFrameIndexAtTime([
  { validtime: "20260918210000", isForecast: false },
  { validtime: "20260918211000", isForecast: false },
  { validtime: "20260918211500", isForecast: true }
], "20260918211000"), 1);
assert.equal(findRadarObservationFrameIndexAtTime([{ validtime: "20260918211000", isForecast: true }], "20260918211000"), -1);
const japanFrame = normalizeHimawariSatelliteFrames([{ basetime: "20260918211000", validtime: "20260918211230" }])[0];
assert.equal(japanFrame.observedAt, "2026/09/19 06:12:30");
for (const [product, path] of Object.entries(HIMAWARI_PRODUCTS)) {
  assert.match(buildHimawariTileUrl(japanFrame, "jp", product), new RegExp(`20260918211000/jp/20260918211230/${path.path}/`));
}
const radarFrames = [
  { validtime: "20260918211500" },
  { validtime: "20260918211000" },
  { validtime: "20260918211200", isForecast: true },
  { validtime: "20260918210500" }
];
assert.equal(findRadarObservationFrameIndexAtTime(radarFrames, japanFrame.timestamp), -1);
assert.equal(findRadarObservationFrameIndexAtTime(radarFrames, japanFrame.timestamp, 5 * 60 * 1000), 1);
assert.equal(findRadarObservationFrameIndexAtTime(radarFrames.slice(2), japanFrame.timestamp, 5 * 60 * 1000), -1);

const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async (url) => {
    assert.match(url, /targetTimes_jp\.json$/);
    return Response.json(["20260917170000", "20260918181230", "20260918211000", japanFrame.timestamp]);
  };
  const japanFrames = await fetchHimawariSatelliteFrames("jp");
  assert.deepEqual(japanFrames.map(frame => frame.timestamp), ["20260917170000", "20260918181230", "20260918211000", japanFrame.timestamp]);
  assert.deepEqual(japanFrames.map(frame => frame.observedAt), ["2026/09/18 02:00:00", "2026/09/19 03:12:30", "2026/09/19 06:10:00", "2026/09/19 06:12:30"]);
} finally {
  globalThis.fetch = originalFetch;
}

const selectedTime = "20260918210000";
try {
  const checkedTiles = [];
  globalThis.fetch = async (url, options) => {
    checkedTiles.push([url, options.method]);
    return new Response(null, { status: 200 });
  };
  assert.equal(await findHimawariSwitchFrameIndex(frames, selectedTime, "jp", "true-color"), 1);
  assert.equal(await findHimawariSwitchFrameIndex(frames, selectedTime, "fd", "water-vapor"), 1);
  assert.deepEqual(checkedTiles, [
    ["https://www.jma.go.jp/bosai/himawari/data/satimg/20260918210000/jp/20260918210000/REP/ETC/3/7/3.jpg", "HEAD"],
    ["https://www.jma.go.jp/bosai/himawari/data/satimg/20260918210000/fd/20260918210000/B08/TBB/3/7/3.jpg", "HEAD"]
  ]);
  globalThis.fetch = async () => new Response(null, { status: 404 });
  assert.equal(await findHimawariSwitchFrameIndex(frames, selectedTime, "fd", "water-vapor"), 2);
  assert.equal(await findHimawariSwitchFrameIndex(frames, frames[2].timestamp, "fd", "water-vapor"), 1);
  assert.equal(await findHimawariSwitchFrameIndex(frames.slice(2), frames[2].timestamp, "fd", "water-vapor"), -1);
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  assert.equal(await findHimawariSwitchFrameIndex(frames, selectedTime, "jp", "true-color"), 1);
  let checkedUnlistedTime = false;
  globalThis.fetch = async () => { checkedUnlistedTime = true; };
  assert.equal(await findHimawariSwitchFrameIndex(frames, "20260918210230", "fd", "true-color"), 2);
  assert.equal(checkedUnlistedTime, false);
} finally {
  globalThis.fetch = originalFetch;
}

const [appSource, panelSource, mapSource, indexSource] = await Promise.all([
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8")
]);
assert.match(appSource, /getWeatherChartSatelliteState\(\)/);
assert.match(appSource, /"satellite"/);
assert.match(appSource, /onSatelliteSeek: index => \{ stopWeatherChartSatellitePlayback\(\); setWeatherChartSatelliteFrame\(index\); \}/);
assert.match(appSource, /Himawari satellite auto refresh failed/);
assert.match(appSource, /toggleWeatherChartSatelliteLayer/);
assert.match(appSource, /findRadarObservationFrameIndexAtTime\(radarFrames, frame\?\.timestamp, area === "jp" \? 5 \* 60 \* 1000 : 0\)/);
assert.match(panelSource, /data-mobile-weather-satellite-slider/);
assert.doesNotMatch(panelSource, /satelliteActive/);
assert.match(mapSource, /updateWeatherChartSatelliteLayer\(map, mode, data\);[\s\S]*?updateWeatherChartLayer\(map, mode, data\);/);
assert.match(mapSource, /type: "raster"[\s\S]*?tiles: \[tileUrl\]/);
assert.match(mapSource, /HIMAWARI_SATELLITE_LAYER_ID[\s\S]*?"raster-opacity": 0\.58/);
assert.match(mapSource, /weatherChartSatellite\?\.weatherChartOverlayEnabled/);
assert.match(mapSource, /satellite\?\.enabled && satellite\.weatherChartOverlayEnabled/);
assert.match(mapSource, /weatherChartSatellite\?\.enabled\s*&&[\s\S]*?weatherChartSatellite\?\.weatherChartOverlayEnabled/);
assert.doesNotMatch(indexSource, /weather-chart-satellite-toggle/);

const mapContext = vm.createContext({
  HIMAWARI_AREAS, HIMAWARI_SATELLITE_SOURCE_ID: "satellite", HIMAWARI_SATELLITE_LAYER_ID: "satellite-raster",
  getHimawariGlobeTileUrl, HIMAWARI_MIN_TILE_ZOOM: 3, HIMAWARI_TILE_SIZE, HIMAWARI_GLOBE_TILE_SIZE: 16, HIMAWARI_GLOBE_TILE_ZOOM_OFFSET: 5,
  RADAR_LAYER_PREFIX: "radar-", MUNICIPALITY_LINE_LAYER_ID: "municipality", himawariSatelliteLayerStateByMap: new WeakMap(),
  removeMapLayerAndSource(map, layer, source) { map.layers.delete(layer); map.sources.delete(source); }
});
vm.runInContext(mapSource.slice(mapSource.indexOf("function updateWeatherChartSatelliteLayer("), mapSource.indexOf("function updateWeatherChartLayer(")), mapContext);
const map = {
  layers: new Map(), sources: new Map(), getLayersOrder: () => ["radar-first", "municipality"],
  getLayer(id) { return this.layers.get(id); }, getSource(id) { return this.sources.get(id); },
  addSource(id, settings) { this.sources.set(id, { ...settings, setTiles(tiles) { this.tiles = tiles; } }); },
  addLayer(layer, before) { this.layers.set(layer.id, { ...layer, before }); },
  setLayoutProperty(id, key, value) { this.layers.get(id).layout[key] = value; }
};
const draw = (area, tileUrl) => mapContext.updateWeatherChartSatelliteLayer(map, "radar", { weatherChartSatellite: { enabled: true, area, frame: { tileUrl } } });
draw("fd", "infrared");
const globalSource = map.sources.get("satellite");
assert.equal(globalSource.maxzoom, 5);
assert.equal(map.layers.get("satellite-raster").before, "radar-first");
assert.equal(globalSource.minzoom, 3);
assert.equal(globalSource.tileSize, 16, "MapLibre 6.22 requires at least 16 pixels");
assert.match(mapSource, /const HIMAWARI_GLOBE_TILE_SIZE = 16;/);
assert.equal(globalSource.calculateTileZoom(3.5), 3, "Panning toward a pole retains JMA's lowest tile zoom");
assert.equal(globalSource.calculateTileZoom(9), 4, "Zooming in requests detail at its normal resolution");
draw("fd", "true-color");
assert.equal(map.sources.get("satellite"), globalSource);
assert.equal(globalSource.tiles[0], "true-color");
mapContext.updateWeatherChartSatelliteLayer(map, "amedas");
assert.equal(map.layers.get("satellite-raster").layout.visibility, "none");
draw("jp", "cloud-top");
assert.equal(map.sources.get("satellite").tileSize, 256);
assert.equal(map.sources.get("satellite").maxzoom, 6);
assert.equal(map.sources.get("satellite").tiles[0], "cloud-top");

assert.deepEqual(getHimawariTileCoverage(3, 3, 3), [], "Atlantic tiles are outside the observation footprint");
assert.ok(getHimawariTileCoverage(3, 7, 3).every(([, left, right]) => left === 0 && right === HIMAWARI_TILE_SIZE));
assert.ok(getHimawariTileCoverage(3, 0, 3).length > 0, "The footprint crosses the antimeridian");
const polarCoverage = getHimawariTileCoverage(3, 7, 0);
assert.ok(polarCoverage.length > 0 && polarCoverage.length < HIMAWARI_TILE_SIZE, "Polar tiles are clipped at the limb");

const cameraCalls = [];
const skyVisibility = [];
const previousView = { center: [135, 35], zoom: 5, bearing: 10, pitch: 0 };
const previousPadding = { top: 20, right: 0, bottom: 0, left: 0 };
const portraitPadding = { top: 32, bottom: 180, left: 20, right: 20 };
const landscapePadding = { top: 48, bottom: 120, left: 310, right: 20 };
let viewport = { clientWidth: 430, clientHeight: 932 };
let viewportPadding = portraitPadding;
let cameraZoom = previousView.zoom;
let cameraPadding = previousPadding;
const projectionContext = vm.createContext({
  satelliteGlobePreviousView: null,
  satelliteGlobeFitZoom: null,
  basemapTransition: null,
  initialLocationPrefetch: null,
  satelliteSky: { setVisible: visible => skyVisibility.push(visible) },
  HIMAWARI_SUBSATELLITE_POINT: [140.7, 0],
  getCameraView: () => previousView,
  fitJapanOverview() {},
  ensureWorldGeometryLoaded() {},
  waitForBasemapPaint: () => cameraCalls.push(["wait for basemap"]),
  setWorldEarthquakeMapZoom: value => cameraCalls.push(["overview zoom", value]),
  getFocusPadding: () => viewportPadding,
  clampNumber: (value, min, max) => Math.max(min, Math.min(value, max)),
  map: {
    stop() {},
    getPadding: () => cameraPadding,
    getZoom: () => cameraZoom,
    getContainer: () => viewport,
    setProjection: ({ type }) => cameraCalls.push(["projection", type]),
    jumpTo(view) {
      ({ zoom: cameraZoom, padding: cameraPadding } = view);
      cameraCalls.push(["camera", view]);
    }
  }
});
vm.runInContext(mapSource.slice(mapSource.indexOf("  function fitSatelliteGlobeViewport("), mapSource.indexOf("  function showWorldEarthquakeOverview(")), projectionContext);
projectionContext.syncSatelliteGlobe(true);
projectionContext.syncSatelliteGlobe(true);
assert.deepEqual(cameraCalls.filter(([action]) => action === "projection"), [["projection", "globe"]]);
assert.deepEqual(cameraCalls.find(([action]) => action === "camera")[1].center, [140.7, 0]);
assert.equal(cameraCalls.filter(([action]) => action === "camera").length, 1);
const portraitZoom = cameraZoom;

viewport = { clientWidth: 932, clientHeight: 430 };
viewportPadding = landscapePadding;
projectionContext.fitSatelliteGlobeViewport();
assert.equal(cameraPadding, landscapePadding);
assert.ok(cameraZoom < portraitZoom, "Fit the globe into the shorter landscape viewport");
assert.equal(cameraCalls.at(-1)[1].center, undefined, "Rotation retains the viewed coordinates");
assert.equal(cameraCalls.at(-1)[1].bearing, undefined);
const afterLandscape = cameraCalls.length;
projectionContext.fitSatelliteGlobeViewport();
assert.equal(cameraCalls.length, afterLandscape, "Repeated layout events do not move the map");

viewport = { clientWidth: 430, clientHeight: 932 };
viewportPadding = portraitPadding;
projectionContext.fitSatelliteGlobeViewport();
assert.equal(cameraZoom, portraitZoom);
cameraZoom = 2.3;
viewport = { clientWidth: 932, clientHeight: 430 };
viewportPadding = landscapePadding;
projectionContext.fitSatelliteGlobeViewport();
assert.equal(cameraZoom, 2.3, "A manual zoom survives rotation");
assert.equal(cameraPadding, landscapePadding);

projectionContext.syncSatelliteGlobe(false);
assert.equal(cameraCalls.at(-1)[0], "wait for basemap", "Wait for a paint of the restored camera, not of the globe");
assert.deepEqual(cameraCalls.slice(-4, -1).map(([action, value]) => [action, JSON.parse(JSON.stringify(value))]), [
  ["projection", "mercator"], ["overview zoom", false], ["camera", { ...previousView, padding: previousPadding }]
]);

assert.deepEqual(skyVisibility, [true, false]);

const skyView = { width: 430, height: 932, bearing: 0, pitch: 0, roll: 0, fieldOfView: 37,
  padding: { top: 0, bottom: 0, left: 0, right: 0 } };
const star = [-1, 0, 0];
const projectStar = (lng, lat = 0) => createHimawariSkyProjector({ ...skyView, center: { lng, lat } })(star);
assert.deepEqual(projectStar(0), [215, 466]);
assert.ok(projectStar(5)[0] > 215, "Rotating the globe moves the star horizontally");
assert.ok(projectStar(0, 5)[1] < 466, "Tilting the globe northward moves the star vertically");
assert.equal(projectStar(180), null, "Stars behind the viewing direction are hidden");

console.log("Himawari satellite tests passed");
