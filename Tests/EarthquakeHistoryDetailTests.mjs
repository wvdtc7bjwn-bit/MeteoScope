import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import {
  buildHistoricalIntensityAreaFeatures,
  normalizeEarthquakeHistoryEvent,
  normalizeEarthquakeHistoryEventId
} from "../src/jma/earthquakeHistoryDetail.js";
import {
  EARTHQUAKE_INTENSITY_LEVELS,
  getEarthquakeIntensityColor,
  getEarthquakeIntensityLabel,
  getEarthquakeIntensityRank
} from "../src/earthquakeIntensity.js";
import { buildEarthquakeMapCard } from "../src/map/mapDetailCard.js";

// Geometry bounds are reusable, but each report must get its own intensity.
let coordinateReads = 0;
const sharedGeometry = {
  type: "Polygon",
  get coordinates() {
    coordinateReads += 1;
    return [[[130, 32], [131, 32], [131, 33], [130, 33], [130, 32]]];
  }
};
const sharedAreas = { features: [{ properties: { code: "test" }, geometry: sharedGeometry }] };
const outsideStation = [{ coordinates: [140, 40], intensity: "1" }];
assert.deepEqual(buildHistoricalIntensityAreaFeatures(outsideStation, sharedAreas), []);
const readsAfterFirst = coordinateReads;
assert.deepEqual(buildHistoricalIntensityAreaFeatures(outsideStation, sharedAreas), []);
assert.equal(coordinateReads, readsAfterFirst, "unchanged geometry bounds must not be scanned again");
const high = buildHistoricalIntensityAreaFeatures([{ coordinates: [130.5, 32.5], intensity: "6+" }], sharedAreas);
const low = buildHistoricalIntensityAreaFeatures([{ coordinates: [130.5, 32.5], intensity: "1" }], sharedAreas);
assert.equal(high[0].properties.intensity, "6+");
assert.equal(low[0].properties.intensity, "1");
assert.deepEqual(buildHistoricalIntensityAreaFeatures([], sharedAreas), []);

assert.equal(normalizeEarthquakeHistoryEventId("20240101161022"), "20240101161022");
assert.equal(normalizeEarthquakeHistoryEventId("20240101161022<script>"), "");
const event = normalizeEarthquakeHistoryEvent({
  hypocenter: {
    id: "20240101161022", originTime: "2024/01/01 16:10:22.0", place: "石川県能登地方",
    lat: "37.5", lon: "137.3", depth: "16 km", magnitude: "7.6", maxIntensity: "震度７"
  },
  stations: [
    { name: "志賀町富来＊", latitude: "37.0", longitude: "136.7", code: "A01", intensity: "震度７" },
    { name: "輪島市鳳至町", latitude: "37.4", longitude: "136.9", code: "A02", intensity: "震度４" },
    { name: "七尾市本府中町", latitude: "37.0", longitude: "136.9", code: "A03", intensity: "震度６弱" },
    { name: "不正地点", latitude: "91", longitude: "136.7", code: "bad", intensity: "震度４" },
    { name: "震度なし", latitude: "37", longitude: "137", intensity: "未入電" }
  ]
}, "20240101161022");
assert.equal(event.hypocenter.magnitude, 7.6);
assert.equal(event.hypocenter.depthKm, 16);
assert.equal(event.hypocenter.maxIntensity, "7");
assert.equal(event.stations.length, 3, "無効座標・無効震度の観測点を除外");
assert.deepEqual(event.stations[0].coordinates, [136.7, 37]);
assert.equal(event.stations[0].intensity, "7");
assert.deepEqual(
  event.stations.map((station) => getEarthquakeIntensityRank(station.intensity)),
  [9, 7, 4],
  "観測点データは震度の大きい順に並ぶ"
);
const legacyScaleEvent = normalizeEarthquakeHistoryEvent({
  hypocenter: {
    id: "19950905123456", originTime: "1995/09/05 12:34:56.0", place: "旧階級の地震",
    lat: "35.0", lon: "139.0", depth: "20 km", magnitude: "6.0", maxIntensity: "震度6"
  },
  stations: [
    { name: "旧階級震度5地点", latitude: "35.1", longitude: "139.1", code: "L05", intensity: "震度５" },
    { name: "旧階級震度6地点", latitude: "35.2", longitude: "139.2", code: "L06", intensity: "震度６" }
  ]
}, "19950905123456");
assert.deepEqual(legacyScaleEvent.stations.map(({ intensity, intensityLabel }) => [intensity, intensityLabel]), [
  ["6", "震度6"], ["5", "震度5"]
], "1996年10月以前の震度5・6を捨てず、弱・強を付加せずそのまま表示する");
assert.deepEqual(legacyScaleEvent.stations.map(({ intensity }) => getEarthquakeIntensityRank(intensity)), [7, 5],
  "旧階級の震度5・6も正しい強さ順でソートできる");
assert.equal(getEarthquakeIntensityRank("5"), getEarthquakeIntensityRank("5-"),
  "旧階級震度5は区域集計上の5弱相当として色・優先順位を保つ");
assert.equal(getEarthquakeIntensityRank("6"), getEarthquakeIntensityRank("6-"),
  "旧階級震度6は区域集計上の6弱相当として色・優先順位を保つ");
assert.throws(() => normalizeEarthquakeHistoryEvent({ hypocenter: { id: "bad", lat: 0, lon: 0 } }));

const historyAreas = buildHistoricalIntensityAreaFeatures(event.stations, {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { code: "17201", name: "石川県加賀北部" }, geometry: { type: "Polygon", coordinates: [[[136.5, 36.8], [136.8, 36.8], [136.8, 37.2], [136.5, 37.2], [136.5, 36.8]]] } },
    { type: "Feature", properties: { code: "17202", name: "石川県加賀南部" }, geometry: { type: "Polygon", coordinates: [[[136.8, 36.8], [137.2, 36.8], [137.2, 37.6], [136.8, 37.6], [136.8, 36.8]]] } },
    { type: "Feature", properties: { code: "17203", name: "観測点なし" }, geometry: { type: "Polygon", coordinates: [[[138, 38], [139, 38], [139, 39], [138, 39], [138, 38]]] } }
  ]
});
assert.deepEqual(historyAreas.map((area) => [area.properties.areaCode, area.properties.intensity]), [
  ["17201", "7"], ["17202", "6-"]
], "過去地震の観測点から細分区域ごとの最大震度を求める");
assert.deepEqual(buildHistoricalIntensityAreaFeatures(event.stations, null), [], "区域境界データがないときは区域表示を作らない");

const boundaryRecoveryAreas = buildHistoricalIntensityAreaFeatures([
  { coordinates: [140.001, 36.001], intensity: "2" },
  { coordinates: [140.2, 36.2], intensity: "4" }
], {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { code: "A", name: "境界区域" }, geometry: { type: "Polygon", coordinates: [[[140, 36], [140.01, 36], [140.01, 36.01], [140, 36.01], [140, 36]]] } },
    { type: "Feature", properties: { code: "A", name: "境界区域の別ポリゴン" }, geometry: { type: "Polygon", coordinates: [[[140.02, 36], [140.03, 36], [140.03, 36.01], [140.02, 36.01], [140.02, 36]]] } }
  ]
});
assert.equal(boundaryRecoveryAreas.length, 1, "同じ区域コードの複数ポリゴンは1区域へ統合する");
assert.equal(boundaryRecoveryAreas[0].properties.intensity, "2", "ポリゴン境界から5km以内の観測点は区域最大震度に反映する");
assert.equal(boundaryRecoveryAreas[0].geometry.coordinates.length, 2, "同じ区域コードの全ポリゴン形状を保持する");

const distantStationAreas = buildHistoricalIntensityAreaFeatures([
  { coordinates: [140.2, 36.2], intensity: "4" }
], {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { code: "A" }, geometry: { type: "Polygon", coordinates: [[[140, 36], [140.01, 36], [140.01, 36.01], [140, 36.01], [140, 36]]] } }
  ]
});
assert.deepEqual(distantStationAreas, [], "5kmより遠い未割当観測点を誤って区域へ割り当てない");

const [app, map, panel, vite, style] = await Promise.all([
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  readFile(new URL("../vite.config.js", import.meta.url), "utf8"),
  readStylesheet(new URL("../src/style.css", import.meta.url))
]);
assert.match(app, /fetchEarthquakeHistoryEvent\(id, \{ signal: controller\.signal \}\)/u);
assert.match(app, /earthquake-history-select/u);
assert.match(map, /earthquakeHistoryId: String\(item\.id\)/u);
assert.match(map, /isHistoricalEarthquake: true/u);
assert.match(map, /if \(feature\?\.properties\?\.isHistoricalEarthquake === true\)[\s\S]*?hideMapInfo\("earthquake-distribution"\);[\s\S]*?return;/u);
assert.match(map, /historicalEarthquakeDetailVisible === true\)[\s\S]*?hideMapInfo\("earthquake-distribution"\)/u);
assert.match(map, /EARTHQUAKE_INTERACTIVE_LAYERS = \[[^\]]*"sample-circle", \.\.\.COASTAL_OBSERVATION_LAYERS, "sample-cross"/u);
assert.match(map, /COASTAL_OBSERVATION_LAYERS = \[[^\]]*\.\.\.TSUNAMI_OBSERVATION_LAYERS\]/u);
assert.match(map, /EARTHQUAKE_INTERACTIVE_LAYERS = \[EEW_AREA_FILL_LAYER_ID,/u,
  "EEW予想震度区域をタップして詳細を確認できる");
assert.match(map, /markerType: "earthquake-station"/u);
assert.match(map, /const EARTHQUAKE_STATION_RADIUS = 10;/u,
  "最新・過去地震の観測点マーカー半径を少し大きくする");
assert.match(map, /id: "earthquake-area-intensity-marker"[\s\S]{0,100}?maxzoom: 6\.5/u,
  "広域表示では細分区域の四角マーカーを使う");
assert.match(map, /id: "earthquake-station-intensity-marker"[\s\S]{0,100}?minzoom: 6\.5/u,
  "ズームイン開始時に各地の震度を表示する");
const areaIntensityLayer = map.slice(
  map.indexOf('id: "earthquake-area-intensity-marker"'),
  map.indexOf('id: "earthquake-station-intensity-marker"')
);
const stationIntensityLayer = map.slice(
  map.indexOf('id: "earthquake-station-intensity-marker"'),
  map.indexOf('id: "sample-wind-arrow"')
);
assert.match(areaIntensityLayer, /"icon-image": \["concat", EARTHQUAKE_AREA_INTENSITY_MARKER_IMAGE_PREFIX, \["get", "intensityKey"\]\]/u);
assert.match(stationIntensityLayer, /"icon-image": \["concat", EARTHQUAKE_STATION_INTENSITY_MARKER_IMAGE_ID/u);
const markerSizeContext = vm.createContext({});
const markerDimensions = map.match(/^const EARTHQUAKE_INTENSITY_MARKER_(?:BODY|STROKE)_PX = .*;$/gmu);
const markerSizeFunction = map.slice(map.indexOf("function earthquakeIntensityIconSize("), map.indexOf("function setupEarthquakeIntensityMarkerImages("));
vm.runInContext(`${markerDimensions.join("\n")}\n${markerSizeFunction}`, markerSizeContext);
const outlinePx = vm.runInContext("EARTHQUAKE_INTENSITY_MARKER_BODY_PX + EARTHQUAKE_INTENSITY_MARKER_STROKE_PX", markerSizeContext);
for (const [layer, expected] of [
  [areaIntensityLayer, [4, 12.390625, 7, 24.78125, 9, 34.3125, 11, 49.5625, 14, 72.4375]],
  [stationIntensityLayer, [4, 9.84375, 7, 19.6875, 9, 27.5625, 11, 39.375, 14, 59.0625]]
]) {
  const sizeExpression = vm.runInContext(layer.match(/"icon-size": (.*),/u)[1], markerSizeContext);
  assert.equal(JSON.stringify(sizeExpression.slice(0, 3)), '["interpolate",["linear"],["zoom"]]');
  const visibleWidths = Array.from(sizeExpression.slice(3), (value, index) =>
    index % 2 ? Number((value * outlinePx).toFixed(6)) : value);
  assert.deepEqual(visibleWidths, expected, "visible marker sizes, including their outline, match MeteoQuake");
}
for (const layer of [areaIntensityLayer, stationIntensityLayer]) {
  assert.match(layer, /"icon-allow-overlap": true/u);
  assert.match(layer, /"icon-ignore-placement": true/u);
  assert.match(layer, /"symbol-sort-key": \["coalesce", \["get", "sortKey"\], 0\]/u);
  assert.doesNotMatch(layer, /"text-field"/u, "震度の数字をアイコンと一緒に描き、手前のマーカーが奥の数字を覆う");
}
assert.match(map, /const label = formatEarthquakeIntensityMarkerText\(level\.value\)/u);
assert.match(map, /context\.strokeText\(label, center, center, 48\);\s*context\.fillText\(label, center, center, 48\)/u);
assert.match(map, /eventDetail\.event\?\.intensityAreaFeatures/u);
assert.match(map, /const historicalAreaMarkers = createEarthquakeAreaIntensityMarkers/u);
assert.match(map, /"text-color": "#e3342f"/u);
assert.match(map, /buildHistoricalEarthquakeStationPopup/u);
assert.doesNotMatch(panel, /buildHistoricalEarthquakeDetailMarkup/u);
assert.match(panel, /選択した過去地震の要約/u);
assert.match(panel, /earthquake-history-summary-back/u);
assert.match(panel, /formatMobileEarthquakeTime\(liveHypocenter\?\.originTime \|\| selected\.originTime, true\)/u,
  "過去地震の要約バーには発生年を含む日時を表示する");
assert.match(vite, /localEarthquakeHistoryEventApi\(\)/u);
assert.match(vite, /handleEarthquakeHistoryEventRequest/u);

const mapContext = vm.createContext({
  getEarthquakeMapView: (data) => data.earthquakeMapView ?? "history",
  getEarthquakeIntensityColor, getEarthquakeIntensityLabel, getEarthquakeIntensityRank,
  EARTHQUAKE_INTENSITY_LEVELS,
  buildEarthquakeMapCard, localizeText: (text) => text,
  createTideStationFeatures: () => [], createEarthquakeCoordinateRange: () => null,
  buildEarthquakePopup: () => "", buildHistoricalEarthquakePopup: () => ""
});
vm.runInContext(map.slice(map.indexOf("function createEarthquakeFeatures("), map.indexOf("function getEarthquakeMapView(")), mapContext);
vm.runInContext(map.slice(map.indexOf("function buildEarthquakeAreaPopup("), map.indexOf("function createTyphoonFeatures(")), mapContext);
const archiveEvent = { id: "first", longitude: 159, latitude: 53, magnitude: 6.8, maxIntensity: "1" };
const history = {
  earthquakeArchiveItems: [archiveEvent, { ...archiveEvent, id: "other" }],
  selectedHistoricalEarthquakeId: archiveEvent.id
};
const [first, other] = mapContext.createEarthquakeFeatures(history);
assert.equal(first.properties.markerType, "hypocenter-distribution");
for (const property of ["radius", "strokeWidth", "opacity", "sortKey"]) {
  assert.equal(first.properties[property], other.properties[property], "the preselected list result uses the same marker style as matching events");
}
const [opened] = mapContext.createEarthquakeFeatures({ ...history, historicalEarthquakeDetailVisible: true });
assert.equal(opened.properties.markerType, "cross", "the detail view still marks the selected epicenter with a cross");

const areaFeature = {
  type: "Feature", geometry: sharedGeometry,
  properties: { areaName: "福島県浜通り", prefecture: "福島県", intensity: "5-", popup: "<strong>旧カード</strong><br>震度5弱" }
};
const latestAreaCards = mapContext.createEarthquakeFeatures({
  earthquakeMapView: "recent", selectedEarthquake: { intensityAreaFeatures: [areaFeature] }
});
const historicalAreaCards = mapContext.createEarthquakeFeatures({
  historicalEarthquakeDetailVisible: true, selectedHistoricalEarthquakeId: "first",
  selectedHistoricalEarthquakeDetail: { id: "first", status: "ok", event: { intensityAreaFeatures: [areaFeature] } }
});
assert.equal(latestAreaCards.length, 2);
assert.equal(historicalAreaCards.length, 2);
for (const features of [latestAreaCards, historicalAreaCards]) {
  const marker = features.find(({ properties }) => properties.markerType === "earthquake-area-intensity");
  assert.equal(marker.properties.intensityKey, "5-");
  assert.equal(marker.properties.sortKey, getEarthquakeIntensityRank("5-"));
}
for (const { properties } of [...latestAreaCards, ...historicalAreaCards]) {
  assert.match(properties.popup, /class="map-detail-card earthquake-map-popup"/u);
  assert.match(properties.popup, /福島県浜通り<\/h3>[\s\S]*?>福島県<\/p>[\s\S]*?<dt>最大震度<\/dt><dd>5弱<\/dd>/u);
  assert.doesNotMatch(properties.popup, /旧カード/u);
}
console.log("Earthquake history detail tests passed.");
