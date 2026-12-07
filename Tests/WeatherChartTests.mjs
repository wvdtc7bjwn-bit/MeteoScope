import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { DOMParser } from "@xmldom/xmldom";
import { getPressureCenterDescriptor } from "../src/jma/weatherChart.js";
import { findWeatherChartEntries } from "../src/jma/weatherChartFeed.js";
import { getWeatherChartLegendItems } from "../src/ui/leftPanel.js";

assert.deepEqual(
  getPressureCenterDescriptor("熱帯低気圧"),
  { kind: "low", centerType: "tropical-depression", label: "熱低" }
);
assert.deepEqual(
  getPressureCenterDescriptor("温帯低気圧"),
  { kind: "low", centerType: "extratropical-low", label: "温低" }
);
assert.deepEqual(
  getPressureCenterDescriptor("低気圧"),
  { kind: "low", centerType: "low", label: "低" }
);
assert.deepEqual(
  getPressureCenterDescriptor("高気圧"),
  { kind: "high", centerType: "high", label: "高" }
);
assert.deepEqual(
  getPressureCenterDescriptor("台風"),
  { kind: "typhoon", centerType: "typhoon", label: "台" }
);

assert.deepEqual(
  getWeatherChartLegendItems().map(([label]) => label),
  [
    "等圧線",
    "高気圧",
    "低気圧・熱帯低気圧・温帯低気圧",
    "台風",
    "寒冷前線",
    "温暖前線",
    "停滞前線",
    "閉塞前線"
  ]
);

const mapSource = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const layerDefinitions = new Map();
const detailZoomDeclaration = mapSource.match(/^const WEATHER_CHART_CENTER_DETAIL_ZOOM = \d+;/mu)?.[0];
assert.ok(detailZoomDeclaration);
const setupLayers = mapSource.slice(
  mapSource.indexOf("function addWeatherChartLayers("),
  mapSource.indexOf("function addWeatherFrontSymbolLayer(")
);
vm.runInNewContext(`${detailZoomDeclaration}\n${setupLayers}\naddWeatherChartLayers(map);`, {
  map: { addLayer: (layer) => layerDefinitions.set(layer.id, layer) },
  WEATHER_CHART_LINE_SOURCE_ID: "lines",
  WEATHER_CHART_POINT_SOURCE_ID: "centers",
  WEATHER_FRONT_WARM_IMAGE_ID: "warm",
  WEATHER_FRONT_COLD_IMAGE_ID: "cold",
  WEATHER_FRONT_OCCLUDED_IMAGE_ID: "occluded",
  WEATHER_FRONT_COMPACT_SYMBOL_SIZE: 0.5,
  WEATHER_FRONT_OVERVIEW_MAX_ZOOM: 3,
  MAP_THEME_COLORS: { dark: {} },
  addWeatherFrontSymbolLayer() {}
});
const centerLabel = layerDefinitions.get("weather-chart-pressure-label");
assert.equal(centerLabel.minzoom ?? 0, 0, "Center labels must be visible at the minimum globe zoom");
assert.equal(centerLabel.layout["text-allow-overlap"], true);
assert.equal(layerDefinitions.get("weather-chart-pressure-value-label").minzoom, 3);

const labelExpression = createPropertyExpression(
  centerLabel.layout["text-field"], "text-field", latest.layout_symbol["text-field"]
);
assert.equal(labelExpression.result, "success", JSON.stringify(labelExpression.value));
for (const [type, overviewLabel] of [
  ["高気圧", "高"], ["低気圧", "低"], ["台風", "台"], ["温帯低気圧", "温"], ["熱帯低気圧", "熱"]
]) {
  const { centerType, label } = getPressureCenterDescriptor(type);
  const feature = { type: 1, properties: { pressureCenterType: centerType, label } };
  for (const zoom of [0, 2]) {
    assert.equal(labelExpression.value.evaluate({ zoom }, feature).toString(), overviewLabel);
  }
  assert.equal(labelExpression.value.evaluate({ zoom: 3 }, feature).toString(), label);
}

const feedXml = `<feed xmlns="http://www.w3.org/2005/Atom">${[
  ["new_VZSF50_report", "2026-12-06", "地上予想図"],
  ["previous_VZSF50_report", "2026-12-05", "地上予想図"],
  ["recent_VZSA5_report", "2026-12-06", "地上実況図"],
  ["older_VZSA50_report", "2026-12-03", "地上実況図"],
  ["expired_VZSA50_report", "2026-11-27", "地上実況図"],
  ["other", "2026-12-07", "気象警報"]
].map(([id, date, title]) => `<entry><id>${id}</id><title>${title}</title><updated>${date}T09:00:00Z</updated><link href="https://example.test/${id}.xml" /></entry>`).join("")}</feed>`;
const feed = new DOMParser().parseFromString(feedXml, "application/xml");
assert.deepEqual(findWeatherChartEntries(feed, false).map(entry => entry.id), [
  "new_VZSF50_report", "recent_VZSA5_report", "previous_VZSF50_report"
]);
assert.deepEqual(findWeatherChartEntries(feed, true).map(entry => entry.id), [
  "new_VZSF50_report", "older_VZSA50_report"
]);

const chartSource = readFileSync(new URL("../src/jma/weatherChart.js", import.meta.url), "utf8");
const downloaded = [];
const preparing = [];
let rejectFirstFrame;
const chartContext = vm.createContext({
  WEATHER_CHART_FETCH_CONCURRENCY: 8,
  WEATHER_CHART_TTL_MS: 0,
  console: { warn() {} },
  fetchWeatherChartFeedText: async () => "feed",
  readWeatherChartEntries: async () => ["older", "latest"].map(url => ({ url })),
  fetchText: async (url) => { downloaded.push(url); return url; },
  prepareWeatherChartFrame: (entry, xml) => {
    preparing.push(xml);
    if (entry.url === "older") return new Promise((_, reject) => { rejectFirstFrame = reject; });
    return { featureCount: 1, sourceUrl: entry.url };
  },
  compareWeatherChartFrames: () => 0,
  dedupeWeatherChartFrames: frames => frames,
  findLatestWeatherChartFrameIndex: () => 0,
  activateWeatherChartFrame: data => data
});
vm.runInContext(chartSource.slice(chartSource.indexOf("export async function fetchWeatherChart("),
  chartSource.indexOf("async function fetchWeatherChartFeedText(")).replace(/^export /, ""), chartContext);
vm.runInContext(chartSource.slice(chartSource.indexOf("async function mapWithConcurrency("),
  chartSource.indexOf("function dedupeWeatherChartFrames(")), chartContext);
const chart = chartContext.fetchWeatherChart();
await new Promise(setImmediate);
assert.deepEqual(downloaded, ["older", "latest"], "chart XML downloads can overlap");
assert.deepEqual(preparing, ["older"], "only one chart frame is processed at a time");
rejectFirstFrame(new Error("bad frame"));
assert.equal((await chart).frames[0].sourceUrl, "latest", "a failed frame does not block the remaining chart");
assert.deepEqual(preparing, ["older", "latest"]);

console.log("Weather chart pressure-center, legend labels and frame scheduling: OK");
