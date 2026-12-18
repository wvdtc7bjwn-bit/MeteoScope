// Audit the actual encoded municipality rings, including tile clipping.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { baseMapTileManifest as manifest } from "../src/map/data/baseMapTileManifest.js";

function orientation(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function hasProperRingCrossing(rings) {
  const segments = [];
  for (const [ringId, ring] of rings.entries()) {
    const count = ring.length - 1;
    for (let i = 0; i < count; i++) {
      const a = ring[i], b = ring[i + 1];
      if (a.x === b.x && a.y === b.y) continue;
      segments.push({ a, b, ringId, i, count, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x),
        minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y) });
    }
  }
  segments.sort((a, b) => a.minX - b.minX);
  for (let i = 0; i < segments.length; i++) {
    const a = segments[i];
    for (let j = i + 1; j < segments.length && segments[j].minX <= a.maxX; j++) {
      const b = segments[j];
      if (a.maxY < b.minY || b.maxY < a.minY) continue;
      if (a.ringId === b.ringId && (Math.abs(a.i - b.i) === 1 || Math.abs(a.i - b.i) === a.count - 1)) continue;
      if (orientation(a.a, a.b, b.a) * orientation(a.a, a.b, b.b) < 0
        && orientation(b.a, b.b, a.a) * orientation(b.a, b.b, a.b) < 0) return true;
    }
  }
  return false;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (let zoom = 4; zoom <= manifest.maxZoom; zoom++) {
    const codes = new Set();
    for (const key of manifest.tiles.filter(tile => tile.startsWith(`${zoom}/`))) {
      const bytes = await readFile(new URL(`../public/data/base-map-tiles/${manifest.version}/${key}.pbf`, import.meta.url));
      const layer = new VectorTile(new Pbf(bytes)).layers.municipalities;
      if (!layer) continue;
      for (let i = 0; i < layer.length; i++) {
        const feature = layer.feature(i);
        if (feature.type === 3 && hasProperRingCrossing(feature.loadGeometry())) codes.add(feature.properties.code);
      }
    }
    console.log(`z${zoom}: ${codes.size} codes with proper crossings`, [...codes].sort().slice(0, 30));
  }
}
