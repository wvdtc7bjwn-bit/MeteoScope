import { parseJstDateTime } from "../utils/jstDateTime.js";
import { normalizeRealtimeIntensity, isSameEarthquake, mergeRealtimeEarthquakes } from "./realtimeEarthquake.js";
import { normalizeLongPeriodClass, selectLatestLongPeriodReport } from "./longPeriodGroundMotion.js";
import { getEarthquakeIntensityRank, getEarthquakeIntensityLabel } from "../config.js";
import { createWolfxSnapshotFallback } from "../utils/wolfxSnapshotFallback.js";
import { WolfxSharedSocket } from "../utils/wolfxSharedSocket.js";

const SOCKET_URL = "wss://ws-api.wolfx.jp/jma_eqlist";
const DETAIL_URL = "https://api.wolfx.jp/jma_earthquake_detail.json";
const STAGES = { "震度速報": "ScalePrompt", "震源に関する情報": "Destination",
  "震源・震度情報": "ScaleAndDestination", "各地の震度に関する情報": "DetailScale" };
const text = value => typeof value === "string" ? value.trim().slice(0, 300) : "";
const number = (value, min, max) => {
  if (value == null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const eventId = value => /^\d{14}$/u.test(text(value)) ? text(value) : "";

function intensityFields(value) {
  const intensity = normalizeRealtimeIntensity(value);
  return { intensity, intensityShort: intensity, intensityLabel: getEarthquakeIntensityLabel(intensity),
    rank: getEarthquakeIntensityRank(intensity) };
}

function normalizeSummary(row) {
  const id = eventId(row?.EventID);
  const issueType = STAGES[text(row?.Title)];
  if (!id || !issueType) return null;
  const time = parseJstDateTime(row.time_full || row.time);
  if (!time) return null;
  const lat = number(row.latitude, -90, 90), lon = number(row.longitude, -180, 180);
  const magnitude = number(row.magnitude, 0, 10.5);
  const intensity = normalizeRealtimeIntensity(row.shindo);
  const key = `wolfx:${id}`;
  return { id: key, eventId: id, eventKey: key, rawId: key, source: "wolfx", issueType,
    title: text(row.Title), reportTitle: text(row.Title), reportTimeRaw: "", reportTime: "",
    eventTimeRaw: time, eventTime: time, hypocenterName: text(row.location),
    coordinates: lat === null || lon === null ? null : [lon, lat],
    depth: number(String(row.depth ?? "").replace(/km$/i, ""), 0, 1000),
    magnitude: magnitude === null ? "--" : magnitude.toFixed(1), maxIntensity: intensity,
    wolfxMaxLongPeriod: normalizeLongPeriodClass(row.max_lpgm),
    maxIntensityShort: intensity, maxIntensityLabel: intensity ? getEarthquakeIntensityLabel(intensity) : "",
    intensityAreas: [], intensityCities: [], intensityStations: [], tsunamiComment: text(row.info) };
}

export function normalizeWolfxEarthquakeList(payload) {
  if (payload?.type && payload.type !== "jma_eqlist") return [];
  return Array.from({ length: 50 }, (_, i) => normalizeSummary(payload?.[`No${i + 1}`])).filter(Boolean);
}

function normalizeDetailEvent(event) {
  const id = eventId(event?.eventId);
  if (!id || !Array.isArray(event.reports)) return { earthquakes: [], longPeriod: null };
  let earthquakes = [], longPeriod = null;
  for (const report of event.reports) {
    const status = text(report?.status);
    const issuedAt = text(report?.issuedAt || report?.time);
    if (!Number.isFinite(Date.parse(issuedAt))) continue;
    if (report.product === "VXSE62") {
      const observation = report.observation ?? {};
      const prefs = Array.isArray(observation.prefs) ? observation.prefs : [];
      const areas = [], stations = [];
      if (status !== "cancelled") for (const area of Array.isArray(observation.areas) ? observation.areas : []) {
        const prefecture = text(prefs[area.pref]?.name);
        areas.push({ code: text(area.code), areaName: text(area.name), prefecture,
          maxClass: normalizeLongPeriodClass(area.lg) });
        for (const station of Array.isArray(area.stations) ? area.stations : []) stations.push({
          code: text(station.code), stationName: text(station.name), areaCode: text(area.code),
          areaName: text(area.name), prefecture, class: normalizeLongPeriodClass(station.lg),
          sva: number(station.sva, 0, Infinity), periods: (Array.isArray(station.periods) ? station.periods : []).map(p => ({
            band: String(p.period ?? ""), unit: "s", class: normalizeLongPeriodClass(p.class), sva: number(p.sva, 0, Infinity)
          }))
        });
      }
      const candidate = { id: text(report.id), eventId: id, source: "wolfx", status,
        serial: report.serial, reportTimeRaw: text(report.time) || issuedAt, issuedAtRaw: issuedAt,
        reportTime: new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "short", timeStyle: "short" }).format(new Date(issuedAt)),
        maxClass: status === "cancelled" ? null : normalizeLongPeriodClass(observation.maxLongPeriod), areas, stations };
      longPeriod = selectLatestLongPeriodReport(longPeriod, candidate);
      continue;
    }
    const issueType = { VXSE51: "ScalePrompt", VXSE52: "Destination", VXSE53: "ScaleAndDestination" }[report.product];
    if (!issueType || status === "cancelled") continue;
    const hypo = event.hypocenters?.[report.hypocenter] ?? {};
    const observation = report.observation ?? {};
    const row = { EventID: id, Title: Object.keys(STAGES).find(key => STAGES[key] === issueType),
      time_full: report.originTime || report.arrivalTime || issuedAt, location: hypo.name,
      latitude: hypo.latitude, longitude: hypo.longitude, depth: hypo.depth,
      magnitude: report.magnitude, shindo: observation.maxIntensity, info: report.comments?.forecast };
    const item = normalizeSummary(row);
    if (!item) continue;
    const areas = [], stations = [];
    const prefs = Array.isArray(observation.prefs) ? observation.prefs : [];
    for (const area of Array.isArray(observation.areas) ? observation.areas : []) {
      const prefecture = text(prefs[area.pref]?.name);
      areas.push({ code: text(area.code), areaName: text(area.name), prefecture, ...intensityFields(area.int) });
      for (const station of Array.isArray(area.stations) ? area.stations : []) stations.push({
        code: text(station.code), stationName: text(station.name), areaName: text(area.name), prefecture,
        ...intensityFields(station.int)
      });
    }
    earthquakes = mergeRealtimeEarthquakes(earthquakes, [{ ...item, reportTimeRaw: issuedAt,
      reportTime: issuedAt, intensityAreas: areas, intensityStations: stations }]);
  }
  return { earthquakes, longPeriod };
}

// Require a unique match. Event IDs from P2P are not JMA event IDs.
function findMatch(item, candidates) {
  const exact = candidates.filter(candidate => item.eventId && item.eventId === candidate.eventId);
  if (exact.length === 1) return exact[0];
  const matches = candidates.filter(candidate => {
    if (!Array.isArray(item.coordinates) || !Array.isArray(candidate.coordinates)) return false;
    const dt = Math.abs(Date.parse(item.eventTimeRaw) - Date.parse(candidate.eventTimeRaw));
    const dm = Math.abs(Number(item.magnitude) - Number(candidate.magnitude));
    return Number.isFinite(dt) && dt <= 120000 && Number.isFinite(dm) && dm <= 0.11
      && Math.abs(item.coordinates[0] - candidate.coordinates[0]) <= 0.051
      && Math.abs(item.coordinates[1] - candidate.coordinates[1]) <= 0.051
      && isSameEarthquake(item, candidate);
  });
  return matches.length === 1 ? matches[0] : null;
}

export function createWolfxEarthquakeClient({ onUpdate = () => {}, onConnection = () => {}, WebSocketImpl = globalThis.WebSocket ? WolfxSharedSocket : undefined,
  fetchImpl = globalThis.fetch?.bind(globalThis), now = () => Date.now(), random = Math.random } = {}) {
  let running = false, generation = 0, socket = null, retry = null, detailTimer = null;
  let watchdog = null, fallbackTimer = null, lastFrame = 0, attempts = 0, lastDetailAt = -Infinity, request = null;
  let summaries = [], earthquakes = [], details = new Map(), cancelled = new Set(), signature = "", pending = false;
  const notify = () => onUpdate();
  const fallback = createWolfxSnapshotFallback({
    url: "https://api.wolfx.jp/jma_eqlist.json", fetchImpl, random,
    onSnapshot: payload => {
      if (!payload?.No1 || typeof payload.No1 !== "object") { onConnection({ httpFailed: true }); return; }
      onConnection({ lastHttpSuccessAt: new Date(now()).toISOString(), httpFailed: false });
      acceptList(payload);
    },
    onFailure: () => onConnection({ httpFailed: true })
  });
  const rebuild = () => {
    earthquakes = mergeRealtimeEarthquakes(summaries.filter(item => !cancelled.has(item.eventId)),
      [...details.values()].flatMap(item => item.earthquakes));
  };
  function queueDetails() {
    if (!running || !fetchImpl) return;
    pending = true;
    if (request || detailTimer) return;
    detailTimer = setTimeout(async () => {
      detailTimer = null;
      if (!running || !pending) return;
      const token = generation;
      pending = false; lastDetailAt = now();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetchImpl(DETAIL_URL, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Wolfx detail unavailable");
        const payload = await response.json();
        if (!running || token !== generation || controller.signal.aborted) return;
        if (!Array.isArray(payload.events)) throw new Error("Invalid Wolfx detail");
        const next = new Map();
        const cancelledIds = new Set();
        for (const event of payload.events.slice(0, 50)) {
          const id = eventId(event.eventId);
          if (id && event.status === "cancelled") cancelledIds.add(id);
          else if (id) next.set(id, normalizeDetailEvent(event));
        }
        details = next; cancelled = cancelledIds; rebuild();
        notify();
      } catch { if (running && token === generation) pending = true; }
      finally {
        clearTimeout(timeout);
        if (request === controller) request = null;
        if (pending && running && token === generation) queueDetails();
      }
    }, Math.max(0, 30000 - (now() - lastDetailAt)));
  }
  function acceptList(payload) {
    if (!running || !payload || typeof payload.No1 !== "object" || payload.No1 === null) return;
    const next = normalizeWolfxEarthquakeList(payload);
    if (!next.length) return;
    const nextSignature = JSON.stringify(next);
    if (nextSignature === signature) return;
    signature = nextSignature; summaries = next; rebuild();
    notify(); queueDetails();
  }
  function connect(token) {
    if (!running || token !== generation || socket) return;
    // Avoid an extra HTTP request on a healthy handshake.
    fallbackTimer = setTimeout(() => { fallbackTimer = null; fallback.start(); }, 3000);
    if (!WebSocketImpl) { onConnection({ status: "unsupported" }); fallback.start(); return; }
    onConnection({ status: "connecting" });
    try { socket = new WebSocketImpl(SOCKET_URL); } catch { onConnection({ status: "reconnecting" }); fallback.start(); schedule(token); return; }
    const current = socket;
    let openedAt = null;
    const check = () => {
      if (!running || socket !== current) return;
      if (now() - lastFrame > 150000) {
        if (current.terminate) current.terminate(); else current.close();
        return;
      }
      if (current.readyState === 1) { try { current.send("ping"); } catch { current.close(); return; } }
      watchdog = setTimeout(check, 60000);
    };
    lastFrame = now();
    watchdog = setTimeout(() => { if (socket === current) current.close(); }, 15000);
    current.onopen = () => {
      if (!running || socket !== current) return;
      clearTimeout(fallbackTimer); fallbackTimer = null;
      fallback.stop();
      onConnection({ status: "connected" });
      clearTimeout(watchdog);
      openedAt = lastFrame = now();
      watchdog = setTimeout(check, 60000);
      try { current.send("query_jmaeqlist"); } catch { current.close(); }
    };
    current.onmessage = event => {
      if (!running || socket !== current) return;
      lastFrame = now();
      if (event.data === "ping") { try { current.send("pong"); } catch { current.close(); } return; }
      if (event.data === "pong") return;
      if (openedAt !== null && now() - openedAt >= 60000) attempts = 0;
      let payload;
      try { payload = JSON.parse(event.data); } catch { return; }
      if (payload?.type !== "jma_eqlist") return;
      acceptList(payload);
    };
    current.onerror = () => { if (socket === current) current.close(); };
    current.onclose = () => {
      if (socket !== current) return;
      clearTimeout(fallbackTimer); fallbackTimer = null;
      socket = null; clearTimeout(watchdog); watchdog = null;
      onConnection({ status: "reconnecting" }); fallback.start(); schedule(token);
    };
  }
  function schedule(token) {
    if (!running || token !== generation || retry) return;
    const delay = Math.min(300000, 10000 * 2 ** Math.min(attempts++, 5))
      * (1 + Math.max(0, Math.min(1, random())) * 0.25);
    retry = setTimeout(() => { retry = null; connect(token); }, Math.round(delay));
  }
  return {
    start() { if (running) return; running = true; connect(++generation); },
    resume({ reconnect = false } = {}) {
      if (!running) { this.start(); return; }
      if (!reconnect && socket?.readyState === 1) {
        try { socket.send("query_jmaeqlist"); } catch { this.resume({ reconnect: true }); }
        return;
      }
      if (!reconnect && socket?.readyState === 0) return;
      this.stop(); attempts = 0; this.start();
    },
    stop() {
      running = false; generation++;
      onConnection({ status: "stopped" });
      fallback.stop();
      clearTimeout(fallbackTimer); fallbackTimer = null;
      clearTimeout(retry); clearTimeout(watchdog); clearTimeout(detailTimer);
      retry = watchdog = detailTimer = null; request?.abort(); request = null; pending = false;
      const old = socket; socket = null; old?.close();
    },
    getEarthquakes() { return [...earthquakes]; },
    isCancelled(id) { return cancelled.has(id); },
    attachLongPeriod(items) {
      return (items ?? []).map(item => {
        const clean = item.longPeriod?.source === "wolfx" ? { ...item, longPeriod: null } : item;
        const match = findMatch(clean, summaries);
        if (!match || cancelled.has(match.eventId)) return clean;
        const report = details.get(match.eventId)?.longPeriod;
        const max = normalizeLongPeriodClass(match.wolfxMaxLongPeriod);
        const candidate = report || (max !== null ? { source: "wolfx", status: "issued", maxClass: max,
          reportTimeRaw: "", reportTime: "", areas: [], stations: [] } : null);
        if (!candidate) return clean;
        const aligned = { ...candidate, eventId: clean.eventId };
        return { ...clean, longPeriod: selectLatestLongPeriodReport(clean.longPeriod, aligned) };
      });
    }
  };
}
