import { normalizeWolfxEew } from "./wolfxEew.js";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export const LOCAL_EEW_TEST_SCENARIOS = Object.freeze([
  "forecast",
  "warning",
  "one-point",
  "plum",
  "plum-one-point",
  "assumption",
  "level", "ipf-multiple", "mixed", "accuracy-unknown", "magnitude-unknown", "depth-unknown", "intensity-unknown",
  "transition-one", "transition-assumption", "transition-mixed",
  "two-earthquakes",
  "final",
  "cancel"
]);

export function isLocalEewTestEnvironment(locationLike = globalThis.location) {
  const hostname = String(locationLike?.hostname ?? "").trim().toLowerCase();
  return LOCAL_HOSTNAMES.has(hostname);
}

function formatJstDateTime(timestamp) {
  const date = new Date(timestamp + 9 * 60 * 60 * 1000);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

function buildPayload(scenario, now) {
  const areaType = ["warning", "plum"].includes(scenario) ? "警報" : "予報";
  const common = {
    Title: "緊急地震速報（予報）",
    CodeType: "JMA_EEW",
    Issue: { Source: "気象庁", Status: "通常" },
    EventID: `LOCAL-EEW-TEST-${scenario}`,
    Serial: 1,
    AnnouncedTime: formatJstDateTime(now),
    OriginTime: formatJstDateTime(now - 15_000),
    Hypocenter: "茨城県南部",
    Latitude: 36.05,
    Longitude: 140.12,
    Depth: 40,
    Magnitude: 5.8,
    Accuracy: { Epicenter: "IPF法(3点)", Depth: "IPF法(3点)" },
    MaxIntensity: "5弱",
    isWarn: false,
    isFinal: false,
    isCancel: false,
    isAssumption: false,
    WarnArea: [
      { Code: "311", Chiiki: "茨城県南部", Shindo1: "6弱", Shindo2: "5弱", Type: areaType, Arrive: false },
      { Code: "310", Chiiki: "茨城県北部", Shindo1: "5弱", Shindo2: "4", Type: areaType, Arrive: false }
    ]
  };

  if (scenario === "forecast") return common;
  if (scenario === "two-earthquakes") return { ...common, Title: "同時発生EEWテスト" };
  if (scenario === "level") return { ...common, CodeType: "最大予測震度のみの緊急地震速報", Accuracy: {}, Magnitude: 0, Depth: 10, Hypocenter: "震源調査中" };
  if (scenario === "ipf-multiple") return { ...common, Serial: 2, OriginalText: "3観測点のデータによる解析" };
  if (scenario === "mixed") return { ...common, OriginalText: "IPF法とPLUM法を併用" };
  if (scenario === "accuracy-unknown") return { ...common, Accuracy: {} };
  if (scenario === "magnitude-unknown") return { ...common, Magnitude: null };
  if (scenario === "depth-unknown") return { ...common, Depth: null };
  if (scenario === "intensity-unknown") return { ...common, MaxIntensity: null, WarnArea: [] };
  if (scenario === "warning") return { ...common, Title: "緊急地震速報（警報）", isWarn: true, MaxIntensity: "6弱" };
  if (scenario === "one-point") {
    return { ...common, MaxIntensity: "3", OriginalText: "1観測点の解析結果に基づく緊急地震速報（予報）" };
  }
  if (scenario === "plum") {
    return { ...common, isWarn: true, isPlum: true, isAssumption: true, OriginalText: "PLUM法による緊急地震速報（警報）" };
  }
  if (scenario === "plum-one-point") {
    return { ...common, isWarn: true, isPlum: true, isAssumption: true, OriginalText: "PLUM法による緊急地震速報（警報）。PLUM法予想が1点精度" };
  }
  if (scenario === "assumption") {
    return { ...common, isAssumption: true, OriginalText: "仮定震源要素を使用した緊急地震速報（予報）" };
  }
  if (scenario === "final") return { ...common, Serial: 5, isFinal: true };
  if (scenario === "cancel") {
    return { ...common, Serial: 4, isCancel: true, Latitude: null, Longitude: null, Depth: null, Magnitude: null, WarnArea: [] };
  }
  return null;
}

export function createLocalEewTestEvent(scenario, { now = Date.now(), step = 0 } = {}) {
  if (!LOCAL_EEW_TEST_SCENARIOS.includes(scenario)) return null;
  const transitions = { "transition-one": ["one-point", "ipf-multiple"], "transition-assumption": ["assumption", "forecast"], "transition-mixed": ["forecast", "mixed"] };
  const payload = buildPayload(transitions[scenario]?.[Math.min(1, step)] ?? scenario, now);
  if (transitions[scenario]) { payload.EventID = `LOCAL-EEW-TEST-${scenario}`; payload.Serial = step + 1; }
  const event = normalizeWolfxEew(payload, {
    receivedAt: now,
    transport: "local-test"
  });
  if (!event) return null;
  return {
    ...event,
    source: "ローカルEEW動作テスト",
    isLocalTest: true
  };
}

export function createLocalEewTestEvents(scenario, { now = Date.now(), step = 0 } = {}) {
  if (scenario !== "two-earthquakes") {
    const event = createLocalEewTestEvent(scenario, { now, step });
    return event ? [event] : [];
  }

  const first = createLocalEewTestEvent("warning", { now });
  const second = createLocalEewTestEvent("warning", { now: now - 7_000 });
  return [
    {
      ...first,
      eventId: "LOCAL-EEW-TEST-TWO-IBARAKI",
      title: "緊急地震速報（警報）",
      hypocenter: "茨城県南部",
      coordinates: [140.12, 36.05],
      originTime: new Date(now - 15_000).toISOString(),
      announcedTime: new Date(now - 2_000).toISOString(),
      magnitude: 5.8,
      depth: 40,
      maxIntensity: "5-",
      serial: 1
    },
    {
      ...second,
      eventId: "LOCAL-EEW-TEST-TWO-CHIBA",
      title: "緊急地震速報（警報）",
      hypocenter: "千葉県北西部",
      coordinates: [139.95, 35.75],
      originTime: new Date(now - 8_000).toISOString(),
      announcedTime: new Date(now).toISOString(),
      magnitude: 4.9,
      depth: 25,
      maxIntensity: "4",
      warnAreas: second.warnAreas.map((area, index) => ({
        ...area,
        code: index === 0 ? "312" : "313",
        name: index === 0 ? "千葉県北西部" : "千葉県北東部",
        from: "3",
        to: "4"
      })),
      serial: 1
    }
  ];
}
