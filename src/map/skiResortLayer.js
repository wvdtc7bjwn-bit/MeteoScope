import { APP_BASE_URL } from "../config.js";

const SOURCE_ID = "ski-resorts";
const CLUSTER_LAYER = "ski-resort-clusters";
const COUNT_LAYER = "ski-resort-cluster-counts";
const RESORT_LAYER = "ski-resort-markers";
const MARKER_IMAGE = "ski-resort-mountain";
const COLOR = "#17566a";
const JST_MONTH = new Intl.DateTimeFormat("en", { timeZone: "Asia/Tokyo", month: "numeric" });
export const SKI_RESORT_MAX_ZOOM = 14;

export function isSkiResortSeason(date = new Date()) {
  const month = Number(JST_MONTH.format(date));
  return month >= 11 || month <= 5;
}

export function syncSkiResortLayer(map, visible, handlers) {
  if (!map.getSource(SOURCE_ID)) {
    if (visible) addSkiResortLayer(map, handlers);
    return;
  }

  const visibility = visible ? "visible" : "none";
  for (const layer of [CLUSTER_LAYER, COUNT_LAYER, RESORT_LAYER]) {
    if (map.getLayoutProperty(layer, "visibility") !== visibility) {
      map.setLayoutProperty(layer, "visibility", visibility);
    }
  }
}

export function getSkiResortFeatureAt(map, point) {
  if (!map.getLayer(RESORT_LAYER) || map.getLayoutProperty(RESORT_LAYER, "visibility") === "none") return null;
  const candidates = map.queryRenderedFeatures(point, { layers: [RESORT_LAYER, CLUSTER_LAYER] });
  let closest = null;
  let nearestDistance = Infinity;
  for (const feature of candidates) {
    const center = map.project(feature.geometry.coordinates);
    const distance = Math.hypot(center.x - point.x, center.y - point.y);
    if (distance < nearestDistance) {
      closest = feature;
      nearestDistance = distance;
    }
  }
  return closest;
}

function addSkiResortLayer(map, { onSelect, onClusterSelect }) {
  const source = {
    type: "geojson",
    data: `${APP_BASE_URL}data/ski-resorts-japan.geojson`,
    cluster: true,
    clusterRadius: 36,
    clusterMaxZoom: 10
  };
  const clustered = ["has", "point_count"];
  map.addImage(MARKER_IMAGE, createSkiResortMarker(), { pixelRatio: 2 });
  map.addSource(SOURCE_ID, source);
  map.addLayer({
    id: CLUSTER_LAYER,
    type: "circle",
    source: SOURCE_ID,
    filter: clustered,
    paint: {
      "circle-radius": ["step", ["get", "point_count"], 13, 10, 16, 50, 19],
      "circle-color": COLOR,
      "circle-stroke-color": "#f3f7ff",
      "circle-stroke-width": 1.5
    }
  });
  map.addLayer({
    id: COUNT_LAYER,
    type: "symbol",
    source: SOURCE_ID,
    filter: clustered,
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": ["Noto Sans JP"],
      "text-size": 12,
      "text-allow-overlap": true
    },
    paint: { "text-color": "#fff" }
  });
  map.addLayer({
    id: RESORT_LAYER,
    type: "symbol",
    source: SOURCE_ID,
    filter: ["!", clustered],
    layout: {
      "icon-image": MARKER_IMAGE,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.74, 10, 1],
      "icon-allow-overlap": true,
      "text-field": ["step", ["zoom"], "", 11, ["get", "name"]],
      "text-font": ["Noto Sans JP"],
      "text-anchor": "top",
      "text-offset": [0, 1.4],
      "text-size": 12,
      "text-max-width": 12,
      "text-optional": true
    },
    paint: { "text-color": "#fff", "text-halo-color": "#172335", "text-halo-width": 1.5 }
  });

  for (const layer of [CLUSTER_LAYER, RESORT_LAYER]) {
    map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
  }
  let selection = 0;
  map.on("click", async (event) => {
    const request = ++selection;
    const feature = getSkiResortFeatureAt(map, event.point);
    if (!feature) return;
    const coordinates = feature.geometry.coordinates;
    if (feature.layer.id === RESORT_LAYER) {
      onSelect?.({ name: feature.properties.name, coordinates });
      return;
    }

    try {
      const { cluster_id: clusterId, point_count: count } = feature.properties;
      const resorts = await map.getSource(SOURCE_ID).getClusterLeaves(clusterId, count, 0);
      if (request === selection && map.getLayoutProperty(CLUSTER_LAYER, "visibility") !== "none") {
        onClusterSelect(resorts.map((resort) => resort.geometry.coordinates));
      }
    } catch (error) {
      console.warn("[MeteoScope] ski resort cluster unavailable", error);
    }
  });
}

function createSkiResortMarker() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  context.scale(2, 2);
  // A compact circular badge stays legible over both light and dark map tiles.
  context.beginPath();
  context.arc(16, 16, 14, 0, Math.PI * 2);
  context.fillStyle = "#173746";
  context.fill();
  context.beginPath();
  context.arc(16, 15, 13, 0, Math.PI * 2);
  context.fillStyle = COLOR;
  context.fill();
  context.strokeStyle = "#b9e5ee";
  context.lineWidth = 1.5;
  context.stroke();
  context.beginPath();
  context.moveTo(6.5, 21);
  context.lineTo(12.5, 11.5);
  context.lineTo(15.5, 15.5);
  context.lineTo(19.5, 8.5);
  context.lineTo(25.5, 21);
  context.closePath();
  context.fillStyle = "#d3edf2";
  context.fill();
  context.beginPath();
  context.moveTo(16.7, 13.5);
  context.lineTo(19.5, 8.5);
  context.lineTo(22.3, 14.3);
  context.lineTo(19.6, 12.8);
  context.lineTo(18.7, 15);
  context.closePath();
  context.fillStyle = "#ffffff";
  context.fill();
  return context.getImageData(0, 0, 64, 64);
}
