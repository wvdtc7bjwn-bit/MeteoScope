// The input is the already rounded location, never the device's exact position.
// A report keeps the same display position across renders and reloads.
export function getCommunityReportDisplayPosition(longitude, latitude, reportId) {
  let seed = 2166136261;
  for (const character of String(reportId || "")) {
    seed = Math.imul(seed ^ character.codePointAt(0), 16777619) >>> 0;
  }
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const distanceKm = 2 * Math.sqrt(random());
  const angle = 2 * Math.PI * random();
  const latitudeOffset = distanceKm * Math.cos(angle) / 111.32;
  const longitudeOffset = distanceKm * Math.sin(angle) / (111.32 * Math.cos(latitude * Math.PI / 180));
  return [longitude + longitudeOffset, latitude + latitudeOffset];
}
