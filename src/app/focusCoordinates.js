import { isDistantEarthquakeReport } from "../earthquakeFormat.js";
import { unwrapLongitudeNear } from "../map/geoLine.js";

function buildTyphoonFocusCoordinates(typhoon) {
  if (!typhoon) return [];
  const focusCircles = [
    ...(typhoon.forecastCircles ?? []),
    {
      center: typhoon.strongWindCenter ?? typhoon.center,
      radius: typhoon.strongWindRadius
    },
    {
      center: typhoon.stormCenter ?? typhoon.center,
      radius: typhoon.stormRadius
    },
    ...(Array.isArray(typhoon.stormWarningGroups) ? typhoon.stormWarningGroups.flat() : []),
    ...(Array.isArray(typhoon.stormWarningArea) ? typhoon.stormWarningArea : [])
  ];
  const coordinates = [
    typhoon.center,
    ...(typhoon.forecastTrack ?? []),
    ...collectTyphoonFocusCircleCoordinates(focusCircles),
    ...collectTyphoonStormWarningShapeCoordinates(typhoon.stormWarningAreaShape)
  ];

  return coordinates.filter((point) =>
    Array.isArray(point)
    && point.length === 2
    && point.every((value) => Number.isFinite(value))
  );
}

function collectTyphoonFocusCircleCoordinates(circles = []) {
  return circles.flatMap((circle) => [
    circle?.center,
    ...expandCircleBounds(circle?.center, Number(circle?.radius))
  ]);
}

function collectTyphoonStormWarningShapeCoordinates(shape) {
  if (!shape || typeof shape !== "object") return [];
  return [
    ...collectTyphoonFocusCircleCoordinates(Array.isArray(shape.arc) ? shape.arc : []),
    ...(Array.isArray(shape.line) ? shape.line.flat() : [])
  ];
}

// Include nearby painted areas, with a limit on how far an area can expand
// the viewport beyond the observations and epicenter.
const EARTHQUAKE_AREA_FOCUS_MARGIN_KM = 50;
// Keep Hokkaido through the southwestern islands in view with the epicenter.
const JAPAN_FOCUS_BOUNDS = [[122.8, 24], [146, 46]];
const JAPAN_FOCUS_LONGITUDE = (JAPAN_FOCUS_BOUNDS[0][0] + JAPAN_FOCUS_BOUNDS[1][0]) / 2;

function buildEarthquakeFocusCoordinates(earthquake) {
  if (!earthquake) return [];
  const stations = (earthquake.intensityStations ?? []).map((station) => station.coordinates)
    .filter(isFocusCoordinate);
  const coordinates = [earthquake.coordinates, ...stations].filter(isFocusCoordinate);
  if (isDistantEarthquakeReport(earthquake) && isFocusCoordinate(earthquake.coordinates)) {
    return [...JAPAN_FOCUS_BOUNDS, ...coordinates.map(([longitude, latitude]) => (
      [unwrapLongitudeNear(longitude, JAPAN_FOCUS_LONGITUDE), latitude]
    ))];
  }
  if (earthquake.estimatedIntensity) {
    const bounds = earthquake.estimatedIntensity.bounds;
    return Array.isArray(bounds) ? coordinates.concat(bounds.filter(isFocusCoordinate)) : coordinates;
  }
  const areas = earthquake.intensityAreaFeatures ?? [];
  if (!stations.length) return coordinates.concat(areas.flatMap(getFeatureBoundsCoordinates));
  if (!areas.length) return coordinates;

  const focusBounds = getGeometryBounds({ coordinates });
  const middleLatitude = (focusBounds.minLat + focusBounds.maxLat) / 2;
  const latitudeMargin = EARTHQUAKE_AREA_FOCUS_MARGIN_KM / 111.32;
  const longitudeMargin = latitudeMargin / Math.max(0.1, Math.cos(middleLatitude * Math.PI / 180));
  for (const feature of areas) {
    const bounds = getFeatureBoundsCoordinates(feature);
    if (!bounds.length) continue;
    const [[west, south], [east, north]] = bounds;
    if (west >= focusBounds.minLng - longitudeMargin && east <= focusBounds.maxLng + longitudeMargin
      && south >= focusBounds.minLat - latitudeMargin && north <= focusBounds.maxLat + latitudeMargin) {
      coordinates.push(...bounds);
    }
  }
  return coordinates;
}

function buildTsunamiFocusCoordinates(tsunami, earthquakeReports = []) {
  const coastCoordinates = (tsunami?.mapFeatures ?? []).flatMap((feature) => {
    const level = feature?.properties?.tsunamiLevel;
    const type = feature?.geometry?.type;
    return level && level !== "none" && (type === "LineString" || type === "MultiLineString")
      ? getFeatureBoundsCoordinates(feature)
      : [];
  });
  // Wait for the affected coastline before focusing on the source and coast together.
  if (!coastCoordinates.length) return [];
  const eventIds = new Set([tsunami?.eventId, ...(Array.isArray(tsunami?.eventIds) ? tsunami.eventIds : [])].filter(Boolean).map(String));
  const distant = isDistantEarthquakeReport(tsunami)
    || (tsunami?.earthquakes ?? []).some(isDistantEarthquakeReport)
    || earthquakeReports.some((report) => report?.eventId && eventIds.has(String(report.eventId))
      && isDistantEarthquakeReport(report));
  if (distant) return coastCoordinates;
  const epicenters = (tsunami?.earthquakes ?? []).map((earthquake) => earthquake.coordinates).filter(isFocusCoordinate);
  // Some tsunami products carry coordinates without an earthquake classification.
  // Avoid a world-wide fit for sources clearly far outside the Japan region.
  if (epicenters.some(isFarFromJapanForTsunamiFocus)) return coastCoordinates;
  return [...coastCoordinates, ...epicenters];
}

function isFarFromJapanForTsunamiFocus([longitude, latitude]) {
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return false;
  const lng = unwrapLongitudeNear(longitude, JAPAN_FOCUS_LONGITUDE);
  const nearestLng = Math.max(JAPAN_FOCUS_BOUNDS[0][0], Math.min(JAPAN_FOCUS_BOUNDS[1][0], lng));
  const nearestLat = Math.max(JAPAN_FOCUS_BOUNDS[0][1], Math.min(JAPAN_FOCUS_BOUNDS[1][1], latitude));
  const radians = Math.PI / 180;
  const a = Math.sin((latitude - nearestLat) * radians / 2) ** 2
    + Math.cos(latitude * radians) * Math.cos(nearestLat * radians)
      * Math.sin((lng - nearestLng) * radians / 2) ** 2;
  const distanceKm = 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
  return distanceKm > 1500;
}

function isFocusCoordinate(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
}

function getFeatureBoundsCoordinates(feature) {
  const bounds = getGeometryBounds(feature?.geometry);
  if (!bounds) return [];
  return [
    [bounds.minLng, bounds.minLat],
    [bounds.maxLng, bounds.maxLat]
  ];
}

function getGeometryBounds(geometry) {
  if (!geometry?.coordinates) return null;
  const bounds = {
    minLng: Infinity,
    minLat: Infinity,
    maxLng: -Infinity,
    maxLat: -Infinity
  };

  collectGeometryCoordinates(geometry.coordinates, (coordinate) => {
    const [lng, lat] = coordinate;
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
    bounds.minLng = Math.min(bounds.minLng, lng);
    bounds.minLat = Math.min(bounds.minLat, lat);
    bounds.maxLng = Math.max(bounds.maxLng, lng);
    bounds.maxLat = Math.max(bounds.maxLat, lat);
  });

  return Number.isFinite(bounds.minLng) ? bounds : null;
}

function collectGeometryCoordinates(value, callback) {
  if (!Array.isArray(value)) return;
  if (value.length >= 2 && Number.isFinite(value[0]) && Number.isFinite(value[1])) {
    callback(value);
    return;
  }
  value.forEach((item) => collectGeometryCoordinates(item, callback));
}

function expandCircleBounds(center, radiusKm) {
  if (!Array.isArray(center) || !Number.isFinite(radiusKm) || radiusKm <= 0) return [];
  const [lng, lat] = center;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return [];
  const latRadius = radiusKm / 111.32;
  const lngRadius = radiusKm / Math.max(12, 111.32 * Math.cos(lat * Math.PI / 180));
  return [
    [lng - lngRadius, lat],
    [lng + lngRadius, lat],
    [lng, lat - latRadius],
    [lng, lat + latRadius]
  ];
}

export {
  JAPAN_FOCUS_BOUNDS,
  buildTyphoonFocusCoordinates,
  buildEarthquakeFocusCoordinates,
  buildTsunamiFocusCoordinates
};
