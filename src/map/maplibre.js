import * as maplibregl from "maplibre-gl";
// Preserve MapLibre's prebundled worker. Rebundling it as a Vite worker can
// introduce invalid references in production builds.
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

// MapLibre's default worker URL is relative to its own unbundled module.
maplibregl.setWorkerUrl(mapWorkerUrl);

export default maplibregl;
