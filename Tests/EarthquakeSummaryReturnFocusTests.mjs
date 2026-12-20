import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const start = source.indexOf('      onChange: (page) => {', source.indexOf('setupMobileEarthquakeSummarySwipe({'));
const end = source.indexOf('      onEewSelect:', start);
assert.ok(start >= 0 && end > start);
const handler = source.slice(start, end).trim().replace(/^onChange:\s*/, "").replace(/,$/, "");

function createContext(overrides = {}) {
  const calls = [];
  const context = vm.createContext({
    activeTab: "earthquake", earthquakeContentMode: "earthquake", earthquakeSummaryPage: "tsunami",
    earthquakeView: "recent", earthquakeNearbySearchActive: false, recentEarthquakeScope: "japan",
    tabAutoFocusGeneration: 0, tsunamiCoastFocusPending: true, activeEarthquakeId: "older",
    latestDataByTab: { earthquake: { earthquakes: [{ id: "latest" }] } },
    customization: { controls: { earthquakeFocus: true } },
    shouldAutoFocusTsunamiCoast: () => false, isWorldEarthquakeView: () => false,
    refreshActivePanel: () => calls.push("render"),
    scheduleTabAutoFocus: (tab, generation) => calls.push([tab, generation]),
    refreshEarthquakeData: async () => {}, refreshWorldEarthquakes: async () => {},
    ...overrides
  });
  return { context, calls, change: vm.runInContext(`(${handler})`, context) };
}

const normal = createContext();
normal.change("earthquake");
assert.equal(normal.context.activeEarthquakeId, "latest");
assert.deepEqual(normal.calls, ["render", ["earthquake", 1]]);
normal.change("tsunami");
assert.equal(normal.context.tabAutoFocusGeneration, 2, "Cancel pending focus on leaving");

const disabled = createContext({ customization: { controls: { earthquakeFocus: false } } });
disabled.change("earthquake");
assert.deepEqual(disabled.calls, ["render"]);

let finish;
const delayed = createContext({
  latestDataByTab: { earthquake: { earthquakes: [] } },
  refreshEarthquakeData: () => new Promise(resolve => { finish = resolve; })
});
delayed.change("earthquake");
delayed.change("tsunami");
delayed.context.latestDataByTab.earthquake.earthquakes = [{ id: "late" }];
finish();
await new Promise(resolve => setImmediate(resolve));
assert.equal(delayed.context.activeEarthquakeId, "older");
assert.ok(!delayed.calls.some(Array.isArray), "Late data must not move the camera after leaving");
console.log("Earthquake summary return focus tests passed.");
