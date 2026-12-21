import { coordinateDistanceKm } from "./plateDepthSurfaceGeometry.js";

// Boundary segments are used as a 0 km display reference for shallow contours.
// Only explicitly matched boundaries are eligible for each region.
export function buildPlateBoundarySurface(contours, boundaries, boundaryNamesByRegion, { maxDistanceKm = 120 } = {}) {
  const segments = (boundaries?.features ?? []).flatMap(feature => {
    const { LABEL: label, NAME: name } = feature.properties ?? {};
    // USGS marks parts of the Sagami boundary as Other. Only use that named
    // boundary when the caller explicitly selects it, and never transform lines.
    if (label !== "Convergent Boundary" && !(label === "Other" && name === "North American:Philippine")) return [];
    const geometry = feature.geometry;
    const lines = geometry?.type === "LineString" ? [geometry.coordinates]
      : geometry?.type === "MultiLineString" ? geometry.coordinates : [];
    return lines.filter(line => line.length >= 2).map(line => ({ name, line: [...line] }));
  });
  joinAdjacentBoundarySegments(segments);
  const features = [];
  for (const contour of contours?.features ?? []) {
    const { region, plate, depthKm } = contour.properties ?? {};
    const names = boundaryNamesByRegion[region];
    if (!names || depthKm !== 10) continue;
    const geometry = contour.geometry;
    const lines = geometry?.type === "LineString" ? [geometry.coordinates]
      : geometry?.type === "MultiLineString" ? geometry.coordinates : [];
    const eligible = segments.filter(segment => names.includes(segment.name));
    const triangles = [];
    for (const line of lines) {
      const projections = line.map(point => nearestBoundaryPoint(point, eligible, maxDistanceKm));
      for (let index = 1; index < line.length; index++) {
        const a = projections[index - 1], b = projections[index];
        if (!a || !b || a.segment !== b.segment) continue;
        const path = boundaryPath(a, b);
        const pathLength = path.slice(1).reduce((sum, point, i) => sum + coordinateDistanceKm(path[i], point), 0);
        const shallowLength = coordinateDistanceKm(line[index - 1], line[index]);
        if (pathLength < Math.max(0.1, shallowLength * 0.1) || pathLength > shallowLength * 3 + 20) continue;
        const shallowA = [...line[index - 1].slice(0, 2), depthKm];
        const shallowB = [...line[index].slice(0, 2), depthKm];
        const zero = point => [point[0], point[1], 0];
        addTriangle(triangles, [shallowA, shallowB, zero(path.at(-1))]);
        for (let i = path.length - 1; i > 0; i--) {
          addTriangle(triangles, [shallowA, zero(path[i]), zero(path[i - 1])]);
        }
      }
    }
    if (triangles.length) features.push({
      type: "Feature",
      properties: { region, plate, depthKm: depthKm / 2, shallowDepthKm: 0, deepDepthKm: depthKm,
        triangleCount: triangles.length, approximate: true, boundaryReference: true },
      geometry: { type: "MultiPolygon", coordinates: triangles.map(triangle => [[...triangle, triangle[0]]]) }
    });
  }
  return features;
}

function joinAdjacentBoundarySegments(segments) {
  for (let index = 0; index < segments.length; index++) {
    const current = segments[index];
    for (let otherIndex = index + 1; otherIndex < segments.length;) {
      const other = segments[otherIndex];
      if (current.name !== other.name) { otherIndex++; continue; }
      const ends = [
        [current.line.at(-1), other.line[0], false, false],
        [current.line.at(-1), other.line.at(-1), false, true],
        [current.line[0], other.line.at(-1), true, false],
        [current.line[0], other.line[0], true, true]
      ];
      const match = ends.find(([a, b]) => coordinateDistanceKm(a, b) < 0.05);
      if (!match) { otherIndex++; continue; }
      const [, , prepend, reverse] = match;
      const line = reverse ? [...other.line].reverse() : other.line;
      if (prepend) current.line.unshift(...line.slice(0, -1));
      else current.line.push(...line.slice(1));
      segments.splice(otherIndex, 1);
      otherIndex = index + 1;
    }
  }
}

function nearestBoundaryPoint(point, segments, maxDistanceKm) {
  let best = null, distance = maxDistanceKm;
  const scale = Math.cos(point[1] * Math.PI / 180);
  for (const segment of segments) {
    for (let index = 0; index < segment.line.length - 1; index++) {
      const a = segment.line[index], b = segment.line[index + 1];
      const dx = (b[0] - a[0]) * scale, dy = b[1] - a[1];
      const px = (point[0] - a[0]) * scale, py = point[1] - a[1];
      const rawT = (px * dx + py * dy) / (dx * dx + dy * dy || 1);
      if ((index === 0 && rawT < 0) || (index === segment.line.length - 2 && rawT > 1)) continue;
      const t = Math.max(0, Math.min(1, rawT));
      const projected = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const candidateDistance = coordinateDistanceKm(point, projected);
      if (candidateDistance < distance) {
        distance = candidateDistance;
        best = { segment, index, t, point: projected };
      }
    }
  }
  return best;
}

function boundaryPath(a, b) {
  if (a.index + a.t > b.index + b.t) return boundaryPath(b, a).reverse();
  const path = [a.point];
  for (let index = a.index + 1; index <= b.index; index++) path.push(a.segment.line[index]);
  path.push(b.point);
  return path;
}

function addTriangle(triangles, triangle) {
  const [a, b, c] = triangle;
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-10) return;
  triangles.push(triangle.map(([lng, lat, depth]) => [Number(lng.toFixed(5)), Number(lat.toFixed(5)), depth]));
}
