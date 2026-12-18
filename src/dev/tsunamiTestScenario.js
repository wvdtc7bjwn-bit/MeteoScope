import {
  attachTsunamiMapData,
  buildTsunamiAreaLookup,
  buildTsunamiStationLookup
} from "../jma/earthquakeXml.js";
import { getHighestTsunamiLevel } from "../tsunami.js";
import { createTohoku2011TsunamiReport } from "./tohoku2011Tsunami.js";

const TEST_SCENARIOS = {
  none: {
    label: "警報なし",
    headline: "現在発表中の津波警報・注意報はありません。",
    areas: [],
    observations: [],
    offshoreObservations: []
  },
  forecast: {
    label: "津波予報",
    headline: "若干の海面変動が予想されます。",
    areas: [
      ["300", "茨城県", "forecast", "津波予報", "0.2m未満"],
      ["310", "千葉県九十九里・外房", "forecast", "津波予報", "0.2m未満"]
    ],
    observations: [],
    offshoreObservations: []
  },
  advisory: {
    label: "津波注意報",
    headline: "津波注意報を発表しました。海岸や河口から離れてください。",
    areas: [
      ["300", "茨城県", "advisory", "津波注意報", "1m"],
      ["310", "千葉県九十九里・外房", "advisory", "津波注意報", "1m"],
      ["320", "伊豆諸島", "advisory", "津波注意報", "1m"]
    ],
    observations: [],
    offshoreObservations: []
  },
  warning: {
    label: "津波警報",
    headline: "津波警報を発表しました。沿岸部や川沿いから直ちに避難してください。",
    areas: [
      ["300", "茨城県", "warning", "津波警報", "3m"],
      ["310", "千葉県九十九里・外房", "warning", "津波警報", "3m"],
      ["330", "相模湾・三浦半島", "advisory", "津波注意報", "1m"],
      ["320", "伊豆諸島", "advisory", "津波注意報", "1m"]
    ],
    observations: [],
    offshoreObservations: []
  },
  "major-warning": {
    label: "大津波警報",
    headline: "大津波警報を発表しました。直ちに高台や避難ビルへ避難してください。",
    areas: [
      ["300", "茨城県", "major-warning", "大津波警報", "5m"],
      ["310", "千葉県九十九里・外房", "warning", "津波警報", "3m"],
      ["330", "相模湾・三浦半島", "warning", "津波警報", "3m"],
      ["320", "伊豆諸島", "advisory", "津波注意報", "1m"]
    ],
    observations: [],
    offshoreObservations: []
  },
  observation: {
    label: "津波観測あり",
    headline: "津波を観測しています。警報・注意報が解除されるまで安全な場所にいてください。",
    areas: [
      ["300", "茨城県", "warning", "津波警報", "3m"],
      ["310", "千葉県九十九里・外房", "advisory", "津波注意報", "1m"]
    ],
    observations: [
      ["30001", "300", "茨城県", "大洗", "微弱"],
      ["30020", "300", "茨城県", "神栖市鹿島港", "0.4m"],
      ["31001", "310", "千葉県九十九里・外房", "銚子", "0.1m"]
    ],
    offshoreObservations: [
      ["30050", "300", "茨城県", "茨城沖90kmA", "観測中"]
    ]
  }
};

// Local-only examples exercise the distinct forecast, observation and estimate
// sections without feeding test packets into either live source store.
Object.assign(TEST_SCENARIOS, {
  rising: { ...TEST_SCENARIOS.observation, label: "波高上昇中", observations: [
    ["30001", "300", "茨城県", "大洗", "1.5m以上"] ], observationTrend: "上昇中" },
  missing: { ...TEST_SCENARIOS.observation, label: "欠測・微弱", observations: [
    ["30001", "300", "茨城県", "大洗", "欠測"], ["30020", "300", "茨城県", "神栖市鹿島港", "微弱"] ], offshoreObservations: [] },
  qualitative: { ...TEST_SCENARIOS["major-warning"], label: "定性的な高さ", areas: [
    ["300", "茨城県", "major-warning", "大津波警報", "巨大"],
    ["310", "千葉県九十九里・外房", "warning", "津波警報", "高い"] ] },
  lowerBound: { ...TEST_SCENARIOS["major-warning"], label: "10m超", areas: [
    ["300", "茨城県", "major-warning", "大津波警報", "10m超"],
    ["310", "千葉県九十九里・外房", "warning", "津波警報", "3m"] ] },
  forecastStations: { ...TEST_SCENARIOS.warning, label: "地点別到達予想・満潮", forecastStations: [
    ["300", "茨城県", "30001", "大洗"], ["300", "茨城県", "30020", "神栖市鹿島港"] ] },
  estimation: { ...TEST_SCENARIOS.observation, label: "沖合観測に基づく沿岸推定", estimatedAreas: [
    ["300", "茨城県", "5m"], ["310", "千葉県九十九里・外房", "10m超"] ] },
  partialClear: { ...TEST_SCENARIOS.warning, label: "一部解除", areas: [
    ["300", "茨城県", "none", "解除", ""], ["310", "千葉県九十九里・外房", "advisory", "津波注意報", "1m"] ] },
  allClear: { ...TEST_SCENARIOS.none, label: "全解除", headline: "津波警報・注意報は解除されました。", isCancellation: true },
  manyStations: { ...TEST_SCENARIOS.observation, label: "55地点表示", observations: Array.from({length:55}, (_,i) => [
    `test-${i+1}`, "300", "茨城県", `テスト観測点${i+1}`, `${(i%5+1)/10}m`]) }
});

const TEST_SCENARIO_KEYS = new Set([...Object.keys(TEST_SCENARIOS), "noto2024", "tohoku2011"]);

// JMA's 2024-01-01 21:30 briefing: warning areas as announced at 20:30,
// and the listed coastal observations as announced at 20:40. This is a
// fixed historical display, not a reconstruction of an individual XML packet.
const NOTO_2024_SOURCE = "https://www.jma.go.jp/jma/press/2401/01c/kaisetsu202401012130.pdf";
const NOTO_2024_WARNING_AREAS = [
  ["240", "山形県"], ["340", "新潟県上中下越"], ["341", "佐渡"],
  ["350", "富山県"], ["360", "石川県能登"], ["361", "石川県加賀"],
  ["370", "福井県"], ["520", "兵庫県北部"]
];
const NOTO_2024_ADVISORY_AREAS = [
  ["102", "北海道太平洋沿岸西部"], ["110", "北海道日本海沿岸北部"],
  ["111", "北海道日本海沿岸南部"], ["200", "青森県日本海沿岸"],
  ["230", "秋田県"], ["500", "京都府"], ["540", "鳥取県"],
  ["550", "島根県出雲・石見"], ["551", "隠岐"],
  ["700", "山口県日本海沿岸"], ["711", "福岡県日本海沿岸"],
  ["720", "佐賀県北部"], ["731", "壱岐・対馬"]
];
const NOTO_2024_OBSERVATIONS = [
  ["36020", "360", "石川県能登", "輪島港", "16:10", "16:21", "1.2m以上"],
  ["36101", "361", "石川県加賀", "金沢", "", "19:09", "0.9m"],
  ["24001", "240", "山形県", "酒田", "17:12", "19:08", "0.8m"],
  ["35001", "350", "富山県", "富山", "16:13", "16:35", "0.8m"],
  ["11121", "111", "北海道日本海沿岸南部", "瀬棚港", "17:54", "18:26", "0.6m"],
  ["11123", "111", "北海道日本海沿岸南部", "奥尻島奥尻港", "", "18:07", "0.5m"],
  ["36021", "360", "石川県能登", "七尾港", "16:37", "18:59", "0.5m"],
  ["37020", "370", "福井県", "敦賀港", "17:33", "20:28", "0.5m"],
  ["24030", "240", "山形県", "飛島", "16:57", "17:52", "0.4m"],
  ["34030", "340", "新潟県上中下越", "柏崎市鯨波", "16:31", "16:36", "0.4m"],
  ["52001", "520", "兵庫県北部", "豊岡市津居山", "", "19:20", "0.4m"],
  ["11102", "111", "北海道日本海沿岸南部", "江差", "17:55", "19:45", "0.3m"],
  ["20001", "200", "青森県日本海沿岸", "深浦", "17:02", "18:04", "0.3m"],
  ["34001", "340", "新潟県上中下越", "新潟", "16:56", "17:09", "0.3m"]
];

function createNoto2024Report() {
  const makeArea = ([code, name], level, grade, gradeCode) => ({
    code, name, level, grade, gradeCode, lastGrade: "", arrivalTime: "",
    arrivalCondition: "", height: "", heightCondition: "", reportTime: "2024/01/01 20:30"
  });
  return {
    id: "historical-noto-20240101", eventId: "historical-noto-20240101",
    title: "過去の記録：令和6年能登半島地震",
    headline: "2024年1月1日の過去の発表です。現在の津波情報ではありません。",
    reportTime: "2024/01/01 20:40", reportTimeRaw: "2024-01-01T11:40:00.000Z",
    targetDateTime: "2024/01/01 20:40", validDateTime: "",
    earthquakes: [{ hypocenterName: "石川県能登地方", coordinates: [137.2533, 37.495],
      depth: 16, magnitude: "M7.6", eventTime: "2024/01/01 16:10" }],
    areas: [
      ...NOTO_2024_WARNING_AREAS.map((area) => makeArea(area, "warning", "津波警報", "51")),
      ...NOTO_2024_ADVISORY_AREAS.map((area) => makeArea(area, "advisory", "津波注意報", "62"))
    ],
    observations: NOTO_2024_OBSERVATIONS.map((
      [stationCode, areaCode, areaName, stationName, arrivalTime, maxHeightTime, maxHeight]
    ) => ({ id: stationCode, stationCode, areaCode, areaName, stationName,
      offshore: false, arrivalTime, arrivalCondition: "", maxHeightTime, maxHeight,
      maxHeightCondition: "", reportTime: "2024/01/01 20:40" })),
    offshoreObservations: [], forecastAreas: [], estimatedAreas: [],
    highestLevel: "warning", isCancellation: false, isActive: true,
    sourceUrls: [NOTO_2024_SOURCE], mapFeatures: [], isTestScenario: true,
    testScenarioKey: "noto2024", testScenarioLabel: "能登半島地震（過去の記録）"
  };
}

export function getLocalTsunamiTestScenario(search = "") {
  const key = new URLSearchParams(search).get("tsunamiTest") ?? "";
  return TEST_SCENARIO_KEYS.has(key) ? key : "";
}

export function createLocalTsunamiTestReport(
  scenarioKey,
  { now = new Date(), eventId = "local-tsunami-test" } = {}
) {
  if (scenarioKey === "noto2024") return createNoto2024Report();
  if (scenarioKey === "tohoku2011") return createTohoku2011TsunamiReport();
  const scenario = TEST_SCENARIOS[scenarioKey];
  if (!scenario) return null;

  const reportTime = formatJstDateTime(now);
  const reportTimeRaw = now.toISOString();
  const arrivalTime = formatJstTime(new Date(now.getTime() + 20 * 60 * 1000));
  const observationTime = formatJstTime(new Date(now.getTime() - 5 * 60 * 1000));
  const areas = scenario.areas.map(([code, name, level, grade, height]) => ({
    code,
    name,
    grade,
    gradeCode: getGradeCode(level),
    level,
    lastGrade: "",
    arrivalTime,
    arrivalCondition: "",
    height,
    heightCondition: ""
  }));
  const observations = scenario.observations.map((entry) => buildObservation(entry, {
    offshore: false,
    observationTime
  }));
  if (scenarioKey === "manyStations") {
    const station = observations.find(row => row.stationCode === "test-17");
    if (station) {
      station.arrivalTime = "";
      station.arrivalCondition = "第１波識別不能";
    }
  }
  const offshoreObservations = scenario.offshoreObservations.map((entry) => buildObservation(entry, {
    offshore: true,
    observationTime
  }));
  if (scenario.observationTrend) observations.forEach(row => { row.maxHeightTrend = scenario.observationTrend; });
  const forecastAreas = (scenario.forecastStations ?? []).reduce((groups,[areaCode,areaName,code,name]) => {
    const group = groups.find(item => item.areaCode === areaCode);
    const station = {code,name,arrivalTime,highTideTime:formatJstTime(new Date(now.getTime()+90*60000))};
    if (group) group.stations.push(station);
    else groups.push({areaCode,areaName,stations:[station],reportTime});
    return groups;
  },[]);
  const estimatedAreas = (scenario.estimatedAreas ?? []).map(([areaCode,areaName,maxHeight]) => ({
    areaCode,areaName,arrivalTime,maxHeightTime:observationTime,maxHeight,reportTime
  }));
  const highestLevel = getHighestTsunamiLevel(areas);

  return {
    id: eventId,
    eventId,
    title: `LOCAL TEST: ${scenario.label}`,
    headline: scenario.headline,
    reportTime,
    reportTimeRaw,
    targetDateTime: reportTime,
    validDateTime: "",
    earthquakes: areas.length ? [{
      hypocenterName: "茨城県沖",
      coordinates: [141.3, 36.4],
      depth: 20,
      magnitude: "M7.6",
      eventTime: formatJstDateTime(new Date(now.getTime() - 10 * 60 * 1000))
    }] : [],
    areas,
    observations,
    offshoreObservations,
    forecastAreas,
    estimatedAreas,
    highestLevel,
    isCancellation: Boolean(scenario.isCancellation),
    isActive: ["major-warning", "warning", "advisory"].includes(highestLevel),
    sourceUrls: [],
    mapFeatures: [],
    isTestScenario: true,
    testScenarioKey: scenarioKey,
    testScenarioLabel: scenario.label
  };
}

export function buildLocalTsunamiTestData(
  data,
  scenarioKey,
  tsunamiAreaGeoJson,
  stationData,
  { now = new Date() } = {}
) {
  const report = createLocalTsunamiTestReport(scenarioKey, { now });
  if (!report) return data;

  const areaLookup = buildTsunamiAreaLookup(tsunamiAreaGeoJson);
  const stationLookup = buildTsunamiStationLookup(stationData);
  const tsunami = attachTsunamiMapData(report, areaLookup, stationLookup);

  return {
    ...data,
    tsunami,
    tsunamiStatus: "available",
    tsunamiTestScenario: scenarioKey
  };
}

export async function applyLocalTsunamiTestScenario(
  data,
  {
    search = globalThis.location?.search ?? "",
    fetchImpl = globalThis.fetch,
    now = new Date()
  } = {}
) {
  const scenarioKey = getLocalTsunamiTestScenario(search);
  if (!scenarioKey) return data;
  if (typeof fetchImpl !== "function") return data;

  const [areaResponse, stationResponse] = await Promise.all([
    fetchImpl("/data/jma-tsunami-forecast-areas.geojson"),
    fetchImpl("/data/jma-tsunami-observation-stations.json")
  ]);
  if (!areaResponse.ok || !stationResponse.ok) {
    throw new Error("Local tsunami test assets unavailable");
  }
  const [areaGeoJson, stationData] = await Promise.all([
    areaResponse.json(),
    stationResponse.json()
  ]);
  mountLocalTsunamiTestControl(scenarioKey);
  return buildLocalTsunamiTestData(data, scenarioKey, areaGeoJson, stationData, { now });
}

function buildObservation(
  [stationCode, areaCode, areaName, stationName, maxHeight],
  { offshore, observationTime }
) {
  return {
    id: stationCode,
    areaCode,
    areaName,
    stationCode,
    stationName,
    offshore,
    sensor: offshore ? "海底津波計" : "",
    arrivalTime: observationTime,
    arrivalCondition: "",
    maxHeightTime: observationTime,
    maxHeight,
    maxHeightCondition: ""
  };
}

function getGradeCode(level) {
  if (level === "major-warning") return "53";
  if (level === "warning") return "51";
  if (level === "advisory") return "62";
  if (level === "forecast") return "";
  return "00";
}

function formatJstDateTime(date) {
  const parts = getJstParts(date);
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
}

function formatJstTime(date) {
  const parts = getJstParts(date);
  return `${parts.hour}:${parts.minute}`;
}

function getJstParts(date) {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function mountLocalTsunamiTestControl(activeScenario) {
  if (typeof document === "undefined") return;
  document.getElementById("local-tsunami-test-control")?.remove();

  const control = document.createElement("aside");
  control.id = "local-tsunami-test-control";
  control.className = "local-tsunami-test-control";
  control.setAttribute("aria-label", "ローカル津波テスト");
  control.innerHTML = `
    <strong>LOCAL TEST</strong>
    <label>
      <span>津波</span>
      <select aria-label="津波テストシナリオ">
        <option value="">実データに戻す</option>
        <option value="none">警報なし</option>
        <option value="forecast">予報</option>
        <option value="advisory">注意報</option>
        <option value="warning">警報</option>
        <option value="major-warning">大津波警報</option>
        <option value="observation">観測あり</option>
        <option value="rising">上昇中</option>
        <option value="missing">欠測・微弱</option>
        <option value="qualitative">巨大・高い</option>
        <option value="lowerBound">10m超</option>
        <option value="forecastStations">地点別予想・満潮</option>
        <option value="estimation">沿岸推定</option>
        <option value="partialClear">一部解除</option>
        <option value="allClear">全解除</option>
        <option value="manyStations">55地点</option>
        <option value="noto2024">2024年能登半島地震（固定）</option>
        <option value="tohoku2011">2011年東日本大震災（気象庁資料）</option>
      </select>
    </label>
  `;
  const select = control.querySelector("select");
  select.value = activeScenario;
  select.addEventListener("change", () => {
    const url = new URL(globalThis.location.href);
    if (select.value) url.searchParams.set("tsunamiTest", select.value);
    else url.searchParams.delete("tsunamiTest");
    globalThis.location.assign(url);
  });
  document.body.append(control);
}
