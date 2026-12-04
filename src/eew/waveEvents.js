import { isConfirmedEarthquakeReport } from "../earthquake/realtimeEarthquake.js";
import { getEarthquakeIntensityLevel, normalizeEarthquakeIntensityCode } from "../earthquakeIntensity.js";
import { getDistanceKm } from "../location/distance.js";
import { canContinueWolfxEewWaves } from "./wolfxEew.js";

const MATCH_TIME_MS = 10_000;
const MATCH_DISTANCE_KM = 60;
const MINUTE_MS = 60_000;

function hasObservedIntensity(report) {
  if (!isConfirmedEarthquakeReport(report)) return false;
  const intensity = normalizeEarthquakeIntensityCode(report.maxIntensity);
  return intensity === "0" || Boolean(
    getEarthquakeIntensityLevel(intensity)
    || report.intensityAreas?.length || report.intensityCities?.length || report.intensityStations?.length
  );
}

function matchesOrigin(event, report) {
  const reportTime = Date.parse(report.eventTimeRaw);
  const timeDifference = Date.parse(event.originTime) - reportTime;
  if (!Number.isFinite(timeDifference) || !Array.isArray(report.coordinates)) return false;
  const distance = getDistanceKm(event.coordinates, report.coordinates);
  if (!Number.isFinite(distance) || distance > MATCH_DISTANCE_KM) return false;
  if (Math.abs(timeDifference) <= MATCH_TIME_MS) return true;
  // Some P2P bulletins retain only the minute of the origin time.
  return report.source === "p2p" && reportTime % MINUTE_MS === 0
    && timeDifference >= 0 && timeDifference < MINUTE_MS
    && (distance <= 15 || (Boolean(event.hypocenter) && event.hypocenter === report.hypocenterName));
}

export function createEewWaveEventSelector() {
  const confirmedEventIds = new Set();

  return function selectEewWaveEvents(activeEvents, recentEvents, reports, now = Date.now()) {
    const candidates = new Map(
      [...activeEvents, ...recentEvents].map(event => [event.eventId, event])
    );
    for (const id of confirmedEventIds) {
      if (!candidates.has(id)) confirmedEventIds.delete(id);
    }
    const waveEvents = [...candidates.values()].filter(event => canContinueWolfxEewWaves(event, now));
    for (const report of reports) {
      if (!hasObservedIntensity(report)) continue;
      const exact = candidates.get(report.eventId);
      if (exact) {
        confirmedEventIds.add(exact.eventId);
        continue;
      }
      const matches = waveEvents.filter(event => matchesOrigin(event, report));
      // A time/location match must be unambiguous when the sources use different IDs.
      if (matches.length === 1) confirmedEventIds.add(matches[0].eventId);
    }

    const activeIds = new Set(activeEvents.map(event => event.eventId));
    const drawableIds = new Set(waveEvents.map(event => event.eventId));
    return [
      ...activeEvents.map(event => event.canRenderWaves && (!drawableIds.has(event.eventId) || confirmedEventIds.has(event.eventId))
        ? { ...event, canRenderWaves: false } : event),
      ...waveEvents.filter(event => !activeIds.has(event.eventId) && !confirmedEventIds.has(event.eventId))
        .map(event => ({ ...event, waveOnly: true }))
    ];
  };
}
