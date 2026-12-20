const PROTOCOL = "meteoscope-snow";
const REGISTERED = new WeakSet();
const TILE_SIZE = 256;
const NATIVE_ZOOM = 4;
const tiles = new Map();

function tileX(lon, z) { return Math.floor((lon + 180) / 360 * 2 ** z); }
function tileY(lat, z) {
  return Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
}

export function getSnowOverviewUrl(tileUrl) {
  const match = /^https:\/\/www\.jma\.go\.jp\/bosai\/jmatile\/data\/snow\/(\d{14})\/none\/(\d{14})\/surf\/snowd\//u.exec(tileUrl ?? "");
  return match ? `${PROTOCOL}://${match[1]}/${match[2]}/{z}/{x}/{y}.png` : null;
}

async function loadNativeTile(url) {
  if (!tiles.has(url)) {
    // Keep only the current and previous frame's small set of overview tiles.
    if (tiles.size >= 16) tiles.delete(tiles.keys().next().value);
    const request = fetch(url).then(async response => {
      if (!response.ok) throw new Error(`Snow tile HTTP ${response.status}`);
      return createImageBitmap(await response.blob());
    }).catch(error => { tiles.delete(url); throw error; });
    tiles.set(url, request);
  }
  return tiles.get(url);
}

async function loadOverview({ url }, { signal }) {
  const match = /^meteoscope-snow:\/\/(\d{14})\/(\d{14})\/(\d+)\/(\d+)\/(\d+)\.png$/u.exec(url);
  if (!match) throw new Error("Invalid snow overview tile");
  const [, base, valid, zs, xs, ys] = match;
  const [z, x, y] = [zs, xs, ys].map(Number);
  if (z >= NATIVE_ZOOM || x >= 2 ** z || y >= 2 ** z) throw new Error("Invalid snow overview coordinates");
  const scale = 2 ** (NATIVE_ZOOM - z);
  const size = TILE_SIZE / scale;
  const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(TILE_SIZE, TILE_SIZE) : document.createElement("canvas");
  canvas.width = canvas.height = TILE_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const jobs = [];
  for (let dx = 0; dx < scale; dx++) for (let dy = 0; dy < scale; dy++) {
    const nx = x * scale + dx, ny = y * scale + dy;
    if (nx < tileX(118, NATIVE_ZOOM) || nx > tileX(150, NATIVE_ZOOM) || ny < tileY(48, NATIVE_ZOOM) || ny > tileY(20, NATIVE_ZOOM)) continue;
    const upstream = `https://www.jma.go.jp/bosai/jmatile/data/snow/${base}/none/${valid}/surf/snowd/${NATIVE_ZOOM}/${nx}/${ny}.png`;
    jobs.push(loadNativeTile(upstream).then(image => { if (!signal.aborted) ctx.drawImage(image, dx * size, dy * size, size, size); }));
  }
  await Promise.all(jobs);
  signal.throwIfAborted();
  return { data: await createImageBitmap(canvas) };
}

export function registerSnowDepthOverview(maplibre) {
  if (REGISTERED.has(maplibre)) return;
  maplibre.addProtocol(PROTOCOL, loadOverview);
  REGISTERED.add(maplibre);
}
