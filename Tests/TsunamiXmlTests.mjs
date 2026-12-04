import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { DOMParser } from "@xmldom/xmldom";
import { buildEarthquakeMapCard } from "../src/map/mapDetailCard.js";
import { formatEarthquakeDepthText, formatEarthquakeHypocenterText } from "../src/earthquakeFormat.js";
import { classifyEarthquakeTsunamiComment, formatTsunamiHeight, getTsunamiLevelColor, getTsunamiObservationMarkerStyle, TSUNAMI_OBSERVATION_COLOR } from "../src/tsunami.js";

globalThis.DOMParser = DOMParser;

assert.deepEqual(
  classifyEarthquakeTsunamiComment(
    "津波警報等（大津波警報・津波警報あるいは津波注意報）を発表中です。",
    "advisory"
  ),
  { level: "advisory", label: "津波警報等発表中" }
);
assert.deepEqual(
  classifyEarthquakeTsunamiComment("この地震による津波の心配はありません。"),
  { level: "none", label: "津波の心配なし" }
);
assert.deepEqual(classifyEarthquakeTsunamiComment("津波の有無を調査中です。"),
  { level: "unknown", label: "津波調査中" }
);
assert.equal(classifyEarthquakeTsunamiComment("震源の深さを調査中です。"), null);
assert.deepEqual(
  classifyEarthquakeTsunamiComment(
    "津波警報等（大津波警報・津波警報あるいは津波注意報）を発表中です。",
    "none",
    true
  ),
  { level: "none", label: "解除" }
);

const {
  attachTsunamiMapData,
  buildTsunamiStationLookup,
  fetchTsunamiXmlReports,
  mergeTsunamiReports,
  mergeTsunamiReportsByEventId,
  parseEarthquakeReport,
  parseTsunamiReport
} = await import("../src/jma/earthquakeXml.js");

const earthquakeWithForecastComment = parseEarthquakeReport(`
  <Report>
    <Control><Title>震源・震度に関する情報</Title><DateTime>2026-07-15T08:42:12Z</DateTime></Control>
    <Head><Title>震源・震度情報</Title><ReportDateTime>2026-07-15T17:42:00+09:00</ReportDateTime><EventID>20260715173924</EventID><Headline><Text>１５日１７時３９分ころ、地震がありました。</Text></Headline></Head>
    <Body><Earthquake><OriginTime>2026-07-15T17:39:00+09:00</OriginTime><Hypocenter><Area><Name>宮城県沖</Name><Coordinate>+38.5+142.0-30000/</Coordinate></Area></Hypocenter><Magnitude>3.9</Magnitude></Earthquake><Intensity><Observation><MaxInt>1</MaxInt></Observation></Intensity><Comments><ForecastComment><Text>この地震による津波の心配はありません。</Text><Code>0215</Code></ForecastComment></Comments></Body>
  </Report>
`, {
  code: "VXSE53",
  id: "earthquake",
  updated: "2026-07-15T17:42:00+09:00",
  title: "震源・震度情報",
  url: "https://example.test/VXSE53.xml"
});

assert.equal(earthquakeWithForecastComment.headline, "１５日１７時３９分ころ、地震がありました。");
assert.equal(earthquakeWithForecastComment.tsunamiComment, "この地震による津波の心配はありません。");

function report(body, {
  code,
  id,
  updated = "2026-07-15T10:05:00+09:00",
  validDateTime = ""
}) {
  return parseTsunamiReport(`<?xml version="1.0" encoding="UTF-8"?>
    <Report xmlns="http://xml.kishou.go.jp/jmaxml1/">
      <Control><Title>津波情報</Title><DateTime>${updated}</DateTime></Control>
      <Head>
        <Title>津波警報・注意報・予報</Title>
        <ReportDateTime>${updated}</ReportDateTime>
        ${validDateTime ? `<ValidDateTime>${validDateTime}</ValidDateTime>` : ""}
        <EventID>20260715100000</EventID>
        <Headline><Text>海の中や海岸付近は危険です。</Text></Headline>
      </Head>
      <Body><Tsunami>${body}</Tsunami></Body>
    </Report>`, {
    code,
    id,
    updated,
    title: "津波情報",
    url: `https://example.test/${code}/${id}.xml`
  });
}

const warning = report(`
  <Forecast>
    <Item>
      <Area><Name>北海道太平洋沿岸東部</Name><Code>100</Code></Area>
      <Category><Kind><Name>津波注意報</Name><Code>62</Code></Kind></Category>
      <FirstHeight><ArrivalTime>2026-07-15T10:30:00+09:00</ArrivalTime></FirstHeight>
      <MaxHeight><TsunamiHeight description="１ｍ">1.0</TsunamiHeight></MaxHeight>
    </Item>
    <Item>
      <Area><Name>青森県太平洋沿岸</Name><Code>210</Code></Area>
      <Category><Kind><Name>津波警報</Name><Code>52</Code></Kind></Category>
      <FirstHeight><Condition>津波到達中と推測</Condition></FirstHeight>
      <MaxHeight><Condition>巨大</Condition></MaxHeight>
    </Item>
  </Forecast>
`, { code: "VTSE41", id: "warning" });

assert.equal(warning.areas.length, 2);
assert.equal(warning.areas[0].level, "advisory");
assert.equal(warning.areas[0].height, "１ｍ");
assert.equal(warning.areas[1].level, "warning");
assert.equal(warning.areas[1].arrivalCondition, "津波到達中と推測");

const observation = report(`
  <Observation>
    <Item>
      <Area><Name>北海道太平洋沿岸東部</Name><Code>100</Code></Area>
      <Station>
        <Name>釧路</Name><Code>10001</Code>
        <FirstHeight><ArrivalTime>2026-07-15T10:22:00+09:00</ArrivalTime></FirstHeight>
        <MaxHeight><DateTime>2026-07-15T10:37:00+09:00</DateTime><TsunamiHeight description="０．４ｍ">0.4</TsunamiHeight></MaxHeight>
      </Station>
    </Item>
  </Observation>
`, { code: "VTSE51", id: "observation", updated: "2026-07-15T10:45:00+09:00" });

assert.equal(observation.observations.length, 1);
assert.equal(observation.observations[0].stationName, "釧路");
assert.equal(observation.observations[0].maxHeight, "０．４ｍ");
assert.equal(formatTsunamiHeight("０．２ｍ未満"), "0.2m未満");
assert.equal(formatTsunamiHeight("１．２ｍ以上"), "1.2m以上");
assert.equal(formatTsunamiHeight("観測中"), "観測中");
assert.equal(formatTsunamiHeight(undefined), "高さ未発表");
assert.ok(getTsunamiObservationMarkerStyle("０．８ｍ").barHeight > getTsunamiObservationMarkerStyle("0.4m").barHeight);
assert.deepEqual(getTsunamiObservationMarkerStyle("1.2m以上"), getTsunamiObservationMarkerStyle("1.2m"));
for (const label of ["観測中", "津波到達中と推測", "0.2m未満"]) {
  assert.deepEqual(getTsunamiObservationMarkerStyle(label), { barHeight: 0, color: TSUNAMI_OBSERVATION_COLOR });
}
for (const [label, color] of [
  ["0.1m", getTsunamiLevelColor("forecast")],
  ["０．２ｍ", getTsunamiLevelColor("advisory")],
  ["1.0m", getTsunamiLevelColor("advisory")],
  ["1.1m", getTsunamiLevelColor("warning")],
  ["3.0m", getTsunamiLevelColor("warning")],
  ["3.1m", getTsunamiLevelColor("major-warning")]
]) {
  assert.equal(getTsunamiObservationMarkerStyle(label).color, color, label);
  assert.ok(getTsunamiObservationMarkerStyle(label).barHeight > 0, label);
}

const offshore = report(`
  <Observation>
    <Item>
      <Area><Name>釧路沖</Name><Code>901</Code></Area>
      <Station><Name>釧路沖１００ｋｍＡ</Name><Code>10050</Code><Sensor>海底津波計</Sensor><MaxHeight><Condition>観測中</Condition></MaxHeight></Station>
    </Item>
  </Observation>
`, { code: "VTSE52", id: "offshore", updated: "2026-07-15T10:50:00+09:00" });

const merged = mergeTsunamiReports([warning, observation, offshore]);
assert.equal(merged.highestLevel, "warning");
assert.equal(merged.isActive, true);
assert.equal(merged.observations.length, 1);
assert.equal(merged.offshoreObservations.length, 1);
assert.equal(merged.reportTimeRaw, "2026-07-15T10:50:00+09:00");

const stationData = JSON.parse(await readFile(
  new URL("../public/data/jma-tsunami-observation-stations.json", import.meta.url),
  "utf8"
));
assert.ok(stationData.stations.length >= 400);
const stationLookup = buildTsunamiStationLookup(stationData);
const mapped = attachTsunamiMapData(merged, new Map(), stationLookup);
assert.deepEqual(mapped.observations[0].coordinates, [144.36667, 42.98333]);
assert.equal(mapped.observations[0].agency, "気象庁");
assert.deepEqual(mapped.offshoreObservations[0].coordinates, [144.63333, 42.08333]);
assert.equal(mapped.offshoreObservations[0].sensor, "海底津波計");
assert.deepEqual(
  mapped.mapFeatures.map((feature) => feature.properties.markerType).sort(),
  ["tsunami-coastal", "tsunami-offshore"]
);
assert.deepEqual(
  mapped.mapFeatures.map((feature) => feature.properties.color),
  [getTsunamiLevelColor("advisory"), TSUNAMI_OBSERVATION_COLOR]
);
assert.deepEqual(
  mapped.mapFeatures.map((feature) => feature.properties.radius),
  [5.5, 6]
);
const weatherMapSource = await readFile(
  new URL("../src/map/weatherMap.js", import.meta.url),
  "utf8"
);
const originXml = (name, coordinate) => `<Earthquake>
  <OriginTime>2026-07-15T10:00:00+09:00</OriginTime>
  <Hypocenter><Area><Name>${name}</Name><Coordinate>${coordinate}</Coordinate></Area></Hypocenter>
  <Magnitude>7.4</Magnitude>
</Earthquake>`;
const originReport = parseTsunamiReport(`<Report><Head><EventID>20260715100000 20260715100100</EventID></Head>
  <Body><Tsunami/>${originXml("三陸沖", "+39.0+143.3-10000/")}${originXml("茨城県沖", "+36.2+141.2")}${originXml("不明", "")}</Body>
</Report>`, { code: "VTSE41" });
assert.deepEqual(originReport.eventIds, ["20260715100000", "20260715100100"]);
assert.deepEqual(originReport.earthquakes.map(({ coordinates, depth }) => [coordinates, depth]), [
  [[143.3, 39], 10], [[141.2, 36.2], null]
]);
assert.equal(originReport.earthquakes[0].magnitude, "M7.4");
assert.equal(parseTsunamiReport(`<Report><Head><InfoType>取消</InfoType></Head><Body><Text>取消</Text></Body></Report>`,
  { code: "VTSE41" }).status, "取消");

const featureContext = vm.createContext({
  buildEarthquakeMapCard, formatEarthquakeDepthText, formatEarthquakeHypocenterText,
  getEarthquakeMapView: (data) => data.earthquakeMapView,
  localizeText: (value) => value
});
vm.runInContext(weatherMapSource.slice(weatherMapSource.indexOf("function createEarthquakeFeatures("),
  weatherMapSource.indexOf("function createEarthquakeAreaIntensityMarkers(")), featureContext);
const unrelated = { coordinates: [135, 34], hypocenterName: "最新地震" };
const tsunamiView = { earthquakeMapView: "tsunami", selectedEarthquake: unrelated, earthquakes: [unrelated] };
assert.equal(featureContext.createEarthquakeFeatures(tsunamiView).length, 0);
const features = featureContext.createEarthquakeFeatures({
  ...tsunamiView,
  tsunami: { ...mapped, earthquakes: originReport.earthquakes }
});
const crosses = features.filter(({ properties }) => properties.markerType === "cross");
assert.equal(features.length, mapped.mapFeatures.length + 2);
assert.deepEqual(Array.from(crosses, ({ geometry }) => geometry.coordinates), [[143.3, 39], [141.2, 36.2]]);
assert.match(crosses[0].properties.popup, /津波の原因となった地震/u);
assert.doesNotMatch(crosses[0].properties.popup, /最大震度|最新地震/u);
assert.match(
  weatherMapSource,
  /id:\s*TSUNAMI_POINT_LAYER_ID[\s\S]*?"circle-stroke-color":\s*"#050505"/
);
const coastLayerStart = weatherMapSource.indexOf("id: TSUNAMI_COAST_LINE_LAYER_ID");
const coastLayer = weatherMapSource.slice(coastLayerStart, weatherMapSource.indexOf("map.addLayer(", coastLayerStart));
assert.match(coastLayer, /layout: \{ "line-cap": "round", "line-join": "round" \}/);
assert.match(coastLayer, /"line-opacity": TSUNAMI_COAST_LINE_OPACITY/);
assert.match(coastLayer, /"line-opacity-transition": \{ duration: 0, delay: 0 \}/);
assert.match(weatherMapSource, /id:\s*TSUNAMI_POINT_LAYER_ID[\s\S]{0,300}?\["==", \["get", "tsunamiObservationPending"\], true\]/);

const coastLayerId = "sample-tsunami-area-line";
const coastPaint = [];
const blinkTimers = new Map();
let blinkTimerId = 0;
const blinkContext = vm.createContext({
  TSUNAMI_COAST_LINE_LAYER_ID: coastLayerId,
  map: {
    getLayer: (id) => id === coastLayerId,
    setPaintProperty: (...args) => coastPaint.push(args)
  },
  window: {
    setTimeout(callback, delay) {
      blinkTimers.set(++blinkTimerId, { callback, delay });
      return blinkTimerId;
    },
    clearTimeout: (id) => blinkTimers.delete(id)
  },
  document: { hidden: false },
  tsunamiMotionPreference: { matches: true },
  tsunamiCoastAvailable: true,
  tsunamiCoastBlinkTimer: 0,
  activeMode: "earthquake",
  sampleDataMode: "earthquake",
  activeEews: []
});
vm.runInContext(weatherMapSource.slice(weatherMapSource.indexOf("const TSUNAMI_COAST_BLINK_DURATIONS_MS"),
  weatherMapSource.indexOf("const EARTHQUAKE_STATION_RADIUS")), blinkContext);
vm.runInContext(weatherMapSource.slice(weatherMapSource.indexOf("  function syncTsunamiCoastBlink("),
  weatherMapSource.indexOf("  function setCurrentLocationVisible(")), blinkContext);
blinkContext.syncTsunamiCoastBlink();
assert.equal(blinkTimers.size, 0, "reduced motion prevents blinking");
blinkContext.tsunamiMotionPreference.matches = false;
blinkContext.syncTsunamiCoastBlink();
blinkContext.syncTsunamiCoastBlink();
assert.equal(blinkTimers.size, 1, "map refreshes reuse the blink timer");
function advanceBlink() {
  const [id, { callback, delay }] = blinkTimers.entries().next().value;
  blinkTimers.delete(id);
  callback();
  return delay;
}
for (const [opacity, duration] of [[0.9, 1200], [0, 320], [0.9, 260], [0, 320], [0.9, 260], [0, 1200]]) {
  assert.deepEqual(coastPaint.at(-1), [coastLayerId, "line-opacity", opacity]);
  assert.equal(advanceBlink(), duration);
}
assert.deepEqual(coastPaint.at(-1), [coastLayerId, "line-opacity", 0.9], "the next cycle starts lit");
assert.equal(advanceBlink(), 1200, "the next cycle starts with a long flash");
blinkContext.document.hidden = true;
blinkContext.syncTsunamiCoastBlink();
assert.equal(blinkTimers.size, 0);
assert.deepEqual(coastPaint.at(-1), [coastLayerId, "line-opacity", 0.9], "pausing restores the coastline");
blinkContext.document.hidden = false;
blinkContext.syncTsunamiCoastBlink();
assert.equal(blinkTimers.size, 1);
blinkContext.tsunamiCoastAvailable = false;
blinkContext.syncTsunamiCoastBlink();
assert.equal(blinkTimers.size, 0, "observation-only reports do not blink");
assert.match(weatherMapSource, /\["!", \["has", "tsunamiLevel"\]\]/);
assert.match(weatherMapSource, /\["!=", \["get", "tsunamiPoint"\], true\]/);
assert.match(mapped.mapFeatures[0].properties.popup, /沿岸津波観測/u);
assert.match(mapped.mapFeatures[0].properties.popup, /map-detail-card[\s\S]*<dt>最大波<\/dt><dd>0\.4m<\/dd>/u);
assert.equal(mapped.mapFeatures[0].properties.label, "0.4m");
assert.ok(mapped.mapFeatures[0].properties.tsunamiObservationBarHeight > 0);
assert.equal(mapped.mapFeatures[0].properties.tsunamiObservationPending, false);
assert.match(mapped.mapFeatures[1].properties.popup, /沖合津波観測/u);
assert.equal(mapped.mapFeatures[1].properties.label, "観測中");
assert.equal(mapped.mapFeatures[1].properties.tsunamiObservationBarHeight, 0);
assert.equal(mapped.mapFeatures[1].properties.tsunamiObservationPending, true);

const qualitativeMap = attachTsunamiMapData({ ...observation, observations: [
  { ...observation.observations[0], maxHeight: "", maxHeightCondition: "微弱", arrivalCondition: "観測中" }
] }, new Map(), stationLookup);
assert.equal(qualitativeMap.mapFeatures[0].properties.label, "微弱");
assert.equal(qualitativeMap.mapFeatures[0].properties.tsunamiObservationPending, false);
assert.equal(qualitativeMap.mapFeatures[0].properties.color, TSUNAMI_OBSERVATION_COLOR);
assert.ok(qualitativeMap.mapFeatures[0].properties.tsunamiObservationBarHeight > 0);
assert.ok(qualitativeMap.mapFeatures[0].properties.tsunamiObservationBarHeight
  < getTsunamiObservationMarkerStyle("0.1m").barHeight);

const mixedHeightMap = attachTsunamiMapData({ ...observation, observations: [
  { ...observation.observations[0], maxHeight: "0.1m" },
  { ...observation.observations[0], maxHeight: "0.4m" },
  { ...observation.observations[0], maxHeight: "2m" }
] }, new Map(), stationLookup);
assert.deepEqual(mixedHeightMap.mapFeatures.map(({ properties }) => properties.tsunamiObservationBarHeight), [4, 16, 80]);

const areaCoastline = [[141.1, 40.6], [141.4, 40.5], [141.5, 40.4]];
const areaMap = attachTsunamiMapData(warning, new Map([
  [warning.areas[1].code, [{ geometry: { type: "LineString", coordinates: areaCoastline } }]]
]));
const [areaLine, areaEstimate] = areaMap.mapFeatures;
assert.equal(areaLine.properties.color, getTsunamiLevelColor("warning"));
assert.deepEqual(areaEstimate.geometry, { type: "Point", coordinates: areaCoastline[1] });
assert.equal(areaEstimate.properties.color, TSUNAMI_OBSERVATION_COLOR);
assert.equal(areaEstimate.properties.tsunamiObservationBarHeight, 0);
assert.equal(areaEstimate.properties.tsunamiObservationPending, true);
assert.match(areaEstimate.properties.popup, /青森県太平洋沿岸[\s\S]*津波到達中と推測/u);

const cancelled = report(`
  <Forecast>
    <Item>
      <Area><Name>青森県太平洋沿岸</Name><Code>210</Code></Area>
      <Category><Kind><Name>津波警報解除</Name><Code>00</Code></Kind><LastKind><Name>津波警報</Name></LastKind></Category>
    </Item>
  </Forecast>
`, { code: "VTSE41", id: "cancelled", updated: "2026-07-15T11:00:00+09:00" });

const ended = mergeTsunamiReports([warning, cancelled]);
assert.equal(ended.highestLevel, "none");
assert.equal(ended.isActive, false);
assert.equal(ended.isCancellation, true);

const reportsByEventId = mergeTsunamiReportsByEventId([warning, observation, cancelled]);
assert.equal(reportsByEventId.size, 1);
assert.equal(reportsByEventId.get("20260715100000").highestLevel, "none");
assert.equal(reportsByEventId.get("20260715100000").isCancellation, true);

const expiringForecast = report(`
  <Forecast>
    <Item>
      <Area><Name>宮古島・八重山地方</Name><Code>391</Code></Area>
      <Category><Kind><Name>津波予報</Name><Code>00</Code></Kind></Category>
    </Item>
  </Forecast>
`, {
  code: "VTSE51",
  id: "expiring-forecast",
  updated: "2026-07-15T14:08:00+09:00",
  validDateTime: "2026-07-15T18:00:00+09:00"
});

assert.equal(expiringForecast.validDateTimeRaw, "2026-07-15T18:00:00+09:00");
assert.equal(
  mergeTsunamiReports([expiringForecast], { now: Date.parse("2026-07-15T17:59:59+09:00") }).isActive,
  false
);
assert.equal(
  mergeTsunamiReports([expiringForecast], { now: Date.parse("2026-07-15T18:00:00+09:00") }),
  null
);

assert.throws(() => parseTsunamiReport("<Report><Body /></Report>", {
  code: "VTSE41",
  id: "invalid",
  updated: "",
  title: "",
  url: ""
}), /Tsunami body/);

const { JMA_ENDPOINTS } = await import('../src/config.js');
const { fetchText } = await import('../src/jma/jmaClient.js');
const feedUrl = JMA_ENDPOINTS.earthquakeXmlFeed;
const reportUrl = 'https://example.test/20260715_VTSE41.xml';
const earthquakeUrl = 'https://example.test/20260715_VXSE53.xml';
const requests = [];
let feedBody = '<feed/>';
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async (url, options) => {
    requests.push({ url, cache: options.cache });
    if (url === feedUrl) return new Response(feedBody);
    assert.equal(url, reportUrl, 'the immediate cross-check only fetches tsunami XML');
    return new Response(`<Report><Control><DateTime>2026-07-15T01:05:00Z</DateTime></Control>
      <Head><ReportDateTime>2026-07-15T10:05:00+09:00</ReportDateTime><EventID>20260715100000</EventID></Head>
      <Body><Tsunami><Forecast><Item><Area><Name>青森県太平洋沿岸</Name><Code>201</Code></Area>
      <Category><Kind><Name>津波注意報</Name><Code>62</Code></Kind></Category></Item></Forecast></Tsunami></Body></Report>`);
  };
  await fetchText(feedUrl);
  feedBody = `<feed><entry><id>tsunami</id><link href="${reportUrl}"/></entry>
    <entry><id>earthquake</id><link href="${earthquakeUrl}"/></entry></feed>`;
  const result = await fetchTsunamiXmlReports();
  assert.deepEqual(requests.map(({ url }) => url), [feedUrl, feedUrl, reportUrl]);
  assert.equal(requests[1].cache, 'no-store');
  assert.equal(result.status, 'available');
  assert.equal(result.reports[0].eventId, '20260715100000');
  assert.equal(result.reports[0].areas[0].level, 'advisory');
} finally {
  globalThis.fetch = originalFetch;
}

console.log("Tsunami XML tests passed");
