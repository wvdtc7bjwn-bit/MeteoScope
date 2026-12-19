import { parseJstDateTime } from "../utils/jstDateTime.js";
import { getEarthquakeReportStage, isDistantEarthquakeReport, isKnownEarthquakeHypocenter } from "../earthquakeFormat.js";
import { selectLatestLongPeriodReport } from "./longPeriodGroundMotion.js";

const P2P_HISTORY_URL = "https://api.p2pquake.net/v2/history?codes=551&limit=20";
const P2P_TSUNAMI_HISTORY_URL = "https://api.p2pquake.net/v2/history?codes=552&limit=1";
export const P2P_WEBSOCKET_URL = "wss://api.p2pquake.net/v2/ws";
const HISTORY_LIMIT = 50;
const RECONNECT_MIN_MS = 2_000;
const RECONNECT_MAX_MS = 30_000;
const HISTORY_RECONCILE_MS = 60_000;
const HISTORY_TIMEOUT_MS = 15_000;

const ISSUE_PRIORITIES = Object.freeze({
  ScalePrompt: 1,
  Destination: 2,
  ScaleAndDestination: 3,
  DetailScale: 4,
  Foreign: 1,
  Other: 0
});

const INTENSITY_BY_SCALE = Object.freeze({
  10: "1",
  20: "2",
  30: "3",
  40: "4",
  45: "5-",
  46: "5-",
  50: "5+",
  55: "6-",
  60: "6+",
  70: "7"
});

const INTENSITY_RANK = Object.freeze({ "": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5-": 5, "5+": 6, "6-": 7, "6+": 8, "7": 9 });

function cleanText(value, fallback = "", maxLength = 300) {
  const text = String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return (text || fallback).slice(0, maxLength);
}

function finiteNumber(value, { min = -Infinity, max = Infinity } = {}) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= min && numeric <= max ? numeric : null;
}

function formatJstTime(value) {
  const timestamp = Date.parse(value ?? "");
  if (!Number.isFinite(timestamp)) return "--";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(timestamp)).replace(/\//g, "/");
}

export function normalizeRealtimeIntensity(value) {
  if (typeof value === "number" || /^\d+$/.test(String(value ?? "").trim())) {
    return INTENSITY_BY_SCALE[Number(value)] ?? "";
  }
  const text = cleanText(value);
  const aliases = { "5弱": "5-", "5強": "5+", "6弱": "6-", "6強": "6+" };
  const normalized = aliases[text] ?? text;
  return Object.hasOwn(INTENSITY_RANK, normalized) ? normalized : "";
}

function intensityLabel(intensity) {
  return intensity ? `震度${intensity.replace("-", "弱").replace("+", "強")}` : "震度不明";
}

function buildEventKey(originTime, latitude, longitude, fallback = "") {
  const timestamp = Date.parse(originTime ?? "");
  if (Number.isFinite(timestamp)) return `eq:${Math.floor(timestamp / 1000)}`;
  if (latitude !== null && longitude !== null) return `eq:${latitude.toFixed(2)}:${longitude.toFixed(2)}:${fallback}`;
  return `eq:${fallback}`;
}

function tsunamiCommentFromState(state) {
  const value = cleanText(state);
  if (value === "None") return "この地震による津波の心配はありません。";
  if (value === "Checking") return "津波の有無を調査中です。";
  if (value === "NonEffective") return "若干の海面変動が予想されますが、被害の心配はありません。";
  if (["Watch", "Warning"].includes(value)) return "津波情報が発表されています。";
  return "";
}

function normalizeP2pPoints(points) {
  const stations = [];
  const areas = [];
  for (const point of Array.isArray(points) ? points : []) {
    const intensity = normalizeRealtimeIntensity(point?.scale);
    const name = cleanText(point?.addr);
    if (!intensity || !name) continue;
    const common = {
      intensity,
      intensityLabel: intensityLabel(intensity),
      intensityShort: intensity,
      rank: INTENSITY_RANK[intensity] ?? 0,
      prefecture: cleanText(point?.pref)
    };
    if (point?.isArea) {
      areas.push({ ...common, code: "", areaName: name });
    } else {
      stations.push({ ...common, code: "", stationName: name, cityName: "", areaName: "" });
    }
  }
  return { areas, stations };
}

export function normalizeP2pEarthquake(payload) {
  if (!payload || typeof payload !== "object" || Number(payload.code) !== 551) return null;
  const issueType = cleanText(payload.issue?.type, "Other", 40);
  const issueTimeRaw = parseJstDateTime(payload.issue?.time) ?? parseJstDateTime(payload.time);
  const originTimeRaw = parseJstDateTime(payload.earthquake?.time);
  const latitude = finiteNumber(payload.earthquake?.hypocenter?.latitude, { min: -90, max: 90 });
  const longitude = finiteNumber(payload.earthquake?.hypocenter?.longitude, { min: -180, max: 180 });
  const depth = finiteNumber(payload.earthquake?.hypocenter?.depth, { min: 0, max: 1_000 });
  const magnitudeValue = finiteNumber(payload.earthquake?.hypocenter?.magnitude, { min: 0, max: 10.5 });
  const magnitude = magnitudeValue !== null && magnitudeValue > 0 ? magnitudeValue.toFixed(1) : "--";
  const maxIntensity = normalizeRealtimeIntensity(payload.earthquake?.maxScale);
  const { areas, stations } = normalizeP2pPoints(payload.points);
  const sourceId = cleanText(payload.id, `${issueType}:${issueTimeRaw ?? "unknown"}`, 100);
  const eventKey = buildEventKey(originTimeRaw, latitude, longitude, sourceId);
  const titleByType = {
    ScalePrompt: "震度速報",
    Destination: "震源に関する情報",
    ScaleAndDestination: "震源・震度情報",
    DetailScale: "各地の震度に関する情報"
  };
  return {
    id: eventKey,
    rawId: `p2p:${sourceId}`,
    eventId: eventKey,
    eventKey,
    source: "p2p",
    sourceReportId: sourceId,
    issueType,
    reportPriority: ISSUE_PRIORITIES[issueType] ?? 0,
    title: titleByType[issueType] ?? "地震情報",
    reportTitle: titleByType[issueType] ?? "地震情報",
    reportTime: formatJstTime(issueTimeRaw),
    reportTimeRaw: issueTimeRaw ?? "",
    eventTime: formatJstTime(originTimeRaw),
    eventTimeRaw: originTimeRaw ?? "",
    hypocenterName: cleanText(payload.earthquake?.hypocenter?.name, "震源調査中"),
    coordinates: latitude !== null && longitude !== null ? [longitude, latitude] : null,
    coordinateDecimalPlaces: latitude !== null && longitude !== null ? [1, 1] : null,
    depth,
    magnitude,
    maxIntensity,
    maxIntensityLabel: intensityLabel(maxIntensity),
    maxIntensityShort: maxIntensity || "--",
    intensityAreas: areas,
    intensityCities: [],
    intensityStations: stations,
    headline: cleanText(payload.comments?.freeFormComment),
    tsunamiComment: tsunamiCommentFromState(payload.earthquake?.domesticTsunami),
    url: "",
    receivedAt: new Date().toISOString()
  };
}

function dateMs(value) {
  const timestamp = Date.parse(value ?? "");
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function numericMagnitude(value) {
  return finiteNumber(cleanText(value).replace(/^M\s*/i, ""), { min: 0, max: 10.5 });
}

export function isSameEarthquake(left, right) {
  if (!left || !right) return false;
  if (left.jmaEventId && right.jmaEventId) return left.jmaEventId === right.jmaEventId;
  // Close timestamps alone cannot identify simultaneous earthquakes in different places.
  const a = Array.isArray(left.coordinates) ? left.coordinates.map(Number) : [];
  const b = Array.isArray(right.coordinates) ? right.coordinates.map(Number) : [];
  if (a.length === 2 && b.length === 2 && [...a, ...b].every(Number.isFinite)
    && (Math.abs(a[0] - b[0]) > 0.5 || Math.abs(a[1] - b[1]) > 0.5)) return false;
  if (left.eventKey && right.eventKey && left.eventKey === right.eventKey) return true;
  const leftTime = dateMs(left.eventTimeRaw);
  const rightTime = dateMs(right.eventTimeRaw);
  if (leftTime > 0 && rightTime > 0 && Math.abs(leftTime - rightTime) <= 2_000) return true;

  // 配信元ごとに「発生時刻」と「検知時刻」が1分前後ずれる場合がある。
  // 近接した別地震をまとめないよう、時刻以外の震源要素がすべて一致する場合だけ統合する。
  if (!(leftTime > 0 && rightTime > 0) || Math.abs(leftTime - rightTime) > 2 * 60 * 1000) return false;
  const leftCoordinates = Array.isArray(left.coordinates) ? left.coordinates.map(Number) : [];
  const rightCoordinates = Array.isArray(right.coordinates) ? right.coordinates.map(Number) : [];
  if (leftCoordinates.length !== 2 || rightCoordinates.length !== 2) return false;
  const coordinateMatch = Math.abs(leftCoordinates[0] - rightCoordinates[0]) <= 0.051
    && Math.abs(leftCoordinates[1] - rightCoordinates[1]) <= 0.051;
  const nameMatch = cleanText(left.hypocenterName) === cleanText(right.hypocenterName)
    && isKnownEarthquakeHypocenter(left.hypocenterName);
  const leftDepth = finiteNumber(left.depth, { min: 0, max: 1_000 });
  const rightDepth = finiteNumber(right.depth, { min: 0, max: 1_000 });
  const depthMatch = leftDepth !== null && rightDepth !== null && Math.abs(leftDepth - rightDepth) <= 1;
  const leftMagnitude = numericMagnitude(left.magnitude);
  const rightMagnitude = numericMagnitude(right.magnitude);
  const magnitudeMatch = leftMagnitude !== null && rightMagnitude !== null
    && Math.abs(leftMagnitude - rightMagnitude) <= 0.11;
  return coordinateMatch && nameMatch && depthMatch && magnitudeMatch;
}

function completeness(item) {
  return [item.coordinates, isKnownEarthquakeHypocenter(item.hypocenterName), item.magnitude && item.magnitude !== "--", item.maxIntensity, item.intensityStations?.length, item.intensityAreas?.length].filter(Boolean).length;
}

function sourcePriority(item) {
  return item?.source === "p2p" ? 3 : item?.source === "xml" || item?.xmlCode ? 2 : 1;
}

function choosePrimary(left, right) {
  const reportDelta = getEarthquakeReportStage(left) - getEarthquakeReportStage(right);
  if (reportDelta) return reportDelta > 0 ? left : right;
  if (left.source === "p2p" && right.source === "wolfx") return left;
  if (right.source === "p2p" && left.source === "wolfx") return right;
  const timeDelta = dateMs(left.reportTimeRaw) - dateMs(right.reportTimeRaw);
  if (timeDelta) return timeDelta > 0 ? left : right;
  const sourceDelta = sourcePriority(left) - sourcePriority(right);
  if (sourceDelta) return sourceDelta > 0 ? left : right;
  const completenessDelta = completeness(left) - completeness(right);
  if (completenessDelta) return completenessDelta > 0 ? left : right;
  return dateMs(left.reportTimeRaw) >= dateMs(right.reportTimeRaw) ? left : right;
}

function mergeEarthquake(left, right) {
  const primary = choosePrimary(left, right);
  const fallback = primary === left ? right : left;
  const updates = [primary.hypocenterUpdate, fallback.hypocenterUpdate].filter(Boolean)
    .sort((a, b) => dateMs(b.reportTimeRaw) - dateMs(a.reportTimeRaw));
  // The earthquakes already matched, but providers may use different event IDs.
  const alignLongPeriod = report => {
    const eventId = primary.eventId || fallback.eventId;
    return report && eventId && report.eventId !== eventId ? { ...report, eventId } : report;
  };
  return {
    ...fallback,
    ...primary,
    id: primary.id || fallback.id,
    eventId: primary.eventId || fallback.eventId,
    jmaEventId: primary.jmaEventId || fallback.jmaEventId || "",
    hypocenterUpdate: updates[0] ?? null,
    eventKey: primary.eventKey || fallback.eventKey,
    xmlCode: primary.xmlCode ?? "",
    issueType: primary.issueType ?? "",
    isDistant: isDistantEarthquakeReport(primary) || isDistantEarthquakeReport(fallback),
    hypocenterName: isKnownEarthquakeHypocenter(primary.hypocenterName) ? primary.hypocenterName : fallback.hypocenterName,
    coordinates: primary.coordinates ?? fallback.coordinates,
    coordinateDecimalPlaces: primary.coordinates ? primary.coordinateDecimalPlaces ?? null : fallback.coordinateDecimalPlaces ?? null,
    depth: primary.depth ?? fallback.depth,
    magnitude: primary.magnitude && primary.magnitude !== "--" ? primary.magnitude : fallback.magnitude,
    maxIntensity: primary.maxIntensity || fallback.maxIntensity,
    maxIntensityLabel: primary.maxIntensity ? primary.maxIntensityLabel : fallback.maxIntensityLabel,
    maxIntensityShort: primary.maxIntensity ? primary.maxIntensityShort : fallback.maxIntensityShort,
    intensityAreas: primary.intensityAreas?.length ? primary.intensityAreas : (fallback.intensityAreas ?? []),
    intensityCities: primary.intensityCities?.length ? primary.intensityCities : (fallback.intensityCities ?? []),
    intensityStations: primary.intensityStations?.length ? primary.intensityStations : (fallback.intensityStations ?? []),
    longPeriod: selectLatestLongPeriodReport(alignLongPeriod(primary.longPeriod), alignLongPeriod(fallback.longPeriod)),
    headline: primary.headline || fallback.headline,
    tsunamiComment: primary.tsunamiComment || fallback.tsunamiComment,
    url: primary.url || fallback.url
  };
}

// Keep source parameters intact while matching reports. The revised values are
// applied only to the final display copy and can be undone on cancellation.
function restoreOriginalHypocenter(item) {
  if (!item?.hypocenterOriginal) return item;
  const { hypocenterOriginal, ...rest } = item;
  return { ...rest, ...hypocenterOriginal };
}

export function applyHypocenterUpdates(items = []) {
  return items.map(value => {
    const item = restoreOriginalHypocenter(value);
    const update = item?.hypocenterUpdate;
    if (!update || update.cancelled || !item.jmaEventId || update.eventId !== item.jmaEventId
      || !dateMs(update.reportTimeRaw) || dateMs(update.reportTimeRaw) <= dateMs(item.reportTimeRaw)) return item;
    const fields = ["hypocenterName", "coordinates", "coordinateDecimalPlaces", "depth", "magnitude", "eventTimeRaw", "eventTime"];
    const original = Object.fromEntries(fields.map(key => [key, item[key]]));
    return { ...item, hypocenterOriginal: original, hypocenterName: update.hypocenterName,
      coordinates: update.coordinates, coordinateDecimalPlaces: update.coordinateDecimalPlaces,
      depth: update.depth, magnitude: update.magnitude && update.magnitude !== "--" ? update.magnitude : item.magnitude,
      eventTimeRaw: update.originTime || item.eventTimeRaw,
      eventTime: update.originTime ? formatJstTime(update.originTime) : item.eventTime };
  });
}

export function reconcileEarthquakeSources(xmlItems, currentItems, realtimeItems, connection) {
  // XMLの震度速報・震源情報・震源震度情報を接続状態にかかわらず照合する。
  // 同一地震の新旧は mergeRealtimeEarthquakes が報種別と発表時刻で判定する。
  return mergeRealtimeEarthquakes(
    mergeRealtimeEarthquakes(currentItems, xmlItems), realtimeItems
  );
}

export function isConfirmedEarthquakeReport(item) {
  return getEarthquakeReportStage(item) === 30;
}

export function isNewEarthquakeReport(item, previousItems) {
  const previous = previousItems.find((entry) => isSameEarthquake(entry, item));
  return !previous || (choosePrimary(previous, item) === item
    && (getEarthquakeReportStage(item) > getEarthquakeReportStage(previous)
      || dateMs(item.reportTimeRaw) > dateMs(previous.reportTimeRaw)));
}

export function mergeRealtimeEarthquakes(baseEarthquakes = [], realtimeEarthquakes = [], limit = HISTORY_LIMIT) {
  const merged = [];
  for (const value of [...realtimeEarthquakes, ...baseEarthquakes].filter(Boolean)) {
    const item = restoreOriginalHypocenter(value);
    const matches = merged.map((candidate, index) => isSameEarthquake(candidate, item) ? index : -1).filter(index => index >= 0);
    const exact = item.jmaEventId ? matches.find(index => merged[index].jmaEventId === item.jmaEventId) : undefined;
    const index = exact ?? (matches.length === 1 ? matches[0] : -1);
    if (index >= 0) merged[index] = mergeEarthquake(merged[index], item);
    else merged.push({ ...item });
  }
  return merged
    .sort((a, b) => dateMs(b.eventTimeRaw || b.reportTimeRaw) - dateMs(a.eventTimeRaw || a.reportTimeRaw))
    .slice(0, Math.max(1, limit));
}

export function shouldShowEarthquakeBulletinOnMap(earthquake) {
  return [10, 30].includes(getEarthquakeReportStage(earthquake));
}

export function createRealtimeEarthquakeClient({
  onUpdate = () => {},
  onStatus = () => {},
  onTsunami = () => {},
  fetchImpl = globalThis.fetch?.bind(globalThis),
  WebSocketImpl = globalThis.WebSocket,
  now = () => Date.now(),
  historyReconcileMs = HISTORY_RECONCILE_MS,
  isVisible = () => globalThis.document?.hidden !== true
} = {}) {
  let running = false;
  let generation = 0;
  let p2pSocket = null;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let historyAbortController = null;
  let historyRequest = null;
  let historyTimer = null;
  let historyInitialized = false;
  let tsunamiHistoryController = null;
  let connection = { status: "stopped", source: "", lastMessageAt: null, lastHttpSuccessAt: null, httpFailed: false, error: "" };
  let earthquakes = [];
  const seenP2pIds = new Set();

  const emit = (incoming = null) => onUpdate({
    earthquakes: earthquakes.map((item) => ({ ...item })),
    incoming,
    connection: { ...connection },
    updatedAt: new Date(now()).toISOString()
  });

  const setStatus = (next) => {
    connection = { ...connection, ...next };
    onStatus({ ...connection });
    emit();
  };

  const accept = (items, incoming = null) => {
    earthquakes = mergeRealtimeEarthquakes(earthquakes, items, HISTORY_LIMIT);
    connection.lastMessageAt = new Date(now()).toISOString();
    emit(incoming);
  };

  function fetchP2pHistory(expectedGeneration = generation) {
    if (!fetchImpl) return Promise.reject(new Error("fetch unavailable"));
    if (historyRequest) return historyRequest;
    const controller = new AbortController();
    historyAbortController = controller;
    const timeout = setTimeout(() => controller.abort(), HISTORY_TIMEOUT_MS);
    const request = (async () => {
      const response = await fetchImpl(P2P_HISTORY_URL, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`P2P history HTTP ${response.status}`);
      const payload = await response.json();
      if (!running || expectedGeneration !== generation || controller.signal.aborted) return;
      if (!Array.isArray(payload)) throw new Error("Invalid P2P history response");
      connection = { ...connection, lastHttpSuccessAt: new Date(now()).toISOString(), httpFailed: false };
      onStatus({ ...connection });
      const items = (Array.isArray(payload) ? payload : []).map(normalizeP2pEarthquake).filter(Boolean);
      // A socket can remain open after the browser has stopped receiving frames.
      // Surface a genuinely new report recovered by the periodic history check.
      const latest = mergeRealtimeEarthquakes(earthquakes, items)[0];
      const incoming = historyInitialized && latest && isNewEarthquakeReport(latest, earthquakes)
        ? latest : null;
      for (const entry of Array.isArray(payload) ? payload : []) if (entry?.id) seenP2pIds.add(String(entry.id));
      historyInitialized = true;
      accept(items, incoming);
    })().catch(error => {
      if (running && expectedGeneration === generation) {
        connection = { ...connection, httpFailed: true };
        onStatus({ ...connection });
      }
      throw error;
    }).finally(() => {
      clearTimeout(timeout);
      if (historyAbortController === controller) historyAbortController = null;
      if (historyRequest === request) historyRequest = null;
    });
    historyRequest = request;
    return request;
  }

  function scheduleHistoryReconciliation(expectedGeneration) {
    if (!running || generation !== expectedGeneration || historyTimer) return;
    historyTimer = setTimeout(async () => {
      historyTimer = null;
      try {
        if (isVisible()) await fetchP2pHistory(expectedGeneration);
      } catch { /* Keep the socket and retry on the next interval. */ }
      finally { scheduleHistoryReconciliation(expectedGeneration); }
    }, historyReconcileMs);
  }

  async function fetchTsunamiHistory(expectedGeneration = generation) {
    if (!fetchImpl || tsunamiHistoryController) return;
    const controller = new AbortController();
    tsunamiHistoryController = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetchImpl(P2P_TSUNAMI_HISTORY_URL, {cache:"no-store",signal:controller.signal});
      if (!response.ok) throw new Error(`P2P tsunami history HTTP ${response.status}`);
      const payload = await response.json();
      if (!running || expectedGeneration !== generation || controller.signal.aborted) return;
      // History does not bypass the source store's publication-time watermark.
      for (const report of Array.isArray(payload) ? payload : []) if (Number(report?.code) === 552) onTsunami(report, {history:true});
    } catch { /* XML remains an independent fallback; never infer an all-clear. */ }
    finally { clearTimeout(timeout); if (tsunamiHistoryController === controller) tsunamiHistoryController = null; }
  }

  function closeSocket(socket) {
    if (!socket) return;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try { socket.close(); } catch { /* already closed */ }
  }

  function scheduleReconnect(expectedGeneration) {
    if (!running || generation !== expectedGeneration || reconnectTimer) return;
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_MIN_MS * 2 ** reconnectAttempt++);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectP2p(expectedGeneration);
    }, delay);
  }

  function connectP2p(expectedGeneration) {
    if (!running || generation !== expectedGeneration || p2pSocket || !WebSocketImpl) return;
    setStatus({ status: "connecting", source: "p2p", error: "" });
    const socket = new WebSocketImpl(P2P_WEBSOCKET_URL);
    p2pSocket = socket;
    socket.onopen = () => {
      if (!running || generation !== expectedGeneration || socket !== p2pSocket) return;
      reconnectAttempt = 0;
      setStatus({ status: "connected", source: "p2p", error: "" });
      void fetchP2pHistory(expectedGeneration).catch(() => {});
      void fetchTsunamiHistory(expectedGeneration);
    };
    socket.onmessage = (event) => {
      if (!running || generation !== expectedGeneration || socket !== p2pSocket) return;
      try {
        const payload = JSON.parse(event.data);
        if (Number(payload?.code) === 552) { onTsunami(payload, {history:false}); return; }
        if (Number(payload?.code) !== 551) return;
        const id = cleanText(payload.id);
        if (id && seenP2pIds.has(id)) return;
        if (id) seenP2pIds.add(id);
        const item = normalizeP2pEarthquake(payload);
        if (item) accept([item], item);
      } catch { /* ignore malformed upstream frame */ }
    };
    socket.onerror = () => {
      if (socket === p2pSocket) setStatus({ status: "error", source: "p2p", error: "P2P接続エラー" });
    };
    socket.onclose = () => {
      if (socket !== p2pSocket) return;
      p2pSocket = null;
      if (!running) return;
      setStatus({ status: "disconnected", source: "p2p", error: "P2P接続断" });
      scheduleReconnect(expectedGeneration);
    };
  }

  async function refresh() {
    if (!running) return;
    const expectedGeneration = generation;
    // Restore the live stream without waiting for the history HTTP request.
    if (p2pSocket?.readyState !== 1 && p2pSocket?.readyState !== 0) {
      closeSocket(p2pSocket);
      p2pSocket = null;
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
      connectP2p(expectedGeneration);
    }
    void fetchTsunamiHistory(expectedGeneration);
    try {
      await fetchP2pHistory(expectedGeneration);
      if (!running || generation !== expectedGeneration) return;
      if (p2pSocket?.readyState !== 1) {
        closeSocket(p2pSocket);
        p2pSocket = null;
        connectP2p(generation);
      }
    } catch (error) {
      if (error?.name === "AbortError" || !running || generation !== expectedGeneration) return;
      if (!p2pSocket) connectP2p(generation);
      connection = { ...connection, error: cleanText(error?.message, "再取得に失敗") };
      emit();
    }
  }

  function start() {
    if (running) {
      void refresh();
      return;
    }
    running = true;
    generation += 1;
    connectP2p(generation);
    void fetchP2pHistory(generation).catch(() => {});
    scheduleHistoryReconciliation(generation);
    void fetchTsunamiHistory(generation);
  }

  function stop({ clear = false } = {}) {
    running = false;
    generation += 1;
    historyAbortController?.abort();
    historyAbortController = null;
    historyRequest = null;
    clearTimeout(historyTimer);
    historyTimer = null;
    tsunamiHistoryController?.abort(); tsunamiHistoryController = null;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    closeSocket(p2pSocket);
    p2pSocket = null;
    if (clear) earthquakes = [];
    setStatus({ status: "stopped", source: "", error: "" });
  }

  return { start, stop, refresh, getSnapshot: () => ({ earthquakes: [...earthquakes], connection: { ...connection } }) };
}
