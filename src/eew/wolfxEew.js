import { parseJstDateTime } from "../utils/jstDateTime.js";
import { WolfxSharedSocket } from "../utils/wolfxSharedSocket.js";

const WOLFX_EEW_WEBSOCKET_URL = "wss://ws-api.wolfx.jp/jma_eew";
const WOLFX_EEW_HTTP_URL = "https://api.wolfx.jp/jma_eew.json";

export const EEW_ACTIVE_MAX_AGE_MS = 3 * 60 * 1000;
export const EEW_FINAL_DISPLAY_MS = 90 * 1000;
export const EEW_CANCEL_DISPLAY_MS = 20 * 1000;
export const EEW_CANCEL_TOMBSTONE_MS = 15 * 60 * 1000;
export const EEW_RECENT_HISTORY_MS = 10 * 60 * 1000;

const FUTURE_TIME_TOLERANCE_MS = 60 * 1000;
const RECONNECT_MIN_MS = 10_000;
const RECONNECT_MAX_MS = 300_000;
const CONNECT_TIMEOUT_MS = 15_000;
const HTTP_FALLBACK_INTERVAL_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 45_000;
const CONNECTION_STALE_MS = 95_000;

function asBoolean(value) {
  return value === true || value === 1 || String(value).toLowerCase() === "true";
}

function asFiniteNumber(value, { min = -Infinity, max = Infinity } = {}) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= min && numeric <= max ? numeric : null;
}

function cleanText(value, fallback = "", maxLength = 300) {
  const text = String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return (text || fallback).slice(0, maxLength);
}

function normalizeIntensity(value) {
  const text = String(value ?? "").trim();
  const aliases = { "5弱": "5-", "5強": "5+", "6弱": "6-", "6強": "6+" };
  const normalized = aliases[text] ?? text;
  return ["1", "2", "3", "4", "5-", "5+", "6-", "6+", "7"].includes(normalized) ? normalized : "";
}

function parseRegionalTime(value, announcedTime) {
  const text = cleanText(value);
  if (!text || /^\/+$/u.test(text)) return null;
  if (!/^\d{6}$/u.test(text)) return /^\d{4}[/-]/u.test(text) ? parseJstDateTime(text) : null;
  const hour = Number(text.slice(0, 2)), minute = Number(text.slice(2, 4)), second = Number(text.slice(4));
  const reference = Date.parse(announcedTime ?? "");
  if (hour > 23 || minute > 59 || second > 59 || !Number.isFinite(reference)) return null;
  // HHMMSS has no date: resolve against the bulletin's JST date, including
  // predictions immediately before/after midnight. Never use reception time.
  const jstDay = Math.floor((reference + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;
  const sameDay = jstDay + (hour * 3600 + minute * 60 + second) * 1000;
  const nearest = [sameDay - 86400000, sameDay, sameDay + 86400000]
    .sort((a, b) => Math.abs(a - reference) - Math.abs(b - reference))[0];
  return new Date(nearest).toISOString();
}

function normalizeRegionalArrival(area, announcedTime) {
  const arrivalDescription = typeof area?.Arrive === "string" ? cleanText(area.Arrive) : "";
  const description = arrivalDescription.normalize("NFKC").replace(/\s+/gu, "");
  // Match an affirmative category, not a mention/negation in arbitrary prose.
  const plum = /^(?:主要動到達時刻の予測なし\()?PLUM法による予測\)?$/u.test(description);
  const predicted = ["未到達", "主要動到達時刻の予測", "主要動到達時刻の予測あり", "主要動到達予測", "到達予測"].includes(description);
  const arrivedDescription = ["既に主要動到達と推測", "既に主要動到達と予測", "既に主要動が到達と予測", "主要動が既に到達と予測"].includes(description);
  const legacyArrived = typeof area?.Arrive === "boolean" ? area.Arrive : null;
  const regionalTime = parseRegionalTime(area?.Time, announcedTime);
  const timeKind = plum ? "plum-first-prediction" : predicted || legacyArrived === false ? "arrival-prediction" : "unknown";
  return {
    announcedTime: null,
    regionalTime,
    regionalTimeRaw: cleanText(area?.Time),
    regionalTimeKind: timeKind,
    arrivalTime: timeKind === "arrival-prediction" ? regionalTime : null,
    plumPredictionTime: plum ? regionalTime : null,
    arrivalDescription,
    arrived: arrivedDescription ? true : predicted ? false : legacyArrived,
    intensityMethod: plum ? "plum" : "unknown",
    methodEvidence: plum ? "wolfx-arrival-description" : "insufficient-data"
  };
}

function getMethodMetadata(payload, { isAssumption = false } = {}) {
  // Wolfx Accuracyは説明文字列。数値コードや未定義のisPlumを解釈しない。
  const descriptions = [payload.Accuracy?.Epicenter, payload.Accuracy?.Depth]
    .map((value) => String(value ?? "").normalize("NFKC").replace(/\s+/gu, ""));
  const statements = String(payload.OriginalText ?? "").normalize("NFKC").split(/[。\n]/u).map(s => s.trim());
  const hasMixedEvidence = statements.some(s => /^(?:通常方式|IPF法)とPLUM法を併用(?:した(?:情報|速報)|による速報)?$/u.test(s));
  const hasPlumEvidence = hasMixedEvidence || statements.some(s => /^PLUM法(?:のみ)?による(?:緊急地震速報|震度予測)(?:[（(](?:予報|警報)[）)])?$/u.test(s));
  // CodeType identifies this intensity-only announcement, not every source method.
  const level = String(payload.CodeType ?? "").normalize("NFKC").trim() === "最大予測震度のみの緊急地震速報"
    || descriptions.some(s => /^(?:P波|S波|P波\/S波)レベル(?:越え|法)$/u.test(s));
  const ipf = descriptions.some(s => /^IPF法\((?:[1-4]点|5点以上)\)$/u.test(s));
  const ipfOne = descriptions.some(s => s === "IPF法(1点)");
  const reliable = descriptions.length === 2 && descriptions.every(s => /^(?:IPF法\((?:[2-4]点|5点以上)\)|着未着法|EPOS|防災科研システム)$/u.test(s));
  const type = hasMixedEvidence
    ? "mixed"
    : hasPlumEvidence
      ? "plum"
      : isAssumption
        ? "assumption"
        : level ? "level" : ipf ? "normal" : "unknown";
  return { type, hasPlumEvidence, ipfOne,
    hypocenterMethod: isAssumption ? "assumption" : level ? "level" : ipf ? (ipfOne ? "ipf-one-point" : "ipf") : "unknown",
    intensityMethod: hasMixedEvidence ? "mixed" : hasPlumEvidence ? "plum" : "unknown",
    reliability: isAssumption ? "assumed" : level || ipfOne ? "low" : reliable ? "usable" : "unknown" };
}

function getDetectionPointMetadata(payload) {
  // Wolfxの公開フィールドには観測点数がないため、存在しない独自フィールドは推測しない。
  // 原文が明示的に1観測点と述べている場合だけ確定扱いにする。
  const text = String(payload.OriginalText ?? "").normalize("NFKC");
  const mentions = [...text.matchAll(/(?<![\d.])(\d+)(?:つの)?観測点(?!数)/gu)];
  const counts = new Set();
  let negatedOne = false;
  for (const match of mentions) {
    const count = Number(match[1]);
    const suffix = text.slice(match.index + match[0].length);
    if (/^\s*(?:で(?:は|も)?な(?:い|く)|ではありません|ではなく|以外|未満)/u.test(suffix)) {
      if (count === 1) negatedOne = true;
      continue;
    }
    if (Number.isSafeInteger(count) && count > 0) counts.add(count);
  }
  // 複数の異なる記述や否定との矛盾は、観測点数を確定する根拠にしない。
  if (counts.size === 1 && !(negatedOne && counts.has(1))) {
    const pointCount = [...counts][0];
    return { pointCount, isOnePoint: pointCount === 1,
      status: pointCount === 1 ? "confirmed" : "not-one-point", evidence: "original-text" };
  }
  if (negatedOne && counts.size === 0) {
    return { pointCount: null, isOnePoint: false, status: "not-one-point", evidence: "original-text" };
  }
  return { pointCount: null, isOnePoint: false, status: "unknown", evidence: "insufficient-data" };
}

function getPlumObservationPointCount(payload) {
  // Accuracy.Epicenter の IPF 点数は震源推定用で、PLUM 入力点数とは別なので流用しない。
  const text = String(payload.OriginalText ?? "").normalize("NFKC").replace(/\s+/gu, "");
  if (!/PLUM法/u.test(text)) return null;
  return /PLUM法(?:予想|予測)(?:が|は)?1点精度/u.test(text)
    || /PLUM法.{0,24}1点のリアルタイム震度/u.test(text)
    || /1点のリアルタイム震度.{0,24}PLUM法/u.test(text)
    || /PLUM法.{0,24}(?:1地点|1観測点).{0,12}(?:リアルタイム震度|震度予測)/u.test(text)
    ? 1
    : null;
}

function getReportTimestamp(eew) {
  const announced = Date.parse(eew?.announcedTime ?? "");
  if (Number.isFinite(announced)) return announced;
  const origin = Date.parse(eew?.originTime ?? "");
  return Number.isFinite(origin) ? origin : NaN;
}

function getReceivedTimestamp(eew) {
  const received = Date.parse(eew?.receivedAt ?? "");
  return Number.isFinite(received) ? received : NaN;
}

function getTerminalPriority(eew) {
  if (eew?.isCancel) return 3;
  if (eew?.isFinal) return 2;
  return 1;
}

function compareReportVersions(next, current) {
  if (!current) return 1;
  if (next.serial !== current.serial) return next.serial > current.serial ? 1 : -1;
  const nextReportTime = getReportTimestamp(next);
  const currentReportTime = getReportTimestamp(current);
  if (nextReportTime !== currentReportTime) {
    if (!Number.isFinite(nextReportTime)) return -1;
    if (!Number.isFinite(currentReportTime)) return 1;
    return nextReportTime > currentReportTime ? 1 : -1;
  }
  const terminalDifference = getTerminalPriority(next) - getTerminalPriority(current);
  if (terminalDifference) return Math.sign(terminalDifference);
  const sourcePriority = { websocket: 2, http: 1 };
  return (sourcePriority[next.transport] ?? 0) - (sourcePriority[current.transport] ?? 0);
}

function getIntensityRank(value) {
  return ["", "1", "2", "3", "4", "5-", "5+", "6-", "6+", "7"].indexOf(value);
}

function sortDisplayEvents(events) {
  return events.sort((a, b) => {
    if (a.isCancel !== b.isCancel) return a.isCancel ? 1 : -1;
    if (a.isWarn !== b.isWarn) return a.isWarn ? -1 : 1;
    const intensityDifference = getIntensityRank(b.maxIntensity) - getIntensityRank(a.maxIntensity);
    if (intensityDifference) return intensityDifference;
    return (getReportTimestamp(b) || 0) - (getReportTimestamp(a) || 0);
  });
}

export function normalizeWolfxEew(payload, { receivedAt = Date.now(), transport = "websocket" } = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const eventId = cleanText(payload.EventID, "", 80);
  if (!eventId) return null;

  const announcedTime = parseJstDateTime(payload.AnnouncedTime);
  const originTime = parseJstDateTime(payload.OriginTime);
  const latitude = asFiniteNumber(payload.Latitude, { min: -90, max: 90 });
  const longitude = asFiniteNumber(payload.Longitude, { min: -180, max: 180 });
  const isAssumption = asBoolean(payload.isAssumption);
  const method = getMethodMetadata(payload, { isAssumption });
  const provisionalSource = isAssumption || method.hypocenterMethod === "level";
  // Wolfx uses fixed compatibility values for these source methods.
  const depth = provisionalSource ? null : asFiniteNumber(payload.Depth, { min: 0, max: 1_000 });
  const rawMagnitude = asFiniteNumber(payload.Magnitude ?? payload.Magunitude, { min: 0, max: 10.5 });
  const magnitude = !provisionalSource && rawMagnitude !== null && rawMagnitude > 0 ? rawMagnitude : null;
  const isCancel = asBoolean(payload.isCancel);
  const detection = getDetectionPointMetadata(payload);
  const plumObservationPointCount = getPlumObservationPointCount(payload);
  if (method.ipfOne && detection.status === "unknown") {
    Object.assign(detection, { pointCount: 1, isOnePoint: true, status: "confirmed", evidence: "accuracy-description" });
  }
  const isPlum = method.hasPlumEvidence;
  const coordinates = latitude !== null && longitude !== null ? [longitude, latitude] : null;
  const canRenderWaves = Boolean(!isCancel && !isAssumption && coordinates && originTime && depth !== null
    && method.reliability === "usable" && method.type !== "plum" && !detection.isOnePoint);

  return {
    source: "Wolfx JMA EEW",
    transport,
    eventId,
    serial: Math.max(0, Number.parseInt(payload.Serial, 10) || 0),
    title: cleanText(payload.Title, "緊急地震速報"),
    codeType: cleanText(payload.CodeType),
    issueSource: cleanText(payload.Issue?.Source, "気象庁"),
    issueStatus: cleanText(payload.Issue?.Status),
    announcedTime,
    originTime,
    hypocenter: cleanText(payload.Hypocenter, "震源調査中"),
    coordinates,
    magnitude,
    depth,
    maxIntensity: normalizeIntensity(payload.MaxIntensity),
    accuracy: {
      epicenter: cleanText(payload.Accuracy?.Epicenter),
      depth: cleanText(payload.Accuracy?.Depth),
      magnitude: cleanText(payload.Accuracy?.Magnitude)
    },
    warnAreas: Array.isArray(payload.WarnArea)
      ? payload.WarnArea.slice(0, 200).map((area) => {
        // Wolfx defines Shindo1 as maximum and Shindo2 as minimum.
        // Also tolerate older/reversed pairs without displaying a descending range.
        let from = normalizeIntensity(area?.Shindo2);
        let to = normalizeIntensity(area?.Shindo1);
        if (from && to && getIntensityRank(from) > getIntensityRank(to)) [from, to] = [to, from];
        return {
          code: cleanText(area?.Code, "", 20),
          name: cleanText(area?.Chiiki),
          from,
          to,
          ...normalizeRegionalArrival(area, announcedTime),
          source: "Wolfx JMA EEW",
          isWarning: area?.Type === "警報" ? true : area?.Type === "予報" ? false : null,
          type: cleanText(area?.Type)
        };
      }).filter((area) => area.name)
      : [],
    isWarn: asBoolean(payload.isWarn),
    isFinal: asBoolean(payload.isFinal),
    isCancel,
    isTraining: asBoolean(payload.isTraining) || /訓練|練習/.test(cleanText(payload.Title)),
    isAssumption,
    isPlum,
    methodType: method.type,
    hypocenterMethod: method.hypocenterMethod,
    intensityMethod: method.intensityMethod,
    hypocenterReliability: method.reliability,
    detectionPointCount: detection.pointCount,
    onePointDetectionStatus: detection.status,
    onePointDetectionEvidence: detection.evidence,
    isOnePointDetection: detection.isOnePoint,
    plumObservationPointCount,
    // Presentation only: a one-point estimate is not an assumed source.
    hypocenterMarkerUncertain: isAssumption || method.type === "plum" || method.hypocenterMethod === "level" || detection.isOnePoint,
    hypocenterStatusLabel: isAssumption || method.type === "plum" ? "仮定位置"
      : method.hypocenterMethod === "level" ? "震源調査中" : detection.isOnePoint ? "1点検知・初期推定" : "",
    canRenderWaves,
    uncertaintyLabel: method.type === "mixed"
      ? `通常方式とPLUM法を併用した情報${isAssumption ? "・仮定震源要素を使用" : ""}`
      : method.type === "plum"
        ? `PLUM法による情報${isAssumption ? "・仮定震源要素を使用" : "（震源要素が確定していません）"}`
        : (isAssumption ? "仮定震源要素を使用・実際の震源ではありません" : method.hypocenterMethod === "level"
          ? "観測点で揺れを検知・震源調査中" : method.reliability === "low" || detection.isOnePoint
            ? "初期解析・震源や規模が大きく変わる可能性があります" : ""),
    receivedAt: new Date(receivedAt).toISOString()
  };
}

export function isWolfxEewActive(eew, now = Date.now()) {
  if (!eew || eew.isCancel || eew.isTraining) return false;
  const referenceTime = getReportTimestamp(eew);
  if (!Number.isFinite(referenceTime) || referenceTime > now + FUTURE_TIME_TOLERANCE_MS) return false;
  const maxAge = eew.isFinal ? EEW_FINAL_DISPLAY_MS : EEW_ACTIVE_MAX_AGE_MS;
  return now - referenceTime < maxAge;
}

export function canContinueWolfxEewWaves(eew, now) {
  if (!eew.canRenderWaves || eew.isCancel || eew.isTraining) return false;
  const origin = Date.parse(eew.originTime ?? "");
  return now - origin < EEW_RECENT_HISTORY_MS && origin <= now + FUTURE_TIME_TOLERANCE_MS
    && getReportTimestamp(eew) <= now + FUTURE_TIME_TOLERANCE_MS;
}

export function createWolfxEewEventStore({ now = () => Date.now() } = {}) {
  const activeByEventId = new Map();
  const recentByEventId = new Map();
  const cancelledByEventId = new Map();

  function prune() {
    const currentTime = now();
    for (const [eventId, eew] of activeByEventId) {
      if (isWolfxEewActive(eew, currentTime)) continue;
      activeByEventId.delete(eventId);
      recentByEventId.set(eventId, eew);
    }
    for (const [eventId, tombstone] of cancelledByEventId) {
      if (tombstone.expiresAt <= currentTime) cancelledByEventId.delete(eventId);
    }
    for (const [eventId, eew] of recentByEventId) {
      const receivedTime = getReceivedTimestamp(eew);
      if (!Number.isFinite(receivedTime) || currentTime - receivedTime > EEW_RECENT_HISTORY_MS) recentByEventId.delete(eventId);
    }
  }

  function accept(payload, { transport = "websocket" } = {}) {
    const currentTime = now();
    const next = normalizeWolfxEew(payload, { receivedAt: currentTime, transport });
    if (!next) return { accepted: false, reason: "invalid-payload" };
    if (next.isTraining) return { accepted: false, reason: "training", event: next };
    prune();

    if (next.isCancel) {
      const current = activeByEventId.get(next.eventId) ?? recentByEventId.get(next.eventId);
      if (current && compareReportVersions(next, current) <= 0) {
        return { accepted: false, reason: "older-or-duplicate", event: next };
      }
      activeByEventId.delete(next.eventId);
      recentByEventId.set(next.eventId, next);
      cancelledByEventId.set(next.eventId, {
        serial: next.serial,
        cancelledAt: currentTime,
        expiresAt: currentTime + EEW_CANCEL_TOMBSTONE_MS
      });
      return { accepted: true, reason: "cancelled", event: next };
    }
    if (cancelledByEventId.has(next.eventId)) return { accepted: false, reason: "cancelled-event", event: next };

    const current = activeByEventId.get(next.eventId) ?? recentByEventId.get(next.eventId);
    if (compareReportVersions(next, current) <= 0) return { accepted: false, reason: "older-or-duplicate", event: next };
    if (!isWolfxEewActive(next, currentTime)) {
      recentByEventId.set(next.eventId, next);
      activeByEventId.delete(next.eventId);
      return { accepted: false, reason: "stale", event: next };
    }
    activeByEventId.set(next.eventId, next);
    recentByEventId.set(next.eventId, next);
    return { accepted: true, reason: "updated", event: next };
  }

  function getSnapshot(connection = {}) {
    prune();
    const currentTime = now();
    const cancellationEvents = [...recentByEventId.values()].filter((eew) => (
      eew.isCancel && currentTime - getReceivedTimestamp(eew) <= EEW_CANCEL_DISPLAY_MS
    ));
    const activeEvents = sortDisplayEvents([...activeByEventId.values(), ...cancellationEvents])
      .map((eew) => ({ ...eew, phase: eew.isCancel ? "cancelled" : (eew.isFinal ? "final" : "active") }));
    return {
      activeEvents,
      recentEvents: sortDisplayEvents([...recentByEventId.values()]).map((eew) => ({ ...eew })),
      connection: { ...connection },
      updatedAt: new Date(currentTime).toISOString()
    };
  }

  function getNextTransitionAt() {
    prune();
    const transitions = [];
    for (const eew of activeByEventId.values()) {
      const referenceTime = getReportTimestamp(eew);
      const maxAge = eew.isFinal ? EEW_FINAL_DISPLAY_MS : EEW_ACTIVE_MAX_AGE_MS;
      if (Number.isFinite(referenceTime)) transitions.push(referenceTime + maxAge);
    }
    for (const eew of recentByEventId.values()) {
      if (!eew.isCancel) continue;
      const receivedTime = getReceivedTimestamp(eew);
      if (Number.isFinite(receivedTime)) transitions.push(receivedTime + EEW_CANCEL_DISPLAY_MS);
    }
    return transitions.filter((value) => value > now()).sort((a, b) => a - b)[0] ?? null;
  }

  function clear() {
    activeByEventId.clear();
    recentByEventId.clear();
    cancelledByEventId.clear();
  }

  return { accept, clear, getNextTransitionAt, getSnapshot, prune };
}

export function createWolfxEewClient({
  onUpdate,
  onStatus,
  onDiagnostic,
  WebSocketImpl = globalThis.WebSocket ? WolfxSharedSocket : undefined,
  fetchImpl = globalThis.fetch,
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  random = Math.random,
  now = () => Date.now()
} = {}) {
  const store = createWolfxEewEventStore({ now });
  let socket = null;
  let socketGeneration = 0;
  let stopped = true;
  let reconnectTimer = 0;
  let expiryTimer = 0;
  let heartbeatTimer = 0;
  let healthTimer = 0;
  let connectTimer = 0;
  let fallbackTimer = 0;
  let lastSnapshotAttemptAt = -Infinity;
  let reconnectDelay = RECONNECT_MIN_MS;
  let snapshotAbortController = null;
  let connectionStatus = "stopped";
  let connectionDetail = "";
  let lastConnectedAt = null;
  let lastMessageAt = null;
  let lastHttpSuccessAt = null;
  let httpFailed = false;

  const setTimeoutRef = windowRef?.setTimeout?.bind(windowRef) ?? globalThis.setTimeout;
  const clearTimeoutRef = windowRef?.clearTimeout?.bind(windowRef) ?? globalThis.clearTimeout;
  const setIntervalRef = windowRef?.setInterval?.bind(windowRef) ?? globalThis.setInterval;
  const clearIntervalRef = windowRef?.clearInterval?.bind(windowRef) ?? globalThis.clearInterval;

  const connectionSnapshot = () => ({ status: connectionStatus, detail: connectionDetail, lastConnectedAt, lastMessageAt, lastHttpSuccessAt });

  function emit() {
    onUpdate?.(store.getSnapshot(connectionSnapshot()));
    scheduleExpiry();
  }

  function setStatus(status, detail = "") {
    connectionStatus = status;
    connectionDetail = detail;
    onStatus?.({ status, detail, lastConnectedAt, lastMessageAt, lastHttpSuccessAt, httpFailed });
    emit();
  }

  function clearTimers() {
    clearTimeoutRef(reconnectTimer);
    clearTimeoutRef(expiryTimer);
    clearIntervalRef(heartbeatTimer);
    clearIntervalRef(healthTimer);
    clearTimeoutRef(connectTimer);
    clearIntervalRef(fallbackTimer);
    reconnectTimer = 0;
    expiryTimer = 0;
    heartbeatTimer = 0;
    healthTimer = 0;
    connectTimer = 0;
    fallbackTimer = 0;
  }

  function scheduleExpiry() {
    clearTimeoutRef(expiryTimer);
    expiryTimer = 0;
    const nextTransitionAt = store.getNextTransitionAt();
    if (!nextTransitionAt) return;
    expiryTimer = setTimeoutRef(() => {
      expiryTimer = 0;
      emit();
    }, Math.max(100, nextTransitionAt - now() + 100));
  }

  function acceptPayload(payload, transport) {
    const result = store.accept(payload, { transport });
    if (!result.accepted) {
      onDiagnostic?.({ type: "payload-ignored", reason: result.reason, eventId: result.event?.eventId ?? "" });
      if (["stale", "cancelled-event"].includes(result.reason)) emit();
      return result;
    }
    emit();
    return result;
  }

  async function fetchSnapshot() {
    if (typeof fetchImpl !== "function" || stopped) return;
    if (now() - lastSnapshotAttemptAt < HTTP_FALLBACK_INTERVAL_MS) return;
    lastSnapshotAttemptAt = now();
    snapshotAbortController?.abort();
    const controller = new AbortController();
    snapshotAbortController = controller;
    const timeout = setTimeoutRef(() => controller.abort(), 15000);
    try {
      const response = await fetchImpl(WOLFX_EEW_HTTP_URL, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (stopped || controller.signal.aborted || snapshotAbortController !== controller) return;
      lastHttpSuccessAt = new Date(now()).toISOString();
      httpFailed = false;
      onStatus?.({ status: connectionStatus, detail: connectionDetail, lastConnectedAt, lastMessageAt, lastHttpSuccessAt, httpFailed });
      if (!acceptPayload(payload, "http").accepted) emit();
    } catch (error) {
      if (!stopped && snapshotAbortController === controller) {
        httpFailed = true;
        onStatus?.({ status: connectionStatus, detail: connectionDetail, lastConnectedAt, lastMessageAt, lastHttpSuccessAt, httpFailed });
      }
      if (error?.name !== "AbortError") onDiagnostic?.({ type: "snapshot-error", message: cleanText(error?.message, "取得失敗", 120) });
    } finally {
      clearTimeoutRef(timeout);
      if (snapshotAbortController === controller) snapshotAbortController = null;
    }
  }

  function requestLatest({ includeHttp = true } = {}) {
    if (socket && socket.readyState === WebSocketImpl?.OPEN) {
      try { socket.send("query_jmaeew"); } catch (error) {
        onDiagnostic?.({ type: "query-error", message: cleanText(error?.message, "送信失敗", 120) });
      }
    }
    if (includeHttp) void fetchSnapshot();
  }

  function startHttpFallback() {
    if (!fallbackTimer && typeof fetchImpl === "function") {
      fallbackTimer = setIntervalRef(() => {
        if (!stopped && (!socket || socket.readyState !== WebSocketImpl?.OPEN)) void fetchSnapshot();
      }, HTTP_FALLBACK_INTERVAL_MS);
    }
  }

  function scheduleReconnect() {
    if (stopped || reconnectTimer) return;
    setStatus("reconnecting");
    startHttpFallback();
    const delay = Math.round(reconnectDelay * (1 + Math.max(0, Math.min(1, random())) * 0.25));
    reconnectTimer = setTimeoutRef(() => {
      reconnectTimer = 0;
      connect();
    }, delay);
    reconnectDelay = Math.min(RECONNECT_MAX_MS, reconnectDelay * 2);
  }

  function connect() {
    if (stopped || reconnectTimer || (socket && [WebSocketImpl?.OPEN, WebSocketImpl?.CONNECTING].includes(socket.readyState))) return;
    if (typeof WebSocketImpl !== "function") {
      setStatus("unsupported", "WebSocket unavailable");
      void fetchSnapshot();
      startHttpFallback();
      return;
    }
    const generation = ++socketGeneration;
    setStatus("connecting");
    void fetchSnapshot();
    let nextSocket;
    try {
      nextSocket = new WebSocketImpl(WOLFX_EEW_WEBSOCKET_URL);
      socket = nextSocket;
    } catch (error) {
      onDiagnostic?.({ type: "connection-error", message: cleanText(error?.message, "接続失敗", 120) });
      scheduleReconnect();
      return;
    }
    const isCurrent = () => !stopped && generation === socketGeneration && socket === nextSocket;
    const finishConnection = (closeSocket = false) => {
      if (!isCurrent()) return;
      socket = null;
      clearTimeoutRef(connectTimer);
      connectTimer = 0;
      clearIntervalRef(heartbeatTimer);
      clearIntervalRef(healthTimer);
      heartbeatTimer = healthTimer = 0;
      if (closeSocket) {
        try { nextSocket.close(); } catch { /* no-op */ }
      }
      scheduleReconnect();
    };
    connectTimer = setTimeoutRef(() => {
      connectTimer = 0;
      if (isCurrent() && nextSocket.readyState === WebSocketImpl.CONNECTING) {
        onDiagnostic?.({ type: "connection-timeout" });
        finishConnection(true);
      }
    }, CONNECT_TIMEOUT_MS);

    nextSocket.addEventListener("open", () => {
      if (!isCurrent()) return;
      clearTimeoutRef(connectTimer);
      connectTimer = 0;
      clearIntervalRef(fallbackTimer);
      fallbackTimer = 0;
      lastConnectedAt = new Date(now()).toISOString();
      lastMessageAt = lastConnectedAt;
      setStatus("connected");
      requestLatest({ includeHttp: false });
      clearIntervalRef(heartbeatTimer);
      clearIntervalRef(healthTimer);
      heartbeatTimer = setIntervalRef(() => {
        if (!isCurrent() || nextSocket.readyState !== WebSocketImpl.OPEN) return;
        try { nextSocket.send("ping"); } catch { finishConnection(true); }
      }, HEARTBEAT_INTERVAL_MS);
      healthTimer = setIntervalRef(() => {
        if (isCurrent() && Date.parse(lastMessageAt ?? "") > Date.parse(lastConnectedAt ?? "") &&
          now() - Date.parse(lastConnectedAt ?? "") >= HEARTBEAT_INTERVAL_MS) {
          reconnectDelay = RECONNECT_MIN_MS;
        }
        const lastMessageTimestamp = Date.parse(lastMessageAt ?? "");
        if (!isCurrent() || !Number.isFinite(lastMessageTimestamp) || now() - lastMessageTimestamp <= CONNECTION_STALE_MS) return;
        setStatus("stale", "heartbeat timeout");
        finishConnection(true);
      }, 15_000);
    });
    nextSocket.addEventListener("message", (event) => {
      if (!isCurrent()) return;
      lastMessageAt = new Date(now()).toISOString();
      const text = String(event.data ?? "");
      if (!text || text === "pong") return;
      if (text === "ping") {
        try { nextSocket.send("pong"); } catch { finishConnection(true); }
        return;
      }
      try {
        const payload = JSON.parse(text);
        if (["heartbeat", "pong"].includes(payload?.type)) {
          if (payload.type === "heartbeat") nextSocket.send("ping");
          return;
        }
        acceptPayload(payload, "websocket");
      } catch (error) {
        onDiagnostic?.({ type: "message-error", message: cleanText(error?.message, "解析失敗", 120) });
      }
    });
    nextSocket.addEventListener("close", () => finishConnection());
    nextSocket.addEventListener("error", () => {
      if (!isCurrent()) return;
      onDiagnostic?.({ type: "socket-error" });
      finishConnection(true);
    });
  }

  function handleVisibilityChange() {
    if (documentRef?.visibilityState === "visible") refresh();
  }

  function handlePageHide() {
    if (stopped) return;
    socketGeneration += 1;
    snapshotAbortController?.abort();
    snapshotAbortController = null;
    lastSnapshotAttemptAt = -Infinity;
    clearTimers();
    const closingSocket = socket;
    socket = null;
    try { closingSocket?.close(); } catch { /* no-op */ }
    setStatus("suspended", "page hidden");
  }

  function handlePageShow() {
    if (!stopped) refresh();
  }

  function start() {
    if (!stopped) {
      refresh();
      return;
    }
    stopped = false;
    documentRef?.addEventListener?.("visibilitychange", handleVisibilityChange);
    windowRef?.addEventListener?.("pagehide", handlePageHide);
    windowRef?.addEventListener?.("pageshow", handlePageShow);
    connect();
  }

  function refresh() {
    if (stopped) {
      start();
      return;
    }
    if (socket && socket.readyState === WebSocketImpl?.OPEN) {
      requestLatest({ includeHttp: true });
      return;
    }
    if (!socket || socket.readyState !== WebSocketImpl?.CONNECTING) connect();
    else void fetchSnapshot();
  }

  function stop({ clear = true } = {}) {
    stopped = true;
    socketGeneration += 1;
    documentRef?.removeEventListener?.("visibilitychange", handleVisibilityChange);
    windowRef?.removeEventListener?.("pagehide", handlePageHide);
    windowRef?.removeEventListener?.("pageshow", handlePageShow);
    snapshotAbortController?.abort();
    snapshotAbortController = null;
    lastSnapshotAttemptAt = -Infinity;
    lastHttpSuccessAt = null;
    clearTimers();
    const closingSocket = socket;
    socket = null;
    try { closingSocket?.close(); } catch { /* no-op */ }
    if (clear) store.clear();
    setStatus("stopped");
  }

  return {
    getLatest: () => store.getSnapshot(connectionSnapshot()).activeEvents[0] ?? null,
    getSnapshot: () => store.getSnapshot(connectionSnapshot()),
    refresh,
    start,
    stop
  };
}
