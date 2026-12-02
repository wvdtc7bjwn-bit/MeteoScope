import { HIMAWARI_SUBSATELLITE_POINT } from "../jma/himawariSatellite.js";

const PROTOCOL = "meteoscope-himawari";
export const HIMAWARI_TILE_SIZE = 256;
const EARTH_RADIUS_KM = 6371;
const SATELLITE_ALTITUDE_KM = 35800;
const LIMB_COSINE = EARTH_RADIUS_KM / (EARTH_RADIUS_KM + SATELLITE_ALTITUDE_KM);
const REGISTERED = new WeakSet();

export function getHimawariGlobeTileUrl(url) {
  return url.replace(/^https:\/\//u, `${PROTOCOL}://`);
}

export function getHimawariTileCoverage(z, x, y) {
  const pixelsPerWorld = 2 ** z * HIMAWARI_TILE_SIZE;
  const degreesPerPixel = 360 / pixelsPerWorld;
  const tileWest = x * HIMAWARI_TILE_SIZE * degreesPerPixel - 180;
  const tileCenter = tileWest + HIMAWARI_TILE_SIZE * degreesPerPixel / 2;
  const [longitude] = HIMAWARI_SUBSATELLITE_POINT;
  const satelliteLongitude = longitude + 360 * Math.round((tileCenter - longitude) / 360);
  const rows = [];
  for (let row = 0; row < HIMAWARI_TILE_SIZE; row++) {
    const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y * HIMAWARI_TILE_SIZE + row + 0.5) / pixelsPerWorld)));
    const ratio = LIMB_COSINE / Math.cos(latitude);
    if (ratio >= 1) continue;
    // Visible surface points have a central angle no greater than the horizon.
    const halfWidth = Math.acos(ratio) * 180 / Math.PI;
    const left = Math.max(0, Math.ceil((satelliteLongitude - halfWidth - tileWest) / degreesPerPixel - 0.5));
    const right = Math.min(HIMAWARI_TILE_SIZE, Math.floor((satelliteLongitude + halfWidth - tileWest) / degreesPerPixel - 0.5) + 1);
    if (left < right) rows.push([row, left, right]);
  }
  return rows;
}

async function loadHimawariGlobeTile({ url }, { signal }) {
  const upstream = url.replace(`${PROTOCOL}://`, "https://");
  const match = /^https:\/\/www\.jma\.go\.jp\/bosai\/himawari\/data\/satimg\/\d{14}\/fd\/\d{14}\/[A-Z0-9]+\/[A-Z]+\/(\d+)\/(\d+)\/(\d+)\.jpg$/u.exec(upstream);
  if (!match) throw new Error("Invalid Himawari globe tile URL");
  const [z, x, y] = match.slice(1).map(Number);
  const supportsMask = typeof OffscreenCanvas === "function" && typeof createImageBitmap === "function";
  const rows = supportsMask ? getHimawariTileCoverage(z, x, y) : null;
  if (rows?.length === 0) {
    signal.throwIfAborted();
    return { data: await createImageBitmap(new ImageData(1, 1)) };
  }
  const response = await fetch(upstream, { signal });
  if (!response.ok) throw new Error(`Himawari tile HTTP ${response.status}`);
  const data = await response.arrayBuffer();
  const headers = { cacheControl: response.headers.get("Cache-Control"), expires: response.headers.get("Expires") };
  if (!rows || (rows.length === HIMAWARI_TILE_SIZE && rows.every(([, left, right]) => left === 0 && right === HIMAWARI_TILE_SIZE))) {
    return { data, ...headers };
  }
  const canvas = new OffscreenCanvas(HIMAWARI_TILE_SIZE, HIMAWARI_TILE_SIZE);
  const context = canvas.getContext("2d");
  if (!context) return { data, ...headers };
  const image = await createImageBitmap(new Blob([data], { type: "image/jpeg" }));
  try {
    signal.throwIfAborted();
    context.beginPath();
    for (const [row, left, right] of rows) context.rect(left, row, right - left, 1);
    context.clip();
    context.drawImage(image, 0, 0, HIMAWARI_TILE_SIZE, HIMAWARI_TILE_SIZE);
    return { data: canvas.transferToImageBitmap(), ...headers };
  } finally {
    image.close();
  }
}

export function registerHimawariGlobeTileProtocol(maplibre) {
  if (REGISTERED.has(maplibre)) return;
  maplibre.addProtocol(PROTOCOL, loadHimawariGlobeTile);
  REGISTERED.add(maplibre);
}
