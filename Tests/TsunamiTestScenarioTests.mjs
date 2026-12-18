import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mergeRefreshedData } from "../src/app/refreshedData.js";

const {
  buildLocalTsunamiTestData,
  createLocalTsunamiTestReport,
  getLocalTsunamiTestScenario
} = await import("../src/dev/tsunamiTestScenario.js");

const areaGeoJson = JSON.parse(await readFile(
  new URL("../public/data/jma-tsunami-forecast-areas.geojson", import.meta.url),
  "utf8"
));
const stationData = JSON.parse(await readFile(
  new URL("../public/data/jma-tsunami-observation-stations.json", import.meta.url),
  "utf8"
));
const now = new Date("2026-07-24T02:30:00.000Z");
const baseData = {
  earthquakes: [{
    id: "earthquake-test",
    eventId: "20260724113000",
    hypocenterName: "房総半島南東沖"
  }],
  tsunami: null,
  tsunamiStatus: "none"
};

assert.equal(getLocalTsunamiTestScenario("?tab=earthquake&tsunamiTest=warning"), "warning");
assert.equal(getLocalTsunamiTestScenario("?tsunamiTest=noto2024"), "noto2024");
assert.equal(getLocalTsunamiTestScenario("?tsunamiTest=tohoku2011"), "tohoku2011");
assert.equal(getLocalTsunamiTestScenario("?tsunamiTest=invalid"), "");

const notoReport = createLocalTsunamiTestReport("noto2024", { now });
assert.equal(notoReport.reportTime, "2024/01/01 20:40");
assert.equal(notoReport.areas.length, 21);
assert.equal(notoReport.areas.find((area) => area.code === "360")?.level, "warning");
assert.equal(notoReport.observations.length, 14);
assert.equal(notoReport.observations.find((station) => station.stationCode === "36020")?.maxHeight, "1.2m以上");
assert.equal(notoReport.offshoreObservations.length, 0);
const notoData = buildLocalTsunamiTestData(baseData, "noto2024", areaGeoJson, stationData, { now });
assert.ok(notoData.tsunami.mapFeatures.some((feature) => feature.properties.tsunamiLevel === "warning"));
assert.equal(notoData.tsunami.mapFeatures.filter((feature) => feature.properties.tsunamiPoint).length, 14);

const tohoku = createLocalTsunamiTestReport("tohoku2011", { now });
assert.equal(tohoku.reportTime, "2011/03/11 21:35");
assert.equal(tohoku.highestLevel, "major-warning");
assert.equal(tohoku.areas.find(area => area.code === "210").level, "major-warning");
assert.equal(tohoku.areas.find(area => area.code === "610").level, "warning");
assert.equal(tohoku.areas.find(area => area.code === "230").level, "advisory");
assert.equal(tohoku.observations.length, 10);
assert.equal(tohoku.observations.find(row => row.stationName === "相馬").maxHeight, "9.3m");
assert.equal(tohoku.observations.find(row => row.stationName === "相馬").maxHeightCondition, "以上");
assert.equal(tohoku.observations.find(row => row.stationName === "大洗").maxHeight, "4.0m");
assert.equal(tohoku.areas.find(area => area.code === "730").level, "warning");
assert.equal(tohoku.areas.find(area => area.code === "110").level, "advisory");
assert.equal(new Set(tohoku.areas.map(area => area.code)).size, tohoku.areas.length);
assert.ok(tohoku.sourceUrls.every(url => url.startsWith("https://")));
const tohokuMap = buildLocalTsunamiTestData(baseData, "tohoku2011", areaGeoJson, stationData, { now }).tsunami;
assert.equal(tohokuMap.mapFeatures.filter(feature => feature.properties.tsunamiPoint).length, 10);
assert.ok(tohokuMap.mapFeatures.some(feature => feature.properties.tsunamiLevel === "major-warning"));

const warningReport = createLocalTsunamiTestReport("warning", { now, eventId: "event-test" });
assert.equal(warningReport.highestLevel, "warning");
assert.equal(warningReport.isActive, true);
assert.equal(warningReport.isTestScenario, true);
assert.equal(warningReport.eventId, "event-test");
assert.match(warningReport.headline, /避難/u);
assert.equal(warningReport.areas.length, 4);
assert.deepEqual(
  warningReport.areas.map((area) => area.level),
  ["warning", "warning", "advisory", "advisory"]
);

const advisoryReport = createLocalTsunamiTestReport("advisory", { now, eventId: "event-advisory" });
assert.equal(advisoryReport.highestLevel, "advisory");
assert.equal(advisoryReport.areas.length, 3);
assert.ok(advisoryReport.areas.every((area) => area.level === "advisory"));

const forecast = buildLocalTsunamiTestData(baseData, "forecast", areaGeoJson, stationData, { now });
assert.equal(forecast.tsunami.highestLevel, "forecast");
assert.equal(forecast.tsunami.isActive, false);
assert.equal(mergeRefreshedData("earthquake", { ...baseData, tsunamiRevision: 1 }, forecast), forecast);
assert.ok(forecast.tsunami.mapFeatures.some(
  (feature) => feature.properties.tsunamiLevel === "forecast" && feature.properties.lineWidth === 4.5
));

const majorWarningData = buildLocalTsunamiTestData(
  baseData,
  "major-warning",
  areaGeoJson,
  stationData,
  { now }
);
assert.equal(majorWarningData.tsunamiStatus, "available");
assert.equal(majorWarningData.tsunami.highestLevel, "major-warning");
assert.equal(majorWarningData.tsunami.eventId, "local-tsunami-test");
assert.deepEqual(majorWarningData.tsunami.earthquakes[0].coordinates, [141.3, 36.4]);
assert.ok(majorWarningData.tsunami.mapFeatures.some(
  (feature) => feature.properties.tsunamiLevel === "major-warning" && feature.properties.lineWidth === 8.5
));
assert.ok(majorWarningData.tsunami.mapFeatures.some(
  (feature) => feature.properties.tsunamiLevel === "warning" && feature.properties.lineWidth === 7
));

const observationData = buildLocalTsunamiTestData(
  baseData,
  "observation",
  areaGeoJson,
  stationData,
  { now }
);
assert.equal(observationData.tsunami.observations.length, 3);
assert.equal(observationData.tsunami.offshoreObservations.length, 1);
assert.deepEqual(observationData.tsunami.observations[0].coordinates, [140.56667, 36.3]);
assert.equal(
  observationData.tsunami.mapFeatures.filter(
    (feature) => feature.properties.markerType === "tsunami-coastal"
  ).length,
  3
);
assert.equal(
  observationData.tsunami.mapFeatures.filter(
    (feature) => feature.properties.markerType === "tsunami-offshore"
  ).length,
  1
);
const [weakMarker, moderateMarker, lowMarker, pendingMarker] = observationData.tsunami.mapFeatures
  .filter((feature) => feature.properties.tsunamiPoint)
  .map((feature) => feature.properties);
assert.equal(weakMarker.label, "微弱");
assert.equal(moderateMarker.label, "0.4m");
assert.equal(lowMarker.label, "0.1m");
assert.equal(pendingMarker.label, "観測中");
assert.ok(lowMarker.tsunamiObservationBarHeight - weakMarker.tsunamiObservationBarHeight >= 6);
assert.equal(moderateMarker.tsunamiObservationBarHeight, 4 * lowMarker.tsunamiObservationBarHeight);
assert.equal(pendingMarker.tsunamiObservationBarHeight, 0);
assert.equal(pendingMarker.tsunamiObservationPending, true);

const noAlertData = buildLocalTsunamiTestData(
  baseData,
  "none",
  areaGeoJson,
  stationData,
  { now }
);
assert.equal(noAlertData.tsunami.highestLevel, "none");
assert.equal(noAlertData.tsunami.isActive, false);
assert.equal(noAlertData.tsunami.mapFeatures.length, 0);

assert.equal(createLocalTsunamiTestReport("manyStations",{now}).observations.length,55);
const firstWaveUnavailable = createLocalTsunamiTestReport("manyStations", { now }).observations
  .find(row => row.stationCode === "test-17");
assert.equal(firstWaveUnavailable.arrivalTime, "");
assert.equal(firstWaveUnavailable.arrivalCondition, "第１波識別不能");
assert.equal(firstWaveUnavailable.maxHeight, "0.2m");
assert.equal(createLocalTsunamiTestReport("forecastStations",{now}).forecastAreas[0].stations.length,2);
assert.equal(createLocalTsunamiTestReport("estimation",{now}).estimatedAreas[1].maxHeight,"10m超");
assert.equal(createLocalTsunamiTestReport("allClear",{now}).isCancellation,true);
assert.equal(createLocalTsunamiTestReport("partialClear",{now}).areas[0].level,"none");
assert.equal(createLocalTsunamiTestReport("rising",{now}).observations[0].maxHeightTrend,"上昇中");
const heightLimitReport = createLocalTsunamiTestReport("lowerBound", { now });
assert.deepEqual(heightLimitReport.areas.map(area => area.height), ["10m超", "3m"]);
for (const key of ["forecast", "advisory", "warning", "major-warning", "qualitative", "lowerBound", "partialClear"])
  assert.ok(createLocalTsunamiTestReport(key, { now }).areas.every(area => !area.height.includes("以上")));
const missingData=buildLocalTsunamiTestData(baseData,"missing",areaGeoJson,stationData,{now});
assert.equal(missingData.tsunami.mapFeatures.find(feature=>feature.properties.tsunamiObservationMissing)?.properties.tsunamiObservationBarHeight,0);

console.log("Local tsunami test scenario tests passed");
