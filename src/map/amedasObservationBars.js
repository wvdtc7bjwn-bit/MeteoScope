import { MercatorCoordinate } from "maplibre-gl";
import { AMEDAS_VALUE_ZOOM } from "./amedasValueMarker.js";

const SOURCE_ID = "amedas-observation-bars";
export const AMEDAS_BAR_LAYER_ID = "amedas-observation-bar";
export const AMEDAS_BAR_LABEL_LAYER_ID = "amedas-observation-bar-label";
const EMPTY_BARS = { type: "FeatureCollection", features: [] };
const REFERENCE_ZOOM = 5;
const REFERENCE_WORLD_SIZE = 512 * 2 ** REFERENCE_ZOOM;
const MAX_BAR_HEIGHT_PIXELS = 100;
const BAR_WIDTH_TOLERANCE_PIXELS = 0.18;
const BAR_PITCH_ENTER = 15;
const BAR_PITCH_LEAVE = 11;
const ZOOM_STOPS = [1.5, 5, 10];

export function supportsAmedasObservationBars(metric) {
  return metric === "precipitation" || metric === "snow";
}

function getBarWidthPixels(zoom, markerScale) {
  // Narrow columns keep neighboring stations distinguishable in the national view.
  return Math.max(1.6, Math.min(6, 2.2 + (zoom - 4) * 0.95)) * markerScale;
}

export function buildAmedasObservationBars(points, zoom, markerScale) {
  return buildPreparedAmedasObservationBars(prepareAmedasObservationBars(points), zoom, markerScale);
}

function prepareAmedasObservationBars(points) {
  const observations = points.filter(({ properties }) =>
    Number.isFinite(properties.amedasBarValue) && properties.amedasBarValue > 0
  );
  if (!observations.length) return [];

  const maximum = observations.reduce((max, point) => Math.max(max, point.properties.amedasBarValue), 0);
  return observations.map(({ geometry, properties }) => {
    const center = MercatorCoordinate.fromLngLat(geometry.coordinates);
    return {
      x: center.x,
      y: center.y,
      stationId: properties.stationId,
      color: properties.color,
      height: (properties.amedasBarValue / maximum) * MAX_BAR_HEIGHT_PIXELS
        / (REFERENCE_WORLD_SIZE * center.meterInMercatorCoordinateUnits())
    };
  });
}

function buildPreparedAmedasObservationBars(observations, zoom, markerScale) {
  if (!observations.length) return EMPTY_BARS;
  const halfWidth = getBarWidthPixels(zoom, markerScale) / (2 * 512 * 2 ** zoom);
  return {
    type: "FeatureCollection",
    features: observations.map(({ x, y, stationId, color, height }) => {
      const ring = [
        [x - halfWidth, y - halfWidth],
        [x - halfWidth, y + halfWidth],
        [x + halfWidth, y + halfWidth],
        [x + halfWidth, y - halfWidth]
      ].map(([vertexX, vertexY]) => new MercatorCoordinate(vertexX, vertexY).toLngLat().toArray());
      ring.push(ring[0]);
      return {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: { stationId, color, height }
      };
    })
  };
}

export function createAmedasObservationBarLayer() {
  let visible = false;
  let renderedPoints;
  let preparedPoints;
  let renderedZoom;
  let renderedMarkerScale;
  let labelMode = "";

  function setup(map, pointSource) {
    map.addSource(SOURCE_ID, { type: "geojson", data: EMPTY_BARS });
    map.addLayer({
      id: AMEDAS_BAR_LAYER_ID,
      type: "fill-extrusion",
      source: SOURCE_ID,
      layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": ["get", "color"],
        "fill-extrusion-height": [
          "interpolate", ["exponential", 0.5], ["zoom"],
          ...ZOOM_STOPS.flatMap((zoom) => [zoom, ["*", ["get", "height"], 2 ** (REFERENCE_ZOOM - zoom)]])
        ],
        "fill-extrusion-height-transition": { duration: 0 },
        "fill-extrusion-opacity": 0.92
      }
    });
    map.addLayer({
      id: AMEDAS_BAR_LABEL_LAYER_ID,
      type: "symbol",
      source: pointSource,
      minzoom: AMEDAS_VALUE_ZOOM,
      filter: ["has", "amedasBarValue"],
      layout: {
        visibility: "none",
        "text-font": ["Noto Sans JP"],
        "text-size": 11,
        "text-anchor": "top",
        "text-offset": [0, 0.6],
        "symbol-sort-key": ["-", 0, ["get", "amedasBarValue"]]
      },
      paint: {
        "text-color": "#f8fbff",
        "text-halo-color": "rgba(5, 9, 20, 0.9)",
        "text-halo-width": 1.6
      }
    });
  }

  function sync(map, points, { eligible, stationNames, stationValues, markerScale, settleWidth = true }) {
    const source = map.getSource(SOURCE_ID);
    if (!source) return false;
    const showBars = eligible && points.length > 0
      && map.getPitch() >= (visible ? BAR_PITCH_LEAVE : BAR_PITCH_ENTER);
    if (showBars) {
      const zoom = map.getZoom();
      // MapLibre scales the current footprint between updates. Correct it once
      // the difference is large enough to see, then settle at the final zoom.
      const widthChanged = () => {
        const projectedWidth = getBarWidthPixels(renderedZoom, markerScale) * 2 ** (zoom - renderedZoom);
        return Math.abs(projectedWidth - getBarWidthPixels(zoom, markerScale)) >= BAR_WIDTH_TOLERANCE_PIXELS;
      };
      if (points !== renderedPoints || markerScale !== renderedMarkerScale
        || (zoom !== renderedZoom && (settleWidth || widthChanged()))) {
        if (points !== renderedPoints) preparedPoints = prepareAmedasObservationBars(points);
        source.setData(buildPreparedAmedasObservationBars(preparedPoints, zoom, markerScale));
        renderedPoints = points;
        renderedZoom = zoom;
        renderedMarkerScale = markerScale;
      }
    }
    if (visible !== showBars) {
      visible = showBars;
      map.setLayoutProperty(AMEDAS_BAR_LAYER_ID, "visibility", visible ? "visible" : "none");
    }
    const nextLabelMode = visible ? `${stationValues ? "values" : ""}${stationNames ? "names" : ""}` : "";
    if (labelMode !== nextLabelMode) {
      labelMode = nextLabelMode;
      if (labelMode) {
        const value = ["concat", ["get", "amedasValueLabel"], " ", ["get", "amedasBarUnit"]];
        const label = ["get", "label"];
        map.setLayoutProperty(AMEDAS_BAR_LABEL_LAYER_ID, "text-field", stationValues
          ? (stationNames ? ["concat", value, "\n", label] : value)
          : label);
      }
      map.setLayoutProperty(AMEDAS_BAR_LABEL_LAYER_ID, "visibility", labelMode ? "visible" : "none");
    }
    return visible;
  }

  return { setup, sync };
}
