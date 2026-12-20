import { buildEarthquakeMapCard } from "../map/mapDetailCard.js";
import {
  getEarthquakeIntensityColor,
  getEarthquakeIntensityLabel,
  getEarthquakeIntensityRank,
  EARTHQUAKE_REFRESH_INTERVAL_MS,
  JMA_ENDPOINTS,
  STATIC_DATA_CACHE_TTL_MS
} from "../config.js";
import { fetchJson, fetchText, parseJmaTime } from "./jmaClient.js";
import { buildHistoricalIntensityAreaFeatures, requiresEarthquakeAreaObservation } from "./earthquakeHistoryDetail.js";
import { yieldToMainThread } from "../scheduling.js";
import { isDistantEarthquakeReport } from "../earthquakeFormat.js";
import { attachLongPeriodReports, normalizeLongPeriodClass, selectLatestLongPeriodReport } from "../earthquake/longPeriodGroundMotion.js";
import {
  attachIntensityStationCoordinates,
  buildEmptyStationLookup,
  buildStationCoordinateLookup
} from "./earthquakeStationLookup.js";
import {
  formatTsunamiArrivalTime,
  formatTsunamiDisplayTime,
  formatTsunamiHeight,
  formatTsunamiForecastHeight,
  formatTsunamiObservationHeight,
  getTsunamiObservedFirstWaveDetail,
  getTsunamiLevelColor,
  getTsunamiLevelLineWidth,
  getTsunamiLevelRank,
  getHighestTsunamiLevel,
  getTsunamiForecastDeadline,
  getTsunamiObservationMarkerStyle,
  getTsunamiObservationStyle,
  MAX_TSUNAMI_OBSERVATION_BAR_HEIGHT
} from "../tsunami.js";
import {
  attachEstimatedIntensityData,
  fetchEstimatedIntensityCatalog
} from "./estimatedIntensity.js";

export const EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT = 48;
export const EARTHQUAKE_XML_DETAIL_FETCH_INCREMENT = 48;
export const EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT = 144;
const EARTHQUAKE_HISTORY_DISPLAY_LIMIT = EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT;
export const EARTHQUAKE_HISTORY_INITIAL_VISIBLE_COUNT = 11;
export const EARTHQUAKE_HISTORY_LOAD_MORE_COUNT = 15;
const EARTHQUAKE_XML_CODES = /VXSE5[1-3]/;
const HYPOCENTER_UPDATE_XML_CODE = "VXSE61";
const LONG_PERIOD_XML_CODE = "VXSE62";
const LONG_PERIOD_DETAIL_FETCH_LIMIT = 18;
const TSUNAMI_XML_DETAIL_FETCH_LIMIT = 18;
const TSUNAMI_XML_CODES = /VTSE(?:41|51|52)/;
const EARTHQUAKE_SERIES_WINDOW_MS = 5 * 60 * 1000;
const EARTHQUAKE_SERIES_COORDINATE_DISTANCE_KM = 120;
const EARTHQUAKE_LONG_FEED_TTL_MS = 60 * 1000;
const EARTHQUAKE_REPORT_TTL_MS = 60 * 60 * 1000;
let earthquakeAreaLookupPromise = null;
let tsunamiAreaLookupPromise = null;
let tsunamiStationLookupPromise = null;
let stationCoordinateLookupPromise = null;
const xmlEarthquakeMapCache = new Map();
const earthquakeObservationMapCache = new WeakMap();
const earthquakeAreaGeometryCache = new WeakMap();
const EMPTY_INTENSITY_OBSERVATIONS = Object.freeze([]);

function attachCachedXmlEarthquakeMapData(earthquake, areaLookup, stationLookup) {
  const key = earthquake.eventKey;
  const signature = JSON.stringify(earthquake);
  const cached = xmlEarthquakeMapCache.get(key);
  if (cached?.signature === signature && cached.areaLookup === areaLookup && cached.stationLookup === stationLookup) {
    return cached.value;
  }
  const value = attachEarthquakeMapData(earthquake, areaLookup, stationLookup);
  xmlEarthquakeMapCache.delete(key);
  xmlEarthquakeMapCache.set(key, { signature, areaLookup, stationLookup, value });
  while (xmlEarthquakeMapCache.size > EARTHQUAKE_HISTORY_DISPLAY_LIMIT) {
    xmlEarthquakeMapCache.delete(xmlEarthquakeMapCache.keys().next().value);
  }
  return value;
}

export async function fetchEarthquakeXmlList({
  earthquakeDetailFetchLimit = EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT
} = {}) {
  const feeds = await fetchEarthquakeFeeds();
  const currentFeedAvailable = feeds.some(({ url }) => url === JMA_ENDPOINTS.earthquakeXmlFeed);
  const allEntries = getEarthquakeFeedEntries(feeds);
  const allEarthquakeEntries = allEntries
    .filter((entry) => EARTHQUAKE_XML_CODES.test(entry.code));
  const normalizedEarthquakeDetailFetchLimit = Math.max(
    EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT,
    Math.min(
      EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT,
      Number(earthquakeDetailFetchLimit) || EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT
    )
  );
  const earthquakeEntries = allEarthquakeEntries
    .slice(0, normalizedEarthquakeDetailFetchLimit);
  const longPeriodEntries = allEntries.filter(entry => entry.code === LONG_PERIOD_XML_CODE)
    .slice(0, LONG_PERIOD_DETAIL_FETCH_LIMIT);
  const hypocenterUpdateEntries = allEntries.filter(entry => entry.code === HYPOCENTER_UPDATE_XML_CODE)
    .slice(0, LONG_PERIOD_DETAIL_FETCH_LIMIT);
  const [earthquakeResults, { reports: tsunamiReports, status: tsunamiStatus }, longPeriodResults, updateResults] = await Promise.all([
    Promise.allSettled(earthquakeEntries.map(fetchEarthquakeDetail)),
    fetchTsunamiReportsFromEntries(allEntries, currentFeedAvailable),
    Promise.allSettled(longPeriodEntries.map(async entry => parseLongPeriodReport(await fetchText(entry.url, {
      ttlMs: EARTHQUAKE_REPORT_TTL_MS, cache: "no-store"
    }), entry))),
    Promise.allSettled(hypocenterUpdateEntries.map(async entry => parseHypocenterUpdateReport(await fetchText(entry.url, {
      ttlMs: EARTHQUAKE_REPORT_TTL_MS, cache: "no-store"
    }), entry)))
  ]);
  const fulfilledEarthquakeResults = earthquakeResults
    .filter((result) => result.status === "fulfilled" && result.value)
    .map((result) => result.value);
  if (earthquakeEntries.length > 0 && fulfilledEarthquakeResults.length === 0) {
    throw new Error("Earthquake XML detail unavailable");
  }
  const hypocenterUpdates = updateResults.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
  const baseEarthquakes = attachLongPeriodReports(
    mergeEarthquakeReportsByPriority(fulfilledEarthquakeResults).slice(0, EARTHQUAKE_HISTORY_DISPLAY_LIMIT).map(earthquake => {
      const update = hypocenterUpdates.filter(item => item.eventId === earthquake.jmaEventId)
        .sort((a, b) => getDateMs(b.reportTimeRaw) - getDateMs(a.reportTimeRaw))[0];
      return update ? { ...earthquake, hypocenterUpdate: update } : earthquake;
    }),
    longPeriodResults.filter(result => result.status === "fulfilled").map(result => result.value)
  );
  let estimatedIntensityCatalogAvailable = true;
  const [areaLookup, tsunamiLookup, tsunamiStationLookup, stationLookup, estimatedIntensityCatalog] = await Promise.all([
    loadEarthquakeAreaLookup().catch(() => new Map()),
    loadTsunamiAreaLookup().catch(() => new Map()),
    loadTsunamiStationLookup().catch(() => buildEmptyTsunamiStationLookup()),
    loadStationCoordinateLookup().catch(() => buildEmptyStationLookup()),
    fetchEstimatedIntensityCatalog().catch((error) => {
      estimatedIntensityCatalogAvailable = false;
      console.warn("[Earthquake XML] estimated intensity catalog unavailable", error);
      return [];
    })
  ]);
  const tsunamiReportsByEventId = mergeTsunamiReportsByEventId(tsunamiReports);
  const earthquakesWithMapData = [];
  let mapSliceStarted = performance.now();
  for (const earthquake of baseEarthquakes) {
    earthquakesWithMapData.push({
      ...attachCachedXmlEarthquakeMapData(earthquake, areaLookup, stationLookup),
      tsunamiReport: tsunamiReportsByEventId.get(normalizeEarthquakeEventId(earthquake.eventId)) ?? null
    });
    if (performance.now() - mapSliceStarted >= 8) {
      await yieldToMainThread();
      mapSliceStarted = performance.now();
    }
  }
  const earthquakes = attachEstimatedIntensityData(
    earthquakesWithMapData,
    estimatedIntensityCatalog
  );
  const tsunami = attachTsunamiMapData(
    mergeTsunamiReports(tsunamiReports),
    currentFeedAvailable ? tsunamiLookup : new Map(),
    currentFeedAvailable ? tsunamiStationLookup : buildEmptyTsunamiStationLookup()
  );
  const updatedAt = earthquakes[0]?.reportTime ?? getLatestFeedUpdatedTime(feeds) ?? "未取得";

  return {
    source: "xml",
    sourceLabel: "気象庁防災情報XML",
    earthquakeFeedStatus: currentFeedAvailable ? "ok" : "error",
    earthquakes,
    hypocenterUpdates,
    tsunami,
    tsunamiStatus,
    tsunamiSourceReports: tsunamiReports,
    longPeriodStatus: longPeriodResults.some(result => result.status === "rejected")
      ? (longPeriodResults.every(result => result.status === "rejected") ? "unavailable" : "partial")
      : !currentFeedAvailable ? "unavailable" : longPeriodEntries.length ? "available" : "none",
    estimatedIntensityStatus: !estimatedIntensityCatalogAvailable
      ? "unavailable"
      : earthquakes.some((earthquake) => earthquake.estimatedIntensity) ? "available" : "none",
    hasEarthquakes: earthquakes.length > 0,
    earthquakeHistoryFetchedEntryCount: earthquakeEntries.length,
    earthquakeHistorySourceEntryCount: allEarthquakeEntries.length,
    earthquakeHistoryHasMoreSourceEntries: earthquakeEntries.length < allEarthquakeEntries.length
      && earthquakeEntries.length < EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT,
    latestTime: updatedAt,
    updatedAt,
    summary: earthquakes.length > 0 ? `地震情報 ${earthquakes.length} 件` : "地震情報はありません"
  };
}

export async function attachEarthquakeMapDataList(earthquakes) {
  const [areaLookup, stationLookup] = await Promise.all([
    loadEarthquakeAreaLookup().catch((error) => {
      console.warn("[Earthquake XML] earthquake area lookup failed", error);
      return new Map();
    }),
    loadStationCoordinateLookup().catch((error) => {
      console.warn("[Earthquake XML] station coordinate lookup failed", error);
      return buildEmptyStationLookup();
    })
  ]);
  const result = [];
  let sliceStarted = performance.now();
  for (const earthquake of earthquakes ?? []) {
    result.push(attachEarthquakeMapData(earthquake, areaLookup, stationLookup));
    if (performance.now() - sliceStarted >= 8) {
      await yieldToMainThread();
      sliceStarted = performance.now();
    }
  }
  return result;
}

async function fetchEarthquakeFeeds() {
  const feedUrls = [JMA_ENDPOINTS.earthquakeXmlFeed, JMA_ENDPOINTS.earthquakeXmlLongFeed].filter(Boolean);
  const results = await Promise.allSettled(feedUrls.map(async (url) => {
    const isCurrentFeed = url === JMA_ENDPOINTS.earthquakeXmlFeed;
    const feed = parseEarthquakeFeed(await fetchText(url, {
      ttlMs: isCurrentFeed ? EARTHQUAKE_REFRESH_INTERVAL_MS : EARTHQUAKE_LONG_FEED_TTL_MS,
      cache: "no-store",
      staleIfError: !isCurrentFeed
    }));
    return { url, feed };
  }));
  const feeds = results
    .filter((result) => result.status === "fulfilled" && result.value?.feed)
    .map((result) => result.value);
  if (feeds.length) return feeds;
  throw results.find((result) => result.status === "rejected")?.reason
    ?? new Error("Earthquake XML feed unavailable");
}

function getEarthquakeFeedEntries(feeds) {
  const unique = new Map();
  for (const { feed } of feeds) {
    for (const element of getElements(feed, "entry")) {
      const entry = parseFeedEntry(element);
      if (entry.url && !unique.has(entry.url)) unique.set(entry.url, entry);
    }
  }
  return [...unique.values()].sort((a, b) => getDateMs(b.updated) - getDateMs(a.updated));
}

async function fetchTsunamiReportsFromEntries(entries, currentFeedAvailable) {
  const tsunamiEntries = entries.filter(entry => TSUNAMI_XML_CODES.test(entry.code)).slice(0, TSUNAMI_XML_DETAIL_FETCH_LIMIT);
  const results = await Promise.allSettled(tsunamiEntries.map(fetchTsunamiDetail));
  const reports = results.flatMap(result => result.status === "fulfilled" && result.value && !result.value.training ? [result.value] : []);
  const status = !currentFeedAvailable || (tsunamiEntries.length > 0 && !reports.length)
    ? "unavailable" : reports.length ? "available" : "none";
  return { reports, status };
}

export async function fetchTsunamiXmlReports() {
  const url = JMA_ENDPOINTS.earthquakeXmlFeed;
  const feed = parseEarthquakeFeed(await fetchText(url, { ttlMs: 0, cache: "no-store", staleIfError: false }));
  return fetchTsunamiReportsFromEntries(getEarthquakeFeedEntries([{ feed }]), true);
}

function parseEarthquakeFeed(text) {
  const feed = parseXml(text);
  if (feed.documentElement?.localName !== "feed") throw new Error("JMA earthquake feed unavailable");
  return feed;
}

function getLatestFeedUpdatedTime(feeds) {
  const updated = feeds
    .map(({ feed }) => getText(getFirst(feed, "updated")))
    .sort((a, b) => getDateMs(b) - getDateMs(a))[0];
  return parseJmaTime(updated) ?? updated ?? null;
}

async function fetchEarthquakeDetail(entry) {
  return parseEarthquakeReport(await fetchText(entry.url, {
    ttlMs: EARTHQUAKE_REPORT_TTL_MS,
    cache: "no-store"
  }), entry);
}

async function fetchTsunamiDetail(entry) {
  return parseTsunamiReport(await fetchText(entry.url, {
    ttlMs: EARTHQUAKE_REPORT_TTL_MS,
    cache: "no-store"
  }), entry);
}

function parseFeedEntry(entry) {
  const link = getChildren(entry, "link").find((element) => element.getAttribute("href"));
  const url = link?.getAttribute("href") ?? "";
  return {
    id: getText(getFirstChild(entry, "id")),
    title: getText(getFirstChild(entry, "title")),
    updated: getText(getFirstChild(entry, "updated")),
    url,
    code: getXmlCodeFromUrl(url)
  };
}

export function parseEarthquakeReport(text, entry) {
  const xml = parseXml(text);
  const report = getFirst(xml, "Report") ?? xml;
  const control = getFirstChild(report, "Control");
  const head = getFirstChild(report, "Head");
  const body = getFirstChild(report, "Body");
  const earthquake = getFirstChild(body, "Earthquake");
  const { coordinate, originTime, hypocenterName, magnitude } = parseEarthquakeOrigin(earthquake);
  const observation = getFirst(getFirstChild(body, "Intensity"), "Observation");
  const maxIntensity = normalizeIntensity(getText(getFirstChild(observation, "MaxInt")));
  const { intensityAreas, intensityCities, intensityStations } = parseIntensityObservation(observation);
  const reportDateTime = getText(getFirstChild(head, "ReportDateTime")) || getText(getFirstChild(control, "DateTime"));
  const arrivalTime = getText(getFirstChild(earthquake, "ArrivalTime"));
  const targetDateTime = getText(getFirstChild(head, "TargetDateTime"));
  const eventId = normalizeEarthquakeEventId(
    getText(getFirstChild(head, "EventID")) || getText(getFirstChild(control, "EventID"))
  );
  const title = getText(getFirstChild(head, "Title")) || entry.title || getText(getFirstChild(control, "Title")) || "地震情報";
  const reportTitle = getText(getFirstChild(control, "Title")) || title;
  const headline = getText(getFirst(getFirstChild(head, "Headline"), "Text"));
  const forecastComment = getFirst(getFirstChild(body, "Comments"), "ForecastComment");
  const tsunamiComment = getText(getFirst(forecastComment, "Text")) || getText(forecastComment);
  const eventKey = buildEarthquakeEventKey(entry, eventId, originTime, arrivalTime, targetDateTime);
  const id = eventKey || buildEarthquakeId(entry, originTime, coordinate, title);
  const reportPriority = getEarthquakeReportPriority({
    code: entry.code,
    title,
    reportTitle,
    hypocenterName: hypocenterName || "震源調査中",
    maxIntensity,
    intensityCities
  });

  return {
    id,
    rawId: buildEarthquakeId(entry, originTime, coordinate, title),
    eventId,
    jmaEventId: eventId,
    eventKey: eventKey || id,
    reportPriority,
    source: "xml",
    xmlCode: entry.code,
    title,
    reportTitle,
    reportTime: parseJmaTime(reportDateTime) ?? reportDateTime ?? "--",
    reportTimeRaw: reportDateTime,
    eventTime: parseJmaTime(originTime || arrivalTime) ?? parseJmaTime(targetDateTime) ?? "--",
    eventTimeRaw: originTime || arrivalTime || targetDateTime,
    hypocenterName: hypocenterName || "震源調査中",
    coordinates: coordinate?.coordinates ?? null,
    coordinateDecimalPlaces: coordinate?.decimalPlaces ?? null,
    depth: coordinate?.depthKm ?? null,
    magnitude,
    maxIntensity,
    maxIntensityLabel: formatIntensity(maxIntensity),
    maxIntensityShort: formatIntensityShort(maxIntensity),
    intensityAreas,
    intensityCities,
    intensityStations,
    headline,
    tsunamiComment,
    url: entry.url
  };
}

// VXSE61 announces revised hypocenter parameters for an existing event only.
export function parseHypocenterUpdateReport(text, entry = {}) {
  const xml = parseXml(text);
  const report = getFirst(xml, "Report") ?? xml;
  const control = getFirstChild(report, "Control");
  const head = getFirstChild(report, "Head");
  if (/訓練|試験/u.test(getText(getFirstChild(control, "Status")))) return null;
  const eventId = normalizeEarthquakeEventId(getText(getFirstChild(head, "EventID")) || getText(getFirstChild(control, "EventID")));
  const reportTimeRaw = getText(getFirstChild(head, "ReportDateTime")) || getText(getFirstChild(control, "DateTime")) || entry.updated || "";
  const infoType = getText(getFirstChild(head, "InfoType"));
  if (!/^\d{14}$/u.test(eventId) || !Number.isFinite(Date.parse(reportTimeRaw))) return null;
  if (infoType === "取消") return { eventId, reportTimeRaw, cancelled: true };
  const earthquake = getFirstChild(getFirstChild(report, "Body"), "Earthquake");
  const { coordinate, hypocenterName, magnitude, originTime } = parseEarthquakeOrigin(earthquake);
  if (!earthquake || !coordinate || !hypocenterName) return null;
  return { eventId, reportTimeRaw, cancelled: false, hypocenterName, originTime,
    coordinates: coordinate.coordinates, coordinateDecimalPlaces: coordinate.decimalPlaces,
    depth: coordinate.depthKm, magnitude };
}

export function parseLongPeriodReport(text, entry = {}) {
  const xml = parseXml(text);
  const report = getFirst(xml, "Report") ?? xml;
  const control = getFirstChild(report, "Control");
  const head = getFirstChild(report, "Head");
  const eventId = normalizeEarthquakeEventId(getText(getFirstChild(head, "EventID")));
  // Training products must never appear as observations of an actual event.
  if (!eventId || /訓練|試験/u.test(getText(getFirstChild(control, "Status")))) return null;
  const infoType = getText(getFirstChild(head, "InfoType"));
  const status = infoType === "取消" ? "cancelled" : infoType === "訂正" ? "corrected" : "issued";
  const observation = getFirst(getFirstChild(getFirstChild(report, "Body"), "Intensity"), "Observation");
  if (status !== "cancelled" && !observation) throw new Error("Long-period XML observation unavailable");
  const reportTimeRaw = getText(getFirstChild(head, "ReportDateTime")) || getText(getFirstChild(control, "DateTime"));
  const areas = [];
  const stations = [];
  if (status !== "cancelled") for (const pref of getChildren(observation, "Pref")) {
    for (const area of getChildren(pref, "Area")) {
      const areaData = {
        code: getText(getFirstChild(area, "Code")), areaName: getText(getFirstChild(area, "Name")),
        prefecture: getText(getFirstChild(pref, "Name")),
        maxClass: normalizeLongPeriodClass(getText(getFirstChild(area, "MaxLgInt")))
      };
      areas.push(areaData);
      for (const station of getElements(area, "IntensityStation")) {
        const spectrum = getChildren(station, "SvaPerPeriod");
        stations.push({
          code: getText(getFirstChild(station, "Code")), stationName: getText(getFirstChild(station, "Name")),
          areaCode: areaData.code, areaName: areaData.areaName, prefecture: areaData.prefecture,
          class: normalizeLongPeriodClass(getText(getFirstChild(station, "LgInt"))),
          sva: parseLongPeriodVelocity(getText(getFirstChild(station, "Sva"))),
          periods: getChildren(station, "LgIntPerPeriod").map(period => ({
            band: period.getAttribute("PeriodicBand"), unit: period.getAttribute("PeriodUnit"),
            class: normalizeLongPeriodClass(getText(period)),
            sva: parseLongPeriodVelocity(getText(spectrum.find(value => value.getAttribute("PeriodicBand") === period.getAttribute("PeriodicBand")
              && value.getAttribute("PeriodUnit") === period.getAttribute("PeriodUnit"))))
          }))
        });
      }
    }
  }
  return {
    id: entry.id || entry.url || `${eventId}:${reportTimeRaw}`, eventId, source: "jma-xml", xmlCode: LONG_PERIOD_XML_CODE,
    status, serial: getText(getFirstChild(head, "Serial")), reportTimeRaw,
    issuedAtRaw: getText(getFirstChild(control, "DateTime")), reportTime: parseJmaTime(reportTimeRaw) ?? reportTimeRaw,
    maxClass: status === "cancelled" ? null : normalizeLongPeriodClass(getText(getFirstChild(observation, "MaxLgInt"))),
    areas, stations, url: entry.url || ""
  };
}

function parseLongPeriodVelocity(text) {
  const value = text ? Number(text) : NaN;
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseTsunamiReport(text, entry = {}) {
  const xml = parseXml(text);
  const report = getFirst(xml, "Report") ?? xml;
  const control = getFirstChild(report, "Control");
  const head = getFirstChild(report, "Head");
  const body = getFirstChild(report, "Body");
  const tsunami = getFirstChild(body, "Tsunami");
  const status = getText(getFirstChild(head, "InfoType"));
  if (!tsunami && status !== "取消") throw new Error("JMA tsunami XML does not contain a Tsunami body");

  const eventIds = (getText(getFirstChild(head, "EventID")) || getText(getFirstChild(control, "EventID")))
    .split(/\s+/u).filter(Boolean);
  const eventId = eventIds[0] ?? "";
  const reportTimeRaw = getText(getFirstChild(head, "ReportDateTime"))
    || getText(getFirstChild(control, "DateTime"))
    || entry.updated
    || "";
  const targetDateTime = getText(getFirstChild(head, "TargetDateTime"));
  const validDateTime = getText(getFirstChild(head, "ValidDateTime"));
  const title = getText(getFirstChild(head, "Title"))
    || entry.title
    || getText(getFirstChild(control, "Title"))
    || "津波情報";
  const headline = getText(getFirst(getFirstChild(head, "Headline"), "Text"));
  const forecast = getFirstChild(tsunami, "Forecast");
  const observation = getFirstChild(tsunami, "Observation");
  const areas = getChildren(forecast, "Item").map(parseTsunamiForecastItem).filter(Boolean);
  const xmlCode = entry.code || getXmlCodeFromUrl(entry.url);
  const isOffshore = xmlCode === "VTSE52";
  const parsedObservations = getChildren(observation, "Item")
    .flatMap((item) => parseTsunamiObservationItem(item, isOffshore));
  const earthquakes = getChildren(body, "Earthquake").flatMap((earthquake) => {
    const { coordinate, originTime, hypocenterName, magnitude, magnitudeNode } = parseEarthquakeOrigin(earthquake);
    if (!coordinate) return [];
    return [{
      hypocenterName,
      coordinates: coordinate.coordinates,
      depth: coordinate.depthKm,
      magnitude: getText(magnitudeNode) === "NaN"
        ? magnitudeNode.getAttribute("description")?.normalize("NFKC") || "--"
        : magnitude,
      eventTime: parseJmaTime(originTime) ?? originTime
    }];
  });

  return {
    id: entry.id || `${eventId}:${entry.code}:${reportTimeRaw}`,
    eventId,
    eventIds,
    xmlCode,
    status,
    training: /訓練|試験/u.test(getText(getFirstChild(control, "Status"))),
    issuedAtRaw: getText(getFirstChild(control, "DateTime")),
    title,
    headline,
    reportTime: parseJmaTime(reportTimeRaw) ?? reportTimeRaw ?? "--",
    reportTimeRaw,
    targetDateTime: parseJmaTime(targetDateTime) ?? targetDateTime ?? "",
    validDateTime: parseJmaTime(validDateTime) ?? validDateTime ?? "",
    validDateTimeRaw: validDateTime,
    earthquakes,
    areas,
    forecastAreas: ["VTSE51","VTSE53"].includes(xmlCode) ? areas.map(area => ({areaCode:area.code,areaName:area.name,stations:area.stations})) : [],
    estimatedAreas: getChildren(getFirstChild(tsunami, "Estimation"), "Item").map(parseTsunamiEstimationItem).filter(Boolean),
    observations: isOffshore ? [] : parsedObservations,
    offshoreObservations: isOffshore ? parsedObservations : [],
    url: entry.url || ""
  };
}

function parseTsunamiForecastItem(item) {
  const area = getFirstChild(item, "Area");
  const category = getFirstChild(item, "Category");
  const kind = getFirstChild(category, "Kind");
  const lastKind = getFirstChild(category, "LastKind");
  const firstHeight = getFirstChild(item, "FirstHeight");
  const maxHeight = getFirstChild(item, "MaxHeight");
  const name = getText(getFirstChild(area, "Name"));
  const code = normalizeTsunamiAreaCode(getText(getFirstChild(area, "Code")));
  const grade = getText(getFirstChild(kind, "Name"));
  const gradeCode = getText(getFirstChild(kind, "Code"));
  if (!name && !code && !grade && !gradeCode) return null;

  return {
    code,
    name: name || code || "津波予報区",
    areaDetail: getText(getFirstChild(area, "AreaDetail")),
    cities: getChildren(area, "City").map(city => ({ name: getText(getFirstChild(city, "Name")), code: getText(getFirstChild(city, "Code")) })).filter(city => city.name || city.code),
    grade: grade || "発表内容不明",
    gradeCode,
    level: getTsunamiLevel(grade, gradeCode),
    lastGrade: getText(getFirstChild(lastKind, "Name")),
    lastGradeCode: getText(getFirstChild(lastKind, "Code")),
    arrivalTime: formatTsunamiTime(getText(getFirstChild(firstHeight, "ArrivalTime"))),
    arrivalCondition: getText(getFirstChild(firstHeight, "Condition")),
    height: getTsunamiHeight(maxHeight),
    maxWaveData: getTsunamiHeightData(maxHeight),
    heightCondition: getText(getFirstChild(maxHeight, "Condition")),
    stations: getChildren(item, "Station").map(station => ({
      code: getText(getFirstChild(station, "Code")), name: getText(getFirstChild(station, "Name")),
      highTideTime: formatTsunamiTime(getText(getFirstChild(station, "HighTideDateTime"))),
      arrivalTime: formatTsunamiTime(getText(getFirstChild(getFirstChild(station, "FirstHeight"), "ArrivalTime"))),
      arrivalCondition: getText(getFirstChild(getFirstChild(station, "FirstHeight"), "Condition"))
    })).filter(station => station.code || station.name)
  };
}

function parseTsunamiEstimationItem(item) {
  const area = getFirstChild(item, "Area");
  const firstHeight = getFirstChild(item, "FirstHeight");
  const maxHeight = getFirstChild(item, "MaxHeight");
  return {
    code: normalizeTsunamiAreaCode(getText(getFirstChild(area, "Code"))), name: getText(getFirstChild(area, "Name")),
    arrivalTime: formatTsunamiTime(getText(getFirstChild(firstHeight, "ArrivalTime"))),
    arrivalCondition: getText(getFirstChild(firstHeight, "Condition")),
    height: getTsunamiHeight(maxHeight), heightCondition: getText(getFirstChild(maxHeight, "Condition")),maxWaveData:getTsunamiHeightData(maxHeight),
    maxHeightTime: formatTsunamiTime(getText(getFirstChild(maxHeight, "DateTime")))
  };
}

function parseTsunamiObservationItem(item, offshore) {
  const area = getFirstChild(item, "Area");
  const areaCode = normalizeTsunamiAreaCode(getText(getFirstChild(area, "Code")));
  const areaName = getText(getFirstChild(area, "Name"));
  return getChildren(item, "Station").flatMap((station, index) => {
    const stationName = getText(getFirstChild(station, "Name"));
    const stationCode = getText(getFirstChild(station, "Code"));
    const firstHeight = getFirstChild(station, "FirstHeight");
    const maxHeight = getFirstChild(station, "MaxHeight");
    if (!stationName && !stationCode) return [];
    return [{
      id: stationCode || `${areaCode}:${stationName}:${index}`,
      areaCode,
      areaName,
      stationCode,
      stationName: stationName || stationCode,
      offshore,
      sensor: getText(getFirstChild(station, "Sensor")),
      arrivalTime: formatTsunamiTime(getText(getFirstChild(firstHeight, "ArrivalTime"))),
      arrivalCondition: getText(getFirstChild(firstHeight, "Condition")),
      maxHeightTime: formatTsunamiTime(getText(getFirstChild(maxHeight, "DateTime"))),
      maxHeight: getTsunamiHeight(maxHeight),
      maxWaveData: getTsunamiHeightData(maxHeight),
      maxHeightCondition: getText(getFirstChild(maxHeight, "Condition")),
      maxHeightTrend: getFirstChild(maxHeight, "TsunamiHeight")?.getAttribute("condition") === "上昇中" ? "上昇中" : "",
      firstWaveHeight: getTsunamiHeight(firstHeight),firstWaveData:getTsunamiHeightData(firstHeight),
      firstWavePolarity: getText(getFirstChild(firstHeight, "Initial"))
    }];
  });
}

export function mergeTsunamiReports(reports, { now = Date.now() } = {}) {
  const validReports = (reports ?? []).filter((report) => report && !(getTsunamiForecastDeadline(report) <= now));
  if (!validReports.length) return null;

  const grouped = new Map();
  validReports.forEach((report) => {
    const key = report.eventId || `report:${report.id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(report);
  });
  const eventReports = [...grouped.values()].sort((left, right) => (
    getDateMs(getLatestTsunamiReport(right)?.reportTimeRaw)
    - getDateMs(getLatestTsunamiReport(left)?.reportTimeRaw)
  ))[0];
  const ordered = [...eventReports].sort((a, b) => getDateMs(b.reportTimeRaw) - getDateMs(a.reportTimeRaw));
  const latest = ordered[0];
  const latestForecast = ordered.find((report) => report.xmlCode === "VTSE41")
    ?? ordered.find((report) => report.areas?.length) ?? latest;
  const areas = dedupeTsunamiAreas(latestForecast.areas ?? []);
  const observations = mergeTsunamiObservations([...ordered].reverse().flatMap((report) => report.observations ?? []));
  const offshoreObservations = mergeTsunamiObservations(
    [...ordered].reverse().flatMap((report) => report.offshoreObservations ?? [])
  );
  const highestLevel = getHighestTsunamiLevel(areas);
  const isCancellation = highestLevel === "none" && areas.some((area) => (
    /解除/u.test(area.grade) || Boolean(area.lastGrade)
  ));

  return {
    id: latest.eventId || latest.id,
    eventId: latest.eventId,
    title: latest.title,
    headline: latest.headline || latestForecast.headline,
    reportTime: latest.reportTime,
    reportTimeRaw: latest.reportTimeRaw,
    targetDateTime: latest.targetDateTime,
    validDateTime: latest.validDateTime || latestForecast.validDateTime,
    validDateTimeRaw: latest.validDateTimeRaw || latestForecast.validDateTimeRaw,
    earthquakes: latestForecast.status === "取消" ? [] : ordered.find((report) => report.earthquakes?.length)?.earthquakes ?? [],
    areas,
    observations,
    offshoreObservations,
    highestLevel,
    isActive: ["major-warning", "warning", "advisory"].includes(highestLevel),
    isCancellation,
    sourceUrls: [...new Set(ordered.map((report) => report.url).filter(Boolean))],
    mapFeatures: []
  };
}

export function mergeTsunamiReportsByEventId(reports) {
  const grouped = new Map();
  (reports ?? []).filter(Boolean).forEach((report) => {
    const eventId = normalizeEarthquakeEventId(report.eventId);
    if (!eventId) return;
    if (!grouped.has(eventId)) grouped.set(eventId, []);
    grouped.get(eventId).push(report);
  });
  return new Map(
    [...grouped.entries()].map(([eventId, eventReports]) => [
      eventId,
      mergeTsunamiReports(eventReports)
    ])
  );
}

function getLatestTsunamiReport(reports) {
  return [...reports].sort((a, b) => getDateMs(b.reportTimeRaw) - getDateMs(a.reportTimeRaw))[0];
}

function dedupeTsunamiAreas(areas) {
  return [...new Map(areas.map((area) => [area.code || area.name, area])).values()]
    .sort((a, b) => getTsunamiLevelRank(b.level) - getTsunamiLevelRank(a.level)
      || String(a.code).localeCompare(String(b.code), "ja"));
}

function mergeTsunamiObservations(observations) {
  return [...new Map(observations.map((observation) => [observation.id, observation])).values()]
    .sort((a, b) => getDateMs(b.maxHeightTime || b.arrivalTime) - getDateMs(a.maxHeightTime || a.arrivalTime));
}

function getTsunamiLevel(name, code) {
  const byCode = { "00": "none", "50": "none", "51": "warning", "52": "major-warning", "53": "major-warning",
    "60": "none", "62": "advisory", "71": "forecast", "72": "forecast", "73": "forecast" };
  if (Object.hasOwn(byCode, code)) return byCode[code];
  const value = `${name ?? ""} ${code ?? ""}`;
  if (/解除/u.test(value)) return "none";
  if (/大津波警報/u.test(value)) return "major-warning";
  if (/津波警報/u.test(value) && !/解除/u.test(value)) return "warning";
  if (/津波注意報/u.test(value) && !/解除/u.test(value)) return "advisory";
  if (/津波予報|若干の海面変動/u.test(value)) return "forecast";
  return /津波なし|津波の心配はありません/u.test(value) ? "none" : "unknown";
}

function getTsunamiHeight(node) {
  const height = getFirstChild(node, "TsunamiHeight");
  const description = height?.getAttribute("description") ?? "";
  const value = getText(height);
  if (description) return description;
  if (!value || value === "NaN") return "";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? `${numeric}m` : value;
}

function getTsunamiHeightData(node) {
  const height = getFirstChild(node, "TsunamiHeight");
  const raw = getText(height);
  const numeric = Number(raw);
  return {
    reportedValueMeters: raw && Number.isFinite(numeric) && numeric >= 0 ? numeric : null,
    unit: height?.getAttribute("unit") ?? "",
    type: height?.getAttribute("type") ?? "",
    description: height?.getAttribute("description") ?? "",
    condition: height?.getAttribute("condition") ?? "",
    heightCondition: getText(getFirstChild(node, "Condition"))
  };
}

function formatTsunamiTime(value) {
  return parseJmaTime(value) ?? value ?? "";
}

function normalizeTsunamiAreaCode(value) {
  return String(value ?? "").trim();
}

export function mergeEarthquakeReportsByPriority(items) {
  const byEvent = [];
  items.forEach((item) => {
    if (!item?.eventKey) return;
    const currentIndex = byEvent.findIndex((event) => isSameEarthquakeSeries(item, event));
    const current = currentIndex >= 0 ? byEvent[currentIndex] : null;
    if (!current) {
      byEvent.push(item);
      return;
    }
    const preferred = compareEarthquakeReports(item, current) >= 0 ? item : current;
    const fallback = preferred === item ? current : item;
    byEvent[currentIndex] = mergeEarthquakeReports(preferred, fallback);
  });
  return byEvent.sort((a, b) => {
    const left = new Date(a.eventTimeRaw || a.reportTimeRaw || 0).getTime();
    const right = new Date(b.eventTimeRaw || b.reportTimeRaw || 0).getTime();
    return (Number.isFinite(right) ? right : 0) - (Number.isFinite(left) ? left : 0);
  });
}

function isSameEarthquakeSeries(a, b) {
  if (!a || !b) return false;
  if (a.eventId || b.eventId) {
    if (a.eventId && b.eventId) return a.eventId === b.eventId;
  }
  if (a.eventKey && b.eventKey && a.eventKey === b.eventKey) return true;

  const leftTime = getEarthquakeEventMs(a);
  const rightTime = getEarthquakeEventMs(b);
  if (!leftTime || !rightTime) return false;
  if (Math.abs(leftTime - rightTime) > EARTHQUAKE_SERIES_WINDOW_MS) return false;

  if (Array.isArray(a.coordinates) && Array.isArray(b.coordinates)) {
    return getCoordinateDistanceKm(a.coordinates, b.coordinates) <= EARTHQUAKE_SERIES_COORDINATE_DISTANCE_KM;
  }

  const leftName = normalizeEarthquakeHypocenterName(a.hypocenterName);
  const rightName = normalizeEarthquakeHypocenterName(b.hypocenterName);
  if (leftName && rightName) {
    return leftName === rightName || leftName.includes(rightName) || rightName.includes(leftName);
  }

  return true;
}

function getEarthquakeEventMs(item) {
  return getDateMs(item?.eventTimeRaw || item?.reportTimeRaw);
}

function normalizeEarthquakeHypocenterName(value) {
  const text = String(value ?? "").trim();
  if (!text || text === "震源調査中") return "";
  return text
    .replace(/[（）()]/g, "")
    .replace(/\s+/g, "");
}

function getCoordinateDistanceKm(left, right) {
  const [leftLon, leftLat] = left.map(Number);
  const [rightLon, rightLat] = right.map(Number);
  if (![leftLon, leftLat, rightLon, rightLat].every(Number.isFinite)) return Number.POSITIVE_INFINITY;

  const toRad = (value) => value * Math.PI / 180;
  const lat1 = toRad(leftLat);
  const lat2 = toRad(rightLat);
  const dLat = toRad(rightLat - leftLat);
  const dLon = toRad(rightLon - leftLon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compareEarthquakeReports(a, b) {
  const priorityDelta = (a.reportPriority ?? 0) - (b.reportPriority ?? 0);
  if (priorityDelta !== 0) return priorityDelta;

  const timeDelta = getDateMs(a.reportTimeRaw) - getDateMs(b.reportTimeRaw);
  if (timeDelta !== 0) return timeDelta;

  return getEarthquakeCompleteness(a) - getEarthquakeCompleteness(b);
}

function mergeEarthquakeReports(primary, fallback) {
  return {
    ...primary,
    eventId: primary.eventId || fallback.eventId,
    title: primary.title || fallback.title,
    reportTitle: primary.reportTitle || fallback.reportTitle,
    isDistant: isDistantEarthquakeReport(primary) || isDistantEarthquakeReport(fallback),
    reportTime: primary.reportTime && primary.reportTime !== "--" ? primary.reportTime : fallback.reportTime,
    reportTimeRaw: primary.reportTimeRaw || fallback.reportTimeRaw,
    eventTime: primary.eventTime && primary.eventTime !== "--" ? primary.eventTime : fallback.eventTime,
    eventTimeRaw: primary.eventTimeRaw || fallback.eventTimeRaw,
    hypocenterName: primary.hypocenterName && primary.hypocenterName !== "震源調査中"
      ? primary.hypocenterName
      : fallback.hypocenterName,
    coordinates: primary.coordinates ?? fallback.coordinates,
    coordinateDecimalPlaces: primary.coordinates ? primary.coordinateDecimalPlaces ?? null : fallback.coordinateDecimalPlaces ?? null,
    depth: primary.depth ?? fallback.depth,
    magnitude: primary.magnitude && primary.magnitude !== "--" ? primary.magnitude : fallback.magnitude,
    maxIntensity: primary.maxIntensity ?? fallback.maxIntensity,
    maxIntensityLabel: primary.maxIntensityLabel && primary.maxIntensityLabel !== "震度不明"
      ? primary.maxIntensityLabel
      : fallback.maxIntensityLabel,
    maxIntensityShort: primary.maxIntensityShort && primary.maxIntensityShort !== "--"
      ? primary.maxIntensityShort
      : fallback.maxIntensityShort,
    intensityAreas: primary.intensityAreas?.length ? primary.intensityAreas : fallback.intensityAreas,
    intensityCities: primary.intensityCities?.length ? primary.intensityCities : fallback.intensityCities,
    intensityStations: primary.intensityStations?.length ? primary.intensityStations : fallback.intensityStations,
    longPeriod: selectLatestLongPeriodReport(primary.longPeriod, fallback.longPeriod),
    headline: primary.headline || fallback.headline,
    tsunamiComment: primary.tsunamiComment || fallback.tsunamiComment,
    url: primary.url || fallback.url
  };
}

function getEarthquakeCompleteness(item) {
  return [
    item.coordinates,
    item.hypocenterName && item.hypocenterName !== "震源調査中",
    item.magnitude && item.magnitude !== "--",
    item.maxIntensity,
    item.intensityCities?.length
  ].filter(Boolean).length;
}

function parseIntensityObservation(observation) {
  const intensityAreas = parseIntensityAreas(observation);
  const intensityCities = parseIntensityCities(observation);
  const intensityStations = parseIntensityStations(observation);
  return { intensityAreas, intensityCities, intensityStations };
}

function parseIntensityAreas(observation) {
  return getElements(observation, "Area").flatMap((area) => {
    const code = normalizeAreaCode(getText(getFirstChild(area, "Code")));
    const areaName = getText(getFirstChild(area, "Name"));
    const cityIntensities = getChildren(area, "City")
      .map((city) => normalizeIntensity(getText(getFirstChild(city, "MaxInt"))))
      .filter(Boolean);
    const stationIntensities = getElements(area, "IntensityStation")
      .map((station) => normalizeIntensity(getText(getFirstChild(station, "Int"))))
      .filter(Boolean);
    const intensity = normalizeIntensity(getText(getFirstChild(area, "MaxInt")))
      ?? getMaxIntensity(cityIntensities)
      ?? getMaxIntensity(stationIntensities);
    if (!code || !intensity) return [];

    const pref = getAncestor(area, "Pref");
    return [{
      code,
      areaName: areaName || code,
      prefecture: getText(getFirstChild(pref, "Name")),
      intensity,
      intensityLabel: formatIntensity(intensity),
      intensityShort: formatIntensityShort(intensity),
      rank: getIntensityRank(intensity)
    }];
  }).sort((a, b) => b.rank - a.rank || String(a.code).localeCompare(String(b.code), "ja"));
}

function parseIntensityCities(observation) {
  return getElements(observation, "City").flatMap((city) => {
    const code = getText(getFirstChild(city, "Code"));
    const cityName = getText(getFirstChild(city, "Name"));
    const stationIntensities = getElements(city, "IntensityStation")
      .map((station) => normalizeIntensity(getText(getFirstChild(station, "Int"))))
      .filter(Boolean);
    const intensity = normalizeIntensity(getText(getFirstChild(city, "MaxInt")))
      ?? getMaxIntensity(stationIntensities);
    if (!code || !intensity) return [];

    const area = getAncestor(city, "Area");
    const pref = getAncestor(city, "Pref");
    return [{
      code,
      cityName: cityName || code,
      areaName: getText(getFirstChild(area, "Name")),
      prefecture: getText(getFirstChild(pref, "Name")),
      intensity,
      intensityLabel: formatIntensity(intensity),
      intensityShort: formatIntensityShort(intensity),
      rank: getIntensityRank(intensity)
    }];
  }).sort((a, b) => b.rank - a.rank || String(a.code).localeCompare(String(b.code), "ja"));
}

function parseIntensityStations(observation) {
  return getElements(observation, "IntensityStation").flatMap((station) => {
    const code = getText(getFirstChild(station, "Code"));
    const stationName = getText(getFirstChild(station, "Name"));
    const intensity = normalizeIntensity(getText(getFirstChild(station, "Int")));
    if (!intensity || (!code && !stationName)) return [];

    const city = getAncestor(station, "City");
    const area = getAncestor(station, "Area");
    const pref = getAncestor(station, "Pref");
    return [{
      code,
      stationName: stationName || code,
      cityCode: getText(getFirstChild(city, "Code")),
      cityName: getText(getFirstChild(city, "Name")),
      areaCode: normalizeAreaCode(getText(getFirstChild(area, "Code"))),
      areaName: getText(getFirstChild(area, "Name")),
      prefecture: getText(getFirstChild(pref, "Name")),
      intensity,
      intensityLabel: formatIntensity(intensity),
      intensityShort: formatIntensityShort(intensity),
      rank: getIntensityRank(intensity)
    }];
  }).sort((a, b) => b.rank - a.rank || String(a.code).localeCompare(String(b.code), "ja"));
}

export function attachEarthquakeMapData(earthquake, areaLookup, stationLookup) {
  if (!earthquake) return earthquake;
  const inputStations = earthquake.intensityStations ?? EMPTY_INTENSITY_OBSERVATIONS;
  const inputAreas = earthquake.intensityAreas ?? EMPTY_INTENSITY_OBSERVATIONS;
  const cached = earthquakeObservationMapCache.get(inputStations)?.get(inputAreas);
  if (areaLookup.size && cached?.areaLookup === areaLookup && cached.stationLookup === stationLookup) {
    return { ...earthquake, ...cached.data };
  }
  const intensityStations = attachIntensityStationCoordinates(inputStations, stationLookup);
  const reportedFeatures = buildIntensityAreaFeatures(inputAreas, areaLookup);
  // P2P detailed reports may contain stations only. Reuse the historical
  // observation aggregation rather than interpreting station codes as areas.
  let geometries = earthquakeAreaGeometryCache.get(areaLookup);
  if (!geometries) {
    geometries = [...new Set([...areaLookup.values()].flat())];
    earthquakeAreaGeometryCache.set(areaLookup, geometries);
  }
  const observedFeatures = buildHistoricalIntensityAreaFeatures(intensityStations, { features: geometries });
  const observedByCode = new Map(observedFeatures
    .filter((feature) => !requiresEarthquakeAreaObservation(feature))
    .map((feature) => [normalizeAreaCode(feature.properties.areaCode), feature]));
  const reportedCodes = new Set();
  const intensityAreaFeatures = reportedFeatures.map((feature) => {
    const code = normalizeAreaCode(feature.properties.areaCode || feature.properties.code);
    reportedCodes.add(code);
    const observed = observedByCode.get(code);
    return observed && getEarthquakeIntensityRank(observed.properties.intensity) > getEarthquakeIntensityRank(feature.properties.intensity)
      ? { ...feature, properties: { ...feature.properties, ...observed.properties } }
      : feature;
  });
  intensityAreaFeatures.push(...observedFeatures.filter((feature) => (
    requiresEarthquakeAreaObservation(feature) || !reportedCodes.has(normalizeAreaCode(feature.properties.areaCode))
  )));
  const data = {
    intensityStations,
    intensityAreaFeatures: areaLookup.size ? intensityAreaFeatures : (earthquake.intensityAreaFeatures ?? [])
  };
  if (areaLookup.size) {
    // Merged reports keep observation arrays. Cache only map data so new report
    // times, magnitudes and tsunami text still come from the latest report.
    for (const stations of [inputStations, intensityStations]) {
      let entries = earthquakeObservationMapCache.get(stations);
      if (!entries) earthquakeObservationMapCache.set(stations, entries = new WeakMap());
      entries.set(inputAreas, { areaLookup, stationLookup, data });
    }
  }
  return { ...earthquake, ...data };
}

export function buildIntensityAreaFeatures(areas, areaLookup) {
  return areas.flatMap((area) => {
    const code = normalizeAreaCode(area.code);
    const nameKey = normalizeEarthquakeAreaName(area.areaName);
    const features = (code ? areaLookup.get(code) : null)
      ?? (nameKey ? areaLookup.get(`name:${nameKey}`) : null)
      ?? [];
    return features.filter((feature) => !requiresEarthquakeAreaObservation(feature)).map((feature, index) => ({
      type: "Feature",
      geometry: feature.geometry,
      properties: {
        ...(feature.properties ?? {}),
        areaCode: code || normalizeAreaCode(feature.properties?.code),
        areaName: area.areaName || feature.properties?.name || area.code,
        prefecture: area.prefecture || "",
        intensity: area.intensity,
        intensityLabel: area.intensityLabel,
        color: getIntensityColor(area.intensity),
        fillOpacity: 0.48,
        lineWidth: 1.3,
        sortKey: area.rank,
        featureIndex: index
      }
    }));
  });
}

async function loadEarthquakeAreaLookup() {
  if (!earthquakeAreaLookupPromise) {
    earthquakeAreaLookupPromise = fetchJson(JMA_ENDPOINTS.earthquakeAreas, {
      ttlMs: STATIC_DATA_CACHE_TTL_MS,
      cache: "force-cache"
    }).then(buildEarthquakeAreaLookup);
  }
  return earthquakeAreaLookupPromise;
}

export async function loadTsunamiAreaLookup() {
  if (!tsunamiAreaLookupPromise) {
    tsunamiAreaLookupPromise = fetchJson(JMA_ENDPOINTS.tsunamiForecastAreas, {
      ttlMs: STATIC_DATA_CACHE_TTL_MS,
      cache: "force-cache"
    }).then(buildTsunamiAreaLookup);
    tsunamiAreaLookupPromise = tsunamiAreaLookupPromise.catch(error => { tsunamiAreaLookupPromise = null; throw error; });
  }
  return tsunamiAreaLookupPromise;
}

export async function loadTsunamiStationLookup() {
  if (!tsunamiStationLookupPromise) {
    tsunamiStationLookupPromise = fetchJson(JMA_ENDPOINTS.tsunamiObservationStations, {
      ttlMs: STATIC_DATA_CACHE_TTL_MS,
      cache: "force-cache"
    }).then(buildTsunamiStationLookup);
    tsunamiStationLookupPromise = tsunamiStationLookupPromise.catch(error => { tsunamiStationLookupPromise = null; throw error; });
  }
  return tsunamiStationLookupPromise;
}

export function buildTsunamiStationLookup(data) {
  const byCode = new Map();
  const stationsByName = new Map();
  (data?.stations ?? []).forEach((station) => {
    const code = String(station?.code ?? "").trim();
    const nameKey = normalizeTsunamiStationName(station?.name);
    const coordinates = Array.isArray(station?.coordinates)
      ? station.coordinates.map(Number)
      : [];
    if (coordinates.length !== 2 || !coordinates.every(Number.isFinite)) return;
    const normalized = { ...station, code, coordinates };
    if (code && !byCode.has(code)) byCode.set(code, normalized);
    if (nameKey) {
      if (!stationsByName.has(nameKey)) stationsByName.set(nameKey, []);
      stationsByName.get(nameKey).push(normalized);
    }
  });
  const byName = new Map(
    [...stationsByName.entries()]
      .filter(([, stations]) => stations.length === 1)
      .map(([name, stations]) => [name, stations[0]])
  );
  return { byCode, byName };
}

export function buildTsunamiAreaLookup(geoJson) {
  const lookup = new Map();
  (geoJson?.features ?? []).forEach((feature) => {
    const code = normalizeTsunamiAreaCode(feature?.properties?.code);
    if (!code) return;
    if (!lookup.has(code)) lookup.set(code, []);
    lookup.get(code).push(feature);
  });
  return lookup;
}

export function attachTsunamiMapData(
  tsunami,
  lookup,
  stationLookup = buildEmptyTsunamiStationLookup()
) {
  if (!tsunami) return null;
  const areas = tsunami.areas.map(area => {
    if (area.code) return area;
    const matches = [...lookup.entries()].filter(([,features]) => features.some(f => f.properties?.name === area.name));
    return matches.length === 1 ? {...area,code:matches[0][0]} : area;
  });
  const areaFeatures = areas.flatMap((area) => {
    if (area.level === "none") return [];
    const coastlines = lookup.get(normalizeTsunamiAreaCode(area.code)) ?? [];
    const popup = buildTsunamiAreaPopup(area);
    const features = coastlines.map((feature, index) => ({
      type: "Feature",
      geometry: feature.geometry,
      properties: {
        ...(feature.properties ?? {}),
        tsunamiAreaCode: area.code,
        tsunamiAreaName: area.name,
        tsunamiLevel: area.level,
        tsunamiGrade: area.grade,
        color: getTsunamiLevelColor(area.level),
        lineWidth: getTsunamiLevelLineWidth(area.level),
        sortKey: getTsunamiLevelRank(area.level),
        popup,
        featureIndex: index
      }
    }));
    if (isTsunamiArrivalEstimated(area.arrivalCondition)) {
      const coordinates = getTsunamiForecastAreaMarkerCoordinates(coastlines);
      if (coordinates) features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates },
        properties: {
          ...buildTsunamiPointProperties(area.arrivalCondition, "tsunami-arrival-estimate", false),
          sortKey: 1900,
          label: "到達中と推測",
          popup
        }
      });
    }
    return features;
  });
  const observations = (tsunami.observations ?? []).map((observation) => (
    attachTsunamiObservationLocation(observation, stationLookup)
  ));
  const offshoreObservations = (tsunami.offshoreObservations ?? []).map((observation) => (
    attachTsunamiObservationLocation(observation, stationLookup)
  ));
  const observationFeatures = [...observations, ...offshoreObservations]
    .flatMap(buildTsunamiObservationMapFeature);
  const largestBar = observationFeatures.reduce((largest, { properties }) =>
    Math.max(largest, properties.tsunamiObservationBarHeight), MAX_TSUNAMI_OBSERVATION_BAR_HEIGHT);
  if (largestBar > MAX_TSUNAMI_OBSERVATION_BAR_HEIGHT) {
    const scale = MAX_TSUNAMI_OBSERVATION_BAR_HEIGHT / largestBar;
    for (const { properties } of observationFeatures) {
      properties.tsunamiObservationBarHeight *= scale;
    }
  }
  return {
    ...tsunami,
    areas,
    observations,
    offshoreObservations,
    mapFeatures: [...areaFeatures, ...observationFeatures]
  };
}

function isTsunamiArrivalEstimated(value) {
  return /^(?:津波)?到達中と推測$/u.test(String(value ?? "").trim());
}

function isTsunamiObservationPending(value) {
  return isTsunamiArrivalEstimated(value) || String(value ?? "").trim() === "観測中";
}

function getTsunamiForecastAreaMarkerCoordinates(coastlines) {
  let representativeLine = [];
  for (const { geometry } of coastlines) {
    const lines = geometry?.type === "MultiLineString" ? geometry.coordinates
      : geometry?.type === "LineString" ? [geometry.coordinates] : [];
    for (const line of lines) {
      if (line.length > representativeLine.length) representativeLine = line;
    }
  }
  return representativeLine[Math.floor(representativeLine.length / 2)];
}

function buildTsunamiAreaPopup(area) {
  const arrival = area.arrivalTime && !area.arrivalCondition ? `到達予想 ${formatTsunamiArrivalTime(area)}`
    : formatTsunamiArrivalTime(area, "到達予想時刻なし");
  return buildEarthquakeMapCard({
    title: area.name ?? "津波予報区",
    description: area.grade ?? "津波情報",
    facts: [["第1波", arrival], ["予想最大波", formatTsunamiForecastHeight(area) || "高さ未発表"]],
    note: "気象庁発表"
  });
}

function attachTsunamiObservationLocation(observation, lookup) {
  const station = lookup?.byCode?.get(String(observation?.stationCode ?? "").trim())
    ?? lookup?.byName?.get(normalizeTsunamiStationName(observation?.stationName));
  if (!station) return observation;
  return {
    ...observation,
    coordinates: station.coordinates,
    agency: station.agency ?? "",
    forecastAreaCode: observation.areaCode || station.forecastAreaCode || ""
  };
}

function buildTsunamiObservationMapFeature(observation) {
  if (!Array.isArray(observation?.coordinates) || observation.coordinates.length !== 2) return [];
  const style = getTsunamiObservationStyle(observation.offshore);
  const reportedHeight = observation.maxHeightCondition === "微弱"
    ? observation.maxHeightCondition : observation.maxHeight || observation.maxHeightCondition;
  const pendingStatus = [observation.maxHeightCondition, observation.maxHeight, observation.arrivalCondition]
    .find(isTsunamiObservationPending);
  const height = reportedHeight === "微弱" ? reportedHeight : pendingStatus || reportedHeight;
  const rising = observation.maxHeightTrend === "上昇中" && (!observation.maxHeightCondition || observation.maxHeightCondition === "重要")
    && !isTsunamiObservationPending(height)
    && getTsunamiObservationMarkerStyle(height).barHeight > 0;
  const pointed = rising || /(?:以上|超)$/u.test(String(height ?? "").trim());
  return [{
    type: "Feature",
    geometry: { type: "Point", coordinates: observation.coordinates },
    properties: {
      ...buildTsunamiPointProperties(height, style.markerType, observation.offshore),
      tsunamiObservationRising: rising,
      tsunamiObservationPointed: pointed,
      ...(rising || /^(?:以上|≥|≧)$/u.test(observation.maxHeightCondition ?? "")
        ? { label: formatTsunamiObservationHeight(observation) } : {}),
      popup: buildTsunamiObservationPopup(observation, style.label)
    }
  }];
}

function buildTsunamiPointProperties(height, markerType, offshore) {
  const { barHeight, color } = getTsunamiObservationMarkerStyle(height);
  return {
    tsunamiPoint: true,
    markerType,
    color,
    markerScaleMode: "fixed",
    radius: offshore ? 6 : 5.5,
    strokeWidth: 2.2,
    sortKey: offshore ? 2100 : 2000,
    tsunamiObservationBarHeight: barHeight,
    tsunamiObservationPending: isTsunamiObservationPending(height),
      tsunamiObservationMissing: String(height ?? "").trim() === "欠測",
    label: height ? formatTsunamiObservationHeight({ maxHeight: formatTsunamiHeight(height) }) : ""
  };
}

function buildTsunamiObservationPopup(observation, typeLabel) {
  const arrival = getTsunamiObservedFirstWaveDetail(observation);
  return buildEarthquakeMapCard({
    title: observation.stationName ?? typeLabel,
    description: typeLabel,
    facts: [
      ["最大波", formatTsunamiObservationHeight(observation)],
      ...(observation.maxHeightTime ? [["最大波の観測時刻", formatTsunamiDisplayTime(observation.maxHeightTime)]] : []),
      ...(arrival ? [["第1波", arrival]] : [])
    ],
    note: [observation.agency, observation.sensor].filter(Boolean).join(" · ")
  });
}

function buildEmptyTsunamiStationLookup() {
  return { byCode: new Map(), byName: new Map() };
}

function normalizeTsunamiStationName(value) {
  return String(value ?? "").normalize("NFKC").replace(/\s+/gu, "").trim();
}

export function buildEarthquakeAreaLookup(geoJson) {
  const lookup = new Map();
  (geoJson?.features ?? []).forEach((feature) => {
    const code = normalizeAreaCode(feature?.properties?.code ?? feature?.properties?.areaCode);
    const nameKey = normalizeEarthquakeAreaName(feature?.properties?.name ?? feature?.properties?.areaName);
    if (code) {
      if (!lookup.has(code)) lookup.set(code, []);
      lookup.get(code).push(feature);
    }
    if (nameKey) {
      const lookupKey = `name:${nameKey}`;
      if (!lookup.has(lookupKey)) lookup.set(lookupKey, []);
      lookup.get(lookupKey).push(feature);
    }
  });
  return lookup;
}

function normalizeEarthquakeAreaName(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\s\u3000]+/gu, "")
    .trim();
}

async function loadStationCoordinateLookup() {
  if (!stationCoordinateLookupPromise) {
    stationCoordinateLookupPromise = fetchJson(JMA_ENDPOINTS.earthquakeStations, {
      ttlMs: STATIC_DATA_CACHE_TTL_MS,
      cache: "force-cache"
    }).then(buildStationCoordinateLookup);
  }
  return stationCoordinateLookupPromise;
}

function getMaxIntensity(values) {
  return values
    .filter(Boolean)
    .sort((a, b) => getIntensityRank(b) - getIntensityRank(a))[0] ?? null;
}

function buildEarthquakeId(entry, originTime, coordinate, title) {
  const time = originTime || entry.updated || entry.id || "";
  const location = coordinate?.coordinates?.join(",") || title || entry.title || "";
  return `${time}:${location}`;
}

function buildEarthquakeEventKey(entry, eventId, originTime, arrivalTime, targetDateTime) {
  if (eventId) return `event-id:${eventId}`;
  const time = normalizeEarthquakeEventTime(originTime || arrivalTime || targetDateTime);
  if (time) return `event:${time}`;
  return entry.id ? `entry:${entry.id}` : "";
}

function normalizeEarthquakeEventId(value) {
  return String(value ?? "").trim().replace(/\s+/g, "");
}

function normalizeEarthquakeEventTime(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toISOString();
}

function getXmlCodeFromUrl(value) {
  return String(value ?? "").match(/(?:VXSE5[1-3]|VXSE61|VXSE62|VTSE(?:41|51|52))/)?.[0] ?? "";
}

function getEarthquakeReportPriority(report) {
  if (report.code === "VXSE53") return 30;
  if (report.code === "VXSE52") return 20;
  if (report.code === "VXSE51") return 10;

  const text = `${report.title ?? ""} ${report.reportTitle ?? ""}`;
  if (/震源・震度|各地の震度/u.test(text)) return 30;
  if (/震源に関する/u.test(text)) return 20;
  if (/震度速報/u.test(text)) return 10;

  return getEarthquakeCompleteness(report);
}

function getDateMs(value) {
  const ms = new Date(value || 0).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeAreaCode(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return String(Number(digits));
}

function parseEarthquakeOrigin(earthquake) {
  const area = getFirstChild(getFirst(earthquake, "Hypocenter"), "Area");
  const magnitudeNode = getFirstChild(earthquake, "Magnitude");
  return {
    coordinate: parseJmaCoordinate(getText(getFirst(area, "Coordinate"))),
    originTime: getText(getFirstChild(earthquake, "OriginTime")),
    hypocenterName: getText(getFirstChild(area, "Name")),
    magnitude: formatMagnitude(getText(magnitudeNode), magnitudeNode?.getAttribute("description")),
    magnitudeNode
  };
}

function parseJmaCoordinate(value) {
  const match = String(value ?? "").trim().match(/^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+)?\/?$/u);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  const depthMeters = match[3] ? Math.abs(Number(match[3])) : null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return {
    coordinates: [longitude, latitude],
    decimalPlaces: [match[2], match[1]].map(value => value.split(".")[1]?.length ?? 0),
    depthKm: Number.isFinite(depthMeters) ? Math.round(depthMeters / 1000) : null
  };
}

function formatMagnitude(value, description) {
  const text = String(value ?? "").trim();
  const numeric = text ? Number(text) : Number.NaN;
  if (Number.isFinite(numeric)) return `M${numeric.toFixed(1)}`;
  const match = String(description ?? "").match(/M\s*([0-9.]+)/i);
  if (match) return `M${match[1]}`;
  return text || "--";
}

function normalizeIntensity(value) {
  const text = String(value ?? "").trim();
  return text || null;
}

function formatIntensity(value) {
  if (!value) return "震度不明";
  return getEarthquakeIntensityLabel(value)
    ?? `震度${String(value).replace("-", "弱").replace("+", "強")}`;
}

function formatIntensityShort(value) {
  if (!value) return "--";
  return String(value).replace("-", "弱").replace("+", "強");
}

function getIntensityRank(value) {
  return getEarthquakeIntensityRank(value);
}

function getIntensityColor(value) {
  return getEarthquakeIntensityColor(value);
}

function getAncestor(node, localName) {
  let current = node?.parentElement ?? node?.parentNode ?? null;
  while (current) {
    if (current.localName === localName) return current;
    current = current.parentElement ?? current.parentNode ?? null;
  }
  return null;
}

function parseXml(text) {
  const xml = new DOMParser().parseFromString(text, "application/xml");
  if (getElements(xml, "parsererror").length) {
    throw new Error("JMA XML parse failed");
  }
  return xml;
}

function getElements(root, localName) {
  if (!root) return [];
  return Array.from(root.getElementsByTagName("*") ?? [])
    .filter((element) => element.localName === localName);
}

function getChildren(root, localName) {
  if (!root) return [];
  return Array.from(root.children ?? root.childNodes ?? [])
    .filter((element) => element.nodeType === 1 && element.localName === localName);
}

function getFirst(root, localName) {
  return getElements(root, localName)[0] ?? null;
}

function getFirstChild(root, localName) {
  return getChildren(root, localName)[0] ?? null;
}

function getText(node) {
  return node?.textContent?.trim() ?? "";
}
