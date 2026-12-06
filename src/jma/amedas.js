import { parseCsvRows } from "../utils/csv.js";
import { AMEDAS_STATION_TABLE_CACHE_TTL_MS, AUTO_REFRESH_INTERVAL_MS, JMA_ENDPOINTS } from "../config.js";
import { fetchAmedasDailyTemperatureNormals } from "../amedasTemperatureNormal.js";
import { getAmedasObservationField } from "../amedasPrecipitationPeriod.js";
import { combineAmedasDailySeries } from "../amedasChart.js";
import { fetchArrayBuffer, fetchJson, fetchText, parseJmaTime } from "./jmaClient.js";

const AMEDAS_POINT_DATA_TTL_MS = 5 * 60 * 1000;
const AMEDAS_DAILY_RANKING_TTL_MS = AUTO_REFRESH_INTERVAL_MS;
const AMEDAS_CHUNK_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];
export async function fetchAmedasLatestTime({ onObservations } = {}) {
  const observationDataRequest = fetchAmedasObservations();
  const temperatureRankingsRequest = fetchAmedasTemperatureRankings()
    .catch((error) => {
      console.warn("[MeteoScope] AMeDAS temperature rankings unavailable", error);
      return { status: "error", maximum: [], minimum: [] };
    });
  const windRankingsRequest = fetchAmedasWindRankings()
    .catch((error) => {
      console.warn("[MeteoScope] AMeDAS wind rankings unavailable", error);
      return { status: "error", maximum: [], gust: [] };
    });
  const pressureDailyHtmlRequest = fetchText(JMA_ENDPOINTS.amedasDailySurface, {
    ttlMs: AMEDAS_DAILY_RANKING_TTL_MS
  }).catch((error) => {
    console.warn("[MeteoScope] AMeDAS pressure rankings unavailable", error);
    return null;
  });
  let rankingsReady = false;
  const rankingsRequest = Promise.all([
    temperatureRankingsRequest,
    windRankingsRequest,
    pressureDailyHtmlRequest
  ]).then((rankings) => {
    rankingsReady = true;
    return rankings;
  });
  const observationData = await observationDataRequest;
  if (!rankingsReady) onObservations?.(observationData);
  const [temperatureRankings, windRankings, pressureDailyHtml] = await rankingsRequest;
  return {
    ...observationData,
    temperatureRankings,
    windRankings,
    pressureRankings: buildAmedasPressureRankings(pressureDailyHtml, observationData.points)
  };
}

async function fetchAmedasObservations() {
  const stationRequest = fetchJson(JMA_ENDPOINTS.amedasStationTable, {
    ttlMs: AMEDAS_STATION_TABLE_CACHE_TTL_MS, cache: "force-cache"
  });
  const mapRequest = fetchText(JMA_ENDPOINTS.amedasTimeList).then(async (latestTimeText) => {
    const latestTime = latestTimeText.trim();
    const mapTime = formatAmedasMapTime(latestTime);
    const snowMapTime = getAmedasSnowMapTime(mapTime);
    const [observations, hourlySnowObservations] = await Promise.all([
      fetchJson(`${JMA_ENDPOINTS.amedasMapBase}/${mapTime}.json`),
      snowMapTime !== mapTime
        ? fetchJson(`${JMA_ENDPOINTS.amedasMapBase}/${snowMapTime}.json`, { timeoutMs: 5000, retryCount: 0 }).catch((error) => {
          console.warn("[MeteoScope] AMeDAS snow observations unavailable", error);
          return null;
        })
        : null
    ]);
    return { latestTime, mapTime, snowMapTime, observations, hourlySnowObservations };
  });
  const [stations, { latestTime, mapTime, snowMapTime, observations, hourlySnowObservations }] = await Promise.all([stationRequest, mapRequest]);
  const snowObservations = snowMapTime === mapTime ? observations : hourlySnowObservations;

  return {
    latestRawTime: latestTime,
    latestTime: parseJmaTime(latestTime) ?? latestTime,
    snowLatestTime: snowObservations
      ? `${snowMapTime.slice(0, 4)}/${snowMapTime.slice(4, 6)}/${snowMapTime.slice(6, 8)} ${snowMapTime.slice(8, 10)}:00`
      : null,
    mapTime,
    snowMapTime: snowObservations ? snowMapTime : null,
    points: buildAmedasPoints(observations, stations, snowObservations, mapTime)
  };
}

function buildAmedasPressureRankings(html, points) {
  if (!html || typeof DOMParser === "undefined") {
    return { status: "error", minimum: [], minimumUpdatedAt: null };
  }

  const document = new DOMParser().parseFromString(html, "text/html");
  const pointsByName = new Map(points.map((point) => [point.name, point]));
  const minimumById = new Map();

  document.querySelectorAll("tr.o1, tr.o2").forEach((row) => {
    const cells = [...row.querySelectorAll("td")];
    const name = cells[0]?.textContent?.trim();
    const point = pointsByName.get(name);
    const value = Number.parseFloat(cells[3]?.textContent);
    if (!point || !Number.isFinite(value)) return;
    minimumById.set(String(point.id), {
      id: point.id,
      name: point.name,
      value,
      observationTime: normalizeAmedasClock(cells[4]?.textContent)
    });
  });

  const updatedAt = parseAmedasPressureUpdatedAt(document.body?.textContent);
  return {
    status: minimumById.size ? "ok" : "error",
    minimum: [...minimumById.values()],
    minimumUpdatedAt: updatedAt
  };
}

function parseAmedasPressureUpdatedAt(text) {
  const match = String(text ?? "").match(/日別値詳細版:\s*(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2})時(?:([0-9]{1,2})分)?現在/);
  if (!match) return null;
  return `${match[1]}/${match[2].padStart(2, "0")}/${match[3].padStart(2, "0")} ${match[4].padStart(2, "0")}:${(match[5] ?? "0").padStart(2, "0")}`;
}

function normalizeAmedasClock(value) {
  const match = String(value ?? "").match(/(\d{1,2}):(\d{2})/);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : null;
}

async function fetchAmedasTemperatureRankings() {
  const [maximumBuffer, minimumBuffer] = await Promise.all([
    fetchArrayBuffer(JMA_ENDPOINTS.amedasDailyMaxTemperature, {
      ttlMs: AMEDAS_DAILY_RANKING_TTL_MS,
      accept: "text/csv,*/*"
    }),
    fetchArrayBuffer(JMA_ENDPOINTS.amedasDailyMinTemperature, {
      ttlMs: AMEDAS_DAILY_RANKING_TTL_MS,
      accept: "text/csv,*/*"
    })
  ]);
  const decoder = new TextDecoder("shift_jis");
  const maximum = parseAmedasTemperatureCsv(decoder.decode(maximumBuffer), "maximum");
  const minimum = parseAmedasTemperatureCsv(decoder.decode(minimumBuffer), "minimum");
  return {
    status: "ok",
    maximum: maximum.items,
    minimum: minimum.items,
    maximumUpdatedAt: maximum.updatedAt,
    minimumUpdatedAt: minimum.updatedAt
  };
}

function parseAmedasTemperatureCsv(text, kind) {
  const valueLabel = kind === "maximum" ? "日の最高気温(℃)" : "日の最低気温(℃)";
  return parseAmedasRankingCsv(text, (header) => header.endsWith(valueLabel));
}

async function fetchAmedasWindRankings() {
  const [maximumBuffer, gustBuffer] = await Promise.all([
    fetchArrayBuffer(JMA_ENDPOINTS.amedasDailyMaxWind, {
      ttlMs: AMEDAS_DAILY_RANKING_TTL_MS,
      accept: "text/csv,*/*"
    }),
    fetchArrayBuffer(JMA_ENDPOINTS.amedasDailyMaxGust, {
      ttlMs: AMEDAS_DAILY_RANKING_TTL_MS,
      accept: "text/csv,*/*"
    })
  ]);
  const decoder = new TextDecoder("shift_jis");
  const maximum = parseAmedasWindCsv(decoder.decode(maximumBuffer));
  const gust = parseAmedasWindCsv(decoder.decode(gustBuffer));
  return {
    status: "ok",
    maximum: maximum.items,
    gust: gust.items,
    maximumUpdatedAt: maximum.updatedAt,
    gustUpdatedAt: gust.updatedAt
  };
}

function parseAmedasWindCsv(text) {
  return parseAmedasRankingCsv(text, (header) => /日の最大値\(m\/s\)$/.test(header));
}

function parseAmedasRankingCsv(text, matchesValueHeader) {
  const rows = parseCsvRows(text);
  const headers = rows.shift() ?? [];
  const idIndex = headers.indexOf("観測所番号");
  const nameIndex = headers.indexOf("地点");
  const valueIndex = headers.findIndex(matchesValueHeader);
  if (idIndex < 0 || nameIndex < 0 || valueIndex < 0) return { items: [], updatedAt: null };
  const observationHourIndex = headers.findIndex((header, index) => index > valueIndex && /起時.*時/.test(header));
  const observationMinuteIndex = headers.findIndex((header, index) => index > observationHourIndex && /起時.*分/.test(header));
  const updatedAt = formatAmedasRankingUpdatedAt(headers, rows[0]);

  const items = rows.flatMap((row) => {
    const id = String(row[idIndex] ?? "").trim();
    const value = Number.parseFloat(row[valueIndex]);
    if (!id || !Number.isFinite(value)) return [];
    return [{
      id,
      name: String(row[nameIndex] ?? id).replace(/[（(].*$/, "").trim() || id,
      value,
      observationTime: formatAmedasRankingObservationTime(row, observationHourIndex, observationMinuteIndex)
    }];
  });
  return { items, updatedAt };
}

function formatAmedasRankingUpdatedAt(headers, row = []) {
  const read = (part) => {
    const index = headers.findIndex((header) => header === `現在時刻(${part})` || header === `現在時刻（${part}）`);
    return index >= 0 ? String(row[index] ?? "").trim() : "";
  };
  const year = read("年");
  const month = read("月").padStart(2, "0");
  const day = read("日").padStart(2, "0");
  const hour = read("時").padStart(2, "0");
  const minute = read("分").padStart(2, "0");
  return /^\d{4}$/.test(year) && /^\d{2}$/.test(month) && /^\d{2}$/.test(day) && /^\d{2}$/.test(hour) && /^\d{2}$/.test(minute)
    ? `${year}/${month}/${day} ${hour}:${minute}`
    : null;
}

function formatAmedasRankingObservationTime(row, hourIndex, minuteIndex) {
  if (hourIndex < 0 || minuteIndex < 0) return null;
  return normalizeAmedasClock(`${row[hourIndex] ?? ""}:${row[minuteIndex] ?? ""}`);
}


export async function fetchAmedasChartSeries(stationId, referenceTime, metricId, dayOffset = 0, precipitationPeriodId = "1h", displayMode = "daily") {
  if (displayMode !== "continuous") {
    return { ...await fetchAmedasDailySeries(stationId, referenceTime, metricId, dayOffset, precipitationPeriodId), displayMode: "daily", rangeMinutes: 1440 };
  }
  const reference = new Date(referenceTime);
  const dates = [1, 0].map(offset => getJstDateParts(new Date(reference.getTime() - offset * 86400000))?.date);
  const results = await Promise.allSettled([1, 0].map(offset =>
    fetchAmedasDailySeries(stationId, referenceTime, metricId, offset, precipitationPeriodId)
  ));
  if (results.every(result => result.status === "rejected")) throw results[1].reason;
  return combineAmedasDailySeries(...results.map(result => result.status === "fulfilled" ? result.value : null), dates);
}

export async function fetchAmedasDailySeries(
  stationId,
  referenceTime,
  metricId,
  dayOffset = 0,
  precipitationPeriodId = "1h"
) {
  const id = String(stationId ?? "").trim();
  const normalizedDayOffset = dayOffset === 1 ? 1 : 0;
  const referenceDate = new Date(referenceTime);
  const targetTime = Number.isNaN(referenceDate.getTime())
    ? referenceTime
    : new Date(referenceDate.getTime() - normalizedDayOffset * 24 * 60 * 60 * 1000);
  const jst = getJstDateParts(targetTime);
  const field = getAmedasObservationField(metricId, precipitationPeriodId);
  if (!id || !jst || !field) throw new Error("AMeDAS station, time, or metric is unavailable");

  const chunkHours = normalizedDayOffset === 1
    ? AMEDAS_CHUNK_HOURS
    : AMEDAS_CHUNK_HOURS.filter((hour) => hour <= Math.floor(jst.hour / 3) * 3);
  const normalRequest = metricId === "temperature"
    ? fetchAmedasDailyTemperatureNormals(id, jst.date).catch((error) => {
      console.warn("[MeteoScope] AMeDAS daily temperature normals unavailable", error);
      return null;
    })
    : Promise.resolve(null);
  const chunks = await Promise.all(chunkHours.map(async (hour) => {
    const fileTime = `${jst.date}_${String(hour).padStart(2, "0")}`;
    return fetchJson(`${JMA_ENDPOINTS.amedasPointBase}/${id}/${fileTime}.json`, {
      ttlMs: AMEDAS_POINT_DATA_TTL_MS
    });
  }));

  const pointsByTime = new Map();
  chunks.forEach((chunk) => {
    Object.entries(chunk ?? {}).forEach(([time, observation]) => {
      const value = readObservedValue(observation?.[field]);
      if (!Number.isFinite(value) || (metricId === "snow" && value < 0) || !isSameJstDate(time, jst.date)) return;
      const gust = metricId === "wind" ? readObservedValue(observation?.gust) : null;
      pointsByTime.set(time, {
        time,
        label: formatAmedasPointTime(time),
        minute: Number(time.slice(8, 10)) * 60 + Number(time.slice(10, 12)),
        value,
        gust,
        gustLabel: metricId === "wind" ? formatAmedasGustTime(observation?.gustTime, time) : null
      });
    });
  });

  const points = [...pointsByTime.values()]
    .filter((point) => Number.isFinite(point.minute))
    .sort((left, right) => left.minute - right.minute);

  const gustPoints = metricId === "wind"
    ? points.filter((point) => Number.isFinite(point.gust))
    : [];
  const maxGustPoint = gustPoints.length
    ? gustPoints.reduce((maximum, point) => point.gust > maximum.gust ? point : maximum)
    : null;
  const temperatureNormal = await normalRequest;

  return {
    stationId: id,
    metricId,
    precipitationPeriod: metricId === "precipitation" ? precipitationPeriodId : null,
    dayOffset: normalizedDayOffset,
    date: jst.date,
    points,
    min: points.length ? Math.min(...points.map((point) => point.value)) : null,
    max: points.length ? Math.max(...points.map((point) => point.value)) : null,
    latest: points.at(-1) ?? null,
    temperatureNormal,
    maxGust: maxGustPoint?.gust ?? null,
    maxGustLabel: maxGustPoint?.gustLabel ?? null
  };
}

export function getAmedasSnowMapTime(mapTime) {
  return `${String(mapTime).slice(0, 10)}0000`;
}

export function buildAmedasPoints(observations, stations, snowObservations = observations, observationTime = null) {
  const stationIds = new Set([...Object.keys(observations ?? {}), ...Object.keys(snowObservations ?? {})]);
  return [...stationIds].flatMap((stationId) => {
    const observation = observations?.[stationId] ?? {};
    const station = stations?.[stationId];
    const coordinates = getStationCoordinates(station);
    if (!coordinates) return [];

    return [{
      id: stationId,
      name: station.kjName ?? station.enName ?? stationId,
      nameEn: station.enName ?? null,
      coordinates,
      elevation: typeof station.alt === "number" && Number.isFinite(station.alt) ? station.alt : null,
      elements: typeof station.elems === "string" ? station.elems : "",
      observationTime,
      temperatureQuality: Array.isArray(observation.temp) && observation.temp[1] === 0 ? 0 : null,
      values: {
        temperature: readObservedValue(observation.temp),
        precipitation: readObservedValue(observation.precipitation1h),
        precipitation10m: readObservedValue(observation.precipitation10m),
        precipitation1h: readObservedValue(observation.precipitation1h),
        precipitation3h: readObservedValue(observation.precipitation3h),
        precipitation24h: readObservedValue(observation.precipitation24h),
        wind: readObservedValue(observation.wind),
        humidity: readObservedValue(observation.humidity),
        pressure: readObservedValue(observation.normalPressure),
        snow: readObservedValue(snowObservations?.[stationId]?.snow)
      },
      windDirection: readObservedValue(observation.windDirection)
    }];
  });
}

function readObservedValue(value) {
  if (!Array.isArray(value)) return null;
  if (value[0] === null || value[0] === undefined || (typeof value[0] === "string" && !value[0].trim()) || typeof value[0] === "boolean") return null;
  const quality = value.length > 1 ? Number(value[1]) : 0;
  if (!Number.isFinite(quality) || quality !== 0) return null;
  const observed = Number(value[0]);
  return Number.isFinite(observed) ? observed : null;
}

function getStationCoordinates(station) {
  if (!station?.lat || !station?.lon) return null;
  const lat = convertDegreeMinute(station.lat);
  const lon = convertDegreeMinute(station.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return [lon, lat];
}

function convertDegreeMinute(value) {
  if (!Array.isArray(value) || value.length < 2) return NaN;
  if (value.some(part => typeof part !== "number" || !Number.isFinite(part)) || value[1] < 0 || value[1] >= 60) return NaN;
  return value[0] + (value[0] < 0 ? -1 : 1) * value[1] / 60;
}

function formatAmedasMapTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).replace(/\D/g, "").slice(0, 12).padEnd(14, "0");
  const parts = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Tokyo"
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${getPart("year")}${getPart("month")}${getPart("day")}${getPart("hour")}${getPart("minute")}00`;
}

function getJstDateParts(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Tokyo"
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value ?? "";
  const dateText = `${getPart("year")}${getPart("month")}${getPart("day")}`;
  const hour = Number(getPart("hour"));
  return /^\d{8}$/.test(dateText) && Number.isFinite(hour) ? { date: dateText, hour } : null;
}

function isSameJstDate(time, date) {
  return typeof time === "string" && time.slice(0, 8) === date;
}

function formatAmedasPointTime(time) {
  if (typeof time !== "string" || !/^\d{14}$/.test(time)) return "--:--";
  return `${time.slice(8, 10)}:${time.slice(10, 12)}`;
}

function formatAmedasGustTime(value, fallbackTime) {
  const raw = Array.isArray(value) ? value[0] : value;
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length >= 4) {
    const hourMinute = digits.slice(-4);
    return `${hourMinute.slice(0, 2)}:${hourMinute.slice(2)}`;
  }
  return formatAmedasPointTime(fallbackTime);
}
