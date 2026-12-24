import assert from "node:assert/strict";
import { getCommunityReportDisplayPosition } from "../src/map/communityReportPosition.js";

const origin = [139.76, 35.68];
const positions = new Set();
for (let id = 0; id < 200; id++) {
  const point = getCommunityReportDisplayPosition(...origin, String(id));
  assert.deepEqual(point, getCommunityReportDisplayPosition(...origin, String(id)));
  const north = (point[1] - origin[1]) * 111.32;
  const east = (point[0] - origin[0]) * 111.32 * Math.cos(origin[1] * Math.PI / 180);
  assert.ok(Math.hypot(north, east) <= 2.000001);
  positions.add(point.join(","));
}
assert.ok(positions.size > 190);
console.log("Community report display positions passed");
