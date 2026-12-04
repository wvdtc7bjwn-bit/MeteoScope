import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createPropertyExpression, latest } from "@maplibre/maplibre-gl-style-spec";
import { getPressureCenterDescriptor } from "../src/jma/weatherChart.js";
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

console.log("Weather chart pressure-center and legend labels: OK");
