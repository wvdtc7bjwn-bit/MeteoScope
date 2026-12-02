import { fetchJson } from "./jmaClient.js";

const HIMAWARI_TILE_BASE = "https://www.jma.go.jp/bosai/himawari/data/satimg";
const HIMAWARI_TIMESTAMP_PATTERN = /^\d{14}$/;
const HIMAWARI_TIME_OPTIONS = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tokyo"
};
const himawariMinuteFormatter = new Intl.DateTimeFormat("ja-JP", HIMAWARI_TIME_OPTIONS);
const himawariSecondFormatter = new Intl.DateTimeFormat("ja-JP", { ...HIMAWARI_TIME_OPTIONS, second: "2-digit" });

export const HIMAWARI_SUBSATELLITE_POINT = [140.7, 0];

export const HIMAWARI_PRODUCTS = {
  visible: { label: "可視画像", shortLabel: "可視", path: "B03/ALBD" },
  infrared: { label: "赤外画像", shortLabel: "赤外", path: "B13/TBB" },
  "water-vapor": { label: "水蒸気画像", shortLabel: "水蒸気", path: "B08/TBB" },
  "true-color": { label: "トゥルーカラー再現画像", shortLabel: "カラー", path: "REP/ETC" },
  "cloud-top": { label: "雲頂強調画像", shortLabel: "雲頂強調", path: "SND/ETC" }
};

export const HIMAWARI_AREAS = {
  fd: { maxZoom: 5, intervalMs: 10 * 60 * 1000 },
  jp: { maxZoom: 6, intervalMs: 150 * 1000 }
};

export function getHimawariCredit(product) {
  return product === "true-color"
    ? { label: "JMA · NOAA/NESDIS · CSU/CIRA", url: "https://www.data.jma.go.jp/sat_info/himawari/TCR.html" }
    : { label: "気象庁ひまわり", url: "https://www.jma.go.jp/bosai/map.html#contents=himawari" };
}

export async function fetchHimawariSatelliteFrames(area = "fd") {
  const payload = await fetchJson(`${HIMAWARI_TILE_BASE}/targetTimes_${area}.json`, {
    ttlMs: HIMAWARI_AREAS[area].intervalMs,
    timeoutMs: 12 * 1000,
    retryCount: 1,
    validate: (value) => Array.isArray(value) || Array.isArray(value?.targetTimes)
  });
  const frames = normalizeHimawariSatelliteFrames(payload, { showSeconds: area === "jp" });
  if (!frames.length) throw new Error("No valid Himawari observation times");
  return frames;
}

export function normalizeHimawariSatelliteFrames(payload, { showSeconds = false } = {}) {
  const source = Array.isArray(payload) ? payload : payload?.targetTimes;
  if (!Array.isArray(source)) return [];

  const frames = source
    .map((entry) => {
      const timestamp = String(entry?.validtime ?? entry?.basetime ?? entry ?? "");
      return { timestamp, basetime: String(entry?.basetime ?? timestamp) };
    })
    .filter(({ timestamp, basetime }) => HIMAWARI_TIMESTAMP_PATTERN.test(basetime)
      && Number.isFinite(parseHimawariTimestamp(timestamp)))
    .map((frame) => ({ ...frame, id: frame.timestamp, observedAt: formatHimawariTimestamp(frame.timestamp, showSeconds) }))
    .sort((a, b) => parseHimawariTimestamp(a.timestamp) - parseHimawariTimestamp(b.timestamp));

  return frames.filter((frame, index) => index === 0 || frame.timestamp !== frames[index - 1].timestamp);
}

export function buildHimawariTileUrl(frame, area, product) {
  if (!frame || !Object.hasOwn(HIMAWARI_AREAS, area) || !Object.hasOwn(HIMAWARI_PRODUCTS, product)) return "";
  const { basetime, timestamp } = frame;
  if (!HIMAWARI_TIMESTAMP_PATTERN.test(basetime) || !HIMAWARI_TIMESTAMP_PATTERN.test(timestamp)) return "";
  return `${HIMAWARI_TILE_BASE}/${basetime}/${area}/${timestamp}/${HIMAWARI_PRODUCTS[product].path}/{z}/{x}/{y}.jpg`;
}

export async function findHimawariSwitchFrameIndex(frames, timestamp, area, product) {
  const latestIndex = frames.length - 1;
  const matchingIndex = frames.findIndex(frame => frame.timestamp === timestamp);
  if (matchingIndex < 0) return latestIndex;

  // This z3 tile covers part of Japan in both areas. The time lists are shared
  // across image types, so check that the selected image type has this frame.
  const tileUrl = buildHimawariTileUrl(frames[matchingIndex], area, product)
    .replace("{z}/{x}/{y}", "3/7/3");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(tileUrl, { method: "HEAD", signal: controller.signal });
    if (response.status === 404 || response.status === 410) {
      return matchingIndex === latestIndex ? latestIndex - 1 : latestIndex;
    }
  } catch {
    // A connection failure does not establish that a listed image is missing.
  } finally {
    clearTimeout(timeout);
  }
  return matchingIndex;
}

export function isHimawariTimestampEqualToJstTime(timestamp, jstTime) {
  const satelliteTime = parseHimawariTimestamp(timestamp);
  if (!Number.isFinite(satelliteTime) || !jstTime) return false;

  const text = String(jstTime).trim();
  const match = text.match(/^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);
  const chartTime = match
    ? Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6] ?? "00"}+09:00`)
    : Date.parse(text);
  return Number.isFinite(chartTime) && satelliteTime === chartTime;
}

function parseHimawariTimestamp(timestamp) {
  if (!HIMAWARI_TIMESTAMP_PATTERN.test(String(timestamp ?? ""))) return Number.NaN;
  const value = String(timestamp);
  return Date.parse(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}Z`);
}

function formatHimawariTimestamp(timestamp, showSeconds) {
  const value = String(timestamp ?? "");
  const time = parseHimawariTimestamp(value);
  if (!Number.isFinite(time)) return "--";
  const formatter = showSeconds || !value.endsWith("00") ? himawariSecondFormatter : himawariMinuteFormatter;
  return formatter.format(time);
}
