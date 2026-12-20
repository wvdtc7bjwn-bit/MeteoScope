import assert from "node:assert/strict";
import { getTsunamiObservedFirstWaveDetail, formatTsunamiObservedFirstWaveLabel, getTsunamiAreaChangeLabel, formatTsunamiDisplayTime, formatTsunamiArrivalTime } from "../src/tsunami.js";
import { formatTsunamiForecastHeight } from "../src/tsunami.js";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { DOMParser } from "@xmldom/xmldom";
import { buildEarthquakeMapCard } from "../src/map/mapDetailCard.js";
import { addTsunamiObservationBarLayer, setupTsunamiObservationBarImages } from "../src/map/tsunamiObservationBars.js";
import { formatEarthquakeDepthText, formatEarthquakeHypocenterText } from "../src/earthquakeFormat.js";
import { classifyEarthquakeTsunamiComment, formatTsunamiHeight, formatTsunamiObservationHeight, getTsunamiForecastHeight, getTsunamiLevelColor, getTsunamiObservationMarkerStyle, TSUNAMI_OBSERVATION_COLOR, TSUNAMI_OBSERVING_COLOR } from "../src/tsunami.js";

globalThis.DOMParser = DOMParser;

assert.equal(formatTsunamiDisplayTime("2026-12-02T15:05:00Z"), "3日 00:05");
assert.equal(formatTsunamiDisplayTime("2026/12/03 14:20:00"), "3日 14:20");
assert.equal(formatTsunamiDisplayTime("10:22"), "10:22");
assert.equal(formatTsunamiDisplayTime(""), "");
assert.equal(formatTsunamiArrivalTime({ arrivalTime: "2026-12-02T15:05:00Z", arrivalCondition: "到達予想" }),
  "到達予想 · 3日 00:05");
assert.equal(formatTsunamiObservedFirstWaveLabel({ arrivalTime: "2026-12-02T15:05:00Z" }), "第1波 3日 00:05");

assert.equal(getTsunamiAreaChangeLabel("none", "forecast"), "");
assert.equal(getTsunamiAreaChangeLabel("forecast", "none"), "");
assert.equal(getTsunamiAreaChangeLabel("advisory", "warning"), "引き上げ");
assert.equal(getTsunamiAreaChangeLabel("warning", "advisory"), "引き下げ");
assert.equal(getTsunamiAreaChangeLabel("warning", "major-warning"), "引き上げ");
assert.equal(getTsunamiAreaChangeLabel("none", "warning"), "新規発表");
assert.equal(getTsunamiAreaChangeLabel("warning", "none"), "解除");
assert.equal(getTsunamiAreaChangeLabel("forecast", "forecast"), "");

let observationBarLayer;
addTsunamiObservationBarLayer({ addLayer: layer => { observationBarLayer = layer; } }, "test-source");
assert.equal(observationBarLayer.layout["icon-pitch-alignment"], undefined);
assert.equal(observationBarLayer.layout["symbol-z-order"], "viewport-y");
assert.equal(observationBarLayer.layout["symbol-sort-key"], undefined);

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
      <Category><Kind><Name>津波警報</Name><Code>51</Code></Kind></Category>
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
const codedLevels = report(`<Forecast>${["00", "50", "51", "52", "53", "60", "62", "71", "72", "73"].map(code =>
  `<Item><Area><Code>210</Code></Area><Category><Kind><Code>${code}</Code></Kind></Category></Item>`).join("")}</Forecast>`,
  { code: "VTSE41", id: "coded-levels" });
assert.deepEqual(codedLevels.areas.map(area => area.level),
  ["none", "none", "warning", "major-warning", "major-warning", "none", "advisory", "forecast", "forecast", "forecast"]);

const observation = report(`
  <Observation>
    <Item>
      <Area><Name>北海道太平洋沿岸東部</Name><Code>100</Code></Area>
      <Station>
        <Name>釧路</Name><Code>10001</Code>
        <FirstHeight><ArrivalTime>2026-07-15T10:22:00+09:00</ArrivalTime></FirstHeight>
        <MaxHeight><DateTime>2026-07-15T10:37:00+09:00</DateTime><TsunamiHeight condition="上昇中" description="０．４ｍ">0.4</TsunamiHeight></MaxHeight>
      </Station>
    </Item>
  </Observation>
`, { code: "VTSE51", id: "observation", updated: "2026-07-15T10:45:00+09:00" });

assert.equal(observation.observations.length, 1);
assert.equal(observation.observations[0].stationName, "釧路");
assert.equal(observation.observations[0].maxHeight, "０．４ｍ");
assert.equal(observation.observations[0].maxHeightTrend, "上昇中");
const unidentifiedFirstWave = report(`<Observation><Item><Area><Code>100</Code></Area><Station>
  <Name>釧路</Name><Code>10001</Code><FirstHeight><Condition>第１波識別不能</Condition></FirstHeight>
  <MaxHeight><TsunamiHeight description="０．４ｍ">0.4</TsunamiHeight></MaxHeight>
  </Station></Item></Observation>`, { code: "VTSE51", id: "unidentified-first-wave" });
assert.equal(getTsunamiObservedFirstWaveDetail(unidentifiedFirstWave.observations[0]), "識別不能");
assert.equal(formatTsunamiObservationHeight(unidentifiedFirstWave.observations[0]), "0.4m");
assert.equal(getTsunamiObservedFirstWaveDetail({ arrivalCondition: "欠測" }), "欠測");
assert.equal(getTsunamiObservedFirstWaveDetail({ arrivalCondition: "第1波観測不能" }), "観測不能");
assert.equal(formatTsunamiObservedFirstWaveLabel({ arrivalCondition: "第一波観測不能" }), "第一波観測不能");
assert.equal(formatTsunamiObservedFirstWaveLabel({ arrivalCondition: "第１波識別不能" }), "第1波識別不能");
assert.equal(getTsunamiObservedFirstWaveDetail({ arrivalTime: "10:22", firstWavePolarity: "押し" }), "10:22 · 押し");
const detailedTsunami = report(`
  <Forecast><Item><Area><Name>青森県太平洋沿岸</Name><Code>201</Code><AreaDetail>沿岸部</AreaDetail><City><Name>八戸市</Name><Code>0220300</Code></City></Area>
    <Station><Name>八戸</Name><Code>20101</Code><HighTideDateTime>2026-07-15T12:00:00+09:00</HighTideDateTime>
      <FirstHeight><ArrivalTime>2026-07-15T11:00:00+09:00</ArrivalTime></FirstHeight></Station></Item></Forecast>
  <Observation><Item><Area><Name>青森県太平洋沿岸</Name><Code>201</Code></Area><Station><Name>八戸</Name><Code>20101</Code>
    <FirstHeight><ArrivalTime>2026-07-15T10:10:00+09:00</ArrivalTime><Initial>押し</Initial></FirstHeight>
    <MaxHeight><Condition>観測中</Condition></MaxHeight></Station></Item></Observation>
`, { code: "VTSE51", id: "detailed" });
assert.equal(detailedTsunami.forecastAreas[0].stations[0].name, "八戸");
assert.match(detailedTsunami.forecastAreas[0].stations[0].highTideTime, /12:00/u);
assert.equal(detailedTsunami.areas[0].areaDetail, "沿岸部");
assert.equal(detailedTsunami.areas[0].cities[0].name, "八戸市");
assert.equal(detailedTsunami.observations[0].firstWavePolarity, "押し");
assert.equal(detailedTsunami.observations[0].maxHeightCondition, "観測中");
const futureWarning = report(`<Forecast><Item><Area><Name>愛知県外海</Name><Code>390</Code>
  <AreaDetail>伊良湖岬から東の太平洋沿岸</AreaDetail><City><Name>豊橋市（太平洋沿岸）</Name><Code>2320151</Code></City></Area>
  <Category><Kind><Name>津波警報</Name><Code>51</Code></Kind><LastKind><Name>津波なし</Name><Code>00</Code></LastKind></Category>
  <MaxHeight><TsunamiHeight type="津波の高さ" unit="m" condition="不明" description="高い">NaN</TsunamiHeight></MaxHeight>
  </Item></Forecast>`, { code:"VTSE42", id:"future-warning" });
assert.equal(futureWarning.areas[0].cities[0].code,"2320151");
assert.equal(futureWarning.areas[0].areaDetail,"伊良湖岬から東の太平洋沿岸");
assert.equal(futureWarning.areas[0].lastGradeCode,"00");
assert.equal(futureWarning.areas[0].height,"高い");
assert.equal(futureWarning.areas[0].maxWaveData.reportedValueMeters,null);
assert.equal(futureWarning.areas[0].maxWaveData.unit,"m");
assert.equal(futureWarning.areas[0].maxWaveData.condition,"不明");
const futureInfo=report(`<Forecast><Item><Area><Name>岩手県</Name><Code>210</Code><City><Name>宮古市</Name><Code>0320200</Code></City></Area>
  <Station><Name>宮古</Name><Code>21001</Code><HighTideDateTime>2026-07-15T12:30:00+09:00</HighTideDateTime></Station>
  </Item></Forecast>`,{code:"VTSE53",id:"future-info"});
assert.equal(futureInfo.forecastAreas[0].stations[0].name,"宮古");
const offshoreTsunami = report(`<Estimation><Item><Area><Name>岩手県</Name><Code>210</Code></Area>
  <FirstHeight><Condition>早いところでは既に津波到達と推定</Condition></FirstHeight>
  <MaxHeight><DateTime>2026-07-15T11:30:00+09:00</DateTime><TsunamiHeight description="１０ｍ超">10</TsunamiHeight></MaxHeight></Item></Estimation>`,
  { code: "VTSE52", id: "estimate" });
assert.equal(offshoreTsunami.estimatedAreas[0].height, "１０ｍ超");
assert.equal(offshoreTsunami.estimatedAreas[0].arrivalCondition, "早いところでは既に津波到達と推定");
assert.equal(formatTsunamiObservationHeight(observation.observations[0]), "0.4m 上昇中");
assert.equal(formatTsunamiHeight("０．２ｍ未満"), "0.2m未満");
assert.equal(formatTsunamiHeight("１．２ｍ以上"), "1.2m以上");
assert.equal(formatTsunamiHeight("観測中"), "観測中");
assert.equal(formatTsunamiObservationHeight({maxHeight:"１．５ｍ以上",maxHeightTrend:"上昇中"}),"≥1.5m 上昇中");
assert.equal(formatTsunamiObservationHeight({maxHeight:"8.5m",maxHeightCondition:"以上"}),"≥8.5m");
assert.equal(formatTsunamiObservationHeight({maxHeight:"8.5m 以上",maxHeightCondition:"以上"}),"≥8.5m");
assert.equal(formatTsunamiObservationHeight({maxHeight:"",maxHeightCondition:"欠測"}),"欠測");
assert.equal(formatTsunamiObservationHeight({maxHeight:"０．５ｍ",maxHeightCondition:"重要"}),"0.5m");
const missingHeightReport = report(`<Observation><Item><Area><Code>100</Code></Area><Station>
  <Code>10001</Code><Name>釧路</Name><MaxHeight><Condition>観測中</Condition><TsunamiHeight>NaN</TsunamiHeight></MaxHeight>
  </Station></Item></Observation>`, { code: "VTSE51", id: "pending-height" });
assert.equal(formatTsunamiObservationHeight(missingHeightReport.observations[0]), "観測中");
assert.equal(formatTsunamiHeight(undefined), "高さ未発表");
for (const height of ["1m", "3m", "5m", "10m", "10m超", "0.2m未満", "巨大", "高い"])
  assert.equal(getTsunamiForecastHeight({ height }), height);
assert.equal(getTsunamiForecastHeight({ height: "１０ｍ", heightCondition: "超" }), "10m超");
assert.equal(getTsunamiForecastHeight({ height: "１．５ｍ以上" }), "高さ未確認");
assert.equal(getTsunamiForecastHeight({ height: "1.5m", heightCondition: "以上" }), "高さ未確認");
assert.equal(getTsunamiForecastHeight({ height: "1.5m" }), "高さ未確認");
assert.equal(getTsunamiForecastHeight({}), "");
assert.equal(formatTsunamiForecastHeight({ height: "０．２ｍ未満" }), "＜0.2m");
assert.equal(formatTsunamiForecastHeight({ height: "0.2m", heightCondition: "未満" }), "＜0.2m");
assert.equal(formatTsunamiForecastHeight({ height: "10m", heightCondition: "超" }), "10m超");
assert.equal(formatTsunamiForecastHeight({ height: "3m" }), "3m");
assert.ok(getTsunamiObservationMarkerStyle("０．８ｍ").barHeight > getTsunamiObservationMarkerStyle("0.4m").barHeight);
assert.deepEqual(getTsunamiObservationMarkerStyle("1.2m以上"), getTsunamiObservationMarkerStyle("1.2m"));
assert.deepEqual(getTsunamiObservationMarkerStyle("観測中"), { barHeight: 0, color: TSUNAMI_OBSERVING_COLOR });
for (const label of ["津波到達中と推測", "0.2m未満"]) {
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
const importantRising = attachTsunamiMapData({ areas: [], observations: [
  { ...observation.observations[0], maxHeightCondition: "重要" }
], offshoreObservations: [] }, new Map(), stationLookup);
assert.equal(importantRising.mapFeatures[0].properties.tsunamiObservationRising, true);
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
  [getTsunamiLevelColor("advisory"), TSUNAMI_OBSERVING_COLOR]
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
const tsunamiPointLayers = [];
const tsunamiLayerContext = vm.createContext({
  map: { addLayer: layer => tsunamiPointLayers.push(layer) },
  SAMPLE_SOURCE_ID: "sample", SAMPLE_CIRCLE_BASE_RADIUS: 5,
  TSUNAMI_POINT_LAYER_ID: "point", TSUNAMI_MISSING_LAYER_ID: "missing",
  buildTsunamiPendingPointSizeExpression: value => value
});
const pointLayerStart = weatherMapSource.indexOf("    map.addLayer({", weatherMapSource.indexOf("addTsunamiObservationBarLayer(map, SAMPLE_SOURCE_ID)"));
vm.runInContext(weatherMapSource.slice(pointLayerStart,
  weatherMapSource.indexOf("    amedasBarLayer.setup", pointLayerStart)), tsunamiLayerContext);
const pointLayer = tsunamiPointLayers.find(layer => layer.id === "point");
const missingPointLayer = tsunamiPointLayers.find(layer => layer.id === "missing");
assert.equal(pointLayer.paint["circle-stroke-color"], "#050505");
assert.equal(pointLayer.paint["circle-pitch-alignment"], "map");
assert.equal(pointLayer.paint["circle-pitch-scale"], "map");
assert.match(JSON.stringify(pointLayer.filter), /tsunamiObservationPending/);
assert.doesNotMatch(JSON.stringify(pointLayer.filter), /tsunami-offshore|tsunami-coastal/);
assert.equal(missingPointLayer.layout["text-pitch-alignment"], "map");
const coastLayerStart = weatherMapSource.indexOf("id: TSUNAMI_COAST_LINE_LAYER_ID");
const coastLayer = weatherMapSource.slice(coastLayerStart, weatherMapSource.indexOf("map.addLayer(", coastLayerStart));
assert.match(coastLayer, /layout: \{ "line-cap": "round", "line-join": "round" \}/);
assert.match(coastLayer, /"line-opacity": TSUNAMI_COAST_LINE_OPACITY/);
assert.match(coastLayer, /"line-opacity-transition": \{ duration: 0, delay: 0 \}/);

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
  activeEews: [], eewWavesVisible: false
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
assert.match(mapped.mapFeatures[0].properties.popup, /map-detail-card[\s\S]*<dt>最大波<\/dt><dd>0\.4m 上昇中<\/dd>/u);
assert.equal(mapped.mapFeatures[0].properties.label, "0.4m 上昇中");
assert.equal(mapped.mapFeatures[0].properties.tsunamiObservationRising, true);
const barImages = [];
const barCanvasCalls = [];
const previousDocument = globalThis.document;
globalThis.document = { createElement: () => ({
  width: 0, height: 0,
  getContext: () => ({
    beginPath: () => barCanvasCalls.push("begin"),
    moveTo: () => barCanvasCalls.push("move"),
    lineTo: () => barCanvasCalls.push("line"),
    closePath: () => barCanvasCalls.push("close"),
    fill: () => barCanvasCalls.push("fill"),
    setTransform: () => barCanvasCalls.push("transform"),
    scale: () => barCanvasCalls.push("scale"),
    quadraticCurveTo: () => barCanvasCalls.push("curve"),
    stroke: () => barCanvasCalls.push("stroke"),
    getImageData: () => ({})
  })
}) };
try {
  setupTsunamiObservationBarImages({ hasImage: () => false, addImage: (id) => barImages.push(id) }, mapped.mapFeatures);
} finally {
  if (previousDocument === undefined) delete globalThis.document;
  else globalThis.document = previousDocument;
}
assert.ok(barImages.some((id) => id.endsWith("-pointed")));
assert.ok(barCanvasCalls.includes("fill"), "rising bars have a pointed filled tip");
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
      <Category><Kind><Name>津波予報（若干の海面変動）</Name><Code>71</Code></Kind></Category>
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
