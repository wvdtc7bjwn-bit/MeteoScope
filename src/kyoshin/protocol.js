export const FRAME_FRESH_MS = 10_000;
export const KYOSHIN_SOCKET_PROTOCOL = "meteoscope.kyoshin.v1";
export const KYOSHIN_ACCESS_REVOKED = 4403;
export const MAX_FRAME_BYTES = 64 * 1024;
export const IMAGE_SIZE = Object.freeze([352, 400]);

export function decodeStationFrame(data, stationTable, now = Date.now()) {
  if (!data || data.v !== stationTable.version || !Number.isSafeInteger(data.t) || data.t <= 0
    || data.t > now + 2_000 || !Array.isArray(data.s) || data.s.length !== 2
    || data.s.some((size, index) => size !== IMAGE_SIZE[index])
    || !Array.isArray(data.p) || data.p.length > stationTable.rows.length) return null;

  const points = [];
  const seen = new Set();
  for (const point of data.p) {
    if (!Array.isArray(point) || point.length !== 4) continue;
    const [index, ...rgb] = point;
    if (!Number.isInteger(index) || index < 0 || index >= stationTable.rows.length || seen.has(index)
      || rgb.some(value => !Number.isInteger(value) || value < 0 || value > 255)) continue;
    const [, , longitude, latitude] = stationTable.rows[index] ?? [];
    if (!Number.isFinite(longitude) || Math.abs(longitude) > 180
      || !Number.isFinite(latitude) || Math.abs(latitude) > 90) continue;
    seen.add(index);
    points.push(point);
  }
  if (data.p.length && !points.length) return null;
  return { t: data.t, s: IMAGE_SIZE, v: data.v, p: points };
}

export function readStationMessage(raw, stationTable, now) {
  if (typeof raw !== "string" || raw.length > MAX_FRAME_BYTES) return null;
  try {
    const envelope = JSON.parse(raw);
    if (envelope?.type !== "kyoshin" || envelope.source !== "kyoshin") return null;
    const frame = decodeStationFrame(envelope.data, stationTable, now);
    if (frame && envelope.demo === true) frame.demo = true;
    return frame;
  } catch {
    return null;
  }
}
