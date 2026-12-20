import { parseJstDateTime } from "./utils/jstDateTime.js";
import { formatComparisonNotation } from "./utils/comparisonNotation.js";

const TSUNAMI_JST_PARTS = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});

// Keep the date in every tsunami time label, including across midnight.
export function formatTsunamiDisplayTime(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  // Some older records contain only a clock time. Do not invent a date for them.
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/u.test(text)) return text;
  const iso = parseJstDateTime(text);
  if (!iso) return text;
  const parts = Object.fromEntries(TSUNAMI_JST_PARTS.formatToParts(new Date(iso))
    .map(part => [part.type, part.value]));
  const seconds = new Date(iso).getUTCSeconds();
  return `${Number(parts.day)}日 ${parts.hour}:${parts.minute}${seconds ? `:${String(seconds).padStart(2, "0")}` : ""}`;
}

export function formatTsunamiArrivalTime(area, fallback = "未発表") {
  const time = formatTsunamiDisplayTime(area?.arrivalTime);
  const condition = String(area?.arrivalCondition ?? "").trim();
  return [condition, time].filter(Boolean).join(" · ") || fallback;
}

export const TSUNAMI_OBSERVATION_COLOR = "#50c7ef";
export const TSUNAMI_OBSERVING_COLOR = "#ff2b12";
export const MAX_TSUNAMI_OBSERVATION_BAR_HEIGHT = 80;
const TSUNAMI_OBSERVATION_PIXELS_PER_METRE = 160;
const WEAK_TSUNAMI_OBSERVATION_BAR_HEIGHT = 10;

const TSUNAMI_LEVELS = {
  "major-warning": { label: "大津波警報", color: "#b400ff", rank: 4, lineWidth: 8.5 },
  warning: { label: "津波警報", color: "#ff2b12", rank: 3, lineWidth: 7 },
  advisory: { label: "津波注意報", color: "#f4d000", rank: 2, lineWidth: 6 },
  forecast: { label: "津波予報", color: TSUNAMI_OBSERVATION_COLOR, rank: 1, lineWidth: 4.5 },
  none: { label: "発表終了", color: "#8594a6", rank: 0, lineWidth: 2 }
};

const TSUNAMI_OBSERVATION_STYLES = {
  coastal: { label: "沿岸津波観測", markerType: "tsunami-coastal" },
  offshore: { label: "沖合津波観測", markerType: "tsunami-offshore" }
};

export function getTsunamiLevelLabel(level) {
  return TSUNAMI_LEVELS[level]?.label ?? "津波情報";
}

export function getTsunamiLevelColor(level) {
  return TSUNAMI_LEVELS[level]?.color ?? TSUNAMI_LEVELS.none.color;
}

export function getTsunamiLevelRank(level) {
  return TSUNAMI_LEVELS[level]?.rank ?? 0;
}

export function getTsunamiAreaChangeLabel(previousLevel, level) {
  if (!previousLevel || previousLevel === level) return "";
  // Forecast issuance and ending do not represent a warning-level change.
  if ((previousLevel === "none" && level === "forecast")
    || (previousLevel === "forecast" && level === "none")) return "";
  if (level === "none") return "解除";
  if (previousLevel === "none") return "新規発表";
  return getTsunamiLevelRank(level) > getTsunamiLevelRank(previousLevel) ? "引き上げ" : "引き下げ";
}

export function getHighestTsunamiLevel(areas = []) {
  const level = [...areas].sort((a,b) => getTsunamiLevelRank(b.level)-getTsunamiLevelRank(a.level))[0]?.level ?? "none";
  return getTsunamiLevelRank(level) > 0 ? level : areas.some(area => area.level === "unknown") ? "unknown" : level;
}

export function getTsunamiForecastDeadline(report) {
  if (report?.isCancellation || ["withdrawn", "取消"].includes(report?.status)) return NaN;
  const areas = (report?.areas ?? []).filter(area => area.level !== "none");
  if (!areas.length || areas.some(area => area.level !== "forecast")) return NaN;
  return Date.parse(parseJstDateTime(report.validDateTimeRaw) ?? "");
}

export function getTsunamiLevelLineWidth(level) {
  return TSUNAMI_LEVELS[level]?.lineWidth ?? TSUNAMI_LEVELS.none.lineWidth;
}

export function formatTsunamiHeight(value) {
  const height = String(value ?? "").trim() || "高さ未発表";
  return height.replace(/[０-９．ｍ]/gu, (character) => character.normalize("NFKC"));
}

// VTSE41 forecast heights use JMA's published categories. Observation values
// have a separate formatter and may legitimately include a lower bound.
export function getTsunamiForecastHeight(area) {
  const raw = String(area?.height || area?.maxWaveData?.text || "").trim();
  const condition = String(area?.heightCondition || area?.maxWaveData?.heightCondition || area?.maxWaveData?.condition || "").trim();
  const qualifier = condition.normalize("NFKC");
  let value = (raw || (["巨大", "高い"].includes(condition) ? condition : "")).normalize("NFKC").replace(/\s+/gu, "");
  if (!value) return "";
  if (["以上", "≧", "≥"].includes(qualifier)) return "高さ未確認";
  if (["超", "未満"].includes(qualifier) && !value.endsWith(qualifier)) value += qualifier;
  return /^(?:1m|3m|5m|10m|10m超|0\.2m未満|巨大|高い|若干の海面変動)$/u.test(value)
    ? value : "高さ未確認";
}

export function formatTsunamiForecastHeight(area) {
  const height = getTsunamiForecastHeight(area);
  return formatComparisonNotation(height);
}

// A missing first wave does not imply that the maximum wave is missing.
export function getTsunamiObservedFirstWaveDetail(observation) {
  const condition = String(observation?.arrivalCondition ?? "").trim();
  const normalized = condition.normalize("NFKC").replace(/^(?:第1波|第一波)\s*/u, "");
  if (["識別不能", "観測不能", "欠測"].includes(normalized)) return normalized;
  const time = String(observation?.arrivalTime ?? "").trim();
  if (time) return [formatTsunamiDisplayTime(time), observation?.firstWavePolarity].filter(Boolean).join(" · ");
  return condition;
}

export function formatTsunamiObservedFirstWaveLabel(observation) {
  const detail = getTsunamiObservedFirstWaveDetail(observation);
  if (!detail) return "";
  if (detail === "識別不能") return "第1波識別不能";
  return detail === "観測不能" ? "第一波観測不能" : `第1波 ${detail}`;
}

export function formatTsunamiObservationHeight(observation) {
  const height = formatTsunamiHeight(observation?.maxHeight).normalize("NFKC");
  const condition = String(observation?.maxHeightCondition ?? "").trim();
  const lowerBound = height.match(/^(?:[≥≧]\s*)?(\d+(?:\.\d+)?)\s*m\s*以上$/u)
    || (/^(?:以上|≥|≧)$/u.test(condition)
      ? height.match(/^(?:[≥≧]\s*)?(\d+(?:\.\d+)?)\s*m$/u) : null);
  const base = lowerBound ? `≥${lowerBound[1]}m`
    : height === "高さ未発表" ? condition || height
      : condition && condition !== "重要" ? `${height} ${condition}` : height;
  const display = formatComparisonNotation(base);
  return observation?.maxHeightTrend === "上昇中" && base !== "観測中" && base !== "高さ未発表"
    ? `${display} 上昇中` : display;
}

export function getTsunamiObservationMarkerStyle(value) {
  const height = formatTsunamiHeight(value);
  if (height === "観測中") return { barHeight: 0, color: TSUNAMI_OBSERVING_COLOR };
  if (height === "微弱") {
    return { barHeight: WEAK_TSUNAMI_OBSERVATION_BAR_HEIGHT, color: TSUNAMI_OBSERVATION_COLOR };
  }
  const metres = Number(height.match(/^(\d+(?:\.\d+)?)\s*(?:m|メートル)?\s*(?:以上|超)?$/u)?.[1]);
  if (!Number.isFinite(metres) || metres <= 0) return { barHeight: 0, color: TSUNAMI_OBSERVATION_COLOR };
  const level = metres > 3 ? "major-warning"
    : metres > 1 ? "warning"
    : metres >= 0.2 ? "advisory" : null;
  return {
    barHeight: metres * TSUNAMI_OBSERVATION_PIXELS_PER_METRE,
    color: level ? getTsunamiLevelColor(level) : TSUNAMI_OBSERVATION_COLOR
  };
}

export function getTsunamiObservationStyle(offshore = false) {
  return TSUNAMI_OBSERVATION_STYLES[offshore ? "offshore" : "coastal"];
}

export function classifyEarthquakeTsunamiComment(
  comment,
  activeLevel = "",
  isCancellation = false
) {
  const text = String(comment ?? "").trim();
  if (/津波の心配はありません/u.test(text)) {
    return { level: "none", label: "津波の心配なし" };
  }
  if (/若干の海面変動/u.test(text)) {
    return { level: "forecast", label: "若干の海面変動" };
  }
  if (/津波(?:警報等|警報・注意報)[\s\S]*発表中/u.test(text)) {
    if (isCancellation) {
      return { level: "none", label: "解除" };
    }
    const level = ["major-warning", "warning", "advisory"].includes(activeLevel)
      ? activeLevel
      : "warning";
    return { level, label: "津波警報等発表中" };
  }
  if (/津波(?:の(?:有無|影響)|発生の有無)[^。！？\n]*調査中/u.test(text)) {
    return { level: "unknown", label: "津波調査中" };
  }
  return null;
}
