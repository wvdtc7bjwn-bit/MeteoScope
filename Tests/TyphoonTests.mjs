import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import {
  formatTyphoonSummaryName,
  formatTyphoonTransitionStatus,
  getTyphoonSystemType,
  getTyphoonTransitionStatus,
  normalizeTyphoon,
  NO_TYPHOON_MESSAGE
} from "../src/jma/typhoon.js";
import {
  splitLineAtAntimeridian,
  splitPolygonRingAtAntimeridian,
  unwrapLineAtAntimeridian,
  unwrapLongitudeNear
} from "../src/map/geoLine.js";
import {
  parseTyphoonRadarTime,
  selectTyphoonRadarFrame
} from "../src/typhoonRadarOverlay.js";
import {
  buildStormWarningAreaClosedPaths,
  buildStormWarningAreaFeatures,
  buildStormWarningAreaLineSegments,
  destinationPoint
} from "../src/typhoonGeometry.js";

assert.equal(formatTyphoonSummaryName("台風第15号 (チャンホン)"), "台風15号");
assert.equal(formatTyphoonSummaryName("台風第15号（チャンホン）"), "台風15号");
assert.equal(formatTyphoonSummaryName("台風第99号"), "台風99号");
assert.equal(formatTyphoonSummaryName("台風99号"), "台風99号");
assert.equal(formatTyphoonSummaryName("熱帯低気圧b"), "熱帯低気圧b");

const warningAreaSegments = buildStormWarningAreaLineSegments({
  arc: [{ center: [130, 20], radius: 100, start: 350, end: 10 }],
  line: [[[130, 20], [131, 21]]]
});
assert.equal(warningAreaSegments.length, 2);
assert.ok(warningAreaSegments[0].length >= 9);
assert.deepEqual(warningAreaSegments[1], [[130, 20], [131, 21]]);
assert.ok(warningAreaSegments[0].every((point) => (
  point.length === 2 && point.every(Number.isFinite)
)));
const datelineWarningSegments = splitLineAtAntimeridian([
  [170, 20], [179, 20], [-179, 20], [-170, 20]
]);
assert.equal(datelineWarningSegments.length, 2, "日付変更線をまたぐ暴風警戒域の線を左右に分割する");
assert.ok(datelineWarningSegments.every((segment) => segment.every((point, index) => (
  index === 0 || Math.abs(point[0] - segment[index - 1][0]) <= 180
))), "分割後の線に地図を横断する経度ジャンプが残らない");
const unwrappedDatelineTrack = unwrapLineAtAntimeridian([
  [170, 20], [179, 20], [-179, 20], [-170, 20]
]);
assert.deepEqual(unwrappedDatelineTrack.map(([longitude]) => longitude), [170, 179, 181, 190],
  "日付変更線をまたぐ経路・円中心列は短い側へ連続化する");
assert.equal(unwrapLongitudeNear(-179, 181), 181,
  "日付変更線東側の円中心に対して西側表記の端点を同じ経度コピーにそろえる");
assert.equal(unwrapLongitudeNear(179, -181), -181,
  "日付変更線西側の円中心に対して東側表記の端点を同じ経度コピーにそろえる");
assert.ok(unwrappedDatelineTrack.every((point, index) => (
  index === 0 || Math.abs(point[0] - unwrappedDatelineTrack[index - 1][0]) <= 180
)));
const closedDatelineRing = unwrapLineAtAntimeridian([
  [179, 10], [-179, 10], [-179, 12], [179, 12], [179, 10]
]);
assert.deepEqual(closedDatelineRing[0], closedDatelineRing.at(-1), "日付変更線をまたぐ輪郭を閉じたまま連続化する");
const unwrappedInputSegments = splitLineAtAntimeridian([
  [179, 10], [181, 10], [185, 12]
]);
assert.equal(unwrappedInputSegments.length, 2, "連続化済みの経度が180度を越える線も地図端で分割する");
assert.ok(unwrappedInputSegments.flat().every(([longitude]) => Math.abs(longitude) <= 180));
const datelineCirclePolygons = splitPolygonRingAtAntimeridian([
  [179, 10], [181, 10], [181, 12], [179, 12], [179, 10]
]);
assert.equal(datelineCirclePolygons.length, 2, "日付変更線をまたぐ強風域・暴風域のポリゴンを両側に切り分ける");
assert.ok(datelineCirclePolygons.every((ring) => (
  ring.length >= 4
  && ring.every(([longitude, latitude]) => Math.abs(longitude) <= 180 && Number.isFinite(latitude))
  && JSON.stringify(ring[0]) === JSON.stringify(ring.at(-1))
)));
assert.ok(datelineCirclePolygons.every((ring) => ring.some(([longitude]) => Math.abs(longitude) === 180)),
  "分割した両方の円ポリゴンを日付変更線上で閉じる");
const westernDatelinePolygons = splitPolygonRingAtAntimeridian([
  [-181, 14], [-179, 14], [-179, 16], [-181, 16], [-181, 14]
]);
assert.equal(westernDatelinePolygons.length, 2, "西経側から日付変更線を越える円ポリゴンも分割する");
assert.ok(westernDatelinePolygons.every((ring) => ring.every(([longitude]) => Math.abs(longitude) <= 180)));
const jmaWarningAreaPaths = buildStormWarningAreaClosedPaths({
  arc: [
    { center: [144.4, 25.1], radius: 111.12, start: 20.7, end: 164.95 },
    { center: [142, 25.2], radius: 185.2, start: 164.95, end: 213.21 },
    { center: [140.5, 26.4], radius: 212.98, start: 0, end: 50.26 },
    { center: [140.5, 26.4], radius: 212.98, start: 213.21, end: 360 }
  ],
  line: [
    [[142.48, 23.59], [144.69, 24.14]],
    [[144.79, 26.04], [143.11, 26.61]],
    [[139.33, 24.8], [140.99, 23.81]],
    [[143.11, 26.61], [142.14, 27.63]]
  ]
});
assert.equal(jmaWarningAreaPaths.length, 1);
assert.ok(jmaWarningAreaPaths[0].length > 40);
assert.deepEqual(jmaWarningAreaPaths[0][0], jmaWarningAreaPaths[0].at(-1));
const roundedEndpointWarningPath = buildStormWarningAreaClosedPaths({
  line: [
    [[140, 30], [141, 30]],
    [[141.18, 30], [141.18, 31]],
    [[141.18, 31.18], [140, 31.18]],
    [[140, 31], [140, 30.18]]
  ]
});
assert.equal(roundedEndpointWarningPath.length, 1);
assert.deepEqual(roundedEndpointWarningPath[0][0], roundedEndpointWarningPath[0].at(-1));
const widelyRoundedJmaWarningPath = buildStormWarningAreaClosedPaths({
  line: [
    [[140, 30], [141, 30]],
    [[141.36, 30], [141.36, 31]],
    [[141.36, 31.36], [140, 31.36]],
    [[140, 31], [140, 30.36]]
  ]
});
assert.equal(widelyRoundedJmaWarningPath.length, 1);
assert.deepEqual(widelyRoundedJmaWarningPath[0][0], widelyRoundedJmaWarningPath[0].at(-1));
assert.equal(buildStormWarningAreaClosedPaths({
  line: [
    [[140, 30], [141, 30]],
    [[141.18, 30], [141.18, 31]],
    [[141.18, 31.18], [140, 31.18]],
    [[140, 31], [140, 30.18]]
  ]
}, 8).length, 0);
assert.equal(buildStormWarningAreaClosedPaths({
  line: [
    [[130, 20], [131, 20]],
    [[132, 20], [133, 20]]
  ]
}).length, 0);
const arcEndpoint = destinationPoint([140, 30], 180, 115);
const distanceKm = (first, second) => {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const dLat = toRadians(second[1] - first[1]);
  const dLon = toRadians(second[0] - first[0]);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(first[1])) * Math.cos(toRadians(second[1])) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
const buildWideGapWarningShape = (tangentBearing, gapKm = 53.5) => {
  const start = destinationPoint(arcEndpoint, gapKm, tangentBearing);
  const end = destinationPoint(start, 100, tangentBearing);
  const arcStart = destinationPoint([140, 30], 180, 20);
  return {
    arc: [{ center: [140, 30], radius: 180, start: 20, end: 115 }],
    line: [[start, end], [end, arcStart]]
  };
};
const warningShapeOverClosureTolerance = buildWideGapWarningShape(180);
const actualArcEndpoint = destinationPoint([140, 30], 180, 115);
assert.ok(Math.abs(distanceKm(actualArcEndpoint, warningShapeOverClosureTolerance.line[0][0]) - 53.5) < 1e-8);
const closedTangentWarningPath = buildStormWarningAreaClosedPaths(warningShapeOverClosureTolerance);
assert.equal(closedTangentWarningPath.length, 1, "53.5 kmの円弧・接線端点ずれを接線方向の一致で安全に閉じる");
assert.deepEqual(closedTangentWarningPath[0][0], closedTangentWarningPath[0].at(-1));
const warningShapeAtExtendedTangentTolerance = buildWideGapWarningShape(180, 80);
const extendedTangentWarningPath = buildStormWarningAreaClosedPaths(warningShapeAtExtendedTangentTolerance);
assert.equal(extendedTangentWarningPath.length, 1, "端点ずれが60kmを超えても、曖昧さのない円弧・接線接続は閉じる");
assert.deepEqual(extendedTangentWarningPath[0][0], extendedTangentWarningPath[0].at(-1));
const preservedOpenOfficialSegments = buildStormWarningAreaLineSegments(warningShapeOverClosureTolerance);
assert.equal(preservedOpenOfficialSegments.length, 3, "閉鎖時も元の円弧・接線セグメント数を維持する");
assert.ok(preservedOpenOfficialSegments.every((segment) => segment.length >= 2
  && segment.every(([longitude, latitude]) => Number.isFinite(longitude) && Number.isFinite(latitude))));
assert.equal(new Set(preservedOpenOfficialSegments.map((segment) => JSON.stringify(segment))).size, 3, "公式線分を重複生成しない");
const wideGapOfficialFeatures = buildStormWarningAreaFeatures(warningShapeOverClosureTolerance, { popup: "warning" });
const wideGapOfficialLines = wideGapOfficialFeatures.filter((feature) => feature.geometry.type === "LineString");
assert.equal(wideGapOfficialLines.length, 1, "正常に接続できる公式境界は重ねず1本の連続線で描く");
assert.equal(wideGapOfficialFeatures.filter((feature) => feature.geometry.type === "Polygon").length, 1);
assert.deepEqual(wideGapOfficialLines[0].geometry.coordinates[0], wideGapOfficialLines[0].geometry.coordinates.at(-1));
assert.ok(wideGapOfficialLines
  .every((feature) => feature.properties.typhoonShape === "warningArea"));
const unrelatedWideJoin = buildWideGapWarningShape(0);
assert.equal(buildStormWarningAreaClosedPaths(unrelatedWideJoin).length, 0, "端点間が53.5 kmでも接線方向の不一致を接続しない");
assert.equal(buildStormWarningAreaFeatures(unrelatedWideJoin).filter((feature) => feature.geometry.type === "LineString").length, 3,
  "安全に閉じられない場合は元の公式線分を個別に保つ");
assert.equal(buildStormWarningAreaClosedPaths(buildWideGapWarningShape(0, 80)).length, 0,
  "100 km以内でも80 km離れた接線不一致の円弧・直線は誤接続しない");
const lineToLineWideGap = {
  line: [
    [[140, 30], [141, 30]],
    [[141.55, 30], [141.55, 31]],
    [[141.55, 31], [140, 31]],
    [[140, 31], [140, 30]]
  ]
};
assert.equal(buildStormWarningAreaClosedPaths(lineToLineWideGap).length, 0, "60 km枠でも離れた直線同士を誤接続しない");
const invalidWarningShape = {
  arc: [{ center: [140, 95], radius: -1, start: Number.NaN, end: 360 }],
  line: [[[Number.NaN, 30], [140, 30]], [[140, 30]]]
};
assert.deepEqual(buildStormWarningAreaLineSegments(invalidWarningShape), []);
assert.deepEqual(buildStormWarningAreaClosedPaths(invalidWarningShape), []);
const shortTangentWarningPath = buildStormWarningAreaClosedPaths({
  line: [
    [[140, 30], [140.1, 30]],
    [[140.1, 30], [140.1, 30.1]],
    [[140.1, 30.1], [140, 30.1]],
    [[140, 30.1], [140, 30]]
  ]
});
assert.equal(shortTangentWarningPath.length, 1);
assert.deepEqual(shortTangentWarningPath[0][0], shortTangentWarningPath[0].at(-1));
assert.ok(shortTangentWarningPath[0].length >= 5);
const fullCircleWarningShape = {
  arc: [{ center: [140, 30], radius: 180, start: 0, end: 360 }],
  line: []
};
const closedOfficialFeatures = buildStormWarningAreaFeatures(fullCircleWarningShape);
assert.equal(closedOfficialFeatures.filter((feature) => feature.geometry.type === "LineString").length, 1);
assert.equal(closedOfficialFeatures.filter((feature) => feature.geometry.type === "Polygon").length, 1);
const fullCircleWarningLines = buildStormWarningAreaLineSegments(fullCircleWarningShape);
const fullCircleWarningPaths = buildStormWarningAreaClosedPaths(fullCircleWarningShape);
assert.equal(fullCircleWarningLines.length, 1);
assert.equal(fullCircleWarningPaths.length, 1);
assert.deepEqual(fullCircleWarningPaths[0][0], fullCircleWarningPaths[0].at(-1));
assert.ok(fullCircleWarningLines[0].every(([longitude, latitude]) => Number.isFinite(longitude) && Number.isFinite(latitude)));
const eastOfCenter = destinationPoint([130, 20], 100, 90);
assert.ok(eastOfCenter[0] > 130);
assert.ok(Math.abs(eastOfCenter[1] - 20) < 0.1);

assert.equal(
  parseTyphoonRadarTime("2026/08/07 09:00"),
  Date.parse("2026-08-07T00:00:00.000Z")
);
const bulletinRadarSelection = selectTyphoonRadarFrame([
  {
    validtime: "20260807000000",
    label: "2026/08/07 09:00",
    radarTileUrl: "https://example.test/observation.png",
    isForecast: false
  },
  {
    validtime: "20260807000000",
    label: "2026/08/07 09:00",
    radarTileUrl: "https://example.test/forecast.png",
    isForecast: true
  }
], "2026/08/07 09:00");
assert.equal(bulletinRadarSelection?.frame?.radarTileUrl, "https://example.test/observation.png");
assert.equal(
  selectTyphoonRadarFrame([
    {
      validtime: "20260806230000",
      radarTileUrl: "https://example.test/old.png",
      isForecast: false
    }
  ], "2026/08/07 09:00"),
  null
);

assert.equal(
  formatTyphoonTransitionStatus(getTyphoonTransitionStatus({ jp: "温帯低気圧" }), "2609"),
  "台風9号は温帯低気圧に変わりました"
);

assert.equal(
  formatTyphoonTransitionStatus(getTyphoonTransitionStatus("TD"), "2612"),
  "台風12号は熱帯低気圧に変わりました"
);

assert.equal(getTyphoonSystemType({ jp: "温帯低気圧" }), "温帯低気圧");
assert.equal(getTyphoonSystemType("TD"), "熱帯低気圧");
assert.equal(getTyphoonSystemType({ jp: "台風", en: "TS" }), "台風");
assert.equal(getTyphoonSystemType("TY"), "台風");
assert.equal(getTyphoonSystemType("category unknown"), null);

assert.equal(
  formatTyphoonTransitionStatus(getTyphoonTransitionStatus("TD"), "b"),
  null
);

const newTropicalDepression = normalizeTyphoon({
  id: "TD-b",
  typhoonNumber: "b",
  category: "TD",
  center: [130, 20]
});

assert.equal(newTropicalDepression.transitionStatus, null);

const typhoon = normalizeTyphoon({
  id: "TC2609",
  typhoonNumber: "2609",
  name: "バービー",
  category: { jp: "温帯低気圧" },
  center: [35, 140]
});

assert.equal(typhoon.transitionStatus, "台風9号は温帯低気圧に変わりました");
assert.equal(typhoon.details.size, "-");
assert.equal(typhoon.details.strength, "-");
assert.equal(typhoon.details.pressure, "-");
assert.equal(typhoon.details.maxWind, "-");
assert.equal(typhoon.details.maxGust, "-");
assert.equal(typhoon.details.direction, "-");
assert.equal(typhoon.details.speed, "-");
assert.equal(typhoon.updatedAt, "-");

const jmaNamedTyphoon = normalizeTyphoon({
  tropicalCyclone: "TC2609",
  typhoonNumber: "2609",
  forecast: [
    {
      part: "title",
      typhoonNumber: "2609",
      name: { jp: "ドルフィン", en: "DOLPHIN" },
      issue: { JST: "2026-07-31T06:00:00+09:00" }
    },
    {
      advancedHours: 0,
      center: { lat: 25, lon: 135 },
      validtime: { JST: "2026-07-31T06:00:00+09:00" }
    }
  ],
  specifications: [
    {
      advancedHours: 0,
      location: "日本のはるか東"
    }
  ]
});
assert.equal(jmaNamedTyphoon.name, "台風第9号 (ドルフィン)");
assert.equal(jmaNamedTyphoon.nameEn, "Typhoon No. 9 (DOLPHIN)");
assert.equal(jmaNamedTyphoon.details.nameEn, "Typhoon No. 9 (DOLPHIN)");
assert.equal(jmaNamedTyphoon.details.position, "日本のはるか東");

const jmaLowPressureForecast = normalizeTyphoon({
  tropicalCyclone: "TD-b",
  typhoonNumber: "b",
  category: "TD",
  forecast: [
    { part: "title", typhoonNumber: "b" },
    {
      advancedHours: 0,
      center: { lat: 20, lon: 130 },
      validtime: { JST: "2026-08-09T00:00:00+09:00" }
    },
    {
      advancedHours: 24,
      center: { lat: 22, lon: 132 },
      probabilityCircle: { radius: 150 },
      validtime: { JST: "2026-08-10T00:00:00+09:00" }
    }
  ],
  specifications: [
    { part: "title", typhoonNumber: "b", category: { jp: "熱帯低気圧", en: "TD" } },
    { advancedHours: 0, category: { jp: "熱帯低気圧", en: "TD" } },
    { advancedHours: 24, category: { jp: "台風", en: "TS" } }
  ]
});
assert.equal(jmaLowPressureForecast.name, "熱帯低気圧b");
assert.equal(jmaLowPressureForecast.details.systemType, "熱帯低気圧");
assert.equal(jmaLowPressureForecast.forecastCircles[0].details.maxWind, "-");
assert.equal(jmaLowPressureForecast.forecastCircles[0].details.maxGust, "-");
assert.equal(jmaLowPressureForecast.forecastCircles[0].details.systemType, "台風");
const jmaExtratropicalForecast = normalizeTyphoon({
  tropicalCyclone: "TC2633",
  typhoonNumber: "2627",
  forecast: [
    { part: "title", category: { jp: "台風", en: "TY" } },
    {
      advancedHours: 96,
      center: { lat: 53.9, lon: 167.8 },
      probabilityCircle: { radius: 320 },
      validtime: { JST: "2026-10-08T09:00:00+09:00" }
    }
  ],
  specifications: [
    {
      advancedHours: 96,
      category: { jp: "温帯低気圧", en: "LOW" },
      pressure: "960",
      maximumWind: { sustained: { "m/s": "35" }, gust: { "m/s": "50" } }
    }
  ]
});
assert.equal(jmaExtratropicalForecast.forecastCircles[0].details.systemType, "温帯低気圧");
assert.equal(jmaExtratropicalForecast.forecastCircles[0].details.maxWind, "35 m/s");
assert.equal(jmaExtratropicalForecast.forecastCircles[0].details.maxGust, "50 m/s");

assert.deepEqual(
  splitLineAtAntimeridian([[170, 10], [-170, 20]]),
  [
    [[170, 10], [180, 15]],
    [[-180, 15], [-170, 20]]
  ]
);

const [
  appSource,
  panelSource,
  mapSource,
  styleSource,
  indexSource
] = await Promise.all([
  Promise.all([readFile(new URL("../src/app.js", import.meta.url), "utf8"), readFile(new URL("../src/app/focusCoordinates.js", import.meta.url), "utf8")]).then((parts) => parts.join("\n")),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  Promise.all([readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"), readFile(new URL("../src/map/typhoonFeatures.js", import.meta.url), "utf8")]).then((parts) => parts.join("\n")),
  readStylesheet(new URL("../src/style.css", import.meta.url)),
  readFile(new URL("../index.html", import.meta.url), "utf8")
]);

assert.match(appSource, /function buildTyphoonFocusCoordinates\(typhoon\)[\s\S]*?typhoon\.strongWindRadius[\s\S]*?typhoon\.stormRadius[\s\S]*?stormWarningGroups[\s\S]*?collectTyphoonStormWarningShapeCoordinates/);
assert.match(mapSource, /function buildTyphoonForecastCirclePopup\(typhoon, circle\)[\s\S]*?\["種別", details\.systemType\][\s\S]*?\["最大風速", details\.maxWind\][\s\S]*?\["最大瞬間風速", details\.maxGust\]/);
assert.match(mapSource, /function buildTyphoonPopup\(typhoon, label\)[\s\S]*?const systemTypeRow = details\.systemType[\s\S]*?種別:/,
  "実況の最大風速がある熱帯低気圧でも種別を表示する");
assert.match(panelSource, /function getTyphoonStatusPresentation\(transitionStatus, systemType\)[\s\S]*?return type \? \{ label: "種別", text: type \} : null/u,
  "番号bの熱帯低気圧にも種別を表示する");
const mobileTyphoonSummaryStart = panelSource.indexOf("function buildTyphoonMobilePageMarkup");
const mobileTyphoonSummaryEnd = panelSource.indexOf("function normalizeSummaryValue", mobileTyphoonSummaryStart);
const mobileTyphoonSummarySource = panelSource.slice(mobileTyphoonSummaryStart, mobileTyphoonSummaryEnd);
assert.match(mobileTyphoonSummarySource, /if \(transitionStatus\)\s*\{\s*return `[^\n]*mobile-dock-empty-message[^\n]*localizeText\(transitionStatus\)/u);
assert.doesNotMatch(mobileTyphoonSummarySource, /systemType|種別/u,
  "要約バーには台風・熱帯低気圧の種別を表示しない");
assert.match(appSource, /function collectTyphoonFocusCircleCoordinates\(circles = \[\]\)/);
assert.match(appSource, /function collectTyphoonStormWarningShapeCoordinates\(shape\)/);
assert.match(
  mapSource,
  /const stormWarningShapeFeatures = typhoon\.stormWarningAreaShape[\s\S]*?createTyphoonStormWarningShapeFeatures\(typhoon\)[\s\S]*?if \(stormWarningShapeFeatures\.length > 0\)/
);
assert.match(
  mapSource,
  /function createTyphoonStormWarningShapeFeatures\(typhoon\)[\s\S]*?buildStormWarningAreaFeatures\(typhoon\.stormWarningAreaShape/
);
assert.match(
  mapSource,
  /return features\.flatMap\(\(feature\) => \{[\s\S]*?feature\.geometry\?\.type === "LineString"[\s\S]*?createWorldLineFeatures\(feature\.geometry\.coordinates[\s\S]*?feature\.geometry\?\.type === "Polygon"[\s\S]*?const sourceRing = feature\.geometry\.coordinates\?\.\[0\][\s\S]*?splitPolygonRingAtAntimeridian\(sourceRing\)/u,
  "台風レイヤーの線と強風域・暴風域を含む円ポリゴンを地図描画前に日付変更線で分割する");
assert.match(mapSource, /function createOuterTangentAreaFeatures\(circles, options\)[\s\S]*?unwrapTyphoonCircleSequence\(circles\)/u,
  "日付変更線をまたぐ予報域・暴風警戒域の円中心列を投影前に連続化する");
assert.match(mapSource, /function projectCircleForTangents\(circle\)[\s\S]*?unwrapLongitudeNear\(rawEdge\[0\], circle\.center\[0\]\)/u,
  "円の東端を中心と同じ経度コピーへそろえて半径の誤算を防ぐ");
assert.match(mapSource, /typhoon-wind-area-fill[\s\S]*?\["get", "typhoonShape"\], "windAreaFill"\]/u,
  "日付変更線で分割された風域ポリゴンだけを塗り、分割線を輪郭として描かない");
assert.match(mapSource, /"fill-antialias": false/u,
  "日付変更線上で隣接する風域塗りポリゴンのアンチエイリアス継ぎ目を消す");
assert.match(mapSource, /typhoon-wind-area-line[\s\S]*?\["geometry-type"\], "LineString"\][\s\S]*?\["get", "typhoonShape"\], "windAreaLine"\]/u,
  "風域の輪郭は元の円周を日付変更線で分割した実際の線分として描く");
assert.match(mapSource, /function createTyphoonFeatures\(data\)[\s\S]*?return features\.flatMap\(\(feature\) => \{[\s\S]*?createWorldLineFeatures\(feature\.geometry\.coordinates/u,
  "実況・予報経路と予報域・警戒域の境界線を日付変更線で分割する");
assert.match(indexSource, /id="map-layer-toggle-choices"[\s\S]*?id="typhoon-radar-overlay-button"/);
assert.match(styleSource, /#map-layer-toggle-choices button\[hidden\]\s*\{\s*display:\s*none !important;/);
assert.match(appSource, /function toggleTyphoonRadarOverlay\(\)/);
assert.match(appSource, /typhoonRadarOverlayStatus/);
assert.match(mapSource, /typhoonBulletinRadarVisible/);
assert.match(mapSource, /renderWorldCopies:\s*true/);
assert.match(mapSource, /type:\s*"MultiLineString"/);
assert.match(mapSource, /forecastCenter:\s*formatTyphoonForecastCenter\(circle\.center\)/);
assert.match(mapSource, /function parseTyphoonForecastCenter\(value\)/);
assert.match(mapSource, /function positionMapInfoConnector\(cardRect\)/);
assert.match(styleSource, /\.map-info-connector\s*\{/);
assert.match(panelSource, /mobile-dock-horizontal-swipe/);
assert.match(panelSource, /<section class="typhoon-analysis-panel" aria-label="台風の解析値">/);
assert.match(panelSource, /class="typhoon-analysis-primary"/);
assert.match(panelSource, /class="typhoon-analysis-classification" aria-label="台風の大きさと強さ"/);
assert.match(panelSource, /class="typhoon-analysis-classification-item is-\$\{kind\}\$\{toneClass\}"/);
assert.match(panelSource, /function getTyphoonClassificationItems\(details = \{\}\)/);
assert.match(panelSource, /\.filter\(\(\[, value\]\) => value && value !== "-"\)/);
assert.match(panelSource, /\$\{classificationMarkup\}\s*<dl class="typhoon-analysis-primary">/);
assert.match(panelSource, /const classificationItems = getTyphoonClassificationItems\(details\)/);
assert.match(panelSource, /const summaryClassificationItems = getTyphoonClassificationItems\(activeTyphoon\?\.details\)/);
assert.match(panelSource, /class="mobile-dock-typhoon-title-row"/);
assert.match(panelSource, /class="mobile-dock-typhoon-classification is-\$\{kind\}\$\{toneClass\}"/);
assert.match(panelSource, /sizeText\.includes\("超大型"\)/);
assert.match(panelSource, /sizeText\.includes\("大型"\)/);
assert.match(panelSource, /strengthText\.includes\("猛烈"\)/);
assert.match(panelSource, /strengthText\.includes\("非常に強"\)/);
assert.match(styleSource, /\.typhoon-analysis-classification-item\.is-size\.is-super-large/);
assert.match(styleSource, /\.typhoon-analysis-classification-item\.is-strength\.is-violent/);
assert.match(styleSource, /\.typhoon-analysis-classification-item\.is-strength\.is-strong/);
assert.match(styleSource, /\.mobile-dock-typhoon-classification\.is-size\.is-super-large/);
assert.match(styleSource, /\.mobile-dock-typhoon-classification\.is-strength\.is-strong/);
assert.match(styleSource, /\.mobile-dock-typhoon-classifications\s*\{[\s\S]*flex-direction:\s*row/);
assert.match(panelSource, /class="typhoon-analysis-movement"/);
assert.match(panelSource, /class="typhoon-select-count"/);
assert.match(panelSource, /class="typhoon-analysis-position"/);
assert.match(panelSource, /const positionMarkup = details\.position !== "-"/);
assert.match(panelSource, /\$\{positionMarkup\}\s*<dl class="typhoon-analysis-movement">/);
assert.match(styleSource, /\.typhoon-analysis-position\s*,\s*\.typhoon-analysis-movement/);
assert.match(styleSource, /\.typhoon-analysis-primary[\s\S]*grid-template-columns:\s*repeat\(3/);
assert.match(styleSource, /\.typhoon-analysis-classification\s*\{[\s\S]*display:\s*flex/);
assert.match(appSource, /function localizeTyphoonForDisplay/);

const mobileSummary = vm.createContext({
  getCurrentLanguage: () => "ja",
  localizeText: (text) => text,
  escapeHtml: (text) => text,
  formatTyphoonSummaryName,
  getTyphoonClassificationItems: () => [],
  buildMobileDockLoadingStatus: (text) => text,
  NO_TYPHOON_MESSAGE
});
vm.runInContext(
  panelSource.slice(panelSource.indexOf("function buildTyphoonMobileContextMarkup"), panelSource.indexOf("function buildEarthquakeMobileContextMarkup"))
    + panelSource.slice(panelSource.indexOf("function getActiveTyphoonSelection"), panelSource.indexOf("\n}", panelSource.indexOf("function getActiveTyphoonSelection")) + 2),
  mobileSummary
);
const renderSummary = mobileSummary.buildTyphoonMobileContextMarkup;
assert.match(renderSummary({}, "loading"), /気象庁[\s\S]*台風情報を読み込み中/);
assert.match(renderSummary({}, "ok"), /現在、台風情報は発表されていません/);
const twoStorms = renderSummary({
  typhoons: [
    { id: "TC2609", name: "台風第9号", details: { pressure: "980 hPa" } },
    { id: "TC2610", name: "台風第10号", details: { pressure: "970 hPa" } }
  ],
  selectedTyphoonId: "TC2610"
}, "ok");
assert.match(twoStorms, /data-typhoon-id="TC2609"[\s\S]*2\/2/);
assert.match(twoStorms, /台風10号[\s\S]*970 hPa/);
assert.doesNotMatch(twoStorms, /carousel|data-typhoon-forecast-mode|海外モデル/);

console.log("JMA typhoon compatibility tests passed.");
