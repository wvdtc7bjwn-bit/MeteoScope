import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { BASE_MAP_TILING, createBaseMapIndexes, applyMunicipalityGeometryFixes, getBaseMapBuildVersion, getBaseMapInputHash, normalizeTilePolygonRings } from "../scripts/build-base-map-tiles.mjs";
import { classifyRings } from "@maplibre/maplibre-gl-style-spec";
import { WARNING_GEOMETRY_FIX_CODES } from "../src/map/warningGeometryFixCodes.js";
import { baseMapTileManifest as manifest } from "../src/map/data/baseMapTileManifest.js";
import { createMunicipalitySource, baseMapSourceLayer, municipalityStateTarget, createBaseMapTileLoader } from "../src/map/baseMapTiles.js";

assert.equal(createMunicipalitySource(false).type, "geojson");
const vector = createMunicipalitySource(true);
assert.equal(vector.type, "vector");
assert.equal(vector.maxzoom, 10);
assert.equal(vector.promoteId.municipalities, "code");
assert.equal(BASE_MAP_TILING.tolerance, 1, "Keep detail when earthquake views overzoom z10 tiles");
const mapStyle = await readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8");
assert.match(mapStyle, /id: "japan-land-underlay"/u);
assert.match(mapStyle, /\["japan-land-underlay", "fill-color", colors\.municipalityFill\]/u);
assert.match(mapStyle, /\["japan-land-underlay", MUNICIPALITY_FILL_LAYER_ID, MUNICIPALITY_FIX_FILL_LAYER_ID\]/u);
assert.deepEqual(baseMapSourceLayer("municipalities", true), { "source-layer": "municipalities" });
assert.deepEqual(baseMapSourceLayer("municipalities", false), {});
assert.deepEqual(municipalityStateTarget("0510000", false, true), { source: "jma-weather-warning-municipalities", sourceLayer: "municipalities", id: "0510000" });
for (const code of WARNING_GEOMETRY_FIX_CODES) {
  assert.deepEqual(municipalityStateTarget(code, true, true), {source: "jma-weather-warning-municipalities", sourceLayer: "municipalities", id: code});
  assert.equal(municipalityStateTarget(code, true, false).source, "jma-weather-warning-municipality-fixes");
}
let calls = [];
const loader = createBaseMapTileLoader(async (url, options) => { calls.push({ url, options }); return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer }; }, "http://localhost");
await loader({ url: "meteoscope-basemap://tiles/0/0/0.pbf" }, new AbortController());
assert.match(calls[0].url, new RegExp(`/data/base-map-tiles/${manifest.version}/0/0/0.pbf$`));
assert.ok(calls[0].options.signal instanceof AbortSignal);
const empty = await loader({ url: "meteoscope-basemap://tiles/10/0/0.pbf" });
assert.equal(empty.data.byteLength, 0);
assert.equal(calls.length, 1, "Ocean tiles must not cause requests or 404s");
await assert.rejects(loader({ url: "https://other.test/0/0/0.pbf" }));
await assert.rejects(loader({ url: "meteoscope-basemap://tiles/11/0/0.pbf" }));
await assert.rejects(createBaseMapTileLoader(async () => ({ ok: false, status: 503 }), "http://localhost")({ url: "meteoscope-basemap://tiles/0/0/0.pbf" }), /503/);

const collections = {};
const inputTexts = {};
for (const [name, path] of Object.entries({ municipalities: "jma-weather-warning-municipalities.geojson", prefectures: "japan-prefectures.geojson" })) {
  const text = await readFile(new URL(`../public/data/${path}`, import.meta.url), "utf8");
  inputTexts[name] = text;
  assert.equal(getBaseMapInputHash(text), manifest.inputHashes[name], "Regenerate tiles after a source geometry update");
  collections[name] = JSON.parse(text);
}
const fixesText = await readFile(new URL("../public/data/jma-weather-warning-municipality-fixes.geojson", import.meta.url), "utf8");
inputTexts.municipalityFixes = fixesText;
const lakesText = await readFile(new URL("../public/data/japan-lakes.geojson", import.meta.url), "utf8");
inputTexts.lakes = lakesText;
collections.lakes = JSON.parse(lakesText);
assert.equal(getBaseMapInputHash(lakesText), manifest.inputHashes.lakes);
assert.equal(getBaseMapInputHash(fixesText), manifest.inputHashes.municipalityFixes);
assert.equal(getBaseMapBuildVersion(inputTexts, manifest.buildOptions), manifest.version);
const linuxInputs = Object.fromEntries(Object.entries(inputTexts).map(([key, text]) => [key, text.replaceAll("\r\n", "\n")]));
const windowsInputs = Object.fromEntries(Object.entries(linuxInputs).map(([key, text]) => [key, text.replaceAll("\n", "\r\n")]));
assert.equal(getBaseMapBuildVersion(linuxInputs, manifest.buildOptions), getBaseMapBuildVersion(windowsInputs, manifest.buildOptions), "Windows and CI must produce the same version");
assert.equal(getBaseMapInputHash(linuxInputs.municipalityFixes), getBaseMapInputHash(windowsInputs.municipalityFixes));
assert.notEqual(getBaseMapBuildVersion({...inputTexts, municipalityFixes: `${fixesText} `}, manifest.buildOptions), manifest.version, "A fix-only change must invalidate tile URLs");
assert.notEqual(getBaseMapBuildVersion({...inputTexts, lakes: `${lakesText} `}, manifest.buildOptions), manifest.version, "Lake updates must invalidate tile URLs");
const fixes = JSON.parse(fixesText);
const originalMunicipalities = collections.municipalities;
collections.municipalities = applyMunicipalityGeometryFixes(originalMunicipalities, fixes);
for (const [index, feature] of collections.municipalities.features.entries()) {
  const fix = fixes.features.find(item => item.properties.code === feature.properties.code);
  const original = originalMunicipalities.features[index];
  if (fix) { assert.deepEqual(feature.geometry, fix.geometry); assert.deepEqual(feature.properties, original.properties); }
  else assert.equal(feature, original, "Unchanged municipalities must retain the same geometry");
}
assert.throws(() => applyMunicipalityGeometryFixes(originalMunicipalities, {features: []}), /Missing/);
assert.throws(() => applyMunicipalityGeometryFixes(originalMunicipalities, {features: [...fixes.features, fixes.features[0]]}), /duplicate/);
assert.deepEqual(manifest.layers, ["municipalities", "prefectures", "lakes"]);
const islandWithHole = {type: "MultiPolygon", coordinates: [[[[0,0],[4,0],[4,4],[0,4],[0,0]], [[1,1],[1,2],[2,2],[2,1],[1,1]]], [[[6,0],[7,0],[7,1],[6,1],[6,0]]]]};
const synthetic = {type: "FeatureCollection", features: [{type: "Feature", bbox: [0,0,1,1], properties: {code: "0010000", name: "unchanged"}, geometry: {type: "Polygon", coordinates: []}}]};
const merged = applyMunicipalityGeometryFixes(synthetic, {features: [{properties: {code: "0010000"}, geometry: islandWithHole}]}, ["0010000"]);
assert.deepEqual(merged.features[0].geometry, islandWithHole, "Keep holes, islands and MultiPolygon coordinates exactly");
assert.equal(merged.features[0].properties.code, "0010000");
assert.equal(merged.features[0].bbox, undefined, "Do not retain stale bounding boxes");
const sizes = await Promise.all(manifest.tiles.map(key => stat(new URL(`../public/data/base-map-tiles/${manifest.version}/${key}.pbf`, import.meta.url))));
assert.equal(sizes.reduce((total, file) => total + file.size, 0), manifest.totalBytes);
const indexes = createBaseMapIndexes(collections);
const shell = [[0,0],[10,0],[10,10],[0,10],[0,0]];
const hole = [[2,2],[2,4],[4,4],[4,2],[2,2]];
const orphan = [[20,20],[20,21],[21,21],[21,20],[20,20]];
assert.deepEqual(normalizeTilePolygonRings({ type: 3, geometry: [orphan, hole, shell] }).geometry, [shell, hole]);
assert.deepEqual(normalizeTilePolygonRings({ type: 3, geometry: [shell, hole] }).geometry, [shell, hole]);
const fixedTileKeys = fixes.features.map(feature => {
  const [lon, lat] = feature.geometry.type === "Polygon" ? feature.geometry.coordinates[0][0] : feature.geometry.coordinates[0][0][0];
  const x = Math.floor((lon + 180) / 360 * 1024);
  const y = Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 1024);
  return `10/${x}/${y}`;
});
const lakeTileKeys = [[136.07,35.25],[140.85,42.59],[140.39,36.02],[132.97,35.44]].map(([lon,lat]) => `10/${Math.floor((lon+180)/360*1024)}/${Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*1024)}`);
const keys = [...new Set([...fixedTileKeys, ...lakeTileKeys, ...manifest.tiles.filter(key => key.startsWith("5/")).slice(0, 8), ...manifest.tiles.filter(key => key.startsWith("10/")).slice(-8)])];
let checked = 0;
const decodedFixCodes = new Set();
const decodedLakeNames = new Set();
for (const key of keys) {
  const [z, x, y] = key.split("/").map(Number);
  const bytes = await readFile(new URL(`../public/data/base-map-tiles/${manifest.version}/${key}.pbf`, import.meta.url));
  const decoded = new VectorTile(new Pbf(bytes));
  for (const [name, index] of Object.entries(indexes)) {
    const original = index.getTile(z, x, y);
    if (!original?.features.length) { assert.equal(decoded.layers[name], undefined); continue; }
    const layer = decoded.layers[name];
    assert.equal(layer.extent, 8192);
    assert.equal(layer.length, original.features.length);
    for (let n = 0; n < layer.length; n++) {
      const feature = layer.feature(n);
      if (name === "lakes") decodedLakeNames.add(feature.properties.name);
      if (name === "municipalities" && WARNING_GEOMETRY_FIX_CODES.includes(feature.properties.code)) decodedFixCodes.add(feature.properties.code);
      assert.deepEqual({ ...feature.properties }, original.features[n].tags);
      assert.equal(typeof feature.properties.code, "string", "Preserve leading-zero municipality IDs");
      const geometry = feature.loadGeometry().map(ring => ring.map(({ x, y }) => [x, y]));
      assert.deepEqual(geometry, JSON.parse(JSON.stringify(normalizeTilePolygonRings(original.features[n]).geometry)), `${key}/${name} geometry must match the normalized tiler`);
      checked++;
    }
  }
}
assert.ok(checked > 0);
assert.deepEqual([...decodedFixCodes].sort(), [...WARNING_GEOMETRY_FIX_CODES].sort(), "All five repairs must exist in ordinary municipality tiles");
for (const lake of ["琵琶湖", "洞爺湖", "霞ヶ浦", "宍道湖"]) assert(decodedLakeNames.has(lake), `Ordinary tiles include ${lake}`);
assert.equal(new Set(manifest.tiles).size, manifest.tiles.length);
// Nikaho's clipped hole used to be the first ring at z7. MapLibre then
// classified the large exterior as a hole and rendered almost none of it.
const nikahoTile = new VectorTile(new Pbf(await readFile(new URL(
  `../public/data/base-map-tiles/${manifest.version}/7/113/48.pbf`, import.meta.url)))).layers.municipalities;
const nikaho = Array.from({ length: nikahoTile.length }, (_, i) => nikahoTile.feature(i))
  .find(feature => feature.properties.code === "0521400");
const nikahoPolygons = classifyRings(nikaho.loadGeometry(), 500);
assert.ok(Math.max(...nikahoPolygons.map(polygon => polygon[0].length)) > 200, "Large exterior must be triangulated as an exterior");
// Every municipality must survive tiling at the zooms used for warnings.
// Empty codes describe unassigned land and cannot receive a JMA warning.
const expectedCodes = new Set(originalMunicipalities.features
  .map(feature => feature.properties.code).filter(code => /^\d{7}$/u.test(code)));
for (let zoom = 4; zoom <= manifest.maxZoom; zoom++) {
  const covered = new Set();
  for (const key of manifest.tiles.filter(tile => tile.startsWith(`${zoom}/`))) {
    const bytes = await readFile(new URL(`../public/data/base-map-tiles/${manifest.version}/${key}.pbf`, import.meta.url));
    const layer = new VectorTile(new Pbf(bytes)).layers.municipalities;
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      const code = feature.properties.code;
      assert.equal(typeof code, "string", `${key}: code must stay a string`);
      if (feature.type !== 3) continue;
      const rings = feature.loadGeometry();
      const areas = rings.map(ring => ring.reduce((sum, point, i) => {
        const next = ring[(i + 1) % ring.length];
        return sum + point.x * next.y - next.x * point.y;
      }, 0));
      if (areas.some(area => area > 0)) {
        assert.ok(areas.find(area => area !== 0) > 0, `${key}/${code}: exterior must precede holes`);
      }
      if (code && rings.length) covered.add(code);
    }
  }
  assert.deepEqual([...expectedCodes].filter(code => !covered.has(code)), [], `Missing municipalities at z${zoom}`);
}
console.log(`Base-map tile compatibility: ${checked} features checked`);

// Pages concatenates matching headers. Detach the generic data policy first.
const headers = await readFile(new URL("../public/_headers", import.meta.url), "utf8");
assert.ok(headers.indexOf("/data/*") < headers.indexOf("/data/base-map-tiles/*"));
assert.match(headers, /\/data\/base-map-tiles\/\*\s*\n  ! Cache-Control\s*\n  Cache-Control: public, max-age=31536000, immutable/);
