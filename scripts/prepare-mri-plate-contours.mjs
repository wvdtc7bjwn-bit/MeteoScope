import { coordinateDistanceKm } from "../src/map/plateDepthSurfaceGeometry.js";

// The western 10 km contour ends next to the SW model's 10 km contour.
// Join only the nearby endpoints for surface generation. Keep the published lines unchanged.
export function prepareMriSurfaceContours(collection) {
  const western = collection.features.find(f => f.properties.region === "baba" && f.properties.depthKm === 10);
  const eastern = collection.features.find(f => f.properties.region === "sw" && f.properties.depthKm === 10);
  if (!western || !eastern || western.properties.plate !== eastern.properties.plate
    || western.geometry.type !== "LineString" || eastern.geometry.type !== "LineString") {
    throw new Error("MRI western shallow contour is unavailable");
  }
  const westernLine = [...western.geometry.coordinates];
  const easternLine = [...eastern.geometry.coordinates];
  const candidates = [
    { reverseWest: false, reverseEast: false, distance: coordinateDistanceKm(westernLine.at(-1), easternLine[0]) },
    { reverseWest: false, reverseEast: true, distance: coordinateDistanceKm(westernLine.at(-1), easternLine.at(-1)) },
    { reverseWest: true, reverseEast: false, distance: coordinateDistanceKm(westernLine[0], easternLine[0]) },
    { reverseWest: true, reverseEast: true, distance: coordinateDistanceKm(westernLine[0], easternLine.at(-1)) }
  ].sort((a, b) => a.distance - b.distance);
  const seam = candidates[0];
  if (seam.distance > 8) throw new Error("MRI western shallow contour endpoints are too far apart");
  if (seam.reverseWest) westernLine.reverse();
  if (seam.reverseEast) easternLine.reverse();
  const joined = { ...eastern, geometry: { type: "LineString", coordinates: [...westernLine, ...easternLine] } };
  return { ...collection, features: collection.features.filter(f => f !== western && f !== eastern).concat(joined) };
}
