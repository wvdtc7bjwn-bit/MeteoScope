import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import {
  formatTyphoonSummaryName,
  formatTyphoonTransitionStatus,
  getTyphoonSystemType,
  getTyphoonTransitionStatus,
  normalizeTyphoon
} from "../src/jma/typhoon.js";
import {
  buildEnsembleMeanSystem,
  buildWorldTyphoonTimeline,
  formatWorldTyphoonSystemLabel,
  getWorldTyphoonModel,
  isWorldTyphoonControlMember,
  selectWorldTyphoonForecastPosition,
  selectWorldTyphoonForecastPositions,
  selectWorldTyphoonGenesisSystems,
  selectWorldTyphoonSystem
} from "../src/worldTyphoon.js";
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

const worldTyphoonModelColors = [
  "ecmwf",
  "ifs-hres",
  "aifs-ens",
  "aifs-single",
  "gefs",
  "gefs-mean"
].map((modelId) => getWorldTyphoonModel(modelId).color);
assert.equal(new Set(worldTyphoonModelColors).size, worldTyphoonModelColors.length);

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

const selectedWorldSystem = selectWorldTyphoonSystem({
  systems: [
    { id: "far", name: "FAR", kind: "named", memberCount: 51, observedCenter: [-60, 20] },
    { id: "near", name: "NEAR", kind: "named", memberCount: 51, observedCenter: [141, 34] }
  ]
}, { center: [140, 35] });
assert.equal(selectedWorldSystem?.id, "near");

const selectedGenesisSystems = selectWorldTyphoonGenesisSystems({
  systems: [
    {
      id: "candidate-short",
      kind: "genesis",
      memberCount: 20,
      observedCenter: [132, 12],
      members: [{ points: [{ stepHours: 24 }] }]
    },
    {
      id: "candidate-strong",
      kind: "genesis",
      memberCount: 35,
      observedCenter: [140, 15],
      members: [{ points: [{ stepHours: 72 }] }]
    },
    {
      id: "below-threshold",
      kind: "genesis",
      memberCount: 19,
      observedCenter: [145, 18],
      members: [{ points: [{ stepHours: 96 }] }]
    },
    { id: "named-system", kind: "named", memberCount: 51, observedCenter: [141, 34] }
  ]
});
assert.deepEqual(
  selectedGenesisSystems.map((system) => system.id),
  ["candidate-strong", "candidate-short"]
);
assert.equal(getWorldTyphoonModel("gefs").label, "NOAA/NCEP GEFS");
assert.equal(getWorldTyphoonModel("ifs-hres").label, "ECMWF IFS HRES");
assert.equal(getWorldTyphoonModel("aifs-ens").label, "ECMWF AIFS ENS");
assert.equal(getWorldTyphoonModel("aifs-single").label, "ECMWF AIFS Single");
assert.equal(getWorldTyphoonModel("gefs-mean").label, "NOAA/NCEP GEFS Ensemble Mean");
assert.equal(
  formatWorldTyphoonSystemLabel({ id: "17W", name: "CHAN-HOM" }),
  "17W · CHAN-HOM"
);
assert.equal(
  formatWorldTyphoonSystemLabel({ id: "70W", name: "70W" }),
  "70W"
);
const meanSystem = buildEnsembleMeanSystem({
  id: "mean-test",
  memberCount: 2,
  members: [
    { points: [
      { coordinates: [179, 10], stepHours: 0, pressureHpa: 1000, windMs: 10 },
      { coordinates: [178, 12], stepHours: 6, pressureHpa: 990, windMs: 15 }
    ] },
    { points: [
      { coordinates: [-179, 12], stepHours: 0, pressureHpa: 998, windMs: 12 },
      { coordinates: [-178, 14], stepHours: 6, pressureHpa: 988, windMs: 17 }
    ] }
  ]
});
assert.equal(Math.abs(meanSystem.observedCenter[0]), 180);
assert.deepEqual(meanSystem.controlPoints.map((point) => point.coordinates[1]), [11, 13]);
assert.deepEqual(meanSystem.controlPoints.map((point) => point.pressureHpa), [999, 989]);
const timelineSystem = {
  forecastBaseTime: "2026-07-25T00:00:00.000Z",
  controlPoints: [
    { coordinates: [140, 20], stepHours: 0, pressureHpa: 1000, windMs: 12 },
    { coordinates: [142, 22], stepHours: 6, pressureHpa: 992, windMs: 18 }
  ]
};
assert.deepEqual(
  buildWorldTyphoonTimeline([{ timelineSystems: [timelineSystem] }]),
  ["2026-07-25T00:00:00.000Z", "2026-07-25T06:00:00.000Z"]
);
assert.deepEqual(
  selectWorldTyphoonForecastPosition(timelineSystem, "2026-07-25T06:00:00.000Z"),
  {
    coordinates: [142, 22],
    stepHours: 6,
    pressureHpa: 992,
    windMs: 18,
    validTime: "2026-07-25T06:00:00.000Z"
  }
);
assert.equal(selectWorldTyphoonForecastPosition(timelineSystem, "2026-07-25T03:00:00.000Z"), null);
assert.equal(
  selectWorldTyphoonForecastPosition(timelineSystem, "2026-07-25T12:00:00.000Z"),
  null
);
const ensemblePositions = selectWorldTyphoonForecastPositions({
  ...timelineSystem,
  members: [
    { id: 0, points: timelineSystem.controlPoints },
    { id: 1, points: [
      { coordinates: [140.5, 20.5], stepHours: 0 },
      { coordinates: [142.5, 22.5], stepHours: 6 }
    ] },
    { id: 2, points: [
      { coordinates: [139.5, 19.5], stepHours: 0 },
      { coordinates: [141.5, 21.5], stepHours: 6 }
    ] }
  ]
}, "2026-07-25T06:00:00.000Z");
assert.equal(ensemblePositions.length, 3);
assert.deepEqual(
  ensemblePositions.map(({ trackType, memberId }) => [trackType, memberId]),
  [["control", 0], ["member", 1], ["member", 2]]
);
assert.deepEqual(
  ensemblePositions.map(({ memberIndex }) => memberIndex),
  [null, 1, 2]
);
assert.deepEqual(
  ensemblePositions.map(({ position }) => position.coordinates),
  [[142, 22], [142.5, 22.5], [141.5, 21.5]]
);
const nonZeroControlSystem = {
  forecastBaseTime: "2026-07-25T00:00:00.000Z",
  controlPoints: timelineSystem.controlPoints,
  controlCoordinates: timelineSystem.controlPoints.map((point) => point.coordinates),
  members: [
    {
      id: 1,
      points: timelineSystem.controlPoints,
      coordinates: timelineSystem.controlPoints.map((point) => point.coordinates)
    },
    {
      id: 2,
      points: [
        { coordinates: [140.5, 20.5], stepHours: 0 },
        { coordinates: [142.5, 22.5], stepHours: 6 }
      ],
      coordinates: [[140.5, 20.5], [142.5, 22.5]]
    }
  ]
};
assert.equal(isWorldTyphoonControlMember(nonZeroControlSystem, nonZeroControlSystem.members[0]), true);
assert.equal(isWorldTyphoonControlMember(nonZeroControlSystem, nonZeroControlSystem.members[1]), false);
assert.deepEqual(
  selectWorldTyphoonForecastPositions(nonZeroControlSystem, "2026-07-25T06:00:00.000Z")
    .map(({ trackType, memberId }) => [trackType, memberId]),
  [["control", 0], ["member", 2]]
);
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
  targetModalSource,
  indexSource,
  worldSource,
  configSource,
  workflowSource,
  noaaScriptSource,
  ledgerSource
] = await Promise.all([
  Promise.all([readFile(new URL("../src/app.js", import.meta.url), "utf8"), readFile(new URL("../src/app/focusCoordinates.js", import.meta.url), "utf8")]).then((parts) => parts.join("\n")),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  Promise.all([readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"), readFile(new URL("../src/map/typhoonFeatures.js", import.meta.url), "utf8")]).then((parts) => parts.join("\n")),
  readStylesheet(new URL("../src/style.css", import.meta.url)),
  readFile(new URL("../src/ui/worldTyphoonTargetModal.js", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/worldTyphoon.js", import.meta.url), "utf8"),
  readFile(new URL("../src/config.js", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/world-typhoon-data.yml", import.meta.url), "utf8"),
  readFile(new URL("../scripts/update-noaa-gefs-tropical-cyclones.py", import.meta.url), "utf8"),
  readFile(new URL("../DATA_SOURCES.md", import.meta.url), "utf8")
]);

const genesisSystem = { ...timelineSystem, id: "70W", name: "70W", kind: "genesis" };
const namedSystem = { ...timelineSystem, id: "17W", name: "CHAN-HOM", kind: "named" };
const worldTrackContext = vm.createContext({
  activeTyphoonForecastMode: "world",
  activeTyphoonId: "",
  activeWorldTyphoonForecastTime: "2026-07-25T06:00:00.000Z",
  activeWorldTyphoonTargetKeys: [],
  activeWorldTyphoonModels: { ecmwf: true },
  worldTyphoonModelIds: ["ecmwf"],
  worldTyphoonForecasts: { ecmwf: { status: "ok", data: { systems: [genesisSystem, namedSystem] } } },
  buildTyphoonRadarOverlayState: () => ({ visible: false }),
  buildWorldTyphoonTimeline,
  formatWorldTyphoonSystemLabel,
  getWorldTyphoonModel,
  selectWorldTyphoonForecastPositions,
  selectWorldTyphoonSystem
});
vm.runInContext(appSource.slice(
  appSource.indexOf("  function buildTyphoonDisplayData("),
  appSource.indexOf("  function buildEarthquakeDisplayData(")
), worldTrackContext);
const [worldTrackLayer] = worldTrackContext.buildTyphoonDisplayData().worldForecastLayers;
assert.deepEqual(Array.from(worldTrackLayer.forecastPositions, ({ system, position }) => [system.id, position.coordinates]),
  [["70W", [142, 22]], ["17W", [142, 22]]], "named storms and development candidates both get a marker at the selected forecast time");
worldTrackContext.activeWorldTyphoonForecastTime = "2026-07-25T03:00:00.000Z";
const [worldTrackGap] = worldTrackContext.buildTyphoonDisplayData({}, { interpolateWorldTime: true }).worldForecastLayers;
assert.equal(worldTrackGap.forecastPositions.length, 0, "missing forecast times do not create markers");

assert.match(appSource, /setupTyphoonForecastModeControls/);
assert.match(panelSource, /\["jma", isEnglish \? "JMA" : "気象庁"\]/);
assert.match(panelSource, /\["world", isEnglish \? "Global models" : "海外モデル"\]/);
assert.match(panelSource, /mobile-dock-typhoon-dots/);
assert.match(panelSource, /data-world-typhoon-model-toggle=/);
assert.match(panelSource, /--world-model-color:/);
assert.match(panelSource, /data-world-typhoon-time-slider/);
assert.match(panelSource, /海外モデル資料の予報時刻/);
assert.match(panelSource, /interpolateWeatherTimelineTime/);
assert.match(panelSource, /選択時刻の予想位置/);
assert.match(panelSource, /基準メンバーの進路/);
assert.match(panelSource, /各予想メンバーの進路/);
assert.match(panelSource, /線と点の色は各モデルボタンの色に対応します/);
assert.match(styleSource, /grid-template-columns:\s*repeat\(6/);
assert.match(appSource, /activeWorldTyphoonModels/);
assert.match(configSource, /WORLD_TYPHOON_DATA_REFRESH_INTERVAL_MS\s*=\s*15\s*\*\s*60\s*\*\s*1000/);
assert.match(appSource, /WORLD_TYPHOON_DATA_REFRESH_INTERVAL_MS/);
assert.match(appSource, /function refreshActiveWorldTyphoonForecasts\(\)/);
assert.match(appSource, /if \(tab\.id === "typhoon"\) await refreshActiveWorldTyphoonForecasts\(\);/);
assert.match(appSource, /loadedAt:\s*Date\.now\(\)/);
assert.match(worldSource, /cache:\s*"no-store"/);
assert.doesNotMatch(worldSource, /import\.meta\.env\?\.DEV\s*\?\s*"\/data\/world-typhoon-forecast/);
assert.match(
  appSource,
  /function focusSelectedTyphoon\(\{ includeWorldForecast = false \} = \{\}\)[\s\S]*?if \(!includeWorldForecast\) return;[\s\S]*?buildWorldTyphoonFocusCoordinates\(displayData\)/
);
assert.match(appSource, /function buildWorldTyphoonFocusCoordinates\(displayData = \{\}\)/);
assert.match(appSource, /function buildTyphoonFocusCoordinates\(typhoon\)[\s\S]*?typhoon\.strongWindRadius[\s\S]*?typhoon\.stormRadius[\s\S]*?stormWarningGroups[\s\S]*?collectTyphoonStormWarningShapeCoordinates/);
assert.match(mapSource, /function buildTyphoonForecastCirclePopup\(typhoon, circle\)[\s\S]*?\["種別", details\.systemType\][\s\S]*?\["最大風速", details\.maxWind\][\s\S]*?\["最大瞬間風速", details\.maxGust\]/);
assert.match(mapSource, /function buildTyphoonPopup\(typhoon, label\)[\s\S]*?const systemTypeRow = details\.systemType[\s\S]*?種別:/,
  "実況の最大風速がある熱帯低気圧でも種別を表示する");
assert.match(panelSource, /function getTyphoonStatusPresentation\(transitionStatus, systemType\)[\s\S]*?return type \? \{ label: "種別", text: type \} : null/u,
  "番号bの熱帯低気圧にも種別を表示する");
const mobileTyphoonSummaryStart = panelSource.indexOf("function buildTyphoonMobilePageMarkup");
const mobileTyphoonSummaryEnd = panelSource.indexOf("\r\n\r\nfunction ", mobileTyphoonSummaryStart + 1);
const mobileTyphoonSummarySource = panelSource.slice(mobileTyphoonSummaryStart, mobileTyphoonSummaryEnd);
assert.match(mobileTyphoonSummarySource, /if \(transitionStatus\)\s*\{\s*return `[^\n]*mobile-dock-empty-message[^\n]*localizeText\(transitionStatus\)/u);
assert.doesNotMatch(mobileTyphoonSummarySource, /systemType|種別/u,
  "要約バーには台風・熱帯低気圧の種別を表示しない");
assert.match(mapSource, /function updateTyphoonLayers\(mode, data\)[\s\S]*?lastTyphoonForecastMode !== nextTyphoonForecastMode[\s\S]*?hideMapInfo\("typhoon"\)/,
  "気象庁と海外モデル資料を切り替えたとき、前モードの地図カードを閉じる");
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
assert.match(appSource, /hasSelectedTargets[\s\S]*?primarySystemId[\s\S]*?layer\.forecastPositions/);
assert.doesNotMatch(appSource, /getWorldTyphoonFocusCoordinates/);
assert.match(appSource, /updateWorldTyphoonForecastPositions/);
assert.match(appSource, /interpolateWorldTime:\s*true/);
assert.match(appSource, /forecastPositions:/);
assert.match(appSource, /systems:\s*forecastState\.data\?\.systems\s*\?\?\s*\[\]/);
assert.match(appSource, /const worldForecastTargets = worldForecastModelStates/);
assert.match(appSource, /selectedWorldForecastTargetKeys:\s*activeWorldTyphoonTargetKeys/);
assert.match(appSource, /timelineSystems:\s*systems/);
assert.match(appSource, /selectedWorldForecastTargetKeys\.has\(`/);
assert.match(targetModalSource, /selectedKeys:\s*\[\]/);
assert.match(targetModalSource, /selectedKeys\.includes\(option\.key\)/);
assert.match(targetModalSource, /data-world-typhoon-target-key/);
assert.match(targetModalSource, /\"対象選択\"/);
assert.match(targetModalSource, /\"海外モデル資料\"/);
assert.match(targetModalSource, /\"すべての対象を表示\"/);
assert.doesNotMatch(targetModalSource, /縺|繧|蜷|蟇|雎|譛|鬚|莠|逋|蜿/);
assert.match(indexSource, /id="world-typhoon-target-button"/);
assert.match(indexSource, /id="typhoon-radar-overlay-button"/);
assert.match(indexSource, /id="world-typhoon-target-modal"/);
assert.match(styleSource, /\.map-world-typhoon-target-button/);
assert.match(indexSource, /id="map-layer-toggle-choices"[\s\S]*?id="typhoon-radar-overlay-button"/);
assert.match(styleSource, /#map-layer-toggle-choices button\[hidden\]\s*\{\s*display:\s*none !important;/);
assert.match(appSource, /function toggleTyphoonRadarOverlay\(\)/);
assert.match(appSource, /typhoonRadarOverlayStatus/);
assert.match(mapSource, /typhoonBulletinRadarVisible/);
assert.match(mapSource, /worldForecastLayers/);
assert.match(mapSource, /WORLD_TYPHOON_MODELS/);
assert.match(mapSource, /renderWorldCopies:\s*true/);
assert.match(mapSource, /systems\.flatMap\(\(system\)\s*=>\s*createWorldTyphoonFeatures/);
assert.doesNotMatch(mapSource, /candidate\.members\s*\?\?\s*\[\]\)\.slice\(0,\s*3\)/);
assert.match(mapSource, /type:\s*"MultiLineString"/);
assert.match(mapSource, /forecastCenter:\s*formatTyphoonForecastCenter\(circle\.center\)/);
assert.match(mapSource, /function parseTyphoonForecastCenter\(value\)/);
assert.match(mapSource, /function positionMapInfoConnector\(cardRect\)/);
assert.match(styleSource, /\.map-info-connector\s*\{/);
assert.match(panelSource, /mobile-dock-horizontal-swipe/);
assert.match(panelSource, /地図に表示/);
assert.match(panelSource, /<dl class="typhoon-world-summary">/);
assert.doesNotMatch(panelSource, /<table class="typhoon-world-candidate-list">/);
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
assert.match(panelSource, /Forecast range/);
assert.match(
  panelSource,
  /track distributions and tropical-disturbance candidates that may develop into typhoons/
);
assert.match(panelSource, /Loading \$\{modelLabel\} forecasts/);
assert.match(appSource, /function localizeTyphoonForDisplay/);
assert.doesNotMatch(panelSource, /<aside class="typhoon-world-attribution">/);
assert.match(mapSource, /typhoon-world-ensemble/);
assert.match(mapSource, /typhoon-world-control/);
assert.doesNotMatch(mapSource, /id:\s*"typhoon-world-genesis-center"/);
assert.doesNotMatch(mapSource, /id:\s*"typhoon-world-center"/);
assert.match(mapSource, /WORLD_TYPHOON_POSITION_SOURCE_ID/);
assert.match(mapSource, /typhoon-world-forecast-member-position/);
assert.match(mapSource, /typhoon-world-forecast-position-halo/);
assert.match(mapSource, /typhoon-world-forecast-position/);
assert.match(mapSource, /typhoon-world-forecast-position-anchor/);
assert.doesNotMatch(mapSource, /typhoon-world-forecast-time-label/);
assert.match(mapSource, /markerRadius:\s*style\.positionRadius/);
assert.match(styleSource, /var\(--world-model-color/);
assert.match(mapSource, /modelId:\s*layer\.modelInfo\?\.id/);
assert.match(mapSource, /style\.palette\[paletteIndex\]/);
assert.match(mapSource, /positionRadius:\s*11/);
assert.match(mapSource, /代表進路・加工済み/);
assert.match(mapSource, /layer\.forecastPositions/);
assert.ok(
  panelSource.indexOf('if (tabId === "typhoon" && data?.worldForecastMode)')
    < panelSource.indexOf("function renderRadarControls")
);
assert.match(mapSource, /熱帯擾乱の発達候補/);
assert.doesNotMatch(appSource, /point\.stepHours\s*<=\s*120/);
assert.doesNotMatch(mapSource.slice(mapSource.indexOf("function buildWorldGenesisPopup"), mapSource.indexOf("function formatTyphoonForecastCenter")), /発生確率|genesisProbability/);
assert.match(workflowSource, /world-forecast-data/);
assert.match(workflowSource, /world-typhoon-forecast-gefs\.json/);
assert.match(workflowSource, /world-typhoon-forecast-ifs-hres\.json/);
assert.match(workflowSource, /world-typhoon-forecast-aifs-ens\.json/);
assert.match(workflowSource, /world-typhoon-forecast-aifs-single\.json/);
assert.match(noaaScriptSource, /NOAA\/NCEP Global Ensemble Forecast System/);
assert.match(ledgerSource, /Creative Commons Attribution 4\.0 International/);
assert.match(ledgerSource, /NOAA\/NCEP GEFS/);

console.log("Typhoon JMA compatibility and ECMWF/NOAA world-forecast tests passed.");
