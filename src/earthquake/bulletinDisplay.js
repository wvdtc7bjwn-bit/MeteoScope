import { getEarthquakeReportStage, formatEarthquakeHypocenterText } from "../earthquakeFormat.js";
import { isNewEarthquakeReport, isSameEarthquake, mergeRealtimeEarthquakes, normalizeRealtimeIntensity, shouldShowEarthquakeBulletinOnMap } from "./realtimeEarthquake.js";

export const EARTHQUAKE_BULLETIN_MAP_MS = 10_000;
const ranks = ["1", "2", "3", "4", "5-", "5+", "6-", "6+", "7"];
const label = value => String(value).replace("-", "弱").replace("+", "強");

export function formatEarthquakeBulletin(report) {
  const stage = getEarthquakeReportStage(report);
  const title = stage === 10 ? "震度速報" : stage === 20 ? "震源に関する情報" : "震源・震度情報";
  const groups = new Map();
  const areas = report?.intensityAreas?.length ? report.intensityAreas
    : report?.intensityAreaFeatures?.length ? report.intensityAreaFeatures.map(feature => feature.properties)
    : report?.intensityStations ?? [];
  for (const area of areas) {
    const value = area.intensity ?? area.intensityShort;
    const intensity = ranks.includes(String(value)) ? String(value) : normalizeRealtimeIntensity(value);
    const name = String(area.areaName || area.name || area.cityName || area.stationName || "").trim();
    if (!intensity || !name) continue;
    if (!groups.has(intensity)) groups.set(intensity, new Set());
    groups.get(intensity).add(name);
  }
  const observations = [...groups].sort(([a], [b]) => ranks.indexOf(b) - ranks.indexOf(a))
    .map(([intensity, names]) => `${[...names].join("、")} 震度${label(intensity)}`);
  const facts = [];
  if (stage >= 20) {
    facts.push(`震源は${formatEarthquakeHypocenterText(report)}`);
    if (report.magnitude && report.magnitude !== "--") facts.push(`M${String(report.magnitude).replace(/^M\s*/i, "")}`);
    if (Number.isFinite(report.depth)) facts.push(`深さ${report.depth}km`);
  }
  if (!observations.length && report?.maxIntensity) observations.push(`最大震度${label(report.maxIntensity)}`);
  return { title, message: [...facts, ...observations].join("　") || "震度調査中" };
}

// 確定震度の発表後はテロップを終了し、地図の表示時間は維持する。
export function createEarthquakeBulletinDisplay({
  now = () => Date.now(), setTimer = setTimeout, clearTimer = clearTimeout, onChange = () => {}
} = {}) {
  let report = null, mapUntil = 0, timer = null;
  function notify(mapVisible) {
    onChange(report, mapVisible, Boolean(report && getEarthquakeReportStage(report) !== 30));
  }
  function clear() {
    if (timer !== null) clearTimer(timer);
    timer = null; report = null; mapUntil = 0;
    notify(false);
  }
  return {
    accept(incoming, previous = [], { activeEew = false } = {}) {
      const stage = getEarthquakeReportStage(incoming);
      if (![10, 20, 30].includes(stage) || !isNewEarthquakeReport(incoming, previous)) return false;
      const same = report && isSameEarthquake(report, incoming);
      if (stage === 20 && !same) return false;
      if (!activeEew && !report) return false;
      const issued = Date.parse(incoming.reportTimeRaw ?? "");
      if (!Number.isFinite(issued) || (now() - issued > 120_000 && !(stage === 30 && same)) || issued - now() > 30_000) return false;
      const merged = mergeRealtimeEarthquakes(same ? [report] : previous, [incoming])
        .find(item => isSameEarthquake(item, incoming));
      if (!merged) return false;
      report = merged;
      if (stage === 30 && same && now() - issued > 120_000) {
        if (timer !== null) clearTimer(timer);
        timer = null; mapUntil = 0;
        notify(false);
        return true;
      }
      if (stage === 20) {
        notify(now() < mapUntil);
        return true;
      }
      if (!shouldShowEarthquakeBulletinOnMap(incoming)) return false;
      if (timer !== null) clearTimer(timer);
      if (!activeEew && !same) {
        timer = null; mapUntil = 0;
        notify(false);
        return true;
      }
      mapUntil = now() + EARTHQUAKE_BULLETIN_MAP_MS;
      timer = setTimer(() => {
        timer = null; mapUntil = 0;
        notify(false);
      }, EARTHQUAKE_BULLETIN_MAP_MS);
      notify(true);
      return true;
    },
    get: () => report,
    isMapVisible: item => Boolean(report && item === report && now() < mapUntil),
    clear
  };
}
