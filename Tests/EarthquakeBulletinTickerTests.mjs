import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getEarthquakeTickerMotion } from "../src/ui/earthquakeBulletinTicker.js";

assert.equal(getEarthquakeTickerMotion(200, 300), null);
assert.equal(getEarthquakeTickerMotion(300, 300), null);
assert.equal(getEarthquakeTickerMotion(500, 0), null);
assert.deepEqual(getEarthquakeTickerMotion(420, 300), { distance: 420, duration: 10 });
assert.ok(getEarthquakeTickerMotion(840, 300).duration > 10);
const css = readFileSync(new URL("../src/styles/22-earthquake-bulletins.css", import.meta.url), "utf8");
assert.match(css, /earthquakeBulletinScroll[^}]*infinite/);
assert.match(css, /animation-play-state: paused/);
assert.match(css, /prefers-reduced-motion: reduce/);
console.log("Earthquake bulletin ticker: OK");
