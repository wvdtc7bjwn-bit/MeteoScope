import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { MRI_PLATE_SURFACE_VERSION } from "../src/map/data/mriPlateSurfaceVersion.js";
import { normalizePlateDepthContours } from "../src/map/plateDepth3DGeometry.js";
import { buildPlateDepthSurface, countPlateDepthSurfaceTriangles } from "../src/map/plateDepthSurfaceGeometry.js";
import { buildPlateBoundarySurface } from "../src/map/plateBoundarySurfaceGeometry.js";
import { prepareMriSurfaceContours } from "../scripts/prepare-mri-plate-contours.mjs";

const data = JSON.parse(await readFile(new URL("../public/data/mri-jma-plate-depth-contours.geojson", import.meta.url), "utf8"));
const features = data.features;
assert.equal(data.type, "FeatureCollection");
for (const plate of ["太平洋プレート", "フィリピン海プレート"]) {
  assert.ok(features.some((feature) => feature.properties.plate === plate), `${plate}のデータが必要です`);
}
for (const feature of features) {
  assert.ok(feature.properties.depthKm > 0 && feature.properties.depthKm <= 400);
  assert.ok(feature.geometry.coordinates.length >= 2);
  for (const [lng, lat] of feature.geometry.coordinates) {
    assert.ok(Number.isFinite(lng) && Number.isFinite(lat) && lng >= 120 && lng <= 150 && lat >= 20 && lat <= 50);
  }
}
assert.equal(normalizePlateDepthContours(data).length, features.length);
const surfaceContent = await readFile(new URL("../public/data/mri-jma-plate-depth-surface.geojson", import.meta.url), "utf8");
assert.equal(MRI_PLATE_SURFACE_VERSION, createHash("sha256").update(surfaceContent.trimEnd()).digest("hex").slice(0, 16),
  "面データを更新したらキャッシュキーも更新する");
const surface = JSON.parse(surfaceContent);
const prepared = prepareMriSurfaceContours(data);
const rebuilt = buildPlateDepthSurface(prepared, { maximumDepthGapKm: 50, preserveContourVertices: true });
assert.deepEqual(surface.features.filter(feature => !feature.properties.boundaryReference), rebuilt.features,
  "等深線間の近似面は元データから再生成できる");
const boundaryBands = surface.features.filter(feature => feature.properties.boundaryReference);
assert.deepEqual(boundaryBands.map(feature => feature.properties.region).sort(), ["PAC", "izu3", "kanto", "sw"]);
assert.ok(boundaryBands.every(feature => feature.properties.shallowDepthKm === 0 && feature.properties.deepDepthKm === 10));
const westernBoundary = boundaryBands.find(feature => feature.properties.region === "sw");
assert.ok(westernBoundary.geometry.coordinates.flat(2).some(([longitude, , depth]) => longitude < 133 && depth === 10),
  "西日本の10km等深線まで接続する");
function edgesAtDepth(feature, depth) {
  return feature.geometry.coordinates.flatMap(polygon => {
    const points = polygon[0].slice(0, 3).filter(point => point[2] === depth);
    return points.length === 2 ? [points] : [];
  });
}
function distanceToEdgeKm(point, [a, b]) {
  const scale = Math.cos(point[1] * Math.PI / 180);
  const dx = (b[0] - a[0]) * scale, dy = b[1] - a[1];
  const x = (point[0] - a[0]) * scale, y = point[1] - a[1];
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - t * dx, y - t * dy) * 111.2;
}
const westernSurfaceEdges = surface.features.filter(feature => feature.properties.region === "sw"
  && feature.properties.shallowDepthKm === 10 && !feature.properties.boundaryReference).flatMap(feature => edgesAtDepth(feature, 10));
assert.ok(westernSurfaceEdges.length);
for (const [a, b] of edgesAtDepth(westernBoundary, 10)) {
  const midpoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  assert.ok(Math.min(...westernSurfaceEdges.map(edge => distanceToEdgeKm(midpoint, edge))) < 0.1,
    "南海トラフの接続面と10–20km面の境界に隙間を作らない");
}
const testContours = { features: [{ properties: { region: "test", plate: "test", depthKm: 10 },
  geometry: { type: "LineString", coordinates: [[130, 30.1], [131, 30.1]] } }] };
const testBoundaries = { features: [{ properties: { LABEL: "Convergent Boundary", NAME: "matched" },
  geometry: { type: "LineString", coordinates: [[130, 30], [130.5, 30], [131, 30]] } }] };
assert.ok(buildPlateBoundarySurface(testContours, testBoundaries, { test: ["matched"] }).length);
assert.equal(buildPlateBoundarySurface(testContours, testBoundaries, { test: ["other"] }).length, 0);
assert.equal(buildPlateBoundarySurface(testContours, testBoundaries, { test: ["matched"] }, { maxDistanceKm: 1 }).length, 0);
const outsideBoundary = { features: [{ properties: { region: "test", plate: "test", depthKm: 10 },
  geometry: { type: "LineString", coordinates: [[131.1, 30.1], [131.2, 30.2]] } }] };
assert.equal(buildPlateBoundarySurface(outsideBoundary, testBoundaries, { test: ["matched"] }).length, 0,
  "境界の端点へ複数の等深線点を集中させない");
assert.ok(countPlateDepthSurfaceTriangles(surface) > 1000);
for (const plate of ["太平洋プレート", "フィリピン海プレート"]) {
  assert.ok(surface.features.some(feature => feature.properties.plate === plate));
}
for (const feature of surface.features) {
  const { shallowDepthKm, deepDepthKm } = feature.properties;
  assert.ok(deepDepthKm > shallowDepthKm && deepDepthKm - shallowDepthKm <= 50);
  for (const polygon of feature.geometry.coordinates) {
    for (const [, , depth] of polygon[0]) assert.ok(depth >= shallowDepthKm && depth <= deepDepthKm);
  }
}
console.log("MRI plate contour data tests passed.");
