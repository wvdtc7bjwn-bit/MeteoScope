import assert from "node:assert/strict";
import { createHypocenter3DLayer } from "../src/map/hypocenter3DLayer.js";
import { getHypocenterMarkerRadius } from "../src/domain/hypocenterDistribution.js";
import {
  HYPOCENTER_3D_MAX_ITEMS,
  HYPOCENTER_3D_VERTICAL_EXAGGERATION,
  normalizeHypocenter3DItems,
  parseHexColor,
  projectMercatorPoint
} from "../src/map/hypocenter3DGeometry.js";
import {
  HYPOCENTER_DEPTH_STOPS,
  HYPOCENTER_UNKNOWN_DEPTH_COLOR,
  getHypocenterDepthColor,
  getHypocenterDepthStopPercentage
} from "../src/map/hypocenterDepthStyle.js";

const normalized = normalizeHypocenter3DItems([
  { id: "valid", longitude: 140, latitude: 35, depthKm: 40, magnitude: 4.5 },
  { id: "deep", longitude: 141, latitude: 36, depthKm: 900, magnitude: 8.5 },
  { id: "unknown", longitude: 142, latitude: 37, magnitude: null },
  { id: "invalid", longitude: null, latitude: 35, depthKm: 10 }
], (depth) => depth == null ? "#8b98a8" : "#ef362b");

assert.equal(normalized.length, 3);
assert.equal(normalized[0].depthKm, 40);
assert.equal(normalized[0].pointSize, getHypocenterMarkerRadius(4.5) * 2);
assert.equal(normalized[1].depthKm, 700);
assert.equal(normalized[1].pointSize, getHypocenterMarkerRadius(8.5) * 2);
assert.ok(normalized[1].pointSize > normalized[0].pointSize);
assert.equal(normalized[2].magnitude, null);
assert.equal(normalized[2].pointSize, getHypocenterMarkerRadius(null) * 2);
assert.equal(HYPOCENTER_3D_VERTICAL_EXAGGERATION, 3);
assert.deepEqual(HYPOCENTER_DEPTH_STOPS.map((stop) => stop.depthKm), [0, 30, 100, 300, 700]);
assert.equal(getHypocenterDepthStopPercentage(0), 0);
assert.ok(Math.abs(getHypocenterDepthStopPercentage(30) - (30 / 7)) < Number.EPSILON * 10);
assert.ok(Math.abs(getHypocenterDepthStopPercentage(100) - (100 / 7)) < Number.EPSILON * 10);
assert.ok(Math.abs(getHypocenterDepthStopPercentage(300) - (300 / 7)) < Number.EPSILON * 100);
assert.equal(getHypocenterDepthStopPercentage(700), 100);
assert.equal(getHypocenterDepthColor(0), "#ef362b");
assert.equal(getHypocenterDepthColor(700), "#1c44d2");
assert.equal(getHypocenterDepthColor(null), HYPOCENTER_UNKNOWN_DEPTH_COLOR);
assert.equal(getHypocenterDepthColor("invalid"), HYPOCENTER_UNKNOWN_DEPTH_COLOR);

const many = Array.from({ length: HYPOCENTER_3D_MAX_ITEMS + 5 }, (_, index) => ({
  id: String(index),
  longitude: 130 + index / 10000,
  latitude: 30,
  depthKm: index % 700,
  magnitude: 1
}));
assert.equal(normalizeHypocenter3DItems(many).length, HYPOCENTER_3D_MAX_ITEMS);

const identity = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
];
assert.deepEqual(
  projectMercatorPoint(identity, { x: 0, y: 0, z: 0 }, 400, 200),
  { x: 200, y: 100 }
);
assert.equal(projectMercatorPoint(identity, { x: 0, y: 0, z: 0 }, 0, 200), null);
assert.deepEqual(parseHexColor("#ff8040"), [1, 128 / 255, 64 / 255]);
assert.deepEqual(parseHexColor("invalid"), [0.55, 0.6, 0.66]);

let coordinateConversions = 0;
const layer = createHypocenter3DLayer({ MercatorCoordinate: {
  fromLngLat: () => { coordinateConversions++; return { x: 0, y: 0, z: 0 }; }
} }, () => "#ef362b");
const items = [{ longitude: 140, latitude: 35, depthKm: 40, magnitude: 4.5 }];
const popup = () => "popup";
layer.setData(items, popup);
assert.equal(coordinateConversions, 2);
layer.setData(items, popup);
assert.equal(coordinateConversions, 2);
layer.setData([...items], popup);
assert.equal(coordinateConversions, 4);
layer.setEnabled(true);
layer.setEnabled(true);
layer.setEnabled(false);

console.log("Hypocenter 3D tests passed.");
