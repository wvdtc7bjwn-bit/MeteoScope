import { fetchJson } from "./jmaClient.js";
import { JMA_ENDPOINTS, STATIC_DATA_CACHE_TTL_MS } from "../config.js";
import { getEarthquakeIntensityColor, getEarthquakeIntensityRank } from "../earthquakeIntensity.js";
import { normalizeHistoryCoordinates, parseHistoryDepth, parseHistoryNumber, canonicalHistoryEventId, getEarthquakeHistoryApiUrl } from "./earthquakeHistoryApi.js";

const EVENT_ENDPOINT = getEarthquakeHistoryApiUrl("earthquake-history-event");
const AREA_BOUNDARY_SNAP_TOLERANCE_KM = 5;
// The boundary dataset assigns these three island features to Nemuro's area
// code. A report elsewhere in that area does not locate shaking on the islands.
const NEMURO_OBSERVATION_ONLY_ISLAND_IDS = new Set([188, 189, 190]); // Shikotan, Kunashiri, Etorofu
// Static area geometry is shared across reports; never rescan every vertex
// for each earthquake in the recent-history list. Intensities remain per-call.
const geometryBoundsCache = new WeakMap();

export function requiresEarthquakeAreaObservation(feature) {
  const { code, id } = feature?.properties ?? {};
  return code === "167" && NEMURO_OBSERVATION_ONLY_ISLAND_IDS.has(id);
}

export async function fetchEarthquakeHistoryEvent(eventId, { signal } = {}) {
  const id = normalizeEarthquakeHistoryEventId(eventId);
  if (!id) throw new TypeError("地震IDが不正です");
  const [payload, areaGeoJson] = await Promise.all([
    fetchJson(`${EVENT_ENDPOINT}?id=${encodeURIComponent(id)}&v=3`, {
    // Supplementary long-period observations can become available later. Do
    // not hide the server's one-minute retry policy behind a day-long cache.
    ttlMs: 60 * 1000,
    timeoutMs: 25_000,
    retryCount: 0,
    signal,
    cancelUnderlying: true,
    staleIfError: false
    }),
    fetchJson(JMA_ENDPOINTS.earthquakeAreas, {
      ttlMs: STATIC_DATA_CACHE_TTL_MS,
      cache: "force-cache",
      signal,
      cancelUnderlying: true
    }).catch(() => null)
  ]);
  if (!payload?.ok || !payload.event) throw new Error("地震の詳細を取得できませんでした");
  const event = normalizeEarthquakeHistoryEvent(payload.event, id);
  return {
    ...event,
    intensityAreaFeatures: buildHistoricalIntensityAreaFeatures(event.stations, areaGeoJson)
  };
}

export function buildHistoricalIntensityAreaFeatures(stations = [], geoJson = null) {
  if (!stations.length) return [];
  const areaGroups = new Map();
  const areaFeatures = (geoJson?.features ?? []).flatMap((feature) => {
    const areaCode = String(feature?.properties?.code ?? feature?.properties?.areaCode ?? "").trim();
    const bounds = getGeometryBounds(feature?.geometry);
    if (!areaCode || !bounds) return [];
    const groupKey = requiresEarthquakeAreaObservation(feature) ? feature : areaCode;
    let group = areaGroups.get(groupKey);
    if (!group) {
      group = { areaCode, features: [], intensity: "" };
      areaGroups.set(groupKey, group);
    }
    group.features.push({ feature, bounds });
    return [{ feature, bounds, group }];
  });
  for (const station of stations) {
    const coordinate = station?.coordinates;
    if (!Array.isArray(coordinate) || !station.intensity) continue;
    const [longitude, latitude] = coordinate;
    let contained = false;
    for (const { feature, bounds, group } of areaFeatures) {
      if (longitude < bounds[0] || longitude > bounds[2] || latitude < bounds[1] || latitude > bounds[3]) continue;
      if (!geometryContainsCoordinate(feature.geometry, coordinate)) continue;
      contained = true;
      setAreaIntensity(group, station.intensity);
    }
    // The JMA station coordinate catalogue and area polygons can differ by a
    // small amount at a boundary. Keep exact containment first; only snap an
    // unmatched station to its nearest area when the edge is within 5 km.
    if (contained) continue;
    const nearestArea = findNearestAreaFeature(coordinate, areaFeatures);
    if (nearestArea && nearestArea.distanceKm <= AREA_BOUNDARY_SNAP_TOLERANCE_KM) {
      setAreaIntensity(nearestArea.group, station.intensity);
    }
  }
  return [...areaGroups.values()].filter((group) => group.intensity).map((group) => {
    const properties = group.features[0]?.feature.properties ?? {};
    const intensity = group.intensity;
    return {
      type: "Feature",
      geometry: combineAreaGeometries(group.features.map(({ feature }) => feature.geometry)),
      properties: {
        ...properties,
        code: group.areaCode,
        areaCode: group.areaCode,
        areaName: properties.name ?? group.areaCode,
        intensity,
        intensityLabel: `震度${intensity.replace("-", "弱").replace("+", "強")}`,
        color: getEarthquakeIntensityColor(intensity),
        fillOpacity: 0.48,
        lineWidth: 1.3,
        sortKey: getEarthquakeIntensityRank(intensity)
      }
    };
  });
}

function setAreaIntensity(group, intensity) {
  if (group && getEarthquakeIntensityRank(intensity) > getEarthquakeIntensityRank(group.intensity)) {
    group.intensity = intensity;
  }
}

function findNearestAreaFeature(coordinate, areaFeatures) {
  const [longitude, latitude] = coordinate;
  const cosine = Math.max(0.01, Math.cos(latitude * Math.PI / 180));
  let nearest = null;
  for (const entry of areaFeatures) {
    const [minLongitude, minLatitude, maxLongitude, maxLatitude] = entry.bounds;
    const boundsDeltaX = Math.max(minLongitude - longitude, 0, longitude - maxLongitude) * 111.32 * cosine;
    const boundsDeltaY = Math.max(minLatitude - latitude, 0, latitude - maxLatitude) * 110.57;
    const boundsDistanceKm = Math.hypot(boundsDeltaX, boundsDeltaY);
    if (boundsDistanceKm > AREA_BOUNDARY_SNAP_TOLERANCE_KM || (nearest && boundsDistanceKm > nearest.distanceKm)) continue;
    const distanceKm = getGeometryBoundaryDistanceKm(entry.feature.geometry, coordinate, cosine);
    if (Number.isFinite(distanceKm) && (!nearest || distanceKm < nearest.distanceKm)) {
      nearest = { ...entry, distanceKm };
    }
  }
  return nearest;
}

function getGeometryBoundaryDistanceKm(geometry, coordinate, cosine) {
  const lines = geometry?.type === "Polygon"
    ? geometry.coordinates
    : geometry?.type === "MultiPolygon" ? geometry.coordinates.flat() : [];
  let minimumDistanceKm = Infinity;
  for (const ring of lines) {
    if (!Array.isArray(ring) || ring.length < 2) continue;
    for (let index = 1; index < ring.length; index += 1) {
      const previous = ring[index - 1];
      const current = ring[index];
      if (![previous?.[0], previous?.[1], current?.[0], current?.[1]].every(Number.isFinite)) continue;
      const startX = (previous[0] - coordinate[0]) * 111.32 * cosine;
      const startY = (previous[1] - coordinate[1]) * 110.57;
      const endX = (current[0] - coordinate[0]) * 111.32 * cosine;
      const endY = (current[1] - coordinate[1]) * 110.57;
      const deltaX = endX - startX;
      const deltaY = endY - startY;
      const lengthSquared = deltaX ** 2 + deltaY ** 2;
      const ratio = lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, -(startX * deltaX + startY * deltaY) / lengthSquared));
      minimumDistanceKm = Math.min(minimumDistanceKm, Math.hypot(startX + deltaX * ratio, startY + deltaY * ratio));
    }
  }
  return minimumDistanceKm;
}

function combineAreaGeometries(geometries) {
  return {
    type: "MultiPolygon",
    coordinates: geometries.flatMap((geometry) => (
      geometry?.type === "Polygon"
        ? [geometry.coordinates]
        : geometry?.type === "MultiPolygon" ? geometry.coordinates : []
    ))
  };
}

function getGeometryBounds(geometry) {
  if (!["Polygon", "MultiPolygon"].includes(geometry?.type)) return null;
  if (geometryBoundsCache.has(geometry)) return geometryBoundsCache.get(geometry);
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const visit = (coordinates) => {
    if (!Array.isArray(coordinates)) return;
    if (coordinates.length >= 2 && coordinates.slice(0, 2).every(Number.isFinite)) {
      bounds[0] = Math.min(bounds[0], coordinates[0]);
      bounds[1] = Math.min(bounds[1], coordinates[1]);
      bounds[2] = Math.max(bounds[2], coordinates[0]);
      bounds[3] = Math.max(bounds[3], coordinates[1]);
      return;
    }
    coordinates.forEach(visit);
  };
  visit(geometry.coordinates);
  const result = bounds.every(Number.isFinite) ? bounds : null;
  geometryBoundsCache.set(geometry, result);
  return result;
}

function geometryContainsCoordinate(geometry, coordinate) {
  const [longitude, latitude] = coordinate;
  const polygons = geometry?.type === "Polygon"
    ? [geometry.coordinates]
    : geometry?.type === "MultiPolygon" ? geometry.coordinates : [];
  return polygons.some((rings) => (
    Array.isArray(rings?.[0])
    && isCoordinateInRing([longitude, latitude], rings[0])
    && !rings.slice(1).some((hole) => isCoordinateInRing([longitude, latitude], hole))
  ));
}

function isCoordinateInRing([longitude, latitude], ring) {
  if (!Array.isArray(ring) || ring.length < 4) return false;
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [x1, y1] = ring[index] ?? [];
    const [x2, y2] = ring[previous] ?? [];
    if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
    const cross = (longitude - x1) * (y2 - y1) - (latitude - y1) * (x2 - x1);
    if (Math.abs(cross) < 1e-10
      && longitude >= Math.min(x1, x2) - 1e-10 && longitude <= Math.max(x1, x2) + 1e-10
      && latitude >= Math.min(y1, y2) - 1e-10 && latitude <= Math.max(y1, y2) + 1e-10) return true;
    const intersects = ((y1 > latitude) !== (y2 > latitude))
      && longitude < ((x2 - x1) * (latitude - y1)) / (y2 - y1) + x1;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function normalizeEarthquakeHistoryEventId(value) {
  const id = String(value ?? "").trim();
  return /^\d{12,17}$/u.test(id) ? id : "";
}

export function normalizeEarthquakeHistoryEvent(event = {}, expectedId = "") {
  const hypocenter = event.hypocenter ?? {};
  const id = normalizeEarthquakeHistoryEventId(hypocenter.id ?? expectedId);
  const coordinates = normalizeHistoryCoordinates(hypocenter.lon, hypocenter.lat);
  if (!id || !coordinates || (expectedId && canonicalHistoryEventId(id) !== canonicalHistoryEventId(expectedId))) {
    throw new Error("地震の詳細データが不正です");
  }
  const [longitude, latitude] = coordinates;
  const stations = (Array.isArray(event.stations) ? event.stations : []).flatMap((station) => {
    const point = normalizeHistoryCoordinates(station?.longitude, station?.latitude);
    const intensity = normalizeIntensity(station?.intensity ?? station?.character);
    const name = String(station?.name ?? "").trim();
    if (!name || !intensity || !point) return [];
    const [stationLongitude, stationLatitude] = point;
    return [{
      id: String(station.code ?? `${name}:${stationLatitude}:${stationLongitude}`),
      name,
      code: String(station.code ?? ""),
      latitude: stationLatitude,
      longitude: stationLongitude,
      coordinates: [stationLongitude, stationLatitude],
      intensity,
      intensityLabel: `震度${intensity.replace("-", "弱").replace("+", "強")}`
    }];
  }).sort((a, b) => (
    getEarthquakeIntensityRank(b.intensity) - getEarthquakeIntensityRank(a.intensity)
    || a.name.localeCompare(b.name, "ja")
  ));
  return {
    id,
    hypocenter: {
      id,
      originTime: String(hypocenter.originTime ?? ""),
      place: String(hypocenter.place ?? "震央地名不明"),
      latitude,
      longitude,
      coordinates,
      depthKm: parseHistoryDepth(hypocenter.depth),
      magnitude: parseHistoryNumber(hypocenter.magnitude),
      maxIntensity: normalizeIntensity(hypocenter.maxIntensity)
    },
    stations,
    longPeriod: event.longPeriod ?? null,
    longPeriodStatus: event.longPeriodStatus ?? "unavailable"
  };
}

function normalizeIntensity(value) {
  const intensity = String(value ?? "")
    .replace(/^震度/u, "")
    .replace(/[０-９]/gu, (digit) => String("０１２３４５６７８９".indexOf(digit)))
    .replace("弱", "-")
    .replace("強", "+")
    .trim();
  // The JMA database contains unsplit "5" and "6" values for observations
  // made under the pre-October-1996 intensity scale. Keep those labels intact.
  return /^(?:1|2|3|4|5|5-|5\+|6|6-|6\+|7)$/u.test(intensity) ? intensity : "";
}
