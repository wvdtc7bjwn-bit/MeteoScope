import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { renderLightningLegendSymbol } from "../src/ui/lightningLegend.js";
import {
  buildLightningFrames,
  buildLightningObservationUrl,
  buildLightningTileUrl,
  findLatestLightningObservationIndex
} from "../src/jma/lightning.js";

const frames = buildLightningFrames([
  {
    basetime: "20260726080000",
    validtime: "20260726080000",
    elements: ["thns"]
  },
  {
    basetime: "20260726081000",
    validtime: "20260726081000",
    elements: ["thns", "thns_nd"]
  },
  {
    basetime: "20260726081000",
    validtime: "20260726081000",
    elements: ["liden"]
  },
  {
    basetime: "20260726081000",
    validtime: "20260726082000",
    elements: ["thns"]
  },
  {
    basetime: "20260726080000",
    validtime: "20260726082000",
    elements: ["thns"]
  },
  {
    basetime: "20260726082000",
    validtime: "20260726082000",
    elements: ["liden"]
  }
]);

assert.deepEqual(
  frames.map((frame) => [frame.validtime, frame.isForecast]),
  [
    ["20260726080000", false],
    ["20260726081000", false],
    ["20260726082000", true]
  ]
);
assert.equal(findLatestLightningObservationIndex(frames), 1);
assert.equal(
  frames[1].lightningObservationUrl,
  "https://www.jma.go.jp/bosai/jmatile/data/nowc/20260726081000/none/20260726081000/surf/liden/data.geojson"
);
assert.equal(frames[2].lightningObservationUrl, null);
assert.equal(
  buildLightningTileUrl(frames[2]),
  "https://www.jma.go.jp/bosai/jmatile/data/nowc/20260726081000/none/20260726082000/surf/thns/{z}/{x}/{y}.png"
);
assert.equal(buildLightningObservationUrl(null), null);

const staleObservationFrames = buildLightningFrames([
  {
    basetime: "20260726080000",
    validtime: "20260726080000",
    elements: ["liden"]
  },
  {
    basetime: "20260726081000",
    validtime: "20260726081000",
    elements: ["thns"]
  }
]);
assert.equal(staleObservationFrames[0].lightningObservationUrl, null);

const [appSource, lightningSource, panelSource, mapSource] = await Promise.all([
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/jma/lightning.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8")
]);

assert.match(appSource, /fetchLightningTimes/);
assert.match(appSource, /const LIGHTNING_REFRESH_INTERVAL_MS = 60 \* 1000/);
assert.match(appSource, /refreshActiveLightning\(\{ force: true \}\)/);
assert.match(appSource, /lightningRefreshTimer = window\.setInterval/);
assert.match(lightningSource, /ttlMs: 0/);
assert.match(lightningSource, /cache: "no-store"/);
assert.match(panelSource, /data-radar-overlay="lightning"/);
assert.match(panelSource, /data-mobile-lightning-slider/);
assert.match(panelSource, /timeLabel: compactWeatherTimeLabel\(item\?\.label\)/);
assert.match(
  panelSource,
  /const timeLabelPrefix = isWeatherDistribution[\s\S]*?isLightning \? "表示時刻" : \(activeFrame\?\.isForecast \? "予測時刻" : "更新時刻"\)/
);
const radarControlsSource = panelSource.slice(
  panelSource.indexOf("function renderRadarControls"),
  panelSource.indexOf("function renderWeatherChartControls")
);
const mobileRadarSource = panelSource.slice(
  panelSource.indexOf("function buildRadarMobileContextMarkup"),
  panelSource.indexOf("function updateMobileRadarSliderProgress")
);
assert.doesNotMatch(radarControlsSource, /timeLabelPrefix[\s\S]{0,240}"現在"/);
assert.doesNotMatch(mobileRadarSource, /"現在"/);
assert.match(mapSource, /updateLightningLayer/);
assert.match(mapSource, /jma-nowcast-lightning-z/);
assert.match(mapSource, /lightning-observation-ground/);
assert.match(mapSource, /id: LIGHTNING_OBSERVATION_LAYER_IDS\[0\],[\s\S]*?"text-field": "\+"/);
assert.match(panelSource, /\["対地放電（落雷）", "", "#faf500", "ground"\]/);
assert.match(panelSource, /\["雲放電", "", "#faf500", "cloud"\]/);
assert.match(renderLightningLegendSymbol("ground"), /<path/);
assert.doesNotMatch(renderLightningLegendSymbol("ground"), /<circle/);
assert.match(renderLightningLegendSymbol("cloud"), /<circle/);
assert.equal(renderLightningLegendSymbol("activity"), "");
assert.match(mapSource, /filter: \["!=", \["get", "type"\], 4\]/);
assert.match(mapSource, /moveLightningObservationLayersToFront\(map\)/);
assert.match(mapSource, /const LIGHTNING_MAX_ZOOM = 8\.9/);
assert.match(
  mapSource,
  /lightningVisible[\s\S]*\? LIGHTNING_MAX_ZOOM[\s\S]*: DEFAULT_VIEW\.maxZoom/
);
assert.match(mapSource, /setRadarOverlayZoomLimit\(map, mode, data, skiResortsVisible\)/);

// Exercise the actual layer construction: zooming out must retain both kinds
// of discharge, without changing the existing higher-zoom presentation.
const observationLayers = [];
const layerContext = vm.createContext({
  LIGHTNING_OBSERVATION_SOURCE_ID: "jma-lightning-observations",
  LIGHTNING_OBSERVATION_LAYER_IDS: ["lightning-observation-ground", "lightning-observation-cloud"],
  lightningObservationUrlByMap: new WeakMap(), setLightningObservationVisible() {}, moveLightningObservationLayersToFront() {}
});
vm.runInContext(mapSource.slice(mapSource.indexOf("function updateLightningObservationLayer("), mapSource.indexOf("function setLightningObservationVisible(")), layerContext);
layerContext.updateLightningObservationLayer({ getSource() { return null; }, addSource() {}, addLayer(layer) { observationLayers.push(layer); } }, "radar", { lightningEnabled: true, lightningObservationUrl: "https://example.test/observations.json" });
assert.equal(observationLayers.length, 2);
for (const zoom of [0, 2, 3.9, 4, 8.9]) {
  assert.equal(observationLayers.filter(layer => (layer.minzoom ?? 0) <= zoom && zoom < (layer.maxzoom ?? 24)).length, 2, `Both discharge layers remain visible at zoom ${zoom}`);
}
assert.equal(observationLayers[0].layout["text-field"], "+");
assert.equal(observationLayers[0].layout["text-allow-overlap"], true);
assert.equal(observationLayers[1].type, "circle");

console.log("Lightning tests passed.");
