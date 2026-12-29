import { normalizeCustomization, cameraDuration } from "../preferences/customization.js";
import { createMapInformationController } from "./mapInformation.js";
import { getCommunityReportDisplayPosition } from "./communityReportPosition.js";
import { LIGHTNING_RADAR_ZOOM_LEVELS, RAIN_RADAR_ZOOM_LEVELS } from "./radarRasterLevels.js";
import { createRadarFrameRenderer } from "./radarFrameRenderer.js";
import { getSnowOverviewUrl, registerSnowDepthOverview } from "./snowDepthOverview.js";
import { AMEDAS_DOT_LAYER_ID, AMEDAS_MORPH_LAYER_ID, AMEDAS_DOT_RADIUS, AMEDAS_MARKER_OUTLINE_COLOR, AMEDAS_MARKER_OUTLINE_WIDTH, createAmedasWindArrowImage, getAmedasValueMarkerId, setupAmedasValueMarkerImages, syncAmedasValueMarkerVisibility, isAmedasMarkerLayerActive } from "./amedasValueMarker.js";
import { AMEDAS_BAR_LABEL_LAYER_ID, AMEDAS_BAR_LAYER_ID, createAmedasObservationBarLayer, supportsAmedasObservationBars } from "./amedasObservationBars.js";
import { getObservationColorScheme } from "../preferences/observationColors.js";
import { getSkiResortFeatureAt, SKI_RESORT_MAX_ZOOM, syncSkiResortLayer } from "./skiResortLayer.js";
import { HIMAWARI_AREAS, HIMAWARI_SUBSATELLITE_POINT } from "../jma/himawariSatellite.js";
import { getHimawariGlobeTileUrl, HIMAWARI_TILE_SIZE, registerHimawariGlobeTileProtocol } from "./himawariGlobeTiles.js";
import { createHimawariSky } from "./himawariSky.js";
import { calculateFocusPadding, calculateJapanOverviewPadding, createViewportFocus } from "./focusViewport.js";
import { HYPOCENTER_CROSS_IMAGE, HYPOCENTER_UNCERTAIN_IMAGE, setupHypocenterMarkerImages } from "./hypocenterMarker.js";
import { findMapPopupPosition } from "./mapPopupPosition.js";
import { buildEarthquakeMapCard } from "./mapDetailCard.js";
import { fitSingleLineText } from "../ui/fitSingleLineText.js";
import { addTsunamiObservationBarLayer, setupTsunamiObservationBarImages, TSUNAMI_OBSERVATION_BAR_LAYER_ID } from "./tsunamiObservationBars.js";
import { createEarthquakeCoordinateRange } from "../earthquake/coordinateRange.js";
import { VECTOR_BASE_MAP_ENABLED, registerBaseMapProtocol, createMunicipalitySource, baseMapSourceLayer, getCoarsestRenderedTileZoom, municipalityStateTarget, versionMapGeometryUrl } from "./baseMapTiles.js";
import { hasReadyMapGeometry, waitForInitialMapGeometry } from "./initialMapReadiness.js";
import { JAPAN_TERRAIN_BOUNDS, getGlobalTerrainPaint, getTerrainBoundaryPaint, getTerrainRasterTone, registerTerrainTileProtocol, terrainTileTemplate } from "./terrainTiles.js";
import { normalizeTerrainCoverage, normalizeTerrainLayerColorMode } from "../preferences/mapPreferences.js";
import { createSimulationMapOverlay } from "./simulationOverlay.js";
import { createSimulationWaveCanvas } from "./simulationWaveCanvas.js";
import { formatWorldEarthquakeDepth, getNextWorldEarthquakeColorChange, getWorldEarthquakePlace, isRecentWorldEarthquake, WORLD_EARTHQUAKE_MARKER_COLOR, WORLD_EARTHQUAKE_RECENT_COLOR, WORLD_EARTHQUAKE_SELECTED_COLOR } from "../earthquake/worldEarthquakes.js";
import { syncTsunamiInundationLayer } from "./tsunamiInundationLayer.js";
import { EARTHQUAKE_STATION_INTENSITY_MARKER_IMAGE_ID } from "./earthquakeMarkerIds.js";
import { exposedWavefrontArcs } from "../simulation/wavefrontGeometry.js";
export const TSUNAMI_DEFAULT_PITCH = 30;
import {
  formatTyphoonForecastCenter,
  buildTyphoonPopup,
  buildTyphoonForecastCirclePopup,
  createTyphoonCircleFeature,
  createTyphoonStormWarningFeatures,
  hasStormWarningCircleGroups,
  createTyphoonStormWarningShapeFeatures,
  createTyphoonForecastAreaFeatures,
  createTyphoonRadiusFeatures,
  createTyphoonForecastLabelFeature,
  createTyphoonCenterXFeatures,
  closeLine,
  hasCircleSet
} from "./typhoonFeatures.js";
import { escapeHtml as escapeHTML, escapeHtmlString as escapePopup } from "../utils/html.js";
import maplibregl from "./maplibre.js";
import { getCurrentLanguage, localizeText } from "../ui/locale.js";
import "maplibre-gl/dist/maplibre-gl.css";
import { createWorldSource, registerWorldTileProtocol } from "./worldTiles.js";
import {
  AMEDAS_METRICS,
  APP_BASE_URL,
  EARTHQUAKE_INTENSITY_LEVELS,
  DEFAULT_VIEW,
  JAPAN_OVERVIEW_BOUNDS,
  getAmedasObservationColor,
  getEarthquakeIntensityColor,
  getEarthquakeIntensityLabel,
  getEarthquakeIntensityRank,
  formatEarthquakeIntensityMarkerText,
  getEarthquakeIntensityMarkerTextColor,
  JMA_ENDPOINTS,
  KIKIKURU_ELEMENTS,
  MAP_DATA_ENDPOINTS
} from "../config.js";
import {
  formatEarthquakeDepthText,
  formatEarthquakeHypocenterText,
  getEarthquakeUnknownText,
  isDistantEarthquakeReport
} from "../earthquakeFormat.js";
import {
  areWarningLevelsEqual,
  buildWarningCodeExpression,
  buildWarningLevelMap,
  planWarningFeatureStateChanges,
  runWarningFeatureStateOperations
} from "./warningFeatureState.js";
import { createHypocenter3DLayer } from "./hypocenter3DLayer.js";
import { createPlateDepth3DLayer } from "./plateDepth3DLayer.js";
import { createPlateDepthSurface3DLayer } from "./plateDepthSurface3DLayer.js";
import { getHypocenterDepthColor } from "./hypocenterDepthStyle.js";
import {
  splitLineAtAntimeridian,
  unwrapLineAtAntimeridian,
  unwrapCoordinatesForBounds,
  unwrapLongitudeNear,
  splitPolygonRingAtAntimeridian
} from "./geoLine.js";
import {
  formatCommunityReportTime,
  formatDistributionOriginTime
} from "./dateFormatters.js";
import { getVolcanoLevelColor, VOLCANO_UNKNOWN_LEVEL_COLOR } from "../volcanoLevels.js";
import {
  getAvailableVolcanoAshForecasts,
  getHighestPriorityVolcanoReport
} from "../jma/volcanoXml.js";
import {
  getHypocenterMarkerRadius,
  groupHypocenterItemsByCoordinate,
  normalizeHypocenterMagnitude
} from "../domain/hypocenterDistribution.js";
import { formatCommunityReportTemperature } from "../domain/communityReportFormatting.js";
import { getCommunityReportAvatarURL } from "../domain/communityReportClient.js";
import { getRecoloredEstimatedIntensityImageData } from "../jma/estimatedIntensity.js";
import {
  getVolcanoAshfallLevel,
  getVolcanoAshfallAreasForDisplay,
  VOLCANO_SMALL_CINDERS_STYLE
} from "../volcanoAshfall.js";
import {
  destinationPoint
} from "../typhoonGeometry.js";
import { getEarlyWarningColor, getWarningColor, WARNING_EMERGENCY_HATCH_COLOR } from "../warningMapColors.js";
import { mergeRiverFloodWarningsIntoGroups } from "../warningRiverMerge.js";
import {
  buildEewForecastAreaFeatureCollection,
  createEewForecastAreaSignature
} from "../eew/eewForecastAreas.js";

const MODE_CLASS = {
  radar: "mode-radar",
  amedas: "mode-amedas",
  warnings: "mode-warnings",
  typhoon: "mode-typhoon",
  earthquake: "mode-earthquake"
};

const SAMPLE_SOURCE_ID = "weather-samples";
const EARTHQUAKE_SHAPE_SOURCE_ID = "earthquake-shapes";
const TSUNAMI_COAST_LINE_LAYER_ID = "sample-tsunami-area-line";
const EARTHQUAKE_SHAPE_LAYERS = new Set(["earthquake-coordinate-range", "sample-fill", "sample-tsunami-area-fill", "sample-line", TSUNAMI_COAST_LINE_LAYER_ID, "sample-line-dashed"]);
const earthquakeCollectionPartsCache = new WeakMap();
const EMPTY_HYPOCENTER_ITEMS = Object.freeze([]);

function splitEarthquakeCollection(collection) {
  let parts = earthquakeCollectionPartsCache.get(collection);
  if (!parts) {
    const points = [], shapes = [];
    for (const feature of collection.features) {
      (feature.geometry?.type === "Point" ? points : shapes).push(feature);
    }
    parts = {
      points: { type: "FeatureCollection", features: points },
      shapes: { type: "FeatureCollection", features: shapes }
    };
    earthquakeCollectionPartsCache.set(collection, parts);
  }
  return parts;
}
const HYPOCENTER_AREA_SOURCE_ID = "hypocenter-area-selection";
const HYPOCENTER_AREA_FILL_LAYER_ID = "hypocenter-area-selection-fill";
const HYPOCENTER_AREA_LINE_LAYER_ID = "hypocenter-area-selection-line";
const EEW_SOURCE_ID = "wolfx-emergency-earthquake-warning";
const EEW_AREA_SOURCE_ID = "wolfx-eew-forecast-areas";
const OBSERVED_BULLETIN_SOURCE = "observed-earthquake-bulletin";
const OBSERVED_BULLETIN_LAYERS = ["observed-bulletin-fill", "observed-bulletin-line", "observed-bulletin-label"];
const EEW_AREA_FILL_LAYER_ID = "eew-forecast-area-fill";
const EEW_AREA_LINE_LAYER_ID = "eew-forecast-area-line";
const EEW_LAYER_IDS = [EEW_AREA_FILL_LAYER_ID, EEW_AREA_LINE_LAYER_ID, "eew-wave-fill", "eew-wave-line", "eew-hypocenter-cross"];
const EEW_P_WAVE_COLOR = "#1769c2";
const EEW_S_WAVE_COLOR = "#ff6a3d";
const EEW_HYPOCENTER_BLINK_INTERVAL_MS = 1800;
const EEW_HYPOCENTER_DIMMED_OPACITY = 0.24;
const HYPOCENTER_CROSS_ICON_SIZE = [
  "interpolate",
  ["linear"],
  ["zoom"],
  4,
  0.75,
  8,
  1.06,
  10,
  1.31
];
let jma2001WaveDistanceCalculator = null;
let jma2001WaveDistanceLoadPromise = null;
const TSUNAMI_POINT_LAYER_ID = "sample-tsunami-point";
const TSUNAMI_MISSING_LAYER_ID = "sample-tsunami-missing";
const TIDE_STATION_HIT_LAYER_ID = "sample-tide-station-hit";
const WORLD_EARTHQUAKE_SELECTION_LAYER_ID = "sample-world-earthquake-selection";
const TSUNAMI_OBSERVATION_LAYERS = [TSUNAMI_POINT_LAYER_ID, TSUNAMI_MISSING_LAYER_ID, TSUNAMI_OBSERVATION_BAR_LAYER_ID];
const COASTAL_OBSERVATION_LAYERS = [TIDE_STATION_HIT_LAYER_ID, ...TSUNAMI_OBSERVATION_LAYERS];
const SAMPLE_LAYERS = ["earthquake-coordinate-range", "sample-fill", "sample-tsunami-area-fill", "sample-line", TSUNAMI_COAST_LINE_LAYER_ID, "sample-line-dashed", "sample-circle", WORLD_EARTHQUAKE_SELECTION_LAYER_ID, ...COASTAL_OBSERVATION_LAYERS, "hypocenter-distribution-count", "earthquake-area-intensity-marker", "earthquake-station-intensity-marker", "sample-wind-arrow", "sample-cross", "sample-volcano-selection", "sample-volcano-hit", "sample-volcano", "sample-volcano-label"];
const AMEDAS_INTERACTIVE_LAYERS = ["sample-circle", "sample-wind-arrow", AMEDAS_DOT_LAYER_ID, AMEDAS_MORPH_LAYER_ID, "sample-amedas-value", "sample-label", AMEDAS_BAR_LAYER_ID, AMEDAS_BAR_LABEL_LAYER_ID];
const AMEDAS_VALUE_FILTER = ["all",
  ["==", ["geometry-type"], "Point"],
  ["==", ["get", "markerType"], "amedas"],
  ["has", "amedasValueLabel"]
];
const AMEDAS_OBSERVATION_ELEMENT_INDEX = Object.freeze({ precipitation: 1, wind: 3, snow: 5 });
const EARTHQUAKE_INTERACTIVE_LAYERS = [EEW_AREA_FILL_LAYER_ID, "sample-circle", ...COASTAL_OBSERVATION_LAYERS, "sample-cross", "earthquake-station-intensity-marker", "sample-volcano-hit", "sample-fill", "sample-tsunami-area-fill", "sample-line", TSUNAMI_COAST_LINE_LAYER_ID];
// Durations alternate between lit and unlit phases, starting with a long flash.
const TSUNAMI_COAST_BLINK_DURATIONS_MS = [1200, 320, 260, 320, 260, 1200];
const TSUNAMI_COAST_LINE_OPACITY = 0.9;
const EARTHQUAKE_STATION_RADIUS = 10;
const EARTHQUAKE_STATION_STROKE_WIDTH = 1;
const SAMPLE_CIRCLE_BASE_RADIUS = ["coalesce", ["get", "radius"], 8];
const SAMPLE_CIRCLE_RADIUS_EXPRESSION = buildCircleZoomExpression({
  zoomStops: [
    [3, 0.34, 0.3],
    [5, 0.5, 0.42],
    [7, 0.78, 0.65],
    [9, 1.2, 0.85],
    [10, 1.38, 1],
    [12, 1.55, 1]
  ],
  fallbackValue: SAMPLE_CIRCLE_BASE_RADIUS,
  createValue: (scale) => ["*", SAMPLE_CIRCLE_BASE_RADIUS, scale]
});
const SAMPLE_CIRCLE_STROKE_WIDTH_EXPRESSION = buildCircleZoomExpression({
  zoomStops: [
    [3, 0.9, 0.6],
    [5, 1.2, 0.8],
    [7, 1.6, 1.2],
    [9, 1.9, 1.7],
    [10, 2.2, 2]
  ],
  fallbackValue: 2,
  createValue: (width) => width,
  overrideProperty: "strokeWidth"
});
const TYPHOON_SOURCE_ID = "jma-typhoon";
const TYPHOON_LAYERS = [
  "typhoon-wind-area-fill",
  "typhoon-wind-area-line",
  "typhoon-forecast-area-fill",
  "typhoon-forecast-circle-fill",
  "typhoon-forecast-area",
  "typhoon-warning-area-fill",
  "typhoon-warning-area",
  "typhoon-forecast-circle",
  "layer-typhoon-past-track",
  "typhoon-forecast-route",
  "typhoon-center-x",
  "typhoon-forecast-label",
  "typhoon-label"
];
const TYPHOON_FORECAST_INFO_LAYERS = [
  "typhoon-forecast-circle-fill",
  "typhoon-forecast-circle",
  "typhoon-forecast-label"
];
const WIND_ARROW_IMAGE_ID = "amedas-wind-arrow";
const VOLCANO_MARKER_IMAGE_ID = "volcano-filled-triangle";
const EARTHQUAKE_AREA_INTENSITY_MARKER_IMAGE_PREFIX = "earthquake-area-intensity-square";
const EARTHQUAKE_INTENSITY_MARKER_BODY_PX = 52;
const EARTHQUAKE_INTENSITY_MARKER_STROKE_PX = 3;
const RADAR_SOURCE_PREFIX = "jma-nowcast-radar-z";
const RADAR_LAYER_PREFIX = "jma-nowcast-radar-z";
const LIGHTNING_SOURCE_PREFIX = "jma-nowcast-lightning-z";
const LIGHTNING_LAYER_PREFIX = "jma-nowcast-lightning-z";
const LIGHTNING_OBSERVATION_SOURCE_ID = "jma-lightning-observations";
const LIGHTNING_OBSERVATION_LAYER_IDS = [
  "lightning-observation-ground",
  "lightning-observation-cloud"
];
const ESTIMATED_INTENSITY_SOURCE_PREFIX = "jma-estimated-intensity-source";
const ESTIMATED_INTENSITY_LAYER_PREFIX = "jma-estimated-intensity-layer";
const ESTIMATED_INTENSITY_PROTOCOL = "meteoscope-estimated-intensity";
const estimatedIntensityImageDataByKey = new Map();
let estimatedIntensityProtocolRegistered = false;
const estimatedIntensityLayerStateByMap = new WeakMap();
const lightningObservationUrlByMap = new WeakMap();
const WEATHER_CHART_LINE_SOURCE_ID = "jma-weather-chart-lines";
const WEATHER_CHART_POINT_SOURCE_ID = "jma-weather-chart-points";
const WEATHER_CHART_LAYERS = [
  "weather-chart-isobar-line",
  "weather-chart-front-line",
  "weather-chart-front-cold-overview-symbol",
  "weather-chart-front-warm-overview-symbol",
  "weather-chart-front-occluded-overview-symbol",
  "weather-chart-front-cold-symbol",
  "weather-chart-front-warm-symbol",
  "weather-chart-front-stationary-cold-symbol",
  "weather-chart-front-stationary-warm-symbol",
  "weather-chart-front-occluded-symbol",
  "weather-chart-pressure-point",
  "weather-chart-isobar-label",
  "weather-chart-pressure-label",
  "weather-chart-pressure-value-label"
];
const WEATHER_CHART_MAX_ZOOM = 6.4;
const WEATHER_CHART_CENTER_DETAIL_ZOOM = 3;
const HIMAWARI_SATELLITE_SOURCE_ID = "jma-himawari-satellite";
const HIMAWARI_SATELLITE_LAYER_ID = "jma-himawari-satellite-raster";
const HIMAWARI_MIN_TILE_ZOOM = 3;
// MapLibre 6.22 rejects raster tile sizes below 16 pixels.
const HIMAWARI_GLOBE_TILE_SIZE = 16;
const HIMAWARI_GLOBE_TILE_ZOOM_OFFSET = Math.log2(HIMAWARI_TILE_SIZE / HIMAWARI_GLOBE_TILE_SIZE);
const himawariSatelliteLayerStateByMap = new WeakMap();
const GSI_RELIEF_SOURCE_ID = "gsi-relief";
const GSI_RELIEF_OVERVIEW_SOURCE_ID = "gsi-relief-overview";
const GSI_HILLSHADE_SOURCE_ID = "gsi-hillshade";
const GSI_RELIEF_LAYER_ID = "gsi-relief-raster";
const GSI_RELIEF_OVERVIEW_LAYER_ID = "gsi-relief-overview-raster";
const GSI_HILLSHADE_LAYER_ID = "gsi-hillshade-raster";
const GSI_EARTH_HILLSHADE_SOURCE_ID = "gsi-earth-hillshade";
const GSI_EARTH_HILLSHADE_LAYER_ID = "gsi-earth-hillshade-raster";
const RELIEF_LAYER_IDS = [GSI_RELIEF_LAYER_ID, GSI_RELIEF_OVERVIEW_LAYER_ID];
const TERRAIN_LAYER_IDS = [...RELIEF_LAYER_IDS, GSI_HILLSHADE_LAYER_ID, GSI_EARTH_HILLSHADE_LAYER_ID];
const DEFAULT_TERRAIN_OPACITY = 0.48;
const LIGHTNING_MAX_ZOOM = 8.9;
const EARTHQUAKE_MAX_ZOOM = 14;
const WEATHER_FRONT_COLD_IMAGE_ID = "weather-front-cold-tooth";
const WEATHER_FRONT_WARM_IMAGE_ID = "weather-front-warm-semicircle";
const WEATHER_FRONT_OCCLUDED_IMAGE_ID = "weather-front-occluded-pair";
const WEATHER_FRONT_COLD_COLOR = "#315fff";
const WEATHER_FRONT_WARM_COLOR = "#ff3b30";
const WEATHER_FRONT_OCCLUDED_COLOR = "#b579ff";
const WEATHER_FRONT_SYMBOL_ZOOM_STOPS = [[2, 0.43], [4, 0.47], [6, 0.58], [8, 0.72]];
const WEATHER_FRONT_COMPACT_SYMBOL_SIZE = ["interpolate", ["linear"], ["zoom"], 2, 0.25, 3, 0.32, 6, 0.58, 8, 0.72];
const WEATHER_FRONT_DETAIL_FADE_START = 4;
const WEATHER_FRONT_DETAIL_FADE_END = 4.75;
const KIKIKURU_SOURCE_PREFIX = "jma-kikikuru";
const KIKIKURU_LAYER_PREFIX = "jma-kikikuru";
const RIVER_FLOOD_SOURCE_ID = "jma-river-flood";
const RIVER_FLOOD_LINE_LAYER_ID = "jma-river-flood-line";
const RIVER_FLOOD_LAYERS = ["jma-river-flood-casing", RIVER_FLOOD_LINE_LAYER_ID, "jma-river-flood-label"];
const ACTIVE_RIVER_FLOOD = [">=", ["coalesce", ["get", "level"], 0], 2];
const JSHIS_MAJOR_FAULT_SOURCE_ID = "jshis-major-faults";
const JSHIS_MAJOR_FAULT_FILL_LAYER_ID = "jshis-major-fault-fill";
const JSHIS_MAJOR_FAULT_LINE_LAYER_ID = "jshis-major-fault-line";
const JSHIS_FAULT_OVERVIEW_ID = "jshis-major-fault-overview";
const JSHIS_MAJOR_FAULT_INTERACTIVE_LAYERS = [JSHIS_MAJOR_FAULT_FILL_LAYER_ID, JSHIS_MAJOR_FAULT_LINE_LAYER_ID, JSHIS_FAULT_OVERVIEW_ID];
const ACTIVE_FAULT_LAYER_IDS = {
  jshis: JSHIS_MAJOR_FAULT_LINE_LAYER_ID,
  jma: "jma-active-faults",
  gsj: "gsj-active-faults"
};
const PLATE_BOUNDARY_SOURCE_ID = "usgs-tectonic-plate-boundaries";
const PLATE_BOUNDARY_LAYER_IDS = {
  convergent: "usgs-plate-boundary-convergent",
  transform: "usgs-plate-boundary-transform",
  other: "usgs-plate-boundary-other"
};
const PLATE_BOUNDARY_LAYERS = Object.values(PLATE_BOUNDARY_LAYER_IDS);
const PLATE_DEPTH_SOURCE_ID = "usgs-slab2-depth-contours";
const PLATE_DEPTH_LINE_LAYER_ID = "usgs-slab2-depth-contour-line";
const PLATE_DEPTH_LABEL_LAYER_ID = "usgs-slab2-depth-contour-label";
const PLATE_DEPTH_LAYERS = [PLATE_DEPTH_LINE_LAYER_ID, PLATE_DEPTH_LABEL_LAYER_ID];
// Plate geometry remains visible at overview zooms. Labels retain their own threshold.
const PLATE_GEOMETRY_MIN_ZOOM = 0;
const PLATE_DEPTH_COLOR_EXPRESSION = [
  "interpolate", ["linear"], ["to-number", ["get", "depthKm"], 0],
  0, "#ef362b",
  30, "#ffda47",
  100, "#4be05b",
  300, "#45d3ee",
  700, "#1c44d2"
];
// tileSize sets MapLibre's tile selection density. The PNGs keep their
// original pixels and are drawn with nearest-neighbor sampling.
const KIKIKURU_ZOOM_LEVELS = [
  { id: "z4", z: 4, minzoom: 2.5, maxzoom: 3.5, tileSize: 256 },
  { id: "z6", z: 6, minzoom: 3.5, maxzoom: 5.5, tileSize: 128 },
  { id: "z8", z: 8, minzoom: 5.5, maxzoom: 7.5, tileSize: 128 },
  { id: "z10", z: 10, minzoom: 7.5, maxzoom: 22, tileSize: 128 }
];
const RADAR_ZOOM_LEVELS = [
  { id: "z2", z: 2, minzoom: 1, maxzoom: 3 },
  { id: "z4", z: 4, minzoom: 3, maxzoom: 5 },
  { id: "z6", z: 6, minzoom: 5, maxzoom: 7 },
  { id: "z8", z: 8, minzoom: 7, maxzoom: 9 },
  { id: "z10", z: 10, minzoom: 9, maxzoom: 22 }
];
const SNOW_DEPTH_ZOOM_LEVELS = [
  { id: "z4", z: 4, minzoom: 4, maxzoom: 5 },
  { id: "z6", z: 6, minzoom: 5, maxzoom: 7 },
  { id: "z8", z: 8, minzoom: 7, maxzoom: 9 },
  { id: "z10", z: 10, minzoom: 9, maxzoom: 22 }
];
const MUNICIPALITY_SOURCE_ID = "jma-weather-warning-municipalities";
const PREFECTURE_SOURCE_ID = "japan-prefectures";
const CURRENT_LOCATION_SOURCE_ID = "current-location";
const CURRENT_LOCATION_LAYER_IDS = ["current-location-halo", "current-location-dot"];
const CURRENT_LOCATION_PITCH_PAINT = {
  "circle-pitch-alignment": "map",
  "circle-pitch-scale": "map"
};
const COMMUNITY_REPORT_SOURCE_ID = "community-weather-reports";
const COMMUNITY_REPORT_LAYERS = [
  "community-report-cluster",
  "community-report-cluster-count",
  "community-report-point",
  "community-report-seasonal-icon"
];
const MUNICIPALITY_FILL_LAYER_ID = "jma-municipality-fill";
const WARNING_OVERLAY_LAYER_ID = "jma-warning-overlay";
const WARNING_EARLY_OVERLAY_LAYER_ID = "jma-warning-early-overlay";
const WARNING_CLICK_LAYER_ID = "jma-warning-click-target";
const WARNING_HATCH_LAYER_ID = "jma-warning-emergency-hatch";
const MUNICIPALITY_LINE_LAYER_ID = "jma-municipality-line";
const INITIAL_GEOMETRY_LAYER_IDS = [
  "japan-land-underlay",
  MUNICIPALITY_FILL_LAYER_ID,
  MUNICIPALITY_LINE_LAYER_ID,
  "japan-prefecture-line"
];
const INITIAL_GEOMETRY_SOURCE_IDS = [MUNICIPALITY_SOURCE_ID, ...(!VECTOR_BASE_MAP_ENABLED ? [PREFECTURE_SOURCE_ID] : [])];
const WARNING_STATUS_OVERLAY_LAYER_IDS = [WARNING_OVERLAY_LAYER_ID];
const WARNING_EARLY_OVERLAY_LAYER_IDS = [WARNING_EARLY_OVERLAY_LAYER_ID];
const WARNING_OVERLAY_LAYER_IDS = [...WARNING_STATUS_OVERLAY_LAYER_IDS, ...WARNING_EARLY_OVERLAY_LAYER_IDS];
const WARNING_CLICK_LAYER_IDS = [WARNING_CLICK_LAYER_ID];
const WARNING_HATCH_LAYER_IDS = [WARNING_HATCH_LAYER_ID];
const WARNING_HATCH_IMAGE_ID = "jma-warning-emergency-hatch-pattern";
const WARNING_FEATURE_STATE_KEYS = {
  status: "warningStatusLevel",
  early: "warningEarlyLevel"
};
const MAP_THEME_COLORS = {
  dark: {
    background: "#0c1326",
    worldLand: "#252a33",
    worldCountryLine: "#5e6672",
    municipalityFill: "#3c3d40",
    municipalityLine: "#848a94",
    mapBoundaryLine: "#292c30",
    riverFloodLine: "#7998ad",
    hypocenterAreaLine: "#f4f7fb",
    weatherIsobar: "rgba(246, 250, 255, 0.78)",
    weatherIsobarLabel: "rgba(246, 250, 255, 0.86)",
    weatherIsobarHalo: "rgba(5, 9, 20, 0.82)",
    typhoonForecastCircle: "#f8fbff",
    typhoonForecastRoute: "#f8fbff",
    typhoonPastTrack: "#ffffff",
    typhoonCenter: "#f8fbff",
    typhoonLabel: "#f8fbff",
    typhoonLabelHalo: "rgba(5, 9, 20, 0.9)",
    activeFaultFill: "#ff6a3d",
    activeFault: "#ff6a3d",
    plateConvergent: "#ff5a52",
    plateTransform: "#b77aff",
    plateOther: "#41c7b5",
    plateDepthLabelHalo: "rgba(5, 9, 20, 0.9)",
    volcanoLevel1: "#c6d1dc",
    volcanoBaseHalo: "rgba(5, 9, 20, 0.9)",
    volcanoBaseHaloWidth: 1
  },
  light: {
    background: "#e3edf6",
    worldLand: "#cbd6e0",
    worldCountryLine: "#7f8d9b",
    municipalityFill: "#f8fafc",
    municipalityLine: "#788797",
    mapBoundaryLine: "#7d8287",
    riverFloodLine: "#6087a0",
    hypocenterAreaLine: "#23354a",
    weatherIsobar: "rgba(48, 66, 85, 0.82)",
    weatherIsobarLabel: "rgba(37, 55, 74, 0.92)",
    weatherIsobarHalo: "rgba(247, 251, 255, 0.9)",
    typhoonForecastCircle: "#405a74",
    typhoonForecastRoute: "#1678ad",
    typhoonPastTrack: "#56697b",
    typhoonCenter: "#153e5c",
    typhoonLabel: "#193650",
    typhoonLabelHalo: "rgba(248, 252, 255, 0.94)",
    activeFaultFill: "#e24a2d",
    activeFault: "#d83b24",
    plateConvergent: "#c8322b",
    plateTransform: "#7650b5",
    plateOther: "#148b7b",
    plateDepthLabelHalo: "rgba(248, 252, 255, 0.94)",
    volcanoLevel1: "#8fa5b9",
    volcanoBaseHalo: "rgba(255, 255, 255, 0.9)",
    volcanoBaseHaloWidth: 0.75
  }
};

const EMPTY_GEOJSON = { type: "FeatureCollection", features: [] };
const warningFeatureStateCache = new WeakMap();
const kikikuruTileUrlCache = new Map();
const radarOverlayZoomLimitCache = new WeakMap();
const rainRadarRenderers = new WeakMap();
const geoJsonSourceDataCache = new WeakMap();
const amedasFeatureCollectionCache = new WeakMap();

export function createWeatherMap(elementId, options = {}) {
  let customization = normalizeCustomization(options.customization);
  const informationController = createMapInformationController();
  let map = null;
  let showJapanOverview = !options.initialView;
  let japanOverviewLayout = "";
  let simulationCameraInteractionHandler = null;
  const simulationOverlay = createSimulationMapOverlay(
    () => map,
    (coordinates, content) => showMapInfo("simulation", coordinates, content, "simulation"),
    () => hideMapInfo("simulation")
  );
  let pendingRender = null;
  let lastRenderedMode = null;
  let lastRenderedData = null;
  let satelliteGlobePreviousView = null;
  let satelliteGlobeFitZoom = null;
  let basemapTransition = null;
  let initialLocationPrefetch = null;
  const satelliteSky = createHimawariSky(() => map);
  let modeApplyPending = false;
  let activeMode = "radar";
  let earthquakeFaultsSuppressedForTabTransition = false;
  let skiResortsVisible = false;
  let eewMapEvents = [];
  let observedBulletinFeatures = EMPTY_GEOJSON;
  let activeEews = [];
  let eewWavesVisible = false;
  let userCameraRevision = 0;
  let eewMarkerKey = "", eewMarkerCollection = EMPTY_GEOJSON;
  let eewVisibilityKey = "", eewVisibilitySource = null;
  const simulationWaves = createSimulationWaveCanvas(() => map, {
    onCapabilityChange: () => setEmergencyEarthquakeWarnings(eewMapEvents)
  });
  let sampleDataMode = null;
  const amedasBarLayer = createAmedasObservationBarLayer();
  let amedasFeatures = EMPTY_GEOJSON.features;
  let recentEarthquakeCollectionCache = null;
  let worldEarthquakeColorTimer = 0;
  let worldEarthquakeNextColorChange = 0;
  let eewAreaSignature = "";
  let eewAreaLoadGeneration = 0;
  let eewAreaGeometryPromise = null;
  let activeTheme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  let terrainLayerVisible = false;
  let terrainLayerOpacity = DEFAULT_TERRAIN_OPACITY;
  let terrainLayerColorMode = "color";
  let terrainCoverage = "auto";
  let lakeWaterVisible = options.lakesVisible !== false;
  let terrainSyncPending = false;
  let terrainTileLoader = null;
  const tsunamiMotionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let tsunamiCoastAvailable = false;
  let tsunamiCoastBlinkTimer = 0;
  let eewHypocenterBlinkTimer = 0;
  let eewHypocenterBlinkVisible = true;
  let activeFaultVisible = true;
  let tsunamiInundationVisible = false;
  let activeFaultDataSource = "jshis";
  let jshisFaultOverviewRequest = null;
  let jshisFaultOverviewRetryAt = 0;
  let gsjActiveFaultData = EMPTY_GEOJSON;
  let plateBoundaryVisible = true;
  let plateDepthContoursVisible = true;
  let plateDepthSource = "slab2";
  let plateDepthLoadGeneration = 0;
  const plateDepthUrl = () => plateDepthSource === "mri" ? MAP_DATA_ENDPOINTS.mriPlateDepthContours : MAP_DATA_ENDPOINTS.slab2DepthContours;
  let warningAreasByCode = new Map();
  let canLookUpWarningOutlook = false;
  let mapInfoElement = null;
  let mapInfoConnectorElement = null;
  let mapInfoLngLat = null;
  let mapInfoAnchorLngLat = null;
  let mapInfoOwner = null;
  let communityReports = [];
  let communityReportsVisible = false;
  let communityReportDeleteHandler = null;
  let currentLocationVisible = true;
  let hypocenterAreaPolygon = [];
  let hypocenterAreaOverlay = null;
  let hypocenterAreaCleanup = null;
  let hypocenter3DEnabled = false;
  let previousHypocenterCamera = null;
  let previousTsunamiPitch = null;
  let tsunamiTiltApplied = null;
  let plateDepth3DLayerAvailable = false;
  let plateDepthSurface3DLayerAvailable = false;
  let plateDepth3DReady = false;
  let plateDepthSurface3DReady = false;
  let plateDepth3DLoadPromise = null;
  const hypocenter3D = createHypocenter3DLayer(maplibregl, getHypocenterDepthColor);
  const plateDepth3D = createPlateDepth3DLayer(maplibregl, getHypocenterDepthColor);
  const plateDepthSurface3D = createPlateDepthSurface3DLayer(maplibregl, getHypocenterDepthColor);

  const viewportFocus = createViewportFocus({
    padding: getFocusPadding,
    refocus: (coordinates, options) => fitToCoordinates(coordinates, { ...options, duration: 320 })
  });

  let initialMapReady = null;
  function whenReady() { return initialMapReady ?? Promise.resolve(false); }

  function trackInitialGeometry() {
    initialMapReady = waitForInitialMapGeometry(map, {
      sourceIds: INITIAL_GEOMETRY_SOURCE_IDS,
      layerIds: INITIAL_GEOMETRY_LAYER_IDS,
      onState(state) {
        map.getContainer().dataset.initialGeometryState = state;
        performance.mark(`meteoscope:map:${state}`);
      }
    });
    return initialMapReady;
  }

  function retryInitialLoad() {
    const sources = map.getStyle()?.sources;
    for (const id of INITIAL_GEOMETRY_SOURCE_IDS) {
      const definition = sources?.[id];
      if (definition?.type === "vector") map.getSource(id)?.setTiles(definition.tiles);
      if (definition?.type === "geojson") map.getSource(id)?.setData(definition.data);
    }
    return trackInitialGeometry();
  }

  function initialize() {
    performance.mark("meteoscope:map:init");
    const baseMapTiles = registerBaseMapProtocol(maplibregl);
    registerWorldTileProtocol(maplibregl);
    registerHimawariGlobeTileProtocol(maplibregl);
    registerSnowDepthOverview(maplibregl);
    terrainTileLoader = registerTerrainTileProtocol(maplibregl);
    const MapClass = options.MapClass ?? maplibregl.Map;
    map = new MapClass({
      container: elementId,
      center: [DEFAULT_VIEW.center[1], DEFAULT_VIEW.center[0]],
      zoom: DEFAULT_VIEW.zoom,
      ...(options.initialView ?? {}),
      minZoom: DEFAULT_VIEW.minZoom,
      maxZoom: DEFAULT_VIEW.maxZoom,
      renderWorldCopies: true,
      // Retain nearby and adjacent-zoom geometry after a pan or pinch.
      maxTileCacheZoomLevels: 7,
      // Keep relevant coarse tiles that are still loading during a zoom.
      // They can cover the view until the detailed raster tiles arrive.
      cancelPendingTileRequestsWhileZooming: false,
      dragRotate: true,
      pitchWithRotate: false,
      localIdeographFontFamily: '"Noto Sans JP", sans-serif',
      attributionControl: false,
      style: createBaseStyle(activeTheme, lakeWaterVisible)
    });
    fitJapanOverview();
    map.getContainer().dataset.theme = activeTheme;
    map.on("moveend", () => {
      if (!satelliteGlobePreviousView) options.onViewChange?.(getCameraView());
    });
    map.on("move", satelliteSky.render);
    map.on("resize", satelliteSky.render);
    map.on("pitch", syncAmedasCameraPresentation);
    map.on("zoom", syncAmedasCameraPresentation);
    map.on("zoomend", syncAmedasCameraPresentation);
    map.touchZoomRotate.enableRotation();
    map.on("movestart", event => {
      baseMapTiles?.cancelPrefetch();
      terrainTileLoader?.cancelPrefetch();
      if (event.originalEvent) {
        basemapTransition?.abort();
        initialLocationPrefetch?.abort();
        userCameraRevision += 1;
        showJapanOverview = false;
        viewportFocus.clear();
        simulationCameraInteractionHandler?.();
        options.onUserCameraMove?.();
      }
    });
    const cancelPrefetchWhenHidden = () => {
      if (!document.hidden) return;
      baseMapTiles?.cancelPrefetch();
      terrainTileLoader?.cancelPrefetch();
    };
    document.addEventListener("visibilitychange", cancelPrefetchWhenHidden);
    document.addEventListener("visibilitychange", syncTsunamiCoastBlink);
    tsunamiMotionPreference?.addEventListener?.("change", syncTsunamiCoastBlink);
    map.once("remove", () => {
      satelliteSky.destroy();
      initialLocationPrefetch?.abort();
      baseMapTiles?.cancelPrefetch();
      terrainTileLoader?.cancelPrefetch();
      document.removeEventListener("visibilitychange", cancelPrefetchWhenHidden);
      document.removeEventListener("visibilitychange", syncTsunamiCoastBlink);
      tsunamiMotionPreference?.removeEventListener?.("change", syncTsunamiCoastBlink);
      window.clearTimeout(tsunamiCoastBlinkTimer);
    });
    map.on("idle", () => {
      const connection = navigator.connection;
      if (document.hidden || map.isMoving() || connection?.saveData
        || ["slow-2g", "2g"].includes(connection?.effectiveType)) return;
      void baseMapTiles?.prefetch(map.getBounds(), map.getZoom());
      if (terrainLayerVisible) void terrainTileLoader?.prefetch(map.getBounds(), map.getZoom(), terrainCoverage);
    });
    trackInitialGeometry();
    map.on("webglcontextrestored", resize);

    map.on("load", () => {
      setupSampleLayers();
      syncEewForecastAreas({ force: true });
      applyMapTheme(map, activeTheme);
      syncTerrainLayer();
      setMode(activeMode);
      scheduleWorldGeometryLoad();
      if (pendingRender) {
        renderData(pendingRender.mode, pendingRender.data);
        pendingRender = null;
      }
    });
  }

  function setMode(mode) {
    if (mode !== "earthquake") updateTsunamiCameraPitch(false);
    if (mode !== activeMode) viewportFocus.clear();
    earthquakeFaultsSuppressedForTabTransition = mode !== "earthquake";
    if (mode !== "earthquake") simulationOverlay.clear();
    activeMode = mode;
    syncTsunamiCoastBlink();
    if (mode !== "radar" && satelliteGlobePreviousView) {
      setRadarOverlayZoomLimit(map, mode, undefined, skiResortsVisible);
      syncSatelliteGlobe(false);
      updateWeatherChartSatelliteLayer(map, mode);
    } else if (mode !== "earthquake" && !satelliteGlobePreviousView) {
      setWorldEarthquakeMapZoom(false);
    }
    updateTsunamiInundationLayer();
    const container = map?.getContainer();
    if (!container) return;
    hideMapInfo();
    syncSkiResortVisibility();
    Object.values(MODE_CLASS).forEach((className) => container.classList.remove(className));
    container.classList.add(MODE_CLASS[mode] ?? MODE_CLASS.radar);
    if (!map.isStyleLoaded?.()) {
      if (!modeApplyPending) {
        modeApplyPending = true;
        map.once("idle", () => {
          modeApplyPending = false;
          setMode(activeMode);
        });
      }
      return;
    }
    setRadarVisible(map, mode === "radar");
    if (mode !== "radar") {
      setWeatherChartVisible(map, false);
      setRadarOverlayZoomLimit(map, mode, undefined, skiResortsVisible);
    }
    if (mode !== "warnings") {
      setKikikuruVisible(map, false);
    }
    if (mode !== "warnings") updateWarningMunicipalityPaint(map, mode);
    syncPlateDepthContourVisibility();
    syncPlateBoundaryVisibility();
    syncActiveFaultVisibility();
    syncCommunityReportVisibility();
    syncEewVisibility();
    if (activeMode !== "earthquake") updateHypocenter3DPresentation(false);
    if (mode === "typhoon") void ensureWorldGeometryLoaded();
    syncMapInformation();
  }

  function prepareTabModeChange(mode) {
    earthquakeFaultsSuppressedForTabTransition = mode !== "earthquake";
    if (mode === "earthquake") return;
    simulationOverlay.clear();
    hideMapInfo("active-fault");
    syncActiveFaultVisibility();
  }

  function syncSkiResortVisibility() {
    if (map?.getSource(SAMPLE_SOURCE_ID)) {
      syncSkiResortLayer(map, activeMode === "amedas" && skiResortsVisible, {
        onSelect: options.onSkiResortSelect,
        onClusterSelect: (coordinates) => fitToCoordinates(coordinates, { maxZoom: SKI_RESORT_MAX_ZOOM, duration: 500 })
      });
    }
  }

  function setSkiResortsVisible(visible) {
    skiResortsVisible = Boolean(visible);
    syncSkiResortVisibility();
    if (activeMode === "amedas") setRadarOverlayZoomLimit(map, activeMode, undefined, skiResortsVisible);
  }

  function setTerrainLayer({ visible, opacity, colorMode, coverage = terrainCoverage } = {}) {
    terrainLayerVisible = Boolean(visible);
    if (!terrainLayerVisible) terrainTileLoader?.cancelPrefetch();
    terrainLayerOpacity = normalizeTerrainOpacity(opacity);
    terrainLayerColorMode = normalizeTerrainLayerColorMode(colorMode);
    const nextCoverage = normalizeTerrainCoverage(coverage);
    if (nextCoverage !== terrainCoverage) terrainTileLoader?.cancelPrefetch();
    terrainCoverage = nextCoverage;
    syncTerrainLayer();
  }

  function setLakeWaterVisible(visible) {
    lakeWaterVisible = Boolean(visible);
    if (!map?.isStyleLoaded?.()) {
      map?.once("idle", syncLakeWaterVisibility);
      return;
    }
    syncLakeWaterVisibility();
  }

  function syncLakeWaterVisibility() {
    if (!map?.isStyleLoaded?.() || !map.getLayer("japan-lake-fill")) return;
    map.setLayoutProperty("japan-lake-fill", "visibility", lakeWaterVisible ? "visible" : "none");
  }

  function syncTerrainLayer() {
    if (!map) return;
    if (!map.isStyleLoaded?.()) {
      if (!terrainSyncPending) {
        terrainSyncPending = true;
        map.once("idle", () => {
          terrainSyncPending = false;
          syncTerrainLayer();
        });
      }
      return;
    }
    terrainSyncPending = false;
    if (terrainLayerVisible) ensureTerrainLayers();
    const reliefOpacity = terrainLayerOpacity;
    const hillshadeOpacity = Math.min(0.52, terrainLayerOpacity * 0.72);
    TERRAIN_LAYER_IDS.forEach((layerId) => {
      if (!map.getLayer(layerId)) return;
      const selected = layerId === GSI_EARTH_HILLSHADE_LAYER_ID ? terrainCoverage !== "japan" : terrainCoverage !== "global";
      map.setLayoutProperty(layerId, "visibility", terrainLayerVisible && selected ? "visible" : "none");
    });
    // Global mode uses the same raster on both sides of Japan's coast. Keep
    // warning/earthquake fills independent of this neutral basemap surface.
    for (const id of ["japan-land-underlay", MUNICIPALITY_FILL_LAYER_ID]) {
      if (map.getLayer(id)) map.setPaintProperty(id, "fill-opacity", terrainLayerVisible && terrainCoverage === "global" ? 0 : 1);
    }
    if (map.getLayer("japan-prefecture-line")) {
      const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
      Object.entries(getTerrainBoundaryPaint(terrainLayerVisible, activeTheme, colors.mapBoundaryLine)).forEach(([property, value]) => {
        map.setPaintProperty("japan-prefecture-line", property, value);
      });
    }
    RELIEF_LAYER_IDS.forEach(layerId => {
      if (!map.getLayer(layerId)) return;
      map.setPaintProperty(layerId, "raster-opacity", reliefOpacity);
      map.setPaintProperty(layerId, "raster-saturation", terrainLayerColorMode === "grayscale" ? -1 : -0.08);
    });
    const terrainTone = getTerrainRasterTone(activeTheme);
    for (const layerId of [...RELIEF_LAYER_IDS, GSI_HILLSHADE_LAYER_ID]) {
      if (!map.getLayer(layerId)) continue;
      Object.entries(terrainTone).forEach(([property, value]) => map.setPaintProperty(layerId, property, value));
    }
    if (map.getLayer(GSI_HILLSHADE_LAYER_ID)) {
      map.setPaintProperty(GSI_HILLSHADE_LAYER_ID, "raster-opacity", hillshadeOpacity);
    }
    if (map.getLayer(GSI_EARTH_HILLSHADE_LAYER_ID)) {
      Object.entries(getGlobalTerrainPaint(terrainLayerOpacity, activeTheme)).forEach(([property, value]) => {
        map.setPaintProperty(GSI_EARTH_HILLSHADE_LAYER_ID, property, value);
      });
    }
    syncMapInformation();
  }

  function ensureTerrainLayers() {
    if (!map || map.getSource(GSI_RELIEF_SOURCE_ID)) return;
    map.addSource(GSI_EARTH_HILLSHADE_SOURCE_ID, {
      type: "raster", tiles: [terrainTileTemplate("earthhillshade")],
      tileSize: 256, minzoom: 0, maxzoom: 8, attribution: "国土地理院"
    });
    // Japan's opaque base fills mask the global raster. Its existing detailed
    // relief stays above those fills; foreign country borders stay above this.
    map.addLayer({
      id: GSI_EARTH_HILLSHADE_LAYER_ID, type: "raster", source: GSI_EARTH_HILLSHADE_SOURCE_ID,
      layout: { visibility: "visible" },
      paint: getGlobalTerrainPaint(terrainLayerOpacity, activeTheme)
    }, map.getLayer("world-country-line") ? "world-country-line" : MUNICIPALITY_FILL_LAYER_ID);
    // Keep operational overlays and administrative borders readable, but place
    // terrain above the opaque municipality base fills so land relief is visible.
    const beforeLayerId = map.getLayer("japan-lake-fill")
      ? "japan-lake-fill"
      : map.getLayer(WARNING_OVERLAY_LAYER_ID)
      ? WARNING_OVERLAY_LAYER_ID
      : undefined;
    map.addSource(GSI_RELIEF_SOURCE_ID, {
      type: "raster",
      tiles: [terrainTileTemplate("relief")],
      tileSize: 256,
      minzoom: 5,
      maxzoom: 15,
      bounds: JAPAN_TERRAIN_BOUNDS,
      attribution: "国土地理院"
    });
    map.addSource(GSI_HILLSHADE_SOURCE_ID, {
      type: "raster",
      tiles: [terrainTileTemplate("hillshademap")],
      tileSize: 256,
      minzoom: 2,
      maxzoom: 16,
      bounds: JAPAN_TERRAIN_BOUNDS,
      attribution: "国土地理院"
    });
    // GSI relief starts at native z5. Below map zoom 3.5 the normal 256px
    // raster LOD would request z4 and hide it. Keep original z5 PNGs there:
    // tileSize affects LOD selection only; no resampling/re-encoding is done.
    // Limit this overview to Japan rather than requesting z5 for the world.
    map.addSource(GSI_RELIEF_OVERVIEW_SOURCE_ID, {
      type: "raster",
      tiles: [terrainTileTemplate("relief")],
      tileSize: 128,
      minzoom: 5,
      maxzoom: 5,
      bounds: JAPAN_TERRAIN_BOUNDS,
      attribution: "国土地理院"
    });
    RELIEF_LAYER_IDS.forEach(layerId => map.addLayer({
      id: layerId,
      type: "raster",
      source: layerId === GSI_RELIEF_LAYER_ID ? GSI_RELIEF_SOURCE_ID : GSI_RELIEF_OVERVIEW_SOURCE_ID,
      ...(layerId === GSI_RELIEF_LAYER_ID ? { minzoom: 3.5 } : { maxzoom: 3.5 }),
      layout: { visibility: "visible" },
      paint: {
        "raster-opacity": terrainLayerOpacity,
        ...getTerrainRasterTone(activeTheme),
        "raster-saturation": terrainLayerColorMode === "grayscale" ? -1 : -0.08,
        "raster-fade-duration": 0
      }
    }, beforeLayerId));
    map.addLayer({
      id: GSI_HILLSHADE_LAYER_ID,
      type: "raster",
      source: GSI_HILLSHADE_SOURCE_ID,
      layout: { visibility: "visible" },
      paint: {
        "raster-opacity": Math.min(0.52, terrainLayerOpacity * 0.72),
        ...getTerrainRasterTone(activeTheme),
        "raster-fade-duration": 0
      }
    }, beforeLayerId);
  }

  function scheduleWorldGeometryLoad() {
    const run = () => void ensureWorldGeometryLoaded();
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(run, { timeout: 4500 });
    } else {
      window.setTimeout(run, 1800);
    }
  }

  function ensureWorldGeometryLoaded() {
    // The worker starts only after these layers become visible. Keep optional
    // world geometry out of the initial Japanese basemap loading gate.
    for (const id of ["world-land-fill", "world-country-line"]) {
      if (map?.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "visible") {
        map.setLayoutProperty(id, "visibility", "visible");
      }
    }
  }

  function prepareWarningData(data) {
    if (!map?.getSource(MUNICIPALITY_SOURCE_ID) || !data) return;
    // Vector overlays use tile properties directly. There is no feature state
    // to prewarm, and setting it can enqueue thousands of unused updates.
    if (VECTOR_BASE_MAP_ENABLED) return;
    const { visibleChannel } = getWarningFeatureStateCache(map);
    for (const warningView of ["status", "early"]) {
      if (warningView === visibleChannel) continue;
      const areas = getActiveWarningOverlayAreas("warnings", { ...data, activeWarningView: warningView });
      void updateWarningFeatureStates(map, areas, warningView);
    }
  }

  function setTsunamiInundationVisible(visible) {
    tsunamiInundationVisible = Boolean(visible);
    updateTsunamiInundationLayer();
  }

  function updateTsunamiInundationLayer() {
    syncTsunamiInundationLayer(map, activeMode === "earthquake" && tsunamiInundationVisible, HYPOCENTER_AREA_FILL_LAYER_ID);
  }

  function setActiveFaultVisible(visible) {
    activeFaultVisible = Boolean(visible);
    if (!activeFaultVisible) hideMapInfo("active-fault");
    syncActiveFaultVisibility();
  }

  function setActiveFaultDataSource(source) {
    const nextSource = ["gsj", "jma"].includes(source) ? source : "jshis";
    if (activeFaultDataSource === nextSource) {
      syncActiveFaultVisibility();
      return;
    }
    activeFaultDataSource = nextSource;
    hideMapInfo("active-fault");
    syncActiveFaultVisibility();
  }

  function setGsjActiveFaultData(data) {
    gsjActiveFaultData = data?.type === "FeatureCollection" && Array.isArray(data.features)
      ? data
      : EMPTY_GEOJSON;
    const source = map?.getSource(ACTIVE_FAULT_LAYER_IDS.gsj);
    if (source?.setData) source.setData(gsjActiveFaultData);
    syncActiveFaultVisibility();
  }

  function setPlateBoundaryVisible(visible) {
    plateBoundaryVisible = Boolean(visible);
    syncPlateBoundaryVisibility();
  }

  function setPlateDepthContoursVisible(visible) {
    plateDepthContoursVisible = Boolean(visible);
    syncPlateDepthContourVisibility();
  }

  function setPlateDepthSource(source) {
    const next = source === "mri" ? "mri" : "slab2";
    if (next === plateDepthSource) return;
    plateDepthSource = next;
    plateDepthLoadGeneration++;
    plateDepth3DReady = false;
    plateDepthSurface3DReady = false;
    plateDepth3DLoadPromise = null;
    map?.getSource(PLATE_DEPTH_SOURCE_ID)?.setData(plateDepthUrl());
    syncPlateDepthContourVisibility();
  }

  function syncActiveFaultVisibility() {
    if (!map) return;
    const shouldShow = activeMode === "earthquake" && activeFaultVisible && !earthquakeFaultsSuppressedForTabTransition;
    const selectedLayerId = ACTIVE_FAULT_LAYER_IDS[activeFaultDataSource];
    if (shouldShow && map.getSource(SAMPLE_SOURCE_ID)) {
      if (activeFaultDataSource === "jshis") ensureJshisActiveFaultLayers();
      else ensureActiveFaultLayer(selectedLayerId);
    }
    [...JSHIS_MAJOR_FAULT_INTERACTIVE_LAYERS, ACTIVE_FAULT_LAYER_IDS.jma, ACTIVE_FAULT_LAYER_IDS.gsj].forEach((layerId) => {
      if (!map.getLayer(layerId)) return;
      const matches = activeFaultDataSource === "jshis" ? JSHIS_MAJOR_FAULT_INTERACTIVE_LAYERS.includes(layerId) : layerId === selectedLayerId;
      const visibility = shouldShow && matches ? "visible" : "none";
      if (map.getLayoutProperty(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
    if (shouldShow && map.getSource(SAMPLE_SOURCE_ID)) loadJshisFaultOverviewIfNeeded();
  }

  function ensureJshisActiveFaultLayers() {
    if (map.getSource(JSHIS_MAJOR_FAULT_SOURCE_ID)) return;
    const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
    const beforeLayerId = map.getLayer("sample-circle") ? "sample-circle" : undefined;
    const visibility = activeMode === "earthquake"
      && activeFaultVisible
      && activeFaultDataSource === "jshis"
      ? "visible"
      : "none";
    map.addSource(JSHIS_MAJOR_FAULT_SOURCE_ID, {
      type: "vector",
      tiles: [MAP_DATA_ENDPOINTS.jshisMajorFaultTiles],
      minzoom: 4,
      maxzoom: 10
    });
    map.addLayer({
      id: JSHIS_MAJOR_FAULT_FILL_LAYER_ID,
      type: "fill",
      source: JSHIS_MAJOR_FAULT_SOURCE_ID,
      "source-layer": "major_fault",
      minzoom: 4,
      maxzoom: 11,
      layout: { visibility },
      paint: {
        "fill-color": colors.activeFaultFill,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.13, 7, 0.18, 10, 0.24]
      }
    }, beforeLayerId);
    const linePaint = {
      "line-color": colors.activeFault,
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 0, 0.7, 4, 0.72, 7, 0.86, 10, 0.96],
      "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 4, 1.1, 7, 1.8, 10, 3]
    };
    const lineLayout = { visibility, "line-cap": "round", "line-join": "round" };
    map.addLayer({
      id: JSHIS_MAJOR_FAULT_LINE_LAYER_ID,
      type: "line",
      source: JSHIS_MAJOR_FAULT_SOURCE_ID,
      "source-layer": "major_fault",
      minzoom: 4,
      maxzoom: 11,
      layout: lineLayout,
      paint: linePaint
    }, beforeLayerId);
    map.addSource(JSHIS_FAULT_OVERVIEW_ID, { type: "geojson", data: EMPTY_GEOJSON, maxzoom: 4 });
    map.addLayer({
      id: JSHIS_FAULT_OVERVIEW_ID,
      type: "line",
      source: JSHIS_FAULT_OVERVIEW_ID,
      maxzoom: 4,
      layout: lineLayout,
      paint: linePaint
    }, beforeLayerId);
    map.on("zoom", loadJshisFaultOverviewIfNeeded);
    JSHIS_MAJOR_FAULT_INTERACTIVE_LAYERS.forEach((layerId) => {
      map.on("mouseenter", layerId, () => {
        if (activeMode === "earthquake" && activeFaultVisible) map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layerId, () => {
        if (activeMode === "earthquake") map.getCanvas().style.cursor = "";
      });
    });
  }

  function loadJshisFaultOverviewIfNeeded() {
    if (activeMode !== "earthquake" || !activeFaultVisible || activeFaultDataSource !== "jshis"
      || map.getZoom() >= 5 || jshisFaultOverviewRequest || Date.now() < jshisFaultOverviewRetryAt) return;
    jshisFaultOverviewRequest = import("../simulation/activeFaultCatalog.js")
      .then(async ({ loadActiveFaultOverview }) => {
        if (import.meta.env.DEV) {
          const response = await fetch("/api/local-jshis-fault-overview", { cache: "no-store" }).catch(() => null);
          if (response?.ok) return response.json();
        }
        return loadActiveFaultOverview();
      })
      .then((data) => map.getSource(JSHIS_FAULT_OVERVIEW_ID)?.setData(data))
      .catch((error) => {
        jshisFaultOverviewRetryAt = Date.now() + 30_000;
        jshisFaultOverviewRequest = null;
        console.warn("[MeteoScope] J-SHIS fault overview load failed", error);
      });
  }

  function ensureActiveFaultLayer(layerId) {
    if (map.getLayer(layerId)) return;
    const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
    const beforeLayerId = map.getLayer("sample-circle") ? "sample-circle" : undefined;
    const data = layerId === ACTIVE_FAULT_LAYER_IDS.gsj ? gsjActiveFaultData : MAP_DATA_ENDPOINTS.jmaActiveFaults;
    map.addSource(layerId, { type: "geojson", data });
    map.addLayer({
      id: layerId,
      type: "line",
      source: layerId,
      maxzoom: 16,
      layout: { visibility: "visible", "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": colors.activeFault,
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 0, 0.68, 4, 0.76, 8, 0.9, 12, 0.98],
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 4, 1.2, 8, 2.1, 12, 3.4]
      }
    }, beforeLayerId);
    map.on("mouseenter", layerId, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", layerId, () => {
      map.getCanvas().style.cursor = "";
    });
  }

  function syncPlateBoundaryVisibility() {
    if (!map?.getSource(SAMPLE_SOURCE_ID)) return;
    const shouldShow = activeMode === "earthquake" && plateBoundaryVisible;
    if (shouldShow) ensurePlateBoundaryLayers();
    PLATE_BOUNDARY_LAYERS.forEach((layerId) => {
      if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", shouldShow ? "visible" : "none");
    });
  }

  function ensurePlateBoundaryLayers() {
    if (!map || map.getSource(PLATE_BOUNDARY_SOURCE_ID)) return;
    const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
    const beforeLayerId = map.getLayer("sample-circle") ? "sample-circle" : undefined;
    map.addSource(PLATE_BOUNDARY_SOURCE_ID, {
      type: "geojson",
      data: MAP_DATA_ENDPOINTS.tectonicPlateBoundaries
    });
    const definitions = [
      [PLATE_BOUNDARY_LAYER_IDS.convergent, "Convergent Boundary", colors.plateConvergent, null],
      [PLATE_BOUNDARY_LAYER_IDS.transform, "Transform Boundary", colors.plateTransform, [2.5, 1.5]],
      [PLATE_BOUNDARY_LAYER_IDS.other, "Other", colors.plateOther, [1, 1.5]]
    ];
    definitions.forEach(([id, label, color, dashArray]) => {
      map.addLayer({
        id,
        type: "line",
        source: PLATE_BOUNDARY_SOURCE_ID,
        minzoom: PLATE_GEOMETRY_MIN_ZOOM,
        maxzoom: 11,
        filter: ["==", ["get", "LABEL"], label],
        layout: { visibility: activeMode === "earthquake" && plateBoundaryVisible ? "visible" : "none", "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": color,
          "line-opacity": 0.86,
          "line-width": ["interpolate", ["linear"], ["zoom"], 0, 1.1, 3, 1.4, 6, 2.2, 10, 3.4],
          ...(dashArray ? { "line-dasharray": dashArray } : {})
        }
      }, beforeLayerId);
    });
  }

  function syncPlateDepthContourVisibility() {
    if (!map?.getSource(SAMPLE_SOURCE_ID)) return;
    const shouldShow = activeMode === "earthquake" && plateDepthContoursVisible;
    if (shouldShow) ensurePlateDepthContourLayers();
    const wantsSpatialContours = shouldShow && hypocenter3DEnabled;
    if (wantsSpatialContours && !plateDepth3DReady) void ensurePlateDepth3DData();
    const showSpatialContours = wantsSpatialContours
      && plateDepth3DLayerAvailable
      && plateDepth3DReady;
    const showSpatialSurface = showSpatialContours && plateDepthSurface3DLayerAvailable && plateDepthSurface3DReady;
    PLATE_DEPTH_LAYERS.forEach((layerId) => {
      const visibility = shouldShow && !showSpatialContours ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
    plateDepthSurface3D.setEnabled(showSpatialSurface);
    plateDepth3D.setEnabled(showSpatialContours);
  }

  async function ensurePlateDepth3DData() {
    if (plateDepth3DReady || plateDepth3DLoadPromise) return plateDepth3DLoadPromise;
    const generation = plateDepthLoadGeneration;
    const surfaceUrl = plateDepthSource === "mri" ? MAP_DATA_ENDPOINTS.mriPlateDepthSurface : MAP_DATA_ENDPOINTS.slab2Surface;
    const surfaceRequest = fetch(surfaceUrl, { cache: "force-cache" })
      .then(async (response) => {
        if (!response.ok) {
          console.warn(`[MeteoScope] Plate surface request failed: ${response.status}`);
          return null;
        }
        return response.json();
      })
      .catch((error) => {
        console.warn("[MeteoScope] プレート面データを取得できませんでした", error);
        return null;
      });
    plateDepth3DLoadPromise = Promise.all([
      fetch(plateDepthUrl(), { cache: "force-cache" }),
      surfaceRequest
    ])
      .then(async ([contourResponse, surface]) => {
        if (!contourResponse.ok) throw new Error(`Plate contour request failed: ${contourResponse.status}`);
        const contours = await contourResponse.json();
        if (generation !== plateDepthLoadGeneration) return;
        plateDepth3D.setData(contours);
        plateDepth3DReady = true;
        if (surface) {
          plateDepthSurface3D.setData(surface);
          plateDepthSurface3DReady = true;
        }
        syncPlateDepthContourVisibility();
      })
      .catch((error) => {
        if (generation === plateDepthLoadGeneration) plateDepth3DLoadPromise = null;
        console.warn("[MeteoScope] プレート等深線の立体表示を準備できませんでした", error);
      });
    return plateDepth3DLoadPromise;
  }

  function ensurePlateDepthContourLayers() {
    if (!map || map.getSource(PLATE_DEPTH_SOURCE_ID)) return;
    const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
    const beforeLayerId = map.getLayer("sample-circle") ? "sample-circle" : undefined;
    const visibility = activeMode === "earthquake" && plateDepthContoursVisible ? "visible" : "none";
    map.addSource(PLATE_DEPTH_SOURCE_ID, {
      type: "geojson",
      data: plateDepthUrl()
    });
    map.addLayer({
      id: PLATE_DEPTH_LINE_LAYER_ID,
      type: "line",
      source: PLATE_DEPTH_SOURCE_ID,
      minzoom: PLATE_GEOMETRY_MIN_ZOOM,
      maxzoom: 12,
      layout: { visibility, "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": PLATE_DEPTH_COLOR_EXPRESSION,
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 3, 0.58, 6, 0.72, 10, 0.82],
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.65, 3, 0.8, 6, 1.25, 10, 2]
      }
    }, beforeLayerId);
    map.addLayer({
      id: PLATE_DEPTH_LABEL_LAYER_ID,
      type: "symbol",
      source: PLATE_DEPTH_SOURCE_ID,
      minzoom: 5,
      maxzoom: 12,
      layout: {
        visibility,
        "symbol-placement": "line",
        "symbol-spacing": 260,
        "text-field": ["get", "label"],
      "text-font": ["Noto Sans JP"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 9, 9, 11],
        "text-offset": [0, -0.72],
        "text-keep-upright": true,
        "text-allow-overlap": false
      },
      paint: {
        "text-color": PLATE_DEPTH_COLOR_EXPRESSION,
        "text-halo-color": colors.plateDepthLabelHalo,
        "text-halo-width": 1,
        "text-opacity": 0.94
      }
    }, beforeLayerId);
  }

  function scheduleWorldEarthquakeColorChange(nextChange) {
    if (nextChange === worldEarthquakeNextColorChange) return;
    window.clearTimeout(worldEarthquakeColorTimer);
    worldEarthquakeNextColorChange = nextChange;
    if (!nextChange) return;
    worldEarthquakeColorTimer = window.setTimeout(() => {
      worldEarthquakeNextColorChange = 0;
      if (activeMode === "earthquake" && lastRenderedMode === "earthquake" && lastRenderedData?.earthquakeMapView === "world") {
        renderData(lastRenderedMode, lastRenderedData);
      }
    }, Math.min(Math.max(0, nextChange - Date.now()), 2_147_483_647));
  }

  function renderData(mode, data) {
    if (!map || !map.getSource(SAMPLE_SOURCE_ID)) {
      pendingRender = { mode, data };
      return;
    }
    const earthquakeMapView = getEarthquakeMapView(data);
    const recentEarthquakeView = mode === "earthquake" && earthquakeMapView === "recent"
      && data?.earthquakeContentMode !== "volcano";
    const recentEarthquake = recentEarthquakeView ? data?.selectedEarthquake
      ?? data?.earthquakes?.find((item) => String(item.id) === String(data.selectedEarthquakeId ?? ""))
      ?? data?.earthquakes?.[0] : null;
    const worldEarthquakeView = mode === "earthquake" && earthquakeMapView === "world";
    const worldEarthquakeNow = worldEarthquakeView ? Date.now() : 0;
    const nextWorldEarthquakeColorChange = worldEarthquakeView
      ? getNextWorldEarthquakeColorChange(data.worldEarthquakes ?? [], worldEarthquakeNow) : 0;
    scheduleWorldEarthquakeColorChange(nextWorldEarthquakeColorChange);
    const previousView = lastRenderedData && getEarthquakeMapView(lastRenderedData);
    const distributionChanged = previousView === "distribution" && (
      mode !== "earthquake" || earthquakeMapView !== previousView
      || data.distribution !== lastRenderedData.distribution
      || data.distribution3DEnabled !== lastRenderedData.distribution3DEnabled
    );
    const tsunamiViewChanged = (earthquakeMapView === "tsunami" || previousView === "tsunami")
      && (earthquakeMapView !== previousView || data?.tsunami?.earthquakes !== lastRenderedData?.tsunami?.earthquakes);
    if (distributionChanged || tsunamiViewChanged || worldEarthquakeView !== (previousView === "world")) {
      hideMapInfo("earthquake-distribution");
    }
    lastRenderedMode = mode;
    lastRenderedData = data;
    const satellite = data?.weatherChartSatellite;
    setRadarOverlayZoomLimit(map, mode, data, skiResortsVisible);
    syncSatelliteGlobe(
      mode === "radar" && satellite?.enabled && (satellite.area ?? "fd") === "fd",
      worldEarthquakeView || isDistantEarthquakeReport(recentEarthquake)
    );
    const followsEarthquakeFocus = ["recent", "world"].includes(earthquakeMapView)
      || (earthquakeMapView === "history" && data?.historicalEarthquakeDetailVisible === true);
    const leftEarthquakeHistory = previousView === "history" && earthquakeMapView !== "history";
    if (mode !== "earthquake" || !followsEarthquakeFocus || leftEarthquakeHistory
      || data?.earthquakeContentMode === "volcano") viewportFocus.clear();
    if (mode === "earthquake" && data?.historicalEarthquakeDetailVisible === true) {
      hideMapInfo("earthquake-distribution");
    }

    const source = map.getSource(SAMPLE_SOURCE_ID);
    const areaVisible = mode === "earthquake"
      && activeEews.length === 0 && !eewWavesVisible
      && ["distribution", "history"].includes(data?.earthquakeMapView)
      && !(data?.earthquakeMapView === "history" && data?.historicalEarthquakeDetailVisible === true);
    const areaPolygon = data?.earthquakeMapView === "history"
      ? data?.earthquakeArchiveFilters?.areaPolygon : data?.distributionFilters?.areaPolygon;
    if (JSON.stringify(hypocenterAreaPolygon) !== JSON.stringify(areaPolygon ?? [])) {
      setHypocenterAreaSelection(areaPolygon ?? []);
    }
    for (const layerId of [HYPOCENTER_AREA_FILL_LAYER_ID, HYPOCENTER_AREA_LINE_LAYER_ID]) {
      const visibility = areaVisible ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
    let collection = EMPTY_GEOJSON;
    tsunamiCoastAvailable = false;
    if (mode === "earthquake" || mode === "amedas") {
      if (mode === "earthquake" && ["recent", "world", "tsunami"].includes(earthquakeMapView)
        && data?.earthquakeContentMode !== "volcano") {
        const earthquake = recentEarthquake;
        const inputs = worldEarthquakeView
          ? ["world", data.worldEarthquakes, data.selectedWorldEarthquakeId, nextWorldEarthquakeColorChange]
          : earthquakeMapView === "tsunami"
            ? ["tsunami", data.tsunami?.earthquakes, data.tsunami?.mapFeatures]
            : [
              "recent", earthquake?.id, earthquake?.coordinates, earthquake?.coordinateDecimalPlaces, earthquake?.intensityStations,
              earthquake?.intensityAreaFeatures, Boolean(earthquake?.estimatedIntensity?.images?.length),
              data?.estimatedIntensityVisible !== false,
              earthquake ? buildEarthquakePopup(earthquake) : "",
              data.tsunami?.mapFeatures, data.tideStationsVisible,
              data.tideStationsVisible ? data.tideStations : null,
              data.tideStationsVisible ? data.selectedTideStationCode : null
            ];
        if (recentEarthquakeCollectionCache?.inputs.every((value, index) => value === inputs[index])) {
          collection = recentEarthquakeCollectionCache.collection;
        } else {
          collection = createSampleFeatureCollection(mode, data, worldEarthquakeNow);
          recentEarthquakeCollectionCache = { inputs, collection };
        }
      } else {
        collection = createSampleFeatureCollection(mode, data);
      }
      if (mode === "earthquake") {
        const parts = splitEarthquakeCollection(collection);
        tsunamiCoastAvailable = parts.shapes.features.some(({ properties }) => properties?.tsunamiLevel);
        setupTsunamiObservationBarImages(map, data?.tsunami?.mapFeatures ?? []);
        setGeoJsonSourceData(map.getSource(EARTHQUAKE_SHAPE_SOURCE_ID), parts.shapes);
        setGeoJsonSourceData(source, parts.points);
      } else {
        amedasFeatures = collection.features;
        setupAmedasValueMarkerImages(map, collection.features);
        setGeoJsonSourceData(source, collection);
      }
      sampleDataMode = mode;
    }
    syncSampleVisibility();
    const tsunamiCameraActive = mode === "earthquake" && earthquakeMapView === "tsunami"
      && data?.earthquakeContentMode !== "volcano";
    const returningHypocenterCamera = tsunamiCameraActive && hypocenter3DEnabled
      ? previousHypocenterCamera : null;
    if (!tsunamiCameraActive) updateTsunamiCameraPitch(false, null,
      mode === "earthquake" && earthquakeMapView === "distribution" && data?.distribution3DEnabled === true);
    updateHypocenter3D(mode, data);
    if (tsunamiCameraActive) updateTsunamiCameraPitch(true, returningHypocenterCamera);
    const typhoonCollection = updateTyphoonLayers(mode, data);
    updateWarningAreaLookup(mode, data);
    updateRadarLayer(map, mode, data);
    updateSnowDepthOverview(map, mode === "amedas" ? data?.snowDepthTileUrl : null);
    updateNowcastRasterLayer(map, {
      shouldShow: mode === "amedas" && Boolean(data?.snowDepthTileUrl),
      tileUrl: data?.snowDepthTileUrl,
      sourcePrefix: "snow-depth-source-",
      layerPrefix: "snow-depth-layer-",
      opacity: 1,
      zoomLevels: SNOW_DEPTH_ZOOM_LEVELS
    });
    updateWeatherDistributionLayer(map, mode, data);
    updateLightningLayer(map, mode, data);
    updateLightningObservationLayer(map, mode, data);
    updateWeatherChartSatelliteLayer(map, mode, data);
    updateWeatherChartLayer(map, mode, data);
    updateKikikuruLayer(map, mode, data);
    updateEstimatedIntensityLayer(map, mode, data);
    updateRiverFloodLayer(map, mode, data);
    updateWarningMunicipalityPaint(map, mode, data);
  }

  function syncTsunamiCoastBlink() {
    const layerId = TSUNAMI_COAST_LINE_LAYER_ID;
    const layerExists = Boolean(map?.getLayer(layerId));
    const enabled = layerExists && tsunamiCoastAvailable
      && activeMode === "earthquake" && activeMode === sampleDataMode
      && activeEews.length === 0 && !eewWavesVisible
      && !document.hidden && !tsunamiMotionPreference?.matches;
    if (!enabled) {
      if (!tsunamiCoastBlinkTimer) return;
      window.clearTimeout(tsunamiCoastBlinkTimer);
      tsunamiCoastBlinkTimer = 0;
      if (layerExists) map.setPaintProperty(layerId, "line-opacity", TSUNAMI_COAST_LINE_OPACITY);
      return;
    }
    if (tsunamiCoastBlinkTimer) return;

    let phase = 0;
    function showPhase() {
      const opacity = phase % 2 === 0 ? TSUNAMI_COAST_LINE_OPACITY : 0;
      if (map.getLayer(layerId)) map.setPaintProperty(layerId, "line-opacity", opacity);
      tsunamiCoastBlinkTimer = window.setTimeout(() => {
        phase = (phase + 1) % TSUNAMI_COAST_BLINK_DURATIONS_MS.length;
        showPhase();
      }, TSUNAMI_COAST_BLINK_DURATIONS_MS[phase]);
    }
    showPhase();
  }

  function setCurrentLocationVisible(visible) {
    currentLocationVisible = Boolean(visible);
    for (const layerId of CURRENT_LOCATION_LAYER_IDS) {
      if (map?.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", currentLocationVisible ? "visible" : "none");
      }
    }
  }

  function showCurrentLocation(coordinates, accuracy = null) {
    const source = map?.getSource(CURRENT_LOCATION_SOURCE_ID);
    if (!source?.setData || !Array.isArray(coordinates)) return;
    source.setData({
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates
        },
        properties: {
          accuracy: Number.isFinite(accuracy) ? accuracy : null
        }
      }]
    });
  }

  function whenCameraIdle() {
    if (!map?.isMoving()) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        map.off("moveend", finish);
        map.off("remove", finish);
        resolve();
      };
      map.on("moveend", finish);
      map.on("remove", finish);
    });
  }

  function flyToLocation(coordinates, options = {}) {
    if (!map || !Array.isArray(coordinates)) return;
    initialLocationPrefetch?.abort();
    const initialFocus = options.prefetchBasemap && showJapanOverview && !satelliteGlobePreviousView;
    const baseMapTiles = initialFocus ? registerBaseMapProtocol(maplibregl) : null;
    options = { ...options, focusCoordinates: [coordinates] };
    if (options.followViewport) {
      const { pitch, ...focusOptions } = options;
      viewportFocus.remember([coordinates], focusOptions);
    }
    else viewportFocus.clear();
    const minZoom = Number.isFinite(options.minZoom) ? options.minZoom : 8.2;
    const zoom = Number.isFinite(options.zoom) ? options.zoom : Math.max(map.getZoom(), minZoom);
    const defaultDuration = initialFocus ? 1650 : 850;
    const duration = cameraDuration(customization.controls.cameraSpeed,
      Number.isFinite(options.duration) ? options.duration : defaultDuration, window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const fly = (targetZoom = zoom, travelTime = duration, easing = smoothCameraProgress) => {
      showJapanOverview = false;
      map.flyTo({
        center: coordinates,
        zoom: targetZoom,
        ...(Number.isFinite(options.pitch) ? { pitch: options.pitch } : {}),
        duration: travelTime,
        ...(initialFocus ? { easing } : {}),
        padding: 0,
        offset: getFocusOffset(options),
        essential: true
      });
    };
    if (!baseMapTiles) {
      fly();
      return;
    }
    const controller = new AbortController();
    initialLocationPrefetch = controller;
    const container = map.getContainer();
    const offset = getFocusOffset(options);
    const startZoom = map.getZoom();
    const distance = zoom - startZoom;
    const stageCount = Math.max(1, Math.ceil(distance / 2));
    const stages = Array.from({ length: stageCount }, (_, index) => startZoom + distance * (index + 1) / stageCount);
    const finalLevel = Math.floor(zoom);
    const firstDetailLevel = Math.max(Math.floor(startZoom) + 1, finalLevel - 3);
    const levels = Array.from({ length: Math.max(0, finalLevel - firstDetailLevel + 1) }, (_, index) => firstDetailLevel + index);
    const preparation = Promise.all(levels.map(level => baseMapTiles.prefetchVisible(
      getFlatMapFocusBounds(container, coordinates, level, offset), level, controller.signal
    )));
    let timer;
    const readyToStart = duration > 0 ? Promise.race([
      preparation,
      new Promise(resolve => { timer = window.setTimeout(resolve, 180); })
    ]) : Promise.resolve();
    return readyToStart.then(() => {
      window.clearTimeout(timer);
      return flyThroughLoadedBasemap(fly, stages, duration, controller.signal);
    }).finally(() => {
      if (initialLocationPrefetch === controller) initialLocationPrefetch = null;
    });
  }

  async function flyThroughLoadedBasemap(fly, stages, duration, signal) {
    if (signal.aborted) return;

    const waitForPaint = () => waitForInitialMapGeometry(map, {
      sourceIds: INITIAL_GEOMETRY_SOURCE_IDS,
      layerIds: INITIAL_GEOMETRY_LAYER_IDS,
      signal
    });
    if (duration === 0) {
      for (const [index, zoom] of stages.entries()) {
        if (signal.aborted) return;
        fly(zoom, 0);
        if (index < stages.length - 1 && !await waitForPaint()) return;
      }
      return;
    }

    const startZoom = map.getZoom();
    const targetZoom = stages.at(-1);
    const distance = targetZoom - startZoom;
    if (distance <= 0) {
      fly(targetZoom, duration);
      return;
    }

    // Keep one camera flight while its animation clock slows for coarse tiles.
    // The extra time only bounds how long the camera can wait for a good paint.
    const timeBudget = duration + 8000;
    let lastPaintedLevel = Math.floor(startZoom);
    let elapsed = 0;
    let traveled = 0;
    let speed = 1;
    const onRender = () => {
      if (signal.aborted) return;
      const renderedLevel = getCoarsestRenderedTileZoom(map, MUNICIPALITY_SOURCE_ID);
      if (renderedLevel !== null) lastPaintedLevel = renderedLevel;
      else if (hasReadyMapGeometry(map, INITIAL_GEOMETRY_SOURCE_IDS, INITIAL_GEOMETRY_LAYER_IDS)) {
        lastPaintedLevel = Math.floor(map.getZoom());
      }
      if (traveled >= duration) map.stop();
    };
    const easing = progress => {
      const time = progress * timeBudget;
      // Avoid catching up in a jump after a long frame.
      const step = Math.min(32, time - elapsed);
      elapsed = time;
      const zoomGap = map.getZoom() - lastPaintedLevel;
      const permittedSpeed = smoothCameraProgress(clampNumber((2.1 - zoomGap) / 0.65, 0, 1));
      speed = Math.min(permittedSpeed, speed + step / 150);
      traveled = Math.min(duration, traveled + step * speed);
      return smoothCameraProgress(traveled / duration);
    };
    map.on("render", onRender);
    try {
      fly(targetZoom, timeBudget, easing);
      await whenCameraIdle();
    } finally {
      map.off("render", onRender);
    }
  }

  function setWorldEarthquakeMapZoom(visible) {
    if (!map) return;
    const minimum = visible ? 0 : DEFAULT_VIEW.minZoom;
    if (map.getMinZoom() !== minimum) map.setMinZoom(minimum);
  }

  function waitForBasemapPaint() {
    // MapLibre may enlarge a parent tile while the destination tile is loading.
    basemapTransition?.abort();
    const transition = new AbortController();
    basemapTransition = transition;
    const container = map.getContainer();
    const loading = document.createElement("div");
    loading.className = "map-projection-loading";
    loading.setAttribute("role", "status");
    loading.textContent = localizeText("地図を読み込み中");
    container.append(loading);
    void waitForInitialMapGeometry(map, {
      sourceIds: INITIAL_GEOMETRY_SOURCE_IDS,
      layerIds: INITIAL_GEOMETRY_LAYER_IDS,
      signal: transition.signal,
      timeoutMs: 1800
    }).then(() => {
      loading.remove();
      if (basemapTransition === transition) basemapTransition = null;
    });
  }

  function fitSatelliteGlobeViewport() {
    const { clientWidth, clientHeight } = map.getContainer();
    const padding = getFocusPadding({ followViewport: true });
    const diameter = Math.min(clientWidth - padding.left - padding.right, clientHeight - padding.top - padding.bottom);
    // At the equator a zoom-zero globe is approximately 512 / π CSS pixels across.
    const fitZoom = clampNumber(Math.log2(Math.max(1, diameter * 0.94) * Math.PI / 512), 0, 2.5);
    const initial = satelliteGlobeFitZoom === null;
    const currentZoom = map.getZoom();
    const followFit = initial || Math.abs(currentZoom - satelliteGlobeFitZoom) < 1e-6;
    satelliteGlobeFitZoom = fitZoom;

    if (initial) {
      map.jumpTo({ center: HIMAWARI_SUBSATELLITE_POINT, zoom: fitZoom, bearing: 0, pitch: 0, padding });
      return;
    }
    const currentPadding = map.getPadding();
    const zoom = followFit ? fitZoom : currentZoom;
    if (zoom === currentZoom && Object.keys(padding).every(side => padding[side] === currentPadding[side])) return;
    map.jumpTo({ zoom, padding });
  }

  function syncSatelliteGlobe(visible, allowWorldZoom = false) {
    const showGlobe = Boolean(visible) && typeof map?.setProjection === "function";
    if (showGlobe === Boolean(satelliteGlobePreviousView)) {
      setWorldEarthquakeMapZoom(showGlobe || allowWorldZoom);
      return;
    }

    initialLocationPrefetch?.abort();
    map.stop();
    if (showGlobe) {
      basemapTransition?.abort();
      satelliteGlobePreviousView = { ...getCameraView(), padding: map.getPadding() };
      setWorldEarthquakeMapZoom(true);
      map.setProjection({ type: "globe" });
      ensureWorldGeometryLoaded();
      fitSatelliteGlobeViewport();
      satelliteSky.setVisible(true);
    } else {
      const previousView = satelliteGlobePreviousView;
      satelliteGlobePreviousView = null;
      satelliteGlobeFitZoom = null;
      satelliteSky.setVisible(false);
      map.setProjection({ type: "mercator" });
      setWorldEarthquakeMapZoom(allowWorldZoom);
      map.jumpTo(previousView);
      fitJapanOverview();
      waitForBasemapPaint();
    }
  }

  function showWorldEarthquakeOverview() {
    if (!map || activeMode !== "earthquake") return;
    setWorldEarthquakeMapZoom(true);
    ensureWorldGeometryLoaded();
    const width = map.getContainer().clientWidth;
    const zoom = clampNumber(Math.log2(Math.max(1, width) / 512), 0, 1);
    flyToLocation([160, 15], { zoom, duration: 650 });
  }

  function setSimulationCameraInteractionHandler(handler) {
    simulationCameraInteractionHandler = typeof handler === "function" ? handler : null;
  }

  function fitToCoordinates(coordinates, options = {}) {
    if (!map || !Array.isArray(coordinates)) return;
    const validCoordinates = unwrapCoordinatesForBounds(coordinates.filter((point) =>
      Array.isArray(point)
      && point.length === 2
      && point.every((value) => Number.isFinite(value))
    ));
    if (validCoordinates.length === 0) return;
    if (validCoordinates.length === 1) {
      flyToLocation(validCoordinates[0], options);
      return;
    }

    initialLocationPrefetch?.abort();
    showJapanOverview = false;
    // Selection can move the camera before its queued map render runs.
    if (options.allowWorldZoom && activeMode === "earthquake") {
      setWorldEarthquakeMapZoom(true);
      ensureWorldGeometryLoaded();
    }

    options = { ...options, focusCoordinates: validCoordinates };
    if (options.followViewport) {
      const { pitch, ...focusOptions } = options;
      viewportFocus.remember(validCoordinates, focusOptions);
    }
    else viewportFocus.clear();
    const bounds = validCoordinates.slice(1).reduce(
      (nextBounds, point) => nextBounds.extend(point),
      new maplibregl.LngLatBounds(validCoordinates[0], validCoordinates[0])
    );
    map.fitBounds(bounds, {
      padding: getFocusPadding(options),
      ...(Number.isFinite(options.pitch) ? { pitch: options.pitch } : {}),
      maxZoom: Number.isFinite(options.maxZoom) ? options.maxZoom : 7.2,
      duration: cameraDuration(customization.controls.cameraSpeed, Number.isFinite(options.duration) ? options.duration : 850, window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches),
      essential: true
    });
  }

  function setupSampleLayers() {
    setupHypocenterMarkerImages(map);
    map.addSource(SAMPLE_SOURCE_ID, {
      type: "geojson",
      data: createSampleFeatureCollection(activeMode)
    });
    map.addSource(EARTHQUAKE_SHAPE_SOURCE_ID, { type: "geojson", data: EMPTY_GEOJSON });
    map.addSource(HYPOCENTER_AREA_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(EEW_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(EEW_AREA_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(OBSERVED_BULLETIN_SOURCE, { type: "geojson", data: observedBulletinFeatures });
    map.addSource(TYPHOON_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(CURRENT_LOCATION_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(COMMUNITY_REPORT_SOURCE_ID, {
      type: "geojson",
      data: createCommunityReportFeatureCollection(communityReports),
      cluster: true,
      clusterMaxZoom: 10,
      clusterRadius: 42
    });
    map.addSource(WEATHER_CHART_LINE_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
map.addSource(WEATHER_CHART_POINT_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addSource(RIVER_FLOOD_SOURCE_ID, {
      type: "geojson",
      data: createEmptyFeatureCollection()
    });
    map.addLayer({
      id: HYPOCENTER_AREA_FILL_LAYER_ID,
      type: "fill",
      source: HYPOCENTER_AREA_SOURCE_ID,
      paint: {
        "fill-color": "#24b7f2",
        "fill-opacity": 0.13
      }
    });
    map.addLayer({
      id: HYPOCENTER_AREA_LINE_LAYER_ID,
      type: "line",
      source: HYPOCENTER_AREA_SOURCE_ID,
      paint: {
        "line-color": MAP_THEME_COLORS[activeTheme].hypocenterAreaLine,
        "line-width": 2.5,
        "line-dasharray": [1.5, 1]
      }
    });
    map.addLayer({ id: "observed-bulletin-fill", type: "fill", source: OBSERVED_BULLETIN_SOURCE,
      layout: { visibility: "none" }, filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": ["get", "color"], "fill-opacity": 0.58 } });
    map.addLayer({ id: "observed-bulletin-line", type: "line", source: OBSERVED_BULLETIN_SOURCE,
      layout: { visibility: "none" }, filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "line-color": ["get", "color"], "line-width": 1.5 } });
    map.addLayer({ id: "observed-bulletin-label", type: "symbol", source: OBSERVED_BULLETIN_SOURCE,
      layout: { visibility: "none",
        "icon-image": ["concat", EARTHQUAKE_AREA_INTENSITY_MARKER_IMAGE_PREFIX, ["get", "intensityKey"]],
        "icon-size": earthquakeIntensityIconSize(61, [[4, 6.5], [7, 13], [9, 18], [11, 26], [14, 38]]),
        "icon-allow-overlap": true, "icon-ignore-placement": true },
      filter: ["==", ["geometry-type"], "Point"] });
    map.addLayer({
      id: EEW_AREA_FILL_LAYER_ID,
      type: "fill",
      source: EEW_AREA_SOURCE_ID,
      layout: { visibility: "none" },
      paint: {
        "fill-color": ["get", "color"],
        "fill-opacity": ["coalesce", ["get", "fillOpacity"], 0.46]
      }
    });
    map.addLayer({
      id: EEW_AREA_LINE_LAYER_ID,
      type: "line",
      source: EEW_AREA_SOURCE_ID,
      layout: { visibility: "none", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": ["coalesce", ["get", "lineWidth"], 1.5],
        "line-opacity": 0.96
      }
    });
    map.addLayer({
      id: "eew-wave-fill",
      type: "fill",
      source: EEW_SOURCE_ID,
      filter: ["in", ["get", "featureType"], ["literal", ["wave", "wave-fill"]]],
      layout: { visibility: "none" },
      paint: {
        "fill-color": ["match", ["get", "waveType"], "P", EEW_P_WAVE_COLOR, EEW_S_WAVE_COLOR],
        "fill-opacity": ["case", ["==", ["get", "featureType"], "wave-fill"], .008, ["match", ["get", "waveType"], "P", 0.055, 0.065]]
      }
    });
    map.addLayer({
      id: "eew-wave-line",
      type: "line",
      source: EEW_SOURCE_ID,
      filter: ["in", ["get", "featureType"], ["literal", ["wave", "wave-front"]]],
      layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["match", ["get", "waveType"], "P", EEW_P_WAVE_COLOR, EEW_S_WAVE_COLOR],
        "line-width": ["match", ["get", "waveType"], "P", 2.6, 2.8],
        "line-opacity": 0.96
      }
    });
    map.addLayer({
      id: "eew-hypocenter-cross",
      type: "symbol",
      source: EEW_SOURCE_ID,
      filter: ["==", ["get", "featureType"], "hypocenter"],
      layout: {
        visibility: "none",
        "icon-image": ["case", ["==", ["get", "uncertain"], true], HYPOCENTER_UNCERTAIN_IMAGE, HYPOCENTER_CROSS_IMAGE],
        "icon-size": HYPOCENTER_CROSS_ICON_SIZE,
        "icon-pitch-alignment": "map",
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true
      },
      paint: {
        "icon-opacity": 1,
        "icon-opacity-transition": { duration: 1400, delay: 0 }
      }
    });
    map.addLayer({
      id: "jma-river-flood-casing",
      type: "line",
      source: RIVER_FLOOD_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#f8fbff",
        "line-opacity": ["case", ["==", ["get", "level"], 5], 0.94, ACTIVE_RIVER_FLOOD, 0.82, 0],
        "line-width": ["interpolate", ["linear"], ["zoom"], 4, 4.1, 8, 6.4, 11, 8.3]
      }
    });
    map.addLayer({
      id: RIVER_FLOOD_LINE_LAYER_ID,
      type: "line",
      source: RIVER_FLOOD_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["coalesce", ["get", "level"], 0] },
      paint: {
        "line-color": buildRiverFloodLineColor(MAP_THEME_COLORS[activeTheme].riverFloodLine),
        "line-opacity": ["case", ACTIVE_RIVER_FLOOD, 1, 0.88],
        "line-width": [
          "interpolate", ["linear"], ["zoom"],
          4, ["case", ACTIVE_RIVER_FLOOD, 2.8, 1.4],
          8, ["case", ACTIVE_RIVER_FLOOD, 4.8, 2.3],
          11, ["case", ACTIVE_RIVER_FLOOD, 6.2, 3.1]
        ]
      }
    });
    map.addLayer({
      id: "jma-river-flood-label",
      type: "symbol",
      source: RIVER_FLOOD_SOURCE_ID,
      minzoom: 5,
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "forecastAreaName"], ["get", "RIVERNAME"]],
      "text-font": ["Noto Sans JP"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 11, 9, 14],
        "text-allow-overlap": false,
        "text-padding": 8
      },
      paint: {
        "text-color": "#f8fbff",
        "text-halo-color": "rgba(5, 9, 20, 0.92)",
        "text-halo-width": 2
      }
    });
    setupWindArrowImage(map);
    setupVolcanoMarkerImage(map);
    setupEarthquakeIntensityMarkerImages(map);
    setupWarningHatchImage(map);
    setupWeatherFrontImages(map);

    map.addLayer({
      id: WARNING_HATCH_LAYER_ID,
      type: "fill",
      source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
      layout: { visibility: "none" },
      paint: {
        "fill-pattern": WARNING_HATCH_IMAGE_ID,
        "fill-opacity": getWarningEmergencyHatchOpacityExpression()
      }
    }, MUNICIPALITY_LINE_LAYER_ID);


    map.addLayer({
      id: "sample-fill",
      type: "fill",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["!", ["has", "tsunamiLevel"]]],
      paint: {
        "fill-color": ["get", "color"],
        "fill-opacity": ["coalesce", ["get", "fillOpacity"], 0.2]
      }
    });

    map.addLayer({
      id: "sample-tsunami-area-fill",
      type: "fill",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["has", "tsunamiLevel"]],
      paint: {
        "fill-color": ["get", "color"],
        "fill-opacity": ["coalesce", ["get", "fillOpacity"], 0.2]
      }
    });

    map.addLayer({
      id: "sample-line",
      type: "line",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      filter: ["all",
        ["any", ["==", ["geometry-type"], "Polygon"], ["==", ["geometry-type"], "LineString"]],
        ["!", ["has", "tsunamiLevel"]],
        ["!=", ["get", "lineStyle"], "dashed"],
        ["!=", ["get", "markerType"], "earthquake-coordinate-range"]
      ],
      paint: {
        "line-color": ["get", "color"],
        "line-opacity": 0.9,
        "line-width": ["coalesce", ["get", "lineWidth"], 2]
      }
    });

    map.addLayer({
      id: TSUNAMI_COAST_LINE_LAYER_ID,
      type: "line",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      filter: ["all",
        ["any", ["==", ["geometry-type"], "Polygon"], ["==", ["geometry-type"], "LineString"]],
        ["has", "tsunamiLevel"]
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-opacity": TSUNAMI_COAST_LINE_OPACITY,
        "line-opacity-transition": { duration: 0, delay: 0 },
        "line-width": ["coalesce", ["get", "lineWidth"], 2]
      }
    });

    map.addLayer({
      id: "sample-line-dashed",
      type: "line",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "lineStyle"], "dashed"]],
      paint: {
        "line-color": ["get", "color"],
        "line-opacity": 0.9,
        "line-width": ["coalesce", ["get", "lineWidth"], 2],
        "line-dasharray": [2, 2]
      }
    });

    map.addLayer({
      id: "earthquake-coordinate-range",
      type: "line",
      source: EARTHQUAKE_SHAPE_SOURCE_ID,
      minzoom: 8,
      filter: ["==", ["get", "markerType"], "earthquake-coordinate-range"],
      paint: { "line-color": "#ffffff", "line-width": 1.5, "line-dasharray": [4, 2] }
    });

    map.addLayer({
      id: WORLD_EARTHQUAKE_SELECTION_LAYER_ID,
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["==", ["get", "worldEarthquakeSelected"], true],
      paint: {
        "circle-radius": ["+", ["get", "radius"], 5],
        "circle-opacity": 0,
        "circle-stroke-width": 1.5,
        "circle-stroke-color": activeTheme === "light" ? "#167997" : WORLD_EARTHQUAKE_SELECTED_COLOR
      }
    });

    map.addLayer({
      id: "sample-circle",
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["all",
        ["==", ["geometry-type"], "Point"],
        ["!=", ["get", "markerType"], "wind"],
        ["!=", ["get", "markerType"], "amedas"],
        ["!=", ["get", "markerType"], "cross"],
        ["!=", ["get", "markerType"], "volcano"],
        ["!=", ["get", "tsunamiPoint"], true],
        ["!=", ["get", "markerType"], "earthquake-area-intensity"],
        ["!=", ["get", "markerType"], "earthquake-station"]
      ],
      layout: {
        "circle-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "circle-color": ["get", "color"],
        "circle-opacity": ["coalesce", ["get", "opacity"], 0.92],
        "circle-radius": SAMPLE_CIRCLE_RADIUS_EXPRESSION,
        "circle-stroke-color": ["coalesce", ["get", "strokeColor"], "#f8fbff"],
        "circle-stroke-width": SAMPLE_CIRCLE_STROKE_WIDTH_EXPRESSION
      }
    });

    map.addLayer({
      id: TIDE_STATION_HIT_LAYER_ID,
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["==", ["get", "markerType"], "tide-station"],
      paint: { "circle-radius": 18, "circle-opacity": 0 }
    });
    addTsunamiObservationBarLayer(map, SAMPLE_SOURCE_ID);
    map.addLayer({
      id: TSUNAMI_POINT_LAYER_ID,
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["all",
        ["==", ["geometry-type"], "Point"],
        ["==", ["get", "tsunamiObservationPending"], true],
        ["!=", ["get", "tsunamiObservationMissing"], true]
      ],
      layout: { "circle-sort-key": ["coalesce", ["get", "sortKey"], 0] },
      paint: {
        "circle-color": ["get", "color"],
        "circle-opacity": ["coalesce", ["get", "opacity"], 0.92],
        "circle-radius": buildTsunamiPendingPointSizeExpression(SAMPLE_CIRCLE_BASE_RADIUS),
        "circle-stroke-color": "#050505",
        "circle-stroke-width": buildTsunamiPendingPointSizeExpression(["coalesce", ["get", "strokeWidth"], 2]),
        "circle-pitch-alignment": "map",
        "circle-pitch-scale": "map"
      }
    });
    map.addLayer({
      id: TSUNAMI_MISSING_LAYER_ID,
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["==", ["get", "tsunamiObservationMissing"], true],
      layout: { "text-field": "×", "text-size": 20, "text-pitch-alignment": "map", "text-rotation-alignment": "map", "text-allow-overlap": true, "text-ignore-placement": true },
      paint: { "text-color": "#b5bdc7", "text-halo-color": "#111827", "text-halo-width": 1 }
    });

    amedasBarLayer.setup(map, SAMPLE_SOURCE_ID);
    map.addLayer({
      id: AMEDAS_DOT_LAYER_ID,
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: AMEDAS_VALUE_FILTER,
      layout: { visibility: "none", "circle-sort-key": ["coalesce", ["get", "sortKey"], 0] },
      paint: {
        "circle-color": ["get", "color"],
        "circle-opacity": 0,
        "circle-opacity-transition": { duration: 0 },
        "circle-radius": AMEDAS_DOT_RADIUS,
        "circle-stroke-color": AMEDAS_MARKER_OUTLINE_COLOR,
        "circle-stroke-width": AMEDAS_MARKER_OUTLINE_WIDTH,
        "circle-stroke-opacity": 0,
        "circle-stroke-opacity-transition": { duration: 0 }
      }
    });
    map.addLayer({
      id: AMEDAS_MORPH_LAYER_ID,
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: AMEDAS_VALUE_FILTER,
      layout: {
        visibility: "none",
        "icon-image": ["get", "amedasMorphImage"],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-padding": 0,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "icon-color": ["get", "color"],
        "icon-opacity": 0,
        "icon-opacity-transition": { duration: 0 },
        "icon-halo-color": AMEDAS_MARKER_OUTLINE_COLOR,
        "icon-halo-width": AMEDAS_MARKER_OUTLINE_WIDTH
      }
    });
    map.addLayer({
      id: "sample-amedas-value",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: AMEDAS_VALUE_FILTER,
      layout: {
        visibility: "none",
        "icon-image": ["get", "amedasMarkerImage"],
        "icon-allow-overlap": true,
        "icon-ignore-placement": false,
        "icon-padding": 0,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "icon-opacity": 0,
        "icon-opacity-transition": { duration: 0 }
      }
    });

    map.addLayer({
      id: "hypocenter-distribution-count",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["all",
        ["==", ["geometry-type"], "Point"],
        ["==", ["get", "markerType"], "hypocenter-distribution"],
        ["==", ["get", "showCoordinateEventCount"], true],
        [">", ["get", "coordinateEventCount"], 1]
      ],
      layout: {
        "text-field": ["to-string", ["get", "coordinateEventCount"]],
        "text-font": ["Noto Sans JP"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 9, 7, 11],
        "text-anchor": "center",
        "text-allow-overlap": true,
        "text-ignore-placement": true,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "rgba(5, 9, 20, 0.9)",
        "text-halo-width": 1.2
      }
    });

    map.addLayer({
      id: "earthquake-area-intensity-marker",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      maxzoom: 6.5,
      filter: ["all",
        ["==", ["geometry-type"], "Point"],
        ["==", ["get", "markerType"], "earthquake-area-intensity"]
      ],
      layout: {
        "icon-image": ["concat", EARTHQUAKE_AREA_INTENSITY_MARKER_IMAGE_PREFIX, ["get", "intensityKey"]],
        "icon-size": earthquakeIntensityIconSize(61, [[4, 6.5], [7, 13], [9, 18], [11, 26], [14, 38]]),
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      }
    });

    // Draw every observation point; use smaller symbols at wider zoom levels.
    map.addLayer({
      id: "earthquake-station-intensity-marker",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      minzoom: 6.5,
      filter: ["all",
        ["==", ["geometry-type"], "Point"],
        ["==", ["get", "markerType"], "earthquake-station"]
      ],
      layout: {
        "icon-image": ["concat", EARTHQUAKE_STATION_INTENSITY_MARKER_IMAGE_ID, ["get", "intensityKey"]],
        "icon-size": earthquakeIntensityIconSize(63, [[4, 5], [7, 10], [9, 14], [11, 20], [14, 30]]),
        "icon-padding": 1,
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "icon-opacity": 1
      }
    });

    map.addLayer({
      id: "sample-wind-arrow",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "markerType"], "wind"]],
      layout: {
        "icon-image": WIND_ARROW_IMAGE_ID,
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          4,
          0.36,
          7,
          0.48,
          10,
          0.62
        ],
        "icon-rotate": ["get", "rotation"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-padding": 0,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "icon-color": ["get", "color"],
        "icon-opacity": 1,
        "icon-halo-color": AMEDAS_MARKER_OUTLINE_COLOR,
        "icon-halo-width": AMEDAS_MARKER_OUTLINE_WIDTH
      }
    });

    map.addLayer({
      id: "sample-cross",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "markerType"], "cross"]],
      layout: {
        "icon-image": HYPOCENTER_CROSS_IMAGE,
        "icon-size": HYPOCENTER_CROSS_ICON_SIZE,
        "icon-pitch-alignment": "map",
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      }
    });

    // A quiet ring identifies the same volcano shown in the summary panel.
    map.addLayer({
      id: "sample-volcano-selection",
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["get", "markerType"], "volcano"], ["==", ["get", "selected"], true]],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 16, 8, 19, 11, 22],
        "circle-color": (MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark).background,
        "circle-opacity": 0.72,
        "circle-stroke-width": 2,
        "circle-stroke-color": activeTheme === "light" ? "#167997" : "#61d7ff",
        "circle-stroke-opacity": 0.95
      }
    });
    // Keep the tap area generous even though the visible mountain is compact.
    // Only this layer handles volcano taps, preventing duplicate selection events.
    map.addLayer({
      id: "sample-volcano-hit",
      type: "circle",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "markerType"], "volcano"]],
      layout: { "circle-sort-key": ["get", "sortKey"] },
      paint: { "circle-radius": 16, "circle-opacity": 0 }
    });
    map.addLayer({
      id: "sample-volcano",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "markerType"], "volcano"]],
      layout: {
        "icon-image": VOLCANO_MARKER_IMAGE_ID,
        "icon-size": buildVolcanoIconSizeExpression(activeTheme),
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-padding": 0,
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0]
      },
      paint: {
        "icon-color": buildVolcanoIconColorExpression(activeTheme),
        "icon-opacity": ["case", ["any", ["==", ["get", "selected"], true], [">=", ["get", "level"], 2]], 1, 0.82],
        "icon-halo-color": (MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark).volcanoBaseHalo,
        "icon-halo-width": (MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark).volcanoBaseHaloWidth
      }
    });

    map.addLayer({
      id: "sample-volcano-label",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "markerType"], "volcano"]],
      layout: {
        "text-field": ["step", ["zoom"], ["case", ["any", ["==", ["get", "selected"], true], [">=", ["get", "level"], 2]], ["get", "volcanoName"], ""], 7, ["get", "volcanoName"]],
        "text-font": ["Noto Sans JP"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 9, 13],
        "text-anchor": "top",
        "text-offset": [0, 1.55],
        "text-max-width": 100,
        "text-writing-mode": ["horizontal"],
        "text-padding": 5,
        "text-allow-overlap": false,
        "text-ignore-placement": false,
        // Placement uses ascending keys; selection gets first choice of label space.
        "symbol-sort-key": ["-", 0, ["get", "sortKey"]]
      },
      paint: {
        "text-color": (MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark).typhoonLabel,
        "text-halo-color": (MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark).typhoonLabelHalo,
        "text-halo-width": 2,
        "text-halo-blur": 0.4
      }
    });

    map.addLayer({
      id: "sample-label",
      type: "symbol",
      source: SAMPLE_SOURCE_ID,
      minzoom: 7,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["has", "label"]],
      layout: {
        "text-field": ["get", "label"],
      "text-font": ["Noto Sans JP"],
        "symbol-sort-key": ["coalesce", ["get", "sortKey"], 0],
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          7,
          10,
          10,
          13
        ],
        "text-offset": [0, 1.35],
        "text-anchor": "top",
        "text-allow-overlap": false,
        "text-ignore-placement": false,
        "text-padding": 3
      },
      paint: {
        "text-color": "#f8fbff",
        "text-halo-color": "rgba(5, 9, 20, 0.86)",
        "text-halo-width": 2,
        "text-halo-blur": 0.4
      }
    }, "sample-amedas-value");

    map.on("mouseenter", AMEDAS_INTERACTIVE_LAYERS, () => {
      if (activeMode === "amedas") map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", AMEDAS_INTERACTIVE_LAYERS, () => {
      if (activeMode === "amedas") map.getCanvas().style.cursor = "";
    });
    map.on("click", AMEDAS_INTERACTIVE_LAYERS, (event) => {
      if (activeMode !== "amedas" || (skiResortsVisible && getSkiResortFeatureAt(map, event.point))) return;
      const station = event.features?.find((feature) =>
        feature.properties?.stationId && isAmedasMarkerLayerActive(map, feature.layer.id)
      );
      if (!station) return;
      window.dispatchEvent(new CustomEvent("amedas-station-select", {
        detail: { stationId: station.properties.stationId }
      }));
    });

    addWeatherChartLayers(map);
    addCommunityReportLayers();
    try {
      map.addLayer(plateDepthSurface3D.layer);
      plateDepthSurface3DLayerAvailable = true;
    } catch (error) {
      console.warn("[MeteoScope] プレート面の立体レイヤーを初期化できませんでした", error);
    }
    try {
      map.addLayer(plateDepth3D.layer);
      plateDepth3DLayerAvailable = true;
    } catch (error) {
      console.warn("[MeteoScope] プレート等深線の立体レイヤーを初期化できませんでした", error);
    }
    try {
      map.addLayer(hypocenter3D.layer);
    } catch (error) {
      console.warn("[MeteoScope] 震央分布の立体レイヤーを初期化できませんでした", error);
    }

    map.addLayer({
      id: "current-location-halo",
      type: "circle",
      source: CURRENT_LOCATION_SOURCE_ID,
      layout: { visibility: currentLocationVisible ? "visible" : "none" },
      paint: {
        ...CURRENT_LOCATION_PITCH_PAINT,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 9, 6, 12, 9, 15.5],
        "circle-color": "rgba(24, 39, 64, 0.32)",
        "circle-blur": 0.45,
        "circle-translate": [0, 2],
        "circle-translate-anchor": "map"
      }
    });

    map.addLayer({
      id: "current-location-dot",
      type: "circle",
      source: CURRENT_LOCATION_SOURCE_ID,
      layout: { visibility: currentLocationVisible ? "visible" : "none" },
      paint: {
        ...CURRENT_LOCATION_PITCH_PAINT,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 5, 6, 6.5, 9, 8.5],
        "circle-color": "#3268ff",
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 3, 2.5, 6, 3.25, 9, 4.25]
      }
    });

    map.addLayer({
      id: "typhoon-wind-area-fill",
      type: "fill",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "typhoonShape"], "windAreaFill"]],
      paint: {
        "fill-color": ["get", "color"],
        "fill-opacity": ["coalesce", ["get", "fillOpacity"], 0.08],
        "fill-antialias": false
      }
    });

    map.addLayer({
      id: "typhoon-wind-area-line",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "typhoonShape"], "windAreaLine"]],
      paint: {
        "line-color": ["coalesce", ["get", "lineColor"], ["get", "color"]],
        "line-opacity": 0.98,
        "line-width": ["coalesce", ["get", "lineWidth"], 2]
      }
    });

    map.addLayer({
      id: "typhoon-forecast-area-fill",
      type: "fill",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "typhoonShape"], "forecastAreaFill"]],
      paint: {
        "fill-color": "#f8fbff",
        "fill-opacity": 0.018
      }
    });

    map.addLayer({
      id: "typhoon-warning-area-fill",
      type: "fill",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "typhoonShape"], "warningAreaFill"]],
      paint: {
        "fill-color": "#ff2800",
        "fill-opacity": 0
      }
    });

    map.addLayer({
      id: "typhoon-forecast-circle-fill",
      type: "fill",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "typhoonShape"], "forecastCircle"]],
      paint: {
        "fill-color": "#f8fbff",
        "fill-opacity": 0
      }
    });

    map.addLayer({
      id: "typhoon-forecast-area",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "typhoonShape"], "forecastArea"]],
      paint: {
        "line-color": "#f8fbff",
        "line-opacity": 0.78,
        "line-width": 1.35
      }
    });

    map.addLayer({
      id: "typhoon-warning-area",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "typhoonShape"], "warningArea"]],
      layout: {
        "line-cap": "round",
        "line-join": "round"
      },
      paint: {
        "line-color": "#ff2b12",
        "line-opacity": 0.9,
        "line-width": 1.45
      }
    });

    map.addLayer({
      id: "typhoon-forecast-circle",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "typhoonShape"], "forecastCircle"]],
      paint: {
        "line-color": "#f8fbff",
        "line-opacity": 0.8,
        "line-width": 1.35,
        "line-dasharray": [1.5, 1.6]
      }
    });

    map.addLayer({
      id: "layer-typhoon-past-track",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "type"], "pastTrack"]],
      paint: {
        "line-color": "#ffffff",
        "line-opacity": 0.6,
        "line-width": 2
      }
    });

    map.addLayer({
      id: "typhoon-forecast-route",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "typhoonShape"], "forecastRoute"]],
      paint: {
        "line-color": "#f8fbff",
        "line-opacity": 0.52,
        "line-width": ["coalesce", ["get", "lineWidth"], 1.1],
        "line-dasharray": [2, 2]
      }
    });

    map.addLayer({
      id: "typhoon-forecast-label",
      type: "symbol",
      source: TYPHOON_SOURCE_ID,
      minzoom: 3,
      filter: ["all", ["has", "label"], ["==", ["get", "typhoonShape"], "forecastLabel"]],
      layout: {
        "text-field": ["get", "label"],
        "text-font": ["Noto Sans JP"],
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          3,
          12,
          7,
          15
        ],
        "text-anchor": "center",
        "text-allow-overlap": true,
        "text-ignore-placement": true
      },
      paint: {
        "text-color": "#edf4ff",
        "text-halo-color": "rgba(18, 27, 64, 0.95)",
        "text-halo-width": 2.2,
        "text-halo-blur": 0
      }
    });

    map.addLayer({
      id: "typhoon-center-x",
      type: "line",
      source: TYPHOON_SOURCE_ID,
      filter: ["all", ["==", ["geometry-type"], "LineString"], ["==", ["get", "typhoonShape"], "centerX"]],
      paint: {
        "line-color": "#f8fbff",
        "line-opacity": 1,
        "line-width": 3
      }
    });

    map.addLayer({
      id: "typhoon-label",
      type: "symbol",
      source: TYPHOON_SOURCE_ID,
      minzoom: 4,
      filter: ["all", ["has", "label"], ["==", ["get", "typhoonShape"], "centerX"]],
      layout: {
        "text-field": ["get", "label"],
        "text-font": ["Noto Sans JP"],
        "text-size": 13,
        "text-offset": [0, 1.35],
        "text-anchor": "top",
        "text-allow-overlap": true
      },
      paint: {
        "text-color": "#f8fbff",
        "text-halo-color": "rgba(5, 9, 20, 0.9)",
        "text-halo-width": 2
      }
    });

    RIVER_FLOOD_LAYERS.forEach((layerId) => {
      map.on("mouseenter", layerId, () => {
        if (activeMode === "warnings") map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layerId, () => {
        if (activeMode === "warnings") map.getCanvas().style.cursor = "";
      });
      map.on("click", layerId, (event) => {
        if (activeMode !== "warnings") return;
        const properties = event.features?.[0]?.properties ?? {};
        window.dispatchEvent(new CustomEvent("river-flood-select", {
          detail: {
            reportId: properties.reportId ?? "",
            forecastAreaCode: properties.FAREACODE ?? "",
            forecastAreaName: properties.forecastAreaName ?? properties.RIVERNAME ?? "指定河川"
          }
        }));
      });
    });
    setupMapInfo();
    setupTyphoonForecastInfo();
    setupActiveFaultInfo();
    setupCommunityReportInfo();
    setupEarthquakeDistributionInfo();

    WARNING_CLICK_LAYER_IDS.forEach((layerId) => {
      map.on("mouseenter", layerId, (event) => {
        const area = getWarningAreaAtFeature(event.features?.[0]);
        if (area) map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layerId, () => {
        map.getCanvas().style.cursor = "";
      });
      map.on("click", layerId, (event) => {
        const area = getWarningAreaAtFeature(event.features?.[0]);
        if (!area) return;
        const selectedAreaCode = area.displayAreaCode ?? area.areaCode;
        window.dispatchEvent(new CustomEvent("weather-warning-area-select", {
          detail: {
            areaCode: selectedAreaCode,
            areaName: area.displayAreaName ?? area.areaName,
            lookupOutlook: area.lookupOutlook
          }
        }));
      });
    });
  }

  function updateHypocenter3D(mode, data = {}) {
    const enabled = mode === "earthquake"
      && activeEews.length === 0 && !eewWavesVisible
      && getEarthquakeMapView(data) === "distribution"
      && data.distribution3DEnabled === true;
    hypocenter3D.setData(
      enabled ? data.distributionItems ?? EMPTY_HYPOCENTER_ITEMS : EMPTY_HYPOCENTER_ITEMS,
      buildHypocenterDistributionPopup
    );
    hypocenter3D.setEnabled(enabled);
    updateHypocenter3DPresentation(enabled);
    syncPlateDepthContourVisibility();
  }

  function updateTsunamiCameraPitch(enabled, previousCamera = null, immediate = false) {
    if (!map) return;
    if (enabled) {
      const tiltEnabled = customization.controls.tsunamiTilt;
      if (previousTsunamiPitch !== null && tsunamiTiltApplied === tiltEnabled) return;
      if (previousTsunamiPitch === null) previousTsunamiPitch = previousCamera?.pitch ?? map.getPitch();
      tsunamiTiltApplied = tiltEnabled;
      map.easeTo({
        pitch: tiltEnabled ? TSUNAMI_DEFAULT_PITCH : 0,
        ...(previousCamera ? { bearing: previousCamera.bearing } : {}),
        duration: cameraDuration(customization.controls.cameraSpeed, 650,
          window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
      });
    } else if (previousTsunamiPitch !== null) {
      const pitch = previousTsunamiPitch;
      previousTsunamiPitch = null;
      tsunamiTiltApplied = null;
      map.easeTo({
        pitch,
        duration: immediate ? 0 : cameraDuration(customization.controls.cameraSpeed, 500,
          window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
      });
    }
  }

  function updateHypocenter3DPresentation(enabled) {
    if (!map || hypocenter3DEnabled === enabled) return;
    hypocenter3DEnabled = enabled;
    map.getContainer().classList.toggle("hypocenter-3d-active", enabled);
    syncPlateDepthContourVisibility();
    if (enabled) {
      previousHypocenterCamera = { pitch: map.getPitch(), bearing: map.getBearing() };
      map.easeTo({ pitch: 58, bearing: -18, duration: 650, essential: true });
      return;
    }
    const camera = previousHypocenterCamera ?? { pitch: 0, bearing: 0 };
    previousHypocenterCamera = null;
    map.easeTo({ pitch: camera.pitch, bearing: camera.bearing, duration: 500, essential: true });
  }

  function setCommunityReports(reports = []) {
    communityReports = Array.isArray(reports) ? reports : [];
    const source = map?.getSource(COMMUNITY_REPORT_SOURCE_ID);
    if (source?.setData) source.setData(createCommunityReportFeatureCollection(communityReports));
    syncCommunityReportVisibility();
  }

  function setCommunityReportsVisible(visible) {
    communityReportsVisible = Boolean(visible);
    syncCommunityReportVisibility();
  }

  function setCommunityReportDeleteHandler(handler) {
    communityReportDeleteHandler = typeof handler === "function" ? handler : null;
  }

  function syncCommunityReportVisibility() {
    const visibility = activeMode === "radar" && communityReportsVisible ? "visible" : "none";
    COMMUNITY_REPORT_LAYERS.forEach((layerID) => {
      if (map?.getLayer(layerID)) map.setLayoutProperty(layerID, "visibility", visibility);
    });
    if (visibility === "none") hideMapInfo("community-report");
  }

  function addCommunityReportLayers() {
    const visibility = activeMode === "radar" && communityReportsVisible ? "visible" : "none";
    registerCommunityReportIcons(map);
    map.addLayer({
      id: "community-report-cluster",
      type: "circle",
      source: COMMUNITY_REPORT_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: { visibility },
      paint: {
        "circle-color": "#245f85",
        "circle-radius": ["step", ["get", "point_count"], 17, 10, 21, 30, 25],
        "circle-stroke-color": "#f8fbff",
        "circle-stroke-width": 2.5,
        "circle-opacity": 0.92
      }
    });

    map.addLayer({
      id: "community-report-cluster-count",
      type: "symbol",
      source: COMMUNITY_REPORT_SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        visibility,
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": ["Noto Sans JP"],
        "text-size": 12
      },
      paint: { "text-color": "#ffffff" }
    });
    map.addLayer({
      id: "community-report-point",
      type: "circle",
      source: COMMUNITY_REPORT_SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: { visibility },
      paint: {
        "circle-color": ["case", ["all", [">", ["get", "hazardCount"], 0], ["==", ["get", "seasonalIcon"], ""]], "#e7792b", ["get", "color"]],
        "circle-radius": ["interpolate", ["linear"], ["zoom"],
          4, ["case", ["!=", ["get", "seasonalIcon"], ""], 7, 5],
          8, ["case", ["!=", ["get", "seasonalIcon"], ""], 9, 7.5],
          12, ["case", ["!=", ["get", "seasonalIcon"], ""], 11, 9.5]],
        "circle-stroke-color": "#f8fbff",
        "circle-stroke-width": 1.5,
        "circle-opacity": 0.95
      }
    });
    map.addLayer({
      id: "community-report-seasonal-icon",
      type: "symbol",
      source: COMMUNITY_REPORT_SOURCE_ID,
      filter: ["all", ["!", ["has", "point_count"]], ["!=", ["get", "seasonalIcon"], ""]],
      layout: {
        visibility,
        "icon-image": ["get", "seasonalIcon"],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 8, 0.65, 12, 0.8],
        "icon-allow-overlap": true
      }
    });
  }

  function setupCommunityReportInfo() {
    map.on("click", "community-report-cluster", async (event) => {
      if (activeMode !== "radar") return;
      const feature = event.features?.[0];
      const clusterID = feature?.properties?.cluster_id;
      const source = map.getSource(COMMUNITY_REPORT_SOURCE_ID);
      if (clusterID == null || !source?.getClusterLeaves) return;
      try {
        const count = Number(feature.properties.point_count) || 0;
        const reports = await source.getClusterLeaves(clusterID, count, 0);
        if (activeMode !== "radar" || !communityReportsVisible) return;
        showMapInfo(
          "community-report",
          event.lngLat,
          buildCommunityReportClusterPopup(reports)
        );
      } catch (error) {
        console.warn("[MeteoScope] community report cluster could not be opened", error);
      }
    });
    map.on("click", "community-report-point", (event) => {
      if (activeMode !== "radar") return;
      const feature = event.features?.[0];
      if (feature) showMapInfo("community-report", event.lngLat, buildCommunityReportPopup(feature.properties));
    });
    map.on("click", (event) => {
      if (activeMode !== "radar") {
        hideMapInfo("community-report");
        return;
      }
      const layers = ["community-report-cluster", "community-report-point"]
        .filter((layerID) => map.getLayer(layerID));
      const hitReport = layers.length > 0
        && map.queryRenderedFeatures(event.point, { layers }).length > 0;
      if (!hitReport) hideMapInfo("community-report");
    });
    ["community-report-cluster", "community-report-point"].forEach((layerID) => {
      map.on("mouseenter", layerID, () => { if (activeMode === "radar") map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layerID, () => { map.getCanvas().style.cursor = ""; });
    });
  }

  function setupEarthquakeDistributionInfo() {
    EARTHQUAKE_INTERACTIVE_LAYERS.forEach((layerID) => {
      map.on("click", layerID, (event) => {
        if (activeMode !== "earthquake") return;
        if (!COASTAL_OBSERVATION_LAYERS.includes(layerID)
          && map.queryRenderedFeatures(event.point, { layers: COASTAL_OBSERVATION_LAYERS }).length) return;
        if (layerID === TIDE_STATION_HIT_LAYER_ID) {
          const station = findNearestTideStation(map, event);
          if (station) window.dispatchEvent(new CustomEvent("tide-station-select", {
            detail: { stationCode: station.properties.tideStationCode }
          }));
          hideMapInfo("earthquake-distribution");
          return;
        }
        const feature = event.features?.[0];
        if (layerID === "sample-fill" && feature?.properties?.markerType !== "ashfall") return;
        const worldEventId = feature?.properties?.worldEarthquakeId;
        if (layerID === "sample-circle" && worldEventId) {
          window.dispatchEvent(new CustomEvent("world-earthquake-select", {
            detail: { eventId: worldEventId }
          }));
        }
        const historicalEventId = String(feature?.properties?.earthquakeHistoryId ?? "").trim();
        if (historicalEventId) {
          window.dispatchEvent(new CustomEvent("earthquake-history-select", {
            detail: { eventId: historicalEventId }
          }));
        }
        if (feature?.properties?.isHistoricalEarthquake === true) {
          hideMapInfo("earthquake-distribution");
          return;
        }
        const volcanoCode = String(feature?.properties?.volcanoCode ?? "").trim();
        if (layerID === "sample-volcano-hit" && volcanoCode) {
          window.dispatchEvent(new CustomEvent("volcano-select", {
            detail: { volcanoCode }
          }));
          hideMapInfo("earthquake-distribution");
          return;
        }
        const popup = feature?.properties?.popup
          ?? (isHypocenterDistributionMarker(feature)
            ? buildHypocenterDistributionPopup({
                place: feature.properties.distributionPlace,
                originTime: feature.properties.distributionOriginTime,
                magnitude: feature.properties.distributionMagnitude,
                depthKm: feature.properties.distributionDepthKm,
                coordinateEvents: feature.properties.distributionCoordinateEvents
                  ? JSON.parse(feature.properties.distributionCoordinateEvents) : undefined
              })
            : "");
        if (!popup) {
          hideMapInfo("earthquake-distribution");
          return;
        }
        const worldAnchor = worldEventId ? [
          unwrapLongitudeNear(feature.geometry.coordinates[0], event.lngLat.lng),
          feature.geometry.coordinates[1]
        ] : null;
        showMapInfo(
          "earthquake-distribution",
          worldAnchor ?? event.lngLat,
          popup,
          worldEventId ? "world-earthquake" : (layerID === "sample-volcano-hit" || feature?.properties?.markerType === "ashfall") ? "volcano" : "",
          TSUNAMI_OBSERVATION_LAYERS.includes(layerID) ? feature.geometry.coordinates : null
        );
      });
      map.on("mouseenter", layerID, (event) => {
        if (activeMode === "earthquake" && (
          layerID === "sample-volcano-hit"
          || layerID === TIDE_STATION_HIT_LAYER_ID
          || event.features?.some((feature) =>
            isHypocenterDistributionMarker(feature)
            || (feature?.properties?.popup && (layerID !== "sample-fill" || feature?.properties?.markerType === "ashfall"))
          )
        )) {
          map.getCanvas().style.cursor = "pointer";
        }
      });
      map.on("mouseleave", layerID, () => {
        if (activeMode === "earthquake") map.getCanvas().style.cursor = "";
      });
    });
    map.on("click", (event) => {
      if (activeMode !== "earthquake") {
        hideMapInfo("earthquake-distribution");
        return;
      }
      if (simulationOverlay.active) {
        simulationOverlay.handleMapClick(event);
        const hasInfoTarget = map.queryRenderedFeatures(event.point, { layers: EARTHQUAKE_INTERACTIVE_LAYERS })
          .some((feature) => isHypocenterDistributionMarker(feature)
            || (feature?.properties?.popup && (feature.layer?.id !== "sample-fill" || feature?.properties?.markerType === "ashfall")));
        if (!hasInfoTarget) hideMapInfo("earthquake-distribution");
        return;
      }
      if (hypocenter3DEnabled) {
        const point = hypocenter3D.pick(event.point);
        if (point?.popup) {
          showMapInfo("earthquake-distribution", event.lngLat, point.popup);
        } else {
          hideMapInfo("earthquake-distribution");
        }
        return;
      }
      const features = map.queryRenderedFeatures(event.point, { layers: EARTHQUAKE_INTERACTIVE_LAYERS });
      if (!features.some((feature) => isHypocenterDistributionMarker(feature) || feature?.properties?.popup)) {
        hideMapInfo("earthquake-distribution");
      }
    });
    let pickFrame = 0;
    let pickPoint = null;
    map.on("mousemove", (event) => {
      if (activeMode !== "earthquake" || !hypocenter3DEnabled) return;
      pickPoint = event.point;
      if (pickFrame) return;
      pickFrame = window.requestAnimationFrame(() => {
        pickFrame = 0;
        if (activeMode !== "earthquake" || !hypocenter3DEnabled || !pickPoint) return;
        const canvas = map.getCanvas();
        const cursor = hypocenter3D.pick(pickPoint) ? "pointer" : "";
        if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
      });
    });
    map.on("mouseout", () => {
      pickPoint = null;
      if (pickFrame) window.cancelAnimationFrame(pickFrame);
      pickFrame = 0;
      if (activeMode === "earthquake" && hypocenter3DEnabled) map.getCanvas().style.cursor = "";
    });
  }

  function setupMapInfo() {
    mapInfoConnectorElement = document.createElement("div");
    mapInfoConnectorElement.className = "map-info-connector";
    mapInfoConnectorElement.hidden = true;
    map.getContainer().appendChild(mapInfoConnectorElement);

    mapInfoElement = document.createElement("div");
    mapInfoElement.className = "map-info-popup";
    mapInfoElement.hidden = true;
    mapInfoElement.addEventListener("error", (event) => {
      if (event.target.matches?.(".community-popup-avatar img")) event.target.remove();
    }, true);
    mapInfoElement.addEventListener("click", async (event) => {
      const simulationButton = event.target.closest("[data-active-fault-simulation]");
      if (simulationButton) {
        event.stopPropagation();
        const featureId = simulationButton.dataset.activeFaultSimulation;
        const { lng: longitude, lat: latitude } = mapInfoLngLat.wrap();
        hideMapInfo("active-fault");
        window.dispatchEvent(new CustomEvent("meteoscope-open-simulation", { detail: {
          featureId, source: simulationButton.dataset.faultSource || "jma", longitude, latitude
        } }));
        return;
      }
      const button = event.target.closest("[data-community-report-delete]");
      if (!button || !communityReportDeleteHandler) return;
      event.stopPropagation();
      if (!window.confirm("この投稿を削除しますか？")) return;
      button.disabled = true;
      button.textContent = "削除中…";
      try {
        await communityReportDeleteHandler(button.dataset.communityReportDelete);
        hideMapInfo("community-report");
      } catch (error) {
        button.textContent = error.message || "削除できませんでした。再試行";
        button.disabled = false;
      }
    });
    map.getContainer().appendChild(mapInfoElement);
    map.getContainer().addEventListener("keydown", event => {
      if (event.key === "Escape") simulationOverlay.dismissInfo();
    });
    map.on("movestart", () => simulationOverlay.dismissInfo());
    map.on("move", positionMapInfo);
    map.on("resize", positionMapInfo);
    window.addEventListener("sidebar-layout-change", positionMapInfo);
    let frame = 0;
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      if (mapInfoElement.hidden || frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        positionMapInfo();
      });
    }) : null;
    for (const element of [...getMapOverlayElements(true), mapInfoElement]) {
      if (element) observer?.observe(element);
    }
    map.once("remove", () => {
      window.removeEventListener("sidebar-layout-change", positionMapInfo);
      observer?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    });
  }

  function setupTyphoonForecastInfo() {
    map.on("click", (event) => {
      if (activeMode !== "typhoon") {
        hideMapInfo("typhoon");
        return;
      }
      const layers = TYPHOON_FORECAST_INFO_LAYERS.filter((layerId) => map.getLayer(layerId));
      if (layers.length === 0) {
        hideMapInfo("typhoon");
        return;
      }
      const feature = map.queryRenderedFeatures(event.point, { layers })
        .find((item) => item?.properties?.forecastPopup);
      if (!feature) {
        hideMapInfo("typhoon");
        return;
      }
      showMapInfo(
        "typhoon",
        event.lngLat,
        feature.properties.forecastPopup,
        "",
        parseTyphoonForecastCenter(feature.properties?.forecastCenter)
      );
    });

    TYPHOON_FORECAST_INFO_LAYERS.forEach((layerId) => {
      map.on("mouseenter", layerId, () => {
        if (activeMode === "typhoon") map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layerId, () => {
        map.getCanvas().style.cursor = "";
      });
    });
  }

  function setupActiveFaultInfo() {
    map.on("click", (event) => {
      if (activeMode !== "earthquake" || !activeFaultVisible) {
        hideMapInfo("active-fault");
        return;
      }
      const layerId = ACTIVE_FAULT_LAYER_IDS[activeFaultDataSource];
      const { x, y } = event.point;
      const hitArea = [[x - 6, y - 6], [x + 6, y + 6]];
      const layers = (activeFaultDataSource === "jshis" ? JSHIS_MAJOR_FAULT_INTERACTIVE_LAYERS : [layerId]).filter(id => map.getLayer(id));
      const feature = layers.length
        ? map.queryRenderedFeatures(hitArea, { layers })[0]
        : null;
      if (!feature) {
        hideMapInfo("active-fault");
        return;
      }
      const popup = activeFaultDataSource === "gsj"
        ? buildGsjActiveFaultPopup(feature.properties)
        : activeFaultDataSource === "jshis" ? buildJshisMajorFaultPopup(feature.properties) : buildJmaActiveFaultPopup(feature.properties);
      showMapInfo("active-fault", event.lngLat, popup);
    });

    map.on("zoomend", () => hideMapInfo("active-fault"));
  }

  function showMapInfo(owner, lngLat, html, variant = "", anchorLngLat = null) {
    if (!mapInfoElement) return;
    mapInfoOwner = owner;
    mapInfoLngLat = lngLat;
    mapInfoAnchorLngLat = anchorLngLat;
    mapInfoElement.dataset.variant = variant;
    mapInfoElement.innerHTML = html;
    if (owner !== "simulation") mapInfoElement.scrollTop = 0;
    mapInfoElement.hidden = false;
    if (variant === "world-earthquake") {
      const title = mapInfoElement.querySelector(".map-detail-title");
      if (title) {
        title.title = title.textContent;
        fitSingleLineText(title);
      }
    }
    positionMapInfo();
  }

  function hideMapInfo(owner = null) {
    if (owner && mapInfoOwner !== owner) return;
    mapInfoOwner = null;
    mapInfoLngLat = null;
    mapInfoAnchorLngLat = null;
    if (mapInfoConnectorElement) mapInfoConnectorElement.hidden = true;
    if (mapInfoElement) {
      mapInfoElement.hidden = true;
      delete mapInfoElement.dataset.variant;
      mapInfoElement.innerHTML = "";
    }
  }

  function positionMapInfo() {
    if (!map || !mapInfoElement || mapInfoElement.hidden || !mapInfoLngLat) return;
    const container = map.getContainer();
    const width = mapInfoElement.offsetWidth;
    const height = mapInfoElement.scrollHeight + mapInfoElement.offsetHeight - mapInfoElement.clientHeight;
    const position = findMapPopupPosition({
      viewportWidth: container.clientWidth,
      viewportHeight: container.clientHeight,
      width,
      height,
      point: map.project(mapInfoLngLat),
      obstructions: getMapOverlayObstructions(container.getBoundingClientRect(), {
        sideControls: true,
        includeClosingDrawer: true
      })
    });
    mapInfoElement.classList.toggle("is-unplaced", !position);
    if (!position) {
      if (mapInfoConnectorElement) mapInfoConnectorElement.hidden = true;
      return;
    }
    const scrollable = position.height < height || mapInfoElement.scrollHeight > mapInfoElement.clientHeight;
    mapInfoElement.classList.toggle("is-scrollable", scrollable);
    if (scrollable) mapInfoElement.tabIndex = 0;
    else mapInfoElement.removeAttribute("tabindex");
    mapInfoElement.style.setProperty("--map-info-available-height", `${position.height}px`);
    mapInfoElement.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
    positionMapInfoConnector(position);
  }

  function positionMapInfoConnector(cardRect) {
    if (!mapInfoConnectorElement) return;
    const connectorPoint = mapInfoOwner === "typhoon" && mapInfoAnchorLngLat
      ? map.project(mapInfoAnchorLngLat)
      : null;
    if (!connectorPoint) {
      mapInfoConnectorElement.hidden = true;
      return;
    }

    const end = getClosestPointOnRect(connectorPoint, { ...cardRect, height: mapInfoElement.offsetHeight });
    const dx = end.x - connectorPoint.x;
    const dy = end.y - connectorPoint.y;
    const length = Math.hypot(dx, dy);
    if (length < 2) {
      mapInfoConnectorElement.hidden = true;
      return;
    }

    mapInfoConnectorElement.hidden = false;
    mapInfoConnectorElement.style.width = `${Math.round(length)}px`;
    mapInfoConnectorElement.style.transform = `translate3d(${Math.round(connectorPoint.x)}px, ${Math.round(connectorPoint.y)}px, 0) rotate(${Math.atan2(dy, dx)}rad)`;
  }

  function updateWarningAreaLookup(mode, data = {}) {
    const areas = getSelectableWarningAreas(mode, data);
    canLookUpWarningOutlook = mode === "warnings" && (data.activeWarningView ?? "status") === "status";
    warningAreasByCode = areas.length > 0
      ? new Map(areas.map((area) => [String(area.areaCode), area]))
      : new Map();
  }

  function getWarningAreaAtFeature(feature) {
    if (activeMode !== "warnings") return null;
    const areaCode = String(feature?.properties?.code ?? "");
    const area = warningAreasByCode.get(areaCode);
    if (area) return area;
    const areaName = feature?.properties?.name;
    if (!canLookUpWarningOutlook || !/^\d{7}$/u.test(areaCode) || !areaName) return null;
    return { areaCode, areaName, lookupOutlook: true };
  }

  function updateTyphoonLayers(mode, data) {
    const source = map?.getSource(TYPHOON_SOURCE_ID);
    if (!source?.setData) return null;

    const collection = mode === "typhoon"
      ? {
        type: "FeatureCollection",
        features: createTyphoonFeatures(data)
      }
      : EMPTY_GEOJSON;

    setGeoJsonSourceData(source, collection);
    TYPHOON_LAYERS.forEach((layerId) => {
      if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", mode === "typhoon" ? "visible" : "none");
    });
    return collection;
  }

  function fitJapanOverview() {
    if (!showJapanOverview || !map || satelliteGlobePreviousView || activeEews.length) return;
    const { clientWidth, clientHeight } = map.getContainer();
    if (!clientWidth || !clientHeight) return;
    const layout = `${clientWidth}x${clientHeight}`;
    if (layout === japanOverviewLayout) return;
    const padding = calculateJapanOverviewPadding({ width: clientWidth, height: clientHeight },
      getFocusPadding({ overview: true, followViewport: true, focusCoordinates: JAPAN_OVERVIEW_BOUNDS }));
    japanOverviewLayout = layout;
    map.fitBounds(JAPAN_OVERVIEW_BOUNDS, { padding, maxZoom: DEFAULT_VIEW.zoom, duration: 0 });
  }

  function resize() {
    map?.resize();
    if (!document.documentElement.classList.contains("is-drawer-transitioning") && !activeEews.length) {
      if (satelliteGlobePreviousView) fitSatelliteGlobeViewport();
      else if (showJapanOverview) fitJapanOverview();
      else viewportFocus.refresh();
    }
    // Resume may leave the canvas compositor stale even at the same size.
    map?.triggerRepaint();
  }

  function getVisibleBounds() {
    if (!map) return null;
    const bounds = map.getBounds();
    const west = Math.max(120, bounds.getWest());
    const south = Math.max(20, bounds.getSouth());
    const east = Math.min(155, bounds.getEast());
    const north = Math.min(50, bounds.getNorth());
    if (![west, south, east, north].every(Number.isFinite) || west >= east || south >= north) return null;
    return [west, south, east, north].map((value) => Number(value.toFixed(4)));
  }

  function setHypocenterAreaSelection(polygon = []) {
    hypocenterAreaPolygon = normalizeAreaPolygon(polygon);
    const source = map?.getSource(HYPOCENTER_AREA_SOURCE_ID);
    if (!source?.setData) return;
    source.setData(hypocenterAreaPolygon.length >= 3
      ? {
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          properties: {},
          geometry: {
            type: "Polygon",
            coordinates: [[...hypocenterAreaPolygon, hypocenterAreaPolygon[0]]]
          }
        }]
      }
      : createEmptyFeatureCollection());
  }

  function clearHypocenterAreaSelection() {
    cancelHypocenterAreaDrawing();
    setHypocenterAreaSelection([]);
  }

  function startHypocenterAreaSelection(onComplete) {
    if (!map) return false;
    cancelHypocenterAreaDrawing();
    if (hypocenterAreaPolygon.length) setHypocenterAreaSelection([]);
    // Native wheel/touch zoom listeners live on the canvas container. Events
    // from this overlay must bubble there, just like events from the map canvas.
    const container = map.getCanvasContainer();
    const overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    overlay.classList.add("hypocenter-area-draw-overlay");
    overlay.setAttribute("aria-label", "地震の検索範囲を囲む");
    const shape = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    overlay.append(shape);
    container.append(overlay);
    hypocenterAreaOverlay = overlay;
    const points = [];
    const touches = new Set();
    const panWasEnabled = map.dragPan.isEnabled();
    let drawing = false;
    let navigating = false;
    let activePointerId = null;
    const restorePan = () => {
      if (panWasEnabled) map.dragPan.enable();
      else map.dragPan.disable();
    };
    const cleanup = () => {
      overlay.remove();
      touches.clear();
      restorePan();
      if (hypocenterAreaOverlay === overlay) {
        hypocenterAreaOverlay = null;
        hypocenterAreaCleanup = null;
      }
    };
    hypocenterAreaCleanup = cleanup;
    const screenPoint = (event) => {
      const rect = overlay.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const updateShape = () => {
      shape.setAttribute("points", points.map((point) => `${point.x},${point.y}`).join(" "));
    };
    const discardDraft = () => {
      drawing = false;
      activePointerId = null;
      points.length = 0;
      updateShape();
      restorePan();
    };
    const endNavigationPointer = (event) => {
      touches.delete(event.pointerId);
      if (!navigating) return false;
      if (!touches.size) navigating = false;
      return true;
    };
    const finish = (event) => {
      if (hypocenterAreaOverlay !== overlay || endNavigationPointer(event)
        || !drawing || event.pointerId !== activePointerId) return;
      drawing = false;
      overlay.releasePointerCapture?.(event.pointerId);
      const polygon = simplifyScreenPolygon(points)
        .map((point) => map.unproject([point.x, point.y]))
        .map((coordinate) => [
          Number(coordinate.lng.toFixed(5)),
          Number(coordinate.lat.toFixed(5))
        ]);
      cleanup();
      if (polygon.length < 3) {
        onComplete?.([]);
        return;
      }
      setHypocenterAreaSelection(polygon);
      onComplete?.(polygon);
    };
    overlay.addEventListener("pointerdown", (event) => {
      if (hypocenterAreaOverlay !== overlay || event.button !== 0) return;
      if (event.pointerType === "touch") {
        touches.add(event.pointerId);
        if (touches.size > 1) {
          overlay.setPointerCapture?.(event.pointerId);
          navigating = true;
          discardDraft();
        }
      }
      if (navigating || drawing) return;
      event.preventDefault();
      activePointerId = event.pointerId;
      drawing = true;
      points.length = 0;
      points.push(screenPoint(event));
      overlay.setPointerCapture?.(event.pointerId);
      map.dragPan.disable();
      updateShape();
    });
    overlay.addEventListener("pointermove", (event) => {
      if (hypocenterAreaOverlay !== overlay || !drawing || navigating || event.pointerId !== activePointerId) return;
      const next = screenPoint(event);
      const previous = points.at(-1);
      if (previous && Math.hypot(next.x - previous.x, next.y - previous.y) < 5) return;
      points.push(next);
      updateShape();
    });
    // Zooming changes screen-to-map coordinates: discard a partial stroke and
    // keep selection mode ready for a new stroke after zooming.
    overlay.addEventListener("wheel", () => {
      if (hypocenterAreaOverlay === overlay && drawing) discardDraft();
    }, { passive: true });
    overlay.addEventListener("pointerup", finish);
    overlay.addEventListener("pointercancel", (event) => {
      if (hypocenterAreaOverlay !== overlay || endNavigationPointer(event)
        || !drawing || event.pointerId !== activePointerId) return;
      drawing = false;
      cleanup();
      onComplete?.([]);
    });
    return true;
  }

  function cancelHypocenterAreaDrawing() {
    hypocenterAreaCleanup?.();
  }

  async function focusEmergencyEarthquakeWarning(event) {
    if ((!event.isFinal && !event.waveOnly) || !event.canRenderWaves) {
      flyToLocation(event.coordinates, { zoom: 6 });
      return;
    }

    const cameraRevision = userCameraRevision;
    if (!jma2001WaveDistanceCalculator) await loadJma2001WaveDistanceCalculator();
    if (activeMode !== "earthquake" || document.hidden || cameraRevision !== userCameraRevision) return;
    const latest = eewMapEvents.find(item => item.eventId === event.eventId);
    if (!latest?.coordinates) return;

    const waveCoordinates = createEewFeatureCollection([latest]).features
      .filter(feature => feature.properties.featureType === "wave")
      .flatMap(feature => feature.geometry.coordinates[0].map(([longitude, latitude]) => (
        [unwrapLongitudeNear(longitude, latest.coordinates[0]), latitude]
      )));
    if (waveCoordinates.length) {
      fitToCoordinates(waveCoordinates, { maxZoom: 6 });
    } else if (!latest.waveOnly) {
      flyToLocation(latest.coordinates, { zoom: 6 });
    }
  }

  function setEmergencyEarthquakeWarnings(events = [], onWaveInRange) {
    eewMapEvents = (Array.isArray(events) ? events : [events]).filter(eew => eew && !eew.isCancel);
    activeEews = eewMapEvents.filter(eew => !eew.waveOnly);
    if (activeEews.length) viewportFocus.clear();
    const source = map?.getSource(EEW_SOURCE_ID);
    let wavesInRange = false;
    if (source?.setData) {
      const collection = createEewFeatureCollection(eewMapEvents, Date.now(), (event) => {
        wavesInRange = true;
        onWaveInRange?.(event);
      });
      const simulation = activeMode === "earthquake" && activeEews.length > 0 && activeEews.every(event => event.isSimulation);
      const direct = simulation && simulationWaves.setData(collection);
      if (direct) {
        const markers = collection.features.filter(feature => feature.properties.featureType === "hypocenter");
        const key = JSON.stringify(markers);
        if (key !== eewMarkerKey) {
          eewMarkerKey = key;
          eewMarkerCollection = { type: "FeatureCollection", features: markers };
        }
        setGeoJsonSourceData(source, eewMarkerCollection);
      } else {
        simulationWaves.clear();
        setGeoJsonSourceData(source, collection);
      }
    } else {
      wavesInRange = eewMapEvents.some(eew => eew.canRenderWaves);
    }
    syncEewForecastAreas();
    eewWavesVisible = wavesInRange;
    const visibilityKey = `${activeMode}|${activeEews.length > 0}|${eewMapEvents.length > 0}|${eewWavesVisible}|${activeEews.some(event => event.isSimulation)}`;
    if (eewVisibilityKey !== visibilityKey || eewVisibilitySource !== source) {
      eewVisibilityKey = visibilityKey;
      eewVisibilitySource = source;
      syncEewVisibility();
    }
    return wavesInRange;
  }

  function syncEewForecastAreas({ force = false } = {}) {
    const nextSignature = createEewForecastAreaSignature(activeEews);
    if (!force && nextSignature === eewAreaSignature) return;
    eewAreaSignature = nextSignature;
    const generation = ++eewAreaLoadGeneration;
    const source = map?.getSource(EEW_AREA_SOURCE_ID);
    if (!nextSignature) {
      source?.setData?.(createEmptyFeatureCollection());
      return;
    }

    loadEewAreaGeometry().then((areaGeoJson) => {
      if (generation !== eewAreaLoadGeneration || nextSignature !== eewAreaSignature) return;
      const featureCollection = buildEewForecastAreaFeatureCollection(areaGeoJson, activeEews);
      featureCollection.features = featureCollection.features.map((feature) => ({
        ...feature,
        properties: {
          ...(feature.properties ?? {}),
          popup: buildEewForecastAreaPopup(feature.properties)
        }
      }));
      map?.getSource(EEW_AREA_SOURCE_ID)?.setData?.(featureCollection);
    }).catch((error) => {
      if (generation !== eewAreaLoadGeneration) return;
      console.warn("[MeteoScope] EEW forecast-area geometry load failed", error);
    });
  }

  function buildEewForecastAreaPopup(properties = {}) {
    const areaName = properties.areaName ?? "EEW予報区";
    const intensity = properties.intensityRange ?? properties.intensity ?? "不明";
    const note = properties.isSimulation
      ? "シミュレーション（実際の発表ではありません）"
      : "緊急地震速報（予報・警報）の予測値";
    return buildEarthquakeMapCard({
      title: areaName,
      facts: [["予想震度", intensity]],
      note
    });
  }

  function loadEewAreaGeometry() {
    if (!eewAreaGeometryPromise) {
      eewAreaGeometryPromise = fetch(JMA_ENDPOINTS.earthquakeAreas, { cache: "force-cache" })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .catch((error) => {
          eewAreaGeometryPromise = null;
          throw error;
        });
    }
    return eewAreaGeometryPromise;
  }

  function syncSampleVisibility() {
    const visible = activeMode === sampleDataMode
      && !(activeMode === "earthquake" && (activeEews.length > 0 || eewWavesVisible || observedBulletinFeatures.features.length));
    SAMPLE_LAYERS.forEach((layerId) => {
      const visibility = visible && (!EARTHQUAKE_SHAPE_LAYERS.has(layerId) || activeMode === "earthquake") ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
    syncSamplePointPresentation(visible);
    syncTsunamiCoastBlink();
    syncMapInformation();
  }

  function syncAmedasCameraPresentation(event) {
    if (activeMode === "amedas" && sampleDataMode === "amedas"
      && supportsAmedasObservationBars(lastRenderedData?.activeMetric)) {
      syncSamplePointPresentation(true, event.type === "zoomend");
    }
  }

  function syncSamplePointPresentation(visible, settleWidth = true) {
    const amedasVisible = visible && activeMode === "amedas";
    const { stationNames, stationValues, markerScale } = customization.information;
    const barsVisible = amedasBarLayer.sync(map, amedasFeatures, {
      eligible: amedasVisible && supportsAmedasObservationBars(lastRenderedData?.activeMetric),
      stationNames,
      stationValues,
      markerScale,
      settleWidth
    });
    syncAmedasValueMarkerVisibility(map, amedasVisible && !barsVisible, stationValues);
    const showLabels = visible && (!amedasVisible || (stationNames && !barsVisible));
    const labelVisibility = showLabels ? "visible" : "none";
    if (map.getLayer("sample-label") && map.getLayoutProperty("sample-label", "visibility") !== labelVisibility) {
      map.setLayoutProperty("sample-label", "visibility", labelVisibility);
    }
  }

  function syncEewVisibility() {
    if (!map?.getSource(EEW_SOURCE_ID)) return;
    const visible = activeMode === "earthquake" && eewMapEvents.length > 0;
    const bulletinsVisible = activeMode === "earthquake" && activeEews.length > 0;
    simulationWaves.setVisible(bulletinsVisible);
    EEW_LAYER_IDS.forEach((layerId) => {
      const forecast = layerId === EEW_AREA_FILL_LAYER_ID || layerId === EEW_AREA_LINE_LAYER_ID;
      const visibility = visible && !(forecast && observedBulletinFeatures.features.length) ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    });
    for (const layerId of OBSERVED_BULLETIN_LAYERS) {
      const visibility = activeMode === "earthquake" && observedBulletinFeatures.features.length ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
    syncEewHypocenterBlink((bulletinsVisible || (activeMode === "earthquake" && eewWavesVisible))
      && !activeEews.some(event => event.isSimulation));
    syncSampleVisibility();
    const areaVisible = !bulletinsVisible && !eewWavesVisible
      && activeMode === "earthquake"
      && lastRenderedMode === "earthquake"
      && ["distribution", "history"].includes(lastRenderedData?.earthquakeMapView);
    for (const layerId of [HYPOCENTER_AREA_FILL_LAYER_ID, HYPOCENTER_AREA_LINE_LAYER_ID]) {
      const visibility = areaVisible ? "visible" : "none";
      if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
    updateHypocenter3D(activeMode, lastRenderedData ?? {});
  }

  function setEarthquakeBulletin(report) {
    const areas = report?.intensityAreaFeatures ?? [];
    observedBulletinFeatures = { type: "FeatureCollection", features: [
      ...createEarthquakeAreaShapes(areas), ...createEarthquakeAreaIntensityMarkers(areas)
    ] };
    map?.getSource(OBSERVED_BULLETIN_SOURCE)?.setData(observedBulletinFeatures);
    if (map?.getSource(EEW_SOURCE_ID)) syncEewVisibility();
  }

  function syncEewHypocenterBlink(visible) {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    if (!visible || prefersReducedMotion) {
      if (eewHypocenterBlinkTimer) window.clearInterval(eewHypocenterBlinkTimer);
      eewHypocenterBlinkTimer = 0;
      eewHypocenterBlinkVisible = true;
      setEewHypocenterOpacity(1);
      return;
    }
    if (eewHypocenterBlinkTimer) return;

    eewHypocenterBlinkVisible = true;
    setEewHypocenterOpacity(1);
    eewHypocenterBlinkTimer = window.setInterval(() => {
      if (!map?.isStyleLoaded?.() || document.hidden) return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true) {
        syncEewHypocenterBlink(false);
        return;
      }
      eewHypocenterBlinkVisible = !eewHypocenterBlinkVisible;
      setEewHypocenterOpacity(eewHypocenterBlinkVisible ? 1 : EEW_HYPOCENTER_DIMMED_OPACITY);
    }, EEW_HYPOCENTER_BLINK_INTERVAL_MS);
  }

  function setEewHypocenterOpacity(opacity) {
    if (!map?.isStyleLoaded?.() || !map.getLayer("eew-hypocenter-cross")) return;
    map.setPaintProperty("eew-hypocenter-cross", "icon-opacity", opacity);
  }

  function refreshObservationColors() {
    recentEarthquakeCollectionCache = null;
    if (!map?.getSource(SAMPLE_SOURCE_ID)) return;
    setupEarthquakeIntensityMarkerImages(map, true);
    setEmergencyEarthquakeWarnings(eewMapEvents);
  }

  function setTheme(theme) {
    activeTheme = theme === "light" ? "light" : "dark";
    applyMapTheme(map, activeTheme);
    syncTerrainLayer();
  }

  function getCameraView() {
    if (!map) return null;
    const center = map.getCenter();
    return { center: [center.lng, center.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  }

  function syncMapInformation() {
    const colors = MAP_THEME_COLORS[activeTheme] ?? MAP_THEME_COLORS.dark;
    informationController.apply(map, customization.information, activeMode,
      getTerrainBoundaryPaint(terrainLayerVisible, activeTheme, colors.mapBoundaryLine)["line-opacity"]);
  }

  function setCustomization(value) {
    customization = normalizeCustomization(value);
    if (previousTsunamiPitch !== null) updateTsunamiCameraPitch(true);
    if (!customization.controls.earthquakeFocus) viewportFocus.clear();
    if (map?.getSource(SAMPLE_SOURCE_ID)) syncSampleVisibility();
    else syncMapInformation();
  }

  function setEarthquakeSimulationFrame(frame) {
    if (frame && activeMode === "earthquake" && !earthquakeFaultsSuppressedForTabTransition) return simulationOverlay.render(frame);
    simulationOverlay.clear();
    return false;
  }

  function pickSimulationEpicenter(onPick) { return simulationOverlay.pick(onPick); }
  function cancelSimulationEpicenterPick() { simulationOverlay.cancelPick(); }

  async function enableGlassRefraction(surfaces, isEnabled) {
    const { setupMapGlassRefraction } = await import("./mapGlassRefraction.js");
    return setupMapGlassRefraction(map, surfaces, isEnabled);
  }

  return { initialize, whenReady, retryInitialLoad, setMode, prepareTabModeChange, prepareWarningData, setTheme, setTerrainLayer, setLakeWaterVisible, setSkiResortsVisible, setTsunamiInundationVisible, setActiveFaultVisible, setActiveFaultDataSource, setGsjActiveFaultData, setPlateBoundaryVisible, setPlateDepthContoursVisible, setPlateDepthSource, setCommunityReports, setCommunityReportsVisible, setCommunityReportDeleteHandler, getVisibleBounds, renderData, setEmergencyEarthquakeWarnings, setEarthquakeBulletin, isEewWaveCalculationPending: () => !jma2001WaveDistanceCalculator && Boolean(jma2001WaveDistanceLoadPromise), focusEmergencyEarthquakeWarning, setEarthquakeSimulationFrame, pickSimulationEpicenter, cancelSimulationEpicenterPick, whenCameraIdle, resize, showCurrentLocation, setCurrentLocationVisible, flyToLocation, fitToCoordinates, setSimulationCameraInteractionHandler, startHypocenterAreaSelection, cancelHypocenterAreaDrawing, setHypocenterAreaSelection, clearHypocenterAreaSelection, refreshObservationColors, setCustomization, getCameraView, showWorldEarthquakeOverview, enableGlassRefraction };
}

function normalizeTerrainOpacity(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_TERRAIN_OPACITY;
  return Math.max(0.24, Math.min(0.72, numeric));
}

function normalizeAreaPolygon(polygon) {
  if (!Array.isArray(polygon)) return [];
  return polygon
    .filter((coordinate) => Array.isArray(coordinate) && coordinate.length >= 2)
    .map((coordinate) => [Number(coordinate[0]), Number(coordinate[1])])
    .filter((coordinate) => coordinate.every(Number.isFinite));
}

function simplifyScreenPolygon(points) {
  if (!Array.isArray(points) || points.length < 3) return [];
  const step = Math.max(1, Math.floor(points.length / 80));
  const simplified = points.filter((point, index) => (
    index === 0 || index === points.length - 1 || index % step === 0
  ));
  return simplified.length >= 3 ? simplified : points;
}

function createCommunityReportFeatureCollection(reports = []) {
  const now = Date.now();
  const features = reports.filter((report) => Date.parse(report?.expiresAt || "") > now).flatMap((report) => {
    const longitude = Number(report?.longitude);
    const latitude = Number(report?.latitude);
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return [];
    const meta = communityWeatherMeta(report.weather);
    return [{
      type: "Feature",
      geometry: { type: "Point", coordinates: getCommunityReportDisplayPosition(longitude, latitude, report.id) },
      properties: {
        id: String(report.id || ""),
        isOwn: report.isOwn === true,
        displayName: String(report.displayName || ""),
        hasAccountAvatar: report.hasAccountAvatar === true,
        weatherLabel: meta.label,
        categoryLabel: meta.category || "天気の投稿",
        seasonalIcon: meta.icon || "",
        comment: String(report.comment || ""),
        color: meta.color,
        sensationLabel: communitySensationLabel(report.sensation),
        temperatureText: formatCommunityReportTemperature(report.temperature),
        hazardsText: (Array.isArray(report.hazards) ? report.hazards : []).map(communityHazardLabel).filter(Boolean).join("・"),
        hazardCount: Array.isArray(report.hazards) ? report.hazards.length : 0,
        areaName: String(report.areaName || "現在地周辺"),
        createdText: formatCommunityReportTime(report.createdAt)
      }
    }];
  });
  return { type: "FeatureCollection", features };
}

function buildCommunityReportPopup(properties = {}) {
  const displayName = String(properties.displayName ?? "").trim() || "MeteoScope利用者";
  const avatarURL = properties.hasAccountAvatar === true ? getCommunityReportAvatarURL(properties.id) : "";
  const facts = [properties.temperatureText, properties.sensationLabel]
    .filter(Boolean).map((value) => `<span>${escapeHTML(value)}</span>`).join("");
  const hazard = properties.hazardsText
    ? `<p class="community-popup-hazard"><span class="map-detail-keep-together">周辺の危険：</span>${escapeHTML(properties.hazardsText)}</p>`
    : "";
  const comment = properties.comment
    ? `<p class="community-popup-comment">${escapeHTML(properties.comment)}</p>`
    : "";
  return `<section class="map-detail-card community-map-popup">
    <header class="community-popup-header">
      <h3 class="map-detail-title">${escapeHTML(properties.weatherLabel || "天気")}</h3>
      <p class="map-detail-meta">${escapeHTML(properties.categoryLabel || "利用者の投稿")}</p>
    </header>
    <p class="map-detail-meta community-popup-location">
      <span>${escapeHTML(properties.areaName || "現在地周辺")}</span>
      ${properties.createdText ? `<span class="map-detail-time">${escapeHTML(properties.createdText)}</span>` : ""}
    </p>
    ${facts ? `<p class="community-popup-facts">${facts}</p>` : ""}
    ${comment}${hazard}
    <footer class="community-popup-footer">
      <p class="map-detail-meta community-popup-byline">
        <span class="community-popup-author">
          <span class="community-popup-avatar" aria-hidden="true">
            ${escapeHTML(Array.from(displayName)[0])}
            ${avatarURL ? `<img src="${escapeHTML(avatarURL)}" alt="" loading="lazy" decoding="async">` : ""}
          </span>
          <span class="community-popup-author-name">${escapeHTML(displayName)}</span>
        </span>
        <span class="map-detail-keep-together">約2km単位の位置</span>
      </p>
      ${properties.isOwn === true && properties.id ? `<button type="button" class="community-popup-delete" data-community-report-delete="${escapeHTML(properties.id)}">投稿を削除</button>` : ""}
    </footer>
  </section>`;
}

function buildCommunityReportClusterPopup(features = []) {
  const reports = features.map((feature) => feature?.properties).filter(Boolean);
  return `<div class="community-report-cluster-popup">
    <p class="community-report-cluster-heading">この付近の投稿 ${reports.length}件</p>
    <div class="community-report-cluster-list">${reports.map(buildCommunityReportPopup).join("")}</div>
  </div>`;
}

function communityWeatherMeta(value) {
  return ({
    sunny: { label: "晴れ", color: "#e8a52d" },
    cloudy: { label: "くもり", color: "#78899c" },
    "light-rain": { label: "弱い雨", color: "#378bc4" },
    rain: { label: "普通の雨", color: "#2477b6" },
    "heavy-rain": { label: "強い雨", color: "#165ea8" },
    "light-snow": { label: "弱い雪", color: "#a6cddd" },
    snow: { label: "雪", color: "#8fbfd8" },
    "heavy-snow": { label: "強い雪", color: "#538eaf" },
    thunder: { label: "雷", color: "#8064b8" },
    fog: { label: "霧", color: "#6f9298" },
    "cherry-buds": { label: "桜・つぼみ", category: "季節の便り・桜", icon: "community-cherry-petal", color: "#a66c88" },
    "cherry-start": { label: "桜・咲き始め", category: "季節の便り・桜", icon: "community-cherry-petal", color: "#bd6e91" },
    "cherry-peak": { label: "桜・見頃", category: "季節の便り・桜", icon: "community-cherry-petal", color: "#cf668f" },
    "cherry-falling": { label: "桜・散り始め", category: "季節の便り・桜", icon: "community-cherry-petal", color: "#a5778e" },
    "autumn-start": { label: "紅葉・色づき始め", category: "季節の便り・紅葉", icon: "community-maple-leaf", color: "#b96832" },
    "autumn-peak": { label: "紅葉・見頃", category: "季節の便り・紅葉", icon: "community-maple-leaf", color: "#b83e30" },
    "autumn-falling": { label: "紅葉・落葉が進む", category: "季節の便り・紅葉", icon: "community-maple-leaf", color: "#865938" },
    "snow-cover-start": { label: "積雪・積もり始め", category: "季節の便り・積雪", icon: "community-snow-crystal", color: "#4b9eba" },
    "snow-cover-present": { label: "積雪・雪が積もっている", category: "季節の便り・積雪", icon: "community-snow-crystal", color: "#317ca4" },
    "snow-cover-melting": { label: "積雪・雪解け", category: "季節の便り・積雪", icon: "community-snow-crystal", color: "#5a8f97" }
  })[value] || { label: "天気", color: "#457a99" };
}

function registerCommunityReportIcons(map) {
  const size = 48;
  for (const [imageId, shape] of [
    ["community-cherry-petal", "petal"],
    ["community-maple-leaf", "maple"],
    ["community-snow-crystal", "snowflake"]
  ]) {
    if (map.hasImage(imageId)) continue;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.scale(2, 2);
    context.fillStyle = "#ffffff";
    context.strokeStyle = "#ffffff";
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    if (shape === "petal") {
      context.moveTo(12, 21);
      context.bezierCurveTo(8, 18, 4.5, 14, 4.5, 9);
      context.bezierCurveTo(4.5, 5.5, 7, 4, 9.5, 4);
      context.lineTo(12, 6);
      context.lineTo(14.5, 4);
      context.bezierCurveTo(17, 4, 19.5, 5.5, 19.5, 9);
      context.bezierCurveTo(19.5, 14, 16, 18, 12, 21);
      context.closePath();
      context.fill();
    } else if (shape === "maple") {
      [[12, 2], [14, 7], [18, 4], [17.7, 8], [21.5, 9], [18.5, 12],
        [20, 15], [14, 14.5], [13, 21], [11, 21], [10, 14.5], [4, 15],
        [5.5, 12], [2.5, 9], [6.3, 8], [6, 4], [10, 7]].forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fill();
    } else {
      context.lineWidth = 2;
      for (let arm = 0; arm < 3; arm += 1) {
        context.save();
        context.translate(12, 12);
        context.rotate(arm * Math.PI / 3);
        context.beginPath();
        context.moveTo(0, -9);
        context.lineTo(0, 9);
        context.moveTo(0, -5);
        context.lineTo(-3, -7);
        context.moveTo(0, -5);
        context.lineTo(3, -7);
        context.moveTo(0, 5);
        context.lineTo(-3, 7);
        context.moveTo(0, 5);
        context.lineTo(3, 7);
        context.stroke();
        context.restore();
      }
    }
    map.addImage(imageId, context.getImageData(0, 0, size, size), { pixelRatio: 2 });
  }
}

function communitySensationLabel(value) {
  return ({ cold: "寒い", cool: "涼しい", comfortable: "快適", hot: "暑い", "very-hot": "非常に暑い" })[value] || "";
}

function communityHazardLabel(value) {
  return ({ "flooded-road": "道路冠水", "strong-wind": "強風", "poor-visibility": "視界不良", thunder: "雷", slippery: "路面凍結・滑りやすい" })[value] || "";
}

function buildJshisMajorFaultPopup(properties = {}) {
  return buildEarthquakeMapCard({
    title: properties.LTENAME || "主要活断層帯",
    facts: [
      ["想定規模", formatJshisMagnitude(properties.MAG)],
      ["30年確率", formatJshisProbability(properties.MAX_T30P)]
    ],
    note: "J-SHIS 2022年版・最大ケース",
    actionMarkup: `<button type="button" data-fault-source="jshis" data-active-fault-simulation="${escapePopup(properties.LTECODE ?? "")}">
      <span>この断層でシミュレーション</span><span aria-hidden="true">›</span>
    </button>`
  });
}

function formatJshisMagnitude(value) {
  if (String(value ?? "").trim() === "") return "—";
  const magnitude = Number(value);
  if (!Number.isFinite(magnitude) || magnitude <= -900) return "—";
  const label = magnitude < 0 ? "Mw" : "M";
  return `${label} ${Math.abs(magnitude).toFixed(1)}`;
}

function formatJshisProbability(value) {
  if (String(value ?? "").trim() === "") return "—";
  const probability = Number(value);
  if (!Number.isFinite(probability) || probability < 0) return "—";
  const percent = probability <= 1 ? probability * 100 : probability;
  if (percent === 0) return "0%";
  if (percent < 0.001) return "＜0.001%";
  const digits = percent < 0.1 ? 3 : percent < 1 ? 2 : 1;
  return `${percent.toFixed(digits).replace(/\.?0+$/u, "")}%`;
}

function buildJmaActiveFaultPopup(properties = {}) {
  const { name, name1, active } = properties;
  const facts = [["区間", name1], ["活動区間", active], ["想定規模", properties.size], ["評価ランク", properties.rank]]
    .filter(([, value]) => value && value !== "-");
  return buildEarthquakeMapCard({
    title: name || "主要活断層帯",
    facts,
    note: "気象庁「震央分布」（地震本部の長期評価）をMeteoScopeが加工",
    actionMarkup: `<button type="button" data-active-fault-simulation="${escapePopup(properties.id ?? "")}">
      <span>この断層でシミュレーション</span><span aria-hidden="true">›</span>
    </button>`
  });
}

function getFocusOffset(options = {}) {
  if (options.offset) return options.offset;
  const { top, right, bottom, left } = getFocusPadding(options);
  return [Math.round((left - right) / 2), Math.round((top - bottom) / 2)];
}

function getFlatMapFocusBounds({ clientWidth, clientHeight }, center, zoom, [offsetX, offsetY]) {
  const point = maplibregl.MercatorCoordinate.fromLngLat(center);
  const worldSize = 512 * 2 ** zoom;
  const left = point.x - (clientWidth / 2 + offsetX) / worldSize;
  const right = left + clientWidth / worldSize;
  const top = point.y - (clientHeight / 2 + offsetY) / worldSize;
  const bottom = top + clientHeight / worldSize;
  return new maplibregl.LngLatBounds(
    new maplibregl.MercatorCoordinate(left, bottom).toLngLat(),
    new maplibregl.MercatorCoordinate(right, top).toLngLat()
  );
}

function getFocusPadding(options = {}) {
  if (options.padding) return options.padding;
  const viewport = document.getElementById("map")?.getBoundingClientRect()
    ?? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth, width: window.innerWidth, height: window.innerHeight };
  let top = 0, bottom = 0;
  const obstructions = getMapOverlayObstructions(viewport, {
    overview: options.overview,
    sideControls: !options.overview && options.followViewport && viewport.width > viewport.height
  });
  for (const rect of obstructions) {
    if (rect.topControl) top = Math.max(top, rect.bottom);
    else bottom = Math.max(bottom, viewport.height - Math.max(0, rect.top));
  }
  return calculateFocusPadding({ width: viewport.width, height: viewport.height, top, bottom,
    obstructions: options.followViewport ? obstructions : [], coordinates: options.focusCoordinates ?? [],
    preferClearMap: options.preferClearMap === true });
}

function getMapOverlayElements(sideControls = false) {
  const elements = ["clock", "map-utility-menu-toggle", "mobile-context-dock", "main-tabs", "sidebar"]
    .map((id) => document.getElementById(id));
  // These are positioned outside the clock's own bounding box.
  elements.push(...(document.querySelectorAll?.(".seismic-advisory-labels, #remote-notice-ticker, .earthquake-bulletin-ticker, .remote-notice-stack") ?? []));
  if (sideControls) {
    elements.push(...(document.querySelectorAll?.(".map-left-controls, .weather-distribution-toggle-button, .weather-distribution-toggle-choices, .map-locate-button, .map-community-report-button") ?? []));
  }
  return elements;
}

function getMapOverlayObstructions(viewport, { sideControls = false, includeClosingDrawer = false, overview = false } = {}) {
  const obstructions = [];
  const elements = getMapOverlayElements(sideControls);
  if (overview) elements.push(document.getElementById("map-attribution"));
  for (const element of elements) {
    if (!element || (element.hidden && !overview)) continue;
    if (overview && element.id === "sidebar") continue;
    if (element.id === "sidebar" && !includeClosingDrawer
      && !document.documentElement.classList.contains("mobile-drawer-open")) continue;
    const style = getComputedStyle(element);
    if (style.display === "none" || (!overview && (style.visibility === "hidden" || Number(style.opacity) === 0))) continue;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right <= viewport.left || rect.left >= viewport.right
      || rect.bottom <= viewport.top || rect.top >= viewport.bottom) continue;
    obstructions.push({ left: rect.left - viewport.left, right: rect.right - viewport.left,
      top: rect.top - viewport.top, bottom: rect.bottom - viewport.top,
      dock: element.id === "mobile-context-dock" || element.id === "main-tabs",
      topControl: element.id === "clock" || element.id === "map-utility-menu-toggle"
        || element.matches?.(".seismic-advisory-labels, #remote-notice-ticker, .earthquake-bulletin-ticker, .remote-notice-stack") });
  }
  return obstructions;
}

function clampNumber(value, min, max) {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

function smoothCameraProgress(progress) {
  return progress ** 2 * (3 - 2 * progress);
}

function createBaseStyle(theme = "dark", lakesVisible = true) {
  const colors = MAP_THEME_COLORS[theme] ?? MAP_THEME_COLORS.dark;
  const warningColor = getWarningOverlayColorExpression(WARNING_FEATURE_STATE_KEYS.status, theme);
  const getMunicipalityBoundaryPaint = () => ({
    "line-color": colors.mapBoundaryLine,
    "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.35, 7, 0.6, 10, 0.9],
    "line-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.42, 7, 0.54, 10, 0.66]
  });
  const style = {
    version: 8,
    sources: {
      "world-land": createWorldSource(),
      [MUNICIPALITY_SOURCE_ID]: createMunicipalitySource(),
      ...(!VECTOR_BASE_MAP_ENABLED ? { "japan-lakes": {
        type: "geojson", data: versionMapGeometryUrl(`${APP_BASE_URL}data/japan-lakes.geojson`, "lakes")
      } } : {}),
      ...(!VECTOR_BASE_MAP_ENABLED ? { [PREFECTURE_SOURCE_ID]: {
        type: "geojson", data: versionMapGeometryUrl(JMA_ENDPOINTS.prefecturesMap, "prefectures")
      } } : {}),
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": colors.background }
      },
      {
        id: "world-land-fill",
        type: "fill",
        source: "world-land",
        "source-layer": "land",
        layout: { visibility: "none" },
        paint: {
          "fill-color": colors.worldLand,
          "fill-antialias": false,
          "fill-opacity": 1
        }
      },
      {
        id: "world-country-line",
        type: "line",
        source: "world-land",
        "source-layer": "land",
        layout: { visibility: "none" },
        paint: {
          "line-color": colors.worldCountryLine,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            2,
            0.35,
            5,
            0.65,
            8,
            1
          ],
          "line-opacity": 0.42
        }
      },
      {
        id: MUNICIPALITY_FILL_LAYER_ID,
        type: "fill",
        source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
        layout: { visibility: "none" },
        paint: {
          "fill-color": colors.municipalityFill,
          "fill-antialias": false,
          "fill-opacity": 1
        }
      },
      {
        id: WARNING_OVERLAY_LAYER_ID,
        type: "fill",
        source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
        layout: { visibility: "none" },
        paint: {
          "fill-color": warningColor,
          "fill-antialias": true,
          "fill-opacity": getWarningOverlayOpacityExpression("status")
        }
      },
      {
        id: WARNING_EARLY_OVERLAY_LAYER_ID,
        type: "fill",
        source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
        layout: { visibility: "none" },
        paint: {
          "fill-color": getWarningOverlayColorExpression(WARNING_FEATURE_STATE_KEYS.early),
          "fill-antialias": true,
          "fill-opacity": getWarningOverlayOpacityExpression("early")
        }
      },
      {
        id: WARNING_CLICK_LAYER_ID,
        type: "fill",
        source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
        layout: { visibility: "none" },
        paint: {
          "fill-color": "rgba(0, 0, 0, 0)",
          "fill-opacity": 0.001
        }
      },
      {
        id: MUNICIPALITY_LINE_LAYER_ID,
        type: "line",
        source: MUNICIPALITY_SOURCE_ID,
        ...baseMapSourceLayer("municipalities"),
        layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
        paint: getMunicipalityBoundaryPaint()
      },
      {
        id: "japan-prefecture-line",
        type: "line",
        source: VECTOR_BASE_MAP_ENABLED ? MUNICIPALITY_SOURCE_ID : PREFECTURE_SOURCE_ID,
        ...baseMapSourceLayer("prefectures"),
        layout: {
          visibility: "none",
          "line-cap": "round",
          "line-join": "round"
        },
        paint: getTerrainBoundaryPaint(false, theme, colors.mapBoundaryLine)
      }
    ]
  };
  // A prefecture surface closes small gaps between independently tiled
  // municipalities. Lake and warning layers remain above the land surface.
  style.layers.splice(style.layers.findIndex(layer => layer.id === MUNICIPALITY_FILL_LAYER_ID), 0, {
    id: "japan-land-underlay",
    type: "fill",
    source: VECTOR_BASE_MAP_ENABLED ? MUNICIPALITY_SOURCE_ID : PREFECTURE_SOURCE_ID,
    ...baseMapSourceLayer("prefectures"),
    layout: { visibility: "visible" },
    paint: { "fill-color": colors.municipalityFill, "fill-antialias": false, "fill-opacity": 1 }
  });
  // Water replaces the base fill only. Municipality warning/early-outlook
  // feature states continue to cover both land and lake areas and clear together.
  style.layers.splice(style.layers.findIndex(layer => layer.id === WARNING_OVERLAY_LAYER_ID), 0, {
    id: "japan-lake-fill",
    type: "fill",
    source: VECTOR_BASE_MAP_ENABLED ? MUNICIPALITY_SOURCE_ID : "japan-lakes",
    ...baseMapSourceLayer("lakes"),
    layout: { visibility: lakesVisible ? "visible" : "none" },
    paint: { "fill-color": colors.background, "fill-antialias": true }
  });
  // Keep layers active while the app-level loading screen hides the map. Visible
  // style layers start tile acquisition immediately; hiding the DOM does not.
  for (const layer of style.layers) {
    if (INITIAL_GEOMETRY_LAYER_IDS.includes(layer.id) || WARNING_CLICK_LAYER_IDS.includes(layer.id)) {
      layer.layout = { ...layer.layout, visibility: "visible" };
    }
  }
  return style;
}

function buildGsjActiveFaultPopup(properties = {}) {
  const description = String(properties.description ?? "")
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.trim().replace(/詳細はこちら$/u, "").trimEnd())
    .filter((paragraph) => paragraph && paragraph !== "産業技術総合研究所 活断層データベース"
      && !(properties.segment_id && paragraph.startsWith(`${properties.segment_id} `) && paragraph.endsWith("活動セグメント")))
    .join("\n\n");
  return buildEarthquakeMapCard({
    title: properties.segment_name || properties.name || "活断層",
    description,
    note: "産総研「活断層データベース」"
  });
}


function applyMapTheme(map, theme) {
  if (!map) return;
  const colors = MAP_THEME_COLORS[theme] ?? MAP_THEME_COLORS.dark;
  const warningColor = getWarningOverlayColorExpression(WARNING_FEATURE_STATE_KEYS.status, theme,
    getWarningFeatureStateCache(map).vectorAreas.status);
  const paintUpdates = [
    ["background", "background-color", colors.background],
    ...WARNING_STATUS_OVERLAY_LAYER_IDS.map((id) => [id, "fill-color", warningColor]),
    ["earthquake-coordinate-range", "line-color", theme === "light" ? "#111111" : "#ffffff"],
    ["world-land-fill", "fill-color", colors.worldLand],
    ["japan-lake-fill", "fill-color", colors.background],
    ["world-country-line", "line-color", colors.worldCountryLine],
    [MUNICIPALITY_FILL_LAYER_ID, "fill-color", colors.municipalityFill],
    ["japan-land-underlay", "fill-color", colors.municipalityFill],
    [MUNICIPALITY_LINE_LAYER_ID, "line-color", colors.mapBoundaryLine],
    ["japan-prefecture-line", "line-color", colors.mapBoundaryLine],
    [RIVER_FLOOD_LINE_LAYER_ID, "line-color", buildRiverFloodLineColor(colors.riverFloodLine)],
    [HYPOCENTER_AREA_LINE_LAYER_ID, "line-color", colors.hypocenterAreaLine],
    ["weather-chart-isobar-line", "line-color", colors.weatherIsobar],
    ["weather-chart-isobar-label", "text-color", colors.weatherIsobarLabel],
    ["weather-chart-isobar-label", "text-halo-color", colors.weatherIsobarHalo],
    ["typhoon-forecast-area", "line-color", colors.typhoonForecastCircle],
    ["typhoon-forecast-circle", "line-color", colors.typhoonForecastCircle],
    ["typhoon-forecast-route", "line-color", colors.typhoonForecastRoute],
    ["layer-typhoon-past-track", "line-color", colors.typhoonPastTrack],
    ["typhoon-center-x", "line-color", colors.typhoonCenter],
    ["typhoon-forecast-label", "text-color", colors.typhoonLabel],
    ["typhoon-forecast-label", "text-halo-color", colors.typhoonLabelHalo],
    ["typhoon-label", "text-color", colors.typhoonLabel],
    ["typhoon-label", "text-halo-color", colors.typhoonLabelHalo],
    ["sample-volcano", "icon-color", buildVolcanoIconColorExpression(theme)],
    ["sample-volcano", "icon-halo-color", colors.volcanoBaseHalo],
    ["sample-volcano", "icon-halo-width", colors.volcanoBaseHaloWidth],
    ["sample-volcano-selection", "circle-color", colors.background],
    ["sample-volcano-selection", "circle-stroke-color", theme === "light" ? "#167997" : "#61d7ff"],
    [WORLD_EARTHQUAKE_SELECTION_LAYER_ID, "circle-stroke-color", theme === "light" ? "#167997" : WORLD_EARTHQUAKE_SELECTED_COLOR],
    ["sample-volcano-label", "text-color", colors.typhoonLabel],
    ["sample-volcano-label", "text-halo-color", colors.typhoonLabelHalo],
    [JSHIS_MAJOR_FAULT_FILL_LAYER_ID, "fill-color", colors.activeFault],
    ...Object.values(ACTIVE_FAULT_LAYER_IDS).map((id) => [id, "line-color", colors.activeFault]),
    [PLATE_BOUNDARY_LAYER_IDS.convergent, "line-color", colors.plateConvergent],
    [PLATE_BOUNDARY_LAYER_IDS.transform, "line-color", colors.plateTransform],
    [PLATE_BOUNDARY_LAYER_IDS.other, "line-color", colors.plateOther],
    [PLATE_DEPTH_LABEL_LAYER_ID, "text-halo-color", colors.plateDepthLabelHalo]
  ];
  paintUpdates.forEach(([layerId, property, value]) => {
    if (map.getLayer(layerId)) map.setPaintProperty(layerId, property, value);
  });
  if (VECTOR_BASE_MAP_ENABLED) getWarningFeatureStateCache(map).vectorPaintThemes.status = theme;
  if (map.getLayer("sample-volcano")) {
    map.setLayoutProperty("sample-volcano", "icon-size", buildVolcanoIconSizeExpression(theme));
  }
  const container = map.getContainer();
  container.dataset.theme = theme;
  container.style.setProperty("--hypocenter-area-line", colors.hypocenterAreaLine);
  map.triggerRepaint();
}

function buildVolcanoIconSizeExpression(theme) {
  const levelOneScale = theme === "light" ? 1.08 : 1;
  const sizeAtZoom = (normal, alert, selected) => [
    "case", ["==", ["get", "selected"], true], selected,
    [">=", ["get", "level"], 2], alert,
    buildVolcanoLevelOneCondition(), normal * levelOneScale, normal
  ];
  return [
    "interpolate", ["linear"], ["zoom"],
    4, sizeAtZoom(0.23, 0.3, 0.37),
    8, sizeAtZoom(0.32, 0.38, 0.44),
    11, sizeAtZoom(0.4, 0.46, 0.52)
  ];
}

// Compact map labels keep parenthetical peaks readable in the map glyph font.
// Full bulletin names are retained in the detail and summary panels.
function formatVolcanoMapName(name) {
  return localizeText(String(name || "火山名不明"))
    .replace(/\s*[（(]\s*/gu, "・")
    .replace(/\s*[）)]/gu, "")
    .trim();
}

function buildVolcanoIconColorExpression(theme) {
  const colors = MAP_THEME_COLORS[theme] ?? MAP_THEME_COLORS.dark;
  return [
    "case",
    buildVolcanoLevelOneCondition(),
    colors.volcanoLevel1,
    ["coalesce", ["get", "color"], VOLCANO_UNKNOWN_LEVEL_COLOR]
  ];
}

function buildVolcanoLevelOneCondition() {
  return ["==", ["to-number", ["get", "level"], 0], 1];
}

function setupWindArrowImage(map) {
  if (map.hasImage(WIND_ARROW_IMAGE_ID)) return;
  map.addImage(WIND_ARROW_IMAGE_ID, createAmedasWindArrowImage(), { sdf: true });
}

function setupVolcanoMarkerImage(map) {
  if (map.hasImage(VOLCANO_MARKER_IMAGE_ID)) return;

  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.clearRect(0, 0, size, size);
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.moveTo(5, 54);
  context.lineTo(25, 13);
  context.lineTo(32, 21);
  context.lineTo(39, 13);
  context.lineTo(59, 54);
  context.closePath();
  context.fill();

  map.addImage(VOLCANO_MARKER_IMAGE_ID, context.getImageData(0, 0, size, size), { sdf: true });
}

function earthquakeIntensityIconSize(referenceOutlinePx, zoomRadii) {
  // MeteoQuake uses a 32 px base radius and outlines measuring 61 px (area) and 63 px (station).
  // Match the visible size, accounting for the padding in our existing marker images.
  const ownOutlinePx = EARTHQUAKE_INTENSITY_MARKER_BODY_PX + EARTHQUAKE_INTENSITY_MARKER_STROKE_PX;
  const scale = referenceOutlinePx / (32 * ownOutlinePx);
  return ["interpolate", ["linear"], ["zoom"], ...zoomRadii.flatMap(([zoom, radius]) => [zoom, radius * scale])];
}

function setupEarthquakeIntensityMarkerImages(map, replace = false) {
  const size = 64;
  const center = size / 2;
  const radius = EARTHQUAKE_INTENSITY_MARKER_BODY_PX / 2;
  const inset = center - radius;
  const textSpan = EARTHQUAKE_INTENSITY_MARKER_BODY_PX - EARTHQUAKE_INTENSITY_MARKER_STROKE_PX - 7;
  const fontSize = 52;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return;

  const levels = [...EARTHQUAKE_INTENSITY_LEVELS, { value: "unknown", color: "#4b5563" }];
  const variants = [
    { prefix: EARTHQUAKE_AREA_INTENSITY_MARKER_IMAGE_PREFIX, square: true },
    { prefix: EARTHQUAKE_STATION_INTENSITY_MARKER_IMAGE_ID, square: false }
  ];
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = EARTHQUAKE_INTENSITY_MARKER_STROKE_PX;
  for (const { prefix, square } of variants) {
    for (const level of levels) {
      const imageId = `${prefix}${level.value}`;
      const exists = map.hasImage(imageId);
      if (exists && !replace) continue;

      context.clearRect(0, 0, size, size);
      context.beginPath();
      if (!square) context.arc(center, center, radius, 0, Math.PI * 2);
      else if (typeof context.roundRect === "function") context.roundRect(inset, inset, EARTHQUAKE_INTENSITY_MARKER_BODY_PX, EARTHQUAKE_INTENSITY_MARKER_BODY_PX, 6);
      else context.rect(inset, inset, EARTHQUAKE_INTENSITY_MARKER_BODY_PX, EARTHQUAKE_INTENSITY_MARKER_BODY_PX);
      const fillColor = level.color;
      const outlineChannels = [1, 3, 5].map((offset) =>
        Math.round(Number.parseInt(fillColor.slice(offset, offset + 2), 16) * 0.7)
      );
      context.fillStyle = fillColor;
      context.strokeStyle = `rgb(${outlineChannels.join(", ")})`;
      context.fill();
      context.stroke();
      if (level.value !== "unknown") {
        const textColor = getEarthquakeIntensityMarkerTextColor(level.value);
        const label = formatEarthquakeIntensityMarkerText(level.value);
        context.save();
        context.fillStyle = textColor;
        context.strokeStyle = textColor;
        context.lineWidth = 1;
        context.lineJoin = "round";
        context.font = `600 ${fontSize}px sans-serif`;
        const metrics = context.measureText(label);
        const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight || metrics.width;
        const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent || fontSize;
        // The corners of the text bounds must fit inside the circular marker.
        const span = square ? Math.max(width, height) : Math.hypot(width, height);
        const scale = Math.min(1, textSpan / span);
        const x = center + (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight || 0) * scale / 2;
        const y = center + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent || 0) * scale / 2;
        context.font = `600 ${fontSize * scale}px sans-serif`;
        context.strokeText(label, x, y);
        context.fillText(label, x, y);
        context.restore();
      }
      const image = context.getImageData(0, 0, size, size);
      if (exists) map.updateImage(imageId, image);
      else map.addImage(imageId, image);
    }
  }
}

function setupWarningHatchImage(map) {
  if (map.hasImage(WARNING_HATCH_IMAGE_ID)) return;

  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.clearRect(0, 0, size, size);
  context.strokeStyle = WARNING_EMERGENCY_HATCH_COLOR;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-4, size + 4);
  context.lineTo(size + 4, -4);
  context.moveTo(size - 4, size + 4);
  context.lineTo(size + 4, size - 4);
  context.stroke();

  map.addImage(WARNING_HATCH_IMAGE_ID, context.getImageData(0, 0, size, size));
}

function setupWeatherFrontImages(map) {
  addWeatherFrontImage(map, WEATHER_FRONT_COLD_IMAGE_ID, "cold", WEATHER_FRONT_COLD_COLOR);
  addWeatherFrontImage(map, WEATHER_FRONT_WARM_IMAGE_ID, "warm", WEATHER_FRONT_WARM_COLOR);
  addWeatherFrontImage(map, WEATHER_FRONT_OCCLUDED_IMAGE_ID, "occluded", WEATHER_FRONT_OCCLUDED_COLOR);
}

function addWeatherFrontImage(map, imageId, shape, color) {
  if (map.hasImage(imageId)) return;

  const width = shape === "cold" ? 60 : shape === "warm" ? 44 : 80;
  const height = 64;
  const centerY = height / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;

  context.fillStyle = color;
  // Each symbol overlaps the line at the vertical center of the image.
  if (shape === "cold") {
    fillWeatherFrontTooth(context, 0, centerY - 1, width, 30);
  } else if (shape === "warm") {
    fillWeatherFrontSemicircle(context, width / 2, centerY + 2, width / 2);
  } else {
    fillWeatherFrontSemicircle(context, 19, centerY + 2, 19);
    fillWeatherFrontTooth(context, 38, centerY + 2, width - 38, -24);
  }

  map.addImage(imageId, context.getImageData(0, 0, width, height), { pixelRatio: 1.5 });
}

function fillWeatherFrontSemicircle(context, centerX, baseY, radius) {
  context.beginPath();
  context.arc(centerX, baseY, radius, Math.PI, 0, false);
  context.closePath();
  context.fill();
}

function fillWeatherFrontTooth(context, left, baseY, width, depth) {
  const centerX = left + width / 2;
  const tipRadius = width / 60;
  const tipY = baseY + depth * 0.94;
  context.beginPath();
  context.moveTo(left, baseY);
  context.bezierCurveTo(left + width * 0.25, baseY + depth * 0.07, centerX - width * 0.05, baseY + depth * 0.3, centerX - tipRadius, tipY);
  context.quadraticCurveTo(centerX, baseY + depth, centerX + tipRadius, tipY);
  context.bezierCurveTo(centerX + width * 0.05, baseY + depth * 0.3, left + width * 0.75, baseY + depth * 0.07, left + width, baseY);
  context.closePath();
  context.fill();
}

function addWeatherChartLayers(map) {
  const pressure = ["to-number", ["get", "pressure"], 0];
  const majorIsobar = ["all", [">", pressure, 0], ["==", ["%", pressure, 20], 0]];
  map.addLayer({
    id: "weather-chart-isobar-line",
    type: "line",
    source: WEATHER_CHART_LINE_SOURCE_ID,
    filter: ["==", ["get", "kind"], "isobar"],
    layout: {
      visibility: "none",
      "line-cap": "round",
      "line-join": "round"
    },
    paint: {
      "line-color": MAP_THEME_COLORS.dark.weatherIsobar,
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 3, 0.45, 6, 0.72, 9, 0.88],
      "line-width": ["interpolate", ["linear"], ["zoom"],
        3, ["case", majorIsobar, 1.2, 0.65],
        7, ["case", majorIsobar, 1.9, 1.15],
        10, ["case", majorIsobar, 2.9, 1.8]]
    }
  });

  map.addLayer({
    id: "weather-chart-front-line",
    type: "line",
    source: WEATHER_CHART_LINE_SOURCE_ID,
    filter: ["==", ["get", "kind"], "front"],
    layout: {
      visibility: "none",
      "line-cap": "round",
      "line-join": "round"
    },
    paint: {
      "line-color": [
        "match",
        ["get", "frontStyle"],
        ["cold", "stationary-cold"],
        WEATHER_FRONT_COLD_COLOR,
        ["warm", "stationary-warm"],
        WEATHER_FRONT_WARM_COLOR,
        "occluded",
        WEATHER_FRONT_OCCLUDED_COLOR,
        "#f8fbff"
      ],
      "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.8, 6, 2.6, 8, 3.4]
    }
  });

  addRepeatedWeatherFrontSymbolLayers(map, "cold", WEATHER_FRONT_COLD_IMAGE_ID, 56);
  addRepeatedWeatherFrontSymbolLayers(map, "warm", WEATHER_FRONT_WARM_IMAGE_ID, 64);
  addWeatherFrontSymbolLayer(map, {
    id: "weather-chart-front-stationary-cold-symbol",
    frontStyle: "stationary-cold",
    imageId: WEATHER_FRONT_COLD_IMAGE_ID,
    placement: "point",
    anchor: "left",
    iconSize: WEATHER_FRONT_COMPACT_SYMBOL_SIZE
  });
  addWeatherFrontSymbolLayer(map, {
    id: "weather-chart-front-stationary-warm-symbol",
    frontStyle: "stationary-warm",
    imageId: WEATHER_FRONT_WARM_IMAGE_ID,
    placement: "point",
    anchor: "right",
    iconSize: WEATHER_FRONT_COMPACT_SYMBOL_SIZE
  });
  addRepeatedWeatherFrontSymbolLayers(map, "occluded", WEATHER_FRONT_OCCLUDED_IMAGE_ID, 78);

  map.addLayer({
    id: "weather-chart-pressure-point",
    type: "circle",
    source: WEATHER_CHART_POINT_SOURCE_ID,
    layout: {
      visibility: "none"
    },
    paint: {
      "circle-color": ["match", ["get", "pressureCenterType"],
        "high", "#2455d6", "#c91f2c"],
      "circle-opacity": 1,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 10, 3, 11, 7, 13, 10, 15],
      "circle-stroke-color": "#f8fbff",
      "circle-stroke-width": 1.2,
      "circle-stroke-opacity": 1
    }
  });

  map.addLayer({
    id: "weather-chart-isobar-label",
    type: "symbol",
    source: WEATHER_CHART_LINE_SOURCE_ID,
    minzoom: 4.5,
    filter: ["all", ["==", ["get", "kind"], "isobar"], ["has", "label"]],
    layout: {
      visibility: "none",
      "symbol-placement": "line",
      "text-field": ["get", "label"],
        "text-font": ["Noto Sans JP"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 4.5, 9, 8, 11],
      "text-allow-overlap": false,
      "text-ignore-placement": false,
      "text-padding": 4
    },
    paint: {
      "text-color": MAP_THEME_COLORS.dark.weatherIsobarLabel,
      "text-halo-color": MAP_THEME_COLORS.dark.weatherIsobarHalo,
      "text-halo-width": 1.6
    }
  });

  map.addLayer({
    id: "weather-chart-pressure-label",
    type: "symbol",
    source: WEATHER_CHART_POINT_SOURCE_ID,
    layout: {
      visibility: "none",
      "text-field": ["match", ["get", "pressureCenterType"],
        "extratropical-low", "温", "tropical-depression", "熱", ["get", "label"]],
      "text-font": ["Noto Sans JP"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 0, 13, 3, 15, 7, 18, 10, 20],
      "text-allow-overlap": true,
      "text-ignore-placement": true,
      "text-offset": [0, 0],
      "text-anchor": "center"
    },
    paint: {
      "text-color": "#f8fbff",
      "text-halo-color": "#f8fbff",
      "text-halo-width": 0.35,
      "text-halo-blur": 0
    }
  });

  map.addLayer({
    id: "weather-chart-pressure-value-label",
    type: "symbol",
    source: WEATHER_CHART_POINT_SOURCE_ID,
    minzoom: WEATHER_CHART_CENTER_DETAIL_ZOOM,
    filter: ["all", ["has", "pressureLabel"], ["!=", ["get", "pressureLabel"], ""]],
    layout: {
      visibility: "none",
      "text-field": ["get", "pressureLabel"],
        "text-font": ["Noto Sans JP"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 3, 8, 7, 10, 10, 13],
      "text-allow-overlap": true,
      "text-ignore-placement": true,
      "text-offset": [0, 1.85],
      "text-anchor": "top"
    },
    paint: {
      "text-color": "rgba(248, 251, 255, 0.92)",
      "text-halo-color": "rgba(5, 9, 20, 0.94)",
      "text-halo-width": 1.8,
      "text-halo-blur": 0.2
    }
  });
}

function addRepeatedWeatherFrontSymbolLayers(map, frontStyle, imageId, spacing) {
  const id = `weather-chart-front-${frontStyle}`;
  const fade = ["interpolate", ["linear"], ["zoom"]];
  addWeatherFrontSymbolLayer(map, {
    id: `${id}-overview-symbol`,
    frontStyle,
    imageId,
    placement: "point",
    maxzoom: WEATHER_FRONT_DETAIL_FADE_END,
    opacity: [...fade, WEATHER_FRONT_DETAIL_FADE_START, 1, WEATHER_FRONT_DETAIL_FADE_END, 0]
  });
  addWeatherFrontSymbolLayer(map, {
    id: `${id}-symbol`,
    frontStyle,
    imageId,
    spacing,
    minzoom: WEATHER_FRONT_DETAIL_FADE_START,
    opacity: [...fade, WEATHER_FRONT_DETAIL_FADE_START, 0, WEATHER_FRONT_DETAIL_FADE_END, 1]
  });
}

function addWeatherFrontSymbolLayer(map, options) {
  const placement = options.placement || "line";
  const layout = {
    visibility: "none",
    "symbol-placement": placement,
    "icon-image": options.imageId,
    "icon-size": options.iconSize ?? ["interpolate", ["linear"], ["zoom"], ...WEATHER_FRONT_SYMBOL_ZOOM_STOPS.flat()],
    "icon-anchor": options.anchor ?? "center",
    "icon-rotation-alignment": "map",
    "icon-pitch-alignment": "map",
    "icon-allow-overlap": true,
    "icon-ignore-placement": true,
    "icon-keep-upright": false
  };
  if (placement === "line") {
    layout["symbol-spacing"] = options.spacing;
    // MapLibre uses text size divided by its 24 px glyph size to measure line anchors, even for icon-only layers.
    layout["text-size"] = ["interpolate", ["linear"], ["zoom"], ...WEATHER_FRONT_SYMBOL_ZOOM_STOPS.flatMap(([zoom, size]) => [zoom, size * 24])];
  } else {
    layout["icon-rotate"] = ["get", "rotation"];
  }

  const layer = {
    id: options.id,
    type: "symbol",
    source: WEATHER_CHART_LINE_SOURCE_ID,
    filter: ["all", ["==", ["get", "kind"], placement === "point" ? "front-symbol" : "front"], ["==", ["get", "frontStyle"], options.frontStyle]],
    layout
  };
  if (options.minzoom !== undefined) layer.minzoom = options.minzoom;
  if (options.maxzoom !== undefined) layer.maxzoom = options.maxzoom;
  if (options.opacity) layer.paint = { "icon-opacity": options.opacity };
  map.addLayer(layer);
}

function buildRiverFloodLineColor(baseColor) {
  return ["match", ["get", "level"], 5, "#111111", 4, "#a900d6", 3, "#ef3340", 2, "#f4d000", baseColor];
}

function updateRiverFloodLayer(map, mode, data = {}) {
  const source = map?.getSource(RIVER_FLOOD_SOURCE_ID);
  if (!source?.setData) return;
  const visible = mode === "warnings" && data?.activeWarningView === "river";
  setGeoJsonSourceData(source, visible && data?.riverFlood?.riverFeatures
    ? data.riverFlood.riverFeatures
    : EMPTY_GEOJSON);
  RIVER_FLOOD_LAYERS.forEach((layerId) => {
    const visibility = visible ? "visible" : "none";
    if (map.getLayer(layerId) && map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
      map.setLayoutProperty(layerId, "visibility", visibility);
    }
  });
}
function updateWarningMunicipalityPaint(map, mode, data = {}) {
  if (!map || !WARNING_OVERLAY_LAYER_IDS.some((layerId) => map.getLayer(layerId))) return;

  if (mode !== "warnings" || ["kikikuru", "river"].includes(data?.activeWarningView)) {
    invalidateWarningFeatureStateUpdate(map);
    setWarningOverlayVisibility(map, null);
    getWarningFeatureStateCache(map).visibleChannel = null;
    setWarningHatchVisibility(map, false);
    return;
  }

  const activeAreas = getActiveWarningOverlayAreas(mode, data);
  const warningView = data?.activeWarningView === "early" ? "early" : "status";
  const cache = getWarningFeatureStateCache(map);
  const displayGeneration = ++cache.displayGeneration;

  if (VECTOR_BASE_MAP_ENABLED) {
    const levels = buildWarningLevelMap(activeAreas);
    const theme = map.getContainer().dataset.theme === "light" ? "light" : "dark";
    if (!areWarningLevelsEqual(cache.vectorLevels[warningView], levels)
      || cache.vectorPaintThemes[warningView] !== theme) {
      // Snapshot the data used by the expression. Later mutations of the
      // caller's array must not change the cached description of the paint.
      const areas = [...levels].map(([areaCode, level]) => ({ areaCode, level }));
      setWarningVectorPaint(map, warningView, areas);
      cache.vectorAreas[warningView] = areas;
      cache.vectorLevels[warningView] = levels;
      cache.vectorPaintThemes[warningView] = theme;
    }
    cache.visibleChannel = activeAreas.length ? warningView : null;
    setWarningOverlayVisibility(map, cache.visibleChannel);
    setWarningHatchVisibility(map,
      warningView === "status" && activeAreas.some((area) => area.level === "emergency"));
    return;
  }

  void updateWarningFeatureStates(map, activeAreas, warningView, { atomic: true }).then((applied) => {
    if (!applied || cache.displayGeneration !== displayGeneration) return;
    cache.visibleChannel = activeAreas.length ? warningView : null;
    setWarningOverlayVisibility(map, cache.visibleChannel);
    setWarningHatchVisibility(
      map,
      warningView === "status" && activeAreas.some((area) => area.level === "emergency")
    );
    map.triggerRepaint();
  });
}

function getWarningOverlayColorExpression(stateKey, theme, activeAreas = []) {
  const colors = {
    high: getEarlyWarningColor("high"),
    middle: getEarlyWarningColor("middle"),
    emergency: getWarningColor("emergency"),
    danger: getWarningColor("danger"),
    warning: getWarningColor("warning"),
    advisory: getWarningColor("advisory", theme)
  };
  if (VECTOR_BASE_MAP_ENABLED) {
    return buildWarningCodeExpression(activeAreas, colors, "rgba(0, 0, 0, 0)");
  }
  return [
    "match",
    ["feature-state", stateKey],
    "high",
    colors.high,
    "middle",
    colors.middle,
    "emergency",
    colors.emergency,
    "danger",
    colors.danger,
    "warning",
    colors.warning,
    "advisory",
    colors.advisory,
    "rgba(0, 0, 0, 0)"
  ];
}

function setWarningVectorPaint(map, warningView, activeAreas) {
  const layerId = warningView === "early" ? WARNING_EARLY_OVERLAY_LAYER_ID : WARNING_OVERLAY_LAYER_ID;
  const theme = map.getContainer().dataset.theme === "light" ? "light" : "dark";
  map.setPaintProperty(layerId, "fill-color",
    getWarningOverlayColorExpression(getWarningFeatureStateKey(warningView), theme, activeAreas));
  if (warningView === "status" && map.getLayer(WARNING_HATCH_LAYER_ID)) {
    map.setPaintProperty(WARNING_HATCH_LAYER_ID, "fill-opacity",
      buildWarningCodeExpression(activeAreas, { emergency: 1 }, 0));
  }
}

function getWarningOverlayOpacityExpression(warningView = "status") {
  const isEarly = warningView === "early";
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    4,
    isEarly ? 0.82 : 0.92,
    8,
    isEarly ? 0.88 : 0.96
  ];
}

function getWarningEmergencyHatchOpacityExpression() {
  return [
    "case",
    ["==", ["feature-state", WARNING_FEATURE_STATE_KEYS.status], "emergency"],
    1,
    0
  ];
}

function setWarningOverlayVisibility(map, warningView = null) {
  const visibleLayerIds = warningView === "early"
    ? WARNING_EARLY_OVERLAY_LAYER_IDS
    : warningView === "status"
      ? WARNING_STATUS_OVERLAY_LAYER_IDS
      : [];
  WARNING_OVERLAY_LAYER_IDS.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      const visibility = visibleLayerIds.includes(layerId) ? "visible" : "none";
      if (map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
  });
}

function getActiveWarningOverlayAreas(mode, data = {}) {
  if (mode !== "warnings" || ["kikikuru", "river"].includes(data?.activeWarningView)) return [];
  if (data?.activeWarningView === "early") {
    return Array.isArray(data?.earlyMunicipalityAreas)
      ? data.earlyMunicipalityAreas.filter((area) => area.level === "high" || area.level === "middle")
      : [];
  }
  const activeAreas = Array.isArray(data?.activeAreas) ? data.activeAreas : [];
  const riverReports = data?.riverFlood?.status === "ok" && Array.isArray(data.riverFlood.reports)
    ? data.riverFlood.reports
    : [];
  if (riverReports.length === 0) return activeAreas;

  const groupsByPrefecture = new Map();
  activeAreas.forEach((area) => {
    const prefecture = String(area?.prefecture ?? "");
    if (!groupsByPrefecture.has(prefecture)) groupsByPrefecture.set(prefecture, []);
    groupsByPrefecture.get(prefecture).push(area);
  });
  const groups = [...groupsByPrefecture.entries()].map(([prefecture, areas]) => ({ prefecture, areas }));
  return mergeRiverFloodWarningsIntoGroups(groups, riverReports).flatMap((group) => group.areas);
}

function getSelectableWarningAreas(mode, data = {}) {
  if (mode !== "warnings" || ["kikikuru", "river"].includes(data?.activeWarningView)) return [];
  if (data?.activeWarningView === "early") {
    return Array.isArray(data?.earlyMunicipalityAreas) ? data.earlyMunicipalityAreas : [];
  }
  return [
    ...(Array.isArray(data?.outlookAreas) ? data.outlookAreas : []),
    ...(Array.isArray(data?.activeAreas) ? data.activeAreas : [])
  ];
}

function getWarningFeatureStateCache(map) {
  const cached = warningFeatureStateCache.get(map);
  if (cached) return cached;
  const next = {
    displayGeneration: 0,
    visibleChannel: null,
    generations: { status: 0, early: 0 },
    levels: { status: new Map(), early: new Map() },
    vectorAreas: { status: [], early: [] },
    vectorLevels: { status: null, early: null },
    vectorPaintThemes: { status: null, early: null }
  };
  warningFeatureStateCache.set(map, next);
  return next;
}

function invalidateWarningFeatureStateUpdate(map) {
  if (!map) return;
  const cache = getWarningFeatureStateCache(map);
  cache.displayGeneration += 1;
  cache.generations.status += 1;
  cache.generations.early += 1;
}

async function updateWarningFeatureStates(map, activeAreas, warningView = "status", { atomic = false } = {}) {
  if (!map?.getSource(MUNICIPALITY_SOURCE_ID)) return false;
  const cache = getWarningFeatureStateCache(map);
  const channel = warningView === "early" ? "early" : "status";
  const stateKey = getWarningFeatureStateKey(channel);
  const generation = ++cache.generations[channel];
  const currentLevels = cache.levels[channel];

  try {
    const { operations } = planWarningFeatureStateChanges(currentLevels, activeAreas);
    const apply = (operation) => {
      const feature = municipalityStateTarget(operation.areaCode);
      if (operation.type === "remove") {
        map.removeFeatureState(feature, stateKey);
        currentLevels.delete(operation.areaCode);
        return;
      }
      map.setFeatureState(feature, { [stateKey]: operation.level });
      currentLevels.set(operation.areaCode, operation.level);
    };
    if (atomic) {
      // MapLibre consumes queued feature-state changes on the next render.
      operations.forEach(apply);
    } else {
      const result = await runWarningFeatureStateOperations(operations, {
        budgetMs: 7,
        maxPerFrame: getWarningFeatureStateBatchLimit(),
        yieldFrame: waitForMapUpdateTurn,
        isCurrent: () => cache.generations[channel] === generation,
        apply
      });
      if (!result.applied || cache.generations[channel] !== generation) return false;
    }
    return true;
  } catch (error) {
    console.warn("[MeteoScope] warning municipality state update failed", error);
    return false;
  }
}

function getWarningFeatureStateBatchLimit() {
  const deviceMemory = Number(globalThis.navigator?.deviceMemory);
  if (Number.isFinite(deviceMemory) && deviceMemory <= 2) return 32;
  if (Number.isFinite(deviceMemory) && deviceMemory >= 8) return 64;
  return 48;
}

function getWarningFeatureStateKey(warningView = "status") {
  return WARNING_FEATURE_STATE_KEYS[warningView === "early" ? "early" : "status"];
}

function waitForMapUpdateTurn() {
  return new Promise((resolve) => {
    if (document.hidden || typeof window.requestAnimationFrame !== "function") {
      window.setTimeout(resolve, 0);
      return;
    }
    window.requestAnimationFrame(resolve);
  });
}

function setWarningHatchVisibility(map, visible) {
  if (!map) return;
  WARNING_HATCH_LAYER_IDS.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      const visibility = visible ? "visible" : "none";
      if (map.getLayoutProperty?.(layerId, "visibility") !== visibility) {
        map.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
  });
}

function updateSnowDepthOverview(map, tileUrl) {
  const sourceId = "snow-depth-overview-source";
  const layerId = "snow-depth-overview-layer";
  const url = getSnowOverviewUrl(tileUrl);
  const source = map.getSource(sourceId);
  if (!url) {
    if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", "none");
    return;
  }
  if (source?.tiles?.[0] !== url) {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (source) map.removeSource(sourceId);
    map.addSource(sourceId, { type: "raster", tiles: [url], tileSize: 256, minzoom: 0, maxzoom: 3,
      bounds: [118, 20, 150, 48], attribution: "気象庁（解析積雪深）" });
    map.addLayer({ id: layerId, type: "raster", source: sourceId, maxzoom: 4,
      paint: { "raster-opacity": 1, "raster-fade-duration": 0, "raster-resampling": "nearest" }
    }, "jma-municipality-line");
  } else if (map.getLayer(layerId)) map.setLayoutProperty(layerId, "visibility", "visible");
}

function updateRadarLayer(map, mode, data = {}) {
  const radarTabVisible = mode === "radar"
    && !data?.weatherChartEnabled
    && !data?.lightningEnabled
    && !data?.weatherDistributionMode;
  const typhoonBulletinRadarVisible = mode === "typhoon"
    && data?.typhoonRadarOverlay?.visible === true;
  const amedasObservationRadarVisible = mode === "amedas" && Boolean(data?.radarTileUrl);
  const shouldShow = (radarTabVisible || typhoonBulletinRadarVisible || amedasObservationRadarVisible)
    && Boolean(data?.radarTileUrl);
  let renderer = rainRadarRenderers.get(map);
  if (!renderer && shouldShow) {
    renderer = createRadarFrameRenderer(map, {
      levels: RAIN_RADAR_ZOOM_LEVELS,
      sourcePrefix: RADAR_SOURCE_PREFIX,
      layerPrefix: RADAR_LAYER_PREFIX
    });
    rainRadarRenderers.set(map, renderer);
  }
  renderer?.update({
    visible: shouldShow,
    tileUrl: data?.radarTileUrl,
    nextTileUrl: radarTabVisible ? data?.radarNextTileUrl : null,
    opacity: amedasObservationRadarVisible ? 0.62 : (typhoonBulletinRadarVisible ? 0.78 : 0.9)
  });
}

function updateWeatherDistributionLayer(map, mode, data = {}) {
  const shouldShow = mode === "radar"
    && Boolean(data?.weatherDistributionMode)
    && Boolean(data?.weatherDistributionTileUrl);
  updateNowcastRasterLayer(map, {
    shouldShow,
    tileUrl: data?.weatherDistributionTileUrl,
    sourcePrefix: "weather-distribution-source-",
    layerPrefix: "weather-distribution-layer-",
    opacity: 0.88
  });
}

function setRadarVisible(map, isVisible) {
  if (rainRadarRenderers.has(map)) {
    if (!isVisible) rainRadarRenderers.get(map).hide();
    return;
  }
  setNowcastRasterVisible(map, RADAR_LAYER_PREFIX, isVisible);
}

function updateEstimatedIntensityLayer(map, mode, data = {}) {
  const earthquakes = data?.earthquakes ?? [];
  const selectedId = String(data?.selectedEarthquakeId ?? "");
  const earthquake = data?.selectedEarthquake
    ?? earthquakes.find((item) => String(item.id) === selectedId)
    ?? earthquakes[0];
  const images = earthquake?.estimatedIntensity?.images ?? [];
  const shouldShow = mode === "earthquake"
    && data?.earthquakeContentMode !== "volcano"
    && getEarthquakeMapView(data) === "recent"
    && data?.estimatedIntensityVisible !== false
    && images.length > 0;
  const key = images.length > 0
    ? `${earthquake.estimatedIntensity.id}:${images.map((image) => image.meshCode).join(",")}:${getObservationColorScheme("intensity")}`
    : "";
  const current = estimatedIntensityLayerStateByMap.get(map);

  if (
    current?.key === key
    && current.entries.length === images.length
    && current.entries.every(({ layerId }) => map.getLayer(layerId))
  ) {
    current.visible = shouldShow;
    current.entries.forEach(({ layerId }) => {
      map.setLayoutProperty(layerId, "visibility", shouldShow ? "visible" : "none");
    });
    return;
  }

  removeEstimatedIntensityLayers(map, current?.entries ?? []);
  estimatedIntensityLayerStateByMap.delete(map);
  if (!shouldShow || !key || images.length === 0) return;

  const scheme = getObservationColorScheme("intensity");
  const state = { key, entries: [], visible: shouldShow };
  estimatedIntensityLayerStateByMap.set(map, state);
  ensureEstimatedIntensityProtocol();
  void Promise.all(images.map((image) => getRecoloredEstimatedIntensityImageData(image.url)))
    .then((recoloredImages) => {
      if (estimatedIntensityLayerStateByMap.get(map) !== state) return;
      recoloredImages.forEach((imageData, index) => {
        if (!imageData) return;
        const image = images[index];
        const sourceId = `${ESTIMATED_INTENSITY_SOURCE_PREFIX}-${index}`;
        const layerId = `${ESTIMATED_INTENSITY_LAYER_PREFIX}-${index}`;
        const protocolKey = encodeURIComponent(`${scheme}:${image.url}`);
        const protocolUrl = `${ESTIMATED_INTENSITY_PROTOCOL}://${protocolKey}`;
        estimatedIntensityImageDataByKey.set(protocolKey, imageData);
        removeMapLayerAndSource(map, layerId, sourceId);
        map.addSource(sourceId, {
          type: "image",
          url: protocolUrl,
          coordinates: image.coordinates
        });
        map.addLayer({
          id: layerId,
          type: "raster",
          source: sourceId,
          layout: {
            visibility: state.visible ? "visible" : "none"
          },
          paint: {
            "raster-opacity": 0.88,
            "raster-fade-duration": 0,
            "raster-resampling": "nearest"
          }
        }, map.getLayer("sample-line") ? "sample-line" : undefined);
        state.entries.push({ sourceId, layerId });
      });
      if (state.entries.length === 0 && estimatedIntensityLayerStateByMap.get(map) === state) {
        estimatedIntensityLayerStateByMap.delete(map);
      }
    })
    .catch(() => {
      if (estimatedIntensityLayerStateByMap.get(map) === state) {
        estimatedIntensityLayerStateByMap.delete(map);
      }
    });
}

function ensureEstimatedIntensityProtocol() {
  if (estimatedIntensityProtocolRegistered) return;
  maplibregl.addProtocol(ESTIMATED_INTENSITY_PROTOCOL, async ({ url }) => {
    const prefix = `${ESTIMATED_INTENSITY_PROTOCOL}://`;
    const protocolKey = String(url ?? "").startsWith(prefix)
      ? String(url).slice(prefix.length)
      : "";
    const imageData = estimatedIntensityImageDataByKey.get(protocolKey);
    if (!imageData) {
      throw new Error("Estimated intensity image data is unavailable.");
    }
    return { data: imageData.slice(0) };
  });
  estimatedIntensityProtocolRegistered = true;
}

function removeEstimatedIntensityLayers(map, entries) {
  [...entries].reverse().forEach(({ layerId, sourceId }) => {
    removeMapLayerAndSource(map, layerId, sourceId);
  });
}

function removeMapLayerAndSource(map, layerId, sourceId) {
  if (map.getLayer(layerId)) map.removeLayer(layerId);
  if (map.getSource(sourceId)) map.removeSource(sourceId);
}

function updateLightningLayer(map, mode, data = {}) {
  const shouldShow = mode === "radar"
    && data?.lightningEnabled
    && Boolean(data?.lightningTileUrl);
  updateNowcastRasterLayer(map, {
    shouldShow,
    tileUrl: data?.lightningTileUrl,
    sourcePrefix: LIGHTNING_SOURCE_PREFIX,
    layerPrefix: LIGHTNING_LAYER_PREFIX,
    opacity: 0.92,
    zoomLevels: LIGHTNING_RADAR_ZOOM_LEVELS
  });
}

function updateLightningObservationLayer(map, mode, data = {}) {
  const shouldShow = mode === "radar"
    && data?.lightningEnabled
    && Boolean(data?.lightningObservationUrl);
  const source = map.getSource(LIGHTNING_OBSERVATION_SOURCE_ID);

  if (!shouldShow) {
    setLightningObservationVisible(map, false);
    return;
  }

  if (source?.setData) {
    if (lightningObservationUrlByMap.get(map) !== data.lightningObservationUrl) {
      source.setData(data.lightningObservationUrl);
      lightningObservationUrlByMap.set(map, data.lightningObservationUrl);
    }
    setLightningObservationVisible(map, true);
    moveLightningObservationLayersToFront(map);
    return;
  }

  map.addSource(LIGHTNING_OBSERVATION_SOURCE_ID, {
    type: "geojson",
    data: data.lightningObservationUrl,
    attribution: "気象庁"
  });
  lightningObservationUrlByMap.set(map, data.lightningObservationUrl);
  map.addLayer({
    id: LIGHTNING_OBSERVATION_LAYER_IDS[0],
    type: "symbol",
    source: LIGHTNING_OBSERVATION_SOURCE_ID,
    layout: {
      "text-field": "+",
        "text-font": ["Noto Sans JP"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 0, 6, 4, 12, 10, 22],
      "text-allow-overlap": true,
      "text-ignore-placement": true
    },
    paint: {
      "text-color": "#faf500",
      "text-halo-color": "#303030",
      "text-halo-width": 1.5
    },
    filter: ["==", ["get", "type"], 4]
  });
  map.addLayer({
    id: LIGHTNING_OBSERVATION_LAYER_IDS[1],
    type: "circle",
    source: LIGHTNING_OBSERVATION_SOURCE_ID,
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 1, 4, 2.2, 10, 3.8],
      "circle-color": "#faf500",
      "circle-stroke-color": "#303030",
      "circle-stroke-width": 1.1
    },
    filter: ["!=", ["get", "type"], 4]
  });
  moveLightningObservationLayersToFront(map);
}

function setLightningObservationVisible(map, isVisible) {
  LIGHTNING_OBSERVATION_LAYER_IDS.forEach((layerId) => {
    if (map?.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", isVisible ? "visible" : "none");
    }
  });
}

function moveLightningObservationLayersToFront(map) {
  LIGHTNING_OBSERVATION_LAYER_IDS.forEach((layerId) => {
    if (map?.getLayer(layerId)) map.moveLayer(layerId);
  });
}

function updateNowcastRasterLayer(map, {
  shouldShow,
  tileUrl,
  sourcePrefix,
  layerPrefix,
  opacity,
  zoomLevels = RADAR_ZOOM_LEVELS
}) {
  if (!shouldShow || !tileUrl) {
    setNowcastRasterVisible(map, layerPrefix, false, zoomLevels);
    return;
  }

  const firstLevel = zoomLevels[0];
  const sourceId = getNowcastSourceId(sourcePrefix, firstLevel.id);
  const expectedTileUrl = getRadarTileUrl(tileUrl, firstLevel);
  const currentSource = map.getSource(sourceId);
  if (currentSource && currentSource.tiles?.[0] === expectedTileUrl) {
    setNowcastRasterVisible(map, layerPrefix, true, zoomLevels);
    return;
  }

  removeNowcastRasterLayer(map, sourcePrefix, layerPrefix, zoomLevels);
  zoomLevels.forEach((level) => {
    const { z, minzoom, maxzoom } = level;
    const levelSourceId = getNowcastSourceId(sourcePrefix, level.id);
    const layerId = getNowcastLayerId(layerPrefix, level.id);
    map.addSource(levelSourceId, {
      type: "raster",
      tiles: [getRadarTileUrl(tileUrl, level)],
      tileSize: level.tileSize ?? 256,
      minzoom: 0,
      maxzoom: z,
      bounds: [118, 20, 150, 48],
      attribution: "気象庁"
    });
    map.addLayer({
      id: layerId,
      type: "raster",
      source: levelSourceId,
      minzoom,
      maxzoom,
      paint: {
        "raster-opacity": opacity,
        "raster-fade-duration": 0,
        "raster-resampling": "nearest"
      }
    }, "jma-municipality-line");
  });
}

function setNowcastRasterVisible(map, layerPrefix, isVisible, zoomLevels = RADAR_ZOOM_LEVELS) {
  zoomLevels.forEach(({ id }) => {
    const layerId = getNowcastLayerId(layerPrefix, id);
    if (map?.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", isVisible ? "visible" : "none");
    }
  });
}

function removeNowcastRasterLayer(map, sourcePrefix, layerPrefix, zoomLevels) {
  [...zoomLevels].reverse().forEach(({ id }) => {
    const layerId = getNowcastLayerId(layerPrefix, id);
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    const sourceId = getNowcastSourceId(sourcePrefix, id);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
  });
}

function getNowcastSourceId(prefix, id) {
  return `${prefix}${id}`;
}

function getNowcastLayerId(prefix, id) {
  return `${prefix}${id}`;
}

function getRadarTileUrl(tileUrl, level) {
  return tileUrl.replace("{z}", String(level.z));
}

function updateWeatherChartSatelliteLayer(map, mode, data = {}) {
  const satellite = data?.weatherChartSatellite;
  const frame = satellite?.frame;
  const shouldShow = mode === "radar"
    && Boolean(satellite?.enabled)
    && Boolean(frame?.tileUrl);
  const current = himawariSatelliteLayerStateByMap.get(map);
  const source = map.getSource(HIMAWARI_SATELLITE_SOURCE_ID);

  if (!shouldShow) {
    if (map.getLayer(HIMAWARI_SATELLITE_LAYER_ID)) {
      map.setLayoutProperty(HIMAWARI_SATELLITE_LAYER_ID, "visibility", "none");
    }
    return;
  }

  const area = satellite.area ?? "fd";
  const isFullDisk = area === "fd";
  const tileUrl = isFullDisk ? getHimawariGlobeTileUrl(frame.tileUrl) : frame.tileUrl;
  if (!source || current?.area !== area || !map.getLayer(HIMAWARI_SATELLITE_LAYER_ID)) {
    removeMapLayerAndSource(map, HIMAWARI_SATELLITE_LAYER_ID, HIMAWARI_SATELLITE_SOURCE_ID);
    map.addSource(HIMAWARI_SATELLITE_SOURCE_ID, {
      type: "raster",
      tiles: [tileUrl],
      tileSize: isFullDisk ? HIMAWARI_GLOBE_TILE_SIZE : HIMAWARI_TILE_SIZE,
      minzoom: HIMAWARI_MIN_TILE_ZOOM,
      maxzoom: HIMAWARI_AREAS[area].maxZoom,
      ...(isFullDisk ? {} : { bounds: [118, 21.92, 150, 48] })
    });
    if (isFullDisk) {
      // Globes preserve their size when panned toward a pole by lowering the
      // internal zoom. The smaller display tile size keeps JMA's z3 tiles in
      // range there. Correct that bias once MapLibre enables variable detail.
      map.getSource(HIMAWARI_SATELLITE_SOURCE_ID).calculateTileZoom = (centerZoom) =>
        Math.max(HIMAWARI_MIN_TILE_ZOOM, centerZoom - HIMAWARI_GLOBE_TILE_ZOOM_OFFSET);
    }
    map.addLayer({
      id: HIMAWARI_SATELLITE_LAYER_ID,
      type: "raster",
      source: HIMAWARI_SATELLITE_SOURCE_ID,
      layout: { visibility: "visible" },
      paint: {
        "raster-opacity": 0.58,
        "raster-fade-duration": 0
      }
    }, map.getLayersOrder().find(id => id.startsWith(RADAR_LAYER_PREFIX)
      || id === MUNICIPALITY_LINE_LAYER_ID || id === "weather-chart-isobar-line"));
    himawariSatelliteLayerStateByMap.set(map, { area, tileUrl });
    return;
  }

  if (current.tileUrl !== tileUrl) {
    source.setTiles([tileUrl]);
    current.tileUrl = tileUrl;
  }
  map.setLayoutProperty(HIMAWARI_SATELLITE_LAYER_ID, "visibility", "visible");
}

function updateWeatherChartLayer(map, mode, data = {}) {
  const satellite = data?.weatherChartSatellite;
  const satelliteWeatherChart = satellite?.enabled && satellite.weatherChartOverlayEnabled
    ? satellite.weatherChartFrame
    : null;
  const weatherChart = data?.weatherChartEnabled ? data.weatherChart : satelliteWeatherChart;
  const shouldShow = mode === "radar" && weatherChart?.featureCount > 0;
  if (!shouldShow) {
    setWeatherChartVisible(map, false);
    return;
  }

  setGeoJsonSourceData(map.getSource(WEATHER_CHART_LINE_SOURCE_ID), weatherChart.lines ?? EMPTY_GEOJSON);
  setGeoJsonSourceData(map.getSource(WEATHER_CHART_POINT_SOURCE_ID), weatherChart.points ?? EMPTY_GEOJSON);
  setWeatherChartVisible(map, true);
}

function setWeatherChartVisible(map, isVisible) {
  WEATHER_CHART_LAYERS.forEach((layerId) => {
    if (map?.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", isVisible ? "visible" : "none");
    }
  });
}

function setRadarOverlayZoomLimit(map, mode, data = {}, skiResortsVisible = false) {
  if (!map?.setMaxZoom) return;

  const weatherChartVisible = mode === "radar"
    && (data?.weatherChartEnabled
      ? data?.weatherChart?.featureCount > 0
      : data?.weatherChartSatellite?.enabled
        && data?.weatherChartSatellite?.weatherChartOverlayEnabled
        && data?.weatherChartSatellite?.weatherChartFrame?.featureCount > 0);
  const satelliteVisible = mode === "radar"
    && Boolean(data?.weatherChartSatellite?.enabled)
    && Boolean(data?.weatherChartSatellite?.frame?.tileUrl);
  const lightningVisible = mode === "radar"
    && data?.lightningEnabled
    && Boolean(data?.lightningTileUrl);
  const weatherDistributionVisible = mode === "radar"
    && Boolean(data?.weatherDistributionMode)
    && Boolean(data?.weatherDistributionTileUrl);
  const maxZoom = weatherChartVisible || satelliteVisible
    ? WEATHER_CHART_MAX_ZOOM
    : lightningVisible
      ? LIGHTNING_MAX_ZOOM
      : weatherDistributionVisible
        ? 10
        : mode === "earthquake"
          ? EARTHQUAKE_MAX_ZOOM
          : mode === "amedas" && skiResortsVisible
            ? SKI_RESORT_MAX_ZOOM
            : DEFAULT_VIEW.maxZoom;
  if (radarOverlayZoomLimitCache.get(map) === maxZoom) return;

  radarOverlayZoomLimitCache.set(map, maxZoom);
  map.setMaxZoom(maxZoom);

  if (map.getZoom() > maxZoom) {
    map.easeTo({
      zoom: maxZoom,
      duration: 260,
      essential: true
    });
  }
}

function updateKikikuruLayer(map, mode, data = {}) {
  const isVisible = mode === "warnings" && data?.activeWarningView === "kikikuru";
  const tileUrls = data?.kikikuru?.tileUrls ?? {};
  const activeLayerIds = getActiveKikikuruLayerIds(data?.activeKikikuruLayer);

  if (!isVisible || Object.keys(tileUrls).length === 0) {
    setKikikuruVisible(map, false);
    return;
  }

  KIKIKURU_ELEMENTS.forEach((element) => {
    const tileUrl = tileUrls[element.id];
    if (!activeLayerIds.has(element.id)) {
      setKikikuruElementVisible(map, element.id, false);
      return;
    }
    if (!tileUrl) return;
    KIKIKURU_ZOOM_LEVELS.forEach((level) => {
      ensureKikikuruRasterLayer(map, element, level, getKikikuruTileUrl(tileUrl, level));
    });
  });

  setKikikuruVisible(map, true, activeLayerIds);
}

function ensureKikikuruRasterLayer(map, element, level, tileUrl) {
  const sourceId = getKikikuruSourceId(element.id, level.id);
  const layerId = getKikikuruLayerId(element.id, level.id);
  const cachedTileUrl = kikikuruTileUrlCache.get(sourceId);

  if (!map.getSource(sourceId)) {
    addKikikuruRasterSourceAndLayer(map, element, level, tileUrl);
    kikikuruTileUrlCache.set(sourceId, tileUrl);
    return;
  }

  if (!map.getLayer(layerId)) {
    addKikikuruRasterLayer(map, element, level);
  }

  if (!cachedTileUrl) {
    kikikuruTileUrlCache.set(sourceId, tileUrl);
    return;
  }

  if (cachedTileUrl && cachedTileUrl !== tileUrl && !map.isMoving()) {
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    map.removeSource(sourceId);
    addKikikuruRasterSourceAndLayer(map, element, level, tileUrl);
    kikikuruTileUrlCache.set(sourceId, tileUrl);
  }
}

function addKikikuruRasterSourceAndLayer(map, element, level, tileUrl) {
  const sourceId = getKikikuruSourceId(element.id, level.id);
  map.addSource(sourceId, {
    type: "raster",
    tiles: [tileUrl],
    tileSize: level.tileSize,
    minzoom: level.z,
    maxzoom: level.z,
    bounds: [118, 20, 150, 48],
    attribution: "気象庁"
  });
  addKikikuruRasterLayer(map, element, level);
}

function addKikikuruRasterLayer(map, element, level) {
  const layerId = getKikikuruLayerId(element.id, level.id);
  if (map.getLayer(layerId)) return;
  map.addLayer({
    id: layerId,
    type: "raster",
    source: getKikikuruSourceId(element.id, level.id),
    minzoom: level.minzoom,
    maxzoom: level.maxzoom,
    paint: {
      "raster-opacity": element.opacity ?? 0.8,
      "raster-fade-duration": 0,
      "raster-resampling": "nearest"
    }
  }, "jma-municipality-line");
}

function setKikikuruVisible(map, isVisible, activeLayerIds = null) {
  KIKIKURU_ELEMENTS.forEach((element) => {
    const shouldShow = isVisible && (!activeLayerIds || activeLayerIds.has(element.id));
    setKikikuruElementVisible(map, element.id, shouldShow);
  });
}

function setKikikuruElementVisible(map, elementId, isVisible) {
  KIKIKURU_ZOOM_LEVELS.forEach((level) => {
    const layerId = getKikikuruLayerId(elementId, level.id);
    if (map?.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", isVisible ? "visible" : "none");
    }
  });
}

function getActiveKikikuruLayerIds(activeLayer) {
  return new Set([activeLayer === "inund" ? "inund" : "land"]);
}

function getKikikuruSourceId(id, zoomId) {
  return `${KIKIKURU_SOURCE_PREFIX}-${id}-${zoomId}`;
}

function getKikikuruLayerId(id, zoomId) {
  return `${KIKIKURU_LAYER_PREFIX}-${id}-${zoomId}`;
}

function getKikikuruTileUrl(tileUrl, level) {
  return tileUrl.replace("{z}", String(level.z));
}

function createEmptyFeatureCollection() {
  return {
    type: "FeatureCollection",
    features: []
  };
}

function createEewFeatureCollection(events, now = Date.now(), onWaveInRange) {
  const features = [];
  (Array.isArray(events) ? events : [events]).forEach((eew) => {
    if (!eew || eew.isCancel || !Array.isArray(eew.coordinates) || eew.coordinates.length !== 2) return;
    if (eew.coordinates.some(value => value == null || String(value).trim() === "")) return;
    const [longitude, latitude] = eew.coordinates.map(Number);
    const originTimestamp = Date.parse(eew.originTime ?? "");
    const depthKm = Number(eew.isSimulation ? (eew.simulationWaveDepthKm ?? eew.depth) : eew.depth);
    if (![longitude, latitude].every(Number.isFinite)) return;
    const marker = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [longitude, latitude] },
      properties: {
        featureType: "hypocenter",
        eventId: eew.eventId,
        uncertain: eew.hypocenterMarkerUncertain ?? Boolean(eew.isAssumption || eew.isOnePointDetection),
        reliability: eew.hypocenterReliability ?? "unknown"
      }
    };
    if (!eew.waveOnly) features.push(marker);
    if (!eew.canRenderWaves || (!eew.isSimulation && !Number.isFinite(originTimestamp)) || !Number.isFinite(depthKm)) return;
    const elapsedSeconds = eew.isSimulation
      ? Number(eew.simulationElapsedSeconds)
      : Math.max(0, (now - originTimestamp) / 1000);
    const waveSources = eew.isSimulation && Array.isArray(eew.simulationWaveSources)
      ? eew.simulationWaveSources
      : [{ coordinates: [longitude, latitude], ruptureDelaySec: 0 }];
    const finiteSource = waveSources.length > 1;
    const circlesByWave = { P: [], S: [] };
    const outOfRangeWaves = new Set();
    waveSources.forEach((source) => {
      const sourceElapsed = elapsedSeconds - source.ruptureDelaySec;
      if (!Number.isFinite(sourceElapsed) || sourceElapsed < 0) return;
      const waveDistances = getJma2001WaveDistances(source.depthKm ?? depthKm, sourceElapsed);
      if (!waveDistances) return;
      const { pDistanceKm, sDistanceKm } = waveDistances;
      const waveDefinitions = [
        { type: "P", surfaceRadiusKm: pDistanceKm },
        { type: "S", surfaceRadiusKm: sDistanceKm }
      ];

      waveDefinitions.forEach(({ type, surfaceRadiusKm }) => {
        if (surfaceRadiusKm === null) { outOfRangeWaves.add(type); return; }
        if (!Number.isFinite(surfaceRadiusKm) || surfaceRadiusKm < 1 || surfaceRadiusKm > 2_500) return;
        const rawRing = createGeodesicCircle(source.coordinates, surfaceRadiusKm);
        const ring = eew.isSimulation ? unwrapLineAtAntimeridian(rawRing) : rawRing;
        circlesByWave[type].push({ center: source.coordinates, radius: surfaceRadiusKm, ring });
      });
    });
    for (const waveType of ["P", "S"]) {
      // Later sources' interior circles cannot replace an out-of-range front.
      if (outOfRangeWaves.has(waveType)) continue;
      for (const circle of circlesByWave[waveType]) features.push({
        type: "Feature", geometry: { type: "Polygon", coordinates: [circle.ring] },
        properties: { featureType: finiteSource ? "wave-fill" : "wave", waveType, eventId: eew.eventId }
      });
      if (finiteSource) {
        const arcs = exposedWavefrontArcs(circlesByWave[waveType]);
        if (arcs.length) features.push({ type: "Feature", geometry: { type: "MultiLineString", coordinates: arcs }, properties: { featureType: "wave-front", waveType, eventId: eew.eventId } });
      }
    }
    if (outOfRangeWaves.size < 2) {
      if (eew.waveOnly) features.push(marker);
      onWaveInRange?.(eew);
    }
  });

  return { type: "FeatureCollection", features };
}

function getJma2001WaveDistances(depthKm, elapsedSeconds) {
  if (jma2001WaveDistanceCalculator) {
    return jma2001WaveDistanceCalculator(depthKm, elapsedSeconds);
  }

  void loadJma2001WaveDistanceCalculator();
  return null;
}

function loadJma2001WaveDistanceCalculator() {
  return jma2001WaveDistanceLoadPromise ??= import("../eew/jma2001TravelTime.js")
    .then((module) => {
      jma2001WaveDistanceCalculator = module.getWaveDistancesByJma2001;
      return jma2001WaveDistanceCalculator;
    })
    .catch((error) => {
      console.warn("[MeteoScope] JMA2001 travel-time table load failed", error);
      jma2001WaveDistanceLoadPromise = null;
      return null;
    });
}

function createGeodesicCircle(center, radiusKm, steps = 96) {
  const coordinates = Array.from({ length: steps }, (_, index) => (
    destinationPoint(center, radiusKm, index * (360 / steps))
  ));
  coordinates.push(coordinates[0]);
  return coordinates;
}

function createSampleFeatureCollection(mode, data = {}, now) {
  if (mode === "amedas") return createAmedasFeatureCollection(data);
  if (mode === "earthquake") {
    return {
      type: "FeatureCollection",
      features: createEarthquakeFeatures(data, now)
    };
  }
  return EMPTY_GEOJSON;
}

function createAmedasFeatureCollection(data = {}) {
  const points = data?.points;
  if (!Array.isArray(points)) return EMPTY_GEOJSON;

  const metricId = data.activeMetric ?? "temperature";
  const zeroVisibilityKey = data.amedasZeroValuesVisible ? 1 : 0;
  const cacheKey = `${metricId}|${data.precipitationPeriod ?? ""}|${data.latestTime ?? ""}|${zeroVisibilityKey}|${getObservationColorScheme("amedas")}`;
  let collections = amedasFeatureCollectionCache.get(points);
  const cached = collections?.get(cacheKey);
  if (cached) return cached;

  const collection = {
    type: "FeatureCollection",
    features: createAmedasFeatures(data)
  };
  collections ??= new Map();
  collections.set(cacheKey, collection);
  amedasFeatureCollectionCache.set(points, collections);
  return collection;
}

function setGeoJsonSourceData(source, data) {
  if (!source?.setData || geoJsonSourceDataCache.get(source) === data) return;
  source.setData(data);
  geoJsonSourceDataCache.set(source, data);
}

function createAmedasFeatures(data) {
  const metric = AMEDAS_METRICS.find((item) => item.id === data?.activeMetric) ?? AMEDAS_METRICS[0];
  const usesBars = supportsAmedasObservationBars(metric.id);
  const showZero = data?.amedasZeroValuesVisible === true;
  return (data?.points ?? []).flatMap((point) => {
    const value = point.values?.[metric.id];
    const hasValue = Number.isFinite(value);
    const showUnavailable = !hasValue && hasAmedasObservationElement(point, metric.id);
    if (!hasValue && !showUnavailable) return [];
    if (hasValue && metric.id === "precipitation" && value < 0.1 && !(value === 0 && showZero)) return [];
    if (hasValue && metric.id === "snow" && value < 1 && !(value === 0 && showZero)) return [];
    if (metric.id === "wind" && value === 0 && !showZero) return [];
    if (metric.id === "wind" && hasValue && value > 0 && !Number.isFinite(point.windDirection)) return [];
    const color = !hasValue || (value === 0 && metric.id !== "temperature")
      ? "#565b62"
      : getAmedasColor(metric.id, value, data?.precipitationPeriod);
    const isWindArrow = metric.id === "wind" && hasValue && value > 0;
    const valueLabel = hasValue ? formatAmedasValue(value) : "—";
    const textColor = getAmedasTextColor(color);
    const stationName = getCurrentLanguage() === "en" ? (point.nameEn || localizeText(point.name)) : point.name;

    return [{
      type: "Feature",
      geometry: { type: "Point", coordinates: point.coordinates },
      properties: {
        color,
        markerType: isWindArrow ? "wind" : "amedas",
        markerScaleMode: isWindArrow ? "fixed" : "amedas-zoom",
        rotation: isWindArrow ? getWindArrowRotation(point.windDirection) : 0,
        radius: metric.id === "wind" && (!hasValue || value === 0) ? 8.5 : getAmedasRadius(metric.id, value),
        strokeWidth: 0,
        sortKey: getAmedasSortKey(metric.id, value),
        stationId: point.id,
        label: isWindArrow
          ? `${stationName} ${formatAmedasValue(value)}${metric.unit}`
          : stationName,
        amedasValueLabel: isWindArrow ? "" : valueLabel,
        amedasMarkerImage: isWindArrow ? "" : getAmedasValueMarkerId(valueLabel, color, textColor),
        amedasTextColor: textColor,
        ...(usesBars ? { amedasBarValue: value, amedasBarUnit: metric.unit } : {}),
        popup: buildAmedasPopup(point, metric, value, data?.latestTime)
      }
    }];
  });
}

function hasAmedasObservationElement(point, metricId) {
  const elementIndex = AMEDAS_OBSERVATION_ELEMENT_INDEX[metricId];
  if (elementIndex === undefined) return false;
  const elementCode = point?.elements?.[elementIndex];
  return typeof elementCode === "string" && elementCode !== "0";
}

function getAmedasSortKey(metricId, value) {
  // Draw measured snow above zero and unavailable markers when symbols overlap.
  if (metricId === "snow") return Number.isFinite(value) ? (value > 0 ? value : -1) : -2;
  return metricId === "temperature" || metricId === "precipitation" || metricId === "wind" ? value : 0;
}

function buildTsunamiPendingPointSizeExpression(size) {
  return [
    "interpolate", ["linear"], ["zoom"],
    4, ["case", ["==", ["get", "label"], "観測中"], ["*", size, 0.45], size],
    8, size
  ];
}

function buildCircleZoomExpression({
  zoomStops,
  fallbackValue,
  createValue,
  overrideProperty = null
}) {
  const scaleMode = ["get", "markerScaleMode"];
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ...zoomStops.flatMap(([zoom, amedasValue, earthquakeValue]) => [
      zoom,
      overrideProperty ? [
        "case",
        ["has", overrideProperty],
        ["get", overrideProperty],
        [
          "case",
          ["==", scaleMode, "amedas-zoom"],
          createValue(amedasValue),
          ["==", scaleMode, "earthquake-zoom"],
          createValue(earthquakeValue),
          fallbackValue
        ]
      ] : [
        "case",
        ["==", scaleMode, "amedas-zoom"],
        createValue(amedasValue),
        ["==", scaleMode, "earthquake-zoom"],
        createValue(earthquakeValue),
        fallbackValue
      ]
    ])
  ];
}

function createEarthquakeFeatures(data, now = Date.now()) {
  if (data?.earthquakeContentMode === "volcano") {
    const reports = [...(data?.mapVolcanoes ?? data?.reports ?? [])];
    const selectedVolcanoCode = String(data?.selectedVolcanoCode ?? "");
    const selectedVolcano = reports.find((report) =>
      String(report?.volcanoCode ?? report?.code ?? "") === selectedVolcanoCode
    ) ?? getHighestPriorityVolcanoReport(reports);
    const activeVolcanoCode = String(selectedVolcano?.volcanoCode ?? selectedVolcano?.code ?? "");
    const ashForecasts = getAvailableVolcanoAshForecasts(selectedVolcano);
    const ashForecastIndex = Math.max(0, Math.min(
      ashForecasts.length - 1,
      Number(data?.selectedVolcanoAshForecastIndex) || 0
    ));
    const ashForecast = ashForecasts[ashForecastIndex];
    const ashFeatures = getVolcanoAshfallAreasForDisplay(ashForecast).map((area) => ({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [area.polygon, ...(Array.isArray(area.holes) ? area.holes : [])]
      },
      properties: {
        color: ashfallColor(area),
        fillOpacity: area.category === "small-cinders"
          ? VOLCANO_SMALL_CINDERS_STYLE.opacity
          : getVolcanoAshfallLevel(area.amount).opacity,
        lineWidth: area.category === "small-cinders" ? VOLCANO_SMALL_CINDERS_STYLE.lineWidth : 1.4,
        markerType: "ashfall",
        volcanoCode: activeVolcanoCode
      }
    }));
    const volcanoFeatures = reports
      .sort((left, right) => (Number(left.alertPriority || left.level) || 0) - (Number(right.alertPriority || right.level) || 0))
      .flatMap((report) => {
      if (!Array.isArray(report?.coordinates)) return [];
      const level = Math.max(0, Math.min(5, Number(report.level) || 0));
      const priority = Math.max(0, Math.min(5, Number(report.alertPriority || level) || 0));
      return [{
        type: "Feature",
        geometry: { type: "Point", coordinates: report.coordinates },
        properties: {
          color: getVolcanoMarkerColor(priority),
          opacity: 0.9,
          strokeWidth: 1.5,
          markerType: "volcano",
          level: priority,
          selected: String(report.volcanoCode ?? report.code ?? "") === activeVolcanoCode,
          volcanoName: formatVolcanoMapName(report.volcanoName),
          volcanoCode: String(report.volcanoCode ?? report.code ?? ""),
          markerScaleMode: "fixed",
          radius: 7 + Math.max(0, level - 1),
          sortKey: (String(report.volcanoCode ?? report.code ?? "") === activeVolcanoCode ? 1000 : 100) + priority,
          label: ""
        }
      }];
    });
    return [...ashFeatures, ...volcanoFeatures];
  }
  if (getEarthquakeMapView(data) === "world") {
    const en = getCurrentLanguage() === "en";
    return (data.worldEarthquakes ?? []).map((event) => {
      const selected = event.id === data.selectedWorldEarthquakeId;
      const recent = isRecentWorldEarthquake(event.time, now);
      const place = getWorldEarthquakePlace(event, en);
      const depth = formatWorldEarthquakeDepth(event.depthKm, en, { compact: true });
      const radius = clampNumber(event.magnitude - 0.5, 4, 9);
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: event.coordinates },
        properties: {
          markerType: "world-earthquake",
          worldEarthquakeId: event.id,
          worldEarthquakeSelected: selected,
          color: recent ? WORLD_EARTHQUAKE_RECENT_COLOR : selected ? WORLD_EARTHQUAKE_SELECTED_COLOR : WORLD_EARTHQUAKE_MARKER_COLOR,
          ...(selected && recent ? { strokeColor: WORLD_EARTHQUAKE_SELECTED_COLOR } : {}),
          radius: radius + (selected ? 3 : 0),
          strokeWidth: selected ? 2 : 0.8,
          sortKey: selected ? 100 : event.magnitude + (recent ? 10 : 0),
          popup: buildEarthquakeMapCard({
            title: place,
            time: `${event.eventTime} JST`,
            facts: [
              [en ? "Magnitude" : "規模", `M${event.magnitude}`],
              [en ? "Depth" : "深さ", depth || (en ? "Unknown" : "不明")]
            ],
            note: "USGS"
          })
        }
      };
    });
  }
  if (getEarthquakeMapView(data) === "distribution") {
    const is3D = data?.distribution3DEnabled === true;
    const showCoordinateEventCount = !is3D
      && data?.distribution?.selectedSource === "jma-xml"
      && data?.distribution?.rangeMode !== true;
    const distributionItems = is3D
      ? (data?.distributionItems ?? [])
      : groupHypocenterItemsByCoordinate(data?.distributionItems ?? []);
    const distributionFeatures = distributionItems.flatMap((item) => {
      const longitude = Number(item.longitude);
      const latitude = Number(item.latitude);
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return [];
      const magnitude = is3D ? normalizeHypocenterMagnitude(item.magnitude) : item.maximumMagnitude;
      const depth = Number(item.depthKm);
      const coordinateEventCount = Math.max(1, Number(item.coordinateEventCount) || 1);
      return [{
        type: "Feature",
        geometry: { type: "Point", coordinates: [longitude, latitude] },
        properties: {
          color: getHypocenterDepthColor(Number.isFinite(depth) ? depth : null),
          opacity: is3D ? 0.2 : 0.68,
          strokeWidth: 0,
          markerType: "hypocenter-distribution",
          markerScaleMode: "fixed",
          radius: is3D ? 2.5 : getHypocenterMarkerRadius(magnitude),
          sortKey: magnitude ?? -10,
          label: "",
          coordinateEventCount,
          showCoordinateEventCount,
          distributionPlace: String(item.place ?? ""),
          distributionOriginTime: String(item.originTime ?? ""),
          distributionMagnitude: item.magnitude ?? null,
          distributionDepthKm: item.depthKm ?? null,
          ...(item.coordinateEvents ? { distributionCoordinateEvents: JSON.stringify(item.coordinateEvents) } : {})
        }
      }];
    });
    return [...createTideStationFeatures(data), ...distributionFeatures];
  }
  if (getEarthquakeMapView(data) === "history") {
    const selectedId = String(data?.selectedHistoricalEarthquakeId ?? "");
    const detailVisible = data?.historicalEarthquakeDetailVisible === true;
    const eventDetail = data?.selectedHistoricalEarthquakeDetail;
    const stations = detailVisible && eventDetail?.id === selectedId && eventDetail?.status === "ok"
      ? eventDetail.event?.stations ?? []
      : [];
    const historicalAreaFeatures = detailVisible && eventDetail?.id === selectedId && eventDetail?.status === "ok"
      ? createEarthquakeAreaShapes(eventDetail.event?.intensityAreaFeatures ?? [])
      : [];
    const historicalAreaMarkers = createEarthquakeAreaIntensityMarkers(historicalAreaFeatures);
    const historyItems = (data?.earthquakeArchiveItems ?? []).filter((item) => (
      !detailVisible || String(item.id) === selectedId
    ));
    const historyFeatures = historyItems.flatMap((item) => {
      const longitude = Number(item.longitude);
      const latitude = Number(item.latitude);
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return [];
      const selected = detailVisible && String(item.id) === selectedId;
      const magnitude = item?.magnitude == null ? Number.NaN : Number(item.magnitude);
      return [{
        type: "Feature",
        geometry: { type: "Point", coordinates: [longitude, latitude] },
        properties: {
          color: getEarthquakeIntensityColor(item.maxIntensity === "felt" ? "1" : item.maxIntensity),
          opacity: selected ? 1 : 0.64,
          strokeWidth: selected ? 2.5 : 0.7,
          markerType: selected ? "cross" : "hypocenter-distribution",
          isHistoricalEarthquake: true,
          earthquakeHistoryId: String(item.id),
          markerScaleMode: "fixed",
          radius: selected
            ? 10
            : Number.isFinite(magnitude) ? Math.max(4, Math.min(9, 2.5 + magnitude)) : 4,
          sortKey: selected ? 2_000 : (Number.isFinite(magnitude) ? magnitude : 0),
          label: "",
          popup: buildHistoricalEarthquakePopup(item)
        }
      }];
    });
    const observationFeatures = stations.flatMap((station) => {
      if (!Array.isArray(station.coordinates) || !station.intensity) return [];
      const rank = getEarthquakeIntensityRank(station.intensity);
      return [{
        type: "Feature",
        geometry: { type: "Point", coordinates: station.coordinates },
        properties: {
          color: getEarthquakeIntensityColor(station.intensity),
          markerType: "earthquake-station",
          isHistoricalEarthquake: true,
          markerScaleMode: "earthquake-zoom",
          radius: EARTHQUAKE_STATION_RADIUS,
          strokeWidth: EARTHQUAKE_STATION_STROKE_WIDTH,
          sortKey: rank,
          intensityKey: getEarthquakeIntensityMarkerKey(station.intensity),
          popup: buildHistoricalEarthquakeStationPopup(station, eventDetail.event.hypocenter)
        }
      }];
    });
    return [
      ...createTideStationFeatures(data),
      ...historyFeatures,
      ...historicalAreaFeatures,
      ...historicalAreaMarkers,
      ...observationFeatures
    ];
  }
  const tsunamiFeatures = (data?.tsunami?.mapFeatures ?? [])
    .filter((feature) => (
      data?.tideStationsVisible !== true
      || feature?.properties?.tsunamiPoint !== true
    ))
    .map((feature) => ({
      ...feature,
      properties: {
        ...(feature.properties ?? {}),
        color: feature.properties?.color ?? "#168bd2",
        lineWidth: feature.properties?.lineWidth ?? 3
      }
    }));
  if (getEarthquakeMapView(data) === "tsunami") {
    const epicenters = (data.tsunami?.earthquakes ?? []).flatMap((earthquake) => (
      createEarthquakeEpicenterFeatures(earthquake, () => buildEarthquakeMapCard({
        title: formatEarthquakeHypocenterText(earthquake, localizeText("震源")),
        description: localizeText("津波の原因となった地震"),
        time: earthquake.eventTime ? `${localizeText("発生")} ${earthquake.eventTime}` : "",
        facts: [
          [localizeText("規模"), earthquake.magnitude || "--"],
          [localizeText("深さ"), formatEarthquakeDepthText(earthquake.depth)]
        ]
      }))
    ));
    return [...tsunamiFeatures, ...epicenters];
  }
  const earthquakes = data?.earthquakes ?? [];
  const selectedId = String(data?.selectedEarthquakeId ?? "");
  const earthquake = data?.selectedEarthquake
    ?? earthquakes.find((item) => String(item.id) === selectedId)
    ?? earthquakes[0];
  const tideStationFeatures = createTideStationFeatures(data);
  if (!earthquake) return [...tideStationFeatures, ...tsunamiFeatures];

  const hasEstimatedIntensity = data?.estimatedIntensityVisible !== false
    && (earthquake.estimatedIntensity?.images ?? []).length > 0;
  const areaFeatures = createEarthquakeAreaShapes(hasEstimatedIntensity ? [] : (earthquake.intensityAreaFeatures ?? []));
  const areaIntensityMarkers = createEarthquakeAreaIntensityMarkers(
    earthquake.intensityAreaFeatures ?? []
  );

  const stationFeatures = (earthquake.intensityStations ?? []).flatMap((station) => {
    if (!Array.isArray(station.coordinates) || !station.intensity) return [];
    return [{
      type: "Feature",
      geometry: { type: "Point", coordinates: station.coordinates },
      properties: {
        color: getEarthquakeIntensityColor(station.intensity),
        markerType: "earthquake-station",
        markerScaleMode: "earthquake-zoom",
        radius: EARTHQUAKE_STATION_RADIUS,
        strokeWidth: EARTHQUAKE_STATION_STROKE_WIDTH,
        sortKey: getEarthquakeIntensityRank(station.intensity),
        intensityKey: getEarthquakeIntensityMarkerKey(station.intensity),
        popup: buildEarthquakeStationPopup(station, earthquake)
      }
    }];
  });

  return [
    ...tideStationFeatures,
    ...tsunamiFeatures,
    ...areaFeatures,
    ...areaIntensityMarkers,
    ...stationFeatures,
    ...[createEarthquakeCoordinateRange(earthquake)].filter(Boolean),
    ...createEarthquakeEpicenterFeatures(earthquake, buildEarthquakePopup)
  ];
}

function createEarthquakeEpicenterFeatures(earthquake, buildPopup) {
  if (!Array.isArray(earthquake.coordinates)) return [];
  return [{
    type: "Feature",
    geometry: { type: "Point", coordinates: earthquake.coordinates },
    properties: {
      color: "#ff2b12",
      markerType: "cross",
      sortKey: 1000,
      label: "",
      popup: buildPopup(earthquake)
    }
  }];
}

function createEarthquakeAreaShapes(features) {
  return features.map((feature) => {
    const properties = feature.properties ?? {};
    return {
      ...feature,
      properties: {
        ...properties,
        color: getEarthquakeIntensityColor(properties.intensity),
        fillOpacity: properties.fillOpacity ?? 0.48,
        lineWidth: properties.lineWidth ?? 1.3,
        popup: buildEarthquakeAreaPopup(properties)
      }
    };
  });
}

function createEarthquakeAreaIntensityMarkers(features) {
  const markersByArea = new Map();
  for (const feature of features ?? []) {
    const intensity = feature?.properties?.intensity;
    const anchor = getEarthquakeAreaIntensityAnchor(feature?.geometry);
    if (!intensity || !anchor) continue;
    const areaKey = String(
      feature.properties?.areaCode
      ?? feature.properties?.areaName
      ?? feature.properties?.featureIndex
      ?? markersByArea.size
    );
    const current = markersByArea.get(areaKey);
    if (current && current.anchorArea >= anchor.area) continue;
    markersByArea.set(areaKey, {
      feature: {
        type: "Feature",
        geometry: { type: "Point", coordinates: anchor.coordinates },
        properties: {
          markerType: "earthquake-area-intensity",
          intensityKey: getEarthquakeIntensityMarkerKey(intensity),
          sortKey: getEarthquakeIntensityRank(intensity),
          popup: buildEarthquakeAreaPopup(feature.properties)
        }
      },
      anchorArea: anchor.area
    });
  }
  return [...markersByArea.values()].map((entry) => entry.feature);
}

// Administrative geometry is immutable; keep the expensive vertex scan across
// tab switches without retaining old datasets once their geometry is released.
const earthquakeAreaAnchorCache = new WeakMap();
function getEarthquakeAreaIntensityAnchor(geometry) {
  if (!geometry || typeof geometry !== "object") return null;
  if (earthquakeAreaAnchorCache.has(geometry)) return earthquakeAreaAnchorCache.get(geometry);
  const rings = geometry?.type === "Polygon"
    ? [geometry.coordinates?.[0]]
    : geometry?.type === "MultiPolygon"
      ? geometry.coordinates?.map((polygon) => polygon?.[0])
      : [];
  let largest = null;
  for (const ring of rings ?? []) {
    const candidate = getPolygonRingCentroid(ring);
    if (candidate && (!largest || candidate.area > largest.area)) largest = candidate;
  }
  earthquakeAreaAnchorCache.set(geometry, largest);
  return largest;
}

function getPolygonRingCentroid(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  let crossSum = 0;
  let longitudeSum = 0;
  let latitudeSum = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const current = ring[index];
    const next = ring[(index + 1) % ring.length];
    const x1 = Number(current?.[0]);
    const y1 = Number(current?.[1]);
    const x2 = Number(next?.[0]);
    const y2 = Number(next?.[1]);
    if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
    const cross = (x1 * y2) - (x2 * y1);
    crossSum += cross;
    longitudeSum += (x1 + x2) * cross;
    latitudeSum += (y1 + y2) * cross;
  }
  if (Math.abs(crossSum) < Number.EPSILON) {
    const coordinates = ring
      .map((point) => [Number(point?.[0]), Number(point?.[1])])
      .filter((point) => point.every(Number.isFinite));
    if (coordinates.length === 0) return null;
    return {
      coordinates: [
        coordinates.reduce((sum, point) => sum + point[0], 0) / coordinates.length,
        coordinates.reduce((sum, point) => sum + point[1], 0) / coordinates.length
      ],
      area: 0
    };
  }
  return {
    coordinates: [
      longitudeSum / (3 * crossSum),
      latitudeSum / (3 * crossSum)
    ],
    area: Math.abs(crossSum / 2)
  };
}

function getEarthquakeIntensityMarkerKey(value) {
  const key = String(value ?? "");
  return EARTHQUAKE_INTENSITY_LEVELS.some((level) => level.value === key) ? key : "unknown";
}

function getEarthquakeMapView(data) {
  return data?.earthquakeMapView ?? data?.earthquakeView ?? "recent";
}

function createTideStationFeatures(data) {
  if (data?.tideStationsVisible !== true) return [];
  const selectedCode = String(data?.selectedTideStationCode ?? "");
  return (data?.tideStations ?? []).flatMap((station) => {
    if (!Array.isArray(station?.coordinates) || station.coordinates.length !== 2) return [];
    const selected = String(station.code) === selectedCode;
    return [{
      type: "Feature",
      geometry: { type: "Point", coordinates: station.coordinates },
      properties: {
        color: selected ? "#38bdf8" : "#5e93ad",
        opacity: selected ? 1 : 0.7,
        markerType: "tide-station",
        markerScaleMode: "earthquake-zoom",
        radius: selected ? 8 : 6,
        strokeWidth: selected ? 2.4 : 1.5,
        sortKey: selected ? 1900 : 120,
        tideStationCode: String(station.code),
        label: ""
      }
    }];
  });
}

function findNearestTideStation(map, event) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const feature of event.features ?? []) {
    const [longitude, latitude] = feature.geometry.coordinates;
    const point = map.project([unwrapLongitudeNear(longitude, event.lngLat.lng), latitude]);
    const distance = (point.x - event.point.x) ** 2 + (point.y - event.point.y) ** 2;
    if (distance < nearestDistance) {
      nearest = feature;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function ashfallColor(area) {
  if (area?.category === "small-cinders") return VOLCANO_SMALL_CINDERS_STYLE.color;
  return getVolcanoAshfallLevel(area?.amount).color;
}

function getVolcanoMarkerColor(level) {
  return getVolcanoLevelColor(level);
}

function isHypocenterDistributionMarker(feature) {
  return feature?.properties?.markerType === "hypocenter-distribution"
    && feature.properties.isHistoricalEarthquake !== true;
}

function getHypocenterPopupMeasurements(item) {
  const magnitudeValue = item?.magnitude;
  const magnitudeNumber = magnitudeValue !== null
    && magnitudeValue !== undefined
    && String(magnitudeValue).trim() !== ""
    ? Number(magnitudeValue)
    : Number.NaN;
  const depthValue = item?.depthKm;
  const depthNumber = depthValue !== null
    && depthValue !== undefined
    && String(depthValue).trim() !== ""
    ? Number(depthValue)
    : Number.NaN;
  const magnitude = Number.isFinite(magnitudeNumber) ? `M${magnitudeNumber.toFixed(1)}` : "M不明";
  const depth = Number.isFinite(depthNumber) ? `${depthNumber}km` : "不明";
  return { magnitude, depth };
}

function buildHypocenterDistributionPopup(item) {
  const title = item.place || "震央地名不明";
  const events = item.coordinateEvents;
  const note = "気象庁の暫定値";
  if (events?.length > 1) {
    return buildEarthquakeMapCard({
      title,
      description: `同一発表座標 · ${events.length}件`,
      detailsMarkup: `
        <table class="hypocenter-popup-events">
          <thead><tr><th scope="col">発生時刻</th><th scope="col">規模</th><th scope="col">深さ</th></tr></thead>
          <tbody>
            ${events.map(event => {
              const { magnitude, depth } = getHypocenterPopupMeasurements(event);
              return `<tr><td>${escapePopup(formatDistributionOriginTime(event.originTime, true))}
                ${event.place && event.place !== title ? `<small>${escapePopup(event.place)}</small>` : ""}
              </td><td>${escapePopup(magnitude)}</td><td>${escapePopup(depth)}</td></tr>`;
            }).join("")}
          </tbody>
        </table>`,
      note
    });
  }

  const { magnitude, depth } = getHypocenterPopupMeasurements(item);
  return buildEarthquakeMapCard({
    title,
    time: formatDistributionOriginTime(item.originTime, true),
    facts: [["規模", magnitude], ["深さ", depth]],
    note
  });
}

function buildEarthquakePopup(earthquake) {
  const unknownText = getEarthquakeUnknownText(earthquake);
  const intensity = String(
    earthquake.maxIntensityLabel ?? earthquake.maxIntensityShort ?? ""
  ).trim();
  return buildEarthquakeMapCard({
    title: formatEarthquakeHypocenterText(earthquake, "地震情報"),
    time: `${localizeText("発生")} ${earthquake.eventTime ?? "--"}`,
    facts: [
      [localizeText("最大震度"), !intensity || intensity === "震度不明" ? unknownText : intensity.replace(/^(?:最大)?震度\s*/, "")],
      [localizeText("規模"), earthquake.magnitude && earthquake.magnitude !== "--" ? earthquake.magnitude : unknownText],
      [localizeText("深さ"), formatEarthquakeDepthText(earthquake.depth, { unknownText })]
    ],
    note: createEarthquakeCoordinateRange(earthquake) ? localizeText("点線枠は震源座標の丸め幅を表示") : ""
  });
}

function buildEarthquakeStationPopup(station, earthquake) {
  return buildEarthquakeMapCard({
    title: station.stationName ?? "観測点",
    description: [station.prefecture, station.areaName, station.cityName].filter(Boolean).join(" "),
    time: `${localizeText("発生")} ${earthquake.eventTime ?? "--"}`,
    facts: [[localizeText("震度"), String(station.intensityLabel ?? "").replace(/^震度\s*/, "") || getEarthquakeUnknownText(earthquake)]]
  });
}

function buildEarthquakeAreaPopup({ areaName, prefecture, intensity, intensityLabel }) {
  const label = String(intensityLabel || getEarthquakeIntensityLabel(intensity) || "");
  return buildEarthquakeMapCard({
    title: areaName || localizeText("地震情報細分区域"),
    description: prefecture,
    facts: [[localizeText("最大震度"), label.replace(/^震度\s*/u, "") || localizeText("不明")]]
  });
}

function createTyphoonFeatures(data) {
  if (!data?.hasTyphoon) return [];

  return (data.typhoons ?? []).flatMap((typhoon) => {
    const features = [];
    features.push(...createTyphoonRadiusFeatures(typhoon));

    const pastTrack = typhoon.pastTrack?.length ? typhoon.pastTrack : typhoon.track;
    if (pastTrack?.length >= 2) {
      features.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: pastTrack },
        properties: {
          type: "pastTrack",
          typhoonShape: "pastTrack",
          popup: buildTyphoonPopup(typhoon, "過去の経路")
        }
      });
    }

    if (typhoon.forecastTrack?.length >= 2) {
      features.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: typhoon.forecastTrack },
        properties: {
          color: "#f8fbff",
          typhoonShape: "forecastRoute",
          lineWidth: 2,
          popup: buildTyphoonPopup(typhoon, "予報経路")
        }
      });
    }

    features.push(...createTyphoonForecastAreaFeatures(typhoon));

    (typhoon.forecastCircles ?? []).forEach((circle) => {
      const feature = createTyphoonCircleFeature(circle.center, circle.radius, {
        color: "#f8fbff",
        typhoonShape: "forecastCircle",
        fillOpacity: 0.1,
        lineWidth: 1.4,
        forecastCenter: formatTyphoonForecastCenter(circle.center),
        popup: buildTyphoonPopup(typhoon, circle.label ? `予報円 ${circle.label}` : "予報円"),
        forecastPopup: buildTyphoonForecastCirclePopup(typhoon, circle)
      });
      if (feature) features.push(feature);
      if (circle.center?.length === 2 && circle.label) {
        features.push(createTyphoonForecastLabelFeature(circle, typhoon));
      }
    });

    const stormWarningShapeFeatures = typhoon.stormWarningAreaShape
      ? createTyphoonStormWarningShapeFeatures(typhoon)
      : [];
    if (stormWarningShapeFeatures.length > 0) {
      features.push(...stormWarningShapeFeatures);
    } else if (hasStormWarningCircleGroups(typhoon) || hasCircleSet(typhoon.stormWarningArea)) {
      features.push(...createTyphoonStormWarningFeatures(typhoon));
    } else if (typhoon.stormWarningArea?.length >= 3) {
      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: closeLine(typhoon.stormWarningArea)
        },
        properties: {
          color: "#ff2b12",
          typhoonShape: "warningArea",
          popup: buildTyphoonPopup(typhoon, "暴風警戒域")
        }
      });
    }

    if (typhoon.center?.length === 2) {
      features.push(...createTyphoonCenterXFeatures(typhoon));
    }

    return features.flatMap((feature) => {
      if (feature.geometry?.type === "LineString") {
        return createWorldLineFeatures(feature.geometry.coordinates, { properties: feature.properties });
      }
      if (feature.geometry?.type === "Polygon") {
        const sourceRing = feature.geometry.coordinates?.[0];
        const fillFeatures = splitPolygonRingAtAntimeridian(sourceRing).map((ring) => ({
          ...feature,
          properties: feature.properties?.typhoonShape === "windArea"
            ? { ...feature.properties, typhoonShape: "windAreaFill" }
            : feature.properties,
          geometry: { type: "Polygon", coordinates: [ring] }
        }));
        if (feature.properties?.typhoonShape !== "windArea") return fillFeatures;
        const outlineProperties = { ...feature.properties, typhoonShape: "windAreaLine" };
        return [
          ...fillFeatures,
          ...createWorldLineFeatures(sourceRing, { properties: outlineProperties })
        ];
      }
      return [feature];
    });
  });
}

function createWorldLineFeatures(coordinates, { properties }) {
  return splitLineAtAntimeridian(coordinates).map((segment) => ({
    type: "Feature",
    geometry: {
      type: "LineString",
      coordinates: segment
    },
    properties
  }));
}

function parseTyphoonForecastCenter(value) {
  const [longitude, latitude] = String(value ?? "").split(",").map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return [longitude, latitude];
}

function getClosestPointOnRect(point, { x, y, width, height }) {
  return {
    x: clampNumber(point.x, x, x + width),
    y: clampNumber(point.y, y, y + height)
  };
}

function buildHistoricalEarthquakePopup(item) {
  const magnitudeNumber = item?.magnitude == null ? Number.NaN : Number(item.magnitude);
  const depthNumber = item?.depthKm == null ? Number.NaN : Number(item.depthKm);
  const magnitude = Number.isFinite(magnitudeNumber) ? `M${magnitudeNumber.toFixed(1)}` : "M不明";
  const depth = Number.isFinite(depthNumber) ? `${depthNumber}km` : "不明";
  const intensity = item?.maxIntensity === "felt"
    ? "有感"
    : `震度${String(item?.maxIntensity ?? "不明").replace("-", "弱").replace("+", "強")}`;
  const sourceLink = item?.sourceUrl
    ? `<br><a href="${escapePopup(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">気象庁で確認 ↗</a>`
    : "";
  return `
    <strong>${escapePopup(item?.place ?? "震央地名不明")}</strong><br>
    <span>${escapePopup(formatDistributionOriginTime(item?.originTime, true))}</span><br>
    <span>${escapePopup(intensity)}・${escapePopup(magnitude)}・深さ ${escapePopup(depth)}</span>
    ${item?.dataSource === "p2p" ? "<br><small>P2P地震情報で補完</small>" : ""}
    <br><small>タップすると観測点ごとの震度を地図に表示</small>
    ${sourceLink}
  `;
}

function buildHistoricalEarthquakeStationPopup(station, hypocenter = {}) {
  return `
    <strong>${escapePopup(station?.name ?? "震度観測点")}</strong><br>
    <span>${escapePopup(station?.intensityLabel ?? "震度不明")}</span><br>
    <span>${escapePopup(hypocenter?.place ?? "")}</span><br>
    <span>${escapePopup(formatDistributionOriginTime(hypocenter?.originTime, true))} 発生</span>
  `;
}

function buildAmedasPopup(point, metric, value, latestTime) {
  const windDirection = Number.isFinite(point.windDirection)
    ? `<br>風向: ${getWindDirectionLabel(point.windDirection)}から`
    : "";
  const metricLabel = metric.id === "pressure" ? "海面気圧" : metric.label;
  const valueLabel = Number.isFinite(value) ? `${formatAmedasValue(value)} ${metric.unit}` : "—";
  return `${escapePopup(point.name)}<br>${metricLabel}: ${valueLabel}${windDirection}<br>アメダス最新時刻: ${latestTime ?? "未取得"}`;
}

function getAmedasColor(metricId, value, precipitationPeriodId) {
  return getAmedasObservationColor(metricId, value, precipitationPeriodId);
}

function getAmedasRadius(metricId, value) {
  if (metricId === "precipitation") return 8.5;
  if (metricId === "wind") return Math.min(13, 5 + value / 4);
  return 8.5;
}

function getAmedasTextColor(backgroundColor) {
  const hex = String(backgroundColor ?? "").replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return "#071426";
  const channels = [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const luminance = channels.reduce((sum, channel, index) => {
    const linear = channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
  return luminance > 0.42 ? "#071426" : "#ffffff";
}

function getWindDirectionLabel(value) {
  const labels = ["北", "北北東", "北東", "東北東", "東", "東南東", "南東", "南南東", "南", "南南西", "南西", "西南西", "西", "西北西", "北西", "北北西"];
  const index = Math.round(Number(value)) % 16;
  return labels[index] ?? `${value}`;
}

function getWindArrowRotation(value) {
  if (!Number.isFinite(value)) return 0;
  return ((Math.round(Number(value)) % 16) * 22.5 + 180) % 360;
}

function formatAmedasValue(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
