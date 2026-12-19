import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
let searches = 0;
const context = vm.createContext({
  earlyAccessEnabled: false, latestDataByTab: { earthquake: { earthquakes: [{ id: "test", coordinates: [140, 35] }] } },
  getEarthquakeHistoryLatestDate: () => "2026-12-19", earthquakeHistoryRecentEnabled: true,
  EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT: 200, refreshEarthquakeArchive: () => { searches++; }
});
vm.runInContext(source.slice(source.indexOf("  function searchNearbyEarthquakes("), source.indexOf("  function closeNearbyEarthquakeSearch(")), context);
context.searchNearbyEarthquakes("test");
assert.equal(searches, 0, "nearby search requires early access");
context.earlyAccessEnabled = true;
context.searchNearbyEarthquakes("test");
assert.equal(searches, 1);
assert.equal(context.earthquakeArchiveFilters.nearby.radiusKm, 50);
console.log("Earthquake history access tests passed");
