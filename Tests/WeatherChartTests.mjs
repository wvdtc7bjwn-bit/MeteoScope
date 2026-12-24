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
    "低気圧",
    "熱帯低気圧",
    "温帯低気圧",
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
const frontDeclarations = mapSource.match(/^const WEATHER_FRONT_.*;$/gmu).join("\n");
const setupLayers = mapSource.slice(
  mapSource.indexOf("function addWeatherChartLayers("),
  mapSource.indexOf("function buildRiverFloodLineColor(")
);
vm.runInNewContext(`${detailZoomDeclaration}\n${frontDeclarations}\n${setupLayers}\naddWeatherChartLayers(map);`, {
  map: { addLayer: (layer) => layerDefinitions.set(layer.id, layer) },
  WEATHER_CHART_LINE_SOURCE_ID: "lines",
  WEATHER_CHART_POINT_SOURCE_ID: "centers",
  MAP_THEME_COLORS: { dark: {} }
});

const isobarWidth = createPropertyExpression(
  layerDefinitions.get("weather-chart-isobar-line").paint["line-width"],
  "line-width", latest.paint_line["line-width"]
);
assert.equal(isobarWidth.result, "success", JSON.stringify(isobarWidth.value));
for (const zoom of [3, 5, 7, 10]) {
  const width = (pressure) => isobarWidth.value.evaluate({ zoom }, { type: 2, properties: { pressure } });
  assert.equal(width("1000"), width("1020"));
  assert.ok(width("1000") > width("1004"));
  assert.ok(width("1020") > width("1016"));
  assert.equal(width(""), width("1004"));
}

for (const kind of ["cold", "warm"]) {
  const symbol = layerDefinitions.get(`weather-chart-front-stationary-${kind}-symbol`);
  assert.equal(symbol.layout["symbol-placement"], "point");
  assert.equal(symbol.layout["icon-anchor"], kind === "cold" ? "left" : "right");
  assert.equal(symbol.layout["icon-offset"], undefined);
  assert.equal(symbol.layout["icon-image"], layerDefinitions.get(`weather-chart-front-${kind}-symbol`).layout["icon-image"]);
}

for (const kind of ["cold", "warm", "occluded"]) {
  const overview = layerDefinitions.get(`weather-chart-front-${kind}-overview-symbol`);
  const detail = layerDefinitions.get(`weather-chart-front-${kind}-symbol`);
  assert.equal(overview.layout["symbol-placement"], "point");
  assert.equal(detail.layout["symbol-placement"], "line");
  assert.equal(overview.layout["icon-image"], detail.layout["icon-image"]);
  assert.ok(detail.minzoom < overview.maxzoom);

  const opacity = [overview, detail].map(layer => {
    const expression = createPropertyExpression(layer.paint["icon-opacity"], "icon-opacity", latest.paint_symbol["icon-opacity"]);
    assert.equal(expression.result, "success", JSON.stringify(expression.value));
    return zoom => expression.value.evaluate({ zoom });
  });
  assert.deepEqual(opacity.map(value => value(detail.minzoom)), [1, 0]);
  assert.deepEqual(opacity.map(value => value((detail.minzoom + overview.maxzoom) / 2)), [0.5, 0.5]);
  assert.deepEqual(opacity.map(value => value(overview.maxzoom)), [0, 1]);
}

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
  assert.equal(labelExpression.value.evaluate({ zoom: 3 }, feature).toString(), overviewLabel);
}

const centerRing = layerDefinitions.get("weather-chart-pressure-point");
const ringExpression = createPropertyExpression(centerRing.paint["circle-color"], "circle-color", latest.paint_circle["circle-color"]);
assert.equal(ringExpression.result, "success");
for (const [type, color] of [["高気圧", "#2455d6"], ["低気圧", "#c91f2c"], ["熱帯低気圧", "#c91f2c"], ["温帯低気圧", "#c91f2c"], ["台風", "#c91f2c"]]) {
  const feature = { type: 1, properties: { pressureCenterType: getPressureCenterDescriptor(type).centerType } };
  const actual = ringExpression.value.evaluate({ zoom: 4 }, feature);
  assert.ok(actual, `${type} must have a visible ring`);
  const rgb = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
  assert.equal(actual.toString(), `rgba(${rgb.join(",")},1)`);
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
const frontGeometry = vm.runInNewContext([
  chartSource.match(/^const STATIONARY_FRONT_SEGMENT_DEG = .*;$/mu)[0],
  chartSource.match(/^const FRONT_OVERVIEW_SYMBOL_SPACING_DEG = .*;$/mu)[0],
  chartSource.slice(chartSource.indexOf("function buildStationaryFrontFeatures("), chartSource.indexOf("function getFrontKind(")),
  chartSource.slice(chartSource.indexOf("function splitFrontByDistance("), chartSource.indexOf("function shouldSplitWeatherLine(")),
  chartSource.slice(chartSource.indexOf("function getCoordinateDistance("), chartSource.indexOf("function getCoordinateBounds(")),
  "({ buildStationaryFrontFeatures, buildFrontOverviewSymbols })"
].join("\n"));
const coordinates = [[130, 30], [130.9, 30.1], [131.8, 30.2], [132.7, 30.3]];
const [warmLine, warmSymbol, coldLine, coldSymbol] = frontGeometry.buildStationaryFrontFeatures({
  type: "Feature",
  geometry: { type: "LineString", coordinates },
  properties: { id: "stationary", frontType: "停滞前線", frontStyle: "stationary" }
});
assert.deepEqual(Array.from(warmLine.geometry.coordinates), coordinates.slice(0, 3), "The color changes at the original vertex after 1.35 degrees");
assert.deepEqual(Array.from(coldLine.geometry.coordinates), coordinates.slice(2));
assert.deepEqual(warmSymbol.geometry.coordinates, coordinates[2]);
assert.deepEqual(coldSymbol.geometry.coordinates, coordinates[2]);
assert.ok(warmSymbol.properties.rotation < 0 && coldSymbol.properties.rotation < 0);

const overviewSymbols = frontGeometry.buildFrontOverviewSymbols({
  type: "Feature",
  geometry: { type: "LineString", coordinates: [[140, 32], [144, 32], [152, 32]] },
  properties: { id: "cold", frontStyle: "cold" }
});
assert.deepEqual(JSON.parse(JSON.stringify(overviewSymbols.map(symbol => symbol.geometry.coordinates))), [[142, 32], [146, 32], [150, 32]]);
assert.ok(overviewSymbols.every(symbol => symbol.properties.rotation === 0));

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
