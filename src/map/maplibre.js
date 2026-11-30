import * as maplibregl from "maplibre-gl";
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// MapLibre's default worker URL is relative to its own unbundled module.
maplibregl.setWorkerUrl(mapWorkerUrl);

export default maplibregl;
