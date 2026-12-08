import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";
import { formatDistributionOriginTime } from "../src/map/dateFormatters.js";
import { escapeHtmlString } from "../src/utils/html.js";
import {
  findHypocenterDateOffset,
  normalizeHypocenterDates
} from "../src/ui/hypocenterDateWheel.js";
import {
  countHypocenterCoordinates,
  getHypocenterMarkerRadius,
  groupHypocenterItemsByCoordinate,
  normalizeHypocenterMagnitude
} from "../src/domain/hypocenterDistribution.js";

const dates = [
  "2026-07-17",
  "invalid",
  "2026-07-19",
  "2026-07-17",
  "2026-07-16"
];

assert.deepEqual(
  normalizeHypocenterDates(dates),
  ["2026-07-19", "2026-07-17", "2026-07-16"],
  "日付は重複と不正値を除き、新しい順に並ぶ"
);
assert.equal(findHypocenterDateOffset(dates, "2026-07-17"), 1, "保存済み日付を正確に選ぶ");
assert.equal(findHypocenterDateOffset(dates, "2026-07-18"), 1, "欠落日は直前の保存済み日付を選ぶ");
assert.equal(findHypocenterDateOffset(dates, "2026-08-01"), 0, "未来日は最新日に丸める");
assert.equal(findHypocenterDateOffset(dates, "2025-01-01"), 2, "保存範囲より古い日は最古日に丸める");

const hypocenters = [
  { id: "latest", latitude: 32.5, longitude: 130.6, place: "試験地域", originTime: "2026-07-19T10:35:56+09:00", magnitude: 3.2, depthKm: 2 },
  { id: "older", latitude: 32.5, longitude: 130.6, place: "試験地域", originTime: "2026-07-19T08:12:45+09:00", magnitude: 4.1, depthKm: 5 },
  { id: "other", latitude: 40.7, longitude: 140.7, magnitude: 2.0 },
  { id: "invalid", latitude: null, longitude: 140.7, magnitude: 1.0 }
];
const groupedHypocenters = groupHypocenterItemsByCoordinate(hypocenters);
assert.equal(groupedHypocenters.length, 2, "同一の発表座標は地図上で1マーカーにまとめる");
assert.equal(groupedHypocenters[0].id, "latest", "重なりマーカーは最新の地震を代表表示する");
assert.equal(groupedHypocenters[0].coordinateEventCount, 2, "同一座標の地震件数を保持する");
assert.equal(groupedHypocenters[0].maximumMagnitude, 4.1, "重なりマーカーの大きさに最大Mを使う");
assert.deepEqual(groupedHypocenters[0].coordinateEvents, hypocenters.slice(0, 2).map(
  ({ place, originTime, magnitude, depthKm }) => ({ place, originTime, magnitude, depthKm })
));
assert.equal(groupedHypocenters[1].coordinateEvents, undefined);
assert.equal(countHypocenterCoordinates(groupedHypocenters), 2, "地図上の座標数を集計できる");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [appSource, distributionClientSource] = await Promise.all([
  fs.readFile(path.join(root, "src", "app.js"), "utf8"),
  fs.readFile(path.join(root, "src", "jma", "hypocenterDistribution.js"), "utf8")
]);
assert.match(
  appSource,
  /refreshEarthquakeTabData\(\{[\s\S]*refreshOpenDistribution = true[\s\S]*earthquakeDistributionRecentXmlVisible[\s\S]*refreshOpenDistribution && earthquakeView === "distribution"[\s\S]*refreshEarthquakeDistribution\(\{ force \}\)/u,
  "Web版の自動更新で震央分布も更新する"
);
assert.match(distributionClientSource, /ttlMs: options\.force \? 0/u);
assert.match(distributionClientSource, /cache: options\.force \? "no-store"/u);
assert.match(distributionClientSource, /if \(options\.force\) parameters\.set\("fresh", "1"\)/u);
assert.match(distributionClientSource, /includeRecentXml: filters\.includeRecentXml === false \? "0" : "1"/u);
const weatherMapSource = await fs.readFile(path.join(root, "src", "map", "weatherMap.js"), "utf8");
assert.match(
  weatherMapSource,
  /showCoordinateEventCount = !is3D[\s\S]*selectedSource === "jma-xml"[\s\S]*rangeMode !== true/u,
  "重複震央の件数は本日・前日の気象庁XML表示だけに限定する"
);
assert.match(weatherMapSource, /\["==", \["get", "showCoordinateEventCount"\], true\]/u);

const { buildEarthquakeMapCard } = await import("../src/map/mapDetailCard.js");
const popupContext = createContext({
  buildEarthquakeMapCard,
  escapePopup: escapeHtmlString,
  formatDistributionOriginTime,
  getHypocenterMarkerRadius,
  groupHypocenterItemsByCoordinate,
  normalizeHypocenterMagnitude,
  getEarthquakeMapView: () => "distribution",
  createTideStationFeatures: () => [],
  getHypocenterDepthColor: () => ""
});
for (const name of ["createEarthquakeFeatures", "getHypocenterPopupMeasurements", "buildHypocenterDistributionPopup"]) {
  const start = weatherMapSource.indexOf(`function ${name}(`);
  runInContext(weatherMapSource.slice(start, weatherMapSource.indexOf("\nfunction ", start + 1)), popupContext);
}
const [groupMarker, singleMarker] = popupContext.createEarthquakeFeatures({ distributionItems: hypocenters });
assert.equal(groupMarker.properties.coordinateEventCount, 2);
assert.equal(groupMarker.properties.radius, getHypocenterMarkerRadius(4.1));
assert.equal(singleMarker.properties.radius, getHypocenterMarkerRadius(2));
assert.equal(singleMarker.properties.distributionCoordinateEvents, undefined);
const denseItems = Array.from({ length: 100 }, () => hypocenters[2]);
const [denseMarker, largeMarker, largerMarker, unknownMarker] = popupContext.createEarthquakeFeatures({
  distributionItems: [
    ...denseItems,
    { latitude: 35, longitude: 138, magnitude: 7.1 },
    { latitude: 36, longitude: 139, magnitude: 8.1 },
    { latitude: 37, longitude: 140, magnitude: " " }
  ],
  distribution: { selectedSource: "jma-xml" }
});
assert.equal(denseMarker.properties.radius, singleMarker.properties.radius, "件数で丸を拡大しない");
assert.equal(denseMarker.properties.coordinateEventCount, 100);
assert.equal(denseMarker.properties.showCoordinateEventCount, true);
assert.ok(largeMarker.properties.radius < largerMarker.properties.radius, "M7以上も丸の大きさを比較できる");
assert.equal(unknownMarker.properties.sortKey, -10, "欠測値をM0扱いしない");
assert.equal(groupHypocenterItemsByCoordinate([
  { ...hypocenters[0], magnitude: null },
  { ...hypocenters[0], magnitude: "-1.2" }
])[0].maximumMagnitude, -1.2, "欠測値が負のマグニチュードより優先されない");
const popup = popupContext.buildHypocenterDistributionPopup({
  place: groupMarker.properties.distributionPlace,
  coordinateEvents: JSON.parse(groupMarker.properties.distributionCoordinateEvents)
});
assert.match(popup, /同一発表座標 · 2件/u);
assert.match(popup, /2026\/07\/19 10:35:56[\s\S]*?<td>M3\.2<\/td><td>2km<\/td>/u);
assert.match(popup, /2026\/07\/19 08:12:45[\s\S]*?<td>M4\.1<\/td><td>5km<\/td>/u);
const singlePopup = popupContext.buildHypocenterDistributionPopup(hypocenters[0]);
assert.doesNotMatch(singlePopup, /<table/u);
assert.match(singlePopup, /<dd>M3\.2<\/dd>/u);

console.log("Hypocenter date wheel tests passed.");
