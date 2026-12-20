import assert from "node:assert/strict";
import { selectSnowDepthFrame } from "../src/jma/snowDepth.js";
import { getSnowOverviewUrl, registerSnowDepthOverview } from "../src/map/snowDepthOverview.js";

const now = Date.UTC(2026, 11, 20, 18, 30);
const frame = (validtime, elements = ["snowd"], basetime = "20261220120000") => ({ basetime, validtime, elements });
const selected = selectSnowDepthFrame([
  frame("20261220190000"), frame("20261220170000"), frame("20261220180000"),
  frame("20261220183000", ["snowf"]), frame("20261320180000"), null
], now);
assert.equal(selected.validTime, "20261220180000");
assert.equal(selected.timestamp, Date.UTC(2026, 11, 20, 18));
assert.match(selected.tileUrl, /\/20261220120000\/none\/20261220180000\/surf\/snowd\/\{z\}\/\{x\}\/\{y\}\.png$/);
assert.equal(selectSnowDepthFrame([frame("20261220190000")], now), null);
assert.equal(selectSnowDepthFrame(null, now), null);
assert.equal(selectSnowDepthFrame([frame("20261220180000", ["snowd"], "../bad")], now), null);
assert.equal(getSnowOverviewUrl(selected.tileUrl), "meteoscope-snow://20261220120000/20261220180000/{z}/{x}/{y}.png");
assert.equal(getSnowOverviewUrl("https://example.com/snow"), null);
let registrations = 0;
const maplibre = { addProtocol() { registrations++; } };
registerSnowDepthOverview(maplibre);
registerSnowDepthOverview(maplibre);
assert.equal(registrations, 1);
console.log("AMeDAS snow depth frame tests passed");
