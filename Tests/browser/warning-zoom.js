// Local-only fixture. No JMA requests or production data are used.
import { Map as CurrentMap } from "maplibre-gl";
import { createWeatherMap } from "../../src/map/weatherMap.js";
import { registerBaseMapProtocol } from "../../src/map/baseMapTiles.js";
import { registerWorldTileProtocol } from "../../src/map/worldTiles.js";
import { registerTerrainTileProtocol } from "../../src/map/terrainTiles.js";
import { registerHimawariGlobeTileProtocol } from "../../src/map/himawariGlobeTiles.js";

const params = new URLSearchParams(location.search);
const report = document.querySelector("#report");
let MapClass = CurrentMap;
let legacyLibrary;
// To compare the old release, unpack maplibre-gl@6.4.1 into
// .cache/map-qa/package first. This path is never used by the application.
if (params.has("legacy")) {
  const url = new URL("../../.cache/map-qa/package/dist/maplibre-gl.mjs", import.meta.url).href;
  const legacy = await import(/* @vite-ignore */ url);
  legacy.setWorkerUrl(new URL("../../.cache/map-qa/package/dist/maplibre-gl-worker.mjs", import.meta.url).href);
  legacyLibrary = legacy;
  MapClass = legacy.Map;
}
const nativeFetch = window.fetch.bind(window);
const delay = Number(params.get("delay") || 0);
window.fetch = async (input, options) => {
  if (String(input).endsWith(".pbf") && delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
  // Keep the previous immutable tiles available for before/after comparison.
  if (params.has("oldtiles") && String(input).includes("/data/base-map-tiles/")) {
    input = String(input).replace(/(\/data\/base-map-tiles\/)[^/]+\//, "$1d0cad87baa0c/");
  }
  return nativeFetch(input, options);
};
if (legacyLibrary) {
  for (const register of [registerBaseMapProtocol, registerWorldTileProtocol, registerTerrainTileProtocol, registerHimawariGlobeTileProtocol]) register(legacyLibrary);
}
let engine;
class ObservedMap extends MapClass {
  constructor(options) {
    super({ ...options, canvasContextAttributes: { preserveDrawingBuffer: true } });
    engine = this;
  }
}
const view = createWeatherMap("map", { MapClass: ObservedMap });
view.initialize();
const index = await nativeFetch("/data/jma-weather-warning-municipality-index.json").then(r => r.json());
const areas = index.areas.map(({ code }) => ({ areaCode: code, level: "warning" }));
const early = areas.map(area => ({ ...area, level: "high" }));
const statusData = { activeAreas: areas, earlyMunicipalityAreas: early, activeWarningView: "status" };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const canvas = document.createElement("canvas");
canvas.width = canvas.height = 1;
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const samples = [];
function sample(label, center, expected) {
  const point = engine.project(center);
  const source = engine.getCanvas();
  const x = Math.round(point.x * source.width / source.clientWidth);
  const y = Math.round(point.y * source.height / source.clientHeight);
  if (x < 0 || y < 0 || x >= source.width || y >= source.height) return;
  ctx.drawImage(source, x, y, 1, 1, 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  const colored = expected === "status" ? r > 105 && r > g * 1.6 && r > b * 1.5
    : expected === "early" ? r > 180 && r > g * 1.5 && b > 55 : false;
  samples.push({ label, expected, rgb: [r, g, b], colored });
}
async function run() {
  const ready = await view.whenReady();
  if (!ready) throw new Error("初期地図を読み込めませんでした");
  view.setMode("warnings");
  view.renderData("warnings", statusData);
  if (params.has("inspect")) {
    engine.jumpTo({ center: [140.1, 40.35], zoom: 7 });
    await sleep(5000 + delay);
    const inspect = point => {
      const features = engine.queryRenderedFeatures(point, { layers: ["jma-municipality-fill", "jma-warning-overlay"] });
      return features.map(f => ({ layer: f.layer.id, code: f.properties.code, name: f.properties.name }));
    };
    const source = engine.getCanvas();
    function scan() {
      const copy = document.createElement("canvas");
      copy.width = source.width; copy.height = source.height;
      const context = copy.getContext("2d", { willReadFrequently: true });
      context.drawImage(source, 0, 0);
      const pixels = context.getImageData(0, 0, copy.width, copy.height).data;
      const candidates = {};
      const pixel = (x, y) => {
        const offset = (Math.floor(y * copy.height / source.clientHeight) * copy.width
          + Math.floor(x * copy.width / source.clientWidth)) * 4;
        return Array.from(pixels.slice(offset, offset + 3));
      };
      const gray = ([r, g, b]) => r < 65 && Math.abs(r - g) < 8 && b > r && b < r + 12;
      for (let y = 10; y < source.clientHeight - 10; y += 5) {
        for (let x = 10; x < source.clientWidth - 10; x += 5) {
          const [r, g, b] = pixel(x, y);
          if (!gray([r, g, b]) || ![[3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => gray(pixel(x + dx, y + dy)))) continue;
          const features = inspect([x, y]);
          const base = features.find(f => f.layer === "jma-municipality-fill");
          if (base?.code && index.areas.some(a => a.code === base.code)) {
            const entry = candidates[base.code] ??= { name: base.name, rgb: [r, g, b], coordinates: engine.unproject([x, y]).toArray(), features, count: 0 };
            entry.count++;
          }
        }
      }
      return candidates;
    }
    const expression = engine.getPaintProperty("jma-warning-overlay", "fill-color");
    const expressionCandidates = scan();
    engine.setPaintProperty("jma-warning-overlay", "fill-color", "#962720");
    engine.triggerRepaint();
    await sleep(5000 + delay);
    const solidCandidates = scan();
    engine.setPaintProperty("jma-warning-overlay", "fill-color", expression);
    report.textContent = JSON.stringify({ expressionCandidates, solidCandidates }, null, 2);
    engine.on("click", event => { report.textContent = JSON.stringify(inspect(event.point), null, 2); });
    return;
  }
  const places = [[139.907, 39.219], [139.751, 35.685], [135.768, 35.011]];
  for (const center of places) {
    engine.jumpTo({ center, zoom: 4 });
    await sleep(1800);
    for (const zoom of [5, 6, 7, 8, 9, 10, 18, 10, 8, 6, 4]) {
      engine.easeTo({ zoom, duration: params.has("fast") ? 130 : 700 });
      const until = performance.now() + (params.has("fast") ? 180 : 750);
      while (performance.now() < until) {
        await sleep(100);
        sample(`${center.join(",")} z${zoom}`, center, "status");
      }
      await sleep(delay ? delay + 600 : 350);
    }
    view.renderData("warnings", { ...statusData, activeWarningView: "early" });
    await sleep(700);
    sample("early", center, "early");
    view.setTheme("light");
    await sleep(500);
    sample("light early", center, "early");
    view.renderData("warnings", { ...statusData, activeAreas: [], activeWarningView: "status" });
    await sleep(700);
    sample("clear", center, "clear");
    view.setMode("earthquake");
    view.setTheme("dark");
    view.setMode("warnings");
    view.renderData("warnings", statusData);
  }
  const failures = samples.filter(s => s.expected !== "clear" && !s.colored);
  report.textContent = JSON.stringify({ version: params.has("legacy") ? "6.4.1" : "6.22.0", samples: samples.length,
    uncolored: failures.length, examples: failures.slice(0, 12), clear: samples.filter(s => s.expected === "clear") }, null, 2);
}
void run().catch(error => { report.textContent = String(error.stack || error); });
