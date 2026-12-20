import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
const sync = source.slice(source.indexOf("  function syncEewVisibility()"), source.indexOf("  function setEarthquakeBulletin("));
const visibility = new Map();
let visibilityUpdates = 0;
const layers = ["forecast-fill", "forecast-line", "eew-wave-fill", "eew-wave-line", "eew-cross",
  "observed-fill", "observed-line", "observed-label", "area-fill", "area-line"];
const context = vm.createContext({
  map: { getSource: () => ({}), getLayer: id => layers.includes(id),
    getLayoutProperty: id => visibility.get(id),
    setLayoutProperty: (id, key, value) => { visibilityUpdates++; visibility.set(id, value); } },
  EEW_SOURCE_ID: "eew", EEW_AREA_FILL_LAYER_ID: "forecast-fill", EEW_AREA_LINE_LAYER_ID: "forecast-line",
  EEW_LAYER_IDS: layers.slice(0, 5), OBSERVED_BULLETIN_LAYERS: layers.slice(5, 8),
  HYPOCENTER_AREA_FILL_LAYER_ID: "area-fill", HYPOCENTER_AREA_LINE_LAYER_ID: "area-line",
  activeMode: "earthquake", activeEews: [{}], eewMapEvents: [{}], eewWavesVisible: true,
  observedBulletinFeatures: { features: [{}] }, simulationWaves: { setVisible() {} },
  syncEewHypocenterBlink() {}, syncSampleVisibility() {}, updateHypocenter3D() {}, lastRenderedData: {}
});
vm.runInContext(sync, context);
context.syncEewVisibility();
assert.equal(visibility.get("forecast-fill"), "none");
assert.equal(visibility.get("observed-fill"), "visible");
assert.equal(visibility.get("eew-wave-line"), "visible");
const firstUpdateCount = visibilityUpdates;
context.syncEewVisibility();
assert.equal(visibilityUpdates, firstUpdateCount, "unchanged layers do not require style updates");
context.observedBulletinFeatures = { features: [] };
context.syncEewVisibility();
assert.equal(visibility.get("forecast-fill"), "visible", "予想震度を復帰");
assert.equal(visibility.get("observed-fill"), "none");
assert.equal(visibility.get("eew-wave-line"), "visible");
context.activeMode = "warnings";
context.syncEewVisibility();
assert.equal(visibility.get("forecast-fill"), "none");
assert.equal(visibility.get("observed-fill"), "none");
console.log("Earthquake bulletin map visibility: OK");
