import { trackDailyTab } from './usageTracking.js';
import { mergeRefreshedData, mergeWarningTabData } from "./app/refreshedData.js";
import { setupLandscapeMapControls } from "./ui/landscapeMapControls.js";
import { isConstrainedStartupDevice } from "./startupDeviceProfile.js";
import { loadCustomization, saveCustomization, resolveStartup, storeCustomizationValue, applySurfaceAppearance, LAST_TAB_KEY, LAST_VIEW_KEY } from "./preferences/customization.js";
import { createLocalTemperatureController } from "./location/localTemperatureController.js";
import { createJmaTemperatureController } from "./location/jmaTemperatureController.js";
import { loadTemperatureSource, saveTemperatureSource, effectiveTemperatureSource, canUseTemperatureEstimation, usesTemperatureEstimation } from "./preferences/temperatureSource.js";
import { getAutoTemperatureFallbackReason, selectAutoTemperature } from "./location/autoTemperature.js";
import { loadTemperatureEstimationEnabled, saveTemperatureEstimationEnabled } from "./location/temperatureEstimationPolicy.js";
import {
  JAPAN_FOCUS_BOUNDS,
  buildTyphoonFocusCoordinates,
  buildEarthquakeFocusCoordinates,
  buildTsunamiFocusCoordinates
} from "./app/focusCoordinates.js";
import {
  loadAmedasPrecipitationPeriod,
  saveAmedasPrecipitationPeriod,
  normalizeTerrainLayerOpacity,
  normalizeTerrainLayerColorMode,
  normalizeTerrainCoverage,
  loadTerrainLayerSettings,
  saveTerrainLayerSettings,
  loadEarthquakeLayerVisibility,
  saveEarthquakeLayerVisibility,
  loadActiveFaultSourcePreference,
  saveActiveFaultSourcePreference,
  loadOptionalLayerVisibility,
  saveOptionalLayerVisibility,
  loadEarthquakeDistributionRecentXmlVisibility,
  saveEarthquakeDistributionRecentXmlVisibility
} from "./preferences/mapPreferences.js";
import { createEewAutoFocus } from "./eew/eewAutoFocus.js";
import { createEarthquakeAutoTab } from "./earthquake/autoTabNavigation.js";
import { loadEarthquakeHistoryRecentEnabled, saveEarthquakeHistoryRecentEnabled } from "./preferences/earthquakeHistory.js";
import { fetchRecentEarthquakeDetail } from "./jma/earthquakeRecent.js";
import { fetchSnowDepthFrame } from "./jma/snowDepth.js";
import { AMEDAS_METRICS, AUTO_REFRESH_INTERVAL_MS, AUTO_REFRESH_RESUME_THROTTLE_MS, EARTHQUAKE_REFRESH_INTERVAL_MS, KIKIKURU_LAYER_OPTIONS, MAP_DATA_ENDPOINTS, TABS } from "./config.js";
import { createWeatherMap, TSUNAMI_DEFAULT_PITCH } from "./map/weatherMap.js";
import { setupTabs } from "./ui/tabs.js";
import { renderMobileContextDock, setupAmedasDailyChartToggle, setupAmedasSummaryControls, setupAmedasPrecipitationPeriods, setupAmedasRankingToggle, setupAmedasSubTabs, setupEarthquakeSelector, setupKikikuruLayerToggles, setupMobileDockSegmentedControls, setupMobileEarthquakeSummarySwipe, showMobileEarthquakeSummaryPage, setupMobileWeatherTimelineControls, setupRadarControls, setupRadarOverlayToggle, setupTideObservationControls, setupTyphoonSelector, setupWarningAreaSelection, setupWeatherChartControls, updateLeftPanel } from "./ui/leftPanel.js";
import { applyAmedasPrecipitationPeriod, normalizeAmedasPrecipitationPeriod } from "./amedasPrecipitationPeriod.js";
import { fetchWorldEarthquakes, WORLD_EARTHQUAKE_REFRESH_MS } from "./earthquake/worldEarthquakes.js";
import { closeLegendToggle, setupLegendToggle } from "./ui/legendToggle.js";
import { setupEarthquakeSimulation } from "./ui/earthquakeSimulation.js";
import { closeMapLayerToggles, setupCommonLayerToggle, setupEarthquakeLayerToggle, setupWeatherDistributionToggle, syncCommonLayerToggle, syncEarthquakeLayerToggle, syncWeatherDistributionToggle } from "./ui/weatherDistributionToggle.js";
import { setupPanelToggle } from "./ui/panelToggle.js";
import { setupFeedbackModal } from "./ui/feedbackModal.js";
import { setupWeeklyWeatherModal } from "./ui/weeklyWeatherModal.js";
import { closeSkiResortForecastModal, openSkiResortForecastModal, setupSkiResortForecastModal } from "./ui/skiResortForecastModal.js";
import { isSkiResortSeason } from "./map/skiResortLayer.js";
import { setupWarningChatModal } from "./ui/warningChatModal.js";
import { setupNumericWeatherChartModal } from "./ui/numericWeatherChartModal.js";
import { setupUpperAirModal } from "./ui/upperAirModal.js";
import { setupCloudClassificationModal } from "./ui/cloudClassificationModal.js";
import { setupNumericalCalculationModal } from "./ui/numericalCalculationModal.js";
import { openDisasterQuizModal, setupDisasterQuizModal, setupDisasterTimelineModal } from "./ui/lazyDisasterTools.js";
import { setupJmaDisasterArchiveModal } from "./ui/jmaDisasterArchiveModal.js";
import { setupSeismicAdvisories } from "./ui/seismicAdvisories.js";
import { setupOnboardingModal } from "./ui/onboardingModal.js";
import { setupLegalConsentModal } from "./ui/legalConsentModal.js";
import { openSettingsModal, refreshSettingsModalView, setupSettingsModal } from "./ui/settingsModal.js";
import { createDataConnectionStatus, formatConnectionStatus } from "./ui/dataConnectionStatus.js";
import { setupDialogFocus } from "./ui/dialogFocus.js";
import { getObservationColors, setObservationColors } from "./preferences/observationColors.js";
import { applyLongPeriodColors } from "./earthquake/longPeriodGroundMotion.js";
import { startClock } from "./ui/time.js";
import { createCurrentLocationWeather, getLocationWeatherErrorMessage } from "./ui/currentLocationWeather.js";
import { setupClockDisplayMode } from "./ui/clockDisplayMode.js";
import { fetchRadarTimes, findAmedasRadarFrame, findLatestRadarObservationIndex, findRadarObservationFrameIndexAtTime } from "./jma/radar.js";
import { selectTyphoonRadarFrame } from "./typhoonRadarOverlay.js";
import { fetchLightningTimes, findLatestLightningObservationIndex } from "./jma/lightning.js";
import { activateNearestWeatherDistributionFrame, activateWeatherDistributionFrame, fetchWeatherDistribution, getWeatherDistributionLabel, isWeatherDistributionMode } from "./jma/weatherDistribution.js";
import { fetchAmedasChartSeries, fetchAmedasLatestTime } from "./jma/amedas.js";
import { loadAmedasChartDisplay, saveAmedasChartDisplay } from "./preferences/amedasChart.js";
import { fetchEarlyWarningData, fetchWarningDetails, fetchWarningMap } from "./jma/warnings.js";
import { fetchTyphoonList } from "./jma/typhoon.js";
import {
  EARTHQUAKE_HISTORY_INITIAL_VISIBLE_COUNT,
  EARTHQUAKE_HISTORY_LOAD_MORE_COUNT,
  EARTHQUAKE_XML_DETAIL_FETCH_INCREMENT,
  EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT,
  EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT,
  attachEarthquakeMapDataList,
  attachTsunamiMapData,
  loadTsunamiAreaLookup,
  loadTsunamiStationLookup,
  fetchEarthquakeXmlList,
  fetchTsunamiXmlReports
} from "./jma/earthquakeXml.js";
import { fetchTideObservationSeries, fetchTideStationCatalog } from "./jma/tideLevel.js";
import {
  consolidateVolcanoReports,
  fetchVolcanoLatestActivityReports,
  fetchVolcanoXmlList
} from "./jma/volcanoXml.js";
import { fetchKikikuruTiles } from "./jma/kikikuru.js";
import { fetchRiverFloodForecasts } from "./jma/riverFlood.js";
import {
  HYPOCENTER_DISTRIBUTION_MAX_DAY_OFFSET,
  normalizeHypocenterDistributionRange,
  fetchHypocenterDistribution
} from "./jma/hypocenterDistribution.js";
import {
  EARTHQUAKE_HISTORY_MAP_LIMIT,
  continueEarthquakeHistorySearch,
  getEarthquakeHistoryPage,
  getEarthquakeHistoryLatestDate,
  searchEarthquakeHistory
} from "./jma/earthquakeHistory.js";
import { fetchEarthquakeHistoryEvent } from "./jma/earthquakeHistoryDetail.js";
import { activateWeatherChartFrame, fetchWeatherChart, findLatestWeatherChartFrameIndex } from "./jma/weatherChart.js";
import { buildHimawariTileUrl, fetchHimawariSatelliteFrames, findHimawariSwitchFrameIndex, HIMAWARI_AREAS, HIMAWARI_PRODUCTS, isHimawariTimestampEqualToJstTime } from "./jma/himawariSatellite.js";
import { normalizeLocationFix } from "./location/locationFix.js";
import { buildCurrentLocationEarlyWarningFields, resolveCurrentLocationInfo, searchMunicipalities } from "./location/currentLocation.js";
import { addMyArea, getMyAreaLimit, loadMyAreas, removeMyArea } from "./location/myAreas.js";
import { buildLocationRadarTimeline, sampleRadarAtLocation } from "./location/radarTimeline.js";
import { sampleLightningAtLocation } from "./location/lightningStatus.js";
import { sampleCurrentKikikuruStatus } from "./location/kikikuruStatus.js";
import { buildMyAreaEarlyWarningSummaries, buildMyAreaWarningSummaries, findEarlyWarningAreaForMunicipality } from "./warningLocationInsights.js";
import { createAdminNoticePush } from "./push/adminNoticePush.js";
import { setupRemoteConfig } from "./remoteConfig.js";
import { setupTheme } from "./ui/theme.js";
import { getCurrentLanguage, localizeText, setupLocale } from "./ui/locale.js";
import { createMapStartupRecovery, getStartupPhotoDelay } from "./mapStartupRecovery.js";
import { fetchEarlyAccessActiveFaultSegments, validateEarlyAccess } from "./ui/earlyAccess.js";
import { CommunityReportClient } from "./domain/communityReportClient.js";
import { openCommunityReportModal, setupCommunityReportModal } from "./ui/communityReportModal.js";
import { yieldToMainThread, yieldAfterPaint } from "./scheduling.js";
import { waitForSegmentedArrival } from "./ui/segmentedPress.js";
import { setupLongPressButton } from "./ui/longPressButton.js";
import { setupEarthquakeDoubleTapHint } from "./ui/earthquakeDoubleTapHint.js";
import { setupMapUtilityMenu } from "./ui/mapUtilityMenu.js";
import { setupClockShortcut } from "./ui/clockShortcut.js";
import { getSocialSharePayload } from "./socialShareState.js";
import { recordDiagnostic } from "./runtimeDiagnostics.js";
import { createWolfxEewClient } from "./eew/wolfxEew.js";
import { createTsunamiSourceStore } from "./tsunami/sourceStore.js";
import { createWolfxTsunamiObservationClient } from "./tsunami/wolfxObservations.js";
import { createWolfxEarthquakeClient } from "./earthquake/wolfxEarthquake.js";
import { WolfxSharedSocket } from "./utils/wolfxSharedSocket.js";
import { createLocalEewTestEvent, createLocalEewTestEvents, isLocalEewTestEnvironment } from "./eew/localEewTest.js";
import { createEewWaveEventSelector } from "./eew/waveEvents.js";
import {
  applyHypocenterUpdates,
  createRealtimeEarthquakeClient,
  mergeRealtimeEarthquakes,
  reconcileEarthquakeSources,
  isSameEarthquake,
  isConfirmedEarthquakeReport,
  isNewEarthquakeReport
} from "./earthquake/realtimeEarthquake.js";
import { createEarthquakeBulletinDisplay } from "./earthquake/bulletinDisplay.js";
import { createEarthquakeBulletinTicker } from "./ui/earthquakeBulletinTicker.js";
import { isDistantEarthquakeReport } from "./earthquakeFormat.js";

const loaders = {
  radar: fetchRadarTimes,
  amedas: fetchAmedasLatestTime,
  warnings: fetchWarningTabData,
  typhoon: fetchTyphoonList,
  earthquake: fetchEarthquakeTabData
};

const TAB_DATA_TTL_MS = {
  radar: 60 * 1000,
  amedas: 5 * 60 * 1000,
  warnings: 60 * 1000,
  typhoon: 10 * 60 * 1000,
  earthquake: 5 * 60 * 1000
};

let disasterMapModulePromise = null;
let disasterDashboardModulePromise = null;

function loadDisasterMapModule() {
  disasterMapModulePromise ??= import("./ui/disasterMapModal.js");
  return disasterMapModulePromise;
}

function loadDisasterDashboardModule() {
  disasterDashboardModulePromise ??= import("./ui/disasterDashboardModal.js");
  return disasterDashboardModulePromise;
}

function getStoredDisasterMapPdfInfo(...args) {
  return loadDisasterMapModule().then((module) => module.getStoredDisasterMapPdfInfo(...args));
}

function clearStoredDisasterMapPdf(...args) {
  return loadDisasterMapModule().then((module) => module.clearStoredDisasterMapPdf(...args));
}

function setupLazyDisasterMapModal() {
  const button = document.getElementById("disaster-map-button");
  if (!button || button.dataset.lazyDisasterMapReady === "true") return;
  button.dataset.lazyDisasterMapReady = "true";
  let initialized = false;
  let initializationPromise = null;
  const initialize = () => {
    initializationPromise ??= loadDisasterMapModule().then((module) => {
      module.setupDisasterMapModal();
      initialized = true;
    });
    return initializationPromise;
  };
  button.addEventListener("pointerenter", () => void initialize(), { once: true });
  button.addEventListener("focus", () => void initialize(), { once: true });
  button.addEventListener("click", async (event) => {
    if (initialized) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    button.setAttribute("aria-busy", "true");
    try {
      await initialize();
      button.click();
    } finally {
      button.removeAttribute("aria-busy");
    }
  }, { capture: true });
}

let earthquakeHistoryDetailFetchLimit = EARTHQUAKE_XML_INITIAL_DETAIL_FETCH_LIMIT;

async function fetchEarthquakeTabData({
  earthquakeDetailFetchLimit = earthquakeHistoryDetailFetchLimit
} = {}) {
  if (import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).has("tsunamiTest")) {
    const { applyLocalTsunamiTestScenario } = await import("./dev/tsunamiTestScenario.js");
    const testData = await applyLocalTsunamiTestScenario({ earthquakes: [], tideStations: [] });
    if (testData.tsunami?.isTestScenario) return { ...testData, earthquakeFeedStatus: "ok" };
  }

  const [earthquakeData, tideResult] = await Promise.all([
    fetchEarthquakeXmlList({ earthquakeDetailFetchLimit }),
    fetchTideStationCatalog().catch((error) => {
      console.warn("[MeteoScope] tide station catalog unavailable", error);
      return { stations: [], unavailable: true };
    })
  ]);
  return {
    ...earthquakeData,
    tideStations: tideResult.stations ?? [],
    tideStationsUnavailable: tideResult.unavailable === true
  };
}

const KIKIKURU_DATA_TTL_MS = 60 * 1000;
const WARNING_DETAILS_TTL_MS = 60 * 1000;
const EARLY_WARNING_REFRESH_INTERVAL_MS = 60 * 1000;
const RIVER_FLOOD_DATA_TTL_MS = 60 * 1000;
const WEATHER_CHART_DATA_TTL_MS = 10 * 60 * 1000;
const WEATHER_DISTRIBUTION_DATA_TTL_MS = 10 * 60 * 1000;
const LIGHTNING_REFRESH_INTERVAL_MS = 60 * 1000;
const LIGHTNING_DATA_TTL_MS = LIGHTNING_REFRESH_INTERVAL_MS - 1000;
const LOCATION_WATCH_OPTIONS = {
  enableHighAccuracy: false,
  timeout: 20000,
  maximumAge: 60 * 1000
};
const LOCATION_RESOLVE_MIN_DISTANCE_METERS = 250;
const LOCATION_RESOLVE_MIN_INTERVAL_MS = 60 * 1000;
async function fetchWarningTabData(options = {}) {
  const includeDetails = Boolean(options.includeDetails);
  if (!includeDetails) {
    return {
      ...await fetchWarningMap({ includeDetails: false, signal: options.signal }),
      kikikuru: { unavailable: true, deferred: true }
    };
  }

  return await fetchWarningDetails({
    areaCode: options.areaCode,
    signal: options.signal
  });
}

export function createWeatherApp() {
  setupDialogFocus();
  applyLongPeriodColors(document.documentElement);
  const localeController = setupLocale();
  const themeController = setupTheme();
  let terrainLayerSettings = loadTerrainLayerSettings();
  let lakeWaterVisible = loadOptionalLayerVisibility("lake-water", true);
  let amedasZeroValuesVisible = loadOptionalLayerVisibility("amedas-zero-values", false);
  setupRemoteConfig();

  let customization = loadCustomization();
  applySurfaceAppearance(customization.appearance);
  const launchOptions = getLaunchOptions(customization);
  let activeTab = launchOptions.initialTab;
  let activeAmedasMetric = AMEDAS_METRICS[0].id;
  let activeAmedasPrecipitationPeriod = loadAmedasPrecipitationPeriod();
  let selectedAmedasStationId = "";
  let amedasSummaryChartVisible = false;
  let earlyAccessState = { status: "checking", active: false, message: "認証状態を確認中です。" };
  let earlyAccessEnabled = false;
  let earlyAccessRequestId = 0;
  let amedasDailyChartDayOffset = 0;
  let amedasChartDisplay = loadAmedasChartDisplay();
  let temperatureEstimationEnabled = loadTemperatureEstimationEnabled();
  let temperatureSource = loadTemperatureSource();
  const localTemperatureController = createLocalTemperatureController({ onChange: () => refreshAmedasPanel() });
  const jmaTemperatureController = createJmaTemperatureController({ onChange: () => refreshAmedasPanel() });
  let amedasDailyChart = { status: "idle", stationId: "", stationName: "", metricId: "", precipitationPeriod: activeAmedasPrecipitationPeriod, dayOffset: 0, data: null };
  let amedasDailyChartRequestId = 0;
  let activeWarningView = "status";
  let activeKikikuruLayer = KIKIKURU_LAYER_OPTIONS[0]?.id ?? "land";
  let activeTyphoonId = "";
  let activeEarthquakeId = "";
  let collapsedEarthquakeId = "";
  let earthquakeHistoryVisibleCount = EARTHQUAKE_HISTORY_INITIAL_VISIBLE_COUNT;
  let earthquakeHistoryLoadingMore = false;
  let earthquakeHistoryLoadMoreError = "";
  let earthquakeHistoryLoadMoreRequest = null;
  let earthquakeContentMode = "earthquake";
  let volcanoData = null;
  let volcanoLoadedAt = 0;
  let selectedVolcanoCode = "";
  let selectedVolcanoBulletinId = "";
  let selectedVolcanoAshForecastIndex = 0;
  let volcanoRefreshRequest = null;
  const volcanoLatestActivityRequests = new Map();
  let earthquakeView = "recent";
  let recentEarthquakeScope = "japan";
  const idleWorldEarthquakeState = { status: "idle", events: [], requestedAt: 0 };
  let worldEarthquakeState = idleWorldEarthquakeState;
  let worldEarthquakeRequest = null;
  let selectedWorldEarthquakeId = "";
  let earthquakeNearbySearchActive = false;
  let earthquakeDistribution3DEnabled = loadOptionalLayerVisibility("earthquake-3d");
  let earthquakeDistributionRecentXmlVisible =
    loadEarthquakeDistributionRecentXmlVisibility();
  let earthquakeHistoryRecentEnabled = loadEarthquakeHistoryRecentEnabled();
  let earthquakeDistributionFilters = {
    dayOffset: 0,
    minMagnitude: "0",
    maxDepth: "all",
    includeRecentXml: earthquakeDistributionRecentXmlVisible,
    rangeEnabled: false,
    startDate: "",
    endDate: "",
    areaPolygon: []
  };
  let earthquakeDistributionState = { status: "idle", data: null, error: "" };
  let earthquakeDistributionRequestId = 0;
  let earthquakeDistributionPlateDataState = { status: "idle", data: null, error: "" };
  let earthquakeDistributionPlateDataRequest = null;
  let earthquakePlateDataGeneration = 0;
  let earthquakeDistributionAreaDrawing = false;
  let earthquakeArchiveFilters = {};
  let earthquakeArchiveAreaDrawing = false;
  let earthquakeArchiveState = { status: "idle", data: null, error: "" };
  let earthquakeArchiveRequestId = 0;
  let earthquakeArchiveAbortController = null;
  let earthquakeArchiveRenderFrame = null;
  let earthquakeArchiveListVisibleCount = 1;
  let selectedHistoricalEarthquakeId = "";
  let historicalEarthquakeDetailVisible = false;
  let selectedHistoricalEarthquakeDetail = { id: "", status: "idle", event: null, error: "" };
  let historicalEarthquakeDetailController = null;
  let historicalEarthquakeDetailRequestId = 0;
  let earthquakeSummaryPage = "earthquake";
  let tsunamiCoastFocusPending = false;
  const eewAutoFocus = createEewAutoFocus();
  const earthquakeAutoTab = createEarthquakeAutoTab({ isSameEvent: isSameEarthquake });
  let eewState = {
    activeEvents: [],
    recentEvents: [],
    connection: { status: "stopped", lastConnectedAt: null, lastMessageAt: null },
    updatedAt: null
  };
  let wolfxSharedConnection = { status: "stopped" };
  const localEewTestEnabled = isLocalEewTestEnvironment(window.location);
  let localEewTestEvent = null;
  let localEewTestEvents = [];
  let simulationEewEvent = null;
  let simulationController = null;
  let selectedEewEventId = "";
  let eewWaveTimer = 0;
  let eewWaveAnimationGeneration = 0;
  let eewWavesInRange = false;
  let eewWaveEventIds = new Set();
  let continuedEewWaves = [];
  const selectEewWaveEvents = createEewWaveEventSelector();
  let eewXmlReports = [];
  let eewClient = null;
  let realtimeEarthquakeClient = null;
  let wolfxEarthquakeClient = null;
  let wolfxEarthquakeInitialized = false;
  let realtimeEarthquakeState = {
    earthquakes: [],
    connection: { status: "stopped", source: "" },
    updatedAt: null
  };
  let realtimeEarthquakeUpdateId = 0;
  const tsunamiSourceStore = createTsunamiSourceStore();
  let wolfxTsunamiClient = null;
  let tsunamiXmlRequest = null;
  let tsunamiDeadlineTimer = null;
  let tsunamiDeadline = null;
  const earthquakeBulletinTicker = createEarthquakeBulletinTicker();
  let lastBulletinTickerReport = null;
  const earthquakeBulletin = createEarthquakeBulletinDisplay({
    onChange(report, mapVisible, tickerVisible) {
      if (report !== lastBulletinTickerReport) {
        lastBulletinTickerReport = report;
        earthquakeBulletinTicker.update(tickerVisible ? report : null);
      }
      weatherMap?.setEarthquakeBulletin(null);
      if (!report || !mapVisible) return;
      void attachEarthquakeMapDataList([report]).then(([mapped]) => {
        if (tickerVisible && earthquakeBulletin.get() === report && mapped) earthquakeBulletinTicker.update(mapped);
        if (earthquakeBulletin.isMapVisible(report)) weatherMap?.setEarthquakeBulletin(mapped);
      }).catch(error => console.warn("[MeteoScope] earthquake bulletin map preparation failed", error));
    }
  });
  let earthquakeActiveFaultVisible = loadEarthquakeLayerVisibility("activeFault");
  let activeFaultSourcePreference = loadActiveFaultSourcePreference();
  let earthquakeTsunamiInundationVisible = false;
  let earlyAccessActiveFaultDataState = { status: "idle", data: null, error: "" };
  let earlyAccessActiveFaultDataRequest = null;
  let earlyAccessActiveFaultDataRequestId = 0;
  let earthquakePlateBoundaryVisible = loadEarthquakeLayerVisibility("plateBoundary");
  let earthquakePlateDepthContoursVisible = loadEarthquakeLayerVisibility("plateDepthContours");
  let earthquakePlateDepthSource = (() => { try { return localStorage.getItem("meteoscope-plate-depth-source") === "mri" ? "mri" : "slab2"; } catch { return "slab2"; } })();
  let earthquakeEstimatedIntensityVisible = loadEarthquakeLayerVisibility("estimatedIntensity");
  let tideObservation = { status: "idle", station: null, points: [], rangeHours: 24 };
  let tideObservationRequest = null;
  let tideObservationRequestId = 0;
  let weatherMap = null;
  let latestDataByTab = {};
  const tabDataLoadedAt = {};
  let radarPlayTimer = null;
  let radarSelectionFrame = null;
  let lightningPlayTimer = null;
  let weatherChartPlayTimer = null;
  let autoRefreshTimer = null;
  let lightningRefreshTimer = null;
  let earlyWarningRefreshTimer = null;
  let earthquakeRefreshTimer = null;
  let activeLoadRequestId = 0;
  let autoRefreshInFlight = false;
  let earthquakeRefreshRequest = null;
  let lastAutoRefreshStartedAt = 0;
  let lastEarthquakeRefreshStartedAt = 0;
  let tabControls = null;
  let currentLocationInfo = { status: "idle" };
  const currentLocationWeather = createCurrentLocationWeather();
  let currentLocationMarkerVisible = true;
  let myAreas = loadMyAreas();
  let locationRadarTimeline = { status: "idle", points: [] };
  let locationRadarRequestId = 0;
  let currentKikikuruStatus = { status: "idle", elementId: activeKikikuruLayer };
  let currentKikikuruRequestId = 0;
  let locationWatchId = null;
  let locationRequest = null;
  let locationFocusRequested = false;
  let locationBusyRequested = false;
  let locationResolveRequestId = 0;
  let lastResolvedLocation = null;
  let weatherChartEnabled = false;
  let weatherChartStatus = "idle";
  let weatherChartData = null;
  let weatherChartLoadedAt = 0;
  let weatherChartRequest = null;
  let weatherChartRequestId = 0;
  let weatherChartRequestExtendedHistory = null;
  let weatherChartExtendedHistory = false;
  let activeWeatherChartFrameIndex = 0;
  let weatherChartSatelliteEnabled = false;
  let weatherChartSatellitePlayTimer = null;
  let weatherChartSatelliteStatus = "idle";
  let weatherChartSatelliteProduct = "infrared";
  let weatherChartSatelliteArea = "fd";
  let weatherChartSatelliteWeatherChartOverlayEnabled = loadOptionalLayerVisibility("satellite-weather-chart");
  let weatherChartSatelliteRadarOverlayEnabled = loadOptionalLayerVisibility("satellite-radar");
  let weatherChartSatelliteFrames = [];
  let weatherChartSatelliteLoadedAt = 0;
  let weatherChartSatelliteRequest = null;
  let weatherChartSatelliteSelection = null;
  let activeWeatherChartSatelliteFrameIndex = 0;
  let lightningEnabled = false;
  let lightningStatus = "idle";
  let lightningData = null;
  let lightningLoadedAt = 0;
  let lightningRequest = null;
  let lightningRequestId = 0;
  let weatherDistributionMode = null;
  let weatherDistributionStatus = "idle";
  const weatherDistributionDataByMode = new Map();
  const weatherDistributionLoadedAtByMode = new Map();
  const weatherDistributionRequestsByMode = new Map();
  let weatherDistributionPlayTimer = null;
  let amedasRadarOverlayEnabled = loadOptionalLayerVisibility("amedas-radar");
  let snowDepthEnabled = loadOptionalLayerVisibility("amedas-snow-depth", true);
  let snowDepthFrame = null;
  let snowDepthRequest = null;
  let snowDepthLastAttempt = 0;
  let snowDepthFailed = false;
  let amedasRadarOverlayLoading = false;
  let amedasRadarOverlayLastAttempt = 0;
  let typhoonRadarOverlayEnabled = loadOptionalLayerVisibility("typhoon-radar");
  let typhoonRadarOverlayStatus = "idle";
  const adminNoticePush = createAdminNoticePush({
    onChange: () => refreshSettingsModalView()
  });
  const loadRequestsByTab = new Map();
  let earthquakeFeedLoadFailed = false;
  let warningDetailsRequest = null;
  let earlyWarningRequest = null;
  let warningKikikuruRequest = null;
  let riverFloodRequest = null;
  const warningDetailsLoadedAtByKey = new Map();
  let warningKikikuruLoadedAt = 0;
  let riverFloodLoadedAt = 0;
  let backgroundPrefetchStarted = false;
  let communityReports = [];
  let communityReportsRequest = null;
  let communityReportsVisible = loadOptionalLayerVisibility("community-reports", true);
  let skiResortsVisible = loadOptionalLayerVisibility("ski-resorts");
  let scheduledMapRenderFrame = 0;
  let mapRenderGeneration = 0;
  let scheduledPanelRenderFrame = 0;
  let scheduledPanelRenderNextFrame = 0;
  let panelRenderGeneration = 0;
  let pendingTabMapMode = null;
  let tabAutoFocusGeneration = 0;
  let tabAutoFocusSettled = Promise.resolve();

  function isTsunamiSummaryActive(tabId = activeTab) {
    return tabId === "earthquake"
      && earthquakeContentMode === "earthquake"
      && earthquakeSummaryPage === "tsunami";
  }

  function renderLeftPanelState(tab, panelState) {
    const tsunamiInundationAvailable = isTsunamiSummaryActive(tab.id);
    const tsunamiInundationVisible = tsunamiInundationAvailable && earthquakeTsunamiInundationVisible;
    weatherMap?.setTsunamiInundationVisible(tsunamiInundationVisible);
    updateLeftPanel(tab, tab.id === "earthquake"
      ? {
          ...panelState,
          recentEarthquakeStatus: getRecentEarthquakeStatus(panelState),
          recentEarthquakeScope: earlyAccessEnabled ? recentEarthquakeScope : null,
          worldEarthquakeState,
          selectedWorldEarthquakeId: getDisplayedWorldEarthquakeId()
        }
      : panelState, {
      tsunamiInundationVisible,
      onRequestLocation: () => requestAndFocusCurrentPosition({ announceLoading: true, setBusy: true, flyTo: false })
    });
    renderCommunityReportLayerToggle();
    syncCommonLayerToggle({
      visible: tab.id !== "earthquake" && !(tab.id === "radar" && weatherDistributionMode),
      satellite: tab.id === "radar" ? panelState.weatherChartSatellite : null
    });
    syncWeatherDistributionToggle({
      visible: tab?.id === "radar" && Boolean(weatherDistributionMode),
      activeMode: tab?.id === "radar" ? weatherDistributionMode : null
    });
    syncEarthquakeLayerToggle({
      visible: tab?.id === "earthquake",
      tsunamiInundationAvailable,
      estimatedIntensityAvailable: earthquakeContentMode === "earthquake"
        && earthquakeSummaryPage === "earthquake"
        && panelState.data?.earthquakeMapView === "recent"
        && Boolean(panelState.data.selectedEarthquake?.estimatedIntensity?.images?.length),
      layers: {
        tsunamiInundation: tsunamiInundationVisible,
        estimatedIntensity: earthquakeEstimatedIntensityVisible,
        activeFault: earthquakeActiveFaultVisible,
        plateBoundary: earthquakePlateBoundaryVisible,
        plateDepthContours: earthquakePlateDepthContoursVisible
      },
      plateSource: earthquakePlateDepthSource,
      presentation3d: earthquakeDistribution3DEnabled && earthquakeView === "distribution" && earthquakeSummaryPage === "earthquake"
    });
  }

  function stopEewWaveAnimation() {
    eewWaveAnimationGeneration += 1;
    if (!eewWaveTimer) return;
    window.cancelAnimationFrame?.(eewWaveTimer);
    window.clearTimeout(eewWaveTimer);
    eewWaveTimer = 0;
  }

  function getDisplayedEewEvents() {
    if (simulationEewEvent && !eewState.activeEvents.some(event => !event.isCancel)) return [simulationEewEvent];
    return localEewTestEvents.length ? localEewTestEvents : localEewTestEvent ? [localEewTestEvent] : eewState.activeEvents;
  }

  function syncSimulationButton() {
    const button = document.getElementById("earthquake-simulation-button");
    if (button) {
      button.hidden = activeTab !== "earthquake" || earthquakeContentMode !== "earthquake" || earthquakeView !== "recent" || recentEarthquakeScope === "world";
      button.parentElement?.classList.toggle("has-simulation", !button.hidden);
    }
  }

  function requestEewWaveFrame(callback) {
    if (typeof window.requestAnimationFrame === "function") {
      return window.requestAnimationFrame(callback);
    }
    return window.setTimeout(() => callback(window.performance?.now?.() ?? Date.now()), 33);
  }

  function syncEewWaveAnimation(incomingReport) {
    stopEewWaveAnimation();
    const displayedEvents = getDisplayedEewEvents().filter(eew => !eew.isCancel);
    const reports = [...eewXmlReports, ...realtimeEarthquakeState.earthquakes];
    if (incomingReport) reports.push(incomingReport);
    const drawableEvents = simulationEewEvent || localEewTestEvent
      ? displayedEvents
      : selectEewWaveEvents(displayedEvents, eewState.recentEvents, reports);
    const renderWaves = () => {
      const continuing = [];
      const waveIds = new Set();
      const inRange = Boolean(weatherMap?.setEmergencyEarthquakeWarnings(drawableEvents, (event) => {
        waveIds.add(event.eventId);
        if (event.waveOnly) continuing.push(event);
      }));
      const waveSummaryStarted = inRange && !eewWavesInRange;
      const waveEventsChanged = waveIds.size !== eewWaveEventIds.size || [...waveIds].some(id => !eewWaveEventIds.has(id));
      const summaryChanged = inRange !== eewWavesInRange || continuing.length !== continuedEewWaves.length
        || continuing.some((event, index) => event.eventId !== continuedEewWaves[index].eventId) || waveEventsChanged;
      eewWavesInRange = inRange;
      eewWaveEventIds = waveIds;
      continuedEewWaves = continuing;
      // Keep the summary on an event whose waves are actually being drawn.
      if (waveEventsChanged && waveIds.size && !waveIds.has(selectedEewEventId)) {
        selectedEewEventId = waveIds.values().next().value;
      }
      if (summaryChanged && !simulationEewEvent && activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
        if (waveSummaryStarted) {
          earthquakeView = "recent";
          earthquakeSummaryPage = "earthquake";
          showMobileEarthquakeSummaryPage("earthquake");
        }
        const tab = TABS.find((item) => item.id === "earthquake");
        if (tab) updateCurrentView(tab, latestDataByTab.earthquake ?? {}, { skipMap: !waveSummaryStarted });
      }
      return inRange;
    };
    const wavesInRange = renderWaves();
    if (simulationEewEvent) return; // The simulation player owns its paused/seekable clock.
    if (
      activeTab !== "earthquake"
      || document.visibilityState === "hidden"
      || (!wavesInRange && !weatherMap?.isEewWaveCalculationPending?.())
    ) return;

    const generation = eewWaveAnimationGeneration;
    const frameInterval = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? 250 : 100;
    let previousFrameTime = 0;
    const animate = (frameTime) => {
      if (generation !== eewWaveAnimationGeneration) return;
      if (!previousFrameTime || frameTime - previousFrameTime >= frameInterval) {
        if (!renderWaves() && !weatherMap?.isEewWaveCalculationPending?.()) {
          eewWaveTimer = 0;
          return;
        }
        previousFrameTime = frameTime;
      }
      eewWaveTimer = requestEewWaveFrame(animate);
    };
    eewWaveTimer = requestEewWaveFrame(animate);
  }

  function getEewSummaryEvents() {
    return [...getDisplayedEewEvents(), ...continuedEewWaves];
  }

  async function handleRealtimeEarthquakeUpdate(snapshot) {
    const updateId = ++realtimeEarthquakeUpdateId;
    const wasConnected = realtimeEarthquakeState.connection.status === "connected";
    const normalizedItems = Array.isArray(snapshot?.earthquakes) ? snapshot.earthquakes : [];
    const incoming = snapshot?.incoming;
    realtimeEarthquakeState = {
      earthquakes: normalizedItems,
      connection: snapshot?.connection ?? { status: "error", source: "" },
      updatedAt: snapshot?.updatedAt ?? null
    };
    syncEewWaveAnimation(incoming);
    recordDiagnostic("earthquake-realtime-connection", realtimeEarthquakeState.connection);
    if (wasConnected && ["error", "disconnected"].includes(realtimeEarthquakeState.connection.status)) {
      void refreshEarthquakeTabData({ force: true, refreshOpenDistribution: false });
    }

    const current = latestDataByTab.earthquake ?? {};
    const isNewReport = incoming && isNewEarthquakeReport(incoming, current.earthquakes ?? []);
    if (!simulationEewEvent && isNewReport && earthquakeAutoTab.accept(incoming)) navigateToNewEarthquake();
    if (!simulationEewEvent && isNewReport) {
      earthquakeBulletin.accept(incoming, current.earthquakes ?? [], {
        activeEew: getDisplayedEewEvents().some(event => !event.isCancel)
      });
    }
    // 確定震度の入電でXMLを照合。震度速報・震源情報ではXML取得を追加しない。
    if (isNewReport && isConfirmedEarthquakeReport(incoming)) {
      void refreshEarthquakeTabData({ force: true, refreshOpenDistribution: false });
    }
    const nextData = await mergeEarthquakeRealtimeData(current, normalizedItems);
    if (updateId !== realtimeEarthquakeUpdateId) return;
    const earthquakes = nextData.earthquakes;
    const previousEarthquakes = latestDataByTab.earthquake?.earthquakes ?? [];
    latestDataByTab.earthquake = nextData;
    if (!activeEarthquakeId && earthquakes.length) activeEarthquakeId = String(earthquakes[0].id ?? "");
    const shouldFocusLatestEarthquake = followLatestEarthquakeUpdate(previousEarthquakes, earthquakes);
    if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
      const tab = TABS.find((item) => item.id === "earthquake");
      if (tab) updateCurrentView(tab, latestDataByTab.earthquake);
      if (shouldFocusLatestEarthquake) focusSelectedEarthquake();
    }
  }

  function followLatestEarthquakeUpdate(previousItems, nextItems) {
    const previous = previousItems?.[0];
    const latest = nextItems?.[0];
    if (!previous || !latest) return;
    const eventTime = (item) => Date.parse(item.eventTimeRaw || item.reportTimeRaw || "");
    const reportTime = (item) => Date.parse(item.reportTimeRaw || "");
    // 接続状態の通知・同一電文の再取得・古い履歴の追加では閲覧を中断しない。
    const newerEvent = eventTime(latest) > eventTime(previous);
    const newerReport = eventTime(latest) === eventTime(previous)
      && reportTime(latest) > reportTime(previous);
    if (!newerEvent && !newerReport) return false;
    const shouldFocusLatestEarthquake = newerEvent
      && activeTab === "earthquake"
      && earthquakeContentMode === "earthquake"
      && earthquakeView === "recent"
      && earthquakeSummaryPage === "earthquake"
      && recentEarthquakeScope !== "world"
      && !getDisplayedEewEvents().some((event) => !event.isCancel)
      && continuedEewWaves.length === 0;
    activeEarthquakeId = String(latest.id ?? "");
    collapsedEarthquakeId = "";
    if (earthquakeContentMode !== "earthquake" || (earthquakeView === "recent" && recentEarthquakeScope === "world")) return false;
    cancelEarthquakeArchiveAreaDrawing();
    if (earthquakeDistributionAreaDrawing) {
      weatherMap?.cancelHypocenterAreaDrawing();
      earthquakeDistributionAreaDrawing = false;
    }
    earthquakeNearbySearchActive = false;
    earthquakeView = "recent";
    return shouldFocusLatestEarthquake;
  }

  function handleTsunamiSourceChange() {
    const snapshot = syncTsunamiSourceTiming();
    if (latestDataByTab.earthquake?.tsunami?.isTestScenario) return snapshot;
    // Publish the text state immediately; geometry/observation lookups follow.
    latestDataByTab.earthquake = {...latestDataByTab.earthquake,...snapshot};
    if(activeTab === "earthquake") refreshActivePanel();
    void handleRealtimeEarthquakeUpdate({...realtimeEarthquakeState,incoming:null});
    return snapshot;
  }

  function syncTsunamiSourceTiming() {
    const snapshot = tsunamiSourceStore.snapshot();
    const deadline = snapshot.tsunamiNextDeadline;
    if (deadline !== tsunamiDeadline) {
      clearTimeout(tsunamiDeadlineTimer);
      tsunamiDeadline = deadline;
      tsunamiDeadlineTimer = null;
      if (deadline !== null) {
        const timer = setTimeout(() => {
          if (tsunamiDeadlineTimer !== timer) return;
          tsunamiDeadline = null;
          tsunamiDeadlineTimer = null;
          tsunamiSourceStore.invalidateTime();
          handleTsunamiSourceChange();
        }, Math.min(2_147_483_647, Math.max(0, deadline - Date.now())));
        tsunamiDeadlineTimer = timer;
      }
    }
    return snapshot;
  }

  function handleWolfxTsunamiUpdate(payload) {
    const changed = tsunamiSourceStore.acceptWolfx(payload);
    const snapshot = changed ? handleTsunamiSourceChange() : tsunamiSourceStore.snapshot();
    if (!snapshot.tsunamiAwaitingXml || tsunamiXmlRequest) return;
    tsunamiXmlRequest = fetchTsunamiXmlReports().then(({ reports, status }) => {
      const revision = tsunamiSourceStore.revision;
      tsunamiSourceStore.acceptXml(reports, { status });
      if (revision !== tsunamiSourceStore.revision) handleTsunamiSourceChange();
    }).catch(() => {
      recordDiagnostic("tsunami-xml-cross-check", { status: "unavailable" });
    }).finally(() => { tsunamiXmlRequest = null; });
  }

  async function mergeTsunamiSourceData(data,{fromXml=false}={}) {
    if(data.tsunami?.isTestScenario)return {tsunami:data.tsunami,tsunamiStatus:data.tsunamiStatus};
    if(fromXml) tsunamiSourceStore.acceptXml(data.tsunamiSourceReports??[],{status:data.tsunamiStatus});
    const snapshot=syncTsunamiSourceTiming();
    const revision=tsunamiSourceStore.revision;
    if(!snapshot.tsunami)return snapshot;
    try {
      const [areas,stations]=await Promise.all([loadTsunamiAreaLookup(),loadTsunamiStationLookup()]);
      if(revision!==tsunamiSourceStore.revision)return mergeTsunamiSourceData(data);
      return {...snapshot,tsunami:attachTsunamiMapData(snapshot.tsunami,areas,stations)};
    }catch{return tsunamiSourceStore.snapshot();}
  }

  async function mergeEarthquakeRealtimeData(data = {}, realtimeItems = realtimeEarthquakeState.earthquakes, { fromXml = false } = {}) {
    const previousData = latestDataByTab.earthquake;
    const revision = realtimeEarthquakeUpdateId;
    const previousItems = (previousData?.earthquakes ?? []).filter(item =>
      item.source !== "wolfx" || !wolfxEarthquakeClient?.isCancelled(item.eventId));
    let merged = fromXml
      ? reconcileEarthquakeSources(data.earthquakes, previousItems, realtimeItems, realtimeEarthquakeState.connection)
      : mergeRealtimeEarthquakes(previousItems, mergeRealtimeEarthquakes(data.earthquakes ?? [], realtimeItems));
    if (realtimeEarthquakeState.connection.status !== "connected") {
      merged = mergeRealtimeEarthquakes(merged, wolfxEarthquakeClient?.getEarthquakes() ?? []);
    }
    if (fromXml) {
      eewXmlReports = data.earthquakes ?? [];
      syncEewWaveAnimation();
    }
    const mappedEarthquakes = await attachEarthquakeMapDataList(applyHypocenterUpdates(merged));
    const earthquakes = wolfxEarthquakeClient?.attachLongPeriod(mappedEarthquakes) ?? mappedEarthquakes;
    const tsunamiData = await mergeTsunamiSourceData(data,{fromXml});
    // 地図データの非同期準備中に届いた続報・接続状態を取りこぼさない。
    if (revision !== realtimeEarthquakeUpdateId || previousData !== latestDataByTab.earthquake) {
      const nextBase = fromXml ? data : latestDataByTab.earthquake ?? data;
      return mergeEarthquakeRealtimeData(nextBase, realtimeEarthquakeState.earthquakes, { fromXml });
    }
    const activeEewForBulletin = getDisplayedEewEvents().some(event => !event.isCancel);
    if (!simulationEewEvent && fromXml && earthquakeBulletin.get()) {
      const currentBulletin = earthquakeBulletin.get();
      const confirmed = (data.earthquakes ?? []).find(item =>
        isConfirmedEarthquakeReport(item) && isSameEarthquake(item, currentBulletin));
      if (confirmed) earthquakeBulletin.accept(confirmed, [currentBulletin], { activeEew: activeEewForBulletin });
    }
    if (!simulationEewEvent && fromXml && realtimeEarthquakeState.connection.status !== "connected"
      && (activeEewForBulletin || earthquakeBulletin.get())) {
      const incoming = merged.find((item) => isNewEarthquakeReport(item, previousItems));
      if (incoming) earthquakeBulletin.accept(incoming, previousItems, { activeEew: activeEewForBulletin });
    }
    return {
      ...data,
      ...tsunamiData,
      earthquakes,
      realtimeConnection: realtimeEarthquakeState.connection,
      realtimeUpdatedAt: realtimeEarthquakeState.updatedAt,
      hasEarthquakes: earthquakes.length > 0,
      summary: earthquakes.length ? `地震情報 ${earthquakes.length} 件` : data.summary
    };
  }

  function syncEewConnectionIndicator() {
    const indicator = document.getElementById("eew-connection-indicator");
    if (!indicator) return;
    const status = wolfxSharedConnection.status;
    const isError = ["stale", "unsupported", "error", "disconnected"].includes(status);
    const pending = ["connecting", "reconnecting"].includes(status);
    indicator.hidden = !isError && !pending;
    const label = `Wolfx共通 WebSocket：${formatConnectionStatus(wolfxSharedConnection).socket}`;
    indicator.dataset.state = isError ? "error" : pending ? "reconnecting" : "idle";
    indicator.setAttribute("aria-label", label);
    indicator.title = label;
  }

  function syncEewAlertIndicator() {
    const button = document.querySelector('.tab-button[data-tab="earthquake"]');
    if (!button) return;
    const isActive = getDisplayedEewEvents().some((eew) => !eew.isCancel)
      && !simulationEewEvent
      && (earlyAccessEnabled || Boolean(localEewTestEvent));
    button.classList.toggle("has-eew-alert", isActive);
    if (isActive) {
      button.dataset.eewAlert = "緊急地震速報発表中";
    } else {
      delete button.dataset.eewAlert;
    }
  }

  function handleEewUpdate(snapshot) {
    const nextState = snapshot && typeof snapshot === "object"
      ? snapshot
      : { activeEvents: [], recentEvents: [], connection: { status: "stopped" }, updatedAt: null };
    if (nextState.activeEvents?.length && !earlyAccessEnabled) return;
    if (nextState.activeEvents?.some(event => !event.isCancel) && simulationController?.active) {
      simulationController.stop("実際のEEWを受信したためシミュレーションを終了しました。");
    }
    eewState = {
      activeEvents: Array.isArray(nextState.activeEvents) ? nextState.activeEvents : [],
      recentEvents: Array.isArray(nextState.recentEvents) ? nextState.recentEvents : [],
      connection: nextState.connection ?? { status: "stopped" },
      updatedAt: nextState.updatedAt ?? null
    };
    syncEewConnectionIndicator();
    syncEewAlertIndicator();
    const displayedEvents = getDisplayedEewEvents();
    if (earlyAccessEnabled && !localEewTestEvent && !simulationEewEvent) {
      const shouldNavigate = displayedEvents.filter((event) => !event.isCancel).map((event) =>
        earthquakeAutoTab.accept(event, { isEew: true })).some(Boolean);
      if (shouldNavigate) navigateToNewEarthquake();
    }
    syncEewWaveAnimation();
    const summaryEvents = getEewSummaryEvents();
    if (!summaryEvents.some((eew) => eew.eventId === selectedEewEventId)) {
      selectedEewEventId = summaryEvents[0]?.eventId ?? "";
    }
    if (displayedEvents.length) earthquakeView = "recent";
    if (activeTab !== "earthquake" || earthquakeContentMode !== "earthquake") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    if (tab) updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    focusEewOnce();
  }

  function syncEewEarlyAccess() {
    syncEewConnectionIndicator();
    syncEewAlertIndicator();
    if (earlyAccessEnabled) {
      eewClient?.start();
      return;
    }
    eewClient?.stop();
    if (eewState.activeEvents.length || eewState.connection.status !== "stopped") handleEewUpdate(null);
  }

  function selectEewEvent(eventId) {
    if (!getEewSummaryEvents().some((eew) => eew.eventId === eventId)) return;
    selectedEewEventId = eventId;
    const tab = TABS.find((item) => item.id === "earthquake");
    if (tab && activeTab === "earthquake") updateCurrentView(tab, latestDataByTab.earthquake ?? {});
  }

  let localEewTransitionTimer = null;
  function selectLocalEewTestScenario(scenario, step = 0) {
    if (!localEewTestEnabled) return;
    simulationController?.stop();
    clearTimeout(localEewTransitionTimer);
    localEewTransitionTimer = null;
    localEewTestEvents = createLocalEewTestEvents(scenario, { step });
    localEewTestEvent = localEewTestEvents[0] ?? createLocalEewTestEvent(scenario, { step });
    if (scenario.startsWith("transition-") && step === 0) {
      localEewTransitionTimer = setTimeout(() => selectLocalEewTestScenario(scenario, 1), 5000);
    }
    const displayedEvents = getDisplayedEewEvents();
    selectedEewEventId = displayedEvents.at(-1)?.eventId ?? "";
    syncEewAlertIndicator();
    syncEewWaveAnimation();
    if (localEewTestEvent) earthquakeView = "recent";
    if (activeTab !== "earthquake" || earthquakeContentMode !== "earthquake") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    if (tab) updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    focusEewOnce();
  }

  function navigateToNewEarthquake() {
    if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") return;
    if (earthquakeContentMode === "volcano") {
      toggleEarthquakeContentMode();
      return;
    }
    earthquakeView = "recent";
    earthquakeSummaryPage = "earthquake";
    recentEarthquakeScope = "japan";
    void selectTab("earthquake");
  }

  async function selectTab(tabId, { focusInitialEarthquake = false, focusInitialTyphoon = false } = {}) {
    const switchStartedAt = performance.now();
    const tab = TABS.find((item) => item.id === tabId) ?? TABS[0];
    const previousTabId = activeTab;
    const tabChanged = activeTab !== tab.id;
    const requestId = ++activeLoadRequestId;
    if (tabChanged) pendingTabMapMode = null;
    const shouldFocus = tabChanged || focusInitialEarthquake || focusInitialTyphoon;
    if (tabChanged) {
      closeLegendToggle();
      closeMapLayerToggles();
      weatherMap?.prepareTabModeChange(tab.id);
      simulationController?.stop();
      if (earthquakeArchiveAreaDrawing) cancelEarthquakeArchiveAreaDrawing();
      tabAutoFocusGeneration += 1;
      tsunamiCoastFocusPending = shouldAutoFocusTsunamiCoast(tab.id);
    }
    const autoFocusGeneration = tabAutoFocusGeneration;
    if (activeTab === "warnings" && tab.id !== "warnings" && warningDetailsRequest?.abortOnTabChange) {
      warningDetailsRequest.controller.abort();
    }
    activeTab = tab.id;
    void trackDailyTab(tab.id);
    syncSkiResortUi();
    if (customization.startup.tab === "previous") storeCustomizationValue(LAST_TAB_KEY, activeTab);
    if (activeTab !== "amedas") jmaTemperatureController.update({ enabled: false });
    syncSimulationButton();
    syncAmedasRadarOverlayButton();
    syncSnowDepthButton();
    syncTyphoonRadarOverlayButton();
    renderCommunityReportLayerToggle();
    weatherMap?.setCommunityReportsVisible(communityReportsVisible && isRainRadarActive());
    syncEarlyWarningRefreshTimer();
    invalidateScheduledMapRender();
    invalidateScheduledPanelRender();
    syncActiveTabToUrl(tab.id);
    tabControls?.setActiveButton(tab.id);
    const isEarthquakeAmedasSwitch = tabChanged
      && ["earthquake", "amedas"].includes(previousTabId)
      && ["earthquake", "amedas"].includes(tab.id);
    let mapModeAppliedEarly = false;
    if (isEarthquakeAmedasSwitch) {
      try {
        weatherMap?.setMode(tab.id);
        mapModeAppliedEarly = Boolean(weatherMap);
      } catch (error) {
        console.warn("[MeteoScope] immediate tab map update failed", error);
      }
    }
    const cachedData = tab.id === "earthquake" && earthquakeContentMode === "volcano"
      ? volcanoData
      : latestDataByTab[tab.id];
    if (tabChanged && (tab.id === "amedas" || tab.id === "earthquake")) {
      const previewState = {
        status: cachedData ? "ok" : "loading",
        data: buildDisplayData(tab, cachedData ?? {}),
        amedasMetric: activeAmedasMetric,
        amedasPrecipitationPeriod: activeAmedasPrecipitationPeriod,
        selectedAmedasStationId,
        amedasSummaryChartVisible,
        currentLocation: currentLocationInfo,
        earthquakeContentMode,
        recentEarthquakeScope: earlyAccessEnabled ? recentEarthquakeScope : null,
        worldEarthquakeState,
        selectedWorldEarthquakeId: getDisplayedWorldEarthquakeId()
      };
      previewState.recentEarthquakeStatus = getRecentEarthquakeStatus(previewState);
      renderMobileContextDock(tab, previewState);
    }
    await yieldAfterPaint();
    if (requestId !== activeLoadRequestId || activeTab !== tab.id) return;
    if (tab.id !== "radar") {
      stopRadarPlayback();
      stopLightningPlayback();
      stopWeatherChartPlayback();
      stopWeatherChartSatellitePlayback();
      stopWeatherDistributionPlayback();
    }
    const applyMapMode = () => {
      if (pendingTabMapMode !== applyMapMode || requestId !== activeLoadRequestId || activeTab !== tab.id) return;
      pendingTabMapMode = null;
      try {
        if (!mapModeAppliedEarly) weatherMap?.setMode(tab.id);
        if (tabChanged) {
          syncEewWaveAnimation();
          focusEewOnce();
        }
        if (communityReportsVisible && isRainRadarActive()) void refreshCommunityReports();
      } catch (error) {
        console.warn("[MeteoScope] tab map update failed", error);
      }
    };
    pendingTabMapMode = applyMapMode;
    const liveWaves = tab.id === "earthquake" && continuedEewWaves.length;
    const arrival = !liveWaves && waitForSegmentedArrival(document, "main-tabs");
    // Fetch data while the tab moves. Layer activation can trigger an immediate redraw.
    if (mapModeAppliedEarly) applyMapMode();
    else if (arrival) void arrival.then(applyMapMode);
    else applyMapMode();

    if (tab.id === "warnings" && activeWarningView === "early") {
      void refreshWarningDetails({ includeEarlyWarnings: true });
    }
    const waitingForInitialEarthquakes = focusInitialEarthquake && earthquakeContentMode === "earthquake"
      && !cachedData?.earthquakes?.length;
    if (cachedData && !waitingForInitialEarthquakes) {
      let cachedViewUpdated = false;
      try {
        updateCurrentView(tab, cachedData, { deferPanel: true });
        cachedViewUpdated = true;
      } catch (error) {
        console.warn("[MeteoScope] cached tab view update failed", error);
      }
      if (cachedViewUpdated) {
        if (isTabDataFresh(tab.id)) restoreTyphoonRadarOverlay(tab);
        if (shouldFocus) scheduleTabAutoFocus(tab.id, autoFocusGeneration);
        if (tab.id === "earthquake") {
          if (earthquakeContentMode === "volcano") void refreshVolcanoData();
          else void refreshEarthquakeData();
        }
        if (tab.id === "warnings") void refreshRiverFloodData();
        if (!isTabDataFresh(tab.id)) void refreshCachedTab(tab);
        scheduleBackgroundPrefetch(tab.id);
        recordDiagnostic("tab-switch", {
          tab: tab.id,
          cached: true,
          durationMs: Math.round(performance.now() - switchStartedAt)
        });
        return;
      }
    } else {
      scheduleMapRender(tab.id, buildDisplayData(tab, {}));
      schedulePanelRender(tab, {
        status: "loading",
        amedasMetric: activeAmedasMetric,
        amedasPrecipitationPeriod: activeAmedasPrecipitationPeriod,
        warningView: activeWarningView,
        activeKikikuruLayer,
        radarPlaying: Boolean(radarPlayTimer),
        weatherChartPlaying: Boolean(weatherChartPlayTimer),
        currentLocation: currentLocationInfo,
        myAreas,
        locationInsights: buildLocationInsights(tab.id, null),
        earthquakeContentMode,
        earthquakeActiveFaultVisible,
        earthquakePlateBoundaryVisible,
        earthquakePlateDepthContoursVisible,
        weatherChartEnabled,
        weatherChartStatus,
        weatherChart: weatherChartData,
        weatherChartSatellite: getWeatherChartSatelliteState(),
        weatherDistributionMode,
        weatherDistributionStatus,
        weatherDistribution: getActiveWeatherDistribution(),
        lightningEnabled,
        lightningStatus,
        lightning: lightningData,
        lightningPlaying: Boolean(lightningPlayTimer)
      });
    }

    try {
      await yieldToMainThread();
      if (requestId !== activeLoadRequestId || activeTab !== tab.id) return;
      const nextData = tab.id === "earthquake" && earthquakeContentMode === "volcano"
        ? await fetchVolcanoXmlList()
        : await loadTabData(tab.id);
      if (requestId !== activeLoadRequestId || activeTab !== tab.id) return;
      const data = tab.id === "warnings" ? mergeWarningTabData(latestDataByTab.warnings, nextData) : nextData;
      if (tab.id === "earthquake" && earthquakeContentMode === "volcano") {
        volcanoData = data;
        volcanoLoadedAt = Date.now();
      }
      else {
        latestDataByTab[tab.id] = data;
        tabDataLoadedAt[tab.id] = Date.now();
      }
      updateCurrentView(tab, data, { deferPanel: true });
      restoreTyphoonRadarOverlay(tab);
      if (shouldFocus) scheduleTabAutoFocus(tab.id, autoFocusGeneration);
      if (tab.id === "warnings") void refreshRiverFloodData();
      scheduleBackgroundPrefetch(tab.id);
      recordDiagnostic("tab-switch", {
        tab: tab.id,
        cached: false,
        durationMs: Math.round(performance.now() - switchStartedAt)
      });
    } catch (error) {
      if (requestId !== activeLoadRequestId || activeTab !== tab.id) return;
      console.warn(`[MeteoScope] ${tab.id} load failed`, error);
      schedulePanelRender(tab, {
        status: "error",
        error,
        amedasMetric: activeAmedasMetric,
        amedasPrecipitationPeriod: activeAmedasPrecipitationPeriod,
        warningView: activeWarningView,
        activeKikikuruLayer,
        radarPlaying: Boolean(radarPlayTimer),
        weatherChartPlaying: Boolean(weatherChartPlayTimer),
        currentLocation: currentLocationInfo,
        myAreas,
        locationInsights: buildLocationInsights(tab.id, null),
        earthquakeContentMode,
        earthquakeActiveFaultVisible,
        earthquakePlateBoundaryVisible,
        earthquakePlateDepthContoursVisible,
        weatherChartEnabled,
        weatherChartStatus,
        weatherChart: weatherChartData,
        weatherChartSatellite: getWeatherChartSatelliteState()
      });
    }
  }

  function selectAmedasMetric(metricId) {
    activeAmedasMetric = AMEDAS_METRICS.some((item) => item.id === metricId) ? metricId : AMEDAS_METRICS[0].id;
    if (activeTab !== "amedas") return;
    const tab = TABS.find((item) => item.id === "amedas");
    updateCurrentView(tab, latestDataByTab.amedas);
    const selectedPoint = findAmedasStation(selectedAmedasStationId);
    if (selectedPoint && (
      amedasDailyChart.metricId !== activeAmedasMetric
      || (activeAmedasMetric === "precipitation"
        && amedasDailyChart.precipitationPeriod !== activeAmedasPrecipitationPeriod)
    )) {
      void loadAmedasDailyChart(selectedPoint, activeAmedasMetric, amedasDailyChartDayOffset);
    }
  }

  function selectAmedasPrecipitationPeriod(periodId) {
    const normalizedPeriod = normalizeAmedasPrecipitationPeriod(periodId);
    if (normalizedPeriod === activeAmedasPrecipitationPeriod) return;
    activeAmedasPrecipitationPeriod = normalizedPeriod;
    saveAmedasPrecipitationPeriod(normalizedPeriod);
    if (activeTab !== "amedas") return;

    const tab = TABS.find((item) => item.id === "amedas");
    updateCurrentView(tab, latestDataByTab.amedas);
    const selectedPoint = findAmedasStation(selectedAmedasStationId);
    if (selectedPoint && activeAmedasMetric === "precipitation") {
      void loadAmedasDailyChart(selectedPoint, activeAmedasMetric, amedasDailyChartDayOffset);
    }
  }

  function selectAmedasDailyChartDay(dayOffset) {
    const normalizedDayOffset = Number(dayOffset) === 1 ? 1 : 0;
    if (normalizedDayOffset === amedasDailyChartDayOffset) return;
    amedasDailyChartDayOffset = normalizedDayOffset;
    const selectedPoint = findAmedasStation(selectedAmedasStationId);
    if (!selectedPoint) return;
    void loadAmedasDailyChart(selectedPoint, activeAmedasMetric, amedasDailyChartDayOffset);
  }

  async function refreshEarlyAccess() {
    const requestId = ++earlyAccessRequestId;
    const result = await validateEarlyAccess();
    if (requestId !== earlyAccessRequestId) return earlyAccessState;
    earlyAccessState = result;
    const accessChanged = earlyAccessEnabled !== result.active;
    earlyAccessEnabled = result.active;
    applyEarlyAccessState(accessChanged);
    return result;
  }

  function hasTemperatureEstimationAccess() {
    return canUseTemperatureEstimation({ earlyAccessEnabled, temperatureEstimationAllowed: earlyAccessState.temperatureEstimationAllowed });
  }

  function applyEarlyAccessState(accessChanged) {
    if (!hasTemperatureEstimationAccess()) localTemperatureController.update({ enabled: false });
    document.documentElement.dataset.earlyAccess = earlyAccessEnabled ? "active" : "inactive";
    syncSkiResortUi();
    document.dispatchEvent(new CustomEvent("meteoscope:early-access-change"));
    syncEewEarlyAccess();
    void applyActiveFaultDataSource();
    refreshWeatherChartAccessMode();
    if (!earlyAccessEnabled && earthquakeNearbySearchActive) closeNearbyEarthquakeSearch();
    const leaveWorld = !earlyAccessEnabled && recentEarthquakeScope === "world";
    if (!earlyAccessEnabled && (accessChanged || leaveWorld)) {
      recentEarthquakeScope = "japan";
      selectedWorldEarthquakeId = "";
      worldEarthquakeRequest?.controller.abort();
      worldEarthquakeRequest = null;
      worldEarthquakeState = idleWorldEarthquakeState;
      syncSimulationButton();
    }
    if (activeTab === "earthquake" && (accessChanged || leaveWorld)) {
      refreshWorldEarthquakeView({ immediateMap: true });
      if (leaveWorld && earthquakeView === "recent" && earthquakeSummaryPage === "earthquake") focusSelectedEarthquake();
    }
    if (activeTab === "amedas") refreshAmedasPanel();
    refreshSettingsModalView();
  }

  function canChooseActiveFaultSource() {
    return earlyAccessEnabled;
  }

  function getEffectiveActiveFaultSource() {
    return canChooseActiveFaultSource() && (activeFaultSourcePreference !== "gsj" || earlyAccessState.activeFaultSource === "gsj")
      ? activeFaultSourcePreference : "jshis";
  }

  function getDisplayedActiveFaultSource() {
    const source = getEffectiveActiveFaultSource();
    return source === "gsj" && earlyAccessActiveFaultDataState.status !== "ready" ? "jshis" : source;
  }

  function setActiveFaultSourcePreference(source) {
    if (!canChooseActiveFaultSource() || !["jshis", "jma", ...(earlyAccessState.activeFaultSource === "gsj" ? ["gsj"] : [])].includes(source)) return;
    activeFaultSourcePreference = source;
    saveActiveFaultSourcePreference(source);
    void applyActiveFaultDataSource();
  }

  async function applyActiveFaultDataSource() {
    const source = getEffectiveActiveFaultSource();
    if (source !== "gsj") {
      earlyAccessActiveFaultDataRequestId += 1;
      earlyAccessActiveFaultDataRequest = null;
      earlyAccessActiveFaultDataState = { status: "idle", data: null, error: "" };
      weatherMap?.setGsjActiveFaultData(null);
      weatherMap?.setActiveFaultDataSource(source);
      return source;
    }

    if (earlyAccessActiveFaultDataState.data) {
      weatherMap?.setGsjActiveFaultData(earlyAccessActiveFaultDataState.data);
      weatherMap?.setActiveFaultDataSource("gsj");
      return "gsj";
    }
    if (earlyAccessActiveFaultDataRequest) return earlyAccessActiveFaultDataRequest;

    const requestId = ++earlyAccessActiveFaultDataRequestId;
    earlyAccessActiveFaultDataState = { status: "loading", data: null, error: "" };
    weatherMap?.setActiveFaultDataSource("jshis");
    refreshSettingsModalView();
    if (activeTab === "earthquake") refreshActivePanel();

    const request = fetchEarlyAccessActiveFaultSegments()
      .then((data) => {
        if (requestId !== earlyAccessActiveFaultDataRequestId || getEffectiveActiveFaultSource() !== "gsj") {
          return getEffectiveActiveFaultSource();
        }
        earlyAccessActiveFaultDataState = { status: "ready", data, error: "" };
        weatherMap?.setGsjActiveFaultData(data);
        weatherMap?.setActiveFaultDataSource("gsj");
        return "gsj";
      })
      .catch((error) => {
        if (requestId !== earlyAccessActiveFaultDataRequestId) return getEffectiveActiveFaultSource();
        if (error?.status === 401 || error?.status === 403) {
          earlyAccessState = { ...earlyAccessState, activeFaultSource: "jshis" };
        }
        console.warn("[MeteoScope] protected GSJ active-fault load failed", error);
        earlyAccessActiveFaultDataState = {
          status: "error",
          data: null,
          error: error?.message || "産総研活断層データを取得できませんでした。"
        };
        weatherMap?.setActiveFaultDataSource("jshis");
        return "jshis";
      })
      .finally(() => {
        if (requestId !== earlyAccessActiveFaultDataRequestId) return;
        earlyAccessActiveFaultDataRequest = null;
        refreshSettingsModalView();
        if (activeTab === "earthquake") refreshActivePanel();
      });
    earlyAccessActiveFaultDataRequest = request;
    return request;
  }

  function refreshWeatherChartAccessMode() {
    const accessModeChanged = weatherChartExtendedHistory !== earlyAccessEnabled
      || (weatherChartRequestExtendedHistory !== null && weatherChartRequestExtendedHistory !== earlyAccessEnabled);
    if (!accessModeChanged || (!weatherChartData && !weatherChartRequest)) return;

    weatherChartRequestId += 1;
    weatherChartRequest = null;
    weatherChartRequestExtendedHistory = null;
    weatherChartData = null;
    weatherChartLoadedAt = 0;
    activeWeatherChartFrameIndex = 0;
    weatherChartStatus = "idle";
    if (!weatherChartEnabled) return;

    weatherChartStatus = "loading";
    refreshRadarPanel();
    void refreshWeatherChartData()
      .then(() => {
        weatherChartStatus = "ok";
      })
      .catch((error) => {
        console.warn("[MeteoScope] weather chart access mode reload failed", error);
        weatherChartStatus = "error";
      })
      .finally(refreshRadarPanel);
  }

  function selectKikikuruLayer(layerId) {
    if (layerId === "status") {
      activeWarningView = activeWarningView === "status" ? "early" : "status";
      syncEarlyWarningRefreshTimer();
      if (activeTab !== "warnings") return;
      const tab = TABS.find((item) => item.id === "warnings");
      updateCurrentView(tab, latestDataByTab.warnings, { immediateMap: true });
      if (activeWarningView === "early") refreshWarningDetails({ includeEarlyWarnings: true });
      return;
    }

    if (layerId === "early") {
      activeWarningView = "early";
      syncEarlyWarningRefreshTimer();
      if (activeTab !== "warnings") return;
      const tab = TABS.find((item) => item.id === "warnings");
      updateCurrentView(tab, latestDataByTab.warnings, { immediateMap: true });
      refreshWarningDetails({ includeEarlyWarnings: true });
      return;
    }

if (layerId === "river") {
      activeWarningView = "river";
      syncEarlyWarningRefreshTimer();
      if (activeTab !== "warnings") return;
      const tab = TABS.find((item) => item.id === "warnings");
      if (!latestDataByTab.warnings?.riverFlood) {
        latestDataByTab.warnings = {
          ...(latestDataByTab.warnings ?? {}),
          riverFlood: { status: "loading", reports: [], riverFeatures: { type: "FeatureCollection", features: [] } }
        };
      }
      updateCurrentView(tab, latestDataByTab.warnings);
      void refreshRiverFloodData();
      return;
    }

    if (layerId !== "kikikuru" && !KIKIKURU_LAYER_OPTIONS.some((element) => element.id === layerId)) return;
    activeWarningView = "kikikuru";
    syncEarlyWarningRefreshTimer();
    if (layerId !== "kikikuru") activeKikikuruLayer = layerId;
    currentKikikuruRequestId += 1;
    currentKikikuruStatus = { status: "loading", elementId: activeKikikuruLayer };
    if (activeTab !== "warnings") return;
    const tab = TABS.find((item) => item.id === "warnings");
    updateCurrentView(tab, latestDataByTab.warnings);
    void refreshKikikuruData();
  }

  function selectTyphoon(typhoonId) {
    activeTyphoonId = String(typhoonId ?? "");
    if (activeTab !== "typhoon") return;
    const tab = TABS.find((item) => item.id === "typhoon");
    updateCurrentView(tab, latestDataByTab.typhoon);
    focusSelectedTyphoon();
  }

  function syncAmedasRadarOverlayButton(displayData) {
    const button = document.getElementById("amedas-radar-overlay-button");
    const status = document.getElementById("amedas-radar-overlay-status");
    const visible = activeTab === "amedas";
    const isEnglish = getCurrentLanguage() === "en";
    button.hidden = !visible;
    button.setAttribute("aria-checked", String(amedasRadarOverlayEnabled));
    status.hidden = !visible || !amedasRadarOverlayEnabled || !displayData || Boolean(displayData.radarTileUrl);
    const message = status.hidden ? "" : amedasRadarOverlayLoading
      ? (isEnglish ? "Loading radar…" : "雨雲を読み込み中…")
      : (isEnglish ? "Radar is unavailable for this observation time." : "この観測時刻の雨雲データはありません。");
    if (status.textContent !== message) status.textContent = message;
  }

  async function refreshRadarOverlayFrames() {
    const radarData = await loadTabData("radar");
    latestDataByTab.radar = mergeRefreshedData("radar", latestDataByTab.radar, radarData);
    tabDataLoadedAt.radar = Date.now();
  }

  async function refreshAmedasRadarOverlay(tab, displayData) {
    if (!amedasRadarOverlayEnabled || !displayData.observationMapTime || displayData.radarTileUrl
      || amedasRadarOverlayLoading || isTabDataFresh("radar")
      || Date.now() - amedasRadarOverlayLastAttempt < TAB_DATA_TTL_MS.radar) return;

    amedasRadarOverlayLoading = true;
    amedasRadarOverlayLastAttempt = Date.now();
    try {
      await refreshRadarOverlayFrames();
    } catch (error) {
      console.warn("[MeteoScope] AMeDAS observation radar overlay failed", error);
    } finally {
      amedasRadarOverlayLoading = false;
    }
    if (activeTab === tab.id && amedasRadarOverlayEnabled) {
      updateCurrentView(tab, latestDataByTab.amedas ?? {}, { deferPanel: true });
    }
  }

  function toggleAmedasRadarOverlay() {
    if (activeTab !== "amedas") return;
    amedasRadarOverlayEnabled = !amedasRadarOverlayEnabled;
    saveOptionalLayerVisibility("amedas-radar", amedasRadarOverlayEnabled);
    updateCurrentView(TABS.find((tab) => tab.id === "amedas"), latestDataByTab.amedas ?? {});
  }

  function syncSnowDepthButton() {
    const button = document.getElementById("amedas-snow-depth-button");
    const status = document.getElementById("amedas-snow-depth-status");
    if (!button || !status) return;
    const visible = activeTab === "amedas" && activeAmedasMetric === "snow";
    button.hidden = !visible;
    button.setAttribute("aria-checked", String(snowDepthEnabled));
    status.hidden = !visible || !snowDepthEnabled;
    const time = snowDepthFrame && new Intl.DateTimeFormat(getCurrentLanguage() === "en" ? "en-GB" : "ja-JP", {
      timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).format(snowDepthFrame.timestamp);
    status.textContent = snowDepthFailed ? localizeText("解析積雪深を取得できませんでした。") : time
      ? (getCurrentLanguage() === "en" ? `Analysis ${time} JST` : `解析時刻 ${time}（日本時間）`)
      : localizeText("解析積雪深を読み込み中…");
  }

  function refreshSnowDepth() {
    if (activeTab !== "amedas" || activeAmedasMetric !== "snow" || !snowDepthEnabled
      || snowDepthRequest || Date.now() - snowDepthLastAttempt < 5 * 60 * 1000) return;
    snowDepthLastAttempt = Date.now();
    snowDepthRequest = fetchSnowDepthFrame().then((frame) => {
      snowDepthFrame = frame;
      snowDepthFailed = !frame;
    }).catch(() => { snowDepthFailed = true; }).finally(() => {
      snowDepthRequest = null;
      if (activeTab === "amedas" && activeAmedasMetric === "snow" && snowDepthEnabled) {
        updateCurrentView(TABS.find((tab) => tab.id === "amedas"), latestDataByTab.amedas ?? {});
      }
    });
  }

  function toggleSnowDepth() {
    if (activeTab !== "amedas" || activeAmedasMetric !== "snow") return;
    snowDepthEnabled = !snowDepthEnabled;
    saveOptionalLayerVisibility("amedas-snow-depth", snowDepthEnabled);
    updateCurrentView(TABS.find((tab) => tab.id === "amedas"), latestDataByTab.amedas ?? {});
  }

  function getTyphoonRadarOverlaySelection(selectedTyphoon) {
    if (!typhoonRadarOverlayEnabled || !selectedTyphoon?.updatedAt) return null;
    return selectTyphoonRadarFrame(
      latestDataByTab.radar?.frames ?? [],
      selectedTyphoon.updatedAt
    );
  }

  function buildTyphoonRadarOverlayState(selectedTyphoon) {
    const selection = getTyphoonRadarOverlaySelection(selectedTyphoon);
    const status = typhoonRadarOverlayEnabled
      ? (typhoonRadarOverlayStatus === "loading"
          ? "loading"
          : (selection ? "ready" : "unavailable"))
      : "idle";
    return {
      enabled: typhoonRadarOverlayEnabled,
      status,
      available: Boolean(selection),
      visible: typhoonRadarOverlayEnabled && Boolean(selection),
      targetTime: selectedTyphoon?.updatedAt ?? "",
      frameTime: selection?.frame?.label ?? "",
      radarTileUrl: selection?.frame?.radarTileUrl ?? null
    };
  }

  function syncTyphoonRadarOverlayButton(displayData = null) {
    const button = document.getElementById("typhoon-radar-overlay-button");
    if (!button) return;
    const selectedTyphoon = displayData?.selectedTyphoon
      ?? (latestDataByTab.typhoon?.typhoons ?? []).find((typhoon) =>
        String(typhoon.id) === String(activeTyphoonId)
      )
      ?? latestDataByTab.typhoon?.typhoons?.[0]
      ?? null;
    const overlay = displayData?.typhoonRadarOverlay
      ?? buildTyphoonRadarOverlayState(selectedTyphoon);
    const isEnglish = getCurrentLanguage() === "en";
    const visible = activeTab === "typhoon"
      && Boolean(selectedTyphoon);
    const label = overlay.status === "loading"
      ? (isEnglish ? "Loading radar for the bulletin time" : "発表時刻の雨雲レーダを読み込み中")
      : overlay.status === "unavailable"
        ? (isEnglish
            ? "Radar for this bulletin time is unavailable"
            : "この発表時刻の雨雲レーダは利用できません")
        : overlay.visible
          ? (isEnglish
              ? `Hide radar at ${overlay.frameTime}`
              : `${overlay.frameTime}の雨雲レーダを隠す`)
          : (isEnglish
              ? "Overlay radar from the typhoon bulletin time"
              : "台風情報の発表時刻の雨雲レーダを重ねる");

    button.hidden = !visible;
    document.getElementById("map-layer-toggle")?.classList.toggle("has-typhoon-radar", visible);
    button.disabled = overlay.status === "loading";
    button.classList.toggle("is-loading", overlay.status === "loading");
    button.classList.toggle("is-unavailable", overlay.status === "unavailable");
    button.setAttribute("aria-description", label);
    button.setAttribute("aria-checked", String(overlay.enabled));
    button.title = label;
    button.dataset.radarTime = overlay.frameTime;
  }

  async function refreshTyphoonRadarOverlayData() {
    try {
      await refreshRadarOverlayFrames();
      const selectedTyphoon = (latestDataByTab.typhoon?.typhoons ?? []).find((typhoon) =>
        String(typhoon.id) === String(activeTyphoonId)
      ) ?? latestDataByTab.typhoon?.typhoons?.[0];
      typhoonRadarOverlayStatus = getTyphoonRadarOverlaySelection(selectedTyphoon)
        ? "ready"
        : "unavailable";
    } catch (error) {
      typhoonRadarOverlayStatus = "unavailable";
      console.warn("[MeteoScope] typhoon bulletin radar overlay failed", error);
    }
  }

  async function toggleTyphoonRadarOverlay() {
    if (activeTab !== "typhoon") return;
    const tab = TABS.find((item) => item.id === "typhoon");
    if (typhoonRadarOverlayEnabled) {
      typhoonRadarOverlayEnabled = false;
      saveOptionalLayerVisibility("typhoon-radar", false);
      typhoonRadarOverlayStatus = "idle";
      updateCurrentView(tab, latestDataByTab.typhoon ?? {});
      return;
    }

    typhoonRadarOverlayEnabled = true;
    saveOptionalLayerVisibility("typhoon-radar", true);
    typhoonRadarOverlayStatus = "loading";
    updateCurrentView(tab, latestDataByTab.typhoon ?? {});
    await refreshTyphoonRadarOverlayData();
    if (activeTab === "typhoon") {
      updateCurrentView(tab, latestDataByTab.typhoon ?? {});
    }
  }

  function isTabDataFresh(tabId) {
    const loadedAt = Number(tabDataLoadedAt[tabId]) || 0;
    const ttlMs = TAB_DATA_TTL_MS[tabId] ?? 60 * 1000;
    return loadedAt > 0 && Date.now() - loadedAt < ttlMs;
  }

  function restoreTyphoonRadarOverlay(tab) {
    if (tab.id !== "typhoon" || !typhoonRadarOverlayEnabled || typhoonRadarOverlayStatus !== "idle") return;
    typhoonRadarOverlayStatus = "loading";
    void refreshTyphoonRadarOverlayData().then(() => {
      if (activeTab === "typhoon") updateCurrentView(tab, latestDataByTab.typhoon ?? {});
    });
  }

  async function refreshCachedTab(tab) {
    if (!tab || tab.id === "earthquake") return;
    try {
      const nextData = await loadTabData(tab.id);
      latestDataByTab[tab.id] = mergeRefreshedData(tab.id, latestDataByTab[tab.id], nextData);
      tabDataLoadedAt[tab.id] = Date.now();
      if (tab.id === "typhoon" && typhoonRadarOverlayEnabled) {
        await refreshTyphoonRadarOverlayData();
      }
      if (activeTab === tab.id) updateCurrentView(tab, latestDataByTab[tab.id], { deferPanel: true });
    } catch (error) {
      console.warn(`[MeteoScope] ${tab.id} background refresh failed`, error);
    }
  }

  function selectEarthquake(earthquakeId) {
    const nextEarthquakeId = String(earthquakeId ?? "");
    const isSelected = nextEarthquakeId === activeEarthquakeId;
    if (isSelected) {
      collapsedEarthquakeId = collapsedEarthquakeId === nextEarthquakeId ? "" : nextEarthquakeId;
    } else {
      activeEarthquakeId = nextEarthquakeId;
      collapsedEarthquakeId = "";
    }
    if (activeTab !== "earthquake") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    updateCurrentView(tab, latestDataByTab.earthquake);
    if (!isSelected) focusSelectedEarthquake();
  }

  function searchNearbyEarthquakes(earthquakeId) {
    if (!earlyAccessEnabled) return;
    const earthquake = latestDataByTab.earthquake?.earthquakes?.find((item) => String(item.id) === String(earthquakeId));
    const coordinates = earthquake?.coordinates?.map(Number);
    if (!earthquake || !Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite)) return;
    const endDate = getEarthquakeHistoryLatestDate(earthquakeHistoryRecentEnabled);
    earthquakeArchiveListVisibleCount = 1;
    selectedHistoricalEarthquakeId = "";
    earthquakeArchiveFilters = {
      startDate: "1919-01-01",
      endDate,
      minIntensity: "3",
      minMagnitude: "0",
      maxDepth: "all",
      sort: "newest",
      keyword: "",
      nearby: { longitude: coordinates[0], latitude: coordinates[1], radiusKm: 50 }
    };
    earthquakeNearbySearchActive = true;
    earthquakeView = "history";
    void refreshEarthquakeArchive(earthquakeArchiveFilters);
  }

  function closeNearbyEarthquakeSearch() {
    earthquakeNearbySearchActive = false;
    const filters = { ...earthquakeArchiveFilters, nearby: null };
    earthquakeArchiveFilters = filters;
    historicalEarthquakeDetailVisible = false;
    selectedHistoricalEarthquakeId = "";
    selectedHistoricalEarthquakeDetail = { id: "", status: "idle", event: null, error: "" };
    earthquakeArchiveListVisibleCount = 1;
    if (activeTab === "earthquake") void refreshEarthquakeArchive(filters);
  }

  async function loadMoreEarthquakeHistory() {
    if (earthquakeHistoryLoadMoreRequest) return;
    const currentData = latestDataByTab.earthquake;
    const earthquakeCount = currentData?.earthquakes?.length ?? 0;
    const previousVisibleCount = earthquakeHistoryVisibleCount;
    const targetVisibleCount = previousVisibleCount + EARTHQUAKE_HISTORY_LOAD_MORE_COUNT;
    if (earthquakeCount >= targetVisibleCount) {
      earthquakeHistoryVisibleCount = targetVisibleCount;
      earthquakeHistoryLoadMoreError = "";
      if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
        refreshActivePanel();
      }
      return;
    }
    if (!currentData?.earthquakeHistoryHasMoreSourceEntries) {
      earthquakeHistoryVisibleCount = Math.min(earthquakeCount, targetVisibleCount);
      earthquakeHistoryLoadMoreError = "";
      if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
        refreshActivePanel();
      }
      return;
    }

    earthquakeHistoryLoadingMore = true;
    earthquakeHistoryLoadMoreError = "";
    refreshActivePanel();
    const previousDetailFetchLimit = earthquakeHistoryDetailFetchLimit;
    earthquakeHistoryLoadMoreRequest = (async () => {
      let nextData = currentData;
      while (
        (nextData?.earthquakes?.length ?? 0) < targetVisibleCount
        && nextData?.earthquakeHistoryHasMoreSourceEntries
        && earthquakeHistoryDetailFetchLimit < EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT
      ) {
        earthquakeHistoryDetailFetchLimit = Math.min(
          EARTHQUAKE_XML_MAX_DETAIL_FETCH_LIMIT,
          earthquakeHistoryDetailFetchLimit + EARTHQUAKE_XML_DETAIL_FETCH_INCREMENT
        );
        nextData = await fetchEarthquakeTabData({
          earthquakeDetailFetchLimit: earthquakeHistoryDetailFetchLimit
        });
      }
      return nextData;
    })()
      .then((nextData) => mergeEarthquakeRealtimeData(nextData, undefined, { fromXml: true }))
      .then((nextData) => {
        latestDataByTab.earthquake = mergeRefreshedData("earthquake",latestDataByTab.earthquake,nextData);
        earthquakeHistoryVisibleCount = Math.min(
          nextData?.earthquakes?.length ?? 0,
          targetVisibleCount
        );
        tabDataLoadedAt.earthquake = Date.now();
        return nextData;
      })
      .catch((error) => {
        earthquakeHistoryDetailFetchLimit = previousDetailFetchLimit;
        earthquakeHistoryLoadMoreError = "過去の地震履歴を取得できませんでした。";
        console.warn("[MeteoScope] older earthquake history load failed", error);
        return currentData;
      })
      .finally(() => {
        earthquakeHistoryLoadingMore = false;
        earthquakeHistoryLoadMoreRequest = null;
        if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
          refreshActivePanel();
        }
      });
    await earthquakeHistoryLoadMoreRequest;
  }

  async function selectTideObservationStation(stationCode) {
    const station = (latestDataByTab.earthquake?.tideStations ?? [])
      .find((item) => String(item.code) === String(stationCode));
    if (!station || earthquakeContentMode !== "earthquake") return;
    const requestId = ++tideObservationRequestId;
    tideObservation = {
      status: "loading",
      station,
      points: [],
      latest: null,
      rangeHours: tideObservation.rangeHours || 24,
      error: ""
    };
    if (activeTab === "earthquake") refreshActivePanel();

    tideObservationRequest = fetchTideObservationSeries(station, { force: true })
      .then((series) => {
        if (requestId !== tideObservationRequestId) return tideObservation;
        tideObservation = {
          ...series,
          status: "ok",
          rangeHours: tideObservation.rangeHours || 24,
          error: ""
        };
        return tideObservation;
      })
      .catch((error) => {
        if (requestId !== tideObservationRequestId) return tideObservation;
        console.warn("[MeteoScope] tide observation unavailable", error);
        tideObservation = {
          ...tideObservation,
          status: "error",
          error: "潮位観測値を取得できませんでした。"
        };
        return tideObservation;
      })
      .finally(() => {
        if (requestId === tideObservationRequestId) tideObservationRequest = null;
        if (requestId === tideObservationRequestId && activeTab === "earthquake") {
          refreshActivePanel();
        }
      });
    return tideObservationRequest;
  }

  function selectTideObservationRange(hours) {
    const rangeHours = Number(hours);
    if (![1, 6, 12, 24].includes(rangeHours) || !tideObservation.station) return;
    tideObservation = { ...tideObservation, rangeHours };
    if (activeTab === "earthquake") refreshActivePanel();
  }

  function closeTideObservation() {
    tideObservationRequestId += 1;
    tideObservationRequest = null;
    tideObservation = {
      status: "idle",
      station: null,
      points: [],
      latest: null,
      rangeHours: tideObservation.rangeHours || 24
    };
    if (activeTab === "earthquake") refreshActivePanel();
  }

  function refreshVolcanoView({ scrollToTop = false } = {}) {
    if (activeTab !== "earthquake" || earthquakeContentMode !== "volcano") return;
    updateCurrentView(TABS.find((item) => item.id === "earthquake"), volcanoData ?? {});
    if (scrollToTop) {
      requestAnimationFrame(() => {
        const sidebar = document.getElementById("sidebar");
        if (sidebar) sidebar.scrollTop = 0;
      });
    }
  }

  function toggleEarthquakeContentMode() {
    simulationController?.stop();
    earthquakeContentMode = earthquakeContentMode === "volcano" ? "earthquake" : "volcano";
    syncSimulationButton();
    selectedVolcanoCode = "";
    selectedVolcanoBulletinId = "";
    selectedVolcanoAshForecastIndex = 0;
    const button = document.querySelector('.tab-button[data-tab="earthquake"]');
    const label = button?.querySelector(".tab-button-label");
    if (label) label.textContent = earthquakeContentMode === "volcano" ? "火山" : "地震";
    button?.classList.toggle("is-volcano-mode", earthquakeContentMode === "volcano");
    button?.setAttribute("aria-label", earthquakeContentMode === "volcano" ? "火山情報" : "地震情報");
    button?.setAttribute(
      "aria-description",
      earthquakeContentMode === "volcano" ? "素早く2回タップで地震情報へ切り替え" : "素早く2回タップで火山情報へ切り替え"
    );
    weatherMap?.setActiveFaultVisible(earthquakeContentMode === "earthquake" && earthquakeActiveFaultVisible);
    weatherMap?.setPlateBoundaryVisible(earthquakeContentMode === "earthquake" && earthquakePlateBoundaryVisible);
    weatherMap?.setPlateDepthContoursVisible(earthquakeContentMode === "earthquake" && earthquakePlateDepthContoursVisible);
    weatherMap?.setTsunamiInundationVisible(isTsunamiSummaryActive() && earthquakeTsunamiInundationVisible);
    void selectTab("earthquake");
  }

  async function refreshVolcanoData({ force = false } = {}) {
    if (activeTab !== "earthquake" || earthquakeContentMode !== "volcano") return volcanoData;
    if (document.hidden && !force) return volcanoData;
    const nextData = await ensureVolcanoData({ force });
    if (activeTab === "earthquake" && earthquakeContentMode === "volcano" && nextData) {
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), nextData);
    }
    return nextData;
  }

  async function ensureVolcanoData({ force = false } = {}) {
    if (!force && volcanoData && Date.now() - volcanoLoadedAt < TAB_DATA_TTL_MS.earthquake) return volcanoData;
    if (volcanoRefreshRequest) return volcanoRefreshRequest;
    volcanoRefreshRequest = fetchVolcanoXmlList()
      .then((nextData) => {
        volcanoData = nextData;
        volcanoLoadedAt = Date.now();
        return nextData;
      })
      .catch((error) => {
        console.warn("[MeteoScope] volcano XML refresh failed", error);
        if (!volcanoData && activeTab === "earthquake" && earthquakeContentMode === "volcano") {
          renderLeftPanelState(TABS.find((item) => item.id === "earthquake"), {
            status: "error",
            error,
            earthquakeContentMode
          });
        }
        return volcanoData;
      })
      .finally(() => { volcanoRefreshRequest = null; });
    return volcanoRefreshRequest;
  }

  async function refreshSelectedVolcanoLatestActivity(volcanoCode) {
    const code = String(volcanoCode ?? "").trim();
    if (!code || !volcanoData?.reports?.length) return;
    if (volcanoLatestActivityRequests.has(code)) return volcanoLatestActivityRequests.get(code);

    const selectedReport = volcanoData.reports.find((report) =>
      String(report?.volcanoCode ?? report?.code ?? "") === code
    );
    const baselineReport = selectedReport?.relatedReports?.find((report) => report.bulletinCode === "CURRENT")
      ?? selectedReport;
    if (!baselineReport) return;

    const request = fetchVolcanoLatestActivityReports(
      [baselineReport],
      { codes: [code], activeOnly: false }
    ).then((latestReports) => {
      if (!latestReports.length || !volcanoData?.reports?.length) return;
      const rawReports = volcanoData.reports.flatMap((report) =>
        report.relatedReports?.length ? report.relatedReports : [report]
      ).filter((report) =>
        !(report.bulletinCode === "ACTIVITY_LATEST" && String(report.volcanoCode ?? "") === code)
      );
      const reports = consolidateVolcanoReports([...latestReports, ...rawReports]);
      volcanoData = {
        ...volcanoData,
        reports,
        mapVolcanoes: reports.filter((report) => Array.isArray(report.coordinates))
      };
      if (activeTab === "earthquake" && earthquakeContentMode === "volcano" && selectedVolcanoCode === code) {
        refreshVolcanoView();
      }
    }).catch((error) => {
      console.warn(`[MeteoScope] latest volcano activity unavailable for ${code}`, error);
    }).finally(() => {
      volcanoLatestActivityRequests.delete(code);
    });
    volcanoLatestActivityRequests.set(code, request);
    return request;
  }

  function selectEarthquakeView(view) {
    if (!["recent", "distribution", "history"].includes(view)) return;
    if (view !== "recent") simulationController?.stop();
    earthquakeNearbySearchActive = false;
    if (view !== "history") cancelEarthquakeArchiveAreaDrawing();
    if (view !== "distribution" && earthquakeDistributionAreaDrawing) {
      weatherMap?.cancelHypocenterAreaDrawing();
      earthquakeDistributionAreaDrawing = false;
    }
    earthquakeView = view;
    syncSimulationButton();
    if (activeTab !== "earthquake") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    if (view === "distribution" && earthquakeDistributionState.status === "idle") {
      void refreshEarthquakeDistribution();
    }
    if (view === "distribution") void ensureEarthquakeDistributionPlateData();
    if (isWorldEarthquakeView()) {
      weatherMap?.showWorldEarthquakeOverview();
      void refreshWorldEarthquakes();
    }
    if (view === "history" && earthquakeArchiveState.status === "idle") {
      void refreshEarthquakeArchive();
    }
  }

  function isWorldEarthquakeView() {
    return earlyAccessEnabled && activeTab === "earthquake" && earthquakeContentMode === "earthquake"
      && earthquakeView === "recent" && earthquakeSummaryPage === "earthquake" && recentEarthquakeScope === "world";
  }

  function getDisplayedWorldEarthquakeId() {
    return selectedWorldEarthquakeId || worldEarthquakeState.events[0]?.id || "";
  }

  function selectRecentEarthquakeScope(scope) {
    if (scope === "world" && !earlyAccessEnabled) return;
    if (activeTab !== "earthquake" || earthquakeContentMode !== "earthquake" || earthquakeView !== "recent"
      || earthquakeSummaryPage !== "earthquake" || !["japan", "world"].includes(scope) || scope === recentEarthquakeScope) return;
    recentEarthquakeScope = scope;
    if (scope === "world") simulationController?.stop();
    syncSimulationButton();
    refreshWorldEarthquakeView({ immediateMap: true });
    if (scope === "world") {
      weatherMap?.showWorldEarthquakeOverview();
      void refreshWorldEarthquakes();
    } else {
      focusSelectedEarthquake();
    }
  }

  function refreshWorldEarthquakeView(options) {
    const tab = TABS.find((item) => item.id === "earthquake");
    updateCurrentView(tab, latestDataByTab.earthquake ?? {}, options);
  }

  function refreshWorldEarthquakes({ force = false } = {}) {
    if (!isWorldEarthquakeView() || document.hidden) return null;
    if (worldEarthquakeRequest) return worldEarthquakeRequest.promise;
    const requestedAt = Date.now();
    if (!force && requestedAt - worldEarthquakeState.requestedAt < WORLD_EARTHQUAKE_REFRESH_MS) return null;
    worldEarthquakeState = {
      ...worldEarthquakeState,
      status: worldEarthquakeState.events.length ? "refreshing" : "loading",
      requestedAt
    };
    const controller = new AbortController();
    const promise = fetchWorldEarthquakes({ signal: controller.signal })
      .then((events) => {
        if (controller.signal.aborted) return;
        if (!events.some((event) => event.id === selectedWorldEarthquakeId)) selectedWorldEarthquakeId = "";
        worldEarthquakeState = { status: "ok", events, requestedAt };
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.warn("[MeteoScope] USGS earthquake feed unavailable", error);
        worldEarthquakeState = { ...worldEarthquakeState, status: "error" };
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        worldEarthquakeRequest = null;
        if (isWorldEarthquakeView()) refreshWorldEarthquakeView();
      });
    worldEarthquakeRequest = { controller, promise };
    if (!worldEarthquakeState.events.length) refreshWorldEarthquakeView();
    return promise;
  }

  function selectWorldEarthquake(id, { focus = true } = {}) {
    if (!isWorldEarthquakeView()) return;
    const earthquake = worldEarthquakeState.events.find((event) => event.id === id);
    if (!earthquake) return;
    if (selectedWorldEarthquakeId !== earthquake.id) {
      selectedWorldEarthquakeId = earthquake.id;
      refreshWorldEarthquakeView({ immediateMap: true });
    }
    if (!focus) return;
    weatherMap?.flyToLocation(earthquake.coordinates, {
      zoom: customization.controls.earthquakeZoom === 7.4 ? 7 : customization.controls.earthquakeZoom,
      followViewport: true,
      duration: 850
    });
  }

  async function ensureEarthquakeDistributionPlateData() {
    if (earthquakeDistributionPlateDataState.data) return earthquakeDistributionPlateDataState.data;
    if (earthquakeDistributionPlateDataRequest) return earthquakeDistributionPlateDataRequest;
    const generation = earthquakePlateDataGeneration;
    const source = earthquakePlateDepthSource;
    earthquakeDistributionPlateDataState = { status: "loading", data: null, error: "" };
    earthquakeDistributionPlateDataRequest = Promise.all([
      fetch(source === "mri" ? MAP_DATA_ENDPOINTS.mriPlateDepthContours : MAP_DATA_ENDPOINTS.slab2DepthContours, { cache: "force-cache" }),
      fetch(MAP_DATA_ENDPOINTS.tectonicPlateBoundaries, { cache: "force-cache" })
    ])
      .then(async ([contoursResponse, boundariesResponse]) => {
        if (!contoursResponse.ok || !boundariesResponse.ok) {
          throw new Error("プレート面データを取得できませんでした");
        }
        return {
          contours: await contoursResponse.json(),
          boundaries: await boundariesResponse.json()
        };
      })
      .then((data) => {
        if (generation !== earthquakePlateDataGeneration) return null;
        earthquakeDistributionPlateDataState = { status: "ok", data, error: "" };
        return data;
      })
      .catch((error) => {
        if (generation !== earthquakePlateDataGeneration) return null;
        earthquakeDistributionPlateDataState = {
          status: "error",
          data: null,
          error: error?.message ?? "プレート面データを取得できませんでした"
        };
        return null;
      })
      .finally(() => {
        if (generation !== earthquakePlateDataGeneration) return;
        earthquakeDistributionPlateDataRequest = null;
        if (activeTab === "earthquake" && earthquakeView === "distribution") {
          updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
        }
      });
    return earthquakeDistributionPlateDataRequest;
  }

  function isEarthquakeArchiveVisible() {
    return activeTab === "earthquake" && (earthquakeView === "history" || earthquakeNearbySearchActive);
  }

  function resetHistoricalEarthquakeDetail() {
    historicalEarthquakeDetailController?.abort();
    historicalEarthquakeDetailController = null;
    historicalEarthquakeDetailRequestId += 1;
    historicalEarthquakeDetailVisible = false;
    selectedHistoricalEarthquakeDetail = { id: "", status: "idle", event: null, error: "" };
  }

  async function refreshEarthquakeArchive(filters = earthquakeArchiveFilters) {
    if (!earlyAccessEnabled && filters.nearby) return;
    resetHistoricalEarthquakeDetail();
    selectedHistoricalEarthquakeId = "";
    if (earthquakeArchiveRenderFrame !== null) cancelAnimationFrame(earthquakeArchiveRenderFrame);
    earthquakeArchiveRenderFrame = null;
    earthquakeArchiveAbortController?.abort();
    earthquakeArchiveAbortController = new AbortController();
    const signal = earthquakeArchiveAbortController.signal;
    earthquakeArchiveFilters = { ...earthquakeArchiveFilters, ...filters };
    const requestId = ++earthquakeArchiveRequestId;
    earthquakeArchiveState = { status: "loading", data: null, error: "" };
    if (isEarthquakeArchiveVisible()) {
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
    }
    try {
      const data = await searchEarthquakeHistory(earthquakeArchiveFilters, {
        signal,
        preferArchive: true,
        includeRecent: earthquakeHistoryRecentEnabled,
        onProgress: (partialData) => {
          if (requestId !== earthquakeArchiveRequestId) return;
          earthquakeArchiveFilters = partialData.filters;
          earthquakeArchiveState = {
            status: partialData.searchFinished ? "ok" : "refreshing",
            data: partialData,
            error: ""
          };
          if (!partialData.items.some((item) => item.id === selectedHistoricalEarthquakeId)) {
            resetHistoricalEarthquakeDetail();
            selectedHistoricalEarthquakeId = partialData.items[0]?.id ?? "";
          }
          if (isEarthquakeArchiveVisible()) {
            if (earthquakeArchiveRenderFrame === null) {
              earthquakeArchiveRenderFrame = requestAnimationFrame(() => {
                earthquakeArchiveRenderFrame = null;
                if (requestId === earthquakeArchiveRequestId && isEarthquakeArchiveVisible()) {
                  updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
                }
              });
            }
          }
        }
      });
      if (requestId !== earthquakeArchiveRequestId) return;
      earthquakeArchiveFilters = data.filters;
      earthquakeArchiveState = { status: "ok", data, error: "" };
      if (!data.items.some((item) => item.id === selectedHistoricalEarthquakeId)) {
        resetHistoricalEarthquakeDetail();
        selectedHistoricalEarthquakeId = data.items[0]?.id ?? "";
      }
    } catch (error) {
      if (requestId !== earthquakeArchiveRequestId) return;
      if (signal.aborted) return;
      earthquakeArchiveState = {
        ...earthquakeArchiveState,
        status: earthquakeArchiveState.data?.queryCount ? "partial-error" : "error",
        error: error?.message ?? "過去の地震を検索できませんでした"
      };
    }
    if (requestId === earthquakeArchiveRequestId) earthquakeArchiveAbortController = null;
    if (earthquakeArchiveRenderFrame !== null) cancelAnimationFrame(earthquakeArchiveRenderFrame);
    earthquakeArchiveRenderFrame = null;
    if (isEarthquakeArchiveVisible()) {
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
    }
  }

  async function continueHistoricalEarthquakeSearch() {
    const previous = earthquakeArchiveState.data;
    if (!previous || earthquakeArchiveState.status === "refreshing") return;
    earthquakeArchiveAbortController?.abort();
    const controller = new AbortController();
    earthquakeArchiveAbortController = controller;
    const requestId = ++earthquakeArchiveRequestId;
    earthquakeArchiveState = { status: "refreshing", data: previous, error: "" };
    const render = () => {
      if (isEarthquakeArchiveVisible()) updateCurrentView(TABS.find(item => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
    };
    render();
    try {
      const data = await continueEarthquakeHistorySearch(previous, { signal: controller.signal });
      if (requestId !== earthquakeArchiveRequestId || controller.signal.aborted) return;
      earthquakeArchiveState = { status: "ok", data, error: "" };
    } catch (error) {
      if (requestId !== earthquakeArchiveRequestId || controller.signal.aborted) return;
      earthquakeArchiveState = { status: "partial-error", data: previous, error: "続きの期間を取得できませんでした" };
    } finally {
      if (requestId === earthquakeArchiveRequestId) {
        earthquakeArchiveAbortController = null;
        render();
      }
    }
  }

  function selectHistoricalEarthquake(earthquakeId) {
    const item = earthquakeArchiveState.data?.items?.find((candidate) => (
      String(candidate.id) === String(earthquakeId)
    ));
    if (!item) return;
    selectedHistoricalEarthquakeId = String(item.id);
    historicalEarthquakeDetailVisible = true;
    if (isEarthquakeArchiveVisible()) {
      updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
      if (customization.controls.earthquakeFocus) weatherMap?.flyToLocation(item.coordinates, {
        ...(customization.controls.earthquakeZoom === 7.4 ? { minZoom: 6.5 } : { zoom: customization.controls.earthquakeZoom }),
        followViewport: true,
        duration: 750
      });
    }
    void loadSelectedHistoricalEarthquakeDetail(item);
  }

  function closeHistoricalEarthquakeDetail() {
    historicalEarthquakeDetailVisible = false;
    if (selectedHistoricalEarthquakeDetail.status === "loading") {
      historicalEarthquakeDetailController?.abort();
      historicalEarthquakeDetailController = null;
      historicalEarthquakeDetailRequestId += 1;
      selectedHistoricalEarthquakeDetail = { id: selectedHistoricalEarthquakeId, status: "idle", event: null, error: "" };
    }
    if (isEarthquakeArchiveVisible()) {
      updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
    }
  }

  async function loadSelectedHistoricalEarthquakeDetail(item) {
    const id = String(item?.id ?? "");
    if (!id) return;
    if (selectedHistoricalEarthquakeDetail.id === id && selectedHistoricalEarthquakeDetail.status === "ok"
      && selectedHistoricalEarthquakeDetail.event?.longPeriodStatus !== "unavailable") {
      if (isEarthquakeArchiveVisible()) updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
      return;
    }
    historicalEarthquakeDetailController?.abort();
    const controller = new AbortController();
    historicalEarthquakeDetailController = controller;
    const requestId = ++historicalEarthquakeDetailRequestId;
    selectedHistoricalEarthquakeDetail = { id, status: "loading", event: null, error: "" };
    if (isEarthquakeArchiveVisible()) updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
    try {
      const event = item.dataSource === "p2p"
        ? await fetchRecentEarthquakeDetail(item, { signal: controller.signal })
        : await fetchEarthquakeHistoryEvent(id, { signal: controller.signal });
      if (requestId !== historicalEarthquakeDetailRequestId || controller.signal.aborted
        || selectedHistoricalEarthquakeId !== id || !historicalEarthquakeDetailVisible) return;
      selectedHistoricalEarthquakeDetail = { id, status: "ok", event, error: "" };
      if (isEarthquakeArchiveVisible()) {
        updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
        const coordinates = buildEarthquakeFocusCoordinates({
          coordinates: item.coordinates,
          intensityStations: event.stations,
          intensityAreaFeatures: event.intensityAreaFeatures
        });
        if (customization.controls.earthquakeFocus && coordinates.length > 1) weatherMap?.fitToCoordinates(coordinates, {
          maxZoom: customization.controls.earthquakeZoom === 7.4 ? 8.8 : customization.controls.earthquakeZoom,
          followViewport: true,
          duration: 850
        });
      }
    } catch (error) {
      if (requestId !== historicalEarthquakeDetailRequestId || controller.signal.aborted
        || selectedHistoricalEarthquakeId !== id || !historicalEarthquakeDetailVisible) return;
      selectedHistoricalEarthquakeDetail = {
        id,
        status: "error",
        event: null,
        error: error?.message ?? "地震の詳細を取得できませんでした"
      };
      if (isEarthquakeArchiveVisible()) updateCurrentView(TABS.find((candidate) => candidate.id === "earthquake"), latestDataByTab.earthquake ?? {});
    } finally {
      if (requestId === historicalEarthquakeDetailRequestId) historicalEarthquakeDetailController = null;
    }
  }

  function updateEarthquakeDistributionFilters(filters = {}) {
    const requestedStartDate = filters.startDate ?? earthquakeDistributionFilters.startDate;
    const requestedEndDate = filters.endDate ?? earthquakeDistributionFilters.endDate;
    const normalizedRange = normalizeHypocenterDistributionRange(
      requestedStartDate,
      requestedEndDate
    );
    earthquakeDistributionFilters = {
      ...earthquakeDistributionFilters,
      dayOffset: Number.isInteger(Number(filters.dayOffset))
        ? Math.min(HYPOCENTER_DISTRIBUTION_MAX_DAY_OFFSET, Math.max(0, Number(filters.dayOffset)))
        : earthquakeDistributionFilters.dayOffset,
      minMagnitude: filters.minMagnitude ?? earthquakeDistributionFilters.minMagnitude,
      maxDepth: filters.maxDepth ?? earthquakeDistributionFilters.maxDepth,
      rangeEnabled: filters.rangeEnabled ?? earthquakeDistributionFilters.rangeEnabled,
      startDate: normalizedRange?.startDate ?? requestedStartDate,
      endDate: normalizedRange?.endDate ?? requestedEndDate,
      areaPolygon: filters.areaPolygon ?? earthquakeDistributionFilters.areaPolygon,
      includeRecentXml: earthquakeDistributionRecentXmlVisible
    };
    void refreshEarthquakeDistribution();
  }

  function selectEarthquakeDistributionRangeMode(enabled) {
    if (enabled === earthquakeDistributionFilters.rangeEnabled) return;
    if (!enabled && earthquakeDistributionAreaDrawing) {
      weatherMap?.cancelHypocenterAreaDrawing();
      earthquakeDistributionAreaDrawing = false;
    }
    updateEarthquakeDistributionFilters({ rangeEnabled: enabled });
  }

  function cancelEarthquakeArchiveAreaDrawing() {
    if (!earthquakeArchiveAreaDrawing) return;
    weatherMap?.cancelHypocenterAreaDrawing();
    earthquakeArchiveAreaDrawing = false;
  }

  function startEarthquakeArchiveAreaSearch(filters) {
    if (activeTab !== "earthquake" || earthquakeView !== "history") return;
    if (earthquakeArchiveAreaDrawing) {
      cancelEarthquakeArchiveAreaDrawing();
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
      return;
    }
    const searchFilters = { ...earthquakeArchiveFilters, ...filters };
    const started = weatherMap?.startHypocenterAreaSelection((areaPolygon) => {
      cancelEarthquakeArchiveAreaDrawing();
      window.dispatchEvent(new CustomEvent("sidebar-drawer-state", { detail: "full" }));
      if (areaPolygon.length >= 3 && activeTab === "earthquake" && earthquakeView === "history") {
        void refreshEarthquakeArchive({ ...searchFilters, areaPolygon, nearby: null });
      } else {
        updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
      }
    });
    if (!started) return;
    earthquakeArchiveAreaDrawing = true;
    if (searchFilters.areaPolygon?.length) {
      void refreshEarthquakeArchive({ ...searchFilters, areaPolygon: [] });
    } else {
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
    }
    window.dispatchEvent(new CustomEvent("sidebar-drawer-state", { detail: "peek" }));
  }

  function startEarthquakeDistributionAreaSearch() {
    if (activeTab !== "earthquake" || earthquakeView !== "distribution") return;
    if (earthquakeDistributionAreaDrawing) {
      weatherMap?.cancelHypocenterAreaDrawing();
      earthquakeDistributionAreaDrawing = false;
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
      return;
    }
    earthquakeDistribution3DEnabled = false;
    saveOptionalLayerVisibility("earthquake-3d", false);
    const started = weatherMap?.startHypocenterAreaSelection((areaPolygon) => {
      earthquakeDistributionAreaDrawing = false;
      if (activeTab !== "earthquake" || earthquakeView !== "distribution") return;
      window.dispatchEvent(new CustomEvent("sidebar-drawer-state", { detail: "full" }));
      if (!Array.isArray(areaPolygon) || areaPolygon.length < 3) {
        updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
        return;
      }
      updateEarthquakeDistributionFilters({ areaPolygon });
    });
    if (!started) return;
    earthquakeDistributionAreaDrawing = true;
    if (earthquakeDistributionFilters.areaPolygon?.length) {
      updateEarthquakeDistributionFilters({ areaPolygon: [] });
    } else {
      updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
    }
    window.dispatchEvent(new CustomEvent("sidebar-drawer-state", { detail: "peek" }));
  }

  function clearEarthquakeDistributionAreaSearch() {
    weatherMap?.clearHypocenterAreaSelection();
    earthquakeDistributionAreaDrawing = false;
    updateEarthquakeDistributionFilters({ areaPolygon: [] });
  }

  function setEarthquakeHistoryRecentEnabled(enabled) {
    const previousLatest = getEarthquakeHistoryLatestDate(earthquakeHistoryRecentEnabled);
    earthquakeHistoryRecentEnabled = saveEarthquakeHistoryRecentEnabled(enabled);
    const latest = getEarthquakeHistoryLatestDate(earthquakeHistoryRecentEnabled);
    if (earthquakeArchiveFilters.endDate === previousLatest) earthquakeArchiveFilters = { ...earthquakeArchiveFilters, endDate: latest };
    resetHistoricalEarthquakeDetail();
    selectedHistoricalEarthquakeId = "";
    historicalEarthquakeDetailVisible = false;
    refreshSettingsModalView();
    if (earthquakeView === "history") void refreshEarthquakeArchive();
    else {
      earthquakeArchiveAbortController?.abort();
      earthquakeArchiveRequestId += 1;
      earthquakeArchiveState = { status: "idle", data: null, error: "" };
    }
  }

  function setEarthquakeDistributionRecentXmlVisible(visible) {
    earthquakeDistributionRecentXmlVisible = Boolean(visible);
    saveEarthquakeDistributionRecentXmlVisibility(
      earthquakeDistributionRecentXmlVisible
    );
    earthquakeDistributionFilters = {
      ...earthquakeDistributionFilters,
      dayOffset: 0,
      includeRecentXml: earthquakeDistributionRecentXmlVisible
    };
    earthquakeDistributionState = { status: "loading", data: null, error: "" };
    refreshSettingsModalView();
    if (activeTab === "earthquake") {
      const tab = TABS.find((item) => item.id === "earthquake");
      updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    }
    void refreshEarthquakeDistribution({ force: true });
  }

  function selectEarthquakeDistributionPresentation(presentation) {
    earthquakeDistribution3DEnabled = presentation === "3d";
    saveOptionalLayerVisibility("earthquake-3d", earthquakeDistribution3DEnabled);
    if (activeTab !== "earthquake") return;
    if (earthquakeDistribution3DEnabled && (earthquakeView !== "distribution" || earthquakeSummaryPage !== "earthquake")) {
      earthquakeSummaryPage = "earthquake";
      selectEarthquakeView("distribution");
      return;
    }
    if (earthquakeView !== "distribution") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    updateCurrentView(tab, latestDataByTab.earthquake ?? {});
  }

  async function refreshEarthquakeDistribution({ force = false } = {}) {
    const requestId = ++earthquakeDistributionRequestId;
    earthquakeDistributionState = {
      ...earthquakeDistributionState,
      status: earthquakeDistributionState.data ? "refreshing" : "loading",
      error: ""
    };
    if (activeTab === "earthquake" && earthquakeView === "distribution") {
      const tab = TABS.find((item) => item.id === "earthquake");
      updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    }
    try {
      let filters = earthquakeDistributionFilters;
      if (filters.rangeEnabled && !normalizeHypocenterDistributionRange(filters.startDate, filters.endDate)) {
        let availableDates = earthquakeDistributionState.data?.availableDates;
        if (!availableDates?.length) {
          const daily = await fetchHypocenterDistribution({ ...filters, rangeEnabled: false }, { force });
          if (requestId !== earthquakeDistributionRequestId) return;
          availableDates = daily.availableDates;
        }
        const endDate = availableDates?.[0];
        if (!endDate) throw new Error("検索できる日付がありません。");
        const startDate = availableDates[6] ?? availableDates.at(-1);
        filters = { ...filters, startDate, endDate };
        earthquakeDistributionFilters = filters;
      }
      const data = await fetchHypocenterDistribution(filters, { force });
      if (requestId !== earthquakeDistributionRequestId) return;
      earthquakeDistributionState = { status: "ok", data, error: "" };
    } catch (error) {
      if (requestId !== earthquakeDistributionRequestId) return;
      earthquakeDistributionState = {
        ...earthquakeDistributionState,
        status: "error",
        error: error?.message ?? "震央分布を取得できませんでした"
      };
    }
    if (activeTab === "earthquake" && earthquakeView === "distribution") {
      const tab = TABS.find((item) => item.id === "earthquake");
      updateCurrentView(tab, latestDataByTab.earthquake ?? {});
    }
  }

  function setEarthquakePlateDepthSource(source) {
    const next = source === "mri" ? "mri" : "slab2";
    if (next === earthquakePlateDepthSource) return;
    earthquakePlateDepthSource = next;
    try { localStorage.setItem("meteoscope-plate-depth-source", next); } catch {}
    earthquakePlateDataGeneration++;
    earthquakeDistributionPlateDataRequest = null;
    earthquakeDistributionPlateDataState = { status: "idle", data: null, error: "" };
    weatherMap?.setPlateDepthSource(next);
    if (earthquakeView === "distribution") void ensureEarthquakeDistributionPlateData();
    if (activeTab === "earthquake") updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
  }

  function setEarthquakeMapLayerVisible(layerId, visible) {
    const isVisible = Boolean(visible);
    if (layerId === "tsunamiInundation") {
      if (!isTsunamiSummaryActive()) return;
      earthquakeTsunamiInundationVisible = isVisible;
      refreshActivePanel();
      return;
    }
    if (layerId === "activeFault") {
      earthquakeActiveFaultVisible = isVisible;
      weatherMap?.setActiveFaultVisible(isVisible);
    } else if (layerId === "plateBoundary") {
      earthquakePlateBoundaryVisible = isVisible;
      weatherMap?.setPlateBoundaryVisible(isVisible);
    } else if (layerId === "plateDepthContours") {
      earthquakePlateDepthContoursVisible = isVisible;
      weatherMap?.setPlateDepthContoursVisible(isVisible);
    } else if (layerId === "estimatedIntensity") {
      earthquakeEstimatedIntensityVisible = isVisible;
    } else {
      return;
    }
    saveEarthquakeLayerVisibility(layerId, isVisible);
    if (activeTab !== "earthquake") return;
    const tab = TABS.find((item) => item.id === "earthquake");
    updateCurrentView(tab, latestDataByTab.earthquake ?? {});
  }

  function focusSelectedTyphoon() {
    const typhoons = latestDataByTab.typhoon?.typhoons ?? [];
    const selected = typhoons.find((typhoon) => String(typhoon.id) === String(activeTyphoonId)) ?? typhoons[0];
    const coordinates = buildTyphoonFocusCoordinates(selected);
    if (!coordinates.length) return;
    weatherMap?.fitToCoordinates(coordinates, {
      maxZoom: 6.9,
      duration: 900
    });
  }

  function focusEewOnce() {
    if (simulationEewEvent) return;
    if (activeTab !== "earthquake" || earthquakeContentMode !== "earthquake"
      || (!earlyAccessEnabled && !localEewTestEvent) || !weatherMap
      || document.hidden) return;
    const displayedEvents = getDisplayedEewEvents();
    eewAutoFocus.focus(
      displayedEvents.some(event => !event.isCancel) ? displayedEvents : continuedEewWaves,
      weatherMap.focusEmergencyEarthquakeWarning
    );
  }

  function focusSelectedEarthquake() {
    if (!customization.controls.earthquakeFocus) return;
    const earthquakes = latestDataByTab.earthquake?.earthquakes ?? [];
    const selected = earthquakes.find((earthquake) => String(earthquake.id) === String(activeEarthquakeId)) ?? earthquakes[0];
    const coordinates = buildEarthquakeFocusCoordinates(selected);
    if (!coordinates.length) return;
    if (coordinates.length > 1) {
      weatherMap?.fitToCoordinates(coordinates, {
        maxZoom: customization.controls.earthquakeZoom,
        allowWorldZoom: isDistantEarthquakeReport(selected),
        followViewport: true,
        preferClearMap: true,
        duration: 850
      });
      return;
    }
    weatherMap?.flyToLocation(coordinates[0], {
      zoom: customization.controls.earthquakeZoom === 7.4 ? 7 : customization.controls.earthquakeZoom,
      followViewport: true,
      preferClearMap: true,
      duration: 850
    });
  }

  function shouldAutoFocusTsunamiCoast(tabId = activeTab) {
    return customization.controls.tsunamiFocus && isTsunamiSummaryActive(tabId);
  }

  function focusPendingTsunamiCoast(data) {
    if (!shouldAutoFocusTsunamiCoast()) {
      tsunamiCoastFocusPending = false;
      return;
    }
    const report = data.tsunami;
    if (!report?.areas?.some((area) => area.level && area.level !== "none")) {
      const noBulletin = report?.highestLevel === "none" || report?.isCancellation === true
        || ["not-reported", "unavailable"].includes(data.tsunamiStatus);
      if (noBulletin && weatherMap && !getDisplayedEewEvents().length) {
        tsunamiCoastFocusPending = false;
        weatherMap.fitToCoordinates(JAPAN_FOCUS_BOUNDS, {
          maxZoom: 6, followViewport: true, pitch: customization.controls.tsunamiTilt ? TSUNAMI_DEFAULT_PITCH : 0
        });
      } else if (report && !noBulletin) tsunamiCoastFocusPending = false;
      return;
    }
    const coordinates = buildTsunamiFocusCoordinates(report, data.earthquakes ?? []);
    if (!weatherMap || !coordinates.length || getDisplayedEewEvents().length) return;
    tsunamiCoastFocusPending = false;
    weatherMap.fitToCoordinates(coordinates, { maxZoom: 8, followViewport: true, pitch: customization.controls.tsunamiTilt ? TSUNAMI_DEFAULT_PITCH : 0 });
  }

  function scheduleTabAutoFocus(tabId, generation) {
    if (tabId !== "typhoon" && tabId !== "earthquake") return;
    tabAutoFocusSettled = (async () => {
      // Prepare the cached map before moving the camera. Otherwise large
      // geometry transfers start in the middle of the focus animation.
      const eewActive = tabId === "earthquake"
        && (getDisplayedEewEvents().some((event) => !event.isCancel) || continuedEewWaves.length);
      const arrival = !eewActive && waitForSegmentedArrival();
      if (arrival) await arrival;
      await yieldAfterPaint();
      await yieldAfterPaint();
      if (generation !== tabAutoFocusGeneration || activeTab !== tabId) return;
      if (tabId === "typhoon") {
        focusSelectedTyphoon();
      } else if (earthquakeContentMode === "earthquake"
        && earthquakeView === "recent"
        && !earthquakeNearbySearchActive
        && earthquakeSummaryPage === "earthquake") {
        if (getDisplayedEewEvents().some((event) => !event.isCancel) || continuedEewWaves.length) focusEewOnce();
        else if (recentEarthquakeScope !== "world") focusSelectedEarthquake();
      }
      await weatherMap?.whenCameraIdle();
    })().catch((error) => {
      console.warn("[MeteoScope] tab focus failed", error);
    });
  }

  function findAmedasStation(stationId) {
    const data = latestDataByTab.amedas;
    const candidates = [
      data?.points,
      data?.temperatureRankings?.maximum,
      data?.temperatureRankings?.minimum,
      data?.windRankings?.maximum,
      data?.windRankings?.gust,
      data?.pressureRankings?.minimum
    ];
    return candidates.flatMap((items) => items ?? [])
      .find((item) => String(item.id) === String(stationId));
  }

  function focusAmedasStation(point) {
    if (!Array.isArray(point?.coordinates)) return;
    weatherMap?.flyToLocation(point.coordinates, {
      minZoom: 9.2,
      duration: 850
    });
  }

  function selectAmedasStation(stationId) {
    const point = findAmedasStation(stationId);
    if (!point) return;

    selectedAmedasStationId = String(point.id);
    amedasSummaryChartVisible = true;
    focusAmedasStation(point);
    void loadAmedasDailyChart(point, activeAmedasMetric, amedasDailyChartDayOffset);
  }

  async function loadAmedasDailyChart(
    point,
    metricId,
    dayOffset = amedasDailyChartDayOffset,
    precipitationPeriod = activeAmedasPrecipitationPeriod
  ) {
    const displayMode = amedasChartDisplay;
    if (displayMode === "continuous") dayOffset = 0;
    const requestId = ++amedasDailyChartRequestId;
    amedasDailyChart = {
      status: "loading",
      stationId: String(point.id),
      stationName: point.name,
      metricId,
      precipitationPeriod,
      displayMode,
      dayOffset,
      data: null
    };
    refreshAmedasPanel();

    try {
      const data = await fetchAmedasChartSeries(
        point.id,
        latestDataByTab.amedas?.latestRawTime,
        metricId,
        dayOffset,
        precipitationPeriod,
        displayMode
      );
      if (requestId !== amedasDailyChartRequestId) return;
      amedasDailyChart = {
        status: "ok",
        stationId: String(point.id),
        stationName: point.name,
        metricId,
        precipitationPeriod,
        displayMode,
        dayOffset,
        data
      };
    } catch (error) {
      if (requestId !== amedasDailyChartRequestId) return;
      console.warn("[MeteoScope] AMeDAS daily series load failed", error);
      amedasDailyChart = {
        status: "error",
        stationId: String(point.id),
        stationName: point.name,
        metricId,
        precipitationPeriod,
        displayMode,
        dayOffset,
        data: null
      };
    }
    refreshAmedasPanel();
  }

  function updateCurrentView(tab, data, options = {}) {
    // Background fetches may complete after navigation. Keep their cached data,
    // but do not rebuild or replace the panel belonging to the active tab.
    if (!tab || tab.id !== activeTab) return;
    const displayData = buildDisplayData(tab, data);
    const liveAlert = hasLiveMapAlert(displayData);
    if (liveAlert) pendingTabMapMode?.();
    if (tab.id === "amedas") {
      void refreshAmedasRadarOverlay(tab, displayData);
      syncAmedasRadarOverlayButton(displayData);
      refreshSnowDepth();
      syncSnowDepthButton();
    }
    syncTyphoonRadarOverlayButton(tab.id === "typhoon" ? displayData : null);
    if (tab.id === "radar") {
      displayData.weatherChartEnabled = weatherChartEnabled;
      displayData.weatherChartStatus = weatherChartStatus;
      displayData.weatherChart = weatherChartData;
      displayData.weatherChartSatellite = getWeatherChartSatelliteState();
      displayData.weatherDistributionMode = weatherDistributionMode;
      displayData.weatherDistributionStatus = weatherDistributionStatus;
      displayData.weatherDistribution = getActiveWeatherDistribution();
      displayData.lightningEnabled = lightningEnabled;
      displayData.lightningStatus = lightningStatus;
      displayData.lightning = lightningData;
    }
    if (tab.id === "radar") ensureLocationRadarTimeline(displayData);
    const activeTemperatureSource = effectiveTemperatureSource(temperatureSource, hasTemperatureEstimationAccess());
    const localTemperature = tab.id === "amedas" ? localTemperatureController.update({
      enabled: hasTemperatureEstimationAccess() && temperatureEstimationEnabled && usesTemperatureEstimation(activeTemperatureSource) && activeAmedasMetric === "temperature",
      data, location: currentLocationInfo
    }) : null;
    const temperatureNow = Date.now();
    const jmaTemperature = tab.id === "amedas" ? jmaTemperatureController.update({
      enabled: activeAmedasMetric === "temperature" && (activeTemperatureSource === "jma"
        || (activeTemperatureSource === "auto" && temperatureEstimationEnabled && Boolean(getAutoTemperatureFallbackReason(localTemperature, temperatureNow)))), location: currentLocationInfo
    }) : null;
    const displayedTemperature = activeTemperatureSource === "auto"
      ? selectAutoTemperature(localTemperature, jmaTemperature, temperatureNow) : localTemperature ?? jmaTemperature;
    const panelState = {
      status: "ok",
      data: displayData,
      localTemperature: displayedTemperature,
      amedasMetric: activeAmedasMetric,
      amedasPrecipitationPeriod: activeAmedasPrecipitationPeriod,
      selectedAmedasStationId,
      amedasSummaryChartVisible,
      amedasDailyChart,
      amedasDailyChartDayOffset,
      earlyAccessEnabled,
      warningView: activeWarningView,
      activeKikikuruLayer,
      radarPlaying: Boolean(radarPlayTimer),
      weatherChartPlaying: Boolean(weatherChartPlayTimer),
      currentLocation: currentLocationInfo,
      myAreas,
      locationInsights: buildLocationInsights(tab.id, displayData),
      earthquakeContentMode,
      selectedVolcanoCode,
      selectedVolcanoBulletinId,
      selectedVolcanoAshForecastIndex,
      earthquakeActiveFaultVisible,
      earthquakePlateBoundaryVisible,
      earthquakePlateDepthContoursVisible,
      weatherChartEnabled,
      weatherChartStatus,
      weatherChart: weatherChartData,
      weatherChartSatellite: getWeatherChartSatelliteState(),
      weatherDistributionMode,
      weatherDistributionStatus,
      weatherDistribution: getActiveWeatherDistribution(),
      weatherDistributionPlaying: Boolean(weatherDistributionPlayTimer),
      lightningEnabled,
      lightningStatus,
      lightning: lightningData,
      lightningPlaying: Boolean(lightningPlayTimer)
    };
    if (!options.skipMap) {
      if (options.immediateMap) {
        invalidateScheduledMapRender();
        weatherMap?.renderData(tab.id, displayData);
      } else {
        scheduleMapRender(tab.id, displayData);
      }
    }
    const arrival = liveAlert ? null : waitForSegmentedArrival(document, "main-tabs") ?? null;
    if (options.deferPanel || arrival) {
      schedulePanelRender(tab, panelState, arrival);
    } else {
      invalidateScheduledPanelRender();
      renderLeftPanelState(tab, panelState);
    }
  }

  function hasLiveMapAlert(data) {
    return Boolean(data?.eewEvents?.length || data?.tsunami?.isActive);
  }

  function invalidateScheduledMapRender() {
    mapRenderGeneration += 1;
    if (!scheduledMapRenderFrame) return;
    window.cancelAnimationFrame(scheduledMapRenderFrame);
    scheduledMapRenderFrame = 0;
  }

  function scheduleMapRender(tabId, displayData) {
    const generation = ++mapRenderGeneration;
    if (scheduledMapRenderFrame) window.cancelAnimationFrame(scheduledMapRenderFrame);
    scheduledMapRenderFrame = window.requestAnimationFrame(async () => {
      scheduledMapRenderFrame = 0;
      if (generation !== mapRenderGeneration || activeTab !== tabId) return;
      const liveAlert = hasLiveMapAlert(displayData);
      if (liveAlert) pendingTabMapMode?.();
      const arrival = !liveAlert && waitForSegmentedArrival();
      if (arrival) await arrival;
      if (generation !== mapRenderGeneration || activeTab !== tabId) return;
      // Earthquake polygons can be large. Let the deferred summary panel paint
      // before preparing them, and discard work superseded during that yield.
      if (arrival || tabId === "earthquake") await yieldAfterPaint();
      if (generation !== mapRenderGeneration || activeTab !== tabId) return;
      weatherMap?.renderData(tabId, displayData);
      if (tabId === "earthquake" && tsunamiCoastFocusPending) focusPendingTsunamiCoast(displayData);
    });
  }

  function invalidateScheduledPanelRender() {
    panelRenderGeneration += 1;
    if (scheduledPanelRenderFrame) {
      window.cancelAnimationFrame(scheduledPanelRenderFrame);
      scheduledPanelRenderFrame = 0;
    }
    if (scheduledPanelRenderNextFrame) {
      window.cancelAnimationFrame(scheduledPanelRenderNextFrame);
      scheduledPanelRenderNextFrame = 0;
    }
  }

  function schedulePanelRender(tab, panelState, arrival = waitForSegmentedArrival(document, "main-tabs")) {
    invalidateScheduledPanelRender();
    const generation = panelRenderGeneration;
    const queue = () => {
      if (generation !== panelRenderGeneration || activeTab !== tab.id) return;
      scheduledPanelRenderFrame = window.requestAnimationFrame(() => {
        scheduledPanelRenderFrame = 0;
        scheduledPanelRenderNextFrame = window.requestAnimationFrame(() => {
          scheduledPanelRenderNextFrame = 0;
          if (generation !== panelRenderGeneration || activeTab !== tab.id) return;
          renderLeftPanelState(tab, panelState);
        });
      });
    };
    if (arrival) void arrival.then(queue);
    else queue();
  }

  function buildDisplayData(tab, data = {}) {
    if (tab.id === "amedas") {
      const observationMapTime = activeAmedasMetric === "snow" ? data.snowMapTime : data.mapTime;
      const radarFrame = amedasRadarOverlayEnabled
        ? findAmedasRadarFrame(latestDataByTab.radar?.frames ?? [], observationMapTime)
        : null;
      return {
        ...applyAmedasPrecipitationPeriod(data, activeAmedasPrecipitationPeriod),
        latestTime: activeAmedasMetric === "snow" ? (data.snowLatestTime ?? "未取得") : data.latestTime,
        observationMapTime,
        radarTileUrl: radarFrame?.radarTileUrl ?? null,
        snowDepthTileUrl: activeAmedasMetric === "snow" && snowDepthEnabled ? snowDepthFrame?.tileUrl ?? null : null,
        activeMetric: activeAmedasMetric,
        amedasZeroValuesVisible
      };
    }
    if (tab.id === "warnings") return { ...data, activeWarningView, activeKikikuruLayer, currentKikikuruStatus };
    if (tab.id === "typhoon") return buildTyphoonDisplayData(data);
    if (tab.id === "earthquake") {
      if (earthquakeContentMode === "volcano") {
        return {
          ...(volcanoData ?? data ?? {}),
          earthquakeContentMode: "volcano",
          earthquakeView: "volcano",
          selectedVolcanoCode,
          selectedVolcanoAshForecastIndex
        };
      }
      return { ...buildEarthquakeDisplayData(data), earthquakeContentMode: "earthquake" };
    }
    if (tab.id !== "radar") return data;

    const frames = data.frames ?? [];
    const activeFrameIndex = clampRadarIndex(data.activeFrameIndex ?? 0, frames);
    const activeFrame = frames[activeFrameIndex] ?? null;
    const distribution = getActiveWeatherDistribution();
    const distributionFrames = distribution?.frames ?? [];
    const distributionFrameIndex = clampRadarIndex(distribution?.activeFrameIndex ?? 0, distributionFrames);
    const distributionFrame = distributionFrames[distributionFrameIndex] ?? null;
    const satellite = getWeatherChartSatelliteState();
    const satelliteRadarFrame = satellite.radarOverlayFrameIndex >= 0
      ? frames[satellite.radarOverlayFrameIndex] ?? null
      : null;
    const lightningFrames = lightningData?.frames ?? [];
    const lightningFrameIndex = clampRadarIndex(lightningData?.activeFrameIndex ?? 0, lightningFrames);
    const lightningFrame = lightningFrames[lightningFrameIndex] ?? null;
    return {
      ...data,
      activeFrameIndex,
      activeFrame,
      latestTime: weatherDistributionMode
        ? (distributionFrame?.label ?? data.latestTime)
        : (lightningEnabled
        ? (lightningFrame?.label ?? data.latestTime)
        : (activeFrame?.label ?? data.latestTime)),
      latestRawTime: weatherDistributionMode
        ? (distributionFrame?.validtime ?? data.latestRawTime)
        : (lightningEnabled
        ? (lightningFrame?.validtime ?? data.latestRawTime)
        : (activeFrame?.validtime ?? data.latestRawTime)),
      radarTileUrl: weatherChartEnabled || (satellite.enabled && !satelliteRadarFrame) || lightningEnabled || weatherDistributionMode
        ? null
        : ((satellite.enabled ? satelliteRadarFrame : activeFrame)?.radarTileUrl ?? data.radarTileUrl),
      radarNextTileUrl: !weatherChartEnabled && !satellite.enabled && !lightningEnabled && !weatherDistributionMode && frames.length > 1
        ? frames[(activeFrameIndex + (data.prefetchDirection ?? 1) + frames.length) % frames.length]?.radarTileUrl ?? null : null,
      weatherDistributionMode,
      weatherDistributionStatus,
      weatherDistribution: distribution,
      weatherDistributionTileUrl: weatherDistributionMode ? distributionFrame?.distributionTileUrl ?? null : null,
      lightningEnabled,
      lightningStatus,
      lightning: lightningData,
      lightningTileUrl: lightningEnabled ? lightningFrame?.lightningTileUrl ?? null : null,
      lightningObservationUrl: lightningEnabled ? lightningFrame?.lightningObservationUrl ?? null : null,
      weatherChartSatellite: satellite
    };
  }

  function buildTyphoonDisplayData(data = {}) {
    const typhoons = (data.typhoons ?? []).map(localizeTyphoonForDisplay);
    let selected = null;
    if (!typhoons.length) {
      activeTyphoonId = "";
    } else {
      selected = typhoons.find((typhoon) => String(typhoon.id) === String(activeTyphoonId))
        ?? typhoons[0];
      activeTyphoonId = String(selected.id ?? "");
    }

    const typhoonRadarOverlay = buildTyphoonRadarOverlayState(selected);
    return {
      ...data,
      typhoons,
      selectedTyphoonId: activeTyphoonId,
      selectedTyphoon: selected,
      details: selected?.details ?? data.details,
      latestTime: selected?.updatedAt ?? data.latestTime,
      updatedAt: selected?.updatedAt ?? data.updatedAt,
      typhoonRadarOverlay,
      radarTileUrl: typhoonRadarOverlay.visible
        ? typhoonRadarOverlay.radarTileUrl
        : null
    };
  }

  function localizeTyphoonForDisplay(typhoon) {
    if (!typhoon || getCurrentLanguage() !== "en" || !typhoon.nameEn) return typhoon;
    return {
      ...typhoon,
      name: typhoon.nameEn,
      details: {
        ...typhoon.details,
        name: typhoon.details?.nameEn ?? typhoon.nameEn
      }
    };
  }

  function buildEarthquakeDisplayData(data = {}) {
    const distribution = earthquakeDistributionState.data;
    const eewEvents = getEewSummaryEvents();
    const eewData = {
      eewEvents,
      eew: eewEvents.find((event) => event.eventId === selectedEewEventId) ?? eewEvents[0] ?? null
    };
    const earthquakeMapView = isTsunamiSummaryActive("earthquake") ? "tsunami"
      : earthquakeSummaryPage === "earthquake" ? earthquakeView : "recent";
    const showWorld = isWorldEarthquakeView() && !eewEvents.length;
    const distributionData = {
      earthquakeView,
      earthquakeMapView: showWorld ? "world" : earthquakeMapView,
      ...(showWorld ? {
        worldEarthquakes: worldEarthquakeState.events,
        selectedWorldEarthquakeId: getDisplayedWorldEarthquakeId()
      } : {}),
      distribution3DEnabled: earthquakeDistribution3DEnabled,
      distributionFilters: earthquakeDistributionFilters,
      distributionStatus: earthquakeDistributionState.status,
      distributionError: earthquakeDistributionState.error,
      distribution,
      distributionPlateData: earthquakeDistributionPlateDataState.data,
      plateDepthSource: earthquakePlateDepthSource,
      distributionPlateDataStatus: earthquakeDistributionPlateDataState.status,
      distributionAreaDrawing: earthquakeDistributionAreaDrawing,
      distributionItems: distribution?.items ?? []
    };
    const archiveSnapshot = earthquakeArchiveState.data;
    const archivePage = archiveSnapshot?.archivePaged
      ? getEarthquakeHistoryPage(archiveSnapshot.items ?? [], earthquakeArchiveListVisibleCount, archiveSnapshot.filters) : null;
    const archiveMapItems = archivePage
      ? historicalEarthquakeDetailVisible
        ? archivePage.items.filter(item => String(item.id) === selectedHistoricalEarthquakeId)
        : archivePage.items.slice(0, EARTHQUAKE_HISTORY_MAP_LIMIT)
      : archiveSnapshot?.items ?? [];
    const archiveData = {
      earthquakeArchiveAreaDrawing,
      earthquakeArchiveFilters,
      earthquakeHistoryRecentEnabled,
      earthquakeArchiveStatus: earthquakeArchiveState.status,
      earthquakeArchiveError: earthquakeArchiveState.error,
      earthquakeArchive: earthquakeArchiveState.data,
      earthquakeArchiveItems: archiveMapItems,
      earthquakeArchiveListVisibleCount,
      selectedHistoricalEarthquakeId,
      historicalEarthquakeDetailVisible,
      selectedHistoricalEarthquakeDetail,
      earthquakeNearbySearchActive
    };
    const tideData = {
      tideObservation,
      selectedTideStationCode: tideObservation.station?.code ?? "",
      tideStationsVisible: earthquakeSummaryPage === "tide"
    };
    const earthquakes = data.earthquakes ?? [];
    if (!earthquakes.length) {
      activeEarthquakeId = "";
      return {
        ...data,
        ...distributionData,
        ...archiveData,
        ...tideData,
        earthquakeHistoryVisibleCount,
        earthquakeHistoryLoadingMore,
        earthquakeHistoryLoadMoreError,
        activeFaultVisible: earthquakeActiveFaultVisible,
        activeFaultSource: getDisplayedActiveFaultSource(),
        plateBoundaryVisible: earthquakePlateBoundaryVisible,
        plateDepthContoursVisible: earthquakePlateDepthContoursVisible,
        estimatedIntensityVisible: earthquakeEstimatedIntensityVisible,
        ...eewData
      };
    }

    const selected = earthquakes.find((earthquake) => String(earthquake.id) === String(activeEarthquakeId))
      ?? earthquakes[0];
    activeEarthquakeId = String(selected.id ?? "");

    return {
      ...data,
      ...distributionData,
      ...archiveData,
      ...tideData,
      activeFaultVisible: earthquakeActiveFaultVisible,
      activeFaultSource: getDisplayedActiveFaultSource(),
      plateBoundaryVisible: earthquakePlateBoundaryVisible,
      plateDepthContoursVisible: earthquakePlateDepthContoursVisible,
      estimatedIntensityVisible: earthquakeEstimatedIntensityVisible,
      selectedEarthquakeId: activeEarthquakeId,
      collapsedEarthquakeId,
      earthquakeHistoryVisibleCount,
      earthquakeHistoryLoadingMore,
      earthquakeHistoryLoadMoreError,
      ...eewData,
      selectedEarthquake: selected,
      latestTime: selected.reportTime ?? data.latestTime,
      updatedAt: selected.reportTime ?? data.updatedAt
    };
  }

  function buildLocationInsights(tabId, data) {
    if (tabId === "radar") {
      return {
        type: "radar",
        currentLocation: getCurrentLocationTarget(),
        timeline: locationRadarTimeline
      };
    }

    if (tabId === "warnings") {
      if (!["status", "early"].includes(activeWarningView)) return null;
      const warningData = data ?? latestDataByTab.warnings ?? {};
      if (activeWarningView === "early" && warningData.earlyDetailsFailed && !warningData.earlyDetailsLoaded) return null;
      return {
        type: "myAreas",
        warningView: activeWarningView,
        loading: activeWarningView === "early" && !warningData.earlyDetailsLoaded,
        areas: activeWarningView === "early"
          ? buildMyAreaEarlyWarningSummaries(myAreas, warningData)
          : buildMyAreaWarningSummaries(myAreas, warningData)
      };
    }

    return null;
  }

  function getCurrentLocationTarget() {
    if (currentLocationInfo?.status !== "found" || !Array.isArray(currentLocationInfo.coordinates)) return null;
    return {
      id: "current-location",
      kind: "current",
      label: currentLocationInfo.areaName ? `現在地 (${currentLocationInfo.areaName})` : "現在地",
      areaCode: currentLocationInfo.areaCode,
      areaName: currentLocationInfo.areaName,
      prefecture: currentLocationInfo.prefecture,
      coordinates: currentLocationInfo.coordinates
    };
  }

  function ensureLocationRadarTimeline(radarData) {
    const current = getCurrentLocationTarget();
    if (!current) {
      locationRadarTimeline = { status: "idle", points: [] };
      return;
    }

    const frames = radarData?.frames ?? [];
    if (!frames.length) {
      locationRadarTimeline = {
        status: "unavailable",
        points: [],
        message: "雨雲時系列を表示できません。"
      };
      return;
    }

    const sourceKey = [
      current.coordinates.join(","),
      frames.map((frame) => frame.validtime ?? frame.label ?? "").join("|")
    ].join("::");
    if (locationRadarTimeline.sourceKey === sourceKey && locationRadarTimeline.status !== "idle") return;

    const requestId = ++locationRadarRequestId;
    locationRadarTimeline = {
      status: "loading",
      points: [],
      sourceKey,
      location: current,
      message: "現在地直下の雨雲を読み取っています。"
    };

    buildLocationRadarTimeline(current.coordinates, radarData)
      .then((timeline) => {
        if (requestId !== locationRadarRequestId) return;
        locationRadarTimeline = {
          ...timeline,
          sourceKey,
          location: current
        };
        if (activeTab === "radar") refreshActivePanel();
      })
      .catch((error) => {
        if (requestId !== locationRadarRequestId) return;
        console.warn("[MeteoScope] current location radar timeline failed", error);
        locationRadarTimeline = {
          status: "unavailable",
          points: [],
          sourceKey,
          location: current,
          message: "現在地直下の雨雲時系列を取得できませんでした。"
        };
        if (activeTab === "radar") refreshActivePanel();
      });
  }

  function selectRadarFrame(index) {
    if (activeTab !== "radar") return;
    const radarData = latestDataByTab.radar;
    if (!radarData?.frames?.length) return;
    const selected = clampRadarIndex(index, radarData.frames);
    if (selected === radarData.activeFrameIndex) return;
    radarData.prefetchDirection = selected < (radarData.activeFrameIndex ?? 0) ? -1 : 1;
    radarData.activeFrameIndex = selected;
    if (radarSelectionFrame !== null) return;
    radarSelectionFrame = window.requestAnimationFrame(() => {
      radarSelectionFrame = null;
      if (activeTab !== "radar" || latestDataByTab.radar !== radarData) return;
      const tab = TABS.find((item) => item.id === "radar");
      updateCurrentView(tab, radarData);
    });
  }

  function getActiveWeatherDistribution() {
    return weatherDistributionMode
      ? weatherDistributionDataByMode.get(weatherDistributionMode) ?? null
      : null;
  }

  function setWeatherDistributionFrame(index, { refreshPanel = true } = {}) {
    const distribution = getActiveWeatherDistribution();
    if (activeTab !== "radar" || !distribution?.frames?.length) return;
    const next = activateWeatherDistributionFrame(distribution, index);
    weatherDistributionDataByMode.set(weatherDistributionMode, next);
    weatherDistributionStatus = "ok";
    if (refreshPanel) {
      refreshRadarPanel();
      return;
    }
    refreshWeatherDistributionMapLayer();
  }

  function selectWeatherDistributionFrame(index) {
    setWeatherDistributionFrame(index, { refreshPanel: true });
  }

  function stepWeatherDistributionFrame(delta) {
    const distribution = getActiveWeatherDistribution();
    if (!distribution?.frames?.length) return;
    selectWeatherDistributionFrame((distribution.activeFrameIndex ?? 0) + delta);
  }

  function goLatestWeatherDistributionFrame() {
    const distribution = getActiveWeatherDistribution();
    if (!distribution?.frames?.length) return;
    stopWeatherDistributionPlayback();
    weatherDistributionDataByMode.set(
      weatherDistributionMode,
      activateNearestWeatherDistributionFrame(distribution)
    );
    refreshRadarPanel();
  }

  function stepRadarFrame(delta) {
    const radarData = latestDataByTab.radar;
    if (!radarData?.frames?.length) return;
    selectRadarFrame((radarData.activeFrameIndex ?? 0) + delta);
  }

  function goLatestRadarObservation() {
    const radarData = latestDataByTab.radar;
    if (!radarData?.frames?.length) return;
    stopRadarPlayback();
    const latestObservationIndex = findLatestRadarObservationIndex(radarData.frames);
    selectRadarFrame(latestObservationIndex >= 0 ? latestObservationIndex : radarData.frames.length - 1);
  }

  function selectLightningFrame(index) {
    if (activeTab !== "radar" || !lightningData?.frames?.length) return;
    lightningData.activeFrameIndex = clampRadarIndex(index, lightningData.frames);
    lightningData.activeFrame = lightningData.frames[lightningData.activeFrameIndex] ?? null;
    lightningData.lightningTileUrl = lightningData.activeFrame?.lightningTileUrl ?? null;
    lightningData.lightningObservationUrl = lightningData.activeFrame?.lightningObservationUrl ?? null;
    lightningData.latestTime = lightningData.activeFrame?.label ?? lightningData.latestTime;
    lightningData.latestRawTime = lightningData.activeFrame?.validtime ?? lightningData.latestRawTime;
    refreshRadarPanel();
  }

  function stepLightningFrame(delta) {
    if (!lightningData?.frames?.length) return;
    selectLightningFrame((lightningData.activeFrameIndex ?? 0) + delta);
  }

  function goLatestLightningObservation() {
    if (!lightningData?.frames?.length) return;
    stopLightningPlayback();
    const latestIndex = findLatestLightningObservationIndex(lightningData.frames);
    selectLightningFrame(latestIndex >= 0 ? latestIndex : lightningData.frames.length - 1);
  }

  function selectActiveRadarTimelineFrame(index) {
    stopRadarPlayback();
    stopLightningPlayback();
    stopWeatherDistributionPlayback();
    if (weatherDistributionMode) selectWeatherDistributionFrame(index);
    else if (lightningEnabled) selectLightningFrame(index);
    else selectRadarFrame(index);
  }

  function stepActiveRadarTimeline(delta) {
    stopRadarPlayback();
    stopLightningPlayback();
    stopWeatherDistributionPlayback();
    if (weatherDistributionMode) stepWeatherDistributionFrame(delta);
    else if (lightningEnabled) stepLightningFrame(delta);
    else stepRadarFrame(delta);
  }

  function goLatestActiveRadarTimeline() {
    if (weatherDistributionMode) goLatestWeatherDistributionFrame();
    else if (lightningEnabled) goLatestLightningObservation();
    else goLatestRadarObservation();
  }

  function refreshWeatherChartMapLayer() {
    if (activeTab !== "radar" || !latestDataByTab.radar) return;
    const tab = TABS.find((item) => item.id === "radar");
    if (!tab) return;
    const displayData = buildDisplayData(tab, latestDataByTab.radar);
    displayData.weatherChartEnabled = weatherChartEnabled;
    displayData.weatherChartStatus = weatherChartStatus;
    displayData.weatherChart = weatherChartData;
    displayData.weatherChartSatellite = getWeatherChartSatelliteState();
    weatherMap?.renderData(tab.id, displayData);
  }

  function refreshWeatherDistributionMapLayer() {
    if (activeTab !== "radar" || !latestDataByTab.radar) return;
    const tab = TABS.find((item) => item.id === "radar");
    if (!tab) return;
    const displayData = buildDisplayData(tab, latestDataByTab.radar);
    displayData.weatherDistributionMode = weatherDistributionMode;
    displayData.weatherDistributionStatus = weatherDistributionStatus;
    displayData.weatherDistribution = getActiveWeatherDistribution();
    weatherMap?.renderData(tab.id, displayData);
  }

  function setWeatherChartFrame(index, { refreshPanel = true } = {}) {
    if (activeTab !== "radar" || !weatherChartData?.frames?.length) return;
    activeWeatherChartFrameIndex = clampRadarIndex(index, weatherChartData.frames);
    weatherChartData = activateWeatherChartFrame(weatherChartData, activeWeatherChartFrameIndex);
    weatherChartStatus = "ok";
    if (refreshPanel) {
      refreshRadarPanel();
      return;
    }
    refreshWeatherChartMapLayer();
  }

  function previewWeatherChartFrame(index) {
    setWeatherChartFrame(index, { refreshPanel: false });
  }

  function selectWeatherChartFrame(index) {
    setWeatherChartFrame(index, { refreshPanel: true });
  }

  function stepWeatherChartFrame(delta) {
    if (!weatherChartData?.frames?.length) return;
    selectWeatherChartFrame((weatherChartData.activeFrameIndex ?? activeWeatherChartFrameIndex) + delta);
  }

  function goLatestWeatherChartFrame() {
    if (!weatherChartData?.frames?.length) return;
    stopWeatherChartPlayback();
    selectWeatherChartFrame(findLatestWeatherChartFrameIndex(weatherChartData.frames));
  }

  function getWeatherChartSatelliteState() {
    const activeFrameIndex = clampRadarIndex(activeWeatherChartSatelliteFrameIndex, weatherChartSatelliteFrames);
    const selected = !weatherChartSatelliteSelection && activeWeatherChartSatelliteFrameIndex >= 0
      ? weatherChartSatelliteFrames[activeFrameIndex]
      : null;
    const area = weatherChartSatelliteArea;
    const product = weatherChartSatelliteProduct;
    const frame = selected ? { ...selected, tileUrl: buildHimawariTileUrl(selected, area, product) } : null;
    const radarFrames = latestDataByTab.radar?.frames;
    const radarOverlayFrameIndex = weatherChartSatelliteRadarOverlayEnabled
      ? findRadarObservationFrameIndexAtTime(radarFrames, frame?.timestamp, area === "jp" ? 5 * 60 * 1000 : 0)
      : -1;
    const weatherChartFrame = weatherChartSatelliteWeatherChartOverlayEnabled
      ? weatherChartData?.frames?.find((item) => isHimawariTimestampEqualToJstTime(frame?.timestamp, item?.latestTime)) ?? null
      : null;
    return {
      enabled: weatherChartSatelliteEnabled,
      status: weatherChartSatelliteStatus,
      area,
      product,
      weatherChartOverlayEnabled: weatherChartSatelliteWeatherChartOverlayEnabled,
      radarOverlayEnabled: weatherChartSatelliteRadarOverlayEnabled,
      radarOverlayFrameIndex,
      radarOverlayTime: radarFrames?.[radarOverlayFrameIndex]?.label ?? "",
      weatherChartFrame,
      frames: weatherChartSatelliteFrames,
      activeFrameIndex,
      frame,
      playing: Boolean(weatherChartSatellitePlayTimer)
    };
  }

  async function selectWeatherChartSatelliteView(area, product) {
    if (!weatherChartSatelliteEnabled || !Object.hasOwn(HIMAWARI_AREAS, area) || !Object.hasOwn(HIMAWARI_PRODUCTS, product)) return;
    const areaChanged = area !== weatherChartSatelliteArea;
    if (!areaChanged && product === weatherChartSatelliteProduct) return;
    const timestamp = weatherChartSatelliteSelection
      ? weatherChartSatelliteSelection.timestamp
      : weatherChartSatelliteFrames[activeWeatherChartSatelliteFrameIndex]?.timestamp;
    const selection = { timestamp };
    weatherChartSatelliteSelection = selection;
    stopWeatherChartSatellitePlayback();
    weatherChartSatelliteArea = area;
    weatherChartSatelliteProduct = product;
    if (areaChanged) {
      weatherChartSatelliteFrames = [];
      weatherChartSatelliteLoadedAt = 0;
      activeWeatherChartSatelliteFrameIndex = 0;
    }
    weatherChartSatelliteStatus = "loading";
    refreshRadarPanel();
    try {
      const frames = weatherChartSatelliteFrames.length ? weatherChartSatelliteFrames : await refreshWeatherChartSatelliteFrames();
      if (weatherChartSatelliteSelection !== selection) return;
      const index = await findHimawariSwitchFrameIndex(frames, timestamp, area, product);
      if (weatherChartSatelliteSelection !== selection) return;
      const selectedTime = frames[index]?.timestamp;
      const currentIndex = weatherChartSatelliteFrames.findIndex(frame => frame.timestamp === selectedTime);
      activeWeatherChartSatelliteFrameIndex = index < 0 || currentIndex >= 0 ? currentIndex : weatherChartSatelliteFrames.length - 1;
      weatherChartSatelliteStatus = activeWeatherChartSatelliteFrameIndex >= 0 ? "ok" : "error";
    } catch (error) {
      if (weatherChartSatelliteSelection !== selection) return;
      weatherChartSatelliteStatus = "error";
      console.warn("[MeteoScope] Himawari satellite view load failed", error);
    } finally {
      if (weatherChartSatelliteSelection === selection) {
        weatherChartSatelliteSelection = null;
        refreshRadarPanel();
      }
    }
  }

  function setWeatherChartSatelliteFrame(index, { refreshPanel = true } = {}) {
    if (!weatherChartSatelliteFrames.length) return;
    activeWeatherChartSatelliteFrameIndex = clampRadarIndex(index, weatherChartSatelliteFrames);
    if (refreshPanel) refreshRadarPanel();
    else refreshWeatherChartMapLayer();
  }

  function previewWeatherChartSatelliteFrame(index) {
    setWeatherChartSatelliteFrame(index, { refreshPanel: false });
  }

  async function toggleWeatherChartSatelliteLayer(layerId) {
    if (!weatherChartSatelliteEnabled) return;
    if (layerId === "radar") {
      weatherChartSatelliteRadarOverlayEnabled = !weatherChartSatelliteRadarOverlayEnabled;
      saveOptionalLayerVisibility("satellite-radar", weatherChartSatelliteRadarOverlayEnabled);
      refreshRadarPanel();
      return;
    }
    if (layerId !== "weather-chart") return;

    weatherChartSatelliteWeatherChartOverlayEnabled = !weatherChartSatelliteWeatherChartOverlayEnabled;
    if (!weatherChartSatelliteWeatherChartOverlayEnabled) {
      saveOptionalLayerVisibility("satellite-weather-chart", false);
      refreshRadarPanel();
      return;
    }

    refreshRadarPanel();
    try {
      await refreshWeatherChartData();
    } catch (error) {
      console.warn("[MeteoScope] satellite weather chart overlay load failed", error);
      weatherChartSatelliteWeatherChartOverlayEnabled = false;
    }
    saveOptionalLayerVisibility("satellite-weather-chart", weatherChartSatelliteWeatherChartOverlayEnabled);
    refreshRadarPanel();
  }

  function refreshWeatherChartSatelliteFrames() {
    const area = weatherChartSatelliteArea;
    const cacheIsFresh = Date.now() - weatherChartSatelliteLoadedAt < HIMAWARI_AREAS[area].intervalMs;
    if (weatherChartSatelliteFrames.length && cacheIsFresh) return Promise.resolve(weatherChartSatelliteFrames);
    if (weatherChartSatelliteRequest?.area === area) return weatherChartSatelliteRequest.promise;
    const isCurrentRequest = () => weatherChartSatelliteArea === area && weatherChartSatelliteRequest?.promise === request;
    const request = fetchHimawariSatelliteFrames(area)
      .then((frames) => {
        if (!isCurrentRequest()) return frames;
        const followLatestFrame = activeWeatherChartSatelliteFrameIndex >= weatherChartSatelliteFrames.length - 1;
        const selectedTime = weatherChartSatelliteFrames[activeWeatherChartSatelliteFrameIndex]?.timestamp;
        const matchingIndex = frames.findIndex(frame => frame.timestamp >= selectedTime);
        weatherChartSatelliteFrames = frames;
        weatherChartSatelliteLoadedAt = Date.now();
        activeWeatherChartSatelliteFrameIndex = followLatestFrame || matchingIndex < 0 ? frames.length - 1 : matchingIndex;
        if (weatherChartSatelliteEnabled && !weatherChartSatelliteSelection) weatherChartSatelliteStatus = "ok";
        return frames;
      })
      .catch((error) => {
        if (isCurrentRequest() && weatherChartSatelliteEnabled && !weatherChartSatelliteSelection) weatherChartSatelliteStatus = "error";
        throw error;
      })
      .finally(() => {
        if (weatherChartSatelliteRequest?.promise === request) weatherChartSatelliteRequest = null;
      });
    weatherChartSatelliteRequest = { area, promise: request };
    return request;
  }

  async function refreshActiveSatellite() {
    if (activeTab !== "radar" || !weatherChartSatelliteEnabled || weatherChartSatelliteArea !== "jp" || document.hidden) return;
    if (Date.now() - weatherChartSatelliteLoadedAt < HIMAWARI_AREAS.jp.intervalMs) return;
    const frames = weatherChartSatelliteFrames;
    const status = weatherChartSatelliteStatus;
    try {
      await refreshWeatherChartSatelliteFrames();
    } catch (error) {
      console.warn("[MeteoScope] Himawari satellite auto refresh failed", error);
    }
    if (frames !== weatherChartSatelliteFrames || status !== weatherChartSatelliteStatus) refreshRadarPanel();
  }

  function startRadarPlayback() {
    if (radarPlayTimer || weatherChartEnabled || weatherChartSatelliteEnabled || lightningEnabled || weatherDistributionMode || !latestDataByTab.radar?.frames?.length) return;
    radarPlayTimer = window.setInterval(() => {
      const radarData = latestDataByTab.radar;
      if (!radarData?.frames?.length || activeTab !== "radar" || weatherChartEnabled || weatherChartSatelliteEnabled || lightningEnabled || weatherDistributionMode) {
        stopRadarPlayback();
        return;
      }
      const nextIndex = ((radarData.activeFrameIndex ?? 0) + 1) % radarData.frames.length;
      selectRadarFrame(nextIndex);
    }, 850);
    refreshRadarPanel();
  }

  function toggleRadarPlayback() {
    if (!radarPlayTimer) {
      startRadarPlayback();
      return;
    }
    stopRadarPlayback();
    refreshRadarPanel();
  }

  function stopRadarPlayback() {
    if (!radarPlayTimer) return;
    window.clearInterval(radarPlayTimer);
    radarPlayTimer = null;
  }

  function startLightningPlayback() {
    if (lightningPlayTimer || !lightningEnabled || !lightningData?.frames?.length) return;
    lightningPlayTimer = window.setInterval(() => {
      if (!lightningEnabled || !lightningData?.frames?.length || activeTab !== "radar") {
        stopLightningPlayback();
        return;
      }
      selectLightningFrame(((lightningData.activeFrameIndex ?? 0) + 1) % lightningData.frames.length);
    }, 850);
    refreshRadarPanel();
  }

  function toggleActiveRadarPlayback() {
    if (weatherDistributionMode) {
      if (weatherDistributionPlayTimer) {
        stopWeatherDistributionPlayback();
        refreshRadarPanel();
      } else {
        startWeatherDistributionPlayback();
      }
      return;
    }
    if (lightningEnabled) {
      if (lightningPlayTimer) {
        stopLightningPlayback();
        refreshRadarPanel();
      } else {
        startLightningPlayback();
      }
      return;
    }
    toggleRadarPlayback();
  }

  function stopLightningPlayback() {
    if (!lightningPlayTimer) return;
    window.clearInterval(lightningPlayTimer);
    lightningPlayTimer = null;
  }

  function startWeatherDistributionPlayback() {
    const distribution = getActiveWeatherDistribution();
    if (weatherDistributionPlayTimer || !weatherDistributionMode || !distribution?.frames?.length) return;
    weatherDistributionPlayTimer = window.setInterval(() => {
      const current = getActiveWeatherDistribution();
      if (!weatherDistributionMode || !current?.frames?.length || activeTab !== "radar") {
        stopWeatherDistributionPlayback();
        return;
      }
      selectWeatherDistributionFrame(((current.activeFrameIndex ?? 0) + 1) % current.frames.length);
    }, 850);
    refreshRadarPanel();
  }

  function stopWeatherDistributionPlayback() {
    if (!weatherDistributionPlayTimer) return;
    window.clearInterval(weatherDistributionPlayTimer);
    weatherDistributionPlayTimer = null;
  }

  function startWeatherChartPlayback() {
    if (weatherChartPlayTimer || !weatherChartEnabled || (weatherChartData?.frames?.length ?? 0) < 2) return;
    weatherChartPlayTimer = window.setInterval(() => {
      if (!weatherChartEnabled || !weatherChartData?.frames?.length || activeTab !== "radar") {
        stopWeatherChartPlayback();
        return;
      }
      const currentIndex = weatherChartData.activeFrameIndex ?? activeWeatherChartFrameIndex;
      selectWeatherChartFrame((currentIndex + 1) % weatherChartData.frames.length);
    }, 850);
    refreshRadarPanel();
  }

  function toggleWeatherChartPlayback() {
    if (!weatherChartPlayTimer) { startWeatherChartPlayback(); return; }
    stopWeatherChartPlayback();
    refreshRadarPanel();
  }

  function startWeatherChartSatellitePlayback() {
    if (weatherChartSatellitePlayTimer || !weatherChartSatelliteEnabled || activeTab !== "radar" || weatherChartSatelliteFrames.length < 2) return;
    weatherChartSatellitePlayTimer = window.setInterval(() => {
      if (!weatherChartSatelliteEnabled || activeTab !== "radar" || weatherChartSatelliteFrames.length < 2) { stopWeatherChartSatellitePlayback(); return; }
      setWeatherChartSatelliteFrame((activeWeatherChartSatelliteFrameIndex + 1) % weatherChartSatelliteFrames.length);
    }, 850);
    refreshRadarPanel();
  }

  function stopWeatherChartSatellitePlayback() {
    if (!weatherChartSatellitePlayTimer) return;
    window.clearInterval(weatherChartSatellitePlayTimer);
    weatherChartSatellitePlayTimer = null;
  }

  function toggleWeatherChartSatellitePlayback() {
    if (!weatherChartSatellitePlayTimer) { startWeatherChartSatellitePlayback(); return; }
    stopWeatherChartSatellitePlayback();
    refreshRadarPanel();
  }

  function goLatestWeatherChartSatelliteFrame() {
    stopWeatherChartSatellitePlayback();
    if (weatherChartSatelliteFrames.length) setWeatherChartSatelliteFrame(weatherChartSatelliteFrames.length - 1);
  }

  function stopWeatherChartPlayback() {
    if (!weatherChartPlayTimer) return;
    window.clearInterval(weatherChartPlayTimer);
    weatherChartPlayTimer = null;
  }

  function refreshRadarPanel() {
    if (activeTab !== "radar" || !latestDataByTab.radar) return;
    const tab = TABS.find((item) => item.id === "radar");
    updateCurrentView(tab, latestDataByTab.radar);
  }

  async function selectRadarOverlay(overlayId) {
    if (!["radar", "weather-distribution", "temperature-distribution", "snowfall-distribution", "weather-chart", "satellite", "lightning"].includes(overlayId)) return;
    stopWeatherChartSatellitePlayback();
    weatherChartSatelliteSelection = null;
    weatherChartEnabled = overlayId === "weather-chart";
    weatherChartSatelliteEnabled = overlayId === "satellite";
    weatherChartSatelliteStatus = weatherChartSatelliteEnabled ? "loading" : "idle";
    lightningEnabled = overlayId === "lightning";
    weatherDistributionMode = overlayId === "weather-distribution"
      ? "weather"
      : (overlayId === "temperature-distribution"
        ? "temperature"
        : (overlayId === "snowfall-distribution" ? "snowfall" : null));
    renderCommunityReportLayerToggle();
    weatherMap?.setCommunityReportsVisible(communityReportsVisible && isRainRadarActive());
    if (communityReportsVisible && isRainRadarActive()) void refreshCommunityReports();
    if (weatherChartEnabled || weatherChartSatelliteEnabled) {
      stopRadarPlayback();
      stopWeatherChartPlayback();
      stopLightningPlayback();
      stopWeatherDistributionPlayback();
    } else if (lightningEnabled) {
      stopRadarPlayback();
      stopWeatherChartPlayback();
      stopWeatherDistributionPlayback();
    } else if (weatherDistributionMode) {
      stopRadarPlayback();
      stopWeatherChartPlayback();
      stopLightningPlayback();
    } else {
      stopWeatherChartPlayback();
      stopLightningPlayback();
      stopWeatherDistributionPlayback();
    }

    if (overlayId === "radar") {
      refreshRadarPanel();
      return;
    }

    if (overlayId === "lightning") {
      if (hasFreshLightningData()) {
        lightningStatus = "ok";
        refreshRadarPanel();
        return;
      }
      lightningStatus = "loading";
      refreshRadarPanel();
      try {
        await refreshLightningData();
        lightningStatus = "ok";
      } catch (error) {
        console.warn("[MeteoScope] lightning nowcast load failed", error);
        lightningStatus = "error";
      }
      refreshRadarPanel();
      return;
    }

    if (overlayId === "satellite") {
      activeWeatherChartSatelliteFrameIndex = Math.max(0, weatherChartSatelliteFrames.length - 1);
      refreshRadarPanel();
      try {
        const requests = [refreshWeatherChartSatelliteFrames()];
        if (weatherChartSatelliteWeatherChartOverlayEnabled) requests.push(refreshWeatherChartData());
        const results = await Promise.allSettled(requests);
        if (results[0].status === "rejected") throw results[0].reason;
        if (results[1]?.status === "rejected") {
          console.warn("[MeteoScope] satellite weather chart overlay load failed", results[1].reason);
        }
        if (weatherChartSatelliteEnabled && !weatherChartSatelliteSelection && !weatherChartSatelliteRequest && weatherChartSatelliteStatus === "loading") {
          weatherChartSatelliteStatus = "ok";
        }
      } catch (error) {
        console.warn("[MeteoScope] Himawari satellite frame load failed", error);
      }
      refreshRadarPanel();
      return;
    }

    if (weatherDistributionMode) {
      const mode = weatherDistributionMode;
      if (hasFreshWeatherDistributionData(mode)) {
        weatherDistributionDataByMode.set(
          mode,
          activateNearestWeatherDistributionFrame(weatherDistributionDataByMode.get(mode))
        );
        weatherDistributionStatus = "ok";
        refreshRadarPanel();
        return;
      }
      weatherDistributionStatus = "loading";
      refreshRadarPanel();
      try {
        await refreshWeatherDistributionData(mode);
        if (weatherDistributionMode === mode) weatherDistributionStatus = "ok";
      } catch (error) {
        console.warn(`[MeteoScope] ${getWeatherDistributionLabel(mode)} load failed`, error);
        if (weatherDistributionMode === mode) weatherDistributionStatus = "error";
      }
      refreshRadarPanel();
      return;
    }

    if (hasFreshWeatherChartData()) {
      weatherChartStatus = "ok";
      refreshRadarPanel();
      return;
    }
    weatherChartStatus = "loading";
    refreshRadarPanel();
    try {
      await refreshWeatherChartData();
      weatherChartStatus = "ok";
    } catch (error) {
      console.warn("[MeteoScope] weather chart load failed", error);
      weatherChartStatus = "error";
    }
    refreshRadarPanel();
  }

  async function refreshLightningData() {
    if (hasFreshLightningData()) return lightningData;
    if (lightningRequest) return lightningRequest;

    const requestId = ++lightningRequestId;
    const request = fetchLightningTimes()
      .then((data) => {
        if (requestId !== lightningRequestId) return lightningData;
        lightningData = data;
        lightningLoadedAt = Date.now();
        return lightningData;
      })
      .finally(() => {
        if (requestId === lightningRequestId) lightningRequest = null;
      });
    lightningRequest = request;
    return request;
  }

  async function refreshActiveLightning({ force = false } = {}) {
    if (document.hidden || activeTab !== "radar" || !lightningEnabled) return;
    if (force) lightningLoadedAt = 0;

    try {
      await refreshLightningData();
      if (activeTab !== "radar" || !lightningEnabled) return;
      lightningStatus = "ok";
      refreshRadarPanel();
    } catch (error) {
      console.warn("[MeteoScope] lightning one-minute refresh failed", error);
      if (activeTab !== "radar" || !lightningEnabled) return;
      lightningStatus = "error";
      refreshRadarPanel();
    }
  }

  function hasFreshLightningData() {
    return Boolean(
      lightningData?.frames?.length &&
      lightningLoadedAt > 0 &&
      Date.now() - lightningLoadedAt < LIGHTNING_DATA_TTL_MS
    );
  }

  async function refreshWeatherDistributionData(mode) {
    if (!isWeatherDistributionMode(mode)) return null;
    if (hasFreshWeatherDistributionData(mode)) return weatherDistributionDataByMode.get(mode);
    const pending = weatherDistributionRequestsByMode.get(mode);
    if (pending) return pending;

    const request = fetchWeatherDistribution(mode)
      .then((data) => {
        weatherDistributionDataByMode.set(mode, data);
        weatherDistributionLoadedAtByMode.set(mode, Date.now());
        return data;
      })
      .finally(() => {
        weatherDistributionRequestsByMode.delete(mode);
      });
    weatherDistributionRequestsByMode.set(mode, request);
    return request;
  }

  function hasFreshWeatherDistributionData(mode) {
    const data = weatherDistributionDataByMode.get(mode);
    const loadedAt = weatherDistributionLoadedAtByMode.get(mode) ?? 0;
    return Boolean(
      data?.frames?.length
      && loadedAt > 0
      && Date.now() - loadedAt < WEATHER_DISTRIBUTION_DATA_TTL_MS
    );
  }

  async function refreshWeatherChartData() {
    const extendedHistory = Boolean(earlyAccessEnabled);
    if (hasFreshWeatherChartData()) return weatherChartData;
    if (weatherChartRequest && weatherChartRequestExtendedHistory === extendedHistory) return weatherChartRequest;

    const requestId = ++weatherChartRequestId;
    weatherChartRequestExtendedHistory = extendedHistory;
    const request = fetchWeatherChart({
      extendedHistory,
      beforeParse: () => waitForSegmentedArrival()?.then(yieldAfterPaint)
    })
      .then((data) => {
        if (requestId !== weatherChartRequestId) return weatherChartRequest ?? weatherChartData;
        activeWeatherChartFrameIndex = Number.isInteger(data.activeFrameIndex) ? data.activeFrameIndex : 0;
        weatherChartData = activateWeatherChartFrame(data, activeWeatherChartFrameIndex);
        weatherChartExtendedHistory = extendedHistory;
        weatherChartLoadedAt = Date.now();
        return weatherChartData;
      })
      .finally(() => {
        if (requestId !== weatherChartRequestId) return;
        weatherChartRequest = null;
        weatherChartRequestExtendedHistory = null;
      });
    weatherChartRequest = request;
    return request;
  }

  function hasFreshWeatherChartData() {
    return Boolean(
      (weatherChartData?.featureCount > 0 || weatherChartData?.frames?.some((frame) => frame.featureCount > 0)) &&
      weatherChartExtendedHistory === Boolean(earlyAccessEnabled) &&
      weatherChartLoadedAt > 0 &&
      Date.now() - weatherChartLoadedAt < WEATHER_CHART_DATA_TTL_MS
    );
  }

  function refreshAmedasPanel() {
    if (activeTab !== "amedas" || !latestDataByTab.amedas) return;
    const tab = TABS.find((item) => item.id === "amedas");
    updateCurrentView(tab, latestDataByTab.amedas);
  }

  function clampRadarIndex(index, frames = []) {
    if (!frames.length) return 0;
    return Math.max(0, Math.min(frames.length - 1, Number(index) || 0));
  }

  function getRecentEarthquakeStatus(panelState) {
    if (loadRequestsByTab.has("earthquake")) return "loading";
    if (earthquakeFeedLoadFailed || panelState.status === "error") return "error";
    // Realtime and tsunami updates can populate the tab cache before the XML feed completes.
    return panelState.data?.earthquakeFeedStatus ?? "loading";
  }

  async function loadTabData(tabId) {
    if (!loaders[tabId]) return null;
    const inFlight = loadRequestsByTab.get(tabId);
    if (inFlight) return inFlight;

    const request = loaders[tabId](tabId === "amedas" ? { onObservations: showAmedasObservations } : undefined)
      .then(async (data) => {
        if (tabId !== "earthquake") return data;
        const merged = await mergeEarthquakeRealtimeData(data, undefined, { fromXml: true });
        earthquakeFeedLoadFailed = false;
        return merged;
      })
      .catch((error) => {
        if (tabId === "earthquake") earthquakeFeedLoadFailed = true;
        throw error;
      })
      .finally(() => {
        loadRequestsByTab.delete(tabId);
      });
    loadRequestsByTab.set(tabId, request);
    return request;
  }

  function showAmedasObservations(data) {
    latestDataByTab.amedas = mergeRefreshedData("amedas", latestDataByTab.amedas, {
      ...data,
      dailyRankingsPending: true
    });
    if (activeTab !== "amedas" || document.documentElement.classList.contains("app-initializing")) return;
    const tab = TABS.find((item) => item.id === "amedas");
    updateCurrentView(tab, latestDataByTab.amedas, { deferPanel: true });
  }

  async function ensureDashboardTabData(tabId, { force = false } = {}) {
    const cached = latestDataByTab[tabId];
    const loadedAt = Number(tabDataLoadedAt[tabId]) || 0;
    const fresh = cached && loadedAt > 0 && Date.now() - loadedAt < (TAB_DATA_TTL_MS[tabId] ?? 0);
    if (!force && fresh) return cached;

    const nextData = await loadTabData(tabId);
    latestDataByTab[tabId] = mergeRefreshedData(tabId, latestDataByTab[tabId], nextData);
    tabDataLoadedAt[tabId] = Date.now();
    return latestDataByTab[tabId];
  }

  async function loadDisasterDashboardData({ force = false } = {}) {
    if (currentLocationInfo?.status !== "found") {
      await requestAndFocusCurrentPosition({ announceLoading: false, setBusy: false });
    }
    if (currentLocationInfo?.status !== "found") {
      return {
        currentLocation: currentLocationInfo,
        generatedAt: new Date().toISOString(),
        partialFailure: false
      };
    }

    if (force) lightningLoadedAt = 0;
    const results = await Promise.allSettled([
      refreshWarningDetailsData({
        force,
        areaCode: currentLocationInfo.areaCode,
        includeEarlyWarnings: true,
        abortOnTabChange: false
      }),
      refreshRiverFloodData({ force }),
      refreshKikikuruData({ force }),
      ensureDashboardTabData("earthquake", { force }),
      ensureDashboardTabData("radar", { force }),
      ensureDashboardTabData("amedas", { force }),
      ensureVolcanoData({ force }),
      refreshLightningData()
    ]);

    const kikikuruStatuses = await loadDashboardKikikuruStatuses();
    const coordinates = currentLocationInfo.coordinates;
    const [radarPointResult, lightningPointResult] = await Promise.allSettled([
      sampleRadarAtLocation(coordinates, latestDataByTab.radar),
      sampleLightningAtLocation(coordinates, lightningData)
    ]);
    const radarPoint = radarPointResult.status === "fulfilled"
      ? radarPointResult.value
      : { status: "unavailable", intensity: null, value: "", time: "" };
    const lightningPoint = lightningPointResult.status === "fulfilled"
      ? lightningPointResult.value
      : { status: "unavailable", level: null, time: "" };
    const sourceUnavailable = [
      latestDataByTab.warnings?.riverFlood?.status === "error",
      latestDataByTab.warnings?.kikikuru?.unavailable === true,
      !latestDataByTab.earthquake,
      !latestDataByTab.radar,
      !latestDataByTab.amedas,
      !volcanoData,
      !lightningData
    ].some(Boolean);

    return {
      currentLocation: currentLocationInfo,
      riverFlood: latestDataByTab.warnings?.riverFlood,
      kikikuruStatuses,
      earthquake: latestDataByTab.earthquake,
      volcano: volcanoData,
      radar: { ...latestDataByTab.radar, pointSample: radarPoint },
      lightning: { ...lightningData, pointSample: lightningPoint },
      amedas: latestDataByTab.amedas,
      generatedAt: new Date().toISOString(),
      partialFailure: sourceUnavailable
        || results.some((result) => result.status === "rejected")
        || radarPointResult.status === "rejected"
        || lightningPointResult.status === "rejected"
    };
  }

  async function loadDashboardKikikuruStatuses() {
    const coordinates = currentLocationInfo?.coordinates;
    const kikikuru = latestDataByTab.warnings?.kikikuru;
    if (currentLocationInfo?.status !== "found" || !Array.isArray(coordinates) || !kikikuru?.tileUrls) {
      return {};
    }

    const entries = await Promise.all(KIKIKURU_LAYER_OPTIONS
      .filter((layer) => layer.id === "land" || layer.id === "inund")
      .map(async (layer) => {
        try {
          return [layer.id, await sampleCurrentKikikuruStatus(coordinates, kikikuru, layer.id)];
        } catch (error) {
          console.warn(`[MeteoScope] dashboard Kikikuru sample failed for ${layer.id}`, error);
          return [layer.id, { status: "unavailable", elementId: layer.id }];
        }
      }));
    return Object.fromEntries(entries);
  }

  async function refreshCommunityReports({ force = false } = {}) {
    if (communityReportsRequest) return communityReportsRequest;
    communityReportsRequest = CommunityReportClient.list({
      bounds: weatherMap?.getVisibleBounds?.(),
      limit: 100,
      force
    })
      .then((result) => {
        communityReports = Array.isArray(result?.reports) ? result.reports : [];
        weatherMap?.setCommunityReports(communityReports);
        return communityReports;
      })
      .catch((error) => {
        console.warn("[MeteoScope] community reports refresh failed", error);
        weatherMap?.setCommunityReports(communityReports);
        return communityReports;
      })
      .finally(() => { communityReportsRequest = null; });
    return communityReportsRequest;
  }

  async function refreshActiveTab({ force = false } = {}) {
    if (document.hidden || autoRefreshInFlight) return;
    const now = Date.now();
    if (!force && now - lastAutoRefreshStartedAt < AUTO_REFRESH_RESUME_THROTTLE_MS) return;

    const tab = TABS.find((item) => item.id === activeTab) ?? TABS[0];
    if (!loaders[tab.id]) return;
    if (tab.id === "earthquake") {
      if (earthquakeContentMode === "volcano") {
        await refreshVolcanoData({ force });
        return;
      }
      await refreshEarthquakeTabData({ force });
      return;
    }

    autoRefreshInFlight = true;
    lastAutoRefreshStartedAt = now;
    try {
      const nextData = await loadTabData(tab.id);
      if (activeTab !== tab.id) return;
      latestDataByTab[tab.id] = mergeRefreshedData(tab.id, latestDataByTab[tab.id], nextData);
      tabDataLoadedAt[tab.id] = Date.now();
      if (tab.id === "typhoon" && typhoonRadarOverlayEnabled) {
        await refreshTyphoonRadarOverlayData();
      }
      if (tab.id === "radar" && lightningEnabled) {
        try {
          if (force) lightningLoadedAt = 0;
          await refreshLightningData();
          lightningStatus = "ok";
        } catch (error) {
          console.warn("[MeteoScope] lightning nowcast auto refresh failed", error);
          lightningStatus = "error";
        }
      }
      if (tab.id === "radar" && weatherChartSatelliteEnabled) {
        try {
          await refreshWeatherChartSatelliteFrames();
        } catch (error) {
          console.warn("[MeteoScope] Himawari satellite auto refresh failed", error);
        }
      }
      updateCurrentView(tab, latestDataByTab[tab.id]);
      if (communityReportsVisible && isRainRadarActive()) await refreshCommunityReports();
      if (tab.id === "warnings") await refreshRiverFloodData({ force });
    } catch (error) {
      console.warn(`[MeteoScope] ${tab.id} auto refresh failed`, error);
    } finally {
      autoRefreshInFlight = false;
    }
  }

  async function refreshEarthquakeTabData({
    force = false,
    refreshOpenDistribution = true
  } = {}) {
    if (isWorldEarthquakeView()) void refreshWorldEarthquakes();
    const nextData = await refreshEarthquakeData({ force });
    const shouldRefreshDistribution = earthquakeContentMode !== "volcano"
      && (
        earthquakeDistributionRecentXmlVisible
        || (refreshOpenDistribution && earthquakeView === "distribution")
      );
    if (shouldRefreshDistribution) {
      await refreshEarthquakeDistribution({ force });
    }
    return nextData;
  }

  async function refreshEarthquakeData({ force = false } = {}) {
    // Periodic XML reconciliation must not compete with a return-to-tab camera
    // animation. Realtime earthquake/EEW callbacks remain independent.
    if (!force) await tabAutoFocusSettled;
    if (activeTab !== "earthquake" && !force) return latestDataByTab.earthquake;
    if (document.hidden && !force) return latestDataByTab.earthquake;
    if (earthquakeRefreshRequest) return earthquakeRefreshRequest;

    const now = Date.now();
    if (!force && now - lastEarthquakeRefreshStartedAt < EARTHQUAKE_REFRESH_INTERVAL_MS - 1000) {
      return latestDataByTab.earthquake;
    }

    const previousData = latestDataByTab.earthquake;
    const selectedIdAtStart = String(activeEarthquakeId ?? "");
    const previousLatestId = String(previousData?.earthquakes?.[0]?.id ?? "");
    const selectedWasLatest = !selectedIdAtStart || !previousLatestId || selectedIdAtStart === previousLatestId;
    lastEarthquakeRefreshStartedAt = now;

    const refreshEmptyRecentStatus = () => {
      if (activeTab === "earthquake" && earthquakeContentMode === "earthquake"
        && !latestDataByTab.earthquake?.earthquakes?.length) refreshActivePanel();
    };
    earthquakeRefreshRequest = loadTabData("earthquake")
      .then((nextData) => {
        const earthquakes = nextData.earthquakes;
        const nextLatestId = String(earthquakes[0]?.id ?? "");
        const selectedStillExists = earthquakes.some((earthquake) =>
          String(earthquake.id) === selectedIdAtStart
        );

        if (!earthquakes.length) {
          activeEarthquakeId = "";
        } else if (selectedWasLatest || !selectedStillExists) {
          activeEarthquakeId = nextLatestId;
        } else {
          activeEarthquakeId = selectedIdAtStart;
        }

        const previousEarthquakes = latestDataByTab.earthquake?.earthquakes ?? [];
        latestDataByTab.earthquake = mergeRefreshedData("earthquake",latestDataByTab.earthquake,nextData);
        const shouldFocusLatestEarthquake = followLatestEarthquakeUpdate(previousEarthquakes, earthquakes);
        if (!simulationEewEvent && previousEarthquakes.length && earthquakes.length
          && Date.parse(earthquakes[0].eventTimeRaw || "") > Date.parse(previousEarthquakes[0].eventTimeRaw || "")
          && earthquakeAutoTab.accept(earthquakes[0]) && activeTab !== "earthquake") {
          navigateToNewEarthquake();
        }
        if (activeTab === "earthquake") {
          const tab = TABS.find((item) => item.id === "earthquake");
          updateCurrentView(tab, latestDataByTab.earthquake);
          if (shouldFocusLatestEarthquake) focusSelectedEarthquake();
        }
        return latestDataByTab.earthquake;
      })
      .catch((error) => {
        console.warn("[MeteoScope] earthquake XML refresh failed", error);
        refreshEmptyRecentStatus();
        return latestDataByTab.earthquake;
      })
      .finally(() => {
        earthquakeRefreshRequest = null;
      });

    refreshEmptyRecentStatus();
    return earthquakeRefreshRequest;
  }

  async function locateCurrentPosition() {
    await requestAndFocusCurrentPosition({ announceLoading: true, setBusy: true });
  }

  async function startLocationWatchOnLaunch() {
    await requestAndFocusCurrentPosition({
      announceLoading: false, setBusy: false, flyTo: false
    });
  }

  async function requestAndFocusCurrentPosition({ announceLoading, setBusy, flyTo = true }) {
    if (!navigator.geolocation) {
      currentLocationInfo = {
        status: "error",
        message: "このブラウザでは位置情報を利用できません。"
      };
      currentLocationWeather.clear("位置情報を利用できません");
      refreshSettingsModalView();
      refreshActivePanel();
      return;
    }
    if (flyTo) locationFocusRequested = true;
    if (setBusy) {
      locationBusyRequested = true;
      setLocateButtonBusy(true);
    }
    if (locationRequest) return locationRequest;
    if (announceLoading) {
      currentLocationInfo = {
        status: "loading",
        message: "現在地を取得中です..."
      };
      refreshActivePanel();
    }

    locationRequest = (async () => {
      try {
        const position = await requestCurrentPosition();
        const shouldFlyTo = locationFocusRequested;
        locationFocusRequested = false;
        await applyCurrentPosition(position, { forceResolve: true, flyTo: shouldFlyTo });
        if (locationFocusRequested) {
          const coordinates = getPositionCoordinates(position);
          if (coordinates) weatherMap?.flyToLocation(coordinates);
        }
        if (locationWatchId === null) startLocationWatch({ announceLoading: false });
      } catch (error) {
        currentLocationInfo = buildCurrentLocationError(error);
        currentLocationWeather.clear(getLocationWeatherErrorMessage(error));
        refreshSettingsModalView();
        refreshActivePanel();
      } finally {
        if (locationBusyRequested) setLocateButtonBusy(false);
        locationBusyRequested = false;
        locationFocusRequested = false;
        locationRequest = null;
      }
    })();
    return locationRequest;
  }

  function startLocationWatch({ announceLoading = true } = {}) {
    if (!navigator.geolocation) {
      currentLocationInfo = {
        status: "error",
        message: "このブラウザでは位置情報を利用できません。"
      };
      currentLocationWeather.clear("位置情報を利用できません");
      refreshSettingsModalView();
      refreshActivePanel();
      return;
    }
    if (locationWatchId !== null) return;

    if (announceLoading) {
      currentLocationInfo = {
        status: "loading",
        message: "現在地を取得中です..."
      };
      refreshSettingsModalView();
      refreshActivePanel();
    }

    locationWatchId = navigator.geolocation.watchPosition(
      (position) => {
        applyCurrentPosition(position).catch((error) => {
          console.warn("[MeteoScope] current location watch update failed", error);
        });
      },
      (error) => {
        if (Number(error?.code) === 1) {
          stopLocationWatch();
        }
        currentLocationInfo = buildCurrentLocationError(error);
        currentLocationWeather.clear(getLocationWeatherErrorMessage(error));
        refreshSettingsModalView();
        refreshActivePanel();
      },
      LOCATION_WATCH_OPTIONS
    );
  }

  async function applyCurrentPosition(position, options = {}) {
    const coordinates = getPositionCoordinates(position);
    if (!coordinates) {
      currentLocationInfo = {
        status: "error",
        message: "現在地の座標を読み取れませんでした。"
      };
      currentLocationWeather.clear("現在地を取得できません");
      refreshSettingsModalView();
      refreshActivePanel();
      return;
    }

    weatherMap?.showCurrentLocation(coordinates, position.coords.accuracy);
    if (options.flyTo) {
      weatherMap?.flyToLocation(coordinates);
    }

    const fix=normalizeLocationFix({accuracy:position.coords.accuracy,positionTimestamp:position.timestamp});
    const previous=currentLocationInfo;
    const keepArea=previous.coordinates&&getDistanceMeters(previous.coordinates,coordinates)<LOCATION_RESOLVE_MIN_DISTANCE_METERS;
    currentLocationInfo={...(keepArea?previous:{status:"found",geographyStatus:"loading"}),coordinates,...fix};
    if (!shouldResolveCurrentLocation(coordinates, options.forceResolve)) {
      if(activeTab==="amedas"&&effectiveTemperatureSource(temperatureSource,hasTemperatureEstimationAccess())!=="nearest")refreshAmedasPanel();
      return;
    }
    if (!keepArea) {
      currentKikikuruRequestId += 1;
      currentKikikuruStatus = { status: "loading", elementId: activeKikikuruLayer };
    }
    refreshActivePanel();

    const requestId = ++locationResolveRequestId;
    const resolvingLocation=currentLocationInfo;
    try {
      const warningData = latestDataByTab.warnings ?? await fetchWarningTabData().catch(()=>null);
      if (requestId !== locationResolveRequestId) return;
      if (warningData && warningData !== latestDataByTab.warnings) {
        latestDataByTab.warnings = mergeWarningTabData(latestDataByTab.warnings, warningData);
      }
      const nextInfo = await resolveCurrentLocationInfo(coordinates, warningData??{}, fix);
      if (requestId !== locationResolveRequestId||currentLocationInfo.status!=="found") return;
      if(currentLocationInfo!==resolvingLocation) {
        nextInfo.coordinates=currentLocationInfo.coordinates;
        Object.assign(nextInfo,normalizeLocationFix(currentLocationInfo));
      }
      currentLocationInfo = withLatestLocationEarlyWarnings(nextInfo);
      void currentLocationWeather.refresh(currentLocationInfo);
      lastResolvedLocation = {
        coordinates,
        resolvedAt: Date.now()
      };
      resetLocationRadarTimeline();
      void refreshCurrentKikikuruStatus();
      refreshSettingsModalView();
      refreshActivePanel();
    } catch (error) {
      if (requestId !== locationResolveRequestId) return;
      currentLocationInfo = {status:"found",coordinates,...fix,geographyStatus:"unavailable",message:"現在地の座標は取得済みです。地域情報を取得できませんでした。"};
      currentLocationWeather.clear("地域情報を取得できません");
      void refreshCurrentKikikuruStatus();
      refreshSettingsModalView();
      refreshActivePanel();
    }
  }

  function shouldResolveCurrentLocation(coordinates, forceResolve = false) {
    if (forceResolve || !lastResolvedLocation) return true;

    const movedMeters = getDistanceMeters(lastResolvedLocation.coordinates, coordinates);
    const elapsedMs = Date.now() - lastResolvedLocation.resolvedAt;
    return movedMeters >= LOCATION_RESOLVE_MIN_DISTANCE_METERS || elapsedMs >= LOCATION_RESOLVE_MIN_INTERVAL_MS;
  }

  function resetLocationRadarTimeline() {
    locationRadarRequestId += 1;
    locationRadarTimeline = { status: "idle", points: [] };
  }

  function stopLocationWatch() {
    if (locationWatchId === null || !navigator.geolocation?.clearWatch) return;
    navigator.geolocation.clearWatch(locationWatchId);
    locationWatchId = null;
  }

  function refreshActivePanel() {
    const tab = TABS.find((item) => item.id === activeTab) ?? TABS[0];
    const data = latestDataByTab[tab.id];
    if (data) {
      updateCurrentView(tab, data);
      return;
    }

    renderLeftPanelState(tab, {
      status: "loading",
      amedasMetric: activeAmedasMetric,
      amedasPrecipitationPeriod: activeAmedasPrecipitationPeriod,
      warningView: activeWarningView,
      activeKikikuruLayer,
      radarPlaying: Boolean(radarPlayTimer),
      weatherChartPlaying: Boolean(weatherChartPlayTimer),
      currentLocation: currentLocationInfo,
      myAreas,
      locationInsights: buildLocationInsights(tab.id, null),
      earthquakeActiveFaultVisible,
      earthquakePlateBoundaryVisible,
      earthquakePlateDepthContoursVisible,
      earthquakeEstimatedIntensityVisible,
      weatherChartEnabled,
      weatherChartStatus,
      weatherChart: weatherChartData,
      weatherChartSatellite: getWeatherChartSatelliteState(),
      lightningEnabled,
      lightningStatus,
      lightning: lightningData,
      lightningPlaying: Boolean(lightningPlayTimer)
    });
  }

  function setLocateButtonBusy(isBusy) {
    const button = document.getElementById("locate-button");
    if (!button) return;
    button.classList.toggle("loading", isBusy);
    button.disabled = isBusy;
    button.setAttribute("aria-busy", isBusy ? "true" : "false");
  }

  function setCurrentLocationMarkerVisible(isVisible) {
    currentLocationMarkerVisible = Boolean(isVisible);
    weatherMap?.setCurrentLocationVisible(currentLocationMarkerVisible);
    const button = document.getElementById("locate-button");
    if (!button) return;
    button.classList.toggle("marker-hidden", !currentLocationMarkerVisible);
    const label = currentLocationMarkerVisible
      ? "現在地へ移動。長押しで現在地マーカーを非表示"
      : "現在地へ移動。長押しで現在地マーカーを表示";
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function toggleCurrentLocationMarker() {
    setCurrentLocationMarkerVisible(!currentLocationMarkerVisible);
  }

  function startAutoRefresh() {
    window.addEventListener("meteoscope:account-change", () => {
      const accessChanged = earlyAccessEnabled;
      earlyAccessEnabled = false;
      earlyAccessState = { status: "checking", active: false, message: "アカウントの権限を確認中です。" };
      applyEarlyAccessState(accessChanged);
      void refreshEarlyAccess();
    });
    if (autoRefreshTimer) window.clearInterval(autoRefreshTimer);
    autoRefreshTimer = window.setInterval(() => {
      refreshActiveTab({ force: true });
      if (!document.hidden) void refreshEarlyAccess();
      if (!document.hidden && currentLocationInfo.status === "found") void currentLocationWeather.refresh(currentLocationInfo);
    }, AUTO_REFRESH_INTERVAL_MS);

    if (lightningRefreshTimer) window.clearInterval(lightningRefreshTimer);
    lightningRefreshTimer = window.setInterval(() => {
      refreshActiveLightning({ force: true });
      void refreshActiveSatellite();
    }, LIGHTNING_REFRESH_INTERVAL_MS);

    syncEarlyWarningRefreshTimer();

    scheduleEarthquakeRefresh();

    let pendingResume = null;
    let lastResumeAt = -Infinity;
    function refreshOnResume() {
      if (document.hidden || pendingResume || performance.now() - lastResumeAt < 1000) return;
      weatherMap?.resize();
      const afterPaint = yieldAfterPaint();
      pendingResume = afterPaint;
      void afterPaint.then(() => {
        if (pendingResume !== afterPaint) return;
        pendingResume = null;
        if (document.hidden) return;
        lastResumeAt = performance.now();
        realtimeEarthquakeClient?.start();
        void refreshEarlyAccess();
        if (currentLocationInfo.status === "found") void currentLocationWeather.refresh(currentLocationInfo);
        if (activeTab === "warnings" && activeWarningView === "early") {
          void refreshWarningDetails({ includeEarlyWarnings: true });
        }
        void refreshActiveTab();
      });
    }

    document.addEventListener("visibilitychange", () => {
      syncEarlyWarningRefreshTimer();
      syncEewWaveAnimation();
      if (document.hidden) {
        pendingResume = null;
        lastResumeAt = -Infinity;
        return;
      }
      refreshOnResume();
    });
    window.addEventListener("focus", refreshOnResume);
    window.addEventListener("pageshow", (event) => { if (event.persisted) refreshOnResume(); });
  }

  function scheduleEarthquakeRefresh() {
    if (earthquakeRefreshTimer) window.clearTimeout(earthquakeRefreshTimer);
    earthquakeRefreshTimer = null;
    // 地震情報は表示中のみ専用タイマーで更新し、同時取得は共通のリクエストでまとめる。
    earthquakeRefreshTimer = window.setTimeout(async () => {
      earthquakeRefreshTimer = null;
      try {
        await refreshEarthquakeTabData({ refreshOpenDistribution: false });
      } finally {
        scheduleEarthquakeRefresh();
      }
    }, realtimeEarthquakeState.connection.status === "connected"
      ? 60 * 1000
      : EARTHQUAKE_REFRESH_INTERVAL_MS);
  }

  function scheduleBackgroundPrefetch(excludeTabId) {
    if (backgroundPrefetchStarted || !canPrefetchTabData()) return;
    backgroundPrefetchStarted = true;

    const run = () => {
      TABS
        .filter((tab) => tab.id !== excludeTabId && tab.id !== "warnings" && loaders[tab.id])
        .forEach((tab, index) => {
          window.setTimeout(() => {
            prefetchTabData(tab.id);
          }, 2500 + index * 1600);
        });
    };

    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(run, { timeout: 7000 });
    } else {
      window.setTimeout(run, 5000);
    }
  }

  function canPrefetchTabData() {
    const connection = navigator.connection;
    return !document.hidden && !connection?.saveData
      && !["slow-2g", "2g"].includes(connection?.effectiveType);
  }

  async function prefetchTabData(tabId) {
    if (latestDataByTab[tabId] || !canPrefetchTabData()) return;
    try {
      const nextData = await loadTabData(tabId);
      latestDataByTab[tabId] = mergeRefreshedData(tabId, latestDataByTab[tabId], nextData);
      tabDataLoadedAt[tabId] = Date.now();
      if (tabId === "warnings") weatherMap?.prepareWarningData(latestDataByTab[tabId]);
    } catch (error) {
      console.warn(`[MeteoScope] ${tabId} prefetch failed`, error);
    }
  }

  function syncEarlyWarningRefreshTimer() {
    if (earlyWarningRefreshTimer) {
      window.clearInterval(earlyWarningRefreshTimer);
      earlyWarningRefreshTimer = null;
    }
    if (document.hidden || activeTab !== "warnings" || activeWarningView !== "early") return;

    earlyWarningRefreshTimer = window.setInterval(() => {
      void refreshWarningDetails({ force: true, includeEarlyWarnings: true });
    }, EARLY_WARNING_REFRESH_INTERVAL_MS);
  }

  async function refreshWarningDetails(options = {}) {
    return refreshWarningDetailsData(options);
  }

  async function refreshCurrentLocationWarningInfo(warningData) {
    if (currentLocationInfo?.status !== "found" || !Array.isArray(currentLocationInfo.coordinates)) return;
    try {
      const previous = currentLocationInfo;
      const requestId = locationResolveRequestId;
      const next = await resolveCurrentLocationInfo(previous.coordinates, warningData, previous);
      if (requestId === locationResolveRequestId && currentLocationInfo.coordinates === previous.coordinates) {
        currentLocationInfo = withLatestLocationEarlyWarnings(next);
      }
      refreshSettingsModalView();
    } catch (error) {
      console.warn("[MeteoScope] current location warning refresh failed", error);
    }
  }

  function withLatestLocationEarlyWarnings(location) {
    const warningData = latestDataByTab.warnings;
    if (!location.areaCode || !warningData?.earlyDetailsLoaded) return location;
    const earlyArea = findEarlyWarningAreaForMunicipality(location.areaCode, warningData);
    return { ...location, ...buildCurrentLocationEarlyWarningFields(earlyArea, warningData) };
  }

  function refreshEarlyWarningData({ force }) {
    if (earlyWarningRequest) return earlyWarningRequest;
    const loadedAt = warningDetailsLoadedAtByKey.get("early") ?? 0;
    if (!force && hasFreshWarningDetails(latestDataByTab.warnings, loadedAt, { includeEarlyWarnings: true })) {
      return latestDataByTab.warnings;
    }
    earlyWarningRequest = fetchEarlyWarningData()
      .then((earlyData) => {
        latestDataByTab.warnings = { ...latestDataByTab.warnings, ...earlyData, detailsLoaded: true, earlyDetailsFailed: false };
        warningDetailsLoadedAtByKey.set("early", Date.now());
        currentLocationInfo = withLatestLocationEarlyWarnings(currentLocationInfo);
        if (activeTab === "warnings" && activeWarningView === "early") {
          refreshWarningsView({ view: "early", updateMap: true });
        } else {
          weatherMap?.prepareWarningData(latestDataByTab.warnings);
        }
        refreshSettingsModalView();
        return latestDataByTab.warnings;
      })
      .catch((error) => {
        console.warn("[MeteoScope] early warning load failed", error);
        latestDataByTab.warnings = { ...latestDataByTab.warnings, earlyDetailsFailed: true };
        refreshWarningsView({ view: "early" });
        return latestDataByTab.warnings;
      })
      .finally(() => { earlyWarningRequest = null; });
    return earlyWarningRequest;
  }

  async function refreshWarningDetailsData({
    force = false,
    areaCode = "",
    includeEarlyWarnings = false,
    abortOnTabChange = true
  } = {}) {
    const normalizedAreaCode = String(areaCode ?? "").trim();
    if (includeEarlyWarnings) {
      await Promise.all([
        refreshEarlyWarningData({ force }),
        normalizedAreaCode ? refreshWarningDetailsData({ force, areaCode: normalizedAreaCode, abortOnTabChange }) : null
      ]);
      return latestDataByTab.warnings;
    }
    if (!normalizedAreaCode) return latestDataByTab.warnings;
    const requestKey = `area:${normalizedAreaCode}`;
    const loadedAt = warningDetailsLoadedAtByKey.get(requestKey) ?? 0;
    if (!force && hasFreshWarningDetails(latestDataByTab.warnings, loadedAt, { areaCode: normalizedAreaCode })) {
      return latestDataByTab.warnings;
    }
    if (warningDetailsRequest?.key === requestKey) return warningDetailsRequest.promise;
    warningDetailsRequest?.controller.abort();

    const controller = new AbortController();
    const request = fetchWarningTabData({
      includeDetails: true,
      areaCode: normalizedAreaCode,
      signal: controller.signal
    })
      .then(async (detailsData) => {
        if (controller.signal.aborted) return latestDataByTab.warnings;
        latestDataByTab.warnings = mergeWarningTabData(latestDataByTab.warnings, detailsData);
        warningDetailsLoadedAtByKey.set(requestKey, Date.now());
        weatherMap?.prepareWarningData(latestDataByTab.warnings);
        await refreshCurrentLocationWarningInfo(latestDataByTab.warnings);
        if (activeTab === "warnings") refreshWarningsView({ updateMap: true });
        return latestDataByTab.warnings;
      })
      .catch((error) => {
        if (error?.name === "AbortError") return latestDataByTab.warnings;
        console.warn("[MeteoScope] warning detail load failed", error);
        return latestDataByTab.warnings;
      })
      .finally(() => {
        if (warningDetailsRequest?.controller === controller) warningDetailsRequest = null;
      });
    warningDetailsRequest = { key: requestKey, promise: request, controller, abortOnTabChange };
    return request;
  }

  async function refreshRiverFloodData({ force = false } = {}) {
    const current = latestDataByTab.warnings?.riverFlood;
    if (!force && current?.status === "ok" && Date.now() - riverFloodLoadedAt < RIVER_FLOOD_DATA_TTL_MS) {
      return latestDataByTab.warnings;
    }
    if (riverFloodRequest) return riverFloodRequest;

    riverFloodRequest = fetchRiverFloodForecasts()
      .then((riverFlood) => {
        latestDataByTab.warnings = {
          ...(latestDataByTab.warnings ?? {}),
          riverFlood: { ...riverFlood, status: "ok" }
        };
        riverFloodLoadedAt = Date.now();
        refreshWarningsView({ updateMap: true });
        return latestDataByTab.warnings;
      })
      .catch((error) => {
        console.warn("[MeteoScope] river flood load failed", error);
        latestDataByTab.warnings = {
          ...(latestDataByTab.warnings ?? {}),
          riverFlood: { status: "error", error, reports: [], riverFeatures: { type: "FeatureCollection", features: [] } }
        };
        refreshWarningsView({ updateMap: true });
        return latestDataByTab.warnings;
      })
      .finally(() => {
        riverFloodRequest = null;
      });
    return riverFloodRequest;
  }

  async function refreshKikikuruData({ force = false } = {}) {
    const currentKikikuru = latestDataByTab.warnings?.kikikuru;
    if (!force && hasFreshKikikuruData(currentKikikuru, warningKikikuruLoadedAt)) {
      void refreshCurrentKikikuruStatus(currentKikikuru);
      return latestDataByTab.warnings;
    }
    if (warningKikikuruRequest) return warningKikikuruRequest;

    warningKikikuruRequest = fetchKikikuruTiles()
      .then((kikikuruData) => {
        latestDataByTab.warnings = {
          ...(latestDataByTab.warnings ?? {}),
          kikikuru: kikikuruData
        };
        warningKikikuruLoadedAt = Date.now();
        refreshWarningsView({ view: "kikikuru", updateMap: true });
        void refreshCurrentKikikuruStatus(kikikuruData);
        return latestDataByTab.warnings;
      })
      .catch((error) => {
        console.warn("[MeteoScope] kikikuru tile load failed", error);
        latestDataByTab.warnings = {
          ...(latestDataByTab.warnings ?? {}),
          kikikuru: { unavailable: true, error }
        };
        void refreshCurrentKikikuruStatus();
        return latestDataByTab.warnings;
      })
      .finally(() => {
        warningKikikuruRequest = null;
      });
    return warningKikikuruRequest;
  }

  async function refreshCurrentKikikuruStatus(kikikuruData = latestDataByTab.warnings?.kikikuru) {
    const coordinates = currentLocationInfo?.coordinates;
    const requestId = ++currentKikikuruRequestId;
    if (currentLocationInfo?.status !== "found" || !Array.isArray(coordinates) || !kikikuruData?.tileUrls) {
      currentKikikuruStatus = { status: "unavailable", elementId: activeKikikuruLayer, label: "取得できません" };
      refreshWarningsView({ view: "kikikuru" });
      return currentKikikuruStatus;
    }

    currentKikikuruStatus = { status: "loading", elementId: activeKikikuruLayer };
    refreshWarningsView({ view: "kikikuru" });
    try {
      const result = await sampleCurrentKikikuruStatus(coordinates, kikikuruData, activeKikikuruLayer);
      if (requestId !== currentKikikuruRequestId) return currentKikikuruStatus;
      currentKikikuruStatus = result;
    } catch (error) {
      if (requestId !== currentKikikuruRequestId) return currentKikikuruStatus;
      console.warn("[MeteoScope] current location kikikuru sample failed", error);
      currentKikikuruStatus = { status: "unavailable", elementId: activeKikikuruLayer, label: "取得できません" };
    }
    refreshWarningsView({ view: "kikikuru" });
    return currentKikikuruStatus;
  }

  function refreshWarningsView(options = {}) {
    if (activeTab !== "warnings") return;
    if (options.view && activeWarningView !== options.view) return;
    const tab = TABS.find((item) => item.id === "warnings");
    updateCurrentView(tab, latestDataByTab.warnings, {
      deferPanel: true,
      skipMap: options.updateMap !== true
    });
  }

  function scheduleCriticalWarningPrefetch() {
    const run = async () => {
      await prefetchTabData("warnings");
    };
    window.setTimeout(() => void run(), 250);
  }

  function getSettingsState() {
    return {
      customization,
      myAreas,
      currentLocation: currentLocationInfo,
      adminNoticePush: adminNoticePush.getState(),
      myAreaLimit: getMyAreaLimit(),
      themePreference: themeController.getPreference(),
      languagePreference: localeController.getPreference(),
      terrainLayerSettings,
      lakeWaterVisible,
      amedasZeroValuesVisible,
      observationColors: getObservationColors(),
      amedasChartDisplay,
      temperatureEstimationEnabled,
      temperatureEstimationAllowed: hasTemperatureEstimationAccess(),
      temperatureSource,
      earthquakeDistributionRecentXmlVisible,
      earthquakeHistoryRecentEnabled,
      activeFaultSourceChoice: canChooseActiveFaultSource() ? getEffectiveActiveFaultSource() : null,
      activeFaultGsjAllowed: earlyAccessState.activeFaultSource === "gsj",
      activeFaultSourceStatus: earlyAccessActiveFaultDataState.status,
      eewAutoFocusEnabled: eewAutoFocus.enabled,
      earthquakeAutoTabEnabled: earthquakeAutoTab.enabled,
      earlyAccessEnabled,
      earlyAccessState
    };
  }

  function setAmedasChartDisplay(value) {
    amedasChartDisplay = saveAmedasChartDisplay(value);
    amedasDailyChartDayOffset = 0;
    const point = findAmedasStation(selectedAmedasStationId);
    if (point) void loadAmedasDailyChart(point, activeAmedasMetric, 0);
    else refreshAmedasPanel();
  }

  function setTerrainLayerSettings(nextSettings) {
    terrainLayerSettings = {
      visible: nextSettings?.visible === true,
      opacity: normalizeTerrainLayerOpacity(nextSettings?.opacity ?? terrainLayerSettings.opacity),
      colorMode: normalizeTerrainLayerColorMode(nextSettings?.colorMode ?? terrainLayerSettings.colorMode),
      coverage: normalizeTerrainCoverage(nextSettings?.coverage ?? terrainLayerSettings.coverage)
    };
    saveTerrainLayerSettings(terrainLayerSettings);
    weatherMap?.setTerrainLayer(terrainLayerSettings);
    renderMapTerrainToggle();
    refreshSettingsModalView();
  }

  function setLakeWaterVisibility(visible) {
    lakeWaterVisible = Boolean(visible);
    saveOptionalLayerVisibility("lake-water", lakeWaterVisible);
    weatherMap?.setLakeWaterVisible(lakeWaterVisible);
    refreshSettingsModalView();
  }

  function setAmedasZeroVisibility(visible) {
    const nextVisible = Boolean(visible);
    if (amedasZeroValuesVisible === nextVisible) return;
    amedasZeroValuesVisible = nextVisible;
    saveOptionalLayerVisibility("amedas-zero-values", nextVisible);
    refreshSettingsModalView();
    refreshAmedasPanel();
  }

  function setupMapTerrainToggle() {
    document.querySelectorAll("[data-map-terrain-toggle]").forEach((toggle) => toggle.addEventListener("click", () => {
      setTerrainLayerSettings({
        visible: terrainLayerSettings.visible !== true,
        opacity: terrainLayerSettings.opacity
      });
    }));
    renderMapTerrainToggle();
  }

  function hasSkiResortAccess() {
    return earlyAccessEnabled && isSkiResortSeason();
  }

  function syncSkiResortUi() {
    const hasAccess = hasSkiResortAccess();
    const available = activeTab === "amedas" && hasAccess;
    weatherMap?.setSkiResortsVisible(hasAccess && skiResortsVisible);
    if (!available) closeSkiResortForecastModal();
    const toggle = document.getElementById("map-ski-resort-toggle");
    if (toggle) {
      toggle.hidden = !available;
      toggle.classList.toggle("active", skiResortsVisible);
      toggle.setAttribute("aria-checked", String(skiResortsVisible));
    }
    const attribution = document.getElementById("ski-resort-attribution");
    if (attribution) attribution.hidden = !(available && skiResortsVisible);
  }

  function setupCommunityReportLayerToggle() {
    document.querySelectorAll("[data-community-report-layer]").forEach((toggle) => {
      toggle.addEventListener("click", () => {
        communityReportsVisible = !communityReportsVisible;
        saveOptionalLayerVisibility("community-reports", communityReportsVisible);
        weatherMap?.setCommunityReportsVisible(communityReportsVisible && isRainRadarActive());
        renderCommunityReportLayerToggle();
        if (communityReportsVisible && isRainRadarActive()) void refreshCommunityReports();
      });
    });
    renderCommunityReportLayerToggle();
  }

  function isRainRadarActive() {
    return activeTab === "radar"
      && !weatherChartEnabled
      && !weatherChartSatelliteEnabled
      && !lightningEnabled
      && !weatherDistributionMode;
  }

  function renderCommunityReportLayerToggle() {
    const rainRadarActive = isRainRadarActive();
    document.querySelectorAll("[data-community-report-layer]").forEach((toggle) => {
      toggle.hidden = !rainRadarActive;
      toggle.classList.toggle("active", communityReportsVisible);
      toggle.setAttribute("aria-checked", String(communityReportsVisible));
      toggle.setAttribute("aria-label", `投稿を${communityReportsVisible ? "非表示" : "表示"}にする`);
    });
    document.getElementById("map-layer-toggle")?.classList.toggle("has-community-reports", rainRadarActive);
  }

  function renderMapTerrainToggle() {
    const enabled = terrainLayerSettings.visible === true;
    document.querySelectorAll("[data-map-terrain-toggle]").forEach((toggle) => {
      toggle.classList.toggle("active", enabled);
      toggle.setAttribute("aria-checked", String(enabled));
      toggle.setAttribute("aria-label", `地形表示を${enabled ? "OFF" : "ON"}にする`);
    });
  }

  async function searchSettingsAreas(query) {
    return searchMunicipalities(query);
  }

  function addSettingsMyArea(area) {
    myAreas = addMyArea(myAreas, area);
    refreshSettingsModalView();
    refreshActivePanel();
  }

  function addCurrentLocationToMyAreas() {
    if (currentLocationInfo?.status !== "found" || !currentLocationInfo.areaCode) return;
    addSettingsMyArea({
      areaCode: currentLocationInfo.areaCode,
      areaName: currentLocationInfo.areaName,
      prefecture: currentLocationInfo.prefecture,
      coordinates: currentLocationInfo.coordinates ?? currentLocationInfo.center
    });
  }

  function removeSettingsMyArea(areaCode) {
    myAreas = removeMyArea(myAreas, areaCode);
    refreshSettingsModalView();
    refreshActivePanel();
  }

  async function toggleAdminNoticePush() {
    const pushState = adminNoticePush.getState();
    if (pushState.enabled || pushState.subscribed) {
      await adminNoticePush.disable();
    } else {
      await adminNoticePush.enable();
    }
    refreshSettingsModalView();
  }

  let completeMapStartup = null;
  let initialMapReady = false;
  const mapStartupRecovery = createMapStartupRecovery({
    setTimer: (callback, delay) => window.setTimeout(callback, delay),
    clearTimer: (timer) => window.clearTimeout(timer),
    retryMap: retryInitialMapLoad,
    canAutoRetry: () => Boolean(completeMapStartup) && !document.hidden && navigator.onLine !== false
  });
  function resumeInitialMapLoad() {
    if (document.getElementById("app-startup-loader")?.dataset.failed === "true") {
      showInitialMapLoadingError(true);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) mapStartupRecovery.cancel();
    else resumeInitialMapLoad();
  });
  window.addEventListener("online", resumeInitialMapLoad);
  window.addEventListener("pagehide", () => mapStartupRecovery.cancel());
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) resumeInitialMapLoad();
  });

  function retryInitialMapLoad() {
    if (!completeMapStartup) {
      window.location.reload();
      return;
    }
    const loader = document.getElementById("app-startup-loader");
    if (loader) {
      delete loader.dataset.failed;
      renderMapStartupState(loader, "retrying");
    }
    monitorInitialMapLoad(Promise.resolve().then(() => weatherMap.retryInitialLoad()));
  }

  function finishInitialMapLoading() {
    mapStartupRecovery.cancel();
    const loader = document.getElementById("app-startup-loader");
    document.documentElement.classList.remove("app-initializing");
    if (loader) {
      delete loader.dataset.failed;
      loader.hidden = true;
    }
    requestAnimationFrame(() => weatherMap?.resize());
    const prepareMapGlass = () => {
      void import("./ui/mapGlassButtons.js").then(({ setupMapGlassButtons }) => setupMapGlassButtons(weatherMap)).catch((error) => {
        console.warn("[MeteoScope] map glass unavailable", error);
      });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(prepareMapGlass, { timeout: 1200 });
    else window.setTimeout(prepareMapGlass, 120);
  }

  function renderMapStartupState(loader, state) {
    const failed = state === "error";
    loader.dataset.state = state;
    const message = loader.querySelector(".app-startup-message");
    if (message) message.textContent = localizeText(failed ? "地図を読み込めませんでした。" : "地図を再読み込み中");
    const button = loader.querySelector(".app-startup-retry");
    if (button) {
      button.hidden = !failed;
      if (failed) {
        button.textContent = localizeText("今すぐ再読み込み");
        button.onclick = () => window.location.reload();
      }
    }
  }

  function showInitialMapLoadingError(reset = false) {
    const loader = document.getElementById("app-startup-loader");
    if (loader) {
      loader.dataset.failed = "true";
      if (completeMapStartup && document.hidden) return;
      renderMapStartupState(loader, mapStartupRecovery.schedule({ reset }) ? "retrying" : "error");
    }
  }

  function monitorInitialMapLoad(readiness) {
    void readiness.then((ready) => {
      if (initialMapReady) return;
      if (!ready) {
        showInitialMapLoadingError();
        return;
      }
      initialMapReady = true;
      mapStartupRecovery.cancel();
      const loader = document.getElementById("app-startup-loader");
      if (loader) {
        delete loader.dataset.failed;
        loader.dataset.state = "ready";
        const retryButton = loader.querySelector(".app-startup-retry");
        if (retryButton) retryButton.hidden = true;
      }
      const now = performance.now();
      const delay = loader ? getStartupPhotoDelay(customization.startup.photoDuration,
        window.MeteoScopeStartupPhotoShownAt ?? 0, now) : 0;
      const complete = () => {
        finishInitialMapLoading();
        const onComplete = completeMapStartup;
        completeMapStartup = null;
        onComplete?.();
      };
      if (delay) window.setTimeout(complete, delay);
      else complete();
    }, (error) => {
      if (initialMapReady) return;
      console.warn("[MeteoScope] map readiness failed", error);
      showInitialMapLoadingError();
    });
  }

  function start() {
    setupLandscapeMapControls();
    let userServicesStarted = false;
    weatherMap = createWeatherMap("map", {
      customization,
      initialView: launchOptions.initialView,
      lakesVisible: lakeWaterVisible,
      onSkiResortSelect: (skiResort) => {
        if (activeTab === "amedas" && hasSkiResortAccess()) openSkiResortForecastModal(skiResort);
      },
      onUserCameraMove: () => {
        tsunamiCoastFocusPending = false;
        tabAutoFocusGeneration += 1;
      },
      onViewChange: view => {
        if (customization.startup.viewport === "previous") storeCustomizationValue(LAST_VIEW_KEY, view);
      }
    });
    weatherMap.setCommunityReportDeleteHandler(async (reportID) => {
      await CommunityReportClient.remove(reportID);
      communityReports = communityReports.filter((report) => report.id !== reportID);
      weatherMap.setCommunityReports(communityReports);
      await refreshCommunityReports({ force: true });
    });
    void applyActiveFaultDataSource();
    weatherMap.setActiveFaultVisible(earthquakeActiveFaultVisible);
    weatherMap.setPlateBoundaryVisible(earthquakePlateBoundaryVisible);
    weatherMap.setPlateDepthSource(earthquakePlateDepthSource);
    weatherMap.setPlateDepthContoursVisible(earthquakePlateDepthContoursVisible);
    weatherMap.setTheme(themeController.getResolvedTheme());
    weatherMap.setTerrainLayer(terrainLayerSettings);
    setupMapTerrainToggle();
    document.getElementById("map-ski-resort-toggle")?.addEventListener("click", () => {
      if (activeTab !== "amedas" || !hasSkiResortAccess()) return;
      skiResortsVisible = !skiResortsVisible;
      saveOptionalLayerVisibility("ski-resorts", skiResortsVisible);
      syncSkiResortUi();
    });
    syncSkiResortUi();
    setupCommunityReportLayerToggle();
    weatherMap.setCurrentLocationVisible(currentLocationMarkerVisible);
    themeController.subscribe(({ resolvedTheme }) => weatherMap?.setTheme(resolvedTheme));
    localeController.subscribe(() => {
      void selectTab(activeTab);
    });
    try {
      weatherMap.initialize();
    } catch (error) {
      console.warn("[MeteoScope] map initialization failed", error);
      showInitialMapLoadingError();
      return;
    }
    const updateDataConnection = createDataConnectionStatus(document);
    window.setInterval(() => {
      if (!document.getElementById("settings-modal")?.hidden) updateDataConnection.refresh();
    }, 30000);
    eewClient = createWolfxEewClient({
      onUpdate: handleEewUpdate,
      onStatus: (status) => {
        updateDataConnection("wolfx-eew", status);
        recordDiagnostic("eew-connection", status);
      },
      onDiagnostic: (diagnostic) => recordDiagnostic("eew-diagnostic", diagnostic)
    });
    realtimeEarthquakeClient = createRealtimeEarthquakeClient({
      onUpdate: (snapshot) => void handleRealtimeEarthquakeUpdate(snapshot),
      onTsunami: (report,options) => {
        if(tsunamiSourceStore.acceptP2p(report,options)){
          handleTsunamiSourceChange();
          void wolfxTsunamiClient?.refresh();
          void refreshEarthquakeTabData({force:true,refreshOpenDistribution:false});
        }
      },
      onStatus: (status) => {
        updateDataConnection("p2p", status);
        tsunamiSourceStore.setConnection(status.status);
        recordDiagnostic("earthquake-realtime-status", status);
      }
    });
    wolfxEarthquakeClient = createWolfxEarthquakeClient({
      onConnection: status => {
        wolfxSharedConnection = { ...wolfxSharedConnection, ...status };
        updateDataConnection("wolfx-earthquake", status);
        syncEewConnectionIndicator();
      },
      onUpdate: () => {
        const reports = wolfxEarthquakeClient?.getEarthquakes() ?? [];
        let initialReports = false;
        if (!wolfxEarthquakeInitialized && reports.length) {
          wolfxEarthquakeInitialized = true;
          initialReports = true;
          reports.forEach((report) => earthquakeAutoTab.accept(report));
        }
        const incoming = initialReports || realtimeEarthquakeState.connection.status === "connected"
          ? null : reports[0] ?? null;
        void handleRealtimeEarthquakeUpdate({ ...realtimeEarthquakeState, incoming });
      }
    });
    wolfxTsunamiClient = createWolfxTsunamiObservationClient({
      onConnection: status => updateDataConnection("wolfx-tsunami", status),
      onUpdate: handleWolfxTsunamiUpdate,
      onStatus: status => {
        recordDiagnostic("tsunami-observations",{status});
        if (tsunamiSourceStore.setWolfxConnection(status)) handleTsunamiSourceChange();
      }
    });
    realtimeEarthquakeClient.start();
    wolfxEarthquakeClient.start();
    wolfxTsunamiClient.start();
    syncEewEarlyAccess();
    let connectionsHiddenAt = document.hidden ? Date.now() : null;
    let lastConnectionResumeAt = -Infinity;
    let lastForcedReconnectAt = -Infinity;
    function resumeDataConnections({ online = false } = {}) {
      if (document.hidden || navigator.onLine === false) return;
      const now = Date.now();
      if (now - lastConnectionResumeAt < 1000) return;
      const suspended = connectionsHiddenAt !== null && now - connectionsHiddenAt >= 15000;
      const reconnect = online || (suspended && now - lastForcedReconnectAt >= 60000);
      if (reconnect) lastForcedReconnectAt = now;
      connectionsHiddenAt = null;
      lastConnectionResumeAt = now;
      if (reconnect) WolfxSharedSocket.invalidate();
      wolfxEarthquakeClient?.resume({ reconnect });
      wolfxTsunamiClient?.resume({ reconnect });
      if (reconnect) {
        realtimeEarthquakeClient?.stop({ clear: false });
        realtimeEarthquakeClient?.start();
        if (earlyAccessEnabled) {
          eewClient?.stop({ clear: false });
          eewClient?.start();
        }
      } else {
        void realtimeEarthquakeClient?.refresh();
        if (earlyAccessEnabled) eewClient?.refresh();
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) connectionsHiddenAt = Date.now();
      else resumeDataConnections();
    });
    window.addEventListener("online", () => resumeDataConnections({ online: true }));
    window.addEventListener("pagehide", () => {
      eewClient?.stop({ clear: false });
      realtimeEarthquakeClient?.stop({ clear: false });
      wolfxEarthquakeClient?.stop();
      wolfxTsunamiClient?.stop();
      clearTimeout(tsunamiDeadlineTimer);
      tsunamiDeadlineTimer = null;
      tsunamiDeadline = null;
      stopEewWaveAnimation();
      earthquakeBulletin.clear();
    });
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      if (!userServicesStarted) realtimeEarthquakeClient?.start();
      wolfxEarthquakeClient?.start();
      tsunamiSourceStore.invalidateTime();
      handleTsunamiSourceChange();
      wolfxTsunamiClient?.start();
      if (earlyAccessEnabled) eewClient?.start();
      syncEewWaveAnimation();
    });
    const earthquakeTabButton = document.querySelector('.tab-button[data-tab="earthquake"]');
    const earthquakeDoubleTapHint = setupEarthquakeDoubleTapHint(earthquakeTabButton);
    tabControls = setupTabs({
      tabs: TABS,
      onChange: selectTab,
      onEarthquakeModeChange: () => {
        earthquakeDoubleTapHint.dismiss();
        toggleEarthquakeContentMode();
      }
    });
    setupAmedasSubTabs({ onChange: selectAmedasMetric });
    setupAmedasPrecipitationPeriods({ onChange: selectAmedasPrecipitationPeriod });
    setupAmedasDailyChartToggle({ onChange: selectAmedasDailyChartDay });
    setupMobileDockSegmentedControls();
    setupMobileEarthquakeSummarySwipe({
      onChange: (page) => {
        if (!["earthquake", "tsunami", "tide"].includes(page) || earthquakeSummaryPage === page) return;
        earthquakeSummaryPage = page;
        const focusGeneration = ++tabAutoFocusGeneration;
        tsunamiCoastFocusPending = shouldAutoFocusTsunamiCoast();
        if (activeTab === "earthquake" && earthquakeContentMode === "earthquake") {
          const returningToRecent = page === "earthquake" && earthquakeView === "recent" && !earthquakeNearbySearchActive;
          if (returningToRecent && recentEarthquakeScope !== "world") {
            const latest = latestDataByTab.earthquake?.earthquakes?.[0];
            if (latest) activeEarthquakeId = String(latest.id ?? "");
          }
          refreshActivePanel();
          if (isWorldEarthquakeView()) void refreshWorldEarthquakes();
          if (returningToRecent && recentEarthquakeScope !== "world" && customization.controls.earthquakeFocus) {
            if (latestDataByTab.earthquake?.earthquakes?.length) {
              scheduleTabAutoFocus("earthquake", focusGeneration);
            } else {
              void refreshEarthquakeData().then(() => {
                if (focusGeneration !== tabAutoFocusGeneration || activeTab !== "earthquake"
                  || earthquakeSummaryPage !== "earthquake" || earthquakeView !== "recent"
                  || recentEarthquakeScope === "world" || earthquakeNearbySearchActive) return;
                const latest = latestDataByTab.earthquake?.earthquakes?.[0];
                if (!latest) return;
                activeEarthquakeId = String(latest.id ?? "");
                refreshActivePanel();
                scheduleTabAutoFocus("earthquake", focusGeneration);
              });
            }
          }
        }
      },
      onEewSelect: selectEewEvent
    });
    setupTideObservationControls({
      onRangeChange: selectTideObservationRange,
      onClose: closeTideObservation
    });
    setupAmedasRankingToggle({ onChange: refreshAmedasPanel, onSelectStation: selectAmedasStation });
    setupAmedasSummaryControls({ onBack: () => {
      amedasSummaryChartVisible = false;
      refreshAmedasPanel();
    } });
    window.addEventListener("amedas-station-select", (event) => {
      const stationId = event.detail?.stationId;
      if (stationId) selectAmedasStation(stationId);
    });
    window.addEventListener("volcano-select", (event) => {
      const volcanoCode = String(event.detail?.volcanoCode ?? "").trim();
      if (!volcanoCode || earthquakeContentMode !== "volcano") return;
      const reports = volcanoData?.reports ?? [];
      if (!reports.some((report) => String(report.volcanoCode ?? report.code ?? "") === volcanoCode)) return;
      selectedVolcanoCode = volcanoCode;
      selectedVolcanoBulletinId = "";
      selectedVolcanoAshForecastIndex = 0;
      refreshVolcanoView({ scrollToTop: true });
      void refreshSelectedVolcanoLatestActivity(volcanoCode);
    });
    window.addEventListener("tide-station-select", (event) => {
      const stationCode = String(event.detail?.stationCode ?? "").trim();
      if (stationCode) void selectTideObservationStation(stationCode);
    });
    window.addEventListener("world-earthquake-select", (event) => {
      selectWorldEarthquake(event.detail?.eventId, { focus: false });
    });
    window.addEventListener("earthquake-history-select", (event) => {
      if (earthquakeContentMode !== "earthquake" || earthquakeView !== "history") return;
      selectHistoricalEarthquake(event.detail?.eventId);
    });
    setupKikikuruLayerToggles({ onChange: selectKikikuruLayer });
    setupWarningAreaSelection({
      onDetailRequest: (areaCode) => refreshWarningDetails({ areaCode }),
      onListExpansion: () => refreshWarningsView()
    });
    setupTyphoonSelector({ onChange: selectTyphoon });
    document.getElementById("amedas-radar-overlay-button")?.addEventListener("click", toggleAmedasRadarOverlay);
    document.getElementById("amedas-snow-depth-button")?.addEventListener("click", toggleSnowDepth);
    document.getElementById("typhoon-radar-overlay-button")
      ?.addEventListener("click", () => void toggleTyphoonRadarOverlay());
    setupEarthquakeSelector({
      onChange: selectEarthquake,
      onRecentScopeChange: selectRecentEarthquakeScope,
      onWorldEarthquakeSelect: selectWorldEarthquake,
      onWorldEarthquakesRetry: () => void refreshWorldEarthquakes({ force: true }),
      onEewSelect: selectEewEvent,
      onNearbySearch: searchNearbyEarthquakes,
      onNearbyClear: closeNearbyEarthquakeSearch,
      onHistoryLoadMore: loadMoreEarthquakeHistory,
      onVolcanoClear: () => {
        selectedVolcanoCode = "";
        selectedVolcanoBulletinId = "";
        selectedVolcanoAshForecastIndex = 0;
        refreshVolcanoView({ scrollToTop: true });
      },
      onVolcanoBulletinSelect: async (bulletinId) => {
        selectedVolcanoBulletinId = String(bulletinId ?? "").trim();
        refreshVolcanoView({ scrollToTop: true });
        const selectedReport = volcanoData?.reports?.find((report) =>
          String(report?.volcanoCode ?? report?.code ?? "") === selectedVolcanoCode
        );
        const selectedBulletin = selectedReport?.relatedReports?.find((report) =>
          String(report?.id ?? "") === selectedVolcanoBulletinId
        );
        if (
          selectedBulletin?.bulletinCode === "ACTIVITY_LATEST"
          && !selectedBulletin.activity
          && !selectedBulletin.prevention
        ) {
          await refreshSelectedVolcanoLatestActivity(selectedVolcanoCode);
        }
      },
      onVolcanoBulletinBack: () => {
        selectedVolcanoBulletinId = "";
        refreshVolcanoView({ scrollToTop: true });
      },
      onVolcanoAshForecastChange: (index) => {
        if (!Number.isInteger(index) || index < 0) return;
        selectedVolcanoAshForecastIndex = index;
        refreshVolcanoView();
      },
      onViewChange: selectEarthquakeView,
      onArchiveFilterChange: (filters) => {
        earthquakeArchiveFilters = { ...earthquakeArchiveFilters, ...filters };
        if (earthquakeArchiveAbortController) {
          earthquakeArchiveAbortController.abort();
          earthquakeArchiveAbortController = null;
          earthquakeArchiveRequestId += 1;
          earthquakeArchiveState = {
            ...earthquakeArchiveState,
            status: earthquakeArchiveState.data ? "ok" : "idle",
            data: earthquakeArchiveState.data ? { ...earthquakeArchiveState.data, searchFinished: true, complete: false, cancelled: true } : null
          };
          if (isEarthquakeArchiveVisible()) {
            const focused = document.activeElement;
            const focusName = focused?.closest?.("[data-earthquake-archive-form]") ? focused.name : "";
            const selectionStart = focused?.selectionStart;
            const selectionEnd = focused?.selectionEnd;
            refreshActivePanel();
            const form = document.querySelector("[data-earthquake-archive-form]");
            const input = focusName ? form?.elements?.namedItem(focusName) : null;
            input?.focus({ preventScroll: true });
            if (typeof selectionStart === "number" && typeof input?.setSelectionRange === "function") {
              input.setSelectionRange(selectionStart, selectionEnd);
            }
          }
        }
      },
      onArchiveSearch: (filters) => {
        earthquakeArchiveListVisibleCount = 1;
        return refreshEarthquakeArchive(filters);
      },
      onArchiveListMore: (nextVisibleCount) => {
        const availableCount = earthquakeArchiveState.data?.items?.length ?? 0;
        const paged = earthquakeArchiveState.data?.archivePaged;
        if (!Number.isFinite(nextVisibleCount) || nextVisibleCount < 1
          || (!paged && nextVisibleCount <= earthquakeArchiveListVisibleCount)) return;
        if (paged) {
          resetHistoricalEarthquakeDetail();
          selectedHistoricalEarthquakeId = "";
          historicalEarthquakeDetailVisible = false;
        }
        earthquakeArchiveListVisibleCount = paged
          ? Math.max(1, Math.floor(nextVisibleCount))
          : Math.min(availableCount, Math.floor(nextVisibleCount));
        if (isEarthquakeArchiveVisible()) {
          updateCurrentView(TABS.find((item) => item.id === "earthquake"), latestDataByTab.earthquake ?? {});
        }
      },
      onArchiveSelect: selectHistoricalEarthquake,
      onArchiveDetailBack: closeHistoricalEarthquakeDetail,
      onArchiveRetry: () => refreshEarthquakeArchive(earthquakeArchiveFilters),
      onArchiveContinue: continueHistoricalEarthquakeSearch,
      onDistributionFilterChange: updateEarthquakeDistributionFilters,
      onDistributionRangeModeChange: selectEarthquakeDistributionRangeMode,
      onArchiveAreaSearch: startEarthquakeArchiveAreaSearch,
      onArchiveAreaClear: (filters) => {
        cancelEarthquakeArchiveAreaDrawing();
        void refreshEarthquakeArchive({ ...filters, areaPolygon: [] });
      },
      onDistributionAreaSearch: startEarthquakeDistributionAreaSearch,
      onDistributionAreaClear: clearEarthquakeDistributionAreaSearch,
      onDistributionPlateLayersShow: () => {
        setEarthquakeMapLayerVisible("plateBoundary", true);
        setEarthquakeMapLayerVisible("plateDepthContours", true);
      },
      onDistributionRetry: refreshEarthquakeDistribution,
      getDistributionDates: () => earthquakeDistributionState.data?.availableDates ?? []
    });
    setupCommonLayerToggle({ onSatelliteLayerChange: toggleWeatherChartSatelliteLayer });
    setupEarthquakeLayerToggle({
      onLayerChange: setEarthquakeMapLayerVisible,
      onPlateSourceChange: setEarthquakePlateDepthSource,
      onPresentationChange: selectEarthquakeDistributionPresentation,
      onEewTestChange: selectLocalEewTestScenario,
      localEewTestEnabled
    });
    setupRadarControls({
      onSeek: selectActiveRadarTimelineFrame,
      onStep: stepActiveRadarTimeline,
      onTogglePlay: toggleActiveRadarPlayback,
      onGoLatest: goLatestActiveRadarTimeline
    });
    setupRadarOverlayToggle({
      onChange: selectRadarOverlay,
      onSatelliteAreaChange: area => selectWeatherChartSatelliteView(area, weatherChartSatelliteProduct),
      onSatelliteProductChange: product => selectWeatherChartSatelliteView(weatherChartSatelliteArea, product),
      onSatelliteProductNext: () => {
        const products = Object.keys(HIMAWARI_PRODUCTS);
        const nextIndex = (products.indexOf(weatherChartSatelliteProduct) + 1) % products.length;
        void selectWeatherChartSatelliteView(weatherChartSatelliteArea, products[nextIndex]);
      }
    });
    setupWeatherDistributionToggle({
      onChange: (mode) => selectRadarOverlay(mode === "weather" ? "weather-distribution" : `${mode}-distribution`)
    });
    setupWeatherChartControls({
      onSeek: index => { stopWeatherChartPlayback(); selectWeatherChartFrame(index); },
      onPreview: index => { stopWeatherChartPlayback(); previewWeatherChartFrame(index); },
      onStep: delta => { stopWeatherChartPlayback(); stepWeatherChartFrame(delta); },
      onGoLatest: goLatestWeatherChartFrame,
      onTogglePlay: toggleWeatherChartPlayback,
      onSatelliteSeek: index => { stopWeatherChartSatellitePlayback(); setWeatherChartSatelliteFrame(index); },
      onSatellitePreview: index => { stopWeatherChartSatellitePlayback(); previewWeatherChartSatelliteFrame(index); },
      onSatelliteStep: delta => { stopWeatherChartSatellitePlayback(); setWeatherChartSatelliteFrame(activeWeatherChartSatelliteFrameIndex + delta); },
      onSatelliteGoLatest: goLatestWeatherChartSatelliteFrame,
      onSatelliteTogglePlay: toggleWeatherChartSatellitePlayback,
      onSatelliteLayerChange: toggleWeatherChartSatelliteLayer
    });
    setupMobileWeatherTimelineControls({
      onStep: stepActiveRadarTimeline,
      onTogglePlay: toggleActiveRadarPlayback,
      onGoLatest: goLatestActiveRadarTimeline
    });
    setupLegendToggle();
    simulationController = setupEarthquakeSimulation({
      getMap: () => weatherMap,
      canStart: () => !localEewTestEvent && !eewState.activeEvents.some(event => !event.isCancel),
      activate: () => {
        if (activeTab !== "earthquake" || earthquakeContentMode !== "earthquake" || earthquakeView !== "recent" || localEewTestEvent || eewState.activeEvents.some(event => !event.isCancel)) return false;
        earthquakeSummaryPage = "earthquake";
        earthquakeBulletin.clear();
        cancelEarthquakeArchiveAreaDrawing();
        weatherMap?.setMode("earthquake");
        showMobileEarthquakeSummaryPage("earthquake");
        return true;
      },
      onFrame: (frame, { updateSummary }) => {
        if (!simulationEewEvent) stopEewWaveAnimation();
        simulationEewEvent = frame.event;
        weatherMap?.setEarthquakeSimulationFrame(frame);
        weatherMap?.setEmergencyEarthquakeWarnings([frame.event]);
        if (updateSummary) {
          const tab = TABS.find(item => item.id === "earthquake");
          updateCurrentView(tab, latestDataByTab.earthquake ?? {}, { skipMap: true });
        }
      },
      onStop: () => {
        simulationEewEvent = null;
        weatherMap?.setEarthquakeSimulationFrame(null);
        syncEewWaveAnimation();
        syncEewAlertIndicator();
        refreshActivePanel();
      }
    });
    syncSimulationButton();
    setupPanelToggle({ onLayoutChange: () => weatherMap?.resize() });
    const onboarding = setupOnboardingModal({ onOpenSettings: openSettingsModal });
    const startUserServices = () => {
      if (userServicesStarted) return;
      userServicesStarted = true;
      const startOptionalServices = () => {
        startAutoRefresh();
        setupSeismicAdvisories();
        scheduleCriticalWarningPrefetch();
        void adminNoticePush.initialize().then(() => refreshSettingsModalView());
        void startLocationWatchOnLaunch();
        void refreshEarlyAccess();
      };
      const loadSelectedTab = () => selectTab(activeTab, {
        focusInitialEarthquake: activeTab === "earthquake" && !launchOptions.initialView,
        focusInitialTyphoon: activeTab === "typhoon" && !launchOptions.initialView
      });

      if (isConstrainedStartupDevice()) {
        // Let the selected screen get its first render before optional startup
        // work starts competing with map parsing, layout, and paint.
        void loadSelectedTab();
        if (window.requestIdleCallback) {
          window.requestIdleCallback(startOptionalServices, { timeout: 4000 });
        } else {
          window.setTimeout(startOptionalServices, 1600);
        }
      } else {
        // Preserve the existing startup order on devices with adequate headroom.
        startOptionalServices();
        void loadSelectedTab();
      }
      onboarding.showFirstRun();
      earthquakeDoubleTapHint.showFirstRun();
    };
    const legalConsent = setupLegalConsentModal({ onAccepted: startUserServices });
    setupSettingsModal({
      getState: getSettingsState,
      getMapView: () => weatherMap?.getCameraView(),
      onCustomizationChange: (group, patch) => {
        customization = saveCustomization({ ...customization, [group]: { ...customization[group], ...patch } });
        if (group === "controls" && !customization.controls.tsunamiFocus) tsunamiCoastFocusPending = false;
        applySurfaceAppearance(customization.appearance);
        if (group === "appearance") return;
        if (group === "startup") {
          if (customization.startup.tab === "previous") storeCustomizationValue(LAST_TAB_KEY, activeTab);
          if (customization.startup.viewport === "previous") storeCustomizationValue(LAST_VIEW_KEY, weatherMap?.getCameraView());
        }
        weatherMap?.setCustomization(customization);
        document.dispatchEvent(new CustomEvent("meteoscope:customization-change", { detail: customization }));
      },
      onSearchArea: searchSettingsAreas,
      onAddArea: addSettingsMyArea,
      onAddCurrentLocation: addCurrentLocationToMyAreas,
      onRemoveArea: removeSettingsMyArea,
      getDisasterMapPdfInfo: getStoredDisasterMapPdfInfo,
      onClearDisasterMapPdf: clearStoredDisasterMapPdf,
      onToggleAdminNoticePush: toggleAdminNoticePush,
      onThemeChange: (theme) => themeController.setPreference(theme),
      onLanguageChange: (language) => localeController.setPreference(language),
      onTerrainLayerChange: setTerrainLayerSettings,
      onLakeWaterVisibilityChange: setLakeWaterVisibility,
      onAmedasZeroVisibilityChange: setAmedasZeroVisibility,
      onAmedasChartDisplayChange: setAmedasChartDisplay,
      onTemperatureSourceChange: source => {
        if (usesTemperatureEstimation(source) && !hasTemperatureEstimationAccess()) return;
        temperatureSource = saveTemperatureSource(source);
        temperatureEstimationEnabled = saveTemperatureEstimationEnabled(usesTemperatureEstimation(temperatureSource));
        localTemperatureController.update({ enabled: false });
        jmaTemperatureController.update({ enabled: false });
        refreshAmedasPanel();
      },
      onObservationColorsChange: (next) => {
        setObservationColors(next);
        applyLongPeriodColors(document.documentElement);
        if (next.intensity) weatherMap?.refreshObservationColors();
        refreshActivePanel();
        if (next.intensity) simulationController?.refreshColors();
      },
      onEarthquakeDistributionRecentXmlChange:
        setEarthquakeDistributionRecentXmlVisible,
      onEarthquakeHistoryRecentChange: setEarthquakeHistoryRecentEnabled,
      onActiveFaultSourceChange: setActiveFaultSourcePreference,
      onEewAutoFocusChange: (enabled) => eewAutoFocus.setEnabled(enabled),
      onEarthquakeAutoTabChange: (enabled) => earthquakeAutoTab.setEnabled(enabled),
      onRefreshEarlyAccess: refreshEarlyAccess,
      onOpenGuide: onboarding.open,
      tabs: TABS,
      getTabOrder: () => tabControls?.getOrder?.() ?? TABS.map((tab) => tab.id),
      onTabOrderChange: (order) => tabControls?.setOrder?.(order) ?? order
    });
    setupLazyDisasterMapModal();
    setupWeeklyWeatherModal({
      getCurrentLocation: () => currentLocationInfo,
      requestCurrentLocation: () => requestAndFocusCurrentPosition({ announceLoading: true, setBusy: true })
    });
    setupSkiResortForecastModal();
    setupWarningChatModal({
      isEarlyAccessEnabled: () => earlyAccessEnabled,
      getCurrentLocation: () => currentLocationInfo,
      onOpenAccount: openSettingsModal
    });
    setupNumericWeatherChartModal();
    setupCloudClassificationModal();
    setupNumericalCalculationModal();
    setupUpperAirModal({
      isEarlyAccessEnabled: () => earlyAccessEnabled,
      onOpenSettings: openSettingsModal
    });
    const disasterDashboardButton = document.getElementById("disaster-dashboard-button");
    disasterDashboardButton?.addEventListener("click", () => {
      void loadDisasterDashboardModule().then((dashboardModule) => {
        dashboardModule.setupDisasterDashboardModal({
          loadData: loadDisasterDashboardData,
          requestCurrentLocation: () => requestAndFocusCurrentPosition({ announceLoading: true, setBusy: true }),
          onNavigate: (tabId) => selectTab(tabId)
        });
        return dashboardModule.openDisasterDashboardModal();
      }).catch((error) => {
        console.warn("[MeteoScope] failed to open disaster dashboard", error);
      });
    }, { once: true });
    setupDisasterQuizModal();
    setupDisasterTimelineModal();
    setupJmaDisasterArchiveModal();
    setupMapUtilityMenu();
    setupCommunityReportModal({
      getContext: () => ({ currentLocation: currentLocationInfo }),
      onLocate: locateCurrentPosition,
      onSubmitted: () => refreshCommunityReports({ force: true }),
      onOpenAccount: () => {
        void openDisasterQuizModal().catch(error => console.warn("[MeteoScope] failed to open quiz", error));
      }
    });
    setupFeedbackModal();
    setupClockShortcut();
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest("[data-community-report-open]");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      void openCommunityReportModal();
    });
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest("[data-social-share]");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const payload = getSocialSharePayload(button.dataset.socialShare);
      if (!payload) return;
      void import("./ui/socialShareModal.js").then(({ openSocialShareModal }) => {
        openSocialShareModal(payload);
      });
    });
    setupLongPressButton(document.getElementById("locate-button"), {
      onPress: locateCurrentPosition,
      onLongPress: toggleCurrentLocationMarker
    });
    setCurrentLocationMarkerVisible(currentLocationMarkerVisible);
    startClock("clock");
    setupClockDisplayMode();
    completeMapStartup = () => {
      if (!legalConsent.showIfRequired()) startUserServices();
      weatherMap?.setTerrainLayer(terrainLayerSettings);
    };
    // Repeat visits can fetch the selected information while the base map paints.
    if (legalConsent.hasAcceptedLegalConsent()
      && !(activeTab === "earthquake" && earthquakeContentMode === "volcano")) {
      void prefetchTabData(activeTab);
    }
    monitorInitialMapLoad(weatherMap.whenReady());
  }

  return { start, selectTab };
}

function hasFreshKikikuruData(kikikuru, loadedAt) {
  return Boolean(
    kikikuru?.tileUrls &&
    !kikikuru.deferred &&
    !kikikuru.unavailable &&
    Date.now() - loadedAt < KIKIKURU_DATA_TTL_MS
  );
}

function hasFreshWarningDetails(warningData, loadedAt, options = {}) {
  const normalizedAreaCode = String(options.areaCode ?? "").trim();
  const requestedDetailsLoaded = options.includeEarlyWarnings
    ? Boolean(warningData?.earlyDetailsLoaded)
    : Boolean(
        normalizedAreaCode
        && warningData?.statusDetailAreaCodes?.some((areaCode) => String(areaCode) === normalizedAreaCode)
      );
  return requestedDetailsLoaded && loadedAt > 0 && Date.now() - loadedAt < WARNING_DETAILS_TTL_MS;
}

function requestCurrentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, LOCATION_WATCH_OPTIONS);
  });
}

function getPositionCoordinates(position) {
  const longitude = Number(position?.coords?.longitude);
  const latitude = Number(position?.coords?.latitude);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return [longitude, latitude];
}

function getDistanceMeters(from, to) {
  if (!Array.isArray(from) || !Array.isArray(to)) return Number.POSITIVE_INFINITY;
  const [fromLon, fromLat] = from.map(Number);
  const [toLon, toLat] = to.map(Number);
  if (![fromLon, fromLat, toLon, toLat].every(Number.isFinite)) return Number.POSITIVE_INFINITY;

  const earthRadiusMeters = 6371000;
  const toRadians = (value) => value * Math.PI / 180;
  const dLat = toRadians(toLat - fromLat);
  const dLon = toRadians(toLon - fromLon);
  const lat1 = toRadians(fromLat);
  const lat2 = toRadians(toLat);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildCurrentLocationError(error) {
  const code = Number(error?.code);
  if (code === 1) {
    return {
      status: "error",
      message: "位置情報の利用が許可されていません。"
    };
  }
  if (code === 3) {
    return {
      status: "error",
      message: "位置情報の取得がタイムアウトしました。"
    };
  }
  return {
    status: "error",
    message: "現在地を取得できませんでした。"
  };
}

function getLaunchOptions(customization) {
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get("tab");
  return resolveStartup(customization, tabParam);
}

function syncActiveTabToUrl(tabId) {
  if (typeof window === "undefined" || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("tab") === tabId) return;
    url.searchParams.set("tab", tabId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  } catch (error) {
    console.warn("[MeteoScope] tab URL sync failed", error);
  }
}
