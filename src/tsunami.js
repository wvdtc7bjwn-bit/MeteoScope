import { parseJstDateTime } from "./utils/jstDateTime.js";

export const TSUNAMI_OBSERVATION_COLOR = "#50c7ef";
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

export function getTsunamiObservationMarkerStyle(value) {
  const height = formatTsunamiHeight(value);
  if (height === "微弱") {
    return { barHeight: WEAK_TSUNAMI_OBSERVATION_BAR_HEIGHT, color: TSUNAMI_OBSERVATION_COLOR };
  }
  const metres = Number(height.match(/^(\d+(?:\.\d+)?)\s*(?:m|メートル)?\s*(?:以上)?$/u)?.[1]);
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
