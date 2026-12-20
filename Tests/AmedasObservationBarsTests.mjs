import assert from "node:assert/strict";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { MercatorCoordinate } from "maplibre-gl";
import {
  AMEDAS_BAR_LABEL_LAYER_ID,
  AMEDAS_BAR_LAYER_ID,
  buildAmedasObservationBars,
  createAmedasObservationBarLayer,
  supportsAmedasObservationBars
} from "../src/map/amedasObservationBars.js";

function station(stationId, value, coordinates = [140, 38]) {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates },
    properties: { stationId, color: "#8ecbf0", amedasBarValue: value }
  };
}

const observations = [
  station("large", 20),
  station("small", 5, [141, 38]),
  station("zero", 0),
  station("missing", null)
];
const bars = buildAmedasObservationBars(observations, 5, 1);
assert.deepEqual(bars.features.map(({ properties }) => properties.stationId), ["large", "small"]);
const [large, small] = bars.features;
assert.equal(large.properties.height, 4 * small.properties.height, "column heights preserve observation ratios");
assert.equal(small.properties.color, "#8ecbf0");
assert.deepEqual(large.geometry.coordinates[0][0], large.geometry.coordinates[0].at(-1));
function widthInPixels(feature, zoom) {
  const ring = feature.geometry.coordinates[0];
  return (ring[2][0] - ring[0][0]) * (512 * 2 ** zoom) / 360;
}

const overview = buildAmedasObservationBars(observations, 4, 1);
const closeUp = buildAmedasObservationBars(observations, 8, 1);
assert.ok(widthInPixels(overview.features[0], 4) < 2.5, "columns stay narrow on the national map");
assert.ok(widthInPixels(closeUp.features[0], 8) > 5, "columns are wider when zoomed in");
assert.ok(widthInPixels(closeUp.features[0], 8) <= 6.001);
assert.ok(Math.abs(widthInPixels(large, 5) - widthInPixels(small, 5)) < 1e-8, "values only affect height");
assert.equal(supportsAmedasObservationBars("precipitation"), true);
assert.equal(supportsAmedasObservationBars("snow"), true);
assert.equal(supportsAmedasObservationBars("temperature"), false);

let pitch = 0;
let zoom = 5;
const updates = [];
const sources = { points: { type: "geojson", data: { type: "FeatureCollection", features: [] } } };
const layers = [];
const map = {
  addSource(id, source) { sources[id] = source; },
  addLayer(layer) { layers.push(layer); },
  getSource(id) { return sources[id] && { setData: (data) => updates.push(data) }; },
  getZoom() { return zoom; },
  getPitch() { return pitch; },
  setLayoutProperty(id, key, value) { layers.find((layer) => layer.id === id).layout[key] = value; }
};
const layer = createAmedasObservationBarLayer();
layer.setup(map, "points");
const options = { eligible: true, stationNames: true, stationValues: true, markerScale: 1 };
const sync = (overrides = {}, points = observations) => layer.sync(map, points, { ...options, ...overrides });
assert.equal(sync(), false);
assert.equal(updates.length, 0, "flat view does not create bar geometry");
pitch = 25;
assert.equal(sync(), true);
assert.equal(layers.find(({ id }) => id === AMEDAS_BAR_LAYER_ID).layout.visibility, "visible");
assert.equal(sync(), true);
assert.equal(updates.length, 1, "camera motion with the same scale does not resend geometry");
zoom = 5.03;
assert.equal(sync({ settleWidth: false }), true);
assert.equal(updates.length, 1, "subpixel changes do not reload the source");
zoom = 5.22;
assert.equal(sync({ settleWidth: false }), true);
assert.equal(updates.length, 2, "width is corrected between half-zoom steps");
zoom = 5.23;
assert.equal(sync(), true);
assert.equal(updates.length, 3, "zoom end settles the exact width");
zoom = 6;
assert.equal(sync({ stationNames: false, stationValues: false }), true);
assert.equal(updates.length, 4);
assert.equal(layers.find(({ id }) => id === AMEDAS_BAR_LABEL_LAYER_ID).layout.visibility, "none");
assert.equal(sync({ eligible: false }), false);
assert.equal(sync({}, [station("different period", 7)]), true);
assert.deepEqual(updates.at(-1).features.map(({ properties }) => properties.stationId), ["different period"]);
pitch = 0;
assert.equal(sync(), false);
assert.equal(layers.find(({ id }) => id === AMEDAS_BAR_LAYER_ID).layout.visibility, "none");

const originalProjection = MercatorCoordinate.fromLngLat;
let projections = 0;
try {
  MercatorCoordinate.fromLngLat = (...args) => {
    projections += 1;
    return originalProjection.apply(MercatorCoordinate, args);
  };
  pitch = 25;
  sync({}, observations);
  const initialProjections = projections;
  assert.equal(initialProjections, 2);
  zoom += 0.5;
  sync({}, observations);
  assert.equal(projections, initialProjections, "zoom reuses station projections");
  assert.deepEqual(updates.at(-1), buildAmedasObservationBars(observations, zoom, 1));
} finally {
  MercatorCoordinate.fromLngLat = originalProjection;
}

const errors = validateStyleMin({
  version: 8,
  sources,
  layers,
  glyphs: "https://example.com/fonts/{fontstack}/{range}.pbf"
});
assert.deepEqual(errors, [], errors.map((error) => error.message).join("\n"));
console.log("AMeDAS observation bars: ratios, zoom, tilt, metric changes and MapLibre style passed.");
