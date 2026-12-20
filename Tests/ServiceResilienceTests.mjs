import assert from "node:assert/strict";
import { createSeismicLongRefreshSchedule } from "../src/jma/seismicAdvisories.js";
import { unwrapCoordinatesForBounds } from "../src/map/geoLine.js";
import { calculateFocusPadding } from "../src/map/focusViewport.js";

const schedule = createSeismicLongRefreshSchedule();
assert.equal(schedule.due(0), true);
schedule.complete(false, 0);
assert.equal(schedule.due(59999), false);
assert.equal(schedule.due(60000), true);
schedule.complete(false, 60000);
assert.equal(schedule.due(179999), false);
assert.equal(schedule.due(180000), true);
schedule.complete(true, 180000);
assert.equal(schedule.due(180000 + 15 * 60000 - 1), false);
assert.equal(schedule.due(180000 + 15 * 60000), true);
schedule.complete(false, 1800000);
assert.equal(schedule.due(1860000), true, "Success resets the failure backoff");

const crossing = [[179, 30], [-179, 32], [-178, 31]];
const unwrapped = unwrapCoordinatesForBounds(crossing);
assert.deepEqual(unwrapped, [[179, 30], [181, 32], [182, 31]]);
assert.deepEqual(crossing, [[179, 30], [-179, 32], [-178, 31]], "Input is not mutated");
assert.deepEqual(unwrapCoordinatesForBounds([[130, 30], [145, 45]]), [[130, 30], [145, 45]]);
assert.deepEqual(unwrapCoordinatesForBounds([[179, 30], [181, 32]]), [[179, 30], [181, 32]]);
assert.deepEqual(unwrapCoordinatesForBounds([[-180, -80], [180, 80]]), [[-180, -80], [180, 80]]);
const viewport = { width: 1000, height: 700, obstructions: [{ left: 10, right: 320, top: 430, bottom: 690 }] };
assert.deepEqual(calculateFocusPadding({ ...viewport, coordinates: crossing }),
  calculateFocusPadding({ ...viewport, coordinates: unwrapped }));
console.log("Service retry and date-line focus tests passed");
