export function normalizeHypocenterMagnitude(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const magnitude = Number(value);
  return Number.isFinite(magnitude) ? magnitude : null;
}

export function getHypocenterMarkerRadius(magnitude) {
  if (!Number.isFinite(magnitude)) return 2.5;
  const scaledMagnitude = Math.max(-2, Math.min(10, magnitude)) + 2;
  return 2.5 + scaledMagnitude * (0.65 + 0.04 * scaledMagnitude);
}

export function groupHypocenterItemsByCoordinate(items = []) {
  const groups = new Map();

  for (const item of Array.isArray(items) ? items : []) {
    if (item?.latitude === null || item?.latitude === undefined
      || item?.longitude === null || item?.longitude === undefined
      || String(item.latitude).trim() === "" || String(item.longitude).trim() === "") continue;
    const latitude = Number(item?.latitude);
    const longitude = Number(item?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const existing = groups.get(key);
    const magnitude = normalizeHypocenterMagnitude(item.magnitude);
    if (!existing) {
      groups.set(key, {
        ...item,
        latitude,
        longitude,
        coordinateEventCount: 1,
        maximumMagnitude: magnitude
      });
      continue;
    }

    existing.coordinateEventCount += 1;
    existing.coordinateEvents ??= [getHypocenterCardData(existing)];
    existing.coordinateEvents.push(getHypocenterCardData(item));
    if (magnitude !== null) {
      existing.maximumMagnitude = existing.maximumMagnitude === null
        ? magnitude
        : Math.max(existing.maximumMagnitude, magnitude);
    }
  }

  return [...groups.values()];
}

function getHypocenterCardData({ place, originTime, magnitude, depthKm }) {
  return { place, originTime, magnitude, depthKm };
}

export function countHypocenterCoordinates(items = []) {
  return groupHypocenterItemsByCoordinate(items).length;
}
