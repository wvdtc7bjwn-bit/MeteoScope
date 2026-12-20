import { fetchJson } from "./jmaClient.js";

const SNOW_BASE = "https://www.jma.go.jp/bosai/jmatile/data/snow";

// JMA tile timestamps are UTC, in yyyyMMddHHmmss format.
export function selectSnowDepthFrame(times, now = Date.now()) {
  if (!Array.isArray(times) || !Number.isFinite(now)) return null;
  const frames = times.flatMap((item) => {
    if (!item?.elements?.includes("snowd") || !/^\d{14}$/.test(item.basetime ?? "")
      || !/^\d{14}$/.test(item.validtime ?? "")) return [];
    const t = item.validtime;
    const timestamp = Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8),
      +t.slice(8, 10), +t.slice(10, 12), +t.slice(12, 14));
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().replace(/\D/g, "").slice(0, 14) !== t
      || timestamp > now) return [];
    return [{ baseTime: item.basetime, validTime: t, timestamp,
      tileUrl: `${SNOW_BASE}/${item.basetime}/none/${t}/surf/snowd/{z}/{x}/{y}.png` }];
  });
  return frames.sort((a, b) => b.timestamp - a.timestamp || b.baseTime.localeCompare(a.baseTime))[0] ?? null;
}

export async function fetchSnowDepthFrame() {
  const times = await fetchJson(`${SNOW_BASE}/targetTimes.json`, {
    ttlMs: 5 * 60 * 1000, timeoutMs: 8000, retryCount: 0, cache: "no-store"
  });
  return selectSnowDepthFrame(times);
}
