import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DOMParser } from "@xmldom/xmldom";
import { classifyEarthquakeTsunamiComment } from "../src/tsunami.js";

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
  ["#ff2b12", "#ff2b12"]
);
assert.deepEqual(
  mapped.mapFeatures.map((feature) => feature.properties.radius),
  [5.5, 6]
);
const weatherMapSource = await readFile(
  new URL("../src/map/weatherMap.js", import.meta.url),
  "utf8"
);
assert.match(
  weatherMapSource,
  /id:\s*"sample-tsunami-coastal"[\s\S]*?"circle-stroke-color":\s*"#050505"/
);
assert.match(
  weatherMapSource,
  /id:\s*"sample-tsunami-offshore"[\s\S]*?"text-halo-color":\s*"#050505"/
);
assert.match(weatherMapSource, /id:\s*"sample-tsunami-area-fill"[\s\S]*?\["has", "tsunamiLevel"\][\s\S]*?"fill-opacity-transition":\s*\{ duration: 750, delay: 0 \}/);
assert.match(weatherMapSource, /id:\s*"sample-tsunami-area-line"[\s\S]*?\["has", "tsunamiLevel"\][\s\S]*?"line-opacity-transition":\s*\{ duration: 750, delay: 0 \}/);
assert.match(weatherMapSource, /id:\s*"sample-tsunami-coastal"[\s\S]*?\["==", \["get", "markerType"\], "tsunami-coastal"\][\s\S]*?"circle-opacity-transition":\s*\{ duration: 750, delay: 0 \}/);
assert.match(weatherMapSource, /"text-opacity-transition":\s*\{ duration: 750, delay: 0 \}/);
assert.match(weatherMapSource, /const TSUNAMI_BLINK_INTERVAL_MS = 1800/);
assert.match(weatherMapSource, /prefers-reduced-motion: reduce/);
assert.match(weatherMapSource, /syncTsunamiBlink\(mode, collection\)/);
assert.match(weatherMapSource, /\["!", \["has", "tsunamiLevel"\]\]/);
assert.match(weatherMapSource, /\["!=", \["get", "markerType"\], "tsunami-coastal"\]/);
assert.match(mapped.mapFeatures[0].properties.popup, /沿岸津波観測/u);
assert.match(mapped.mapFeatures[1].properties.popup, /沖合津波観測/u);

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

console.log("Tsunami XML tests passed");
