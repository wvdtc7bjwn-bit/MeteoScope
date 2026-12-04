import { isConfirmedEarthquakeReport } from "../earthquake/realtimeEarthquake.js";
import { getEarthquakeIntensityLevel, normalizeEarthquakeIntensityCode } from "../earthquakeIntensity.js";
import { getDistanceKm } from "../location/distance.js";
import { canContinueWolfxEewWaves } from "./wolfxEew.js";

const MATCH_TIME_MS = 10_000;
const MATCH_DISTANCE_KM = 60;

function hasObservedIntensity(report) {
  if (!isConfirmedEarthquakeReport(report)) return false;
  const intensity = normalizeEarthquakeIntensityCode(report.maxIntensity);
  return intensity === "0" || Boolean(
    getEarthquakeIntensityLevel(intensity)
    || report.intensityAreas?.length || report.intensityCities?.length || report.intensityStations?.length
  );
}

function matchesOrigin(event, report) {
  return Math.abs(Date.parse(event.originTime) - Date.parse(report.eventTimeRaw)) <= MATCH_TIME_MS
    && Array.isArray(report.coordinates)
    && getDistanceKm(event.coordinates, report.coordinates) <= MATCH_DISTANCE_KM;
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
