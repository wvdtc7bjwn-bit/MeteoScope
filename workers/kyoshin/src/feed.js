import { createDemoStationFrame } from "../../../src/kyoshin/demo.js";
import { decodeStationFrame, IMAGE_SIZE, MAX_FRAME_BYTES } from "../../../src/kyoshin/protocol.js";
import { MAX_GIF_BYTES, parseKyoshinGif } from "./gif.js";

const TOTAL_FETCH_MS = 1_800;
const ATTEMPT_MS = 900;
const IMAGE_DELAY_MS = 3_000;

export function getFeedConfig(env) {
  if (env.KYOSHIN_SOURCE_MODE === "demo") return { mode: "demo" };
  if (env.KYOSHIN_REUSE_APPROVED !== "true") return null;
  const mode = env.KYOSHIN_SOURCE_MODE;
  const value = mode === "gif" ? env.KYOSHIN_GIF_BASE_URL : mode === "snapshot" ? env.KYOSHIN_SNAPSHOT_URL : null;
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return null;
    if (mode === "gif" && (url.pathname !== "/" || url.search)) return null;
    return { mode, url: mode === "gif" ? url.origin : url.href };
  } catch {
    return null;
  }
}

export function isAllowedOrigin(origin, origins, feed) {
  if (!feed || !origin || !String(origins ?? "").split(",").map(entry => entry.trim()).includes(origin)) return false;
  if (feed.mode !== "demo") return origin.startsWith("https://");
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
  } catch {
    return false;
  }
}

// Retain EQ-Signal's JST path and intentional three-second observation offset.
export function buildKyoshinImageUrl(origin, time) {
  const stamp = new Date(time + 9 * 60 * 60 * 1_000).toISOString().slice(0, 19).replace(/\D/g, "");
  return origin + "/data/map_img/RealTimeImg/jma_s/" + stamp.slice(0, 8) + "/" + stamp + ".jma_s.gif";
}

export async function fetchBoundedBytes(fetchImpl, url, { timeout, maxBytes, accepts }) {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("kyoshin_timeout"));
    }, timeout);
  });
  const read = async () => {
    const response = await fetchImpl(url, {
      signal: controller.signal, redirect: "error", headers: { accept: accepts }
    });
    if (!response.ok || !response.body
      || Number(response.headers.get("content-length")) > maxBytes
      || !accepts.split(",").some(type => response.headers.get("content-type")?.toLowerCase().split(";")[0].trim() === type)) {
      void response.body?.cancel().catch(() => {});
      throw new Error("kyoshin_unexpected_response");
    }
    const reader = response.body.getReader();
    const buffer = new Uint8Array(maxBytes);
    let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) return buffer.subarray(0, length);
        if (length + value.byteLength > maxBytes) throw new Error("kyoshin_body_too_large");
        buffer.set(value, length);
        length += value.byteLength;
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
  };
  try {
    return await Promise.race([deadline, read()]);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStationFrame(config, stations, fetchImpl = fetch, now = Date.now) {
  if (config.mode === "demo") return createDemoStationFrame(stations, now());
  if (config.mode === "snapshot") {
    const raw = await fetchBoundedBytes(fetchImpl, config.url, {
      timeout: TOTAL_FETCH_MS, maxBytes: MAX_FRAME_BYTES, accepts: "application/json"
    });
    const payload = JSON.parse(new TextDecoder().decode(raw));
    const frame = decodeStationFrame(payload?.data ?? payload, stations, now());
    if (frame) return frame;
    throw new Error("kyoshin_invalid_snapshot");
  }
  const start = now();
  const frameTime = Math.floor((start - IMAGE_DELAY_MS) / 1_000) * 1_000;
  let lastError;
  for (const time of [frameTime, frameTime - 1_000]) {
    const remaining = TOTAL_FETCH_MS - (now() - start);
    if (remaining <= 0) break;
    try {
      const bytes = await fetchBoundedBytes(fetchImpl, buildKyoshinImageUrl(config.url, time), {
        timeout: Math.min(remaining, ATTEMPT_MS), maxBytes: MAX_GIF_BYTES,
        accepts: "image/gif,application/octet-stream"
      });
      return { t: time, s: IMAGE_SIZE, v: stations.version, p: parseKyoshinGif(bytes, stations.rows) };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("kyoshin_fetch_budget");
}
