import { getEarthquakeHistoryStatus } from "./earthquakeHistoryStatus.js";
import { buildLocalTemperatureButton, updateLocalTemperatureView } from "./localTemperatureView.js";
import { renderMobileWeatherTimelineToolbar, getMobileWeatherFocusSelector } from "./mobileWeatherTimeline.js";
import { setupSatellitePressSlide } from "./satellitePressSlide.js";
import { getHimawariCredit, HIMAWARI_PRODUCTS } from "../jma/himawariSatellite.js";
import { renderLightningLegendSymbol } from "./lightningLegend.js";
import { buildRecentEarthquakeScopeToggle, buildWorldEarthquakesList, getWorldEarthquakeStatusText } from "./panels/worldEarthquakesPanel.js";
import { formatWorldEarthquakeDepth, getWorldEarthquakePlace, WORLD_EARTHQUAKE_MARKER_COLOR, WORLD_EARTHQUAKE_RECENT_COLOR, WORLD_EARTHQUAKE_SELECTED_COLOR } from "../earthquake/worldEarthquakes.js";
import { fitSingleLineText } from "./fitSingleLineText.js";
import { VOLCANO_ALERT_LEVEL_GUIDE, renderVolcanoList } from "./panels/volcanoPanel.js";
import { updateWeatherBulletinsPanel } from "./panels/weatherBulletinsPanel.js";
import { TSUNAMI_INUNDATION_DEPTHS, TSUNAMI_INUNDATION_MAP_URL, TSUNAMI_INUNDATION_SOURCE_URL } from "../map/tsunamiInundationLayer.js";
import { escapeHtmlString as escapeHtml } from "../utils/html.js";
import { updateHistorySelection } from "./historySelection.js";
import { prepareSidebarRowAnchor, prepareSidebarScroll } from "./sidebarScroll.js";
import { EEW_WARNING_AREA_COLOR, isEewWarningArea } from "../eew/eewForecastAreas.js";
import { renderFocalMechanism } from "./focalMechanism.js";
import { renderLongPeriodGroundMotion, renderLongPeriodSummary } from "./longPeriodGroundMotion.js";
import { bindAmedasChartInspection } from "./amedasChartInspection.js";
import { createSegmentDrag, isSegmentButtonActive, shouldCommitCanceledSegmentDrag } from "./segmentedPress.js";
import { AMEDAS_CHART_LAYOUT, AMEDAS_SUMMARY_CHART_LAYOUT, formatAmedasChartDate, getAmedasChartAxis, splitAmedasChartSegments } from "../amedasChart.js";
import {
  AMEDAS_LEVELS_BY_METRIC,
  AMEDAS_METRICS,
  AMEDAS_PRECIPITATION_LEVELS,
  EARTHQUAKE_INTENSITY_LEVELS,
  getAmedasObservationColor,
  getAmedasDisplayLevels,
  getEarthquakeIntensityColor,
  getEarthquakeIntensityTextClass,
  KIKIKURU_LAYER_OPTIONS,
  KIKIKURU_LEVELS
} from "../config.js";
import {
  AMEDAS_PRECIPITATION_PERIODS,
  getAmedasPrecipitationPeriod
} from "../amedasPrecipitationPeriod.js";
import { getDistanceKm } from "../location/distance.js";
import {
  classifyEarthquakeTsunamiComment,
  formatTsunamiArrivalTime,
  formatTsunamiDisplayTime,
  formatTsunamiForecastHeight,
  formatTsunamiObservationHeight,
  formatTsunamiObservedFirstWaveLabel,
  getTsunamiLevelColor,
  getTsunamiLevelLabel,
  getTsunamiLevelRank,
  getTsunamiAreaChangeLabel,
  TSUNAMI_OBSERVATION_COLOR,
  TSUNAMI_OBSERVING_COLOR
} from "../tsunami.js";
import {
  formatEarthquakeDepthText,
  formatEarthquakeHypocenterText,
  formatEarthquakeMagnitude,
  getEarthquakeUnknownText,
  isDistantEarthquakeReport
} from "../earthquakeFormat.js";
import {
  buildEarthquakeObservationRows,
  groupEarthquakeObservationRowsByMunicipality
} from "../earthquakeDetails.js";
import { formatTyphoonSummaryName, NO_TYPHOON_MESSAGE } from "../jma/typhoon.js";
import {
  HYPOCENTER_DISTRIBUTION_DAY_COUNT,
  HYPOCENTER_DISTRIBUTION_DEPTH_OPTIONS,
  HYPOCENTER_DISTRIBUTION_MAGNITUDE_OPTIONS,
  HYPOCENTER_DISTRIBUTION_MAX_RANGE_DAYS,
  HYPOCENTER_DISTRIBUTION_RANGE_TOO_LONG_MESSAGE,
  isHypocenterDistributionRangeWithinLimit
} from "../jma/hypocenterDistribution.js";
import {
  EARTHQUAKE_HISTORY_EARLIEST_DATE,
  EARTHQUAKE_HISTORY_PERIOD_PRESETS,
  EARTHQUAKE_HISTORY_INTENSITY_OPTIONS,
  EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT,
  EARTHQUAKE_HISTORY_MAP_LIMIT,
  canContinueEarthquakeHistory,
  getEarthquakeHistoryPage,
  getEarthquakeHistoryPresetRange,
  EARTHQUAKE_HISTORY_RESULT_LIMIT,
  EARTHQUAKE_HISTORY_SORT_OPTIONS,
  formatHistoricalIntensity,
  getEarthquakeHistoryLatestDate
} from "../jma/earthquakeHistory.js";
import {
  HYPOCENTER_DEPTH_STOPS,
  HYPOCENTER_UNKNOWN_DEPTH_COLOR,
  getHypocenterDepthColor,
  getHypocenterDepthStopPercentage
} from "../map/hypocenterDepthStyle.js";
import { getHypocenterMarkerRadius } from "../domain/hypocenterDistribution.js";
import { buildEarthquakeDistributionAnalysis, buildPlateProfilePath } from "../earthquakeDistributionAnalysis.js";
import { getVolcanoLevelColor, getVolcanoWarningCategory } from "../volcanoLevels.js";
import {
  getAvailableVolcanoAshForecasts,
  getHighestPriorityVolcanoReport
} from "../jma/volcanoXml.js";
import {
  getVolcanoAshfallLegendItems,
  getVolcanoAshForecastLabel,
  VOLCANO_SMALL_CINDERS_STYLE
} from "../volcanoAshfall.js";
import { findLatestRadarObservationIndex } from "../jma/radar.js";
import { getWeatherDistributionLabel } from "../jma/weatherDistribution.js";
import { assignAmedasCompetitionRanks, formatAmedasRankingClock } from "../amedasRanking.js";
import { setSocialSharePayload } from "../socialShareState.js";
import { mergeRiverFloodWarningsIntoGroups } from "../warningRiverMerge.js";
import { getPrefectureNameByCode } from "../jma/warningCore.js";
import {
  formatWarningOutlookTime,
  getWarningOutlookStartDateDisplay,
  getWarningOutlookTimeDisplay,
  splitWarningOutlookRows
} from "../warningOutlookTime.js";
import { getCurrentLanguage, localizeText, localizeVolcanoText } from "./locale.js";
import { buildModalLoadingState } from "./modalLoadingState.js";
import { glassRangeMarkup, syncGlassRangeProgress } from "./glassRange.js";

const tsunamiObservationSortMode = new Map();
const TSUNAMI_OBSERVATION_SORT_MODES = ["area", "height", "time"];
const TSUNAMI_OBSERVATION_SORT_LABELS = { area: "予報区", height: "最大波高", time: "観測時刻" };

function compareTsunamiObservations(left, right, sort) {
  const field = (item, datasetKey, reportKey) => item.dataset?.[datasetKey] ?? item[reportKey] ?? "";
  if (sort === "height") {
    const height = item => {
      const value = Number.parseFloat(String(field(item, "height", "maxHeight")).normalize("NFKC"));
      return Number.isFinite(value) ? value : -1;
    };
    return height(right) - height(left);
  }
  if (sort === "time") {
    return String(field(right, "time", "maxHeightTime"))
      .localeCompare(String(field(left, "time", "maxHeightTime")));
  }
  return String(field(left, "area", "areaName"))
    .localeCompare(String(field(right, "area", "areaName")), "ja");
}

let selectedWarningAreaCode = "";
let selectedWarningRequest = null;
const amedasRankingOrderByMetric = {
  temperature: "top",
  humidity: "top",
  pressure: "top"
};
let revealAmedasChartAfterLoad = false;
let amedasTemperatureRankingView = "current";
let amedasWindRankingView = "current";
let amedasWindRankingKind = "average";
let amedasPressureRankingView = "current";
let activeWarningAreasByCode = new Map();

let activeRiverFloodReportsById = new Map();
let warningAreaSelectionOptions = {};
let mobileRadarDockSliding = false;
let mobileVolcanoAshSliderDragging = false;
let mobileEarthquakeSummaryPage = "earthquake";

function consumeCompatibilityClick(event, isSuppressed, clearSuppression, selector) {
  if (!isSuppressed || event.isTrusted === false || event.detail === 0
    || !(event.target instanceof Element) || !event.target.closest(selector)) return false;
  clearSuppression();
  event.preventDefault();
  event.stopImmediatePropagation();
  return true;
}
let mobileEarthquakeSummarySwipeInitialized = false;
let mobileEarthquakeSummaryCommitTimer = 0;
let mobileTsunamiAreaSelection = null;
let lastWarningDetailsData = null;
let lastWarningDetailsView = "";
let lastWarningDetailsStatus = "";
let lastWarningDetailsAreaCode = "";
let lastWarningDetailsLayer = "";
let activeWarningGroupsByKey = new Map();
let warningGroupKeyByAreaCode = new Map();
let expandedWarningGroupKey = "";

const AMEDAS_RANKING_LIMIT = 100;
const TIDE_RANGE_OPTIONS = [
  [1, "1時間"],
  [6, "6時間"],
  [12, "12時間"],
  [24, "1日"]
];
const TIDE_WARNING_CRITERIA = [
  { type: "level5", label: "レベル5特別警報基準", stationKey: "level5" },
  { type: "level4", label: "レベル4危険警報基準", stationKey: "level4" }
];

const legendsByTab = {
  amedas: [["観測地点", "legend-amedas"]],
  warnings: [
    ["特別警報", "legend-emergency", "var(--warning-map-emergency-background)"],
    ["危険警報", "legend-danger", "var(--warning-map-danger)"],
    ["警報", "legend-warning", "var(--warning-map-warning)"],
    ["注意報", "legend-advisory", "var(--warning-map-advisory)"]
  ],
  typhoon: [
    ["強風域 (15m/s以上)", "legend-typhoon-strong"],
    ["暴風域 (25m/s以上)", "legend-typhoon-storm"],
    ["暴風警戒域", "legend-typhoon-warning-area"],
    ["予報円", "legend-typhoon-forecast-circle"],
    ["予想進路中心線", "legend-typhoon-forecast-route"],
    ["過去の経路", "legend-typhoon-track"],
    ["中心位置", "legend-typhoon-center"]
  ],
  earthquake: [["震源", "legend-earthquake-center"]]
};

export function updateLeftPanel(tab, state = {}, { onRequestLocation, tsunamiInundationVisible = false } = {}) {
  const panelKey = tab.id === "earthquake" && (state.earthquakeContentMode ?? state.data?.earthquakeContentMode) === "volcano"
    ? "volcano" : tab.id;
  const restoreSidebarScroll = prepareSidebarScroll(document.getElementById("sidebar"), panelKey, { loading: state.status === "loading" });
  const amedasMetric = getAmedasMetric(state.amedasMetric ?? state.data?.activeMetric);
  const warningView = state.warningView ?? state.data?.activeWarningView ?? "status";
  const activeKikikuruLayer = state.activeKikikuruLayer ?? state.data?.activeKikikuruLayer ?? KIKIKURU_LAYER_OPTIONS[0]?.id;
  const warningStatus = tab.id === "warnings"
    ? buildWarningStatusPresentation(state, warningView, activeKikikuruLayer)
    : null;
  const modeLabel = tab.id === "warnings"
    ? localizeWarningDisplayText(getWarningViewTitle(warningView))
    : (tab.id === "earthquake" && state.earthquakeContentMode === "volcano"
      ? "火山情報"
      : (tab.id === "radar" && state.weatherChartEnabled
        ? "天気図"
        : (tab.id === "radar" && state.weatherChartSatellite?.enabled
          ? "衛星"
          : (tab.id === "radar" && state.weatherDistributionMode
          ? getWeatherDistributionLabel(state.weatherDistributionMode)
          : (tab.id === "radar" && state.lightningEnabled
          ? "雷"
          : tab.label)))));
  document.querySelector("#sidebar .current-panel")?.classList.toggle("is-amedas", tab.id === "amedas");
  setText("mode-label", modeLabel);
  document.getElementById("mode-label")?.classList.toggle("mode-label-warning", tab.id === "warnings");
  setText("panel-title", buildPanelTitle(tab, state));
  setPanelTitleVisible(false);
  setText("panel-description", buildDescription(tab, state));
  const panelTime = buildTimeText(state);
  setText("panel-time", tab.id === "amedas"
    ? panelTime.replace("更新時刻:", "更新:").replace(/\b\d{4}\//, "")
    : panelTime);
  setPanelTimeVisible(tab.id !== "radar" && tab.id !== "typhoon" && tab.id !== "earthquake");
  renderCurrentLocationCard(warningStatus);
  setWarningSocialSharePayload(tab, state, warningView);
  renderRadarOverlayTabs(tab, state);
  renderKikikuruLayerTabs(tab, warningView, activeKikikuruLayer);
  renderWarningViewTabs(tab, warningView);
  renderAmedasSubTabs(tab, amedasMetric.id);
  renderAmedasPrecipitationPeriods(tab, amedasMetric.id, state.amedasPrecipitationPeriod ?? state.data?.precipitationPeriod);
  renderRadarControls(tab, state);
  renderWeatherChartControls(tab, state.weatherChartEnabled, state.weatherChartStatus, state.weatherChart ?? state.data?.weatherChart, state.weatherChartPlaying, state.weatherChartSatellite ?? state.data?.weatherChartSatellite);
  renderLocationInsights(tab, state.locationInsights, state.myAreas);
  updateWeatherBulletinsPanel(tab.id === "warnings" && warningView === "status", state.currentLocation, onRequestLocation);
  renderWarningDetails(tab, state, warningView);
  renderTyphoonSelector(tab, state);
  renderTyphoonDetails(tab, state);
  renderEarthquakeList(tab, state);
  renderAmedasDailyChart(tab, state, amedasMetric);
  renderAmedasRanking(tab, state, amedasMetric);
  renderMobileContextDock(tab, state, { amedasMetric, warningView, activeKikikuruLayer, warningStatus });
  updateLocalTemperatureView(tab.id === "amedas" && amedasMetric.id === "temperature" ? state.localTemperature : null);
  renderLegend(tab.id, amedasMetric.id, warningView, state.data, tsunamiInundationVisible);
  restoreSidebarScroll();
}

export function setupAmedasSubTabs({ onChange }) {
  setupSegmentedControls(document.getElementById("amedas-sub-tabs"));
  const buttons = [...document.querySelectorAll(".amedas-sub-button")];
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const metricId = button.dataset.amedasMetric;
      buttons.forEach((item) => item.classList.toggle("active", item === button));
      onChange?.(metricId);
    });
  });

  document.getElementById("mobile-context-dock")?.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-mobile-amedas-metric]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    onChange?.(button.dataset.mobileAmedasMetric);
  });
}

export function setupAmedasSummaryControls({ onBack } = {}) {
  const root = document.getElementById("mobile-context-dock");
  root?.addEventListener("click", event => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-amedas-summary-back]")) return;
    event.preventDefault();
    event.stopPropagation();
    onBack?.();
    window.requestAnimationFrame(() => root.querySelector("[data-mobile-amedas-metric].active")?.focus({ preventScroll: true }));
  });
}

export function setupAmedasDailyChartToggle({ onChange } = {}) {
  const root = document.getElementById("amedas-daily-chart");
  if (!root) return;
  let dragState = null;
  let suppressCompatibilityClick = false;

  const resetSlider = (slider) => {
    slider.classList.remove("is-dragging");
    slider.style.setProperty("--amedas-chart-period-drag-x", "0px");
  };
  const renderSliderButton = (slider, button, { sync = true } = {}) => {
    const buttons = [...slider.querySelectorAll("button")];
    const index = Math.max(0, buttons.indexOf(button));
    buttons.forEach((item) => item.classList.toggle("active", item === button));
    if (!sync) return;
    slider.style.setProperty("--amedas-chart-period-index", String(index));
  };

  root?.addEventListener("click", (event) => {
    if (consumeCompatibilityClick(
      event,
      suppressCompatibilityClick,
      () => { suppressCompatibilityClick = false; },
      ".amedas-chart-period-toggle"
    )) return;
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-amedas-chart-day]");
    if (!button) return;
    const dayOffset = Number(button.dataset.amedasChartDay);
    if (dayOffset !== 0 && dayOffset !== 1) return;
    onChange?.(dayOffset);
  });

  root.addEventListener("pointerdown", (event) => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!(event.target instanceof Element)) return;
    suppressCompatibilityClick = false;
    const slider = event.target.closest(".amedas-chart-period-toggle");
    if (!slider || !root.contains(slider)) return;
    const buttons = [...slider.querySelectorAll("button")];
    const activeButton = buttons.find((button) => button.classList.contains("active")) ?? buttons[0];
    const pointerButton = event.target.closest("button");
    const previewButton = pointerButton && slider.contains(pointerButton) ? pointerButton : activeButton;
    if (!activeButton || !previewButton || (previewButton.disabled && previewButton !== activeButton)) return;
    dragState = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      slider,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      committedButton: activeButton,
      previewButton,
      gesture: createSegmentDrag(buttons, previewButton, event.clientX),
      moved: false
    };
    if (previewButton !== activeButton) renderSliderButton(slider, previewButton);
    event.stopPropagation();
  });

  root.addEventListener("pointermove", (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    dragState.lastX = event.clientX;
    dragState.lastY = event.clientY;
    const delta = event.clientX - dragState.startX;
    if (!dragState.moved && Math.abs(delta) > 6) {
      dragState.moved = true;
      dragState.slider.classList.add("is-dragging");
      if (dragState.pointerType !== "touch") {
        dragState.slider.setPointerCapture?.(event.pointerId);
      }
    }
    if (!dragState.moved) return;
    event.preventDefault();
    event.stopPropagation();
    const offset = dragState.gesture.offsetAt(event.clientX);
    dragState.slider.style.setProperty("--amedas-chart-period-drag-x", `${offset}px`);
  });

  const finishDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const state = dragState;
    const { slider, moved, lastX } = state;
    dragState = null;
    const isCommit = event.type === "pointerup" || shouldCommitCanceledSegmentDrag(event.type, state);
    let targetButton = isCommit ? state.previewButton : null;
    if (isCommit && moved) {
      const releaseX = event.type === "pointercancel" || !Number.isFinite(event.clientX) ? lastX : event.clientX;
      slider.style.setProperty("--amedas-chart-period-drag-x", `${state.gesture.offsetAt(releaseX)}px`);
      targetButton = state.gesture.buttonAt(releaseX);
    }
    if (slider.hasPointerCapture?.(event.pointerId)) {
      slider.releasePointerCapture(event.pointerId);
    }
    if (isCommit && targetButton && !targetButton.disabled) {
      // Keep the in-flight glass position until the next frame. Resetting the
      // offset in this event makes a reverse slide flash before it settles.
      if (targetButton !== state.previewButton) renderSliderButton(slider, targetButton, { sync: false });
      targetButton.click();
      slider.classList.remove("is-dragging");
      window.requestAnimationFrame(() => {
        renderSliderButton(slider, targetButton);
        resetSlider(slider);
      });
      // Suppress only the browser's compatibility click, never a later tap.
      suppressCompatibilityClick = true;
    } else {
      renderSliderButton(slider, state.committedButton, { sync: false });
      slider.classList.remove("is-dragging");
      window.requestAnimationFrame(() => {
        renderSliderButton(slider, state.committedButton);
        resetSlider(slider);
      });
    }
  };

  root.addEventListener("pointerup", finishDrag);
  root.addEventListener("pointercancel", finishDrag);
  root.addEventListener("lostpointercapture", finishDrag);
  const cancelActiveDrag = () => {
    if (!dragState) return;
    const state = dragState;
    dragState = null;
    resetSlider(state.slider);
    renderSliderButton(state.slider, state.committedButton);
  };
  window.addEventListener("blur", cancelActiveDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelActiveDrag();
  });
}

export function setupAmedasRankingToggle({ onChange, onSelectStation } = {}) {
  const root = document.getElementById("amedas-ranking");
  if (!root) return;
  let dragState = null;
  let suppressCompatibilityClick = false;

  const getSliderButtons = (slider) => [...slider.querySelectorAll("button")];
  const resetRankingSlider = (slider) => {
    slider.classList.remove("is-dragging");
    slider.style.setProperty("--ranking-drag-x", "0px");
  };
  const renderRankingSliderButton = (slider, button, { sync = true } = {}) => {
    const buttons = getSliderButtons(slider);
    const index = Math.max(0, buttons.indexOf(button));
    buttons.forEach((item) => item.classList.toggle("active", item === button));
    if (!sync) return;
    slider.style.setProperty("--ranking-index-offset", `${index * 100}%`);
    slider.style.setProperty("--ranking-gap-offset", `${index * 3}px`);
  };

  root.addEventListener("click", (event) => {
    if (consumeCompatibilityClick(
      event,
      suppressCompatibilityClick,
      () => { suppressCompatibilityClick = false; },
      ".amedas-ranking-slider"
    )) return;
    if (!(event.target instanceof Element)) return;
    const temperaturePeriodButton = event.target.closest("[data-amedas-temperature-ranking-period]");
    if (temperaturePeriodButton) {
      const period = temperaturePeriodButton.dataset.amedasTemperatureRankingPeriod;
      if (period !== "current" && period !== "daily") return;
      amedasTemperatureRankingView = period === "current" ? "current" : "maximum";
      onChange?.();
      return;
    }
    const viewButton = event.target.closest("[data-amedas-ranking-view]");
    if (viewButton) {
      const view = viewButton.dataset.amedasRankingView;
      if (!new Set(["current", "maximum", "minimum"]).has(view)) return;
      amedasTemperatureRankingView = view;
      onChange?.();
      return;
    }
    const windViewButton = event.target.closest("[data-amedas-wind-ranking-view]");
    if (windViewButton) {
      const view = windViewButton.dataset.amedasWindRankingView;
      if (view !== "current" && view !== "daily") return;
      amedasWindRankingView = view;
      if (view === "current") amedasWindRankingKind = "average";
      onChange?.();
      return;
    }
    const windKindButton = event.target.closest("[data-amedas-wind-ranking-kind]");
    if (windKindButton) {
      const kind = windKindButton.dataset.amedasWindRankingKind;
      if (kind !== "average" && kind !== "gust") return;
      if (kind === "gust" && amedasWindRankingView === "current") return;
      amedasWindRankingKind = kind;
      onChange?.();
      return;
    }
    const pressurePeriodButton = event.target.closest("[data-amedas-pressure-ranking-period]");
    if (pressurePeriodButton) {
      const period = pressurePeriodButton.dataset.amedasPressureRankingPeriod;
      if (period !== "current" && period !== "daily") return;
      amedasPressureRankingView = period;
      onChange?.();
      return;
    }
    const button = event.target.closest("[data-amedas-ranking-order]");
    if (button) {
      const order = button.dataset.amedasRankingOrder;
      if (order !== "top" && order !== "bottom") return;
      const metricId = button.dataset.amedasRankingOrderMetric ?? "temperature";
      if (Object.hasOwn(amedasRankingOrderByMetric, metricId)) {
        amedasRankingOrderByMetric[metricId] = order;
      }
      onChange?.();
      return;
    }

    const stationButton = event.target.closest("[data-amedas-station-id]");
    if (!stationButton) return;
    revealAmedasChartAfterLoad = true;
    onSelectStation?.(stationButton.dataset.amedasStationId);
  });

  root.addEventListener("pointerdown", (event) => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!(event.target instanceof Element)) return;
    suppressCompatibilityClick = false;
    const slider = event.target.closest(".amedas-ranking-slider");
    if (!slider || !root.contains(slider)) return;
    const buttons = getSliderButtons(slider);
    const activeButton = buttons.find((button) => button.classList.contains("active")) ?? buttons[0];
    const pointerButton = event.target.closest("button");
    const previewButton = pointerButton && slider.contains(pointerButton) ? pointerButton : activeButton;
    if (!activeButton || !previewButton || (previewButton.disabled && previewButton !== activeButton)) return;
    dragState = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      slider,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      committedButton: activeButton,
      previewButton,
      gesture: createSegmentDrag(buttons, previewButton, event.clientX)
    };
    if (previewButton !== activeButton) renderRankingSliderButton(slider, previewButton);
  });

  root.addEventListener("pointermove", (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    dragState.lastX = event.clientX;
    dragState.lastY = event.clientY;
    const delta = event.clientX - dragState.startX;
    if (!dragState.moved && Math.abs(delta) > 6) {
      dragState.moved = true;
      dragState.slider.classList.add("is-dragging");
      if (dragState.pointerType !== "touch") {
        dragState.slider.setPointerCapture?.(event.pointerId);
      }
    }
    if (!dragState.moved) return;
    event.preventDefault();
    dragState.slider.style.setProperty("--ranking-drag-x", `${dragState.gesture.offsetAt(event.clientX)}px`);
  });

  const finishRankingSliderDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const state = dragState;
    const { slider, moved } = state;
    dragState = null;
    const releaseX = event.type === "pointercancel" || !Number.isFinite(event.clientX) ? state.lastX : event.clientX;
    const isCommit = event.type === "pointerup" || shouldCommitCanceledSegmentDrag(event.type, state);
    if (moved && isCommit) {
      slider.style.setProperty("--ranking-drag-x", `${state.gesture.offsetAt(releaseX)}px`);
    }
    const targetButton = isCommit ? (moved ? state.gesture.buttonAt(releaseX) : state.previewButton) : null;
    if (slider.hasPointerCapture?.(event.pointerId)) {
      slider.releasePointerCapture(event.pointerId);
    }
    if (targetButton && !targetButton.disabled) {
      // Keep the in-flight glass position through this frame so reverse
      // slides settle exactly like the persistent bottom tab slider.
      if (targetButton !== state.previewButton) renderRankingSliderButton(slider, targetButton, { sync: false });
      targetButton.click();
      slider.classList.remove("is-dragging");
      window.requestAnimationFrame(() => {
        renderRankingSliderButton(slider, targetButton);
        resetRankingSlider(slider);
      });
      // Suppress only the browser's compatibility click, never a later tap.
      suppressCompatibilityClick = true;
    } else {
      renderRankingSliderButton(slider, state.committedButton, { sync: false });
      slider.classList.remove("is-dragging");
      window.requestAnimationFrame(() => {
        renderRankingSliderButton(slider, state.committedButton);
        resetRankingSlider(slider);
      });
    }
  };

  root.addEventListener("pointerup", finishRankingSliderDrag);
  root.addEventListener("pointercancel", finishRankingSliderDrag);
  root.addEventListener("lostpointercapture", finishRankingSliderDrag);
  const cancelActiveDrag = () => {
    if (!dragState) return;
    const state = dragState;
    dragState = null;
    resetRankingSlider(state.slider);
    renderRankingSliderButton(state.slider, state.committedButton);
  };
  window.addEventListener("blur", cancelActiveDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelActiveDrag();
  });
}

export function setupSegmentedControls(root) {
  if (!root || root.dataset.segmentedControlsReady === "true") return;
  root.dataset.segmentedControlsReady = "true";
  let dragState = null;
  let pendingFrame = 0;
  let pendingOffset = 0;
  // The dock can be synchronously rebuilt by a segment's click handler. Keep
  // the compatibility-click guard tied to the original pressed button rather
  // than a boolean, so a detached old dock can never swallow the next gesture.
  let suppressedCompatibilitySource = null;

  const getButtons = (segment) => [...segment.querySelectorAll("button")];
  const captureButtonPresentation = (segment) => getButtons(segment).map((button) => ({
    button,
    active: button.classList.contains("active"),
    ariaPressed: button.getAttribute("aria-pressed"),
    ariaSelected: button.getAttribute("aria-selected")
  }));
  const setDragOffset = (segment, offset) => {
    segment.style.setProperty("--mobile-dock-drag-x", `${offset}px`);
  };
  const renderPreview = (segment, button, { sync = true } = {}) => {
    if (!button) return;
    getButtons(segment).forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("active", isActive);
      if (item.hasAttribute("aria-pressed")) item.setAttribute("aria-pressed", String(isActive));
      if (item.hasAttribute("aria-selected")) item.setAttribute("aria-selected", String(isActive));
    });
    if (sync) syncMobileDockSegmentIndicator(segment);
  };
  const restoreCommittedButton = (state, { sync = true } = {}) => {
    if (!state?.buttonPresentation) return;
    state.buttonPresentation.forEach(({ button, active, ariaPressed, ariaSelected }) => {
      button.classList.toggle("active", active);
      if (ariaPressed === null) button.removeAttribute("aria-pressed");
      else button.setAttribute("aria-pressed", ariaPressed);
      if (ariaSelected === null) button.removeAttribute("aria-selected");
      else button.setAttribute("aria-selected", ariaSelected);
    });
    if (sync) syncMobileDockSegmentIndicator(state.segment);
  };
  const clearDragPresentation = (segment, { resetOffset = true } = {}) => {
    if (!segment) return;
    segment.classList.remove("is-dragging");
    if (resetOffset) setDragOffset(segment, 0);
  };

  root.addEventListener("click", (event) => {
    if (!suppressedCompatibilitySource || event.isTrusted === false || event.detail === 0) return;
    if (!(event.target instanceof Element)) return;
    const sourceButton = event.target.closest(".mobile-dock-segmented button");
    if (sourceButton !== suppressedCompatibilitySource) return;
    suppressedCompatibilitySource = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  root.addEventListener("pointerdown", (event) => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!(event.target instanceof Element)) return;
    // Mirror the bottom tab slider: a new gesture clears only the previous
    // gesture's compatibility click, never a later intentional tap.
    suppressedCompatibilitySource = null;
    const segment = event.target.closest(".mobile-dock-segmented");
    if (!segment || !root.contains(segment)) return;
    const buttons = getButtons(segment);
    const activeButton = buttons.find(isSegmentButtonActive) ?? buttons[0];
    if (!activeButton) return;
    syncMobileDockSegmentIndicator(segment);
    const pointerButton = event.target.closest("button");
    const previewButton = pointerButton && segment.contains(pointerButton) ? pointerButton : activeButton;
    if (previewButton.disabled && previewButton !== activeButton) return;
    dragState = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      segment,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      committedButton: activeButton,
      previewButton,
      sourceButton: pointerButton && segment.contains(pointerButton) ? pointerButton : null,
      buttonPresentation: captureButtonPresentation(segment),
      gesture: createSegmentDrag(buttons, previewButton, event.clientX),
      moved: false
    };
    if (previewButton !== activeButton) renderPreview(segment, previewButton);
  });

  root.addEventListener("pointermove", (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    dragState.lastX = event.clientX;
    dragState.lastY = event.clientY;
    const delta = event.clientX - dragState.startX;
    if (!dragState.moved && Math.abs(delta) > 6) {
      dragState.moved = true;
      dragState.segment.classList.add("is-dragging");
      if (dragState.pointerType !== "touch") {
        dragState.segment.setPointerCapture?.(event.pointerId);
      }
    }
    if (!dragState.moved) return;
    event.preventDefault();
    const segment = dragState.segment;
    pendingOffset = dragState.gesture.offsetAt(event.clientX);
    if (pendingFrame) return;
    pendingFrame = window.requestAnimationFrame(() => {
      setDragOffset(segment, pendingOffset);
      pendingFrame = 0;
    });
  });

  const finishDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const state = dragState;
    const { segment, moved } = state;
    if (pendingFrame) {
      window.cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      setDragOffset(segment, pendingOffset);
    }
    dragState = null;
    const releaseX = event.type === "pointercancel" || !Number.isFinite(event.clientX) ? state.lastX : event.clientX;
    const isCommit = event.type === "pointerup"
      || shouldCommitCanceledSegmentDrag(event.type, state, "x", releaseX, state.lastY);
    if (isCommit && moved) setDragOffset(segment, state.gesture.offsetAt(releaseX));
    const targetButton = isCommit ? (moved ? state.gesture.buttonAt(releaseX) : state.previewButton) : null;
    // Ignore the native click for the pressed button, including after a drag back to a disabled selection.
    if (isCommit) suppressedCompatibilitySource = state.sourceButton;
    if (segment.hasPointerCapture?.(event.pointerId)) {
      segment.releasePointerCapture(event.pointerId);
    }
    if (targetButton && (!targetButton.disabled || targetButton === state.committedButton)) {
      // Like the bottom tab slider, keep the in-flight glass position through
      // this frame, then settle the base indicator on the committed button.
      if (targetButton !== state.previewButton) renderPreview(segment, targetButton, { sync: false });
      // Existing per-panel handlers own application state. The currently
      // active segment is disabled, so there is nothing to commit when the
      // gesture returns to it; still keep the compatibility-click guard above.
      if (!targetButton.disabled) targetButton.click();
      clearDragPresentation(segment, { resetOffset: false });
    } else {
      restoreCommittedButton(state, { sync: false });
      clearDragPresentation(segment, { resetOffset: false });
    }
    window.requestAnimationFrame(() => syncMobileDockSegmentIndicators(root));
  };

  root.addEventListener("pointerup", finishDrag);
  root.addEventListener("pointercancel", finishDrag);
  root.addEventListener("lostpointercapture", finishDrag);
  window.addEventListener("blur", () => {
    if (!dragState) return;
    const state = dragState;
    dragState = null;
    restoreCommittedButton(state);
    clearDragPresentation(state.segment);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !dragState) return;
    const state = dragState;
    dragState = null;
    restoreCommittedButton(state);
    clearDragPresentation(state.segment);
  });
  window.addEventListener("resize", () => window.requestAnimationFrame(() => {
    syncMobileDockSegmentIndicators(root);
    fitWorldEarthquakeHeadline(root);
  }));
  syncMobileDockSegmentIndicators(root);
}

export function setupMobileDockSegmentedControls() {
  setupSegmentedControls(document.getElementById("mobile-context-dock"));
}
export function setupAmedasPrecipitationPeriods({ onChange } = {}) {
  setupSegmentedControls(document.getElementById("amedas-precipitation-periods"));
  const handlePeriodClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-amedas-precipitation-period]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    onChange?.(button.dataset.amedasPrecipitationPeriod);
  };

  document.getElementById("amedas-precipitation-periods")?.addEventListener("click", handlePeriodClick);
  document.getElementById("mobile-context-dock")?.addEventListener("click", handlePeriodClick);
}

export function setupMobileEarthquakeSummarySwipe({ onChange, onEewSelect } = {}) {
  if (mobileEarthquakeSummarySwipeInitialized) return;
  const root = document.getElementById("mobile-context-dock");
  if (!root) return;
  mobileEarthquakeSummarySwipeInitialized = true;
  const pages = ["earthquake", "tsunami", "tide"];
  const selectPage = (page) => {
    if (!pages.includes(page)) return;
    const changed = mobileEarthquakeSummaryPage !== page;
    mobileEarthquakeSummaryPage = page;
    applyMobileEarthquakeSummaryPage(root);
    if (!changed) return;
    window.clearTimeout(mobileEarthquakeSummaryCommitTimer);
    mobileEarthquakeSummaryCommitTimer = window.setTimeout(() => {
      mobileEarthquakeSummaryCommitTimer = 0;
      if (mobileEarthquakeSummaryPage === page) onChange?.(page);
    }, 380);
  };

  root.addEventListener("mobile-dock-horizontal-swipe", (event) => {
    if (!(event instanceof CustomEvent) || root.dataset.tab !== "earthquake") return;
    if (!root.querySelector(".mobile-dock-earthquake-summary-track")) return;
    const deltaX = Number(event.detail?.deltaX) || 0;
    const velocityX = Number(event.detail?.velocityX) || 0;
    if (Math.abs(deltaX) < 36 && Math.abs(velocityX) < 0.35) {
      applyMobileEarthquakeSummaryPage(root);
      return;
    }
    const currentIndex = Math.max(0, pages.indexOf(mobileEarthquakeSummaryPage));
    const directionSource = Math.abs(velocityX) >= 0.35 ? velocityX : deltaX;
    const direction = directionSource < 0 ? 1 : -1;
    selectPage(pages[Math.max(0, Math.min(pages.length - 1, currentIndex + direction))]);
  });

  root.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || root.dataset.tab !== "earthquake") return;
    const eewButton = event.target.closest("[data-eew-summary-next-id]");
    if (eewButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      onEewSelect?.(eewButton.dataset.eewSummaryNextId);
      return;
    }
    const areaButton = event.target.closest("[data-mobile-tsunami-area-step]");
    if (areaButton) {
      event.stopImmediatePropagation();
      stepMobileTsunamiSummaryArea(areaButton);
      return;
    }
    const pageButton = event.target.closest("[data-mobile-earthquake-summary-target]");
    if (!pageButton) return;
    const targetPage = pageButton.dataset.mobileEarthquakeSummaryTarget;
    if (!pages.includes(targetPage)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    selectPage(targetPage);
  });

  root.addEventListener("keydown", (event) => {
    if (root.dataset.tab !== "earthquake" || !root.querySelector(".mobile-dock-earthquake-summary-track")) return;
    if (event.target instanceof Element && event.target.closest("[data-mobile-dock-control]")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const currentIndex = Math.max(0, pages.indexOf(mobileEarthquakeSummaryPage));
    const direction = event.key === "ArrowRight" ? 1 : -1;
    selectPage(pages[Math.max(0, Math.min(pages.length - 1, currentIndex + direction))]);
  });

  window.addEventListener("tide-station-select", () => {
    selectPage("tide");
  });
}

export function showMobileEarthquakeSummaryPage(page = "earthquake") {
  if (!["earthquake", "tsunami", "tide"].includes(page)) return;
  mobileEarthquakeSummaryPage = page;
  applyMobileEarthquakeSummaryPage(document.getElementById("mobile-context-dock"), { animate: false });
}

export function setupTideObservationControls({ onRangeChange, onClose } = {}) {
  ["mobile-context-dock", "earthquake-list"].forEach((rootId) => {
    const root = document.getElementById(rootId);
    if (!root) return;
    root.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const rangeButton = event.target.closest("[data-tide-range-hours]");
      if (rangeButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        onRangeChange?.(Number(rangeButton.dataset.tideRangeHours));
        return;
      }
      const closeButton = event.target.closest("[data-tide-observation-close]");
      if (!closeButton) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose?.();
    });
  });
}

export function setupKikikuruLayerToggles({ onChange }) {
  const handleClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-kikikuru-layer]");
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    onChange?.(button.dataset.kikikuruLayer);
  };

  const warningViewTabs = document.getElementById("warning-view-tabs");
  const warningDetailList = document.getElementById("warning-detail-list");
  const warningPanelHeading = warningViewTabs?.parentElement;
  setupSegmentedControls(warningViewTabs);
  setupSegmentedControls(warningDetailList);
  document.getElementById("kikikuru-layer-tabs")?.addEventListener("click", handleClick);
  warningViewTabs?.addEventListener("click", handleClick);
  warningDetailList?.addEventListener("click", handleClick);
  warningPanelHeading?.addEventListener("click", handleClick);
  document.getElementById("mobile-context-dock")?.addEventListener("click", handleClick);
}
export function setupRadarControls({ onSeek, onStep, onTogglePlay, onGoLatest }) {
  document.getElementById("radar-prev")?.addEventListener("click", () => onStep?.(-1));
  document.getElementById("radar-next")?.addEventListener("click", () => onStep?.(1));
  document.getElementById("radar-play")?.addEventListener("click", () => onTogglePlay?.());
  document.getElementById("radar-now")?.addEventListener("click", () => onGoLatest?.());

  const detailRoot = document.getElementById("radar-time-controls");
  const mobileDock = document.getElementById("mobile-context-dock");
  const sliderRoots = [detailRoot, mobileDock].filter(Boolean);
  const isRadarSlider = (slider) => (
    slider?.id === "radar-time-slider"
    || slider?.matches?.("[data-mobile-radar-slider]")
    || slider?.matches?.("[data-mobile-lightning-slider]")
    || slider?.matches?.("[data-mobile-weather-distribution-slider]")
  );
  const preventTimelineSelection = (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".weather-time-timeline")) event.preventDefault();
  };
  let activeSlider = null;
  let activeSliderValue = null;
  let activeSliderStartX = null;
  let activeSliderStartValue = null;
  let activeSliderMoved = false;
  const isMobileRadarSlider = (slider) => slider?.matches?.(
    "[data-mobile-radar-slider], [data-mobile-lightning-slider], [data-mobile-weather-distribution-slider]"
  );
  const updateRadarSliderPresentation = (slider, value) => {
    if (!isMobileRadarSlider(slider)) return;
    updateMobileRadarSliderProgress(slider);
    updateMobileWeatherDate(slider, value);
  };
  const previewSlider = (slider, clientX) => {
    const previousValue = activeSliderValue;
    const value = updateSliderFromTimelineDrag(
      slider,
      activeSliderStartX,
      activeSliderStartValue,
      clientX,
    );
    if (!Number.isFinite(value)) return null;
    updateRadarSliderPresentation(slider, value);
    activeSliderValue = value;
    if (value !== previousValue) onSeek?.(value);
    updateWeatherTimelineDragPosition(
      slider,
      activeSliderStartX,
      activeSliderStartValue,
      clientX,
    );
    return value;
  };

  const handlePointerDown = (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (!isRadarSlider(event.target)) return;
    if (event.target.disabled) return;
    activeSlider = event.target;
    activeSliderValue = Number(activeSlider.value) || 0;
    activeSliderStartX = event.clientX;
    activeSliderStartValue = activeSliderValue;
    activeSliderMoved = false;
    if (isMobileRadarSlider(activeSlider)) mobileRadarDockSliding = true;
    event.preventDefault();
    event.stopPropagation();
    activeSlider.setPointerCapture?.(event.pointerId);
    beginWeatherTimelineDrag(activeSlider);
  };

  const handlePointerMove = (event) => {
    if (!activeSlider) return;
    if (Math.abs(event.clientX - activeSliderStartX) < 6 && !activeSliderMoved) return;
    activeSliderMoved = true;
    event.preventDefault();
    event.stopPropagation();
    previewSlider(activeSlider, event.clientX);
  };

  const finishSlider = (event, { updateFromPointer = true } = {}) => {
    if (!activeSlider) return;
    event.preventDefault();
    event.stopPropagation();
    if (updateFromPointer && !activeSliderMoved && isMobileRadarSlider(activeSlider)) {
      const value = selectWeatherTimelineFrameAtPointer(activeSlider, event.clientX, activeSliderStartValue);
      if (Number.isFinite(value)) { activeSliderValue = value; updateRadarSliderPresentation(activeSlider, value); }
    } else if (updateFromPointer) previewSlider(activeSlider, event.clientX);
    const finishedSlider = activeSlider;
    const value = activeSliderValue;
    finishWeatherTimelineDrag(finishedSlider, value);
    finishedSlider.releasePointerCapture?.(event.pointerId);
    if (isMobileRadarSlider(finishedSlider)) mobileRadarDockSliding = false;
    activeSlider = null;
    activeSliderValue = null;
    activeSliderStartX = null;
    activeSliderStartValue = null;
    if (Number.isFinite(value)) onSeek?.(value);
  };

  const handleInput = (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (!isRadarSlider(event.target)) return;
    const value = Number(event.target.value);
    updateRadarSliderPresentation(event.target, value);
    if (event.target !== activeSlider) onSeek?.(value);
  };

  sliderRoots.forEach((root) => {
    root.addEventListener("selectstart", preventTimelineSelection);
    root.addEventListener("dragstart", preventTimelineSelection);
    root.addEventListener("pointerdown", handlePointerDown);
    root.addEventListener("pointermove", handlePointerMove);
    root.addEventListener("pointerup", finishSlider);
    root.addEventListener("pointercancel", (event) => finishSlider(event, { updateFromPointer: false }));
    root.addEventListener("input", handleInput);
  });
}

export function setupMobileWeatherTimelineControls({ onStep, onTogglePlay, onGoLatest }) {
  const root = document.getElementById("mobile-context-dock");
  if (!root) return;
  root.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-mobile-weather-action]");
    if (!button || button.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    const action = button.dataset.mobileWeatherAction;
    if (action === "prev") onStep?.(-1);
    else if (action === "next") onStep?.(1);
    else if (action === "play") onTogglePlay?.();
    else if (action === "latest") onGoLatest?.();
  });
}

export function setupRadarOverlayToggle({ onChange, onSatelliteProductNext, onSatelliteProductChange, onSatelliteAreaChange }) {
  const handleClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-radar-overlay]");
    const nextSatelliteProduct = event.target.closest("[data-satellite-product-next]");
    const nextSatelliteArea = event.target.closest("[data-satellite-area-next]");
    if (!button && !nextSatelliteProduct && !nextSatelliteArea) return;
    event.stopPropagation();
    if (nextSatelliteProduct) {
      onSatelliteProductNext?.();
      return;
    }
    if (nextSatelliteArea) {
      onSatelliteAreaChange?.(nextSatelliteArea.dataset.satelliteAreaNext);
      return;
    }
    if (!button.disabled) onChange?.(button.dataset.radarOverlay);
  };

  const detailTabs = document.getElementById("radar-overlay-tabs");
  setupSegmentedControls(detailTabs);
  detailTabs?.addEventListener("click", handleClick);
  const mobileDock = document.getElementById("mobile-context-dock");
  mobileDock?.addEventListener("click", handleClick);
  setupSatellitePressSlide(mobileDock, { onProduct: onSatelliteProductChange, onArea: onSatelliteAreaChange });
}
export function setupWeatherChartControls({
  onSeek, onPreview, onStep, onGoLatest, onTogglePlay,
  onSatelliteSeek, onSatellitePreview, onSatelliteStep, onSatelliteGoLatest, onSatelliteTogglePlay, onSatelliteLayerChange
}) {
  const root = document.getElementById("weather-chart-controls");
  if (!root) return;

  const mobileDock = document.getElementById("mobile-context-dock");
  const sliderRoots = [root, mobileDock].filter(Boolean);
  let draggingSlider = null;
  let draggingSliderStartX = null;
  let draggingSliderStartValue = null;
  let draggingSliderValue = null;
  let previewedSliderValue = null;
  let draggingSliderMoved = false;
  const isSatelliteSlider = (slider) => slider?.matches?.("[data-mobile-weather-satellite-slider], [data-weather-satellite-slider]");
  const isWeatherChartSlider = (slider) => slider?.id === "weather-chart-time-slider" || slider?.matches?.("[data-mobile-weather-chart-slider]") || isSatelliteSlider(slider);
  const commitSlider = (slider) => {
    if (!isWeatherChartSlider(slider)) return;
    if (isSatelliteSlider(slider)) onSatelliteSeek?.(Number(slider.value));
    else onSeek?.(Number(slider.value));
  };
  const previewSlider = (slider) => {
    if (!isWeatherChartSlider(slider)) return;
    const value = Number(slider.value);
    if (previewedSliderValue === value) return;
    previewedSliderValue = value;
    if (slider.matches?.("[data-mobile-weather-chart-slider], [data-mobile-weather-satellite-slider]")) updateMobileWeatherChartSliderPreview(slider);
    else updateWeatherChartSliderPreview(slider);
    if (isSatelliteSlider(slider)) onSatellitePreview?.(value);
    else onPreview?.(value);
  };

  const handlePointerDown = (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (!isWeatherChartSlider(event.target)) return;
    if (event.target.disabled) return;
    draggingSlider = event.target;
    draggingSliderStartX = event.clientX;
    draggingSliderStartValue = Number(event.target.value) || 0;
    draggingSliderValue = draggingSliderStartValue;
    previewedSliderValue = null;
    draggingSliderMoved = false;
    if (event.target.matches("[data-mobile-weather-chart-slider]") || isSatelliteSlider(event.target)) mobileRadarDockSliding = true;
    beginWeatherTimelineDrag(event.target);
    previewSlider(event.target);
    event.preventDefault();
    event.stopPropagation();
    event.target.setPointerCapture?.(event.pointerId);
  };

  const handleInput = (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (!isWeatherChartSlider(event.target)) return;
    // The invisible range input may still emit an input event while a pointer
    // drag is in progress. The drag owns the value in that case; otherwise a
    // native range update can briefly overwrite the timeline position.
    if (draggingSlider === event.target) return;
    previewSlider(event.target);
    if (draggingSlider !== event.target) commitSlider(event.target);
  };

  const handlePointerMove = (event) => {
    if (!draggingSlider) return;
    if (Math.abs(event.clientX - draggingSliderStartX) < 6 && !draggingSliderMoved) return;
    draggingSliderMoved = true;
    const nextValue = updateSliderFromTimelineDrag(
      draggingSlider,
      draggingSliderStartX,
      draggingSliderStartValue,
      event.clientX,
    );
    if (nextValue === null) return;
    draggingSliderValue = nextValue;
    previewSlider(draggingSlider);
    updateWeatherTimelineDragPosition(
      draggingSlider,
      draggingSliderStartX,
      draggingSliderStartValue,
      event.clientX,
    );
    event.preventDefault();
    event.stopPropagation();
  };

  const handlePointerUp = (event) => {
    if (!draggingSlider) return;
    const finishedSlider = draggingSlider;
    if (!draggingSliderMoved) {
      const nextValue = finishedSlider.closest("#mobile-context-dock")
        ? selectWeatherTimelineFrameAtPointer(finishedSlider, event.clientX, draggingSliderStartValue)
        : updateSliderFromTimelineDrag(
        finishedSlider,
        draggingSliderStartX,
        draggingSliderStartValue,
        event.clientX,
      );
      if (nextValue !== null) draggingSliderValue = nextValue;
      previewSlider(finishedSlider);
    }
    const committedValue = Number.isFinite(draggingSliderValue)
      ? draggingSliderValue
      : Number(finishedSlider.value);
    finishedSlider.value = String(committedValue);
    finishWeatherTimelineDrag(finishedSlider, committedValue);
    finishedSlider.releasePointerCapture?.(event.pointerId);
    if (finishedSlider?.matches?.("[data-mobile-weather-chart-slider]") || isSatelliteSlider(finishedSlider)) mobileRadarDockSliding = false;
    draggingSlider = null;
    draggingSliderStartX = null;
    draggingSliderStartValue = null;
    draggingSliderValue = null;
    previewedSliderValue = null;
    draggingSliderMoved = false;
    commitSlider(finishedSlider);
    event.preventDefault();
    event.stopPropagation();
  };

  const handlePointerCancel = (event) => {
    if (!draggingSlider) return;
    const cancelledSlider = draggingSlider;
    const committedValue = Number.isFinite(draggingSliderValue)
      ? draggingSliderValue
      : Number(cancelledSlider?.value);
    cancelledSlider.value = String(committedValue);
    finishWeatherTimelineDrag(cancelledSlider, committedValue);
    cancelledSlider.releasePointerCapture?.(event.pointerId);
    if (cancelledSlider?.matches?.("[data-mobile-weather-chart-slider]") || isSatelliteSlider(cancelledSlider)) mobileRadarDockSliding = false;
    draggingSlider = null;
    draggingSliderStartX = null;
    draggingSliderStartValue = null;
    draggingSliderValue = null;
    previewedSliderValue = null;
    draggingSliderMoved = false;
    commitSlider(cancelledSlider);
    event.preventDefault();
    event.stopPropagation();
  };

  sliderRoots.forEach((element) => {
    element.addEventListener("pointerdown", handlePointerDown);
    element.addEventListener("input", handleInput);
    element.addEventListener("pointermove", handlePointerMove);
    element.addEventListener("pointerup", handlePointerUp);
    element.addEventListener("pointercancel", handlePointerCancel);
  });

  const handleClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const satelliteLayer = event.target.closest("[data-satellite-layer]");
    if (satelliteLayer) {
      onSatelliteLayerChange?.(satelliteLayer.dataset.satelliteLayer);
      return;
    }
    const button = event.target.closest("[data-weather-chart-action], [data-weather-satellite-action]");
    if (!button || button.disabled) return;
    const satellite = Boolean(button.dataset.weatherSatelliteAction);
    const action = satellite ? button.dataset.weatherSatelliteAction : button.dataset.weatherChartAction;
    if (action === "prev") (satellite ? onSatelliteStep : onStep)?.(-1);
    if (action === "next") (satellite ? onSatelliteStep : onStep)?.(1);
    if (action === "latest") (satellite ? onSatelliteGoLatest : onGoLatest)?.();
    if (action === "play") (satellite ? onSatelliteTogglePlay : onTogglePlay)?.();
  };
  root.addEventListener("click", handleClick);
  mobileDock?.addEventListener("click", handleClick);
}
export function setupTyphoonSelector({ onChange }) {
  const handleClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-typhoon-id]");
    if (!button) return;
    event.stopPropagation();
    onChange?.(button.dataset.typhoonId);
  };

  document.getElementById("typhoon-selector")?.addEventListener("click", handleClick);
  document.getElementById("mobile-context-dock")?.addEventListener("click", handleClick);
}

export function setupEarthquakeSelector({
  onChange,
  onRecentScopeChange,
  onWorldEarthquakeSelect,
  onWorldEarthquakesRetry,
  onEewSelect,
  onHistoryLoadMore,
  onVolcanoClear,
  onVolcanoBulletinSelect,
  onVolcanoBulletinBack,
  onVolcanoAshForecastChange,
  onViewChange,
  onArchiveFilterChange,
  onArchiveSearch,
  onArchiveAreaSearch,
  onArchiveAreaClear,
  onArchiveListMore,
  onArchiveSelect,
  onArchiveDetailBack,
  onArchiveRetry,
  onArchiveContinue,
  onNearbySearch,
  onNearbyClear,
  onDistributionFilterChange,
  onDistributionRangeModeChange,
  onDistributionAreaSearch,
  onDistributionAreaClear,
  onDistributionPlateLayersShow,
  onDistributionRetry,
  getDistributionDates
}) {
  const root = document.getElementById("earthquake-list");
  const mobileDock = document.getElementById("mobile-context-dock");
  if (!root) return;
  setupSegmentedControls(root);
  const readArchiveSearchFilters = (form) => {
    const read = (name) => form.elements.namedItem(name)?.value ?? "";
    return {
      startDate: read("startDate"),
      endDate: read("endDate"),
      minIntensity: read("minIntensity"),
      minMagnitude: read("minMagnitude") || "0",
      maxDepth: read("maxDepth") || "all",
      sort: read("sort"),
      keyword: read("keyword"),
      ...(read("nearbyLat") && read("nearbyLon") && read("nearbyRadiusKm") ? {
        nearby: { latitude: read("nearbyLat"), longitude: read("nearbyLon"), radiusKm: read("nearbyRadiusKm") }
      } : {})
    };
  };

  const submitArchiveSearch = (form) => {
    if (!form.reportValidity()) return;
    onArchiveSearch?.(readArchiveSearchFilters(form));
  };

  const handleClick = (event) => {
    if (!(event.target instanceof Element)) return;
    const tsunamiSortButton = event.target.closest("button[data-tsunami-observation-sort]");
    if (tsunamiSortButton) {
      const list = tsunamiSortButton.closest(".tsunami-dedicated-section")
        ?.querySelector(".tsunami-dedicated-observation-list");
      if (list) {
        const currentIndex = TSUNAMI_OBSERVATION_SORT_MODES.indexOf(tsunamiSortButton.dataset.tsunamiObservationSort);
        const sort = TSUNAMI_OBSERVATION_SORT_MODES[(currentIndex + 1) % TSUNAMI_OBSERVATION_SORT_MODES.length];
        const rows = [...list.children];
        rows.sort((left, right) => compareTsunamiObservations(left, right, sort));
        list.replaceChildren(...rows);
        tsunamiObservationSortMode.set(tsunamiSortButton.dataset.tsunamiObservationType, sort);
        tsunamiSortButton.dataset.tsunamiObservationSort = sort;
        tsunamiSortButton.textContent = TSUNAMI_OBSERVATION_SORT_LABELS[sort];
        tsunamiSortButton.setAttribute("aria-label", `${tsunamiSortButton.dataset.tsunamiObservationTitle}の並び順：${TSUNAMI_OBSERVATION_SORT_LABELS[sort]}。タップして変更`);
      }
      return;
    }
    const volcanoClearButton = event.target.closest("[data-volcano-clear-selection]");
    if (volcanoClearButton) {
      event.preventDefault();
      event.stopPropagation();
      onVolcanoClear?.();
      return;
    }
    const volcanoBulletinButton = event.target.closest("[data-volcano-bulletin-id]");
    if (volcanoBulletinButton) {
      event.preventDefault();
      event.stopPropagation();
      onVolcanoBulletinSelect?.(volcanoBulletinButton.dataset.volcanoBulletinId);
      return;
    }
    const volcanoBulletinBackButton = event.target.closest("[data-volcano-bulletin-back]");
    if (volcanoBulletinBackButton) {
      event.preventDefault();
      event.stopPropagation();
      onVolcanoBulletinBack?.();
      return;
    }
    const dateStepButton = event.target.closest("[data-earthquake-distribution-date-step]");
    if (dateStepButton) {
      event.preventDefault();
      event.stopPropagation();
      const currentOffset = Number(dateStepButton.dataset.currentDayOffset);
      const step = Number(dateStepButton.dataset.earthquakeDistributionDateStep);
      if (Number.isInteger(currentOffset) && Number.isInteger(step)) {
        onDistributionFilterChange?.({ dayOffset: currentOffset + step });
      }
      return;
    }
    const viewButton = event.target.closest("button[data-earthquake-view]");
    if (viewButton) {
      onViewChange?.(viewButton.dataset.earthquakeView);
      return;
    }
    const recentScopeButton = event.target.closest("[data-earthquake-recent-scope]");
    if (recentScopeButton) {
      event.stopPropagation();
      onRecentScopeChange?.(recentScopeButton.dataset.earthquakeRecentScope);
      return;
    }
    const worldEarthquakeButton = event.target.closest("[data-world-earthquake-id]");
    if (worldEarthquakeButton) {
      onWorldEarthquakeSelect?.(worldEarthquakeButton.dataset.worldEarthquakeId);
      return;
    }
    if (event.target.closest("[data-world-earthquakes-retry]")) {
      onWorldEarthquakesRetry?.();
      return;
    }
    if (event.target.closest("[data-earthquake-archive-continue]")) {
      onArchiveContinue?.();
      return;
    }
    const archiveRetryButton = event.target.closest("[data-earthquake-archive-retry]");
    if (archiveRetryButton) {
      onArchiveRetry?.();
      return;
    }
    const areaButton = event.target.closest("[data-earthquake-archive-area-search], [data-earthquake-archive-area-clear]");
    if (areaButton) {
      event.preventDefault();
      event.stopPropagation();
      const form = areaButton.closest("form");
      if (form instanceof HTMLFormElement) {
        const filters = readArchiveSearchFilters(form);
        if (areaButton.hasAttribute("data-earthquake-archive-area-clear")) onArchiveAreaClear?.(filters);
        else onArchiveAreaSearch?.(filters);
      }
      return;
    }
    const archivePeriodButton = event.target.closest("[data-earthquake-archive-period]");
    if (archivePeriodButton) {
      event.preventDefault();
      event.stopPropagation();
      const form = archivePeriodButton.closest("form");
      if (!(form instanceof HTMLFormElement)) return;
      const range = getEarthquakeHistoryPresetRange(archivePeriodButton.dataset.earthquakeArchivePeriod,
        form.elements.namedItem("endDate")?.value, { includeRecent: form.dataset?.includeRecent === "true" });
      form.elements.namedItem("startDate").value = range.startDate;
      form.elements.namedItem("endDate").value = range.endDate;
      form.querySelectorAll("[data-earthquake-archive-period]").forEach(button => {
        const active = button === archivePeriodButton;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      onArchiveFilterChange?.(readArchiveSearchFilters(form));
      return;
    }
    const archiveSearchButton = event.target.closest("[data-earthquake-archive-search]");
    if (archiveSearchButton) {
      event.preventDefault();
      event.stopPropagation();
      const archiveForm = archiveSearchButton.closest("[data-earthquake-archive-form]");
      if (archiveForm instanceof HTMLFormElement) submitArchiveSearch(archiveForm);
      return;
    }
    const nearbyButton = event.target.closest("[data-earthquake-nearby-search]");
    if (nearbyButton) {
      event.preventDefault();
      event.stopPropagation();
      onNearbySearch?.(nearbyButton.dataset.earthquakeNearbySearch);
      return;
    }
    const nearbyClearButton = event.target.closest("[data-earthquake-nearby-clear]");
    if (nearbyClearButton) {
      event.preventDefault();
      event.stopPropagation();
      onNearbyClear?.();
      return;
    }
    const archiveListMoreButton = event.target.closest("[data-earthquake-archive-list-more]");
    if (archiveListMoreButton) {
      onArchiveListMore?.(Number(archiveListMoreButton.dataset.nextVisibleCount));
      return;
    }
    const archiveItemButton = event.target.closest("[data-earthquake-archive-id]");
    if (archiveItemButton) {
      onArchiveSelect?.(archiveItemButton.dataset.earthquakeArchiveId);
      return;
    }
    const historyDetailBackButton = event.target.closest("[data-earthquake-history-detail-back]");
    if (historyDetailBackButton) {
      event.preventDefault();
      event.stopPropagation();
      onArchiveDetailBack?.();
      return;
    }
    const retryButton = event.target.closest("[data-earthquake-distribution-retry]");
    if (retryButton) {
      onDistributionRetry?.();
      return;
    }
    const rangeModeButton = event.target.closest("[data-earthquake-distribution-range-mode]");
    if (rangeModeButton) {
      onDistributionRangeModeChange?.(
        rangeModeButton.dataset.earthquakeDistributionRangeMode === "range"
      );
      return;
    }
    const rangePresetButton = event.target.closest("[data-earthquake-distribution-range-preset]");
    if (rangePresetButton) {
      event.preventDefault();
      const controls = rangePresetButton.closest(".earthquake-distribution-controls");
      const startInput = controls?.querySelector('[data-earthquake-distribution-range-date="startDate"]');
      const endInput = controls?.querySelector('[data-earthquake-distribution-range-date="endDate"]');
      if (startInput instanceof HTMLInputElement) {
        startInput.value = rangePresetButton.dataset.rangeStartDate ?? "";
      }
      if (endInput instanceof HTMLInputElement) {
        endInput.value = rangePresetButton.dataset.rangeEndDate ?? "";
      }
      controls?.querySelectorAll("[data-earthquake-distribution-range-preset]").forEach((button) => {
        const active = button === rangePresetButton;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      validateDistributionRangeDraft(controls);
      return;
    }
    const rangeSearchButton = event.target.closest("[data-earthquake-distribution-range-search]");
    if (rangeSearchButton) {
      event.preventDefault();
      const draft = validateDistributionRangeDraft(
        rangeSearchButton.closest(".earthquake-distribution-controls")
      );
      if (!draft.valid) return;
      onDistributionFilterChange?.({
        rangeEnabled: true,
        startDate: draft.startDate,
        endDate: draft.endDate
      });
      return;
    }
    const areaSearchButton = event.target.closest("[data-earthquake-distribution-area-search]");
    if (areaSearchButton) {
      onDistributionAreaSearch?.();
      return;
    }
    const areaClearButton = event.target.closest("[data-earthquake-distribution-area-clear]");
    if (areaClearButton) {
      onDistributionAreaClear?.();
      return;
    }
    const showPlateLayersButton = event.target.closest("[data-earthquake-distribution-show-plate-layers]");
    if (showPlateLayersButton) {
      event.preventDefault();
      onDistributionPlateLayersShow?.();
      return;
    }
    const historyLoadMoreButton = event.target.closest("[data-earthquake-history-load-more]");
    if (historyLoadMoreButton) {
      event.preventDefault();
      onHistoryLoadMore?.();
      return;
    }
    const button = event.target.closest("[data-earthquake-id]");
    if (!button) return;
    const { earthquakeId } = button.dataset;
    const restoreRow = root.contains(button) ? prepareSidebarRowAnchor(root, button) : null;
    onChange?.(earthquakeId);
    if (restoreRow) {
      const row = root.querySelector(`[data-earthquake-id="${CSS.escape(earthquakeId)}"]`);
      if (row) restoreRow(row);
    }
  };
  root.addEventListener("click", handleClick);
  mobileDock?.addEventListener("click", handleClick);

  root.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-earthquake-archive-form]")) return;
    event.preventDefault();
    submitArchiveSearch(form);
  });

  const handleFilterChange = (event) => {
    const target = event.target;
    const archiveForm = target instanceof Element
      ? target.closest("[data-earthquake-archive-form]")
      : null;
    if (archiveForm instanceof HTMLFormElement) {
      if (["startDate", "endDate"].includes(target.name)) {
        archiveForm.querySelectorAll("[data-earthquake-archive-period]").forEach(button => {
          button.classList.remove("active");
          button.setAttribute("aria-pressed", "false");
        });
      }
      onArchiveFilterChange?.(readArchiveSearchFilters(archiveForm));
      return;
    }
    if (target instanceof HTMLInputElement && target.dataset.earthquakeDistributionRangeDate) {
      const controls = target.closest(".earthquake-distribution-controls");
      controls?.querySelectorAll("[data-earthquake-distribution-range-preset]").forEach((button) => {
        button.classList.remove("active");
        button.setAttribute("aria-pressed", "false");
      });
      validateDistributionRangeDraft(controls);
      return;
    }
    if (target instanceof HTMLInputElement && target.hasAttribute("data-earthquake-distribution-date")) {
      const availableDates = getDistributionDates?.() ?? [];
      const dayOffset = availableDates.indexOf(target.value);
      if (dayOffset >= 0) {
        onDistributionFilterChange?.({ dayOffset });
      } else {
        target.value = target.dataset.selectedDate ?? "";
      }
      return;
    }
    if (!(target instanceof HTMLSelectElement) || !target.dataset.earthquakeDistributionFilter) return;
    onDistributionFilterChange?.({ [target.dataset.earthquakeDistributionFilter]: target.value });
  };
  root.addEventListener("change", handleFilterChange);
  mobileDock?.addEventListener("change", handleFilterChange);
  root.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !["keyword", "minMagnitude", "maxDepth"].includes(target.name)) return;
    const archiveForm = target.closest("[data-earthquake-archive-form]");
    if (archiveForm instanceof HTMLFormElement) {
      onArchiveFilterChange?.(readArchiveSearchFilters(archiveForm));
    }
  });

  const previewVolcanoAshForecast = (slider) => {
    const index = Number(slider.value);
    syncGlassRangeProgress(slider);
    const forecastTimes = parseJsonArray(slider.dataset.volcanoAshForecastTimes);
    const forecastTime = forecastTimes[index] ?? "";
    const label = slider.closest(".mobile-dock-volcano-forecast")?.querySelector("strong");
    if (label && forecastTime) label.textContent = forecastTime;
    if (forecastTime) slider.setAttribute("aria-valuetext", forecastTime);
    slider.closest(".volcano-ash-timeline")?.querySelectorAll(".volcano-ash-timeline-labels time").forEach((label, position) => {
      label.classList.toggle("active", position === index);
    });
    const wasDragging = mobileVolcanoAshSliderDragging;
    mobileVolcanoAshSliderDragging = true;
    try {
      // Keep the input mounted while the map updates, including keyboard changes.
      onVolcanoAshForecastChange?.(index);
    } finally {
      mobileVolcanoAshSliderDragging = wasDragging;
    }
  };

  let volcanoAshDrag = null;
  const updateVolcanoAshSliderFromPointer = ({ slider, track, grabOffset }, clientX) => {
    const fraction = Math.min(1, Math.max(0, (clientX - grabOffset - track.left) / track.width));
    // Follow the pointer between ticks while keeping forecast changes on the available time slots.
    slider.parentElement.style.setProperty("--glass-range-drag-fraction", fraction);
    const nextValue = Math.round(fraction * Number(slider.max));
    if (Number(slider.value) === nextValue) return;
    slider.value = String(nextValue);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  };

  mobileDock?.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (!event.isPrimary || event.button !== 0 || !(target instanceof HTMLInputElement)
      || target.dataset.volcanoAshForecastIndex === undefined) return;
    const surface = target.parentElement;
    const track = surface.querySelector(".volcano-ash-timeline-rail").getBoundingClientRect();
    if (track.width <= 0) return;
    const thumb = surface.querySelector(".glass-range-thumb").getBoundingClientRect();
    const grabOffset = event.clientX >= thumb.left && event.clientX <= thumb.right
      ? event.clientX - (thumb.left + thumb.width / 2)
      : 0;
    volcanoAshDrag = { slider: target, track, grabOffset, pointerId: event.pointerId };
    mobileVolcanoAshSliderDragging = true;
    target.focus({ preventScroll: true });
    target.setPointerCapture?.(event.pointerId);
    updateVolcanoAshSliderFromPointer(volcanoAshDrag, event.clientX);
    event.preventDefault();
    event.stopPropagation();
  });
  mobileDock?.addEventListener("pointermove", (event) => {
    if (volcanoAshDrag?.pointerId !== event.pointerId) return;
    updateVolcanoAshSliderFromPointer(volcanoAshDrag, event.clientX);
    event.preventDefault();
    event.stopPropagation();
  });
  mobileDock?.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.dataset.volcanoAshForecastIndex === undefined) return;
    previewVolcanoAshForecast(target);
  });
  const finishVolcanoAshForecastDrag = (event) => {
    if (volcanoAshDrag?.pointerId !== event.pointerId) return;
    if (event.type === "pointerup") updateVolcanoAshSliderFromPointer(volcanoAshDrag, event.clientX);
    volcanoAshDrag.slider.parentElement.style.removeProperty("--glass-range-drag-fraction");
    volcanoAshDrag = null;
    mobileVolcanoAshSliderDragging = false;
    event.preventDefault();
    event.stopPropagation();
  };
  mobileDock?.addEventListener("pointerup", finishVolcanoAshForecastDrag);
  mobileDock?.addEventListener("pointercancel", finishVolcanoAshForecastDrag);
  mobileDock?.addEventListener("lostpointercapture", finishVolcanoAshForecastDrag);
}

function buildDescription(tab, state) {
  if (tab.id === "amedas") {
    const metric = getAmedasMetric(state.amedasMetric ?? state.data?.activeMetric);
    if (state.status === "loading") return `${metric.label}データを取得中です。`;
    if (state.status === "error") return `${metric.label}データを取得できませんでした。`;
    const count = countAmedasPoints(state.data, metric.id);
    const metricLabel = metric.id === "precipitation"
      ? getAmedasPrecipitationDisplayLabel(state.amedasPrecipitationPeriod ?? state.data?.precipitationPeriod)
      : (getCurrentLanguage() === "en" ? metric.primary : metric.label);
    if (getCurrentLanguage() === "en") {
      return `${metricLabel} · ${count} stations on map`;
    }
    return `${metricLabel} · 地図表示 ${count}地点`;
  }
  if (tab.id === "warnings") {
    if ((state.warningView ?? state.data?.activeWarningView) === "river") {
      const riverFlood = state.data?.riverFlood;
      return riverFlood?.status === "ok" && riverFlood.reports?.length
        ? localizeText("発表中の指定河川洪水予報を河川区間ごとに表示しています。") : "";
    }
    if (state.status === "loading") return localizeText("市区町村ごとの警報・注意報を取得中です。");
    if (state.status === "error") return localizeText("警報・注意報データを取得できませんでした。");
    if (state.data?.activeWarningView === "kikikuru") {
      if (state.data?.kikikuru?.deferred) return localizeText("キキクルのタイルを取得中です。");
      if (state.data?.kikikuru?.unavailable) return localizeText("キキクルのタイルを取得できませんでした。");
      const layerLabel = KIKIKURU_LAYER_OPTIONS.find((element) => element.id === state.data?.activeKikikuruLayer)?.label ?? "キキクル";
      return getCurrentLanguage() === "en"
        ? `Showing ${localizeWarningDisplayText(layerLabel)} on the map.`
        : `${layerLabel}を地図上に重ねて表示しています。`;
    }
    if (state.data?.activeWarningView === "early") {
      return localizeText("早期注意情報（警報級の可能性）を発表区域ごとに表示しています。");
    }
    return localizeText("都道府県ごとに、市区町村の注意報・警報・危険警報・特別警報を表示しています。");
  }
  if (tab.id === "typhoon") {
    if (state.status === "loading") return "台風データを取得中です。";
    if (state.status === "error") return "台風データを取得できませんでした。";
    if (state.data?.isPastTelegram) return "提供された過去実電文の台風解析・予報情報を表示しています。";
    if (state.data?.hasTyphoon === false) return "";
    if (state.data?.unavailable) return "台風データを取得できませんでした。詳細項目は未取得として表示しています。";
    return "台風の解析値を表示しています。";
  }
  if (tab.id === "earthquake") {
    if (state.earthquakeContentMode === "volcano" || state.data?.earthquakeContentMode === "volcano") {
      if (state.status === "loading") return "気象庁防災情報XMLから火山情報を取得中です。";
      if (state.status === "error") return "火山情報を取得できませんでした。前回取得した情報の最新性を確認できていません。";
      return `気象庁発表の噴火警報・予報、解説情報、観測報、${getVolcanoAshForecastLabel()}を表示しています。`;
    }
    const count = state.data?.earthquakes?.length ?? 0;
    return count > 0 ? "" : localizeText(getRecentEarthquakeStatusLabel(state.recentEarthquakeStatus));
  }
  if (tab.id === "radar" && state.weatherChartEnabled) {
    if (state.weatherChartStatus === "loading") return "天気図データを取得中です。";
    if (state.weatherChartStatus === "error") return "天気図データを取得できませんでした。";
    return "気象庁の天気図を地図上に重ねています。";
  }
  if (tab.id === "radar" && (state.weatherChartSatellite?.enabled ?? state.data?.weatherChartSatellite?.enabled)) {
    const status = (state.weatherChartSatellite ?? state.data?.weatherChartSatellite)?.status;
    if (status === "loading") return localizeText("雲画像を取得中です。");
    if (status === "error") return localizeText("雲画像を取得できませんでした。");
    return "";
  }
  if (tab.id === "radar" && state.weatherDistributionMode) {
    const label = getWeatherDistributionLabel(state.weatherDistributionMode);
    if (state.weatherDistributionStatus === "loading") return `${label}を読み込み中です。`;
    if (state.weatherDistributionStatus === "error") return `${label}を表示できません。時間をおいて再度お試しください。`;
    return `気象庁の${label}予報を地図上に表示しています。`;
  }
  if (tab.id === "radar" && state.lightningEnabled) {
    if (state.lightningStatus === "loading") return "雷活動度と雷放電の観測データを取得中です。";
    if (state.lightningStatus === "error") return "雷活動度と雷放電の観測データを取得できませんでした。";
    return "気象庁の雷活動度と、直前5分間の落雷・雲放電を地図上に重ねています。観測位置には誤差や未検知が生じる場合があります。";
  }
  if (state.status === "loading") return `${tab.description}\nデータを取得中です。`;
  if (state.status === "error") return `${tab.description}\n取得に失敗しました。CORSまたはURL変更の可能性があります。`;
  return tab.description;
}

function buildPanelTitle(tab, state) {
  if (tab.id !== "typhoon") return tab.title;
  if (state.status === "loading") return "台風データ取得中";
  const name = state.data?.details?.name;
  return name && name !== "未取得" ? name : "台風名 未取得";
}

function buildTimeText(state) {
  if (state.status === "loading") return "更新時刻を取得中...";
  if (state.status === "error") return "更新時刻: 取得失敗";
  if (state.data?.hasTyphoon === false) return "更新時刻: --";
  if (state.data?.activeWarningView === "kikikuru") {
    const value = state.data?.kikikuru?.latestTime;
    return value ? `更新時刻: ${value}` : "更新時刻: 未取得";
  }
if (state.data?.activeWarningView === "early") {
    const value = state.data?.earlyWarnings?.latestTime ?? state.data?.earlyWarnings?.updatedAt;
    return value ? `更新時刻: ${value}` : "更新時刻: 未取得";
  }
  if (state.data?.activeWarningView === "river") {
    const value = state.data?.riverFlood?.latestTime ?? state.data?.riverFlood?.updatedAt;
    return value ? `更新時刻: ${value}` : "更新時刻: 未取得";
  }
  const value = state.data?.latestTime ?? state.data?.updatedAt ?? state.data?.summary;
  return value ? `更新時刻: ${value}` : "更新時刻: 未取得";
}

function renderLocationInsights(tab, insights, myAreas = []) {
  const radarRoot = document.getElementById("radar-location-insight-panel");
  const warningRoot = document.getElementById("warning-location-insight-panel");
  hideLocationInsight(radarRoot);
  hideLocationInsight(warningRoot);

  if (!insights || !["radar", "warnings"].includes(tab.id)) {
    return;
  }

  if (tab.id === "radar") {
    renderRadarLocationInsight(radarRoot, insights);
    return;
  }

  renderMyAreaWarningInsight(warningRoot, insights, myAreas);
}

function hideLocationInsight(root) {
  if (!root) return;
  root.hidden = true;
  root.innerHTML = "";
}

function renderRadarLocationInsight(root, insights) {
  const current = insights.currentLocation;
  const timeline = insights.timeline ?? {};
  if (!current && timeline.status !== "loading") {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }

  root.hidden = false;
  root.className = "location-insight-panel location-insight-radar";

  if (timeline.status === "loading") {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }

  if (timeline.status !== "ready" || !timeline.points?.length) {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }

  root.setAttribute("aria-label", timeline.message || "現在地の雨雲時系列");
  root.setAttribute("title", timeline.message || "現在地の雨雲時系列");
  root.innerHTML = `
    <div class="location-radar-timeline" aria-hidden="true">
      ${timeline.points.map((point, pointIndex) => `
        <span
          class="location-radar-point${point.isForecast ? " forecast" : ""}${point.intensity > 0 ? " rainy" : ""}"
          title="${escapeHtml([point.label, point.levelLabel || "降水なし"].filter(Boolean).join(" "))}"
          style="--weather-time-index: ${pointIndex}; --point-color: ${escapeHtml(point.color || "rgba(255,255,255,0.18)")};"
        ></span>
      `).join("")}
    </div>
  `;
}

function renderMyAreaWarningInsight(root, insights, myAreas = []) {
  const areas = insights.areas ?? [];
  const warningView = insights.warningView ?? "status";
  if (!myAreas.length || !["status", "early"].includes(warningView)) {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }
  const visibleAreas = warningView === "early"
    ? areas
    : areas.filter((area) => area.hasWarnings);
  if (!visibleAreas.length) {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }

  root.hidden = false;
  root.className = `location-insight-panel location-insight-my-areas${warningView === "early" ? " is-early" : ""}`;
  root.innerHTML = `
    <div class="location-insight-head">
      <span>${escapeHtml(localizeText("マイエリア"))}</span>
      <strong>${visibleAreas.length}${escapeHtml(localizeText("件"))}</strong>
    </div>
    <div class="location-my-area-list">
      ${visibleAreas.map((area) => `
        <article class="location-my-area-item">
          <div>
            <strong>${escapeHtml(localizeWarningDisplayText(area.areaName))}</strong>
            <span>${escapeHtml(localizeWarningDisplayText(area.prefecture ?? ""))}</span>
          </div>
          <div class="location-my-area-badges">
            ${warningView === "early"
              ? buildMyAreaEarlyWarningBadges(area, insights.loading)
              : buildWarningBadgesMarkup((area.warnings ?? []).slice(0, 4))}
          </div>
        </article>
      `).join("")}
    </div>
  `;
}

function buildMyAreaEarlyWarningBadges(area, loading = false) {
  if (loading) {
    return `<span class="warning-badge early-warning-badge early-warning-badge-none">${escapeHtml(localizeText("取得中..."))}</span>`;
  }
  const probabilities = area.probabilities ?? [];
  if (!probabilities.length) {
    return `<span class="warning-badge early-warning-badge early-warning-badge-none">${escapeHtml(localizeText("発表なし"))}</span>`;
  }
  return probabilities.slice(0, 4).map((probability) => `
    <span class="warning-badge early-warning-badge early-warning-badge-${escapeHtml(probability.level)}">${escapeHtml(localizeWarningDisplayText(formatEarlyProbabilityBadge(probability)))}</span>
  `).join("");
}

function renderLegend(tabId, amedasMetricId, warningView = "status", data = null, tsunamiInundationVisible = false) {
  const root = document.getElementById("legend-list");
  if (!root) return;
  const items = buildLegendItems(tabId, amedasMetricId, warningView, data);
  const isWeatherChart = tabId === "radar" && data?.weatherChartEnabled;
  const title = document.querySelector("#legend-toggle span");
  if (title) {
    title.textContent = localizeText(isWeatherChart ? "天気図の凡例" : "凡例");
  }

  if (tabId === "amedas" && amedasMetricId === "precipitation") {
    root.innerHTML = buildAmedasPrecipitationLegend(data?.precipitationPeriod);
    return;
  }

  const unit = getMapLegendUnit(tabId, amedasMetricId, data);
  const showMagnitudeLegend = tabId === "earthquake" && (data?.earthquakeMapView ?? data?.earthquakeView) === "distribution";
  root.innerHTML = `${tsunamiInundationVisible ? renderTsunamiInundationLegend() : ""}${showMagnitudeLegend ? renderHypocenterMagnitudeLegend() : ""}${renderMapLegendItems(items, unit)}`;
}

function renderHypocenterMagnitudeLegend() {
  const samples = [2, 4, 6, 8].map((magnitude) => {
    const diameter = (getHypocenterMarkerRadius(magnitude) * 2).toFixed(1);
    return `<span><span class="legend-hypocenter-magnitude-dot" style="--legend-marker-diameter:${diameter}px" aria-hidden="true"></span>M${magnitude}</span>`;
  }).join("");
  return `<div class="legend-item legend-hypocenter-magnitude">
    <span>${escapeHtml(localizeText("丸の大きさ（マグニチュード）"))}</span>
    <div class="legend-hypocenter-magnitude-samples">${samples}</div>
  </div>`;
}

function renderMapLegendItems(items, unit = "") {
  return items.map(([label, className, color, symbol]) => {
    const swatchStyle = color ? ` style="--legend-swatch-color:${escapeHtml(color)}"` : "";
    const visibleLabel = formatLegendLabelWithUnit(localizeText(label), unit);
    const icon = renderLightningLegendSymbol(symbol);
    if (icon) return `<div class="legend-item"><span class="legend-swatch legend-discharge-symbol" style="color:${escapeHtml(color)}">${icon}</span>${escapeHtml(visibleLabel)}</div>`;
    return `<div class="legend-item"><span class="legend-swatch ${className}"${swatchStyle}></span>${escapeHtml(visibleLabel)}</div>`;
  }).join("");
}

function renderTsunamiInundationLegend() {
  const english = getCurrentLanguage() === "en";
  const items = TSUNAMI_INUNDATION_DEPTHS.map(([ja, en, color]) => [english ? en : ja, "", color]);
  return `<section class="legend-tsunami-inundation" aria-label="${escapeHtml(localizeText("津波浸水想定（都道府県）"))}">
    <h3>${english ? "Tsunami inundation depth (scenario)" : "津波浸水深（事前の想定）"}</h3>
    ${renderMapLegendItems(items)}
    <p>${english ? "Depth bands vary by area. Inundation may occur outside shaded areas." : "地域により浸水深の区分が異なります。着色のない場所でも浸水する場合があります。"}</p>
    <p>${english ? "Source" : "出典"} <a href="${TSUNAMI_INUNDATION_SOURCE_URL}" target="_blank" rel="noopener noreferrer">${english ? "Hazard Map Portal (GSI and prefectures)" : "ハザードマップポータルサイト（国土地理院・都道府県）"}</a></p>
    <a href="${TSUNAMI_INUNDATION_MAP_URL}" target="_blank" rel="noopener noreferrer">${english ? "View the official hazard map" : "重ねるハザードマップで見る"}</a>
  </section>`;
}

export function getMapLegendUnit(tabId, amedasMetricId, data = null) {
  if (tabId === "radar" && data?.weatherDistributionMode === "temperature") return "℃";
  if (tabId === "radar" && !data?.lightningEnabled && !data?.weatherChartEnabled && !data?.weatherDistributionMode) {
    return "mm/h";
  }
  if (tabId !== "amedas" || amedasMetricId === "precipitation") return "";
  return AMEDAS_METRICS.find((item) => item.id === amedasMetricId)?.unit ?? "";
}

export function formatLegendLabelWithUnit(label, unit) {
  const text = String(label ?? "");
  if (!unit) return text;
  if (unit === "mm/h") {
    return text.includes("mm/h") ? text : text.replace(/mm(?!\/h)/gu, "mm/h");
  }
  if (text.includes(unit)) return text;
  const matches = [...text.matchAll(/-?\d+(?:\.\d+)?/gu)];
  const lastMatch = matches.at(-1);
  if (!lastMatch || lastMatch.index === undefined) return `${text} ${unit}`.trim();
  const insertAt = lastMatch.index + lastMatch[0].length;
  return `${text.slice(0, insertAt)}${unit}${text.slice(insertAt)}`;
}

export function getWeatherChartLegendItems() {
  return [
    ["等圧線", "legend-weather-chart-isobar"],
    ["高気圧", "legend-weather-chart-high"],
    ["低気圧", "legend-weather-chart-low"],
    ["熱帯低気圧", "legend-weather-chart-tropical"],
    ["温帯低気圧", "legend-weather-chart-extratropical"],
    ["台風", "legend-weather-chart-typhoon"],
    ["寒冷前線", "legend-weather-chart-cold-front"],
    ["温暖前線", "legend-weather-chart-warm-front"],
    ["停滞前線", "legend-weather-chart-stationary-front"],
    ["閉塞前線", "legend-weather-chart-occluded-front"]
  ];
}

function buildLegendItems(tabId, amedasMetricId, warningView = "status", data = null) {
  if (tabId === "radar") {
    if (data?.weatherChartEnabled) {
      return getWeatherChartLegendItems();
    }
    if (data?.lightningEnabled) {
      return [
        ["対地放電（落雷）", "", "#faf500", "ground"],
        ["雲放電", "", "#faf500", "cloud"],
        ["活動度1", "", "#fff100"],
        ["活動度2", "", "#ff9d00"],
        ["活動度3", "", "#f04444"],
        ["活動度4", "", "#b530d5"]
      ];
    }
    if (data?.weatherDistributionMode === "temperature") {
      return AMEDAS_LEVELS_BY_METRIC.temperature.map((level) => [level.label, "", level.color]);
    }
    if (data?.weatherDistributionMode === "weather") {
      return [
        ["晴れ", "", "#f7b733"],
        ["くもり", "", "#8ea3b5"],
        ["雨", "", "#388de3"],
        ["雨または雪", "", "#73b6df"],
        ["雪", "", "#c9e7ff"]
      ];
    }
    if (data?.weatherDistributionMode === "snowfall") {
      return [
        ["降雪なし", "", "#edf5ff"],
        ["1〜2cm", "", "#abd6ff"],
        ["3〜5cm", "", "#5d9fe5"],
        ["6cm以上", "", "#2459a5"]
      ];
    }
    return AMEDAS_PRECIPITATION_LEVELS.map((level) => [level.label, "", level.color]);
  }
  if (tabId === "amedas") {
    return getAmedasLevels(amedasMetricId).map((level) => [level.label, "", level.color]);
  }
  if (tabId === "warnings" && warningView === "kikikuru") {
    return KIKIKURU_LEVELS.map((level) => [level.label, "", level.color]);
  }
if (tabId === "warnings" && warningView === "early") {
    return [
      ["高", "legend-early-high"],
      ["中", "legend-early-middle"]
    ];
  }
  if (tabId === "warnings" && warningView === "river") {
    return [
      ["レベル5 氾濫特別警報・発生情報", "", "#111111"],
      ["レベル4 氾濫危険警報", "", "#a900d6"],
      ["レベル3 氾濫警報", "", "#ef3340"],
      ["レベル2 氾濫注意報", "", "#f4d000"]
    ];
  }
  if (tabId === "earthquake") {
    if (data?.earthquakeContentMode === "volcano") {
      const reports = data?.mapVolcanoes ?? data?.reports ?? [];
      const selected = reports.find((report) =>
        String(report?.volcanoCode ?? report?.code ?? "") === String(data?.selectedVolcanoCode ?? "")
      ) ?? getHighestPriorityVolcanoReport(reports);
      const forecasts = getAvailableVolcanoAshForecasts(selected);
      const forecastIndex = Math.max(0, Math.min(forecasts.length - 1, Number(data?.selectedVolcanoAshForecastIndex) || 0));
      const ashForecast = forecasts[forecastIndex];
      const ashLegend = ashForecast ? [
        ...getVolcanoAshfallLegendItems(ashForecast),
        ...(ashForecast.areas.some((area) => area.category === "small-cinders")
          ? [[VOLCANO_SMALL_CINDERS_STYLE.label, "", VOLCANO_SMALL_CINDERS_STYLE.color]]
          : [])
      ] : [];
      return [
        ...ashLegend,
        ["噴火警戒レベル5", "", getVolcanoLevelColor(5)],
        ["噴火警戒レベル4", "", getVolcanoLevelColor(4)],
        ["噴火警戒レベル3", "", getVolcanoLevelColor(3)],
        ["噴火警戒レベル2", "", getVolcanoLevelColor(2)],
        ["噴火警戒レベル1", "", getVolcanoLevelColor(1)]
      ];
    }
    const earthquakeMapView = data?.earthquakeMapView ?? data?.earthquakeView;
    const isHypocenterDistribution = earthquakeMapView === "distribution";
    const isTsunamiView = earthquakeMapView === "tsunami";
    const tsunamiLevels = [...new Set((data?.tsunami?.areas ?? [])
      .map((area) => area.level)
      .filter((level) => level && level !== "none"))];
    const tsunamiLegend = tsunamiLevels.map((level) => [
      getTsunamiLevelLabel(level),
      "",
      getTsunamiLevelColor(level)
    ]);
    const tsunamiPoints = (data?.tsunami?.mapFeatures ?? [])
      .map(({ properties }) => properties)
      .filter((properties) => properties?.tsunamiPoint === true);
    const observationColors = new Set(tsunamiPoints
      .filter((properties) => properties.tsunamiObservationBarHeight > 0 && properties.label !== "微弱")
      .map((properties) => properties.color));
    const tsunamiObservationLegend = data?.tideStationsVisible === true ? [] : [
      ...(tsunamiPoints.some((properties) => properties.label === "観測中")
        ? [["観測中", "legend-tsunami-point", TSUNAMI_OBSERVING_COLOR]] : []),
      ...(tsunamiPoints.some((properties) => properties.tsunamiObservationPending && properties.label !== "観測中")
        ? [["到達中と推測", "legend-tsunami-point", TSUNAMI_OBSERVATION_COLOR]] : []),
      ...(tsunamiPoints.some((properties) => properties.label === "微弱")
        ? [["微弱", "legend-tsunami-observation-bar is-weak", TSUNAMI_OBSERVATION_COLOR]] : []),
      ...(tsunamiPoints.some((properties) => properties.tsunamiObservationMissing)
        ? [["欠測 ×", "legend-tsunami-point", "#b5bdc7"]] : []),
      ...[
        ["観測値 0.2m未満", TSUNAMI_OBSERVATION_COLOR],
        ["観測値 0.2〜1.0m", getTsunamiLevelColor("advisory")],
        ["観測値 1.0m超〜3.0m", getTsunamiLevelColor("warning")],
        ["観測値 3.0m超", getTsunamiLevelColor("major-warning")]
      ].filter(([, color]) => observationColors.has(color))
        .map(([label, color]) => [label, "legend-tsunami-observation-bar", color])
    ];
    const tideStationLegend = data?.tideStationsVisible === true && (data?.tideStations ?? []).some((station) =>
      Array.isArray(station?.coordinates)
    )
      ? [["潮位観測点", "legend-tide-station", "#5e93ad"]]
      : [];
    const mapLayerLegend = [
      ...(!isTsunamiView && earthquakeMapView !== "world" && data?.selectedEarthquake?.estimatedIntensity && data?.estimatedIntensityVisible !== false
        ? [["推計震度分布（250mメッシュ）", "legend-estimated-intensity"]]
        : []),
      ...(!isTsunamiView && data?.activeFaultVisible !== false ? [[
        data?.activeFaultSource === "gsj" ? "活断層（産総研・MeteoScope加工）" : data?.activeFaultSource === "jma" ? "活断層（気象庁・MeteoScope加工）" : "主要活断層帯（J-SHIS）",
        "legend-active-fault"
      ]] : []),
      ...(data?.plateBoundaryVisible !== false ? [
        ["収束境界", "legend-plate-convergent"],
        ["横ずれ境界", "legend-plate-transform"],
        ["その他の境界", "legend-plate-other"]
      ] : []),
      ...(data?.plateDepthContoursVisible !== false
        ? [[data?.distribution3DEnabled === true
          ? "プレート面・等深線（浅い → 深い）"
          : "プレート等深線（浅い → 深い）", "legend-plate-depth"]]
        : [])
    ];
    if (data?.earthquakeMapView === "world") {
      return [
        ["発生から1時間以内（USGS）", "", WORLD_EARTHQUAKE_RECENT_COLOR],
        ["発生から1時間超（USGS）", "", WORLD_EARTHQUAKE_MARKER_COLOR],
        ["選択中の震央", "legend-selected-epicenter", WORLD_EARTHQUAKE_SELECTED_COLOR],
        ...mapLayerLegend
      ];
    }
    if (isHypocenterDistribution) {
      const depthLegend = HYPOCENTER_DEPTH_STOPS.map((stop, index) => [
        index === 0
          ? `震源の深さ：浅い・${stop.depthKm}km`
          : index === HYPOCENTER_DEPTH_STOPS.length - 1
            ? `${stop.depthKm}km・深い`
            : `${stop.depthKm}km`,
        "legend-hypocenter-depth",
        stop.color
      ]);
      return [
        ...depthLegend,
        ["深さ不明", "legend-hypocenter-depth", HYPOCENTER_UNKNOWN_DEPTH_COLOR],
        ...mapLayerLegend
      ];
    }
    return [
      ...((data?.eewEvents ?? (data?.eew ? [data.eew] : [])).some(event => !event.isCancel && event.warnAreas?.some(area => isEewWarningArea(event, area)))
        ? [["緊急地震速報の警報対象地域", "", EEW_WARNING_AREA_COLOR]] : []),
      ...tsunamiLegend,
      ...tsunamiObservationLegend,
      ...tideStationLegend,
      ...(isTsunamiView
        ? (data?.tsunami?.earthquakes?.length ? [["津波の原因となった地震", "legend-earthquake-center"]] : [])
        : legendsByTab.earthquake),
      ...mapLayerLegend,
      ...(isTsunamiView ? [] : EARTHQUAKE_INTENSITY_LEVELS.map((level) => [level.label, "", level.color]))
    ];
  }
  return legendsByTab[tabId] ?? [];
}

function renderKikikuruLayerTabs() {
  const root = document.getElementById("kikikuru-layer-tabs");
  if (!root) return;
  root.hidden = true;
  root.innerHTML = "";
}

function renderRadarOverlayTabs(tab, state) {
  const root = document.getElementById("radar-overlay-tabs");
  if (!root) return;
  root.hidden = tab.id !== "radar";
  if (root.hidden) return;

  const selected = getActiveRadarOverlay(state);
  if (!root.firstElementChild) {
    root.innerHTML = buildRadarOverlayButtons(selected);
    initializeMobileDockSegmentIndicators(root);
    return;
  }
  syncRadarOverlayButtons(root, selected);
  if (!root.classList.contains("is-dragging")) syncMobileDockSegmentIndicator(root);
}
function renderAmedasSubTabs(tab, activeMetricId) {
  const root = document.getElementById("amedas-sub-tabs");
  if (!root) return;

  const isAmedas = tab.id === "amedas";
  root.hidden = !isAmedas;
  if (!isAmedas) return;

  [...root.querySelectorAll(".amedas-sub-button")].forEach((button) => {
    const active = button.dataset.amedasMetric === activeMetricId;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  window.requestAnimationFrame(() => syncMobileDockSegmentIndicator(root));
}

function buildAmedasPrecipitationLegend(periodId) {
  const period = getAmedasPrecipitationPeriod(periodId);
  const levels = getAmedasDisplayLevels("precipitation", period.id);
  const isEnglish = getCurrentLanguage() === "en";
  const periodLabel = isEnglish ? period.primary : period.label;
  const title = isEnglish ? `${periodLabel} precipitation` : `${periodLabel}降水量`;

  return `<section class="amedas-precipitation-legend" aria-label="${escapeHtml(title)}">${levels.map((level) => `
    <div class="legend-item">
      <span class="legend-swatch" style="background:${escapeHtml(level.color)}"></span>
      ${escapeHtml(formatLegendLabelWithUnit(localizeText(level.label), "mm"))}
    </div>
  `).join("")}</section>`;
}

function renderWarningViewTabs(tab, warningView) {
  const root = document.getElementById("warning-view-tabs");
  if (!root) return;
  const isWarnings = tab.id === "warnings";
  root.hidden = !isWarnings;
  if (!isWarnings) {
    root.innerHTML = "";
    return;
  }

  const options = getWarningViewOptions(warningView);
  const currentButtons = [...root.querySelectorAll("[data-kikikuru-layer]")];
  const canReuseButtons = currentButtons.length === options.length
    && currentButtons.every((button, index) => button.dataset.kikikuruLayer === options[index]?.id);

  if (canReuseButtons) {
    currentButtons.forEach((button, index) => {
      const option = options[index];
      button.classList.toggle("active", option.active);
      button.setAttribute("aria-selected", option.active ? "true" : "false");
      button.disabled = option.active;
      button.textContent = localizeWarningDisplayText(option.label);
    });
    syncMobileDockSegmentIndicator(root);
    return;
  }

  root.innerHTML = options.map((option) => `
    <button type="button" role="tab" class="mobile-dock-action${option.active ? " active" : ""}" data-kikikuru-layer="${escapeHtml(option.id)}" aria-selected="${option.active ? "true" : "false"}"${option.active ? " disabled" : ""}>${escapeHtml(localizeWarningDisplayText(option.label))}</button>
  `).join("");
  root.classList.add("is-initializing");
  syncMobileDockSegmentIndicator(root);
  window.requestAnimationFrame(() => root.classList.remove("is-initializing"));
}

function renderAmedasPrecipitationPeriods(tab, activeMetricId, activePeriodId) {
  const root = document.getElementById("amedas-precipitation-periods");
  if (!root) return;

  const shouldShow = tab.id === "amedas" && activeMetricId === "precipitation";
  root.hidden = !shouldShow;
  if (!shouldShow) {
    root.innerHTML = "";
    return;
  }

  const activePeriod = getAmedasPrecipitationPeriod(activePeriodId);
  const isEnglish = getCurrentLanguage() === "en";
  root.innerHTML = AMEDAS_PRECIPITATION_PERIODS.map((period) => `
    <button
      type="button"
      class="amedas-precipitation-period-button${period.id === activePeriod.id ? " active" : ""}"
      data-amedas-precipitation-period="${escapeHtml(period.id)}"
      aria-pressed="${period.id === activePeriod.id ? "true" : "false"}"
    >${escapeHtml(isEnglish ? period.primary : period.label)}</button>
  `).join("");
  window.requestAnimationFrame(() => syncMobileDockSegmentIndicator(root));
}

function getRadarTimeReadout(value, prefix, status = "ok", preserveZeroSeconds = false) {
  const raw = String(value ?? "").trim();
  const available = raw && raw !== "--";
  const date = available ? compactWeatherDateLabel(raw) : "--";
  const suffix = !available && status === "loading" ? localizeText("取得中") : !available && status === "error" ? localizeText("取得失敗") : "";
  return {
    time: available ? compactWeatherTimeLabel(raw, preserveZeroSeconds) : "--:--",
    caption: [localizeText(prefix), date !== "--" ? date : suffix].filter(Boolean).join(" · "),
    fullText: localizeText(prefix) + ": " + (available ? raw : suffix || "--")
  };
}

function buildRadarTimelineRange(frames, getLabel, preserveZeroSeconds = false) {
  if (!frames.length) return '<span>--</span><span>--</span>';
  const endpoint = frame => {
    const raw = getLabel(frame);
    const date = compactWeatherDateLabel(raw);
    return (date === "--" ? "" : date + " ") + compactWeatherTimeLabel(raw, preserveZeroSeconds);
  };
  return '<span>' + escapeHtml(endpoint(frames[0])) + '</span><span>'
    + escapeHtml(frames.length === 1 ? localizeText("1時刻のみ") : endpoint(frames.at(-1))) + '</span>';
}

function renderRadarControls(tab, state) {
  const root = document.getElementById("radar-time-controls");
  const slider = document.getElementById("radar-time-slider");
  const label = document.getElementById("radar-time-label");
  const kind = document.getElementById("radar-time-kind");
  if (!root || !slider || !label || !kind) return;

  const isRadar = tab.id === "radar";
  const isSatellite = Boolean(state.weatherChartSatellite?.enabled ?? state.data?.weatherChartSatellite?.enabled);
  root.hidden = !isRadar;
  root.classList.toggle("weather-chart-active", isRadar && (Boolean(state.weatherChartEnabled) || isSatellite));
  root.classList.toggle("lightning-active", isRadar && Boolean(state.lightningEnabled));
  if (!isRadar || isSatellite || state.weatherChartEnabled) return;

  const isLightning = Boolean(state.lightningEnabled);
  const weatherDistributionMode = state.weatherDistributionMode ?? state.data?.weatherDistributionMode ?? null;
  const isWeatherDistribution = Boolean(weatherDistributionMode);
  const timelineData = isWeatherDistribution
    ? (state.weatherDistribution ?? state.data?.weatherDistribution)
    : (isLightning ? (state.lightning ?? state.data?.lightning) : state.data);
  const frames = timelineData?.frames ?? [];
  const activeIndex = clampIndex(timelineData?.activeFrameIndex ?? 0, frames.length);
  const activeFrame = frames[activeIndex] ?? null;
  const currentIndex = isWeatherDistribution ? -1 : findLatestRadarObservationIndex(frames);
  const timelineFrames = frames.map((frame, frameIndex) => ({
    ...frame,
    isCurrent: frameIndex === currentIndex
  }));

  slider.max = String(Math.max(0, frames.length - 1));
  slider.value = String(activeIndex);
  const distributionLabel = getWeatherDistributionLabel(weatherDistributionMode);
  slider.setAttribute(
    "aria-label",
    isWeatherDistribution
      ? `${distributionLabel}の時刻を選択`
      : (isLightning ? "雷の時刻を選択" : "雨雲レーダーの時刻を選択")
  );
  const timelineStatus = isWeatherDistribution
    ? state.weatherDistributionStatus
    : (isLightning ? state.lightningStatus : state.status);
  slider.disabled = frames.length <= 1 || timelineStatus === "loading" || timelineStatus === "error";
  renderWeatherTimeTimeline(
    document.getElementById("radar-time-timeline"),
    timelineFrames,
    activeIndex,
    (frame) => compactWeatherTimeLabel(frame?.label)
  );

  const timeLabelPrefix = isWeatherDistribution
    ? "対象時刻"
    : (isLightning ? "表示時刻" : (activeFrame?.isForecast ? "予測時刻" : "更新時刻"));
  const readout = getRadarTimeReadout(activeFrame?.label, timeLabelPrefix, timelineStatus);
  label.textContent = readout.time;
  label.title = readout.fullText;
  label.setAttribute("aria-label", readout.fullText);
  slider.setAttribute("aria-valuetext", readout.fullText);
  const caption = document.getElementById("radar-time-caption");
  if (caption) caption.textContent = readout.caption;
  const range = document.getElementById("radar-time-range");
  if (range) range.innerHTML = buildRadarTimelineRange(frames, frame => frame?.label);
  kind.textContent = isWeatherDistribution ? "予報" : getRadarFrameKindLabel(activeFrame);
  kind.classList.toggle("forecast", isWeatherDistribution || Boolean(activeFrame?.isForecast));

  const radarPlaying = isWeatherDistribution
    ? Boolean(state.weatherDistributionPlaying)
    : (isLightning ? Boolean(state.lightningPlaying) : Boolean(state.radarPlaying));
  const stepLabel = isWeatherDistribution
    ? "予報"
    : "時刻";
  const previousButton = document.getElementById("radar-prev");
  const nextButton = document.getElementById("radar-next");
  const latestButton = document.getElementById("radar-now");
  if (previousButton) {
    const text = `前の${stepLabel}`;
    previousButton.setAttribute("aria-label", text);
    previousButton.setAttribute("title", text);
    previousButton.disabled = slider.disabled || activeIndex <= 0;
  }
  if (nextButton) {
    const text = `次の${stepLabel}`;
    nextButton.setAttribute("aria-label", text);
    nextButton.setAttribute("title", text);
    nextButton.disabled = slider.disabled || activeIndex >= frames.length - 1;
  }
  if (latestButton) {
    const text = isWeatherDistribution ? "現在に最も近い予報" : "現在";
    latestButton.setAttribute("aria-label", text);
    latestButton.setAttribute("title", text);
    latestButton.disabled = slider.disabled || (currentIndex >= 0 && activeIndex === currentIndex && !radarPlaying);
  }
  document.getElementById("radar-play")?.classList.toggle("playing", radarPlaying);
  const playButton = document.getElementById("radar-play");
  if (playButton) {
    const label = radarPlaying ? "停止" : "再生";
    playButton.setAttribute("aria-label", label);
    playButton.setAttribute("title", label);
    playButton.setAttribute("aria-pressed", String(radarPlaying));
    playButton.disabled = slider.disabled;
    const text = playButton.querySelector("span");
    if (text) text.textContent = localizeText(label);
  }
}

function renderHimawariCredit(product) {
  const { label, url } = getHimawariCredit(product);
  return `<a class="himawari-source-credit" href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(localizeText(label))}</a>`;
}

function renderHimawariDetails(satellite) {
  const { product, radarOverlayEnabled, radarOverlayTime, weatherChartOverlayEnabled, weatherChartFrame } = satellite;
  const overlays = [
    ["radar", radarOverlayEnabled, "雨雲", radarOverlayTime],
    ["weather-chart", weatherChartOverlayEnabled, "天気図", weatherChartFrame?.latestTime]
  ];
  const description = product === "visible" || product === "true-color"
    ? "夜間の領域は暗く表示されます。"
    : product === "cloud-top" ? "暖色は雲頂の高い領域を示します。" : "";
  const overlayGroup = escapeHtml(localizeText("重ねる情報"));
  return `<div class="himawari-overlay-controls" role="group" aria-label="${overlayGroup}">
    <span>${overlayGroup}</span>
    ${overlays.map(([id, enabled, label]) => {
      const name = escapeHtml(localizeText(label));
      return `<div class="settings-switch-row">
        <span>${name}</span>
        <button class="settings-switch" type="button" role="switch" aria-checked="${Boolean(enabled)}"
          aria-label="${name}" data-satellite-layer="${id}"></button>
      </div>`;
    }).join("")}
  </div><div class="himawari-source-details">${renderHimawariCredit(product)}
    ${description ? `<span>${escapeHtml(localizeText(description))}</span>` : ""}
    ${overlays.filter(([, enabled]) => enabled).map(([, , label, time]) =>
      `<span>${escapeHtml(localizeText(label))} ${escapeHtml(time ? formatWarningTime(time) : localizeText("対応する時刻なし"))}</span>`).join("")}
  </div>`;
}

function renderWeatherChartControls(tab, enabled = false, status = "idle", weatherChart = null, playing = false, satellite = null) {
  const root = document.getElementById("weather-chart-controls");
  if (!root) return;
  const isSatellite = Boolean(satellite?.enabled);
  root.hidden = tab.id !== "radar" || !(enabled || isSatellite);
  if (root.hidden) { root.innerHTML = ""; return; }
  const activeControl = document.activeElement;
  const focusedLayer = activeControl?.closest("#weather-chart-controls") === root ? activeControl.dataset.satelliteLayer : "";
  const frames = isSatellite ? (satellite.frames ?? []) : (Array.isArray(weatherChart?.frames) ? weatherChart.frames : weatherChart?.featureCount > 0 ? [weatherChart] : []);
  const activeIndex = clampIndex((isSatellite ? satellite.activeFrameIndex : weatherChart?.activeFrameIndex) ?? 0, frames.length);
  const activeFrame = frames[activeIndex] ?? null;
  const currentIndex = isSatellite ? frames.length - 1 : findLatestWeatherChartAnalysisIndex(frames);
  const timelineStatus = isSatellite ? satellite.status : status;
  const running = isSatellite ? Boolean(satellite.playing) : Boolean(playing);
  const disabled = frames.length <= 1 || ["loading", "error"].includes(timelineStatus);
  const getTime = frame => isSatellite ? (frame?.observedAt ?? "--") : frame?.latestTime ? formatWarningTime(frame.latestTime) : "--";
  const prefix = activeFrame?.chartKind === "forecast" ? "予測時刻" : "表示時刻";
  const readout = getRadarTimeReadout(getTime(activeFrame), prefix, timelineStatus, isSatellite);
  const satelliteLabel = isSatellite ? (HIMAWARI_PRODUCTS[satellite.product]?.label ?? "衛星観測") : "";
  const kindText = isSatellite ? satelliteLabel : getWeatherChartFrameKindLabel(activeFrame);
  const frameMeta = frames.map((frame, frameIndex) => ({
    timeText: getTime(frame),
    kindText: isSatellite ? satelliteLabel : getWeatherChartFrameKindLabel(frame),
    prefix: frame?.chartKind === "forecast" ? "予測時刻" : "表示時刻",
    isForecast: frame?.chartKind === "forecast",
    isCurrent: frameIndex === currentIndex,
    timelineLabel: compactWeatherTimeLabel(getTime(frame), isSatellite)
  }));
  const timeline = buildWeatherTimeTimelineMarkup(frameMeta, activeIndex, frame => frame.timelineLabel,
    '<input id="weather-chart-time-slider" class="weather-time-range" type="range" min="0" max="' + Math.max(0, frames.length - 1)
      + '" value="' + activeIndex + '" ' + (disabled ? 'disabled ' : '') + (isSatellite ? 'data-weather-satellite-slider ' : '')
      + 'data-frame-count="' + frames.length + '" data-frame-meta="' + escapeHtml(JSON.stringify(frameMeta))
      + '" aria-label="' + (isSatellite ? '雲画像の時刻を選択' : '天気図の時刻を選択') + '" aria-valuetext="' + escapeHtml(readout.fullText) + '" />');
  const actions = [["prev", "前へ", disabled || activeIndex <= 0], ["play", running ? "停止" : "再生", disabled], ["latest", "最新", disabled || (activeIndex === currentIndex && !running)], ["next", "次へ", disabled || activeIndex >= frames.length - 1]];
  root.innerHTML = '<div class="weather-chart-head"><div class="radar-time-meta"><div class="radar-time-reading"><span class="radar-time-caption">'
    + escapeHtml(readout.caption) + '</span><strong title="' + escapeHtml(readout.fullText) + '">' + escapeHtml(readout.time)
    + '</strong></div><span class="weather-chart-kind' + (activeFrame?.chartKind === "forecast" ? ' forecast' : '') + '">' + escapeHtml(localizeText(kindText))
    + '</span></div></div>' + timeline + '<div class="radar-timeline-range" aria-hidden="true">' + buildRadarTimelineRange(frames, getTime, isSatellite) + '</div><div class="weather-chart-actions">'
    + actions.map(([action, label, inactive]) => '<button class="radar-action-button' + (action === "play" && running ? ' playing' : '') + '" type="button" data-weather-'
      + (isSatellite ? 'satellite' : 'chart') + '-action="' + action + '" aria-label="' + escapeHtml(localizeText(label)) + '" title="' + escapeHtml(localizeText(label))
      + '"' + (action === "play" ? ' aria-pressed="' + running + '"' : '') + (inactive ? ' disabled' : '') + '><span>' + escapeHtml(localizeText(label)) + '</span></button>').join("") + '</div>'
    + (isSatellite ? renderHimawariDetails(satellite) : "");
  if (focusedLayer) root.querySelector(`[data-satellite-layer="${focusedLayer}"]`)?.focus({ preventScroll: true });
}

function renderTyphoonSelector(tab, state) {
  const root = document.getElementById("typhoon-selector");
  if (!root) return;

  const typhoons = state.data?.typhoons ?? [];
  const shouldShow = tab.id === "typhoon"
    && state.status === "ok"
    && typhoons.length > 0;
  root.hidden = !shouldShow;
  if (!shouldShow) {
    root.innerHTML = "";
    return;
  }

  const { activeIndex, activeTyphoon } = getActiveTyphoonSelection(typhoons, state.data?.selectedTyphoonId);
  const nextIndex = typhoons.length > 1 ? (activeIndex + 1) % typhoons.length : activeIndex;
  const nextTyphoon = typhoons[nextIndex] ?? activeTyphoon;
  const nextId = String(nextTyphoon?.id ?? `typhoon-${nextIndex}`);
  const name = activeTyphoon.details?.name ?? activeTyphoon.name ?? `台風 ${activeIndex + 1}`;
  const time = activeTyphoon.updatedAt
    ? `<span class="typhoon-select-updated">発表 ${escapeHtml(activeTyphoon.updatedAt)}</span>`
    : "";
  const count = typhoons.length > 1
    ? `<em class="typhoon-select-count" aria-hidden="true">${activeIndex + 1}/${typhoons.length}</em>`
    : "";
  const nextName = nextTyphoon?.details?.name ?? nextTyphoon?.name ?? `台風 ${nextIndex + 1}`;
  root.innerHTML = `
    <button
      type="button"
      class="typhoon-select-button active typhoon-select-button-cycle"
      data-typhoon-id="${escapeHtml(nextId)}"
      aria-label="${escapeHtml(typhoons.length > 1 ? `次の台風 ${nextName} に切り替え` : `${name} を表示`)}"
    >
      <div class="typhoon-select-text">
        <strong>${escapeHtml(name)}</strong>
        ${time}
      </div>
      ${count}
    </button>
  `;
}

export function setupWarningAreaSelection(options = {}) {
  warningAreaSelectionOptions = options;
  const root = document.getElementById("warning-detail-list");
  if (!root) return;

  document.getElementById("sidebar")?.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("[data-current-location-area-code]");
    if (!button?.dataset.currentLocationAreaCode) return;
    selectWarningArea(button.dataset.currentLocationAreaCode, {
      scroll: true, openModal: true, areaName: button.dataset.currentLocationAreaName
    });
  });

  root.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const groupToggle = event.target.closest("[data-warning-group-toggle]");
    if (groupToggle?.dataset.warningGroupToggle) {
      toggleWarningGroup(root, groupToggle.dataset.warningGroupToggle);
      return;
    }
    const riverRow = event.target.closest("[data-river-flood-id]");
    if (riverRow?.dataset.riverFloodId) {
      openRiverFloodModal(riverRow.dataset.riverFloodId);
      return;
    }
    const row = event.target.closest(".warning-area-row");
    if (!row?.dataset.warningAreaCode) return;
    selectWarningArea(row.dataset.warningAreaCode, { scroll: false, openModal: true });
  });

  window.addEventListener("weather-warning-area-select", (event) => {
    const { areaCode, areaName, lookupOutlook } = event.detail ?? {};
    if (areaCode) selectWarningArea(areaCode, { scroll: true, openModal: true, areaName: lookupOutlook ? areaName : "" });
  });

  window.addEventListener("river-flood-select", (event) => {
    openRiverFloodModal(event.detail?.reportId, event.detail);
  });

  document.getElementById("warning-modal")?.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-warning-modal-close]")) closeWarningModal();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeWarningModal();
  });
}

function setWarningGroupExpanded(root, groupKey, expanded, { focus = false } = {}) {
  const group = root.querySelector(`[data-warning-group="${cssEscape(groupKey)}"]`);
  const button = group?.querySelector("[data-warning-group-toggle]");
  const body = group?.querySelector(".warning-prefecture-body");
  if (!group || !button || !body) return;

  if (expanded && !body.firstElementChild) {
    const entry = activeWarningGroupsByKey.get(groupKey);
    if (entry) body.innerHTML = `<div class="warning-prefecture-body-inner">${buildWarningAreaRowsMarkup(entry.group, entry.warningView)}</div>`;
  }

  group.classList.toggle("is-open", expanded);
  button.setAttribute("aria-expanded", expanded ? "true" : "false");
  body.setAttribute("aria-hidden", expanded ? "false" : "true");
  if (expanded) expandedWarningGroupKey = groupKey;
  if (focus) button.focus({ preventScroll: true });
}

function toggleWarningGroup(root, groupKey) {
  const group = root.querySelector(`[data-warning-group="${cssEscape(groupKey)}"]`);
  const shouldOpen = !group?.classList.contains("is-open");
  root.querySelectorAll(".warning-prefecture-group.is-open").forEach((openGroup) => {
    if (openGroup.dataset.warningGroup !== groupKey) {
      setWarningGroupExpanded(root, openGroup.dataset.warningGroup, false);
    }
  });
  setWarningGroupExpanded(root, groupKey, shouldOpen);
  if (!shouldOpen && expandedWarningGroupKey === groupKey) expandedWarningGroupKey = "";
}

function ensureWarningAreaGroupOpen(root, areaCode) {
  const groupKey = warningGroupKeyByAreaCode.get(String(areaCode));
  if (!groupKey) return;
  root.querySelectorAll(".warning-prefecture-group.is-open").forEach((openGroup) => {
    if (openGroup.dataset.warningGroup !== groupKey) {
      setWarningGroupExpanded(root, openGroup.dataset.warningGroup, false);
    }
  });
  setWarningGroupExpanded(root, groupKey, true);
}

function selectWarningArea(areaCode, { scroll, openModal, areaName } = {}) {
  const root = document.getElementById("warning-detail-list");
  if (!root || root.hidden) return;
  selectedWarningAreaCode = String(areaCode);

  root.querySelectorAll(".warning-area-row.selected").forEach((row) => {
    row.classList.remove("selected");
  });

  ensureWarningAreaGroupOpen(root, selectedWarningAreaCode);
  const row = root.querySelector(`[data-warning-area-code="${cssEscape(selectedWarningAreaCode)}"]`);
  row?.classList.add("selected");

  const isStatus = lastWarningDetailsView === "status";
  const area = activeWarningAreasByCode.get(selectedWarningAreaCode);
  const fallbackName = area?.areaName ?? areaName;
  const fallbackArea = isStatus && lastWarningDetailsStatus === "ok" && fallbackName
    ? { areaName: fallbackName, prefecture: area?.prefecture ?? getPrefectureNameByCode(areaCode) }
    : null;
  if (openModal && (area || fallbackArea)) {
    const request = { areaCode: selectedWarningAreaCode, fallbackArea, failed: false };
    selectedWarningRequest = request;
    const details = warningAreaSelectionOptions.onDetailRequest?.(request.areaCode);
    openWarningModal(request.areaCode, { resetScroll: true });
    if (isStatus) {
      const showFailure = () => {
        if (selectedWarningRequest !== request) return;
        request.failed = true;
        refreshOpenWarningModal();
      };
      Promise.resolve(details).then((data) => {
        if (!hasLoadedWarningOutlook(data, request.areaCode)) showFailure();
      }, showFailure);
    }
  }
  if (!scroll || !row) return;

  const rootRect = root.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  root.scrollBy({
    top: rowRect.top - rootRect.top - root.clientHeight * 0.38,
    behavior: "smooth"
  });
}

export function renderMobileContextDock(tab, state, context = {}) {
  const root = document.getElementById("mobile-context-dock");
  if (!root) return;

  const communityReportButton = document.getElementById("community-report-map-open");
  if (communityReportButton) communityReportButton.hidden = tab.id !== "radar";
  root.hidden = false;
  if (mobileRadarDockSliding && tab.id === "radar" && root.dataset.tab === "radar") return;
  if (
    mobileVolcanoAshSliderDragging
    && tab.id === "earthquake"
    && state.earthquakeContentMode === "volcano"
    && root.dataset.tab === "earthquake"
  ) return;
  const switchRowSelector = '.mobile-dock-switch-row:not([aria-hidden="true"] *)';
  const previousSwitchRow = root.dataset.tab === tab.id ? root.querySelector(switchRowSelector) : null;
  const previousSlot = previousSwitchRow?.querySelector(".mobile-dock-switch-slot");
  const previousSlotStyle = previousSlot ? getComputedStyle(previousSlot) : null;
  const previousWidth = parseFloat(previousSlotStyle?.width) || 0;
  const previousTransform = previousSlotStyle?.transform;
  const previousMotion = previousSlot?.getAnimations?.().find((motion) => motion.id === "mobile-dock-switch-slot");
  const previousFrames = previousMotion?.effect?.getKeyframes();
  const previousTime = previousMotion?.currentTime;
  if (previousMotion) {
    previousMotion.onfinish = null;
    previousMotion.cancel();
  }
  root.dataset.tab = tab.id;
  const showAmedasChart = tab.id === "amedas" && Boolean(state.selectedAmedasStationId && state.amedasSummaryChartVisible);
  root.classList.toggle("has-amedas-chart", showAmedasChart);
  const focusSelector = tab.id === "radar" ? getMobileWeatherFocusSelector(root) : "";
  const markup = buildMobileContextDockContent(tab, state, context);
  const radarSwitch = tab.id === "radar" ? updateRadarMobileDock(root, markup) : null;
  if (!radarSwitch) root.innerHTML = markup;
  const summaryChart = root.querySelector("#amedas-summary-chart");
  if (summaryChart) renderAmedasDailyChart(tab, state, context.amedasMetric ?? getAmedasMetric(state.amedasMetric), summaryChart, { compact: true });
  if (root.querySelector(".mobile-dock-earthquake-summary-track")) {
    applyMobileEarthquakeSummaryPage(root, { animate: false });
  } else {
    delete root.dataset.mobileEarthquakeSummaryPage;
    root.style.removeProperty("--mobile-summary-drag-x");
  }
  if (focusSelector) root.querySelector(focusSelector)?.focus({ preventScroll: true });
  if (radarSwitch) {
    if (!radarSwitch.classList.contains("is-dragging")) syncMobileDockSegmentIndicator(radarSwitch);
  } else initializeMobileDockSegmentIndicators(root);
  fitWorldEarthquakeHeadline(root);
  if (previousSwitchRow) {
    animateMobileDockSwitchSlot(root.querySelector(switchRowSelector), previousSlot, {
      width: previousWidth, transform: previousTransform, frames: previousFrames, time: previousTime
    });
  }
}

function updateRadarMobileDock(root, markup) {
  const current = root.querySelector(":scope > .mobile-dock-radar");
  const modeSwitch = current?.querySelector(".mobile-dock-mode-switch");
  const timeline = current?.querySelector(".mobile-dock-weather-timeline");
  if (!modeSwitch || !timeline) return null;

  const template = root.ownerDocument.createElement("template");
  template.innerHTML = markup;
  const next = template.content.firstElementChild;
  const nextTimeline = next?.querySelector(".mobile-dock-weather-timeline");
  const selected = next?.querySelector('.mobile-dock-mode-switch button[aria-pressed="true"]')?.dataset.radarOverlay;
  if (!nextTimeline || !selected) return null;

  // Loading and time changes only need to replace the timeline. Keeping the
  // mode controls mounted preserves the CSS transition and its glass lens.
  syncRadarOverlayButtons(modeSwitch, selected);
  current.setAttribute("aria-busy", next.getAttribute("aria-busy"));
  timeline.replaceWith(nextTimeline);
  return modeSwitch;
}

function syncRadarOverlayButtons(root, selected) {
  for (const button of root.querySelectorAll("button[data-radar-overlay]")) {
    const active = button.dataset.radarOverlay === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    button.disabled = active;
  }
}

function fitWorldEarthquakeHeadline(root) {
  fitSingleLineText(root.querySelector(".is-world-event .mobile-dock-earthquake-headline strong"));
}

function animateMobileDockSwitchSlot(row, previousSlot, previous) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  if (!row || typeof row.animate !== "function") return;
  const nextSlot = row.querySelector(".mobile-dock-switch-slot");
  const nextWidth = nextSlot ? parseFloat(getComputedStyle(nextSlot).width) || 0 : 0;
  if (Math.abs(previous.width - nextWidth) < 0.5) return;

  // Keep the outgoing controls visible during collapse while removing them from keyboard and pointer navigation.
  const slot = nextSlot ?? previousSlot;
  if (!nextSlot) {
    slot.inert = true;
    slot.setAttribute("aria-hidden", "true");
    row.append(slot);
  }

  const switches = [
    row.querySelector(":scope > .mobile-dock-segmented"),
    slot.querySelector(":scope > .mobile-dock-segmented")
  ];
  const syncIndicators = () => {
    for (const control of switches) {
      if (control?.isConnected && !control.classList.contains("is-dragging")) {
        syncMobileDockSegmentIndicator(control);
      }
    }
  };
  row.classList.add("is-switch-changing");
  const collapsedTransform = "scaleY(0.8)";
  const sameDestination = previous.frames && Math.abs(parseFloat(previous.frames.at(-1).width) - nextWidth) < 0.5;
  const frames = sameDestination ? previous.frames : [
    { width: `${previous.width}px`, transform: previous.transform ?? collapsedTransform },
    { width: `${nextWidth}px`, transform: nextSlot ? "none" : collapsedTransform }
  ];
  const animation = slot.animate(frames, {
    id: "mobile-dock-switch-slot", duration: 320, easing: "cubic-bezier(0.28, 0.24, 0.34, 1)", fill: "both"
  });
  if (sameDestination && Number.isFinite(previous.time)) animation.currentTime = previous.time;
  const refreshIndicator = () => {
    if (!slot.isConnected || animation.playState === "finished" || animation.playState === "idle") return;
    syncIndicators();
    window.requestAnimationFrame(refreshIndicator);
  };
  animation.onfinish = () => {
    if (!nextSlot) slot.remove();
    animation.cancel();
    row.classList.remove("is-switch-changing");
    syncIndicators();
  };
  refreshIndicator();
}

function initializeMobileDockSegmentIndicators(root) {
  const segments = getMobileDockSegmentedControls(root);
  segments.forEach((segment) => segment.classList.add("is-initializing"));
  syncMobileDockSegmentIndicators(root);
  window.requestAnimationFrame(() => {
    segments.forEach((segment) => segment.classList.remove("is-initializing"));
  });
}

export function syncMobileDockSegmentIndicators(root) {
  getMobileDockSegmentedControls(root).forEach(syncMobileDockSegmentIndicator);
}

function getMobileDockSegmentedControls(root) {
  if (!root) return [];
  const controls = [...root.querySelectorAll(".mobile-dock-segmented")];
  return root.matches(".mobile-dock-segmented") ? [root, ...controls] : controls;
}

function syncMobileDockSegmentIndicator(segment) {
  const buttons = [...segment.querySelectorAll("button")];
  const activeButton = buttons.find(isSegmentButtonActive) ?? buttons[0];
  if (!activeButton) return;
  segment.style.setProperty("--mobile-dock-indicator-x", `${activeButton.offsetLeft}px`);
  segment.style.setProperty("--mobile-dock-indicator-width", `${activeButton.offsetWidth}px`);
  segment.style.setProperty("--mobile-dock-drag-x", "0px");
}

function buildMobileContextDockContent(tab, state, { amedasMetric, warningView, activeKikikuruLayer, warningStatus } = {}) {
  if (tab.id === "radar") {
    const frames = state.data?.frames ?? [];
    const index = clampIndex(Number(state.data?.activeFrameIndex ?? 0), frames.length);
    const frame = frames[index] ?? null;
    return buildRadarMobileContextMarkup(frames, index, state.status, state);
  }
  if (tab.id === "amedas") {
    if (state.selectedAmedasStationId && state.amedasSummaryChartVisible) {
      const isEnglish = getCurrentLanguage() === "en";
      return `<div class="mobile-dock-amedas-chart" data-mobile-dock-control>
        <button type="button" class="mobile-dock-chart-close" data-mobile-dock-control data-amedas-summary-back aria-label="${isEnglish ? "Back to AMeDAS metrics" : "アメダスの項目選択に戻る"}"></button>
        <section id="amedas-summary-chart" class="amedas-temperature-chart is-summary-chart" aria-live="polite"></section>
      </div>`;
    }
    const metric = amedasMetric ?? getAmedasMetric(state.amedasMetric ?? state.data?.activeMetric);
    const precipitationPeriod = getAmedasPrecipitationPeriod(
      state.amedasPrecipitationPeriod ?? state.data?.precipitationPeriod
    );
    const precipitationPeriodIndex = AMEDAS_PRECIPITATION_PERIODS.findIndex(
      (period) => period.id === precipitationPeriod.id
    );
    const nextPrecipitationPeriod = AMEDAS_PRECIPITATION_PERIODS[
      (precipitationPeriodIndex + 1) % AMEDAS_PRECIPITATION_PERIODS.length
    ];
    const isPrecipitation = metric.id === "precipitation";
    const isEnglish = getCurrentLanguage() === "en";
    const nearest = findNearestAmedasPoint(state.data, state.currentLocation, metric.id);
    const nearestText = nearest
      ? `${nearest.name} ${formatAmedasRankingValue(nearest.value, metric)}`
      : getAmedasNearestFallbackText(state.currentLocation);
    const amedasLoadingLabel = state.status === "loading"
      ? "AMeDAS観測値を読み込み中"
      : (!nearest && state.currentLocation?.status === "loading" ? "現在地を読み込み中" : "");
    const localTemperature = metric.id === "temperature" ? state.localTemperature : null;
    const temperatureLoading = localTemperature?.loading && localTemperature.value == null && !localTemperature.range;
    const estimatedMarkup = localTemperature
      ? temperatureLoading ? buildMobileDockLoadingStatus("気温を読み込み中") : buildLocalTemperatureButton(localTemperature)
      : "";
    const nearestMarkup = estimatedMarkup || (amedasLoadingLabel
      ? buildMobileDockLoadingStatus(amedasLoadingLabel)
      : `<span class="mobile-dock-amedas-nearest amedas-observation-value${nearest ? "" : " is-muted"}" title="${escapeHtml(nearestText)}">${escapeHtml(nearestText)}</span>`);
    return `
      <div class="mobile-dock-content mobile-dock-amedas${isPrecipitation ? " has-precipitation-period" : ""}" aria-busy="${Boolean(temperatureLoading || (amedasLoadingLabel && !estimatedMarkup))}">
        <div class="mobile-dock-amedas-head">
          <span class="mobile-dock-kicker">アメダス</span>
          ${isPrecipitation ? `
            <button
              type="button"
              class="mobile-dock-amedas-period-cycle mobile-dock-cycle-button"
              data-mobile-dock-control
              data-amedas-precipitation-period="${escapeHtml(nextPrecipitationPeriod.id)}"
              aria-label="${escapeHtml(isEnglish
                ? `Rainfall period: ${precipitationPeriod.primary}. Change to ${nextPrecipitationPeriod.primary}`
                : `降水量の集計時間は${precipitationPeriod.label}。押すと${nextPrecipitationPeriod.label}に切り替え`)}"
            >${escapeHtml(isEnglish ? precipitationPeriod.primary : precipitationPeriod.label)}</button>
            ${nearestMarkup}
          ` : nearestMarkup}
        </div>
        <div class="mobile-dock-chip-grid mobile-dock-amedas-grid mobile-dock-segmented">
          ${AMEDAS_METRICS.map((item) => `
            <button type="button" class="mobile-dock-chip${item.id === metric.id ? " active" : ""}" data-mobile-dock-control data-mobile-amedas-metric="${escapeHtml(item.id)}" aria-pressed="${item.id === metric.id ? "true" : "false"}">${escapeHtml(item.label)}</button>
          `).join("")}
        </div>
      </div>
    `;
  }
  if (tab.id === "warnings") {
    return buildWarningMobileContextMarkup(warningView, activeKikikuruLayer, warningStatus);
  }
  if (tab.id === "typhoon") {
    return buildTyphoonMobileContextMarkup(state.data ?? {}, state.status);
  }
  if (tab.id === "earthquake") {
    if (state.earthquakeContentMode === "volcano" || state.data?.earthquakeContentMode === "volcano") {
      return buildVolcanoMobileContextMarkup(state);
    }
    if (!state.data?.eew && state.data?.earthquakeView === "distribution") {
      return buildEarthquakeDistributionMobileContextMarkup(state.data);
    }
    if (!state.data?.eew && state.data?.earthquakeView === "history") {
      return buildEarthquakeArchiveMobileContextMarkup(state.data);
    }
    const earthquakes = state.data?.earthquakes ?? [];
    const earthquake = state.data?.selectedEarthquake ?? earthquakes[0];
    if (state.recentEarthquakeScope === "world" && !state.data?.eew) {
      return buildMobileEarthquakeSummaryCarousel({
        containerClass: "mobile-dock-content mobile-dock-earthquake mobile-dock-earthquake-carousel",
        primaryAriaLabel: localizeText("世界の地震"),
        primaryDotLabel: localizeText("地震情報"),
        primaryMarkup: buildEarthquakeMobileRecentContent("world",
          buildWorldEarthquakeEventSummary(state.worldEarthquakeState, state.selectedWorldEarthquakeId)),
        earthquake,
        tsunami: state.data?.tsunami,
        tsunamiStatus: state.data?.tsunamiStatus,
        tideObservation: state.data?.tideObservation
      });
    }
    return buildEarthquakeMobileContextMarkup(
      earthquake,
      state.data?.tsunami,
      state.data?.tsunamiStatus,
      state.data?.tideObservation,
      state.recentEarthquakeStatus,
      state.data?.eew,
      state.data?.eewEvents,
      state.recentEarthquakeScope
    );
  }
  return buildMobileContextMarkup(tab.label ?? "情報", "詳細情報", "開く");
}

function buildTideObservationMobileContextMarkup(tideObservation = {}) {
  const heading = `<div class="mobile-tide-heading">${escapeHtml(localizeText("潮位観測"))}</div>`;
  const station = tideObservation.station;
  if (!station) {
    return `
      ${heading}
      <div class="mobile-dock-empty-message">${escapeHtml(localizeText("地図上の潮位観測点をタップしてください"))}</div>
    `;
  }
  const rangeHours = [1, 6, 12, 24].includes(Number(tideObservation.rangeHours))
    ? Number(tideObservation.rangeHours)
    : 24;
  const rangeIndex = TIDE_RANGE_OPTIONS.findIndex(([hours]) => hours === rangeHours);
  const [, rangeLabel] = TIDE_RANGE_OPTIONS[rangeIndex];
  const [nextRangeHours, nextRangeLabel] = TIDE_RANGE_OPTIONS[(rangeIndex + 1) % TIDE_RANGE_OPTIONS.length];
  const latest = tideObservation.latest;
  const latestTime = formatTideObservationTime(latest?.time);
  const observed = Number.isFinite(latest?.observed) ? `${formatTideValue(latest.observed)}cm` : "--";
  const deviation = Number.isFinite(latest?.deviation)
    ? `偏差 ${latest.deviation >= 0 ? "+" : ""}${formatTideValue(latest.deviation)}cm`
    : "偏差 --";
  const graph = tideObservation.status === "ok"
    ? buildTideObservationGraph(tideObservation, rangeHours)
    : `<div class="mobile-tide-graph-status">${tideObservation.status === "error"
      ? escapeHtml(tideObservation.error)
      : buildMobileDockLoadingStatus("潮位を読み込み中")}</div>`;

  return `
      <div class="mobile-dock-chart-head">
        ${heading}
        <button
          type="button"
          class="mobile-tide-period"
          data-mobile-dock-control
          data-tide-range-hours="${nextRangeHours}"
          aria-label="表示期間 ${escapeHtml(rangeLabel)}。タップで${escapeHtml(nextRangeLabel)}に変更"
        >${escapeHtml(rangeLabel)}</button>
        <button type="button" class="mobile-dock-chart-close" data-mobile-dock-control data-tide-observation-close aria-label="潮位グラフを閉じる"></button>
      </div>
      <div class="mobile-tide-content">
        <div class="mobile-tide-reading">
          <div class="mobile-tide-station">
            <strong>${escapeHtml(station.name)}</strong>
            <small>${escapeHtml([station.agency, latestTime].filter(Boolean).join(" / "))}</small>
          </div>
          <div class="mobile-tide-latest">
            <strong>${escapeHtml(observed)}</strong>
            <span>${escapeHtml(deviation)}</span>
          </div>
        </div>
        <div class="mobile-tide-body">${graph}</div>
      </div>
  `;
}

function buildTideObservationGraph(tideObservation, rangeHours) {
  const graph = createTideGraphGeometry(tideObservation, rangeHours, {
    width: 320,
    height: 72,
    includeReferencesInScale: false
  });
  if (!graph) {
    return '<div class="mobile-tide-graph-status">表示できる観測値がありません</div>';
  }

  const referenceLines = graph.references.map((reference) => `
    <line class="mobile-tide-reference ${reference.type}" x1="0" y1="${reference.y}" x2="${graph.width}" y2="${reference.y}"></line>
  `).join("");
  const includeDate = rangeHours >= 12;
  const startLabel = formatTideAxisTime(graph.points[0].time, includeDate);
  const endLabel = formatTideAxisTime(graph.points.at(-1).time, includeDate);
  return `
    <div class="mobile-tide-chart">
      <svg viewBox="0 0 ${graph.width} ${graph.height}" preserveAspectRatio="none" role="img" aria-label="${escapeHtml(`${stationGraphLabel(tideObservation.station)}の潮位グラフ`)}">
        ${[0.25, 0.5, 0.75].map((ratio) => `
          <line class="mobile-tide-grid" x1="0" y1="${(graph.height * ratio).toFixed(1)}" x2="${graph.width}" y2="${(graph.height * ratio).toFixed(1)}"></line>
        `).join("")}
        ${referenceLines}
        <polyline class="mobile-tide-astronomical" points="${graph.astronomicalPoints}"></polyline>
        <polyline class="mobile-tide-observed" points="${graph.observedPoints}"></polyline>
      </svg>
      <span class="mobile-tide-axis-start">${escapeHtml(startLabel)}</span>
      <span class="mobile-tide-axis-end">${escapeHtml(endLabel)}</span>
      <div class="mobile-tide-legend" aria-hidden="true"><span class="observed">実測</span><span class="astronomical">天文</span></div>
    </div>
  `;
}

function createTideGraphGeometry(
  tideObservation,
  rangeHours,
  { width, height, includeReferencesInScale }
) {
  const points = getTideObservationRangePoints(tideObservation, rangeHours);
  if (points.length < 2) return null;

  const allReferences = [
    ...TIDE_WARNING_CRITERIA.map((criterion) => ({
      type: criterion.type,
      label: criterion.label,
      value: tideObservation.station?.[criterion.stationKey]
    })),
    { type: "historical", label: "過去最高潮位", value: tideObservation.station?.historicalMaximum }
  ].filter((reference) => Number.isFinite(reference.value));
  const geometry = createTideSeriesGeometry(points, ["observed", "astronomical"], {
    width,
    height,
    extraValues: includeReferencesInScale
      ? allReferences.map((reference) => reference.value)
      : [],
    minimumPadding: 5
  });
  const references = allReferences
    .filter((reference) =>
      includeReferencesInScale
      || (reference.value >= geometry.minValue && reference.value <= geometry.maxValue)
    )
    .map((reference) => ({
      ...reference,
      y: geometry.y(reference.value).toFixed(1)
    }));

  return {
    ...geometry,
    references,
    observedPoints: geometry.polylines.observed,
    astronomicalPoints: geometry.polylines.astronomical
  };
}

function createTideDeviationGraphGeometry(tideObservation, rangeHours, { width, height }) {
  const points = getTideObservationRangePoints(tideObservation, rangeHours)
    .filter((point) => Number.isFinite(point.deviation));
  if (points.length < 2) return null;
  const geometry = createTideSeriesGeometry(points, ["deviation"], {
    width,
    height,
    extraValues: [0],
    minimumPadding: 2
  });
  return {
    ...geometry,
    deviationPoints: geometry.polylines.deviation,
    zeroY: geometry.y(0).toFixed(1)
  };
}

function getTideObservationRangePoints(tideObservation, rangeHours) {
  const latestMs = Date.parse(tideObservation.latest?.time ?? "");
  return (tideObservation.points ?? []).filter((point) => {
    const timeMs = Date.parse(point.time);
    return Number.isFinite(latestMs)
      && Number.isFinite(timeMs)
      && timeMs >= latestMs - rangeHours * 60 * 60 * 1000;
  });
}

function createTideSeriesGeometry(
  points,
  keys,
  { width, height, extraValues = [], minimumPadding = 1 }
) {
  const values = points.flatMap((point) => keys.map((key) => point[key]))
    .filter(Number.isFinite)
    .concat(extraValues.filter(Number.isFinite));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const padding = Math.max(minimumPadding, (rawMax - rawMin) * 0.12);
  const minValue = rawMin - padding;
  const maxValue = rawMax + padding;
  const startMs = Date.parse(points[0].time);
  const endMs = Date.parse(points.at(-1).time);
  const x = (time) => ((Date.parse(time) - startMs) / Math.max(1, endMs - startMs)) * width;
  const y = (value) => height - ((value - minValue) / Math.max(1, maxValue - minValue)) * height;
  const polylines = Object.fromEntries(keys.map((key) => [
    key,
    points
      .filter((point) => Number.isFinite(point[key]))
      .map((point) => `${x(point.time).toFixed(1)},${y(point[key]).toFixed(1)}`)
      .join(" ")
  ]));
  return { points, polylines, width, height, minValue, maxValue, x, y };
}

function buildTideObservationDedicatedDetailMarkup(tideObservation = {}) {
  const station = tideObservation.station;
  if (!station) {
    return `
      <section class="tide-dedicated-panel tide-dedicated-empty">
        <span>潮位観測</span>
        <h2>観測点を選択してください</h2>
        <p>地図上の潮位観測点をタップすると、実測潮位と警報基準を表示します。</p>
      </section>
    `;
  }

  const rangeHours = [1, 6, 12, 24].includes(Number(tideObservation.rangeHours))
    ? Number(tideObservation.rangeHours)
    : 24;
  const graph = tideObservation.status === "ok"
    ? createTideGraphGeometry(tideObservation, rangeHours, {
      width: 520,
      height: 232,
      includeReferencesInScale: true
    })
    : null;
  const deviationGraph = tideObservation.status === "ok"
    ? createTideDeviationGraphGeometry(tideObservation, rangeHours, {
      width: 520,
      height: 112
    })
    : null;
  const latest = tideObservation.latest;
  const latestValue = Number.isFinite(latest?.observed)
    ? `${formatTideValue(latest.observed)}cm`
    : "--";
  const latestDeviation = Number.isFinite(latest?.deviation)
    ? `${latest.deviation >= 0 ? "+" : ""}${formatTideValue(latest.deviation)}cm`
    : "--";
  const criteria = TIDE_WARNING_CRITERIA.map((criterion) => [
    criterion.type,
    criterion.label,
    station[criterion.stationKey]
  ]);
  const graphMarkup = graph ? `
    <div class="tide-dedicated-chart">
      <svg viewBox="0 0 600 290" role="img" aria-label="${escapeHtml(`${station.name}の潮位と警報基準`)}">
        <g transform="translate(62 18)">
          ${[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const value = graph.maxValue - (graph.maxValue - graph.minValue) * ratio;
            const y = graph.height * ratio;
            return `
              <line class="tide-detail-grid" x1="0" y1="${y.toFixed(1)}" x2="${graph.width}" y2="${y.toFixed(1)}"></line>
              <text class="tide-detail-axis-label" x="-9" y="${(y + 4).toFixed(1)}" text-anchor="end">${escapeHtml(formatTideValue(value))}</text>
            `;
          }).join("")}
          ${graph.references.map((reference) => {
            const labelY = Number(reference.y) < 15
              ? Number(reference.y) + 14
              : Number(reference.y) - 5;
            return `
              <line class="tide-detail-reference ${reference.type}" x1="0" y1="${reference.y}" x2="${graph.width}" y2="${reference.y}"></line>
              <text class="tide-detail-reference-label ${reference.type}" x="${graph.width - 5}" y="${labelY.toFixed(1)}" text-anchor="end">${escapeHtml(`${reference.label} ${formatTideValue(reference.value)}cm`)}</text>
            `;
          }).join("")}
          <polyline class="tide-detail-astronomical" points="${graph.astronomicalPoints}"></polyline>
          <polyline class="tide-detail-observed" points="${graph.observedPoints}"></polyline>
          <text class="tide-detail-axis-time" x="0" y="${graph.height + 20}">${escapeHtml(formatTideAxisTime(graph.points[0].time, rangeHours >= 12))}</text>
          <text class="tide-detail-axis-time" x="${graph.width}" y="${graph.height + 20}" text-anchor="end">${escapeHtml(formatTideAxisTime(graph.points.at(-1).time, rangeHours >= 12))}</text>
          <text class="tide-detail-axis-unit" x="-9" y="-5" text-anchor="end">cm</text>
        </g>
      </svg>
      <div class="tide-dedicated-legend" aria-hidden="true">
        <span class="observed">実測潮位</span>
        <span class="astronomical">天文潮位</span>
        <span class="level4">レベル4基準</span>
        <span class="level5">レベル5基準</span>
      </div>
    </div>
  ` : `<div class="tide-dedicated-status">${escapeHtml(
    tideObservation.status === "error"
      ? tideObservation.error || "潮位観測値を取得できませんでした"
      : "潮位観測値を取得中です"
  )}</div>`;
  const deviationGraphMarkup = deviationGraph ? `
    <section class="tide-deviation-section">
      <header>
        <div>
          <span>潮位偏差</span>
          <strong>実測潮位 − 天文潮位</strong>
        </div>
        <em>${escapeHtml(latestDeviation)}</em>
      </header>
      <div class="tide-deviation-chart">
        <svg viewBox="0 0 600 166" role="img" aria-label="${escapeHtml(`${station.name}の潮位偏差グラフ`)}">
          <g transform="translate(62 16)">
            ${[0, 0.5, 1].map((ratio) => {
              const value = deviationGraph.maxValue
                - (deviationGraph.maxValue - deviationGraph.minValue) * ratio;
              const y = deviationGraph.height * ratio;
              return `
                <line class="tide-detail-grid" x1="0" y1="${y.toFixed(1)}" x2="${deviationGraph.width}" y2="${y.toFixed(1)}"></line>
                <text class="tide-detail-axis-label" x="-9" y="${(y + 4).toFixed(1)}" text-anchor="end">${escapeHtml(formatSignedTideValue(value))}</text>
              `;
            }).join("")}
            <line class="tide-deviation-zero" x1="0" y1="${deviationGraph.zeroY}" x2="${deviationGraph.width}" y2="${deviationGraph.zeroY}"></line>
            <polyline class="tide-deviation-line" points="${deviationGraph.deviationPoints}"></polyline>
            <text class="tide-detail-axis-time" x="0" y="${deviationGraph.height + 20}">${escapeHtml(formatTideAxisTime(deviationGraph.points[0].time, rangeHours >= 12))}</text>
            <text class="tide-detail-axis-time" x="${deviationGraph.width}" y="${deviationGraph.height + 20}" text-anchor="end">${escapeHtml(formatTideAxisTime(deviationGraph.points.at(-1).time, rangeHours >= 12))}</text>
            <text class="tide-detail-axis-unit" x="-9" y="-4" text-anchor="end">cm</text>
          </g>
        </svg>
      </div>
      <p>プラスは実測潮位が天文潮位より高く、マイナスは低いことを示します。</p>
    </section>
  ` : "";

  return `
    <section class="tide-dedicated-panel">
      <header class="tide-dedicated-header">
        <div>
          <span>気象庁 潮位観測</span>
          <h2>${escapeHtml(station.name)}</h2>
          <small>${escapeHtml([station.agency, formatTideObservationTime(latest?.time)].filter(Boolean).join(" / "))}</small>
        </div>
        <div class="tide-dedicated-latest">
          <strong>${escapeHtml(latestValue)}</strong>
          <span>偏差 ${escapeHtml(latestDeviation)}</span>
        </div>
      </header>
      <div class="tide-dedicated-range" role="group" aria-label="潮位グラフの表示期間">
        ${TIDE_RANGE_OPTIONS.map(([hours, label]) => `
          <button type="button" data-tide-range-hours="${hours}" class="${hours === rangeHours ? "active" : ""}" aria-pressed="${hours === rangeHours}">${label}</button>
        `).join("")}
      </div>
      ${graphMarkup}
      ${deviationGraphMarkup}
      <div class="tide-dedicated-criteria">
        ${criteria.map(([type, label, value]) => `
          <article class="${type}">
            <span>${label}</span>
            <strong>${Number.isFinite(value) ? `${escapeHtml(formatTideValue(value))}cm` : "未公表"}</strong>
          </article>
        `).join("")}
      </div>
      <p class="tide-dedicated-note">観測値は速報値です。機器や通信の状態により異常値を含む場合があります。</p>
      <a class="tide-dedicated-source" href="${escapeHtml(tideObservation.sourceUrl ?? "https://www.jma.go.jp/bosai/tidelevel/")}" target="_blank" rel="noreferrer">気象庁の潮位観測情報を開く</a>
    </section>
  `;
}

function stationGraphLabel(station) {
  return String(station?.name ?? "選択地点");
}

function formatTideValue(value) {
  return Number(value).toFixed(Math.abs(Number(value)) < 10 ? 1 : 0);
}

function formatSignedTideValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";
  return `${number > 0 ? "+" : ""}${formatTideValue(number)}`;
}

function formatTideObservationTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

function formatTideAxisTime(value, includeDate = false) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "--:--";
  const time = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
  if (!includeDate) return time;
  const day = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric"
  }).format(date);
  return `${day} ${time}`;
}

function buildTyphoonMobileContextMarkup(data = {}, status = "ok") {
  const isEnglish = getCurrentLanguage() === "en";
  return `
    <section class="mobile-dock-typhoon-summary" aria-label="${isEnglish ? "Typhoon information" : "台風情報"}">
      <header class="mobile-dock-typhoon-heading">
        <span>${isEnglish ? "JMA" : "気象庁"}</span>
        ${buildTyphoonMobileSelector(data)}
      </header>
      ${buildTyphoonMobilePageMarkup(data, status)}
    </section>
  `;
}

function buildTyphoonMobileSelector(data) {
  const typhoons = data.typhoons ?? [];
  if (typhoons.length < 2 || data.hasTyphoon === false) return "";
  const { activeIndex } = getActiveTyphoonSelection(typhoons, data.selectedTyphoonId);
  const nextIndex = (activeIndex + 1) % typhoons.length;
  const next = typhoons[nextIndex];
  const nextName = next.details?.name ?? next.name ?? `台風 ${nextIndex + 1}`;
  return `<button type="button" class="mobile-dock-typhoon-switch" data-mobile-dock-control data-typhoon-id="${escapeHtml(String(next.id ?? `typhoon-${nextIndex}`))}" aria-label="${escapeHtml(`次の台風 ${nextName} に切り替え`)}">${activeIndex + 1}/${typhoons.length} <span aria-hidden="true">›</span></button>`;
}

function buildTyphoonMobilePageMarkup(data, status) {
  const typhoons = data.typhoons ?? [];
  if (status === "loading" && !typhoons.length) {
    return `<div class="mobile-dock-content mobile-dock-typhoon" aria-busy="true">${buildMobileDockLoadingStatus("台風情報を読み込み中")}</div>`;
  }
  if (status === "error" && !typhoons.length) {
    return `<div class="mobile-dock-content mobile-dock-typhoon"><div class="mobile-dock-empty-message" role="status">${escapeHtml(localizeText("台風情報を取得できませんでした。"))}</div></div>`;
  }
  if (!typhoons.length || data.hasTyphoon === false) {
    return `<div class="mobile-dock-content mobile-dock-typhoon"><div class="mobile-dock-empty-message is-no-bulletin" role="status">${escapeHtml(localizeText(NO_TYPHOON_MESSAGE))}</div></div>`;
  }
  const selectedTyphoonId = data.selectedTyphoonId ?? "";
  const { activeIndex, activeTyphoon } = getActiveTyphoonSelection(typhoons, selectedTyphoonId);
  const transitionStatus = activeTyphoon?.transitionStatus ?? activeTyphoon?.details?.transitionStatus;
  if (transitionStatus) {
    return `<div class="mobile-dock-content mobile-dock-typhoon"><div class="mobile-dock-empty-message" role="status">${escapeHtml(localizeText(transitionStatus))}</div></div>`;
  }
  const name = activeTyphoon?.details?.name ?? activeTyphoon?.name ?? `台風 ${activeIndex + 1}`;
  const summaryName = formatTyphoonSummaryName(name);
  const pressure = normalizeSummaryValue(activeTyphoon?.details?.pressure);
  const maxWind = normalizeSummaryValue(activeTyphoon?.details?.maxWind);
  const maxGust = normalizeSummaryValue(activeTyphoon?.details?.maxGust);
  const summaryClassificationItems = getTyphoonClassificationItems(activeTyphoon?.details);
  const summaryClassificationMarkup = summaryClassificationItems.length ? `
    <span class="mobile-dock-typhoon-classifications" aria-label="台風の大きさと強さ">
      ${summaryClassificationItems.map(([label, value, kind, toneClass]) => `
        <span class="mobile-dock-typhoon-classification is-${kind}${toneClass}" aria-label="${escapeHtml(label)}: ${escapeHtml(value)}">${escapeHtml(value)}</span>
      `).join("")}
    </span>
  ` : "";
  return `
    <div class="mobile-dock-content mobile-dock-typhoon">

      <div class="mobile-dock-typhoon-main">
        <div class="mobile-dock-typhoon-title-row">
          <strong>${escapeHtml(summaryName)}</strong>
          ${summaryClassificationMarkup}
        </div>
        <div class="mobile-dock-typhoon-values" aria-label="台風の解析値">
          <span><em>中心気圧</em>${escapeHtml(pressure)}</span>
          <span><em>最大風速</em>${escapeHtml(maxWind)}</span>
          <span><em>最大瞬間風速</em>${escapeHtml(maxGust)}</span>
        </div>
      </div>
    </div>
  `;
}

function normalizeSummaryValue(value) {
  const text = String(value ?? "").trim();
  return text && !["--", "-", "未取得", "取得中"].includes(text) ? text : "-";
}

function buildEarthquakeMobileContextMarkup(
  earthquake,
  tsunami,
  tsunamiStatus,
  tideObservation,
  status = "loading",
  eew = null,
  eewEvents = [],
  recentScope = null
) {
  if (eew) {
    const isEnglish = getCurrentLanguage() === "en";
    const isCancellation = eew.isCancel === true;
    const simulationPending = eew.isSimulation && eew.waitingForDetection;
    const simulationIntensityUnavailable = eew.isSimulation && eew.intensityEstimateAvailable === false;
    const intensityColor = isCancellation ? "#64748b" : getEarthquakeIntensityColor(eew.maxIntensity);
    const intensityTextClass = getEarthquakeIntensityTextClass(eew.maxIntensity);
    const provisionalSource = eew.isAssumption === true || eew.hypocenterMethod === "level";
    const hasMagnitude = !provisionalSource && eew.magnitude !== null && eew.magnitude !== undefined
      && String(eew.magnitude).trim() !== "" && Number.isFinite(Number(eew.magnitude));
    const hasDepth = !provisionalSource && eew.depth !== null && eew.depth !== undefined
      && String(eew.depth).trim() !== "" && Number.isFinite(Number(eew.depth));
    const simulatedMw = eew.isSimulation && eew.simulationMagnitudeBasis === "Mw";
    const displayMagnitude = simulatedMw ? eew.simulationMagnitudeDisplay : null;
    const convertedMagnitude = hasMagnitude && displayMagnitude?.converted === true && displayMagnitude.scale === "M"
      && Number.isFinite(displayMagnitude.value);
    const magnitudeValue = convertedMagnitude ? displayMagnitude.value : Number(eew.magnitude);
    const magnitude = simulationPending || eew.isAssumption ? "Mー" : hasMagnitude ? `M${magnitudeValue.toFixed(1)}` : "Mー";
    const magnitudeNote = simulatedMw && hasMagnitude && !simulationPending && !eew.isAssumption && eew.hypocenterMethod !== "level"
      ? getCurrentLanguage() === "en"
        ? convertedMagnitude ? `${magnitude} (converted reference; source Mw${Number(eew.magnitude).toFixed(1)})`
          : `${magnitude} (Mw${Number(eew.magnitude).toFixed(1)} value; not converted to Mj)`
        : convertedMagnitude ? `${magnitude}（換算参考値・換算元Mw${Number(eew.magnitude).toFixed(1)}）`
          : `${magnitude}（Mw${Number(eew.magnitude).toFixed(1)}の値・Mjへの換算なし）` : "";
    const depth = simulationPending || eew.isAssumption ? "深さー" : hasDepth
      ? `${Number(eew.depth) === 0 ? "ごく浅い" : `深さ${Number(eew.depth)}km`}`
      : "深さー";
    const magnitudeFactValue = simulationPending
      ? "ー"
      : eew.isAssumption
        ? "ー"
        : hasMagnitude ? magnitudeValue.toFixed(1) : "ー";
    const depthFactValue = simulationPending
      ? "ー"
      : eew.isAssumption
        ? "ー"
        : hasDepth ? (Number(eew.depth) === 0 ? "ごく浅い" : String(Number(eew.depth))) : "ー";
    const depthFactUnit = hasDepth && Number(eew.depth) !== 0 && !simulationPending && !eew.isAssumption
      ? "km"
      : "";
    const hasIntensityPrediction = Boolean(eew.maxIntensity)
      || (eew.warnAreas ?? []).some(area => area.from || area.to);
    const hasPlumOnlyEvidence = eew.methodType === "plum"
      || (eew.methodType !== "mixed" && (eew.warnAreas ?? []).length > 0
        && eew.warnAreas.every(area => area.intensityMethod === "plum"));
    let eewNotice = null;
    if (isCancellation) {
      eewNotice = { tone: "neutral", ja: "この緊急地震速報は気象庁により取り消されました", en: "This Earthquake Early Warning was canceled by the JMA" };
    } else if (eew.hypocenterMethod === "level" && eew.maxIntensity === "5-") {
      // 「5弱」はレベル報に対する既存の仮定表示が実際に使われている場合だけ案内する。
      eewNotice = { tone: "caution", ja: "大きな加速度を検出したため、震度5弱と仮定して表示しています", en: "Strong acceleration was detected; intensity 5-lower is shown as an assumption" };
    } else if (hasPlumOnlyEvidence && eew.plumObservationPointCount === 1) {
      eewNotice = { tone: "caution", ja: "1地点のリアルタイム震度に基づく速報です", en: "This warning is based on real-time intensity from one station" };
    } else if (!hasPlumOnlyEvidence && eew.isOnePointDetection === true) {
      eewNotice = { tone: "neutral", ja: "1地点の観測データによる速報のため、震源推定精度が低い可能性があります", en: "This early report is based on one observation station; the hypocenter estimate may be less accurate" };
    } else if (hasPlumOnlyEvidence) {
      eewNotice = { tone: "caution", ja: "観測されたリアルタイム震度に基づき、周辺地域の震度が予測されています", en: "Nearby intensities are predicted from observed real-time intensity" };
    } else if (Number.isFinite(Number(eew.depth)) && Number(eew.depth) >= 150 && !hasIntensityPrediction) {
      eewNotice = { tone: "caution", ja: "震源が深いため予想震度は発表されません", en: "No intensity forecast is issued because the hypocenter is deep" };
    } else if (eew.hypocenterMethod !== "level" && (eew.isAssumption === true
      || (eew.isOnePointDetection !== true && eew.hypocenterReliability === "low"))) {
      eewNotice = { tone: "caution", ja: "震源の推定精度が低いため震源や予想震度が大きく変化する場合があります", en: "The hypocenter estimate is uncertain; its location and forecast intensity may change substantially" };
    }
    const noticeLanguage = getCurrentLanguage() === "en" ? "en" : "ja";
    const statusLabel = eew.isSimulation && eew.waitingForDetection ? (eew.simulationDetecting === false ? "解析中" : "検知待ち") : isCancellation
      ? "取消報"
      : (eew.isFinal ? "最終報" : `第${Math.max(1, Number(eew.serial) || 1)}報`);
    const reportKind = isCancellation ? "取消" : (eew.isWarn ? "警報" : "予報");
    const warningLabel = eew.isSimulation ? "シミュレーション" : eew.isLocalTest ? `テスト・${reportKind}` : reportKind;
    const warningClass = isCancellation ? "is-cancel" : (eew.isWarn ? "is-warning" : "is-forecast");
    const eventIndex = Math.max(0, eewEvents.findIndex((event) => event.eventId === eew.eventId));
    const eventPagerMarkup = eewEvents.length > 1 ? `
      <button type="button" class="mobile-dock-eew-position" data-mobile-dock-control
        data-eew-summary-next-id="${escapeHtml(eewEvents[(eventIndex + 1) % eewEvents.length].eventId)}"
        aria-label="${isEnglish ? `Earthquake ${eventIndex + 1} of ${eewEvents.length}; show next earthquake` : `地震 ${eventIndex + 1}/${eewEvents.length}。次の地震を表示`}">${eventIndex + 1}/${eewEvents.length}</button>
    ` : "";
    const supportingText = eew.methodType === "mixed"
      ? eew.isAssumption ? "通常＋PLUM法・仮定震源" : "通常＋PLUM法"
      : eew.methodType === "plum" || eew.isPlum
        ? eew.isAssumption ? "PLUM法・仮定震源" : "PLUM法"
        : eew.isAssumption
          ? "仮定震源"
          : eew.hypocenterMethod === "level"
            ? "レベル法"
            : eew.isOnePointDetection
              ? "1点検知"
              : eew.uncertaintyLabel ? "初期解析" : "";
    const supportingClass = eew.uncertaintyLabel ? " is-notice" : "";
    const supportingDisplayText = eewNotice ? eewNotice[noticeLanguage] : supportingText;
    const supportingDisplayClass = eewNotice
      ? ` is-note${eewNotice.tone === "caution" ? " is-notice" : ""}`
      : supportingClass;
    const hypocenterName = String(eew.hypocenter ?? "").trim();
    const hasHypocenterName = Boolean(hypocenterName) && !/^(?:震源調査中|震源不明|不明|未確定|ー|—|-)$/u.test(hypocenterName);
    const primaryMarkup = `
      <div class="mobile-dock-eew-header">
        <div class="mobile-dock-eew-meta">
          <span class="mobile-dock-eew-title">緊急地震速報</span>
          <span class="mobile-dock-eew-kind ${warningClass}">${escapeHtml(warningLabel)}</span>
          <span class="mobile-dock-eew-report">${escapeHtml(statusLabel)}</span>
          <time class="mobile-dock-eew-time">${eew.isSimulation ? "実際の地震ではありません" : `発表 ${escapeHtml(formatMobileEarthquakeTime(eew.announcedTime))}`}</time>
          ${eventPagerMarkup}
        </div>
      </div>
      <div class="mobile-dock-earthquake-main mobile-dock-eew-main" role="alert" aria-live="assertive">
        <em class="mobile-dock-earthquake-intensity ${intensityTextClass}">
          <small>${isCancellation ? "速報" : eew.isSimulation ? "参考最大" : "予想最大"}</small>
          <span>${escapeHtml(simulationPending || simulationIntensityUnavailable ? "ー" : isCancellation ? "取消" : (eew.maxIntensity || "ー"))}</span>
        </em>
        <div class="mobile-dock-eew-content">
          <div class="mobile-dock-eew-headline">
            <strong>${escapeHtml(simulationPending || !hasHypocenterName ? "ー" : hypocenterName)}</strong>
            ${!simulationPending && hasHypocenterName ? `<span class="mobile-dock-eew-headline-context">${eew.hypocenterMethod === "level" ? "で揺れ" : "で地震"}</span>` : ""}
          </div>
          <div class="mobile-dock-eew-facts"${isCancellation ? " hidden" : ""}>
            <span class="mobile-dock-eew-fact"${magnitudeNote ? ` title="${escapeHtml(magnitudeNote)}" aria-label="${escapeHtml(magnitudeNote)}"` : ""}>
              <small class="mobile-dock-eew-fact-label">M</small>
              <strong class="mobile-dock-eew-fact-value">${escapeHtml(magnitudeFactValue)}</strong>
            </span>
            <span class="mobile-dock-eew-fact" aria-label="${escapeHtml(depth)}">
              <small class="mobile-dock-eew-fact-label">深さ</small>
              <strong class="mobile-dock-eew-fact-value">${escapeHtml(depthFactValue)}</strong>
              ${depthFactUnit ? `<small class="mobile-dock-eew-fact-unit">${depthFactUnit}</small>` : ""}
            </span>
          </div>
          ${supportingDisplayText ? `<p class="mobile-dock-eew-supporting${supportingDisplayClass}"${eewNotice ? ' role="note"' : ""}>${escapeHtml(supportingDisplayText)}</p>` : ""}
        </div>
      </div>
    `;
    return buildMobileEarthquakeSummaryCarousel({
      containerClass: "mobile-dock-content mobile-dock-earthquake mobile-dock-earthquake-carousel is-eew-active",
      containerStyle: `--mobile-earthquake-intensity-bg: ${escapeHtml(intensityColor)};`,
      primaryAriaLabel: "緊急地震速報",
      primaryDotLabel: "緊急地震速報",
      primaryMarkup,
      earthquake,
      tsunami,
      tsunamiStatus,
      tideObservation
    });
  }
  if (!earthquake) {
    const isLoading = status === "loading";
    const primaryMarkup = buildEarthquakeMobileRecentContent(recentScope, `
      <div class="mobile-dock-earthquake-empty-state${isLoading ? " is-loading" : ""}">
        ${buildRecentEarthquakeStatusContent(status)}
      </div>
    `);
    return buildMobileEarthquakeSummaryCarousel({
      containerClass: "mobile-dock-content mobile-dock-earthquake mobile-dock-earthquake-carousel",
      primaryAriaLabel: localizeText("地震情報要約"),
      primaryDotLabel: localizeText("地震情報"),
      primaryMarkup,
      earthquake: null,
      tsunami,
      tsunamiStatus,
      tideObservation
    });
  }

  const intensityColor = getEarthquakeIntensityColor(earthquake?.maxIntensity);
  const intensityTextClass = getEarthquakeIntensityTextClass(earthquake?.maxIntensity);
  const unknownText = getEarthquakeUnknownText(earthquake);
  const intensity = formatEarthquakeUnknownMetric(
    earthquake?.maxIntensityShort ?? earthquake?.maxIntensityLabel,
    unknownText
  );
  const intensityBadge = getEarthquakeIntensityBadge(earthquake, intensity, intensityTextClass);
  const magnitude = formatEarthquakeMagnitude(earthquake?.magnitude, {
    prefix: true,
    compact: true,
    unknownText
  });
  const depth = formatEarthquakeUnknownMetric(
    formatEarthquakeDepthText(earthquake?.depth, { compact: true, unknownText }),
    unknownText
  );
  const time = formatMobileEarthquakeTime(earthquake?.eventTimeRaw || earthquake?.eventTime || earthquake?.reportTimeRaw || earthquake?.reportTime, true);
  const tsunamiMarkup = buildMobileTsunamiStatusMarkup(earthquake, tsunami, tsunamiStatus);
  const nearbyAction = Array.isArray(earthquake?.coordinates) && earthquake.coordinates.length === 2
    ? `<button type="button" class="earthquake-nearby-search-button is-compact" data-mobile-dock-control data-earthquake-nearby-search="${escapeHtml(earthquake.id)}" aria-label="${escapeHtml(localizeText("この震源の近傍を検索"))}">近傍検索</button>` : "";
  const primaryMarkup = buildEarthquakeMobileRecentContent(recentScope, `
    <div class="mobile-dock-earthquake-main is-event-summary">
      <em class="mobile-dock-earthquake-intensity ${intensityBadge.textClass}">
        ${intensityBadge.label ? `<small>${intensityBadge.label}</small>` : ""}
        <span>${escapeHtml(intensityBadge.text)}</span>
      </em>
      ${buildMobileEarthquakeEventText({
        statusLabel: "発生時刻：",
        time, place: formatEarthquakeHypocenterText(earthquake), magnitude, depth,
        longPeriodMarkup: renderLongPeriodSummary(earthquake.longPeriod),
        actionMarkup: nearbyAction, tsunamiMarkup
      })}
    </div>
  `);
  return buildMobileEarthquakeSummaryCarousel({
    containerClass: "mobile-dock-content mobile-dock-earthquake mobile-dock-earthquake-carousel",
    containerStyle: `--mobile-earthquake-intensity-bg: ${escapeHtml(intensityColor)};`,
    primaryAriaLabel: "地震情報要約",
    primaryDotLabel: "地震情報",
    primaryMarkup,
    earthquake,
    tsunami,
    tsunamiStatus,
    tideObservation
  });
}

function getEarthquakeIntensityBadge(earthquake, intensity, textClass) {
  if (intensity !== "調査中") return { label: "最大震度", text: intensity, textClass };
  if (isDistantEarthquakeReport(earthquake)) {
    return { text: localizeText("遠地"), textClass: "is-distant-earthquake" };
  }
  return {
    label: "最大震度",
    text: getCurrentLanguage() === "en" ? "Pending" : intensity,
    textClass: "is-under-investigation"
  };
}

function getEarthquakeDepthMetric(depth) {
  return depth === "調査中" ? { text: "調査中", title: ' title="深さ調査中"' } : { text: depth, title: "" };
}

function buildMobileEarthquakeEventText({ statusLabel, time, place, magnitude, depth, actionMarkup = "", tsunamiMarkup = "", longPeriodMarkup = "" }) {
  const magnitudePending = magnitude === "調査中";
  const magnitudeValue = magnitudePending ? "調査中" : magnitude && magnitude !== "--" ? String(magnitude).replace(/^M\s*/u, "") : "調査中";
  const depthMetric = getEarthquakeDepthMetric(depth);
  const depthLabel = depthMetric.title || depth === "ごく浅い" ? depthMetric.text : depth && depth !== "--" ? `深さ${depth}` : "";
  const magnitudeMarkup = magnitudeValue === "調査中"
    ? `<span class="mobile-dock-earthquake-fact-label">規模</span><strong class="mobile-dock-earthquake-fact-value">調査中</strong>`
      : `<span class="mobile-dock-earthquake-fact-label">M</span><strong class="mobile-dock-earthquake-fact-value">${escapeHtml(magnitudeValue)}</strong>`;
  const depthValue = depthLabel.match(/^深さ\s*(\d+(?:\.\d+)?)\s*(km|㎞)$/iu);
  const depthMarkup = depthMetric.title
    ? `<span class="mobile-dock-earthquake-depth-label">深さ</span><strong class="mobile-dock-earthquake-depth-value">調査中</strong>`
    : depthValue
    ? `<span class="mobile-dock-earthquake-depth-label">深さ</span><strong class="mobile-dock-earthquake-depth-value">${escapeHtml(depthValue[1])}</strong><small class="mobile-dock-earthquake-depth-unit">km</small>`
    : depthLabel === "ごく浅い"
      ? `<span class="mobile-dock-earthquake-depth-label">深さ</span><strong class="mobile-dock-earthquake-depth-value">${escapeHtml(depthLabel)}</strong>`
      : escapeHtml(depthLabel);
  const displayTime = /^\d{4}\/\d{2}\/\d{2}\s+\d{1,2}:\d{2}$/u.test(String(time)) ? `${time}頃` : time;
  return `
    <div class="mobile-dock-earthquake-text${actionMarkup ? " has-aside" : ""}">
      <div class="mobile-dock-earthquake-status-line">
        <span class="mobile-dock-earthquake-status-label" title="${escapeHtml(statusLabel)}">${escapeHtml(statusLabel)}</span>
        <time class="mobile-dock-earthquake-time" title="${escapeHtml(displayTime)}">${escapeHtml(displayTime)}</time>
      </div>
      <div class="mobile-dock-earthquake-headline">
        <strong title="${escapeHtml(place)}">${escapeHtml(place)}</strong>
      </div>
      <div class="mobile-dock-earthquake-facts">
        <span class="mobile-dock-earthquake-fact-values"${magnitudePending ? ' title="規模調査中"' : ""}>${magnitudeMarkup}</span>
        ${depthLabel ? '<span class="mobile-dock-earthquake-fact-separator" aria-hidden="true">/</span>' : ""}
        ${depthLabel ? `<span class="mobile-dock-earthquake-depth"${depthMetric.title}>${depthMarkup}</span>` : ""}
        ${longPeriodMarkup}
        ${tsunamiMarkup}
      </div>
      ${actionMarkup ? `<div class="mobile-dock-earthquake-summary-aside">
        ${actionMarkup}
      </div>` : ""}
    </div>
  `;
}

function buildWorldEarthquakeEventSummary(state, selectedId) {
  const en = getCurrentLanguage() === "en";
  const events = state?.events ?? [];
  const event = events.find(({ id }) => id === selectedId) ?? events[0];
  if (!event) {
    const status = state?.status;
    if (!status || status === "idle" || status === "loading") {
      return `<div class="mobile-dock-earthquake-empty-state is-loading">${buildMobileDockLoadingStatus("USGSの地震情報を読み込み中")}</div>`;
    }
    return `<div class="mobile-dock-earthquake-empty-state" role="status">${escapeHtml(getWorldEarthquakeStatusText(status, en))}</div>`;
  }
  return `<div class="mobile-dock-earthquake-main is-event-summary is-world-event">
    ${buildMobileEarthquakeEventText({
      statusLabel: localizeText("発生時刻："),
      time: formatMobileEarthquakeTime(event.eventTime, true),
      place: getWorldEarthquakePlace(event, en),
      magnitude: `M${event.magnitude}`,
      depth: formatWorldEarthquakeDepth(event.depthKm, en, { compact: true })
    })}
  </div>`;
}

function buildEarthquakeMobileRecentContent(scope, summaryMarkup) {
  return `${buildEarthquakeMobileViewSwitch("recent", scope)}${summaryMarkup}`;
}

function getRecentEarthquakeStatusLabel(status) {
  if (status === "ok") return "直近の地震情報はありません。";
  if (status === "error") return "地震情報を取得できませんでした。";
  return "地震情報を読み込み中";
}

function buildRecentEarthquakeStatusContent(status) {
  const label = getRecentEarthquakeStatusLabel(status);
  if (status !== "ok" && status !== "error") return buildMobileDockLoadingStatus(label);
  return `<span role="${status === "error" ? "alert" : "status"}">${escapeHtml(localizeText(label))}</span>`;
}

function getTyphoonClassificationItems(details = {}) {
  const sizeText = String(details?.size ?? "");
  const sizeTone = sizeText.includes("超大型")
    ? "super-large"
    : sizeText.includes("大型")
      ? "large"
      : "neutral";
  const strengthText = String(details?.strength ?? "");
  const strengthTone = strengthText.includes("猛烈")
    ? "violent"
    : strengthText.includes("非常に強")
      ? "very-strong"
      : strengthText.includes("強")
        ? "strong"
        : "neutral";

  return [
    ["大きさ", details?.size, "size", ` is-${sizeTone}`],
    ["強さ", details?.strength, "strength", ` is-${strengthTone}`]
  ].filter(([, value]) => value && value !== "-");
}

function buildMobileEarthquakeSummaryCarousel({
  containerClass,
  containerStyle = "",
  primaryAriaLabel,
  primaryDotLabel,
  primaryMarkup,
  earthquake,
  tsunami,
  tsunamiStatus,
  tideObservation
}) {
  const isEnglish = getCurrentLanguage() === "en";
  const tsunamiSummaryMarkup = buildMobileTsunamiSummaryMarkup(earthquake, tsunami, tsunamiStatus);
  const styleAttribute = containerStyle ? ` style="${containerStyle}"` : "";
  const summaryPages = [
    ["earthquake", primaryDotLabel],
    ["tsunami", isEnglish ? "Tsunami information" : "津波情報"],
    ["tide", isEnglish ? "Tide observations" : "潮位観測"]
  ];
  return `
    <div class="${containerClass}"${styleAttribute}>
      <div class="mobile-dock-earthquake-summary-viewport" role="group" aria-label="${isEnglish ? "Earthquake and tsunami summaries" : "地震・津波情報要約"}" aria-roledescription="${isEnglish ? "carousel" : "カルーセル"}">
        <div class="mobile-dock-earthquake-summary-track">
          <section class="mobile-dock-earthquake-summary-page" data-mobile-earthquake-summary="earthquake" aria-label="${primaryAriaLabel}">
            ${primaryMarkup}
          </section>
          <section class="mobile-dock-earthquake-summary-page" data-mobile-earthquake-summary="tsunami" aria-label="${isEnglish ? "Tsunami summary" : "津波情報要約"}">
            <div class="mobile-dock-tsunami-heading">${isEnglish ? "Tsunami information" : "津波情報"}</div>
            ${tsunamiSummaryMarkup}
          </section>
          <section class="mobile-dock-earthquake-summary-page mobile-dock-tide" data-mobile-earthquake-summary="tide" aria-label="${isEnglish ? "Tide observation summary" : "潮位観測要約"}">
            ${buildTideObservationMobileContextMarkup(tideObservation)}
          </section>
        </div>
      </div>
    </div>
    <div class="mobile-dock-earthquake-summary-dots mobile-dock-summary-dots" role="group" aria-label="${isEnglish ? "Choose a summary" : "要約表示の切り替え"}">
      ${summaryPages.map(([page, label]) => `
        <button
          type="button"
          data-mobile-dock-control
          data-mobile-earthquake-summary-dot="${page}"
          data-mobile-earthquake-summary-target="${page}"
          aria-label="${isEnglish ? `Show ${localizeText(label, "en")}` : `${label}へ切り替え`}"
        ></button>
      `).join("")}
    </div>
  `;
}

function buildMobileTsunamiSummaryMarkup(earthquake, tsunami, tsunamiStatus) {
  const state = getCurrentTsunamiState(earthquake, tsunami, tsunamiStatus);
  if (state.waiting) {
    return `<div class="mobile-dock-earthquake-empty-state mobile-dock-tsunami-loading is-loading">${buildMobileDockLoadingStatus(state.label)}</div>`;
  }
  if (state.noBulletin) {
    return `<div class="mobile-dock-empty-message is-no-bulletin" role="status">${escapeHtml(localizeText(state.label))}</div>`;
  }
  const report = state.tsunami;
  const areas = (report?.areas ?? [])
    .filter((area) => area?.level !== "none" && area?.name?.trim())
    .sort((left, right) => getTsunamiLevelRank(right.level) - getTsunamiLevelRank(left.level));
  const bulletinKey = JSON.stringify([report?.eventId, report?.reportTime, state.level]);
  const selectedIndex = mobileTsunamiAreaSelection?.bulletinKey === bulletinKey
    ? Math.max(0, areas.findIndex((area) => (area.code || area.name) === mobileTsunamiAreaSelection.areaKey))
    : 0;
  const level = areas[selectedIndex]?.level ?? state.level;
  const latestObservation = report?.observations?.[0] ?? report?.offshoreObservations?.[0];
  const reportTime = formatMobileEarthquakeTime(report?.reportTime);
  const title = (report?.expired ? state.label : latestObservation?.stationName)
    || (report?.isCancellation ? "津波警報・注意報を解除"
      : state.level === "none" ? "警報・注意報なし" : state.label || "発表状況を確認中");
  const observationDetail = !areas.length && latestObservation
    ? [
      formatTsunamiObservationHeight(latestObservation),
      latestObservation.maxHeightTime
    ].filter(Boolean).join(" · ")
    : "";
  const statusText = reportTime !== "--"
    ? `${report?.awaitingXml ? (report.source === "wolfx" ? localizeText("Wolfx速報") : localizeText("照合中")) : localizeText("発表")} ${reportTime}`
    : latestObservation ? "観測情報" : "受信状況";
  const areaMarkup = areas.map((area, index) => {
    const height = getMobileTsunamiForecastHeight(area);
    return `<div class="mobile-dock-tsunami-area-entry" data-mobile-tsunami-area="${escapeHtml(area.code || area.name)}" data-level="${escapeHtml(area.level)}"${index === selectedIndex ? "" : " hidden"}>
      <strong>${escapeHtml(area.name)}</strong>
      ${height ? `<span class="mobile-dock-tsunami-height"><small>${escapeHtml(localizeText("予想最大波"))}</small> <b>${escapeHtml(height)}</b></span>` : ""}
    </div>`;
  }).join("");

  return `
    <div class="mobile-dock-tsunami-main${areas.length > 1 ? " has-area-pager" : ""}" data-mobile-tsunami-bulletin="${escapeHtml(bulletinKey)}" style="--mobile-tsunami-color: ${getTsunamiLevelColor(level)};">
      ${report?.isTestScenario ? `<span class="tsunami-test-badge">${report.testScenarioKey === "tohoku2011" ? "過去資料" : "LOCAL TEST"}</span>` : ""}
      <div class="mobile-dock-tsunami-text">
        <div class="mobile-dock-tsunami-heading-row">
          ${level === "none" && !report?.isCancellation ? `<span class="mobile-dock-earthquake-time">現在の状況</span>` : `
            <em class="tsunami-level-badge mobile-dock-tsunami-level level-${escapeHtml(level)}" data-mobile-tsunami-level-badge>
              <span>${escapeHtml(localizeText(getTsunamiLevelLabel(level)))}</span>
            </em>
            <span class="mobile-dock-earthquake-time">${escapeHtml(statusText)}</span>`}
        </div>
        ${areas.length ? `<div class="mobile-dock-tsunami-area" aria-live="polite">${areaMarkup}</div>` : `
          <div class="mobile-dock-tsunami-fallback">
            <strong>${escapeHtml(title)}</strong>
            ${observationDetail ? `<span title="${escapeHtml(observationDetail)}">${escapeHtml(observationDetail)}</span>` : ""}
          </div>`}
      </div>
      ${areas.length > 1 ? `
        <div class="mobile-dock-tsunami-pager" role="group" aria-label="${escapeHtml(localizeText("発表区域の切り替え"))}">
          <button type="button" data-mobile-dock-control data-mobile-tsunami-area-step="-1" aria-label="${escapeHtml(localizeText("前の発表区域"))}"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M10 4 6 8l4 4" /></svg></button>
          <span class="mobile-dock-tsunami-position" aria-live="polite" data-mobile-tsunami-area-position>${selectedIndex + 1}/${areas.length}</span>
          <button type="button" data-mobile-dock-control data-mobile-tsunami-area-step="1" aria-label="${escapeHtml(localizeText("次の発表区域"))}"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 4 4 4-4 4" /></svg></button>
        </div>` : ""}
    </div>
  `;
}

function getMobileTsunamiForecastHeight(area) {
  return formatTsunamiForecastHeight(area);
}

function stepMobileTsunamiSummaryArea(button) {
  const summary = button.closest("[data-mobile-tsunami-bulletin]");
  if (!summary) return;
  const items = [...summary.querySelectorAll("[data-mobile-tsunami-area]")];
  if (items.length < 2) return;
  const currentIndex = items.findIndex((item) => !item.hidden);
  const nextIndex = (currentIndex + Number(button.dataset.mobileTsunamiAreaStep) + items.length) % items.length;
  const next = items[nextIndex];
  items.forEach((item) => { item.hidden = item !== next; });
  const level = next.dataset.level;
  const badge = summary.querySelector("[data-mobile-tsunami-level-badge]");
  badge.className = `tsunami-level-badge mobile-dock-tsunami-level level-${level}`;
  badge.querySelector("span").textContent = localizeText(getTsunamiLevelLabel(level));
  summary.style.setProperty("--mobile-tsunami-color", getTsunamiLevelColor(level));
  summary.querySelector("[data-mobile-tsunami-area-position]").textContent = `${nextIndex + 1}/${items.length}`;
  mobileTsunamiAreaSelection = {
    bulletinKey: summary.dataset.mobileTsunamiBulletin,
    areaKey: next.dataset.mobileTsunamiArea
  };
}

function applyMobileEarthquakeSummaryPage(root, { animate = true } = {}) {
  const track = root?.querySelector(".mobile-dock-earthquake-summary-track");
  if (!track) return;
  const pages = ["earthquake", "tsunami", "tide"];
  const page = pages.includes(mobileEarthquakeSummaryPage)
    ? mobileEarthquakeSummaryPage
    : "earthquake";
  const pageIndex = pages.indexOf(page);
  root.dataset.mobileEarthquakeSummaryPage = page;
  root.classList.toggle("is-summary-snapping", animate);
  root.style.setProperty("--mobile-earthquake-summary-position", `${pageIndex * -100}%`);
  root.style.setProperty("--mobile-summary-drag-x", "0px");
  root.querySelectorAll("[data-mobile-earthquake-summary]").forEach((item) => {
    const hidden = item.dataset.mobileEarthquakeSummary !== page;
    item.setAttribute("aria-hidden", String(hidden));
    item.toggleAttribute("inert", hidden);
  });
  root.querySelectorAll("[data-mobile-earthquake-summary-dot]").forEach((dot) => {
    dot.classList.toggle("active", dot.dataset.mobileEarthquakeSummaryDot === page);
  });
  applyMobileEarthquakeDetailPage(page);
  if (animate) {
    window.setTimeout(() => root.classList.remove("is-summary-snapping"), 400);
  }
}

function applyMobileEarthquakeDetailPage(page) {
  const detailRoot = document.getElementById("earthquake-list");
  const detailPage = ["earthquake", "tsunami", "tide"].includes(page) ? page : "earthquake";
  detailRoot?.querySelectorAll("[data-mobile-earthquake-detail]").forEach((item) => {
    const hidden = item.dataset.mobileEarthquakeDetail !== detailPage;
    item.hidden = hidden;
    item.setAttribute("aria-hidden", String(hidden));
    item.toggleAttribute("inert", hidden);
  });
  const dock = document.getElementById("mobile-context-dock");
  const modeLabel = document.getElementById("mode-label");
  if (
    modeLabel
    && dock?.dataset.tab === "earthquake"
    && detailRoot?.querySelector("[data-mobile-earthquake-detail]")
  ) {
    modeLabel.textContent = page === "tide"
      ? "潮位観測"
      : page === "tsunami" ? "津波情報" : "地震情報";
  }
}

function formatMobileEarthquakeTime(value, includeYear = false) {
  const text = String(value ?? "").trim().replace(/頃$/u, "");
  if (!text || text === "--") return "--";
  const match = text.match(/(?:(\d{4})\/)?(\d{1,2})\/(\d{1,2})\s+(\d{1,2}:\d{2})/u);
  if (match) {
    const date = `${match[2].padStart(2, "0")}/${match[3].padStart(2, "0")}`;
    const year = includeYear && match[1] ? `${match[1]}/` : "";
    return `${year}${date} ${match[4]}`;
  }

  return formatWarningTime(text, includeYear);
}

function getTyphoonStatusPresentation(transitionStatus, systemType) {
  const transition = String(transitionStatus ?? "").trim();
  if (transition) return { label: "現在の状態", text: transition };
  const type = String(systemType ?? "").trim();
  return type ? { label: "種別", text: type } : null;
}

function buildWarningMobileContextMarkup(warningView, activeKikikuruLayer, status) {
  return `
    <div class="mobile-dock-content mobile-dock-warning" aria-busy="${status.busy}">
      ${buildWarningMobileActionRow(warningView, activeKikikuruLayer)}
      ${status.markup}
    </div>
  `;
}

function buildWarningStatusPresentation(state, warningView, activeKikikuruLayer) {
  const info = state.currentLocation;
  const data = state.data;
  if (warningView === "kikikuru") {
    return buildCurrentKikikuruPresentation(activeKikikuruLayer, info, data?.currentKikikuruStatus,
      state.status === "loading" || data?.kikikuru?.deferred);
  }
  if (warningView === "river") {
    return buildRiverFloodPresentation(data?.riverFlood, info, state.status);
  }

  const early = warningView === "early";
  const defaultTitle = early ? "現在地・早期注意情報" : "現在地の発表状況";
  const title = localizeWarningDataText([info?.prefecture, info?.areaName].filter(Boolean).join(" "), defaultTitle) || defaultTitle;
  const locationMessage = getLocalWarningUnavailableText(info);
  if (locationMessage) {
    const busy = info?.status === "loading" || (info?.status === "found" && info?.geographyStatus === "loading");
    const badge = busy ? buildMobileDockLoadingStatus(locationMessage) : buildWarningStatusBadge(locationMessage);
    return { busy, markup: buildWarningStatusRow(title, badge), note: busy ? "" : info?.message };
  }

  const available = early ? Boolean(data?.earlyDetailsLoaded) : Array.isArray(data?.activeAreas);
  const busy = state.status === "loading"
    || (early && state.status !== "error" && !available && !data?.earlyDetailsFailed);
  if (busy) {
    const loadingLabel = early ? "早期注意情報を読み込み中" : "警報・注意報を読み込み中";
    return { busy, markup: buildWarningStatusRow(title, buildMobileDockLoadingStatus(loadingLabel)) };
  }
  if (state.status === "error" || !available) {
    return { busy: false, markup: buildWarningStatusRow(title, buildWarningStatusBadge("取得失敗")) };
  }

  const warnings = (early ? info.earlyWarnings : info.warnings) ?? [];
  const primary = early ? getPrimaryMobileWarning(warnings) : null;
  const badgeClass = early ? "early-warning-badge early-warning-badge-" : "warning-badge-";
  const renderBadge = (warning) => buildWarningStatusBadge(warning.label, `${badgeClass}${warning.level ?? "none"}`);
  const badges = (primary ? [primary] : warnings).map(renderBadge).join("");
  const additionalBadges = primary
    ? warnings.filter((warning) => warning !== primary).map(renderBadge).join("")
    : "";
  const earlyArea = info.earlyWarningArea?.displayAreaName || info.earlyWarningArea?.areaName;
  return {
    busy: false,
    markup: buildWarningStatusRow(title, badges ? `<span class="warning-status-badges">${badges}</span>` : buildWarningStatusBadge("発表なし")),
    updatedAt: early ? info.earlyUpdatedAt : info.updatedAt,
    place: early && earlyArea && earlyArea !== info.areaName ? localizeWarningDataText(earlyArea, "Current forecast area") : "",
    detailAreaCode: !early || warnings.length ? info.areaCode : "",
    detailAreaName: early ? "" : info.areaName,
    additionalBadges
  };
}

function buildCurrentKikikuruPresentation(layer, location, status, dataLoading = false) {
  const hasLocation = location?.status === "found";
  const selectedStatus = status?.elementId === layer ? status : undefined;
  const risk = hasLocation && selectedStatus?.status === "ready" ? selectedStatus : undefined;
  const pendingLabel = location?.status === "loading" ? "現在地取得中"
    : hasLocation && !risk && (dataLoading || selectedStatus?.status === "loading") ? "キキクルを読み込み中" : "";
  const riskLabel = risk
    ? (risk.rank > 0 ? risk.label : "危険度表示なし")
    : (hasLocation ? "取得できません" : "現在地未取得");
  const badge = pendingLabel ? buildMobileDockLoadingStatus(pendingLabel)
    : buildCurrentKikikuruBadgeMarkup(riskLabel, risk);
  return {
    busy: Boolean(pendingLabel),
    updatedAt: risk?.latestTime ?? "",
    place: hasLocation ? localizeWarningDataText([location.prefecture, location.areaName].filter(Boolean).join(" "), "Current location") : "",
    note: ["error", "denied"].includes(location?.status) ? location.message : "",
    markup: buildWarningStatusRow("現在地の危険度", badge)
  };
}

function getLocalWarningUnavailableText(info) {
  if (info?.status === "loading") return "現在地取得中";
  if (info?.status !== "found") return "現在地未取得";
  if (info.areaCode) return "";
  return info.geographyStatus === "loading" ? "地域情報を取得中" : "地域情報を取得できません";
}

function buildRiverFloodPresentation(riverFlood, currentLocation, dataStatus) {
  const status = riverFlood?.status;
  const failed = status === "error" || (!status && dataStatus === "error");
  const busy = !failed && (!status || status === "loading");
  const report = status === "ok" ? selectRiverFloodSummaryReport(riverFlood, currentLocation) : undefined;
  const badge = busy ? buildMobileDockLoadingStatus("指定河川洪水予報を読み込み中")
    : buildRiverFloodBadge(report, failed ? "取得失敗" : report?.levelLabel);
  return {
    busy,
    markup: buildWarningStatusRow(getRiverForecastDisplayName(report), badge),
    updatedAt: report?.levelLabel === "予報区域外" ? "" : report?.updatedAt
  };
}

function buildWarningStatusRow(title, badge) {
  return `<div class="warning-status-row"><strong>${escapeHtml(localizeWarningDisplayText(title))}</strong>${badge}</div>`;
}

function buildWarningStatusBadge(label, className = "is-neutral") {
  return `<span class="warning-badge warning-status-badge ${escapeHtml(className)}">${escapeHtml(localizeWarningDisplayText(label))}</span>`;
}

function buildRiverFloodBadge(report, label = "発表なし") {
  const level = Number(report?.level) || 0;
  return buildWarningStatusBadge(label, `river-flood-level river-flood-level-${level}${level === 0 ? " is-neutral" : ""}`);
}

function selectRiverFloodSummaryReport(riverFlood = {}, currentLocation = {}) {
  const reports = getRiverFloodReports(riverFlood);
  if (currentLocation?.status !== "found") return reports[0];

  const currentCode = normalizeRiverAreaCode(currentLocation.areaCode);
  const currentName = String(currentLocation.areaName ?? "").trim();
  const containingReport = reports.find((report) => (report.affectedAreas ?? []).some((area) => {
    const areaCode = normalizeRiverAreaCode(area.cityCode);
    return (currentCode && areaCode === currentCode) || (currentName && String(area.city ?? "").trim() === currentName);
  }));
  if (containingReport) return containingReport;

  const origin = normalizeCoordinatePair(currentLocation.coordinates);
  const features = riverFlood?.riverFeatures?.features ?? [];
  if (!origin || !features.length) return reports[0];

  const nearest = features.reduce((result, feature) => {
    const distanceKm = getDistanceToRiverGeometryKm(origin, feature?.geometry);
    if (!Number.isFinite(distanceKm) || (result && result.distanceKm <= distanceKm)) return result;
    return { feature, distanceKm };
  }, null);
  if (!nearest) return reports[0];

  const properties = nearest.feature?.properties ?? {};
  const activeReport = reports.find((report) => String(report.id) === String(properties.reportId ?? ""));
  if (activeReport) return { ...activeReport, level: 0, levelLabel: "予報区域外" };
  return {
    forecastAreaCode: String(properties.FAREACODE ?? ""),
    forecastAreaName: properties.forecastAreaName || properties.RIVERNAME || "最寄りの指定河川",
    level: 0,
    levelLabel: "予報区域外"
  };
}

function normalizeRiverAreaCode(value) {
  return String(value ?? "").replace(/\D/gu, "").replace(/^0+/u, "");
}

function getDistanceToRiverGeometryKm(origin, geometry) {
  if (!geometry || !Array.isArray(geometry.coordinates)) return Number.POSITIVE_INFINITY;
  const lines = geometry.type === "LineString"
    ? [geometry.coordinates]
    : (geometry.type === "MultiLineString" ? geometry.coordinates : []);
  return lines.reduce((nearest, line) => {
    if (!Array.isArray(line) || line.length === 0) return nearest;
    if (line.length === 1) return Math.min(nearest, getDistanceKm(origin, line[0]));
    for (let index = 1; index < line.length; index += 1) {
      nearest = Math.min(nearest, getPointToRiverSegmentDistanceKm(origin, line[index - 1], line[index]));
    }
    return nearest;
  }, Number.POSITIVE_INFINITY);
}

function getPointToRiverSegmentDistanceKm(point, start, end) {
  const normalizedStart = normalizeCoordinatePair(start);
  const normalizedEnd = normalizeCoordinatePair(end);
  if (!normalizedStart || !normalizedEnd) return Number.POSITIVE_INFINITY;
  const latitudeScale = 111.32;
  const longitudeScale = latitudeScale * Math.cos(point[1] * Math.PI / 180);
  const startX = (normalizedStart[0] - point[0]) * longitudeScale;
  const startY = (normalizedStart[1] - point[1]) * latitudeScale;
  const endX = (normalizedEnd[0] - point[0]) * longitudeScale;
  const endY = (normalizedEnd[1] - point[1]) * latitudeScale;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX ** 2 + deltaY ** 2;
  if (lengthSquared === 0) return Math.hypot(startX, startY);
  const ratio = Math.max(0, Math.min(1, -(startX * deltaX + startY * deltaY) / lengthSquared));
  return Math.hypot(startX + ratio * deltaX, startY + ratio * deltaY);
}
function buildWarningBadgeMarkup(warning = {}) {
  return `<span class="warning-badge warning-badge-${escapeHtml(warning.level ?? "none")}">${escapeHtml(localizeWarningDisplayText(warning.label ?? ""))}</span>`;
}

function buildCurrentKikikuruBadgeMarkup(label, { rank = 0, color = "#7f91a8" } = {}) {
  const textClass = rank === 0 ? " is-neutral" : (rank <= 2 ? " is-dark-text" : "");
  return `<span class="warning-badge warning-status-badge current-location-kikikuru-badge${textClass}" style="--current-kikikuru-color:${escapeHtml(color)}">${escapeHtml(localizeWarningDisplayText(label))}</span>`;
}

function buildWarningBadgesMarkup(warnings = []) {
  return warnings.map(buildWarningBadgeMarkup).join("");
}

function localizeWarningDisplayText(value) {
  const language = getCurrentLanguage();
  const source = String(value ?? "").trim();
  if (!source || language !== "en") return source;
  const localized = localizeText(source, language);
  if (!/[\u3040-\u30ff\u3400-\u9fff]/u.test(localized)) return localized;
  return source
    .split(/(\s+|・)/u)
    .map((part) => /[\u3040-\u30ff\u3400-\u9fff]/u.test(part) ? localizeText(part, language) : part)
    .join("");
}

function containsJapaneseWarningText(value) {
  return /[\u3040-\u30ff\u3400-\u9fff]/u.test(String(value ?? ""));
}

function localizeWarningDataText(value, fallback = "") {
  const localized = localizeWarningDisplayText(value);
  if (getCurrentLanguage() !== "en" || !containsJapaneseWarningText(localized)) return localized;
  return localizeWarningDisplayText(fallback);
}

function getRiverForecastDisplayName(report = {}) {
  const code = String(report?.forecastAreaCode ?? "").trim();
  const fallback = code ? `Designated river forecast (${code})` : "Designated river flood forecast";
  return localizeWarningDataText(report?.forecastAreaName ?? "指定河川洪水予報", fallback);
}

function getPrimaryMobileWarning(warnings = []) {
  const rank = { emergency: 4, danger: 3, high: 3, warning: 2, middle: 2, advisory: 1 };
  return [...warnings].sort((a, b) => (rank[b?.level] ?? 0) - (rank[a?.level] ?? 0))[0] ?? null;
}

function getWarningViewOptions(warningView) {
  return [
    { id: "status", label: "発表", active: warningView === "status" },
    { id: "early", label: "早期", active: warningView === "early" },
    { id: "kikikuru", label: "キキクル", active: warningView === "kikikuru" },
    { id: "river", label: "河川", active: warningView === "river" }
  ];
}

function getWarningViewTitle(warningView) {
  const labels = {
    status: "発表中の警報・注意報",
    early: "早期注意情報",
    kikikuru: "キキクル",
    river: "指定河川洪水予報"
  };
  return labels[warningView] ?? labels.status;
}

function buildWarningMobileActionRow(warningView, activeKikikuruLayer) {
  const options = getWarningViewOptions(warningView);
  return `
    <div class="mobile-dock-warning-head mobile-dock-switch-row">
      <div class="mobile-dock-action-row mobile-dock-warning-actions mobile-dock-segmented">
        ${options.map((option) => {
          const label = localizeWarningDisplayText(option.label);
          const shortLabel = option.id === "kikikuru" && getCurrentLanguage() === "en" ? "Risk" : label;
          return `
            <button type="button" class="mobile-dock-action${option.active ? " active" : ""}" data-mobile-dock-control data-kikikuru-layer="${escapeHtml(option.id)}" aria-pressed="${option.active}"${option.active ? " disabled" : ""}${shortLabel === label ? "" : ` aria-label="${escapeHtml(label)}"`}>${escapeHtml(shortLabel)}</button>
          `;
        }).join("")}
      </div>
      ${warningView === "kikikuru" ? buildKikikuruMobileLayerSwitch(activeKikikuruLayer) : ""}
    </div>
  `;
}

function buildKikikuruMobileLayerSwitch(activeKikikuruLayer) {
  const options = KIKIKURU_LAYER_OPTIONS.map((option) => ({
    ...option,
    active: option.id === activeKikikuruLayer,
    shortLabel: localizeWarningDisplayText(option.label.replace("キキクル", ""))
  }));
  return `
    <div class="mobile-dock-switch-slot mobile-dock-kikikuru-slot">
      <div class="mobile-dock-action-row mobile-dock-kikikuru-actions mobile-dock-mode-switch mobile-dock-segmented is-compact" role="group" aria-label="${escapeHtml(localizeWarningDisplayText("表示レイヤー"))}">
        ${options.map((option) => `
          <button type="button" class="mobile-dock-action${option.active ? " active" : ""}" data-mobile-dock-control data-kikikuru-layer="${escapeHtml(option.id)}" aria-pressed="${option.active ? "true" : "false"}"${option.active ? " disabled" : ""}>${escapeHtml(option.shortLabel)}</button>
        `).join("")}
      </div>
    </div>
  `;
}
function getActiveRadarOverlay(state) {
  if (state.weatherChartEnabled) return "weather-chart";
  if ((state.weatherChartSatellite ?? state.data?.weatherChartSatellite)?.enabled) return "satellite";
  if (state.lightningEnabled) return "lightning";
  if (state.weatherDistributionMode ?? state.data?.weatherDistributionMode) return "weather-distribution";
  return "radar";
}

function buildRadarOverlayButtons(selected) {
  const overlays = [
    ["radar", "雨雲", "雨雲レーダー"],
    ["weather-distribution", "天気分布", "天気分布予報"],
    ["weather-chart", "天気図"],
    ["satellite", "衛星"],
    ["lightning", "雷"]
  ];
  return overlays.map(([id, label, fullLabel]) => {
    const active = id === selected;
    const accessibleLabel = fullLabel ? ` aria-label="${escapeHtml(localizeText(fullLabel))}"` : "";
    return `<button type="button" class="mobile-dock-action${active ? " active" : ""}" data-mobile-dock-control data-radar-overlay="${id}"${accessibleLabel} aria-pressed="${active}"${active ? " disabled" : ""}>${escapeHtml(localizeText(label))}</button>`;
  }).join("");
}

function buildRadarMobileContextMarkup(frames, index, status, state = {}) {
  const selected = getActiveRadarOverlay(state);
  const isChartMode = selected === "weather-chart";
  const isSatelliteMode = selected === "satellite";
  const isLightningMode = selected === "lightning";
  const isDistributionMode = selected === "weather-distribution";
  const satellite = state.weatherChartSatellite ?? state.data?.weatherChartSatellite ?? {};
  const weatherDistributionMode = state.weatherDistributionMode ?? state.data?.weatherDistributionMode ?? null;
  const weatherChartLoading = isChartMode && state.weatherChartStatus === "loading";
  const satelliteLoading = isSatelliteMode && satellite.status === "loading";
  const lightningLoading = isLightningMode && state.lightningStatus === "loading";
  const weatherDistributionLoading = isDistributionMode && state.weatherDistributionStatus === "loading";
  const radarLoading = selected === "radar" && status === "loading";
  const loadingLabel = weatherChartLoading
    ? "天気図を読み込み中"
    : (satelliteLoading ? "読み込み中" : (lightningLoading ? "雷情報を読み込み中" : (weatherDistributionLoading
      ? `${getWeatherDistributionLabel(weatherDistributionMode)}を読み込み中`
      : (radarLoading ? "雨雲レーダーを読み込み中" : ""))));
  const weatherChart = state.weatherChart ?? state.data?.weatherChart;
  const chartFrames = Array.isArray(weatherChart?.frames)
    ? weatherChart.frames
    : (weatherChart?.featureCount > 0 ? [weatherChart] : []);
  const chartIndex = clampIndex(weatherChart?.activeFrameIndex ?? 0, chartFrames.length);
  const chartFrame = chartFrames[chartIndex] ?? weatherChart?.activeFrame ?? weatherChart;
  const satelliteFrames = Array.isArray(satellite.frames) ? satellite.frames : [];
  const satelliteIndex = clampIndex(satellite.activeFrameIndex ?? 0, satelliteFrames.length);
  const weatherDistribution = state.weatherDistribution ?? state.data?.weatherDistribution;
  const distributionFrames = weatherDistribution?.frames ?? [];
  const distributionIndex = clampIndex(weatherDistribution?.activeFrameIndex ?? 0, distributionFrames.length);

  const radarLength = frames.length;
  const radarFrame = frames[index] ?? null;
  const currentRadarIndex = findLatestRadarObservationIndex(frames);
  const radarFrameMeta = frames.map((item, frameIndex) => ({
    title: item?.label ?? "--",
    meta: getRadarFrameKindLabel(item),
    isCurrent: frameIndex === currentRadarIndex
  }));
  const lightning = state.lightning ?? state.data?.lightning;
  const lightningFrames = lightning?.frames ?? [];
  const lightningIndex = clampIndex(lightning?.activeFrameIndex ?? 0, lightningFrames.length);
  const currentLightningIndex = findLatestRadarObservationIndex(lightningFrames);
  const lightningFrameMeta = lightningFrames.map((item, frameIndex) => ({
    title: item?.label ?? "--",
    meta: item?.isForecast ? "予測" : "解析",
    isCurrent: frameIndex === currentLightningIndex,
    timeLabel: compactWeatherTimeLabel(item?.label)
  }));

  const currentChartIndex = findLatestWeatherChartAnalysisIndex(chartFrames);
  const chartFrameMeta = chartFrames.map((item, frameIndex) => ({
    title: item?.latestTime ? formatWarningTime(item.latestTime) : "--",
    meta: getWeatherChartFrameKindLabel(item),
    isCurrent: frameIndex === currentChartIndex
  }));
  const satelliteKind = HIMAWARI_PRODUCTS[satellite.product]?.shortLabel ?? "衛星観測";
  const satelliteFrameMeta = satelliteFrames.map((item, frameIndex) => ({
    title: item?.observedAt ?? "--",
    meta: satelliteKind,
    isCurrent: frameIndex === satelliteFrames.length - 1,
    timeLabel: compactWeatherTimeLabel(item?.observedAt, true)
  }));

  const distributionFrameMeta = distributionFrames.map((item) => ({
    title: item?.label ?? "--",
    meta: "予報"
  }));
  const length = isChartMode
    ? chartFrames.length
    : (isSatelliteMode ? satelliteFrames.length : (isLightningMode ? lightningFrames.length : (isDistributionMode ? distributionFrames.length : radarLength)));
  const activeIndex = isChartMode
    ? chartIndex
    : (isSatelliteMode ? satelliteIndex : (isLightningMode ? lightningIndex : (isDistributionMode ? distributionIndex : index)));
  const frameMeta = isChartMode
    ? chartFrameMeta
    : (isSatelliteMode ? satelliteFrameMeta : (isLightningMode ? lightningFrameMeta : (isDistributionMode ? distributionFrameMeta : radarFrameMeta)));
  const frameDates = frameMeta.map((item) => compactWeatherDateLabel(item?.title));
  const activeDate = frameDates[activeIndex] ?? "--";
  const frameDatesAttribute = `data-mobile-weather-frames="${escapeHtml(JSON.stringify(frameMeta.map(frame => ({ title: frame.title, kind: frame.meta }))))}"`;
  const currentIndex = isChartMode ? currentChartIndex : isSatelliteMode ? satelliteFrames.length - 1 : isLightningMode ? currentLightningIndex : isDistributionMode ? -1 : currentRadarIndex;
  const playing = isChartMode ? Boolean(state.weatherChartPlaying) : isSatelliteMode ? Boolean(satellite.playing) : isLightningMode ? Boolean(state.lightningPlaying) : isDistributionMode ? Boolean(state.weatherDistributionPlaying) : Boolean(state.radarPlaying);
  const activeMeta = frameMeta[activeIndex];
  const loadingMarkup = loadingLabel ? buildMobileDockLoadingStatus(loadingLabel) : "";
  const timelineUnavailable = Boolean(loadingLabel) || (isChartMode ? state.weatherChartStatus : isSatelliteMode ? satellite.status : isLightningMode ? state.lightningStatus : isDistributionMode ? state.weatherDistributionStatus : status) === "error";
  const toolbar = renderMobileWeatherTimelineToolbar({ date: activeDate, time: compactWeatherTimeLabel(activeMeta?.title || "--:--", isSatelliteMode), kind: isSatelliteMode ? satelliteKind : (activeMeta?.meta || "--"), fullTime: activeMeta?.title || "--",
    playing, disabled: length < 2 || timelineUnavailable, index: activeIndex, length, currentIndex, satelliteArea: satellite.area, satelliteProduct: satellite.product ?? "infrared",
    mode: isChartMode ? "weather-chart" : isSatelliteMode ? "satellite" : isDistributionMode ? "weather-distribution" : "radar", loadingMarkup: activeMeta ? "" : loadingMarkup });
  const range = length > 1
    ? buildWeatherTimeTimelineMarkup(
      frameMeta,
      activeIndex,
      (item) => isLightningMode
        ? item?.timeLabel
        : (isSatelliteMode ? item?.timeLabel : compactWeatherTimeLabel(item?.title)),
      `<input type="range" class="weather-time-range mobile-dock-range-input" min="0" max="${length - 1}" value="${activeIndex}" ${timelineUnavailable ? "disabled" : ""} data-mobile-dock-control ${isChartMode ? "data-mobile-weather-chart-slider" : (isSatelliteMode ? "data-mobile-weather-satellite-slider" : (isLightningMode ? "data-mobile-lightning-slider" : (isDistributionMode ? "data-mobile-weather-distribution-slider" : "data-mobile-radar-slider")))} ${frameDatesAttribute} aria-valuetext="${escapeHtml(`${activeMeta?.title || "--"} · ${activeMeta?.meta || "--"}`)}" aria-label="${isChartMode ? "天気図" : (isSatelliteMode ? "衛星雲画像" : (isLightningMode ? "雷" : (isDistributionMode ? getWeatherDistributionLabel(weatherDistributionMode) : "雨雲レーダー")))}時刻">`,
      { compact: true }
    )
    : buildWeatherTimeTimelineMarkup(
      frameMeta,
      activeIndex,
      (item) => isLightningMode
        ? item?.timeLabel
        : (isSatelliteMode ? item?.timeLabel : compactWeatherTimeLabel(item?.title)),
      '<span class="weather-time-range-placeholder" aria-hidden="true"></span>',
      { compact: true }
    );

  return `
    <div class="mobile-dock-content mobile-dock-radar" aria-busy="${Boolean(loadingLabel)}">
      <div class="mobile-dock-action-row mobile-dock-mode-switch mobile-dock-segmented" role="group" aria-label="表示レイヤー">
        ${buildRadarOverlayButtons(selected)}
      </div>
      <div class="mobile-dock-weather-timeline mobile-weather-timeline-axis${loadingLabel ? " is-loading" : ""}" aria-busy="${loadingLabel ? "true" : "false"}">
        ${toolbar}
        ${range}
        ${activeMeta ? loadingMarkup : ""}
      </div>
    </div>
  `;
}
function updateMobileRadarSliderProgress(slider) {
  const value = Number(slider.value) || 0;
  const timeline = slider.closest(".weather-time-timeline");
  updateWeatherTimelinePosition(timeline, value);
  syncWeatherTimelineActiveTick(timeline, value);
}

function updateMobileWeatherChartSliderPreview(slider) {
  updateMobileRadarSliderProgress(slider);
  updateMobileWeatherDate(slider);
}

function updateMobileWeatherDate(slider, value = Number(slider?.value)) {
  const root = slider?.closest("#mobile-context-dock");
  if (!root) return;
  const frames = parseJsonArray(slider.dataset.mobileWeatherFrames);
  const frame = frames[clampIndex(value, frames.length)];
  const date = root.querySelector("[data-mobile-weather-date]");
  const time = root.querySelector("[data-mobile-weather-time]");
  const kind = root.querySelector("[data-mobile-weather-kind]");
  if (date) date.textContent = compactWeatherDateLabel(frame?.title);
  if (time) { time.textContent = compactWeatherTimeLabel(frame?.title || "--:--", slider.hasAttribute?.("data-mobile-weather-satellite-slider")); time.title = frame?.title || "--"; }
  if (kind) kind.textContent = localizeText(frame?.kind || "--");
  slider.setAttribute("aria-valuetext", [frame?.title, frame?.kind].filter(Boolean).join(" · ") || "--");
}
function buildMobileContextMarkup(kicker, title, meta = "", progress = "") {
  return `
    <div class="mobile-dock-content">
      <span class="mobile-dock-kicker">${escapeHtml(kicker)}</span>
      <div class="mobile-dock-row">
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(meta)}</span>
      </div>
      ${progress ? `<div class="mobile-dock-range" style="--mobile-dock-progress:${escapeHtml(progress)}"><span></span></div>` : ""}
    </div>
  `;
}

function buildMobileDockLoadingStatus(label) {
  return `
    <div class="mobile-dock-loading-status" role="status" aria-live="polite">
      <span aria-hidden="true"></span>
      <strong>${escapeHtml(localizeText(label))}</strong>
    </div>
  `;
}

function getActiveTyphoonSelection(typhoons = [], selectedTyphoonId = "") {
  const activeId = String(selectedTyphoonId ?? typhoons[0]?.id ?? "");
  const activeIndex = Math.max(0, typhoons.findIndex((typhoon, index) => {
    const id = String(typhoon.id ?? `typhoon-${index}`);
    return id === activeId;
  }));
  return {
    activeIndex,
    activeTyphoon: typhoons[activeIndex] ?? typhoons[0]
  };
}

function getAmedasMetric(metricId) {
  return AMEDAS_METRICS.find((item) => item.id === metricId) ?? AMEDAS_METRICS[0];
}

function countAmedasPoints(data = {}, metricId) {
  return (data.points ?? []).filter((point) => {
    const value = point.values?.[metricId];
    return shouldIncludeAmedasValue(metricId, value);
  }).length;
}

function findNearestAmedasPoint(data = {}, currentLocation, metricId) {
  const origin = normalizeCoordinatePair(currentLocation?.coordinates);
  if (!origin) return null;

  return (data.points ?? []).reduce((nearest, point) => {
    const coordinates = normalizeCoordinatePair(point.coordinates);
    const value = point.values?.[metricId];
    if (!coordinates || !Number.isFinite(value)) return nearest;

    const distanceKm = getDistanceKm(origin, coordinates);
    if (!Number.isFinite(distanceKm) || (nearest && nearest.distanceKm <= distanceKm)) return nearest;
    return {
      id: point.id,
      name: point.name ?? point.id ?? "観測点",
      value,
      distanceKm
    };
  }, null);
}

function getAmedasNearestFallbackText(currentLocation) {
  if (currentLocation?.status === "loading") return "現在地取得中";
  if (currentLocation?.status && currentLocation.status !== "found") return "現在地未取得";
  return "最寄り観測点なし";
}

function normalizeCoordinatePair(value) {
  if (!Array.isArray(value) || value.length < 2) return null;
  const longitude = Number(value[0]);
  const latitude = Number(value[1]);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return [longitude, latitude];
}

function findLatestWeatherChartAnalysisIndex(frames) {
  const now = Date.now() + 5 * 60 * 1000;
  return frames.reduce((latestIndex, frame, index) => {
    const time = new Date(frame?.latestTime ?? frame?.targetTime ?? frame?.reportTime ?? "").getTime();
    if (frame?.chartKind === "forecast" || !Number.isFinite(time) || time > now) return latestIndex;
    return index;
  }, -1);
}

function getWeatherChartFrameKindLabel(frame) {
  if (frame?.chartKind === "forecast") {
    const hours = Number(frame.forecastHours);
    if (Number.isFinite(hours) && hours > 0) return `${hours}時間予想`;
    return "予想";
  }
  return "実況";
}

function clampIndex(index, length) {
  if (!length) return 0;
  return Math.max(0, Math.min(length - 1, Number(index) || 0));
}

function updateWeatherChartSliderPreview(slider) {
  const activeIndex = Number(slider.value);
  const timeline = slider.closest(".weather-time-timeline");
  if (timeline) {
    updateWeatherTimelinePosition(timeline, activeIndex);
    syncWeatherTimelineActiveTick(timeline, activeIndex);
  }

  const meta = parseWeatherChartFrameMeta(slider.dataset.frameMeta);
  const activeMeta = meta[clampIndex(activeIndex, meta.length)];
  if (!activeMeta) return;

  const root = slider.closest("#weather-chart-controls");
  const kind = root?.querySelector(".weather-chart-head .weather-chart-kind");
  const time = root?.querySelector(".weather-chart-head strong");
  if (kind) {
    kind.textContent = activeMeta.kindText || "天気図";
    kind.classList.toggle("forecast", Boolean(activeMeta.isForecast));
  }
  const readout = getRadarTimeReadout(activeMeta.timeText, activeMeta.prefix || "表示時刻", "ok", slider.hasAttribute("data-weather-satellite-slider"));
  if (time) { time.textContent = readout.time; time.title = readout.fullText; }
  const caption = root?.querySelector(".radar-time-caption");
  if (caption) caption.textContent = readout.caption;
  slider.setAttribute("aria-valuetext", readout.fullText);
}

function parseWeatherChartFrameMeta(value) {
  return parseJsonArray(value);
}

function parseJsonArray(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildWeatherTimeTimelineMarkup(frames, activeIndex, getLabel, inputMarkup, { compact = false } = {}) {
  const step = compact ? 30 : 40;
  const labelEvery = 2;
  const shift = -(Math.max(0, activeIndex) * step);
  const currentIndex = frames.findIndex((frame) => frame?.isCurrent === true);
  const labelIndexes = new Set(
    frames.map((_, frameIndex) => frameIndex).filter((frameIndex) => frameIndex % labelEvery === 0)
  );
  if (currentIndex >= 0) {
    labelIndexes.add(currentIndex);
    if (currentIndex % labelEvery !== 0) {
      labelIndexes.delete(currentIndex - 1);
      labelIndexes.delete(currentIndex + 1);
    }
  }
  const labels = frames
    .map((frame, frameIndex) => ({ frame, frameIndex }))
    .filter(({ frameIndex }) => labelIndexes.has(frameIndex))
    .map(({ frame, frameIndex }) => `
      <span class="${frame?.isCurrent ? "is-current" : ""}" style="--weather-time-index:${frameIndex}">${escapeHtml(getLabel(frame) || "--")}</span>
    `)
    .join("");
  const ticks = frames.map((_, frameIndex) => `
    <span
      class="${frameIndex % labelEvery === 0 ? "major" : "minor"}${frameIndex === activeIndex ? " active" : ""}"
      data-weather-time-index="${frameIndex}"
      style="--weather-time-index:${frameIndex}"
    ></span>
  `).join("");
  return `
    <div class="weather-time-timeline${compact ? " compact" : ""}" style="--weather-time-step:${step}px;--weather-time-shift:${shift}px">
      <div class="weather-time-labels" aria-hidden="true">${labels}</div>
      <div class="weather-time-ticks" aria-hidden="true">${ticks}</div>
      <span class="weather-time-active-marker" aria-hidden="true"></span>
      ${inputMarkup}
    </div>
  `;
}

function renderWeatherTimeTimeline(root, frames, activeIndex, getLabel, options = {}) {
  if (!root) return;
  const markup = buildWeatherTimeTimelineMarkup(frames, activeIndex, getLabel, "", options);
  const template = document.createElement("template");
  template.innerHTML = markup.trim();
  const timeline = template.content.firstElementChild;
  const labels = timeline?.querySelector(".weather-time-labels");
  const ticks = timeline?.querySelector(".weather-time-ticks");
  const step = timeline?.style.getPropertyValue("--weather-time-step") || "40px";
  const shift = timeline?.style.getPropertyValue("--weather-time-shift") || "0px";
  root.style.setProperty("--weather-time-step", step);
  root.style.setProperty("--weather-time-shift", shift);
  const targetLabels = root.querySelector(".weather-time-labels");
  const targetTicks = root.querySelector(".weather-time-ticks");
  if (targetLabels && labels) targetLabels.innerHTML = labels.innerHTML;
  if (targetTicks && ticks) targetTicks.innerHTML = ticks.innerHTML;
}

function updateWeatherTimelinePosition(timeline, activeIndex) {
  if (!timeline) return;
  const step = getWeatherTimelineStep(timeline);
  timeline.style.setProperty("--weather-time-step", `${step}px`);
  timeline.style.setProperty("--weather-time-shift", `${-(Math.max(0, activeIndex) * step)}px`);
}

function updateSliderFromTimelineDrag(slider, startX, startValue, clientX) {
  const fractionalIndex = getWeatherTimelineDragIndex(slider, startX, startValue, clientX);
  if (!Number.isFinite(fractionalIndex)) return null;
  const value = Math.round(fractionalIndex);
  slider.value = String(value);
  return value;
}

function selectWeatherTimelineFrameAtPointer(slider, clientX, startValue) {
  const timeline = slider?.closest(".weather-time-timeline");
  const bounds = timeline?.getBoundingClientRect();
  if (!bounds?.width || !Number.isFinite(clientX) || !Number.isFinite(startValue)) return null;
  const position = startValue + (clientX - bounds.left - bounds.width / 2) / getWeatherTimelineStep(timeline);
  const value = Math.round(Math.max(Number(slider.min) || 0, Math.min(Number(slider.max) || 0, position)));
  slider.value = String(value);
  return value;
}

function getWeatherTimelineDragIndex(slider, startX, startValue, clientX) {
  if (!slider || !Number.isFinite(startX) || !Number.isFinite(startValue) || !Number.isFinite(clientX)) return null;
  const min = Number(slider.min) || 0;
  const max = Number(slider.max) || 0;
  const frameWidth = getWeatherTimelineStep(slider.closest(".weather-time-timeline"));
  return Math.max(min, Math.min(max, startValue + ((startX - clientX) / frameWidth)));
}

function getWeatherTimelineStep(timeline) {
  return timeline?.classList.contains("compact") ? 30 : 40;
}

function beginWeatherTimelineDrag(slider) {
  slider?.closest(".weather-time-timeline")?.classList.add("is-dragging");
}

function updateWeatherTimelineDragPosition(slider, startX, startValue, clientX) {
  const fractionalIndex = getWeatherTimelineDragIndex(slider, startX, startValue, clientX);
  if (!Number.isFinite(fractionalIndex)) return;
  updateWeatherTimelineFractionalPosition(slider, fractionalIndex);
}

function updateWeatherTimelineFractionalPosition(slider, fractionalIndex) {
  const timeline = slider?.closest(".weather-time-timeline");
  if (!timeline || !Number.isFinite(fractionalIndex)) return;
  const frameWidth = getWeatherTimelineStep(timeline);
  timeline.style.setProperty("--weather-time-shift", `${-(fractionalIndex * frameWidth)}px`);
}

function finishWeatherTimelineDrag(slider, value) {
  const timeline = slider?.closest(".weather-time-timeline");
  if (!timeline) return;
  timeline.classList.remove("is-dragging");
  updateWeatherTimelinePosition(timeline, value);
  syncWeatherTimelineActiveTick(timeline, value);
}

function compactWeatherTimeLabel(value, preserveZeroSeconds = false) {
  const text = String(value ?? "--").trim();
  const time = text.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/u);
  if (!time) return text;
  const seconds = time[3] && (preserveZeroSeconds || time[3] !== "00") ? `:${time[3]}` : "";
  return `${time[1].padStart(2, "0")}:${time[2]}${seconds}`;
}

function compactWeatherDateLabel(value) {
  const text = String(value ?? "").trim();
  const date = text.match(/(?:\d{4}\/)?(\d{1,2})\/(\d{1,2})/u);
  return date ? `${Number(date[1])}/${Number(date[2])}` : "--";
}

function syncWeatherTimelineActiveTick(timeline, activeIndex) {
  timeline.querySelectorAll("[data-weather-time-index]").forEach((tick) => {
    tick.classList.toggle("active", Number(tick.dataset.weatherTimeIndex) === activeIndex);
  });
}

function renderCurrentLocationCard(status) {
  const root = document.getElementById("current-location-card");
  if (!root) return;

  if (!status) {
    root.hidden = true;
    root.innerHTML = "";
    return;
  }

  root.hidden = false;
  const detailButton = status.detailAreaCode
    ? `<button type="button" data-current-location-area-code="${escapeHtml(status.detailAreaCode)}" data-current-location-area-name="${escapeHtml(status.detailAreaName ?? "")}">${escapeHtml(localizeText("詳細"))}</button>`
    : "";
  root.innerHTML = `${status.markup}
    ${status.place || status.updatedAt || detailButton ? `<div class="warning-status-meta">
      ${status.place ? `<span>${escapeHtml(status.place)}</span>` : ""}
      ${status.updatedAt ? `<small>${escapeHtml(localizeText("更新時刻"))}: ${escapeHtml(formatWarningTime(status.updatedAt))}</small>` : ""}
      ${detailButton}
    </div>` : ""}
    ${status.note ? `<p>${escapeHtml(localizeWarningDataText(status.note, "Could not match warnings to your current location."))}</p>` : ""}
    ${status.additionalBadges ? `<div class="warning-status-badges">${status.additionalBadges}</div>` : ""}`;
}

function setWarningSocialSharePayload(tab, state, warningView = "status") {
  const info = state.currentLocation;
  if (
    tab.id !== "warnings"
    || warningView !== "status"
    || info?.status !== "found"
    || !info.areaName
  ) {
    setSocialSharePayload("warning", null);
    return;
  }

  setSocialSharePayload("warning", {
    type: "warning",
    areaCode: info.areaCode ?? "",
    areaName: info.areaName,
    prefecture: info.prefecture ?? "",
    coordinates: info.coordinates ?? info.center ?? null,
    updatedAt: info.updatedAt ?? state.data?.updatedAt ?? state.data?.latestTime ?? "",
    message: info.message ?? "",
    areaWarnings: (state.data?.activeAreas ?? []).map((area) => ({
      areaCode: area.areaCode ?? "",
      warnings: (area.warnings ?? []).map((warning) => ({
        label: warning.label ?? warning.name ?? "警報・注意報",
        level: warning.level ?? "none"
      }))
    })),
    warnings: (info.warnings ?? []).map((warning) => ({
      label: warning.label ?? warning.name ?? "警報・注意報",
      level: warning.level ?? "none",
      status: warning.status ?? "",
      updatedAt: warning.updatedAt ?? ""
    }))
  });
}

function getWarningSeverityRank(level) {
  return {
    emergency: 6,
    danger: 5,
    high: 5,
    warning: 4,
    middle: 3,
    advisory: 2,
    low: 1
  }[String(level ?? "")] ?? 0;
}

function getWarningGroupItems(group, warningView) {
  if (warningView === "early") {
    return (group?.areas ?? []).flatMap((area) => (area.probabilities ?? []).map((probability) => ({
      label: formatEarlyProbabilityBadge(probability),
      level: probability.level
    })));
  }
  return (group?.areas ?? []).flatMap((area) => area.warnings ?? []);
}

function getWarningGroupTone(group, warningView) {
  const primary = [...getWarningGroupItems(group, warningView)]
    .sort((left, right) => getWarningSeverityRank(right.level) - getWarningSeverityRank(left.level))[0];
  const level = String(primary?.level ?? "none");
  if (["emergency", "danger", "high", "warning", "middle", "advisory"].includes(level)) return level;
  return "none";
}

function getWarningGroupSummary(group, warningView) {
  const labels = [...new Set(getWarningGroupItems(group, warningView)
    .map((item) => localizeWarningDisplayText(item.label))
    .filter(Boolean))];
  if (!labels.length) return localizeText("発表なし");
  const english = getCurrentLanguage() === "en";
  const summary = labels.slice(0, 2).join(english ? " · " : "・");
  if (labels.length <= 2) return summary;
  return `${summary}${english ? " · " : " "}${localizeText(`ほか${labels.length - 2}種類`)}`;
}

function buildWarningAreaRowsMarkup(group, warningView) {
  return (group?.areas ?? []).map((area) => `
    <article class="warning-area-row${warningView === "early" ? " early-warning-row" : ""}${String(area.areaCode) === selectedWarningAreaCode ? " selected" : ""}" data-warning-area-code="${escapeHtml(area.areaCode)}">
      <strong>${escapeHtml(localizeWarningDisplayText(area.areaName))}</strong>
      <div class="warning-badges">
        ${warningView === "early"
          ? (area.probabilities ?? []).map((probability) => `
            <span class="warning-badge early-warning-badge early-warning-badge-${escapeHtml(probability.level)}">${escapeHtml(localizeWarningDisplayText(formatEarlyProbabilityBadge(probability)))}</span>
          `).join("")
          : (!area.warnings?.length && area.outlook?.length
            ? `<span class="warning-badge warning-badge-none">${escapeHtml(localizeText("今後の見通し"))}</span>`
            : buildWarningBadgesMarkup(area.warnings))}
      </div>
    </article>
  `).join("");
}

function buildWarningGroupAccordionMarkup(group, warningView, groupKey, expanded) {
  const count = Number(group?.count ?? group?.areas?.length ?? 0);
  const groupName = localizeWarningDisplayText(group?.prefecture ?? "");
  const summary = getWarningGroupSummary(group, warningView);
  return `
    <section class="warning-prefecture-group warning-prefecture-group-${escapeHtml(getWarningGroupTone(group, warningView))}${expanded ? " is-open" : ""}" data-warning-group="${escapeHtml(groupKey)}">
      <button type="button" class="warning-prefecture-toggle" data-warning-group-toggle="${escapeHtml(groupKey)}" aria-expanded="${expanded ? "true" : "false"}">
        <span class="warning-prefecture-marker" aria-hidden="true"></span>
        <span class="warning-prefecture-copy">
          <strong>${escapeHtml(groupName)}</strong>
          <small>${escapeHtml(summary)}</small>
        </span>
        <span class="warning-prefecture-count">${escapeHtml(localizeText(`${count}地域`, getCurrentLanguage()))}</span>
        <span class="warning-prefecture-chevron" aria-hidden="true"></span>
      </button>
      <div class="warning-prefecture-body" aria-hidden="${expanded ? "false" : "true"}">
        ${expanded ? `<div class="warning-prefecture-body-inner">${buildWarningAreaRowsMarkup(group, warningView)}</div>` : ""}
      </div>
    </section>
  `;
}

function animateWarningDetailContent(root) {
  root.classList.remove("is-entering");
  void root.offsetWidth;
  root.classList.add("is-entering");
  window.setTimeout(() => root.classList.remove("is-entering"), 260);
}

function renderWarningGroupAccordions(root, groups, warningView, { animate = true } = {}) {
  activeWarningGroupsByKey = new Map();
  warningGroupKeyByAreaCode = new Map();

  const entries = groups.map((group, index) => {
    const key = `${warningView}-${index}-${group?.prefecture ?? "group"}`;
    const entry = { group, warningView };
    activeWarningGroupsByKey.set(key, entry);
    (group?.areas ?? []).forEach((area) => warningGroupKeyByAreaCode.set(String(area.areaCode), key));
    return { ...entry, key };
  });

  const selectedGroupKey = warningGroupKeyByAreaCode.get(selectedWarningAreaCode);
  const openGroupKey = selectedGroupKey
    ?? (activeWarningGroupsByKey.has(expandedWarningGroupKey) ? expandedWarningGroupKey : "")
    ?? "";
  expandedWarningGroupKey = openGroupKey;
  root.innerHTML = `<div class="warning-prefecture-groups">${entries.map(({ group, key }) => (
    buildWarningGroupAccordionMarkup(group, warningView, key, key === openGroupKey)
  )).join("")}</div>`;
  root.removeAttribute("aria-busy");
  if (animate) animateWarningDetailContent(root);
  refreshOpenWarningModal();
}

function renderKikikuruWarningDetails(root, state, activeKikikuruLayer) {
  const isLayerRefresh = Boolean(root.querySelector(".warning-prefecture-groups"));
  const options = KIKIKURU_LAYER_OPTIONS.map((option) => ({
    ...option,
    active: option.id === activeKikikuruLayer
  }));

  root.innerHTML = `
    <div class="warning-kikikuru-layer-switch mobile-dock-segmented" role="group" aria-label="${escapeHtml(localizeWarningDisplayText("表示レイヤー"))}">
      ${options.map((option) => `
        <button type="button" class="mobile-dock-action${option.active ? " active" : ""}" data-kikikuru-layer="${escapeHtml(option.id)}" aria-pressed="${option.active ? "true" : "false"}"${option.active ? " disabled" : ""}>${escapeHtml(localizeWarningDisplayText(option.label))}</button>
      `).join("")}
    </div>
  `;
  const layerSwitch = root.querySelector(".warning-kikikuru-layer-switch.mobile-dock-segmented");
  const warningViewTabs = document.getElementById("warning-view-tabs");
  if (layerSwitch && warningViewTabs) {
    layerSwitch.dataset.warningLayerSwitchPositioned = "true";
    warningViewTabs.insertAdjacentElement("afterend", layerSwitch);
    setupSegmentedControls(layerSwitch);
  }
  layerSwitch?.classList.add("is-initializing");
  if (layerSwitch) syncMobileDockSegmentIndicator(layerSwitch);
  window.requestAnimationFrame(() => {
    layerSwitch?.classList.remove("is-initializing");
  });

  const groups = getPublishedWarningGroups(state.data);
  if (groups.length === 0) {
    renderNoPublishedWarnings(root);
    return;
  }
  renderWarningGroupAccordions(root, groups, "status", { animate: !isLayerRefresh });
}

function renderWarningDetails(tab, state, warningView = "status") {
  const root = document.getElementById("warning-detail-list");
  if (!root) return;
  root.removeAttribute("aria-busy");

  const activeKikikuruLayer = state.activeKikikuruLayer
    ?? state.data?.activeKikikuruLayer
    ?? KIKIKURU_LAYER_OPTIONS[0]?.id;
  const isWarnings = tab.id === "warnings" && ["status", "early", "kikikuru", "river"].includes(warningView);
  root.hidden = !isWarnings;
  if (!isWarnings) {
    document.querySelector("[data-warning-layer-switch-positioned='true']")?.remove();
    closeWarningModal();
    return;
  }

  const canReuseRenderedDetails =
    state.status === "ok"
    && root.childElementCount > 0
    && lastWarningDetailsData === state.data
    && lastWarningDetailsView === warningView
    && lastWarningDetailsStatus === state.status
    && lastWarningDetailsAreaCode === selectedWarningAreaCode
    && lastWarningDetailsLayer === activeKikikuruLayer;
  if (canReuseRenderedDetails) return;

  document.querySelector("[data-warning-layer-switch-positioned='true']")?.remove();

  if (lastWarningDetailsView !== warningView) closeWarningModal();
  lastWarningDetailsData = state.data ?? null;
  lastWarningDetailsView = warningView;
  lastWarningDetailsStatus = state.status ?? "";
  lastWarningDetailsAreaCode = selectedWarningAreaCode;
  lastWarningDetailsLayer = activeKikikuruLayer;

  if (warningView === "river") {
    renderRiverFloodDetails(root, state.data?.riverFlood);
    return;
  }

  if (state.status === "loading") {
    root.innerHTML = `
      <div class="warning-empty">${escapeHtml(localizeText("取得中..."))}</div>
    `;
    activeWarningAreasByCode = new Map();
    return;
  }

  if (state.status === "error") {
    root.innerHTML = `
      <div class="warning-empty">${escapeHtml(localizeText("取得失敗"))}</div>
    `;
    activeWarningAreasByCode = new Map();
    return;
  }

  if (warningView === "kikikuru") {
    activeWarningAreasByCode = new Map();
    renderKikikuruWarningDetails(root, state, activeKikikuruLayer);
    return;
  }

  if (warningView === "early") {
    renderEarlyWarningDetails(root, state);
    return;
  }

  const displayGroups = getPublishedWarningGroups(state.data);
  activeWarningAreasByCode = new Map(displayGroups.flatMap((group) => group.areas.map((area) => [String(area.areaCode), area])));

  if (displayGroups.length === 0) {
    renderNoPublishedWarnings(root);
    refreshOpenWarningModal();
    return;
  }

  renderWarningGroupAccordions(root, displayGroups, "status");
}

function mergeWarningOutlookGroups(groups, outlookAreas) {
  if (!outlookAreas.length) return groups;
  const areasByCode = new Map(outlookAreas.map((area) => [String(area.areaCode), area]));
  const groupsByPrefecture = new Map(groups.map((group) => [group.prefecture, {
    ...group,
    areas: group.areas.map((area) => {
      const code = String(area.areaCode);
      const outlook = areasByCode.get(code)?.outlook;
      areasByCode.delete(code);
      return area.outlook?.length || !outlook ? area : { ...area, outlook };
    })
  }]));
  for (const area of areasByCode.values()) {
    if (!groupsByPrefecture.has(area.prefecture)) {
      groupsByPrefecture.set(area.prefecture, { prefecture: area.prefecture, areas: [] });
    }
    const group = groupsByPrefecture.get(area.prefecture);
    group.areas.push(area);
    group.count = group.areas.length;
  }
  return [...groupsByPrefecture.values()];
}

function renderNoPublishedWarnings(root) {
  activeWarningGroupsByKey = new Map();
  warningGroupKeyByAreaCode = new Map();
  activeWarningAreasByCode = new Map();
  expandedWarningGroupKey = "";
  root.innerHTML = `
    <div class="warning-empty">
      ${escapeHtml(localizeText("発表中の警報・注意報はありません"))}<br>
      ${escapeHtml(localizeText("地図上の市区町村を選ぶと、今後の見通しを確認できます。"))}
    </div>
  `;
}

function getPublishedWarningGroups(data = {}) {
  const groups = mergeRiverFloodWarningsIntoGroups(
    data.groups ?? [],
    getRiverFloodReports(data.riverFlood)
  );
  return mergeWarningOutlookGroups(groups, data.outlookAreas ?? []);
}

function renderRiverFloodDetails(root, riverFlood = {}) {
  const reports = getRiverFloodReports(riverFlood);
  activeRiverFloodReportsById = new Map(reports.map((report) => [String(report.id), report]));
  activeWarningAreasByCode = new Map();
  root.innerHTML = buildRiverFloodListMarkup(reports);
  if (reports.length) animateWarningDetailContent(root);
}

function getRiverFloodReports(riverFlood = {}) {
  if (riverFlood?.status !== "ok" || !Array.isArray(riverFlood.reports)) return [];
  return [...riverFlood.reports].sort((left, right) =>
    Number(right.level ?? 0) - Number(left.level ?? 0)
  );
}

function buildRiverFloodListMarkup(reports = []) {
  if (!reports.length) return "";
  return `<div class="river-flood-list">${reports.map((report) => `
    <button type="button" class="river-flood-row" data-river-flood-id="${escapeHtml(report.id)}">
      <span class="river-flood-row-main">
        <strong>${escapeHtml(getRiverForecastDisplayName(report))}</strong>
        <small>${escapeHtml(localizeText("更新時刻"))}: ${escapeHtml(formatWarningTime(report.updatedAt))}</small>
      </span>
      <span class="river-flood-row-status">
        ${buildRiverFloodBadge(report, report.levelLabel)}
      </span>
    </button>`).join("")}</div>`;
}
function renderEarlyWarningDetails(root, state) {
  const groups = state.data?.earlyWarnings?.groups ?? [];
  const areas = state.data?.earlyWarnings?.areas ?? [];
  const municipalityAreas = state.data?.earlyWarnings?.municipalityAreas ?? [];

  if (!state.data?.earlyDetailsLoaded) {
    const message = state.data?.earlyDetailsFailed ? "取得できません" : "取得中...";
    root.innerHTML = `
      <div class="warning-empty">${escapeHtml(localizeText(message))}</div>
    `;
    activeWarningAreasByCode = new Map();
    return;
  }

  if (groups.length === 0) {
    root.innerHTML = `
      <div class="warning-empty">${escapeHtml(localizeText("早期注意情報は発表されていません"))}</div>
    `;
    activeWarningAreasByCode = new Map();
    refreshOpenWarningModal();
    return;
  }

  activeWarningAreasByCode = new Map([
    ...areas.map((area) => [String(area.areaCode), area]),
    ...municipalityAreas.map((area) => [String(area.areaCode), area])
  ]);

  renderWarningGroupAccordions(root, groups, "early");
}

function buildRiverBulletinTextMarkup(report = {}) {
  const sourceValues = [report.condition, report.headline, ...(report.warningTexts ?? [])]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
  if (getCurrentLanguage() !== "en") {
    return sourceValues.map((value, index) => `<p class="${index === 0 ? "river-flood-condition" : "river-flood-message"}">${escapeHtml(value)}</p>`).join("");
  }

  const localizedValues = sourceValues
    .map((value) => localizeWarningDataText(value, ""))
    .filter(Boolean);
  const omitted = localizedValues.length < sourceValues.length;
  const statusFallback = Number(report.level ?? 0) > 0
    ? `Level ${report.level} designated river flood forecast is in effect.`
    : "No designated river flood forecast is currently in effect.";
  const statusMarkup = localizedValues.length
    ? localizedValues.map((value, index) => `<p class="${index === 0 ? "river-flood-condition" : "river-flood-message"}">${escapeHtml(value)}</p>`).join("")
    : `<p class="river-flood-condition">${escapeHtml(statusFallback)}</p>`;
  const sourceLink = omitted && report.url
    ? `<p class="river-flood-message"><a href="${escapeHtml(report.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(localizeText("気象庁発表原文を確認"))}</a></p>`
    : "";
  const omittedNote = omitted
    ? `<p class="river-flood-message">${escapeHtml(localizeText("詳細な発表本文は気象庁の原文で確認してください。"))}</p>`
    : "";
  return `${statusMarkup}${omittedNote}${sourceLink}`;
}

function openRiverFloodModal(reportId, fallback = {}) {
  const report = activeRiverFloodReportsById.get(String(reportId)) ?? {
    forecastAreaCode: fallback.forecastAreaCode ?? "",
    forecastAreaName: fallback.forecastAreaName || "指定河川",
    level: 0,
    levelLabel: "発表なし",
    condition: "現在、発表中の指定河川洪水予報はありません。",
    warningTexts: [],
    stations: [],
    rainfall: [],
    affectedAreas: []
  };
  const modal = document.getElementById("warning-modal");
  const content = document.getElementById("warning-modal-content");
  if (!modal || !content) return;
  const forecastAreaName = getRiverForecastDisplayName(report);
  content.innerHTML = `
    <header class="warning-modal-head river-flood-modal-head">
      <span>${escapeHtml(localizeText("指定河川洪水予報"))}</span>
      <h2 id="warning-modal-title">${escapeHtml(forecastAreaName)}</h2>
      ${report.updatedAt ? `<p>${escapeHtml(localizeText("更新時刻"))}: ${escapeHtml(formatWarningTime(report.updatedAt))}</p>` : ""}
    </header>
    <div class="warning-modal-body">
    <section class="warning-modal-section">
      <h3>${escapeHtml(localizeText("発表状況"))}</h3>
      ${buildRiverFloodBadge(report, report.levelLabel)}
      ${buildRiverBulletinTextMarkup(report)}
    </section>
    ${buildRiverStationSection(report.stations)}
    ${buildRiverRainfallSection(report.rainfall)}
    ${buildRiverAffectedAreaSection(report.affectedAreas)}
    </div>
  `;
  modal.hidden = false;
  document.body.classList.add("modal-open");
}

function buildRiverStationSection(stations = []) {
  if (!stations.length) return "";
  return `<section class="warning-modal-section"><h3>${escapeHtml(localizeText("観測所の水位実況・予測"))}</h3><div class="river-station-list">${stations.map((station, index) => {
    const latest = station.values?.[0];
    const peak = [...(station.values ?? [])].filter((value) => Number.isFinite(value.value)).sort((left, right) => right.value - left.value)[0];
    const stationName = localizeWarningDataText(station.name, `Observation station ${index + 1}`);
    const stationLocation = localizeWarningDataText(station.location, "");
    return `<article class="river-station-card"><div><strong>${escapeHtml(stationName)}</strong>${stationLocation ? `<span>${escapeHtml(stationLocation)}</span>` : ""}</div><dl><div><dt>${escapeHtml(localizeText("現在"))}</dt><dd>${escapeHtml(formatRiverWaterLevel(latest))}</dd></div><div><dt>${escapeHtml(localizeText("予測最大"))}</dt><dd>${escapeHtml(formatRiverWaterLevel(peak))}</dd></div></dl></article>`;
  }).join("")}</div></section>`;
}

function buildRiverRainfallSection(items = []) {
  if (!items.length) return "";
  return `<section class="warning-modal-section"><h3>${escapeHtml(localizeText("流域雨量"))}</h3><div class="river-rainfall-list">${items.map((item, index) => {
    const latest = item.values?.at(-1);
    return `<div><strong>${escapeHtml(localizeWarningDataText(item.areaName, `River basin ${index + 1}`))}</strong><span>${escapeHtml(formatRiverRainfall(latest))}</span></div>`;
  }).join("")}</div></section>`;
}

function formatRiverRainfall(value) {
  if (!value) return "-";
  if (!Number.isFinite(value.value)) return localizeWarningDataText(value.condition || "欠測", "Missing");
  return `${value.value}${value.unit || "mm"}`;
}

function buildRiverAffectedAreaSection(areas = []) {
  if (!areas.length) return "";
  const cities = [...new Set(areas.map((area) => [area.prefecture, area.city].filter(Boolean).join(" ")).filter(Boolean))]
    .map((city, index) => localizeWarningDataText(city, `Affected area ${index + 1}`));
  return `<section class="warning-modal-section"><h3>${escapeHtml(localizeText("氾濫により浸水が想定される地区"))}</h3><div class="river-affected-cities">${cities.map((city) => `<span>${escapeHtml(city)}</span>`).join("")}</div></section>`;
}

function formatRiverWaterLevel(value) {
  if (!value) return "-";
  if (!Number.isFinite(value.value)) return localizeWarningDataText(value.condition || "欠測", "Missing");
  const level = Number.isFinite(value.level) ? ` / ${localizeText(`レベル${value.level}`)}` : "";
  return `${value.value}${value.unit || "m"}${level}`;
}
function hasLoadedWarningOutlook(data, areaCode) {
  return Boolean(data?.statusDetailAreaCodes?.some((code) => String(code) === areaCode));
}

function openWarningModal(areaCode, { resetScroll = false } = {}) {
  const request = selectedWarningRequest?.areaCode === String(areaCode) ? selectedWarningRequest : null;
  const area = activeWarningAreasByCode.get(String(areaCode)) ?? request?.fallbackArea;
  const modal = document.getElementById("warning-modal");
  const content = document.getElementById("warning-modal-content");
  if (!area || !modal || !content) return;
  if (area.kind === "early") {
    openEarlyWarningModal(area, modal, content);
    return;
  }

  const warnings = area.warnings ?? [];
  const outlookRows = area.outlook ?? [];
  const oldBody = content.querySelector(".warning-modal-body");
  const oldScrollers = Array.from(content.querySelectorAll(".warning-outlook-scroll"));
  const focusedScroller = resetScroll ? -1 : oldScrollers.indexOf(document.activeElement);
  const scrollTop = resetScroll ? 0 : oldBody?.scrollTop ?? 0;
  const scrollLefts = resetScroll ? [] : oldScrollers.map((scroller) => scroller.scrollLeft);
  content.innerHTML = `
    <header class="warning-modal-head">
      ${area.prefecture ? `<span>${escapeHtml(localizeWarningDisplayText(area.prefecture))}</span>` : ""}
      <h2 id="warning-modal-title">${escapeHtml(localizeWarningDisplayText(area.areaName))}</h2>
      ${area.updatedAt && !warnings.some((warning) => warning.updatedAt) ? `<p>${escapeHtml(localizeText("更新時刻"))} ${escapeHtml(formatWarningTime(area.updatedAt))}</p>` : ""}
    </header>
    <div class="warning-modal-body warning-status-detail">
      <section class="warning-modal-section">
        <h3>${escapeHtml(localizeText("発表中の警報・注意報"))}</h3>
        ${warnings.length === 0
          ? `<p class="warning-modal-empty">${escapeHtml(localizeText("発表中の警報・注意報はありません"))}</p>`
          : `<div class="warning-modal-warning-list">${warnings.map((warning) => `
            <article class="warning-modal-warning">
              ${buildWarningBadgeMarkup(warning)}
              <div class="warning-modal-warning-meta">
                ${warning.status ? `<span>${escapeHtml(localizeWarningDisplayText(warning.status))}</span>` : ""}
                ${warning.updatedAt ? `<time datetime="${escapeHtml(warning.updatedAt)}">${escapeHtml(formatWarningTime(warning.updatedAt))}</time>` : ""}
              </div>
            </article>
          `).join("")}</div>`}
      </section>
      <section class="warning-modal-section">
        <h3>${escapeHtml(localizeText("今後の見通し"))}</h3>
        ${buildWarningOutlookTable(outlookRows, {
          loading: !hasLoadedWarningOutlook(lastWarningDetailsData, String(areaCode)),
          failed: request?.failed
        })}
        ${buildWarningOutlookLegend(outlookRows)}
      </section>
    </div>
  `;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  content.querySelector(".warning-modal-body").scrollTop = scrollTop;
  content.querySelectorAll(".warning-outlook-scroll").forEach((scroller, index) => {
    scroller.scrollLeft = scrollLefts[index] ?? 0;
    if (index === focusedScroller) scroller.focus({ preventScroll: true });
  });
}

function openEarlyWarningModal(area, modal, content) {
  content.innerHTML = `
    <header class="warning-modal-head">
      <span>${escapeHtml(localizeWarningDisplayText(area.prefecture ?? ""))}</span>
      <h2 id="warning-modal-title">${escapeHtml(localizeWarningDisplayText(area.displayAreaName ?? area.areaName))}</h2>
      <p>${escapeHtml(localizeText("更新時刻"))}: ${escapeHtml(formatWarningTime(area.updatedAt))}</p>
    </header>
    <div class="warning-modal-body">
    <section class="warning-modal-section">
      <h3>${escapeHtml(localizeText("早期注意情報（警報級の可能性）"))}</h3>
      <div class="warning-modal-warning-list">
        <article class="warning-modal-warning">
          <div class="warning-badges">
            ${(area.probabilities ?? []).map((probability) => `
              <span class="warning-badge early-warning-badge early-warning-badge-${escapeHtml(probability.level)}">${escapeHtml(localizeWarningDisplayText(formatEarlyProbabilityBadge(probability)))}</span>
            `).join("")}
          </div>
        </article>
      </div>
    </section>
    <section class="warning-modal-section">
      <h3>${escapeHtml(localizeText("期間別の可能性"))}</h3>
      ${buildWarningOutlookTable(area.rows ?? [], { splitLongPeriods: false })}
    </section>
    </div>
  `;
  modal.hidden = false;
  document.body.classList.add("modal-open");
}

function buildWarningOutlookTable(rows, options = {}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return buildWarningOutlookTableSection(rows, options);
  }
  if (options.splitLongPeriods === false) {
    return buildWarningOutlookTableSection(rows, { ...options, kind: "combined" });
  }
  const { hourlyRows, dailyRows } = splitWarningOutlookRows(rows);
  return [
    buildWarningOutlookTableSection(hourlyRows, { ...options, kind: "hourly" }),
    buildWarningOutlookTableSection(dailyRows, { ...options, kind: "daily" })
  ].filter(Boolean).join("");
}

function buildWarningOutlookTableSection(rows, options = {}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    if (options.kind) return "";
    if (options.failed && options.loading) {
      return `<p class="warning-modal-empty" role="status">${escapeHtml(localizeText("今後の見通しを取得できませんでした。"))}</p>`;
    }
    if (options.loading) {
      return buildModalLoadingState({
        title: localizeText("今後の見通しを取得中です。"),
        compact: true,
        inline: true
      });
    }
    return `<p class="warning-modal-empty">${escapeHtml(localizeText("今後の見通しはありません。"))}</p>`;
  }

  const isDaily = options.kind === "daily";
  const isCompact = options.kind === "hourly";
  const isEnglish = getCurrentLanguage() === "en";
  const sectionTitle = options.kind === "combined"
    ? (isEnglish ? "Outlook by period" : "期間ごとの見通し")
    : (isDaily
      ? (isEnglish ? "Daily outlook" : "日ごとの見通し")
      : (isEnglish ? "Time periods" : "時間帯別"));
  const sectionNote = isCompact ? (isEnglish ? "JST" : "日本時間") : "";
  const times = collectOutlookTableSlots(rows);
  return `
    <div class="warning-outlook-block warning-outlook-block-${isDaily ? "daily" : "hourly"}">
      <div class="warning-outlook-block-heading">
        <strong>${escapeHtml(sectionTitle)}</strong>
        ${sectionNote ? `<span>${escapeHtml(sectionNote)}</span>` : ""}
      </div>
      <div class="warning-outlook-scroll" tabindex="0" role="region" aria-label="${escapeHtml(sectionTitle)}">
        <table class="warning-outlook-table warning-outlook-table-${isDaily ? "daily" : "hourly"}${isCompact ? " is-compact" : ""}">
          <thead>
            ${buildWarningOutlookTableHead(times, { isDaily, isCompact })}
          </thead>
          <tbody>
            ${rows.map((row) => `
              <tr>
                <th scope="row">${escapeHtml(localizeText(formatOutlookTypeLabel(row.type)))}${row.localName ? `<span>${escapeHtml(localizeText(row.localName))}</span>` : ""}</th>
                ${times.map((timeSlot) => {
                  const slot = findMatchingOutlookSlot(row.slots, timeSlot);
                  const level = slot.level ?? 0;
                  const label = localizeWarningDisplayText(formatOutlookCellLabel(slot));
                  const severity = warningOutlookLevelLabels.get(level);
                  const accessibleLabel = severity ? [localizeText(severity), label].filter(Boolean).join(" · ") : label;
                  return `<td class="warning-outlook-level-${escapeHtml(level)}"${accessibleLabel ? ` aria-label="${escapeHtml(accessibleLabel)}"` : ""}>${escapeHtml(label)}</td>`;
                }).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

const warningOutlookLevelLabels = new Map([[2, "注意報"], [3, "警報"], [4, "危険警報"], [5, "特別警報"]]);

function buildWarningOutlookLegend(rows) {
  const activeLevels = new Set(rows.flatMap((row) => (row.slots ?? []).map((slot) => slot.level)));
  const levels = [...warningOutlookLevelLabels].filter(([level]) => activeLevels.has(level));
  if (!levels.length) return "";
  return `<ul class="warning-outlook-legend" aria-label="${escapeHtml(localizeText("凡例"))}">${levels.map(([level, label]) => `
    <li><span class="warning-outlook-level-${level}" aria-hidden="true"></span>${escapeHtml(localizeText(label))}</li>
  `).join("")}</ul>`;
}

function buildWarningOutlookTableHead(times, { isDaily = false, isCompact = false } = {}) {
  if (isDaily) {
    return `
      <tr>
        <th class="warning-outlook-type" scope="col">${escapeHtml(localizeText("種別"))}</th>
        ${times.map(buildDailyWarningOutlookTimeHeading).join("")}
      </tr>
    `;
  }

  const language = getCurrentLanguage();
  const dateGroups = [];
  times.forEach((slot) => {
    const date = getWarningOutlookStartDateDisplay(slot, { language });
    const current = dateGroups.at(-1);
    if (current?.key === date.key) {
      current.count += 1;
      return;
    }
    dateGroups.push({ ...date, count: 1 });
  });

  return `
    <tr class="warning-outlook-date-row">
      <th class="warning-outlook-type" scope="col" rowspan="2">${escapeHtml(localizeText("種別"))}</th>
      ${dateGroups.map((group) => `
        <th colspan="${group.count}"><span>${escapeHtml(group.label)}</span></th>
      `).join("")}
    </tr>
    <tr class="warning-outlook-period-row">
      ${times.map((slot) => buildHourlyWarningOutlookTimeHeading(slot, isCompact)).join("")}
    </tr>
  `;
}

function formatOutlookTypeLabel(type) {
  return type === "暴風" ? "強風" : type;
}

function buildDailyWarningOutlookTimeHeading(slot) {
  const language = getCurrentLanguage();
  const { dateLabel, timeLabel } = getWarningOutlookTimeDisplay(slot, { language, dailyHeader: true });
  if (!dateLabel) return `<th scope="col">${escapeHtml(timeLabel)}</th>`;
  if (!timeLabel) return `<th scope="col" aria-label="${escapeHtml(formatWarningOutlookTime(slot, { language }))}">${escapeHtml(dateLabel)}</th>`;
  return `
    <th scope="col" class="warning-outlook-time-multiline" aria-label="${escapeHtml(`${dateLabel} ${timeLabel}`)}">
      <span class="warning-outlook-date">${escapeHtml(dateLabel)}</span>
      <span class="warning-outlook-period">${escapeHtml(timeLabel)}</span>
    </th>
  `;
}

function buildHourlyWarningOutlookTimeHeading(slot, isCompact) {
  const language = getCurrentLanguage();
  const { timeLabel } = getWarningOutlookTimeDisplay(slot, {
    language,
    indicateDayChange: false
  });
  const compactLabel = isCompact ? timeLabel.replace(/^(\d{2})(?:時|:00)–(\d{2})(?:時|:00)$/u, "$1–$2") : timeLabel;
  const fullLabel = compactLabel !== timeLabel ? ` aria-label="${escapeHtml(formatWarningOutlookTime(slot, { language }))}"` : "";
  return `<th scope="col"${fullLabel}>${escapeHtml(compactLabel)}</th>`;
}

function collectOutlookTableSlots(rows) {
  const slotsByKey = new Map();
  rows.forEach((row) => {
    (row.slots ?? []).forEach((slot) => {
      if (!slotsByKey.has(outlookSlotKey(slot))) slotsByKey.set(outlookSlotKey(slot), slot);
    });
  });
  return [...slotsByKey.values()].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
}

function findMatchingOutlookSlot(slots = [], referenceSlot) {
  return slots.find((slot) => outlookSlotKey(slot) === outlookSlotKey(referenceSlot)) ?? {
    ...referenceSlot,
    label: "",
    level: 0
  };
}

function outlookSlotKey(slot) {
  return `${slot?.time ?? ""}|${slot?.duration ?? ""}`;
}

function formatOutlookCellLabel(slot) {
  if (slot?.available === false) return "";
  if (slot?.label) return slot.label;
  if (typeof slot?.level === "number" && slot.level >= 2) return "";
  return "-";
}

function formatEarlyProbabilityBadge(probability) {
  return [probability?.type, probability?.label]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function refreshOpenWarningModal() {
  const modal = document.getElementById("warning-modal");
  if (!modal || modal.hidden || !selectedWarningAreaCode) return;
  openWarningModal(selectedWarningAreaCode);
}

function closeWarningModal() {
  selectedWarningRequest = null;
  const modal = document.getElementById("warning-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("modal-open");
}

function renderAmedasRanking(tab, state, metric) {
  const root = document.getElementById("amedas-ranking");
  if (!root) return;

  const isAmedas = tab.id === "amedas";
  root.hidden = !isAmedas;
  if (!isAmedas) {
    setSocialSharePayload("amedas", null);
    root.innerHTML = "";
    return;
  }

  if (state.status === "loading") {
    root.innerHTML = `<div class="amedas-ranking-empty">ランキング取得中...</div>`;
    return;
  }

  if (state.status === "error") {
    root.innerHTML = `<div class="amedas-ranking-empty">ランキングを表示できません</div>`;
    return;
  }

  const rankingView = getAmedasRankingView(metric.id);
  const precipitationPeriod = getAmedasPrecipitationPeriod(
    state.amedasPrecipitationPeriod ?? state.data?.precipitationPeriod
  );
  const metricDisplayLabel = metric.id === "precipitation"
    ? getAmedasPrecipitationDisplayLabel(precipitationPeriod.id)
    : metric.label;
  const windKind = metric.id === "wind" ? amedasWindRankingKind : "average";
  const order = getAmedasRankingOrder(metric.id, rankingView);
  const items = assignAmedasCompetitionRanks(
    buildAmedasRankingItems(state.data, metric, order, rankingView, windKind, precipitationPeriod.id)
  ).slice(0, AMEDAS_RANKING_LIMIT);
  const rankingPending = rankingView !== "current" && state.data?.dailyRankingsPending && items.length === 0;
  const orderLabel = getAmedasRankingLabel(metric.id, rankingView, windKind, order);
  const rankingUpdatedAt = getAmedasRankingUpdatedAt(state.data, metric.id, rankingView, windKind);
  setSocialSharePayload("amedas", rankingPending ? null : {
    type: "amedas",
    metricLabel: metricDisplayLabel,
    orderLabel,
    totalLocations: items.length,
    updatedAt: rankingUpdatedAt ? formatAmedasRankingClock(rankingUpdatedAt) : "--:--",
    items: items.map((item) => ({
      rank: item.rank,
      name: item.name,
      value: formatAmedasRankingValue(item.value, metric),
      color: item.color,
      observationTime: item.observationTime ? formatAmedasRankingClock(item.observationTime) : ""
    }))
  });
  const temperatureControls = metric.id === "temperature" ? `
    <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="気温ランキング集計期間" style="${getAmedasRankingSliderStyle(rankingView === "current" ? 0 : 1, 2)}">
      <button type="button" data-amedas-temperature-ranking-period="current" class="${rankingView === "current" ? "active" : ""}">実況</button>
      <button type="button" data-amedas-temperature-ranking-period="daily" class="${rankingView !== "current" ? "active" : ""}">今日ここまで</button>
    </div>
    ${rankingView !== "current" ? `
      <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="気温ランキング種別" style="${getAmedasRankingSliderStyle(rankingView === "maximum" ? 0 : 1, 2)}">
        <button type="button" data-amedas-ranking-view="maximum" class="${rankingView === "maximum" ? "active" : ""}">最高</button>
        <button type="button" data-amedas-ranking-view="minimum" class="${rankingView === "minimum" ? "active" : ""}">最低</button>
      </div>
    ` : ""}
  ` : "";
  const windControls = metric.id === "wind" ? `
    <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="風速ランキング集計期間" style="${getAmedasRankingSliderStyle(rankingView === "current" ? 0 : 1, 2)}">
      <button type="button" data-amedas-wind-ranking-view="current" class="${rankingView === "current" ? "active" : ""}">実況</button>
      <button type="button" data-amedas-wind-ranking-view="daily" class="${rankingView === "daily" ? "active" : ""}">今日ここまで</button>
    </div>
    <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="風速ランキング種別" style="${getAmedasRankingSliderStyle(windKind === "average" ? 0 : 1, 2)}">
      <button type="button" data-amedas-wind-ranking-kind="average" class="${windKind === "average" ? "active" : ""}">平均風速</button>
      <button type="button" data-amedas-wind-ranking-kind="gust" class="${windKind === "gust" ? "active" : ""}" ${rankingView === "current" ? 'disabled title="実況の全国一括データは提供されていません"' : ""}>最大瞬間風速</button>
    </div>
  ` : "";
  const pressureControls = metric.id === "pressure" ? `
    <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="気圧ランキング集計期間" style="${getAmedasRankingSliderStyle(rankingView === "current" ? 0 : 1, 2)}">
      <button type="button" data-amedas-pressure-ranking-period="current" class="${rankingView === "current" ? "active" : ""}">実況</button>
      <button type="button" data-amedas-pressure-ranking-period="daily" class="${rankingView === "daily" ? "active" : ""}">今日ここまで</button>
    </div>
  ` : "";
  const supportsOrderControls = (metric.id === "temperature" && rankingView === "current") || metric.id === "humidity" || metric.id === "pressure";
  const orderControls = supportsOrderControls ? `
    <div class="amedas-ranking-toggle amedas-ranking-slider" aria-label="${escapeHtml(metric.label)}ランキング順序" style="${getAmedasRankingSliderStyle(order === "top" ? 0 : 1, 2)}">
      <button type="button" data-amedas-ranking-order="top" data-amedas-ranking-order-metric="${escapeHtml(metric.id)}" class="${order === "top" ? "active" : ""}">高い順</button>
      <button type="button" data-amedas-ranking-order="bottom" data-amedas-ranking-order-metric="${escapeHtml(metric.id)}" class="${order === "bottom" ? "active" : ""}">低い順</button>
    </div>
  ` : "";

  root.innerHTML = `
    <div class="amedas-ranking-head">
      <span data-amedas-ranking-title="${escapeHtml(metric.id)}" data-amedas-precipitation-period="${escapeHtml(precipitationPeriod.id)}">${getCurrentLanguage() === "en" ? `${escapeHtml(metricDisplayLabel)} ranking · Japan` : `全国の${escapeHtml(metricDisplayLabel)}ランキング`}</span>
      <button type="button" class="social-share-trigger amedas-ranking-share" data-social-share="amedas" aria-label="ランキングを画像で共有" title="ランキングを画像で共有"${rankingPending ? " disabled" : ""}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0-11 4 4m-4-4L8 7M5 12v7h14v-7"/></svg>
      </button>
      <div class="amedas-ranking-meta">
        ${rankingPending ? "" : `<small>${orderLabel} ${items.length}地点</small>`}
        ${rankingUpdatedAt ? `<time>更新 ${escapeHtml(formatAmedasRankingClock(rankingUpdatedAt))}</time>` : ""}
      </div>
    </div>
    ${temperatureControls}
    ${windControls}
    ${pressureControls}
    ${orderControls}
    ${items.length ? `<div class="amedas-ranking-list">
      ${items.map((item) => `
        <button type="button" class="amedas-ranking-row" data-amedas-station-id="${escapeHtml(item.id)}">
          <span class="amedas-ranking-rank">${item.rank}</span>
          <span class="amedas-ranking-name">${escapeHtml(item.name)}</span>
          <span class="amedas-ranking-reading" style="--rank-color:${escapeHtml(item.color)}">
            <strong class="amedas-ranking-value">${escapeHtml(formatAmedasRankingValue(item.value, metric))}</strong>
            ${item.observationTime ? `<time>観測 ${escapeHtml(formatAmedasRankingClock(item.observationTime))}</time>` : ""}
          </span>
        </button>
      `).join("")}
    </div>` : `<div class="amedas-ranking-empty">${rankingPending ? localizeText("ランキング取得中...") : getAmedasRankingEmptyMessage(metric.id, rankingView)}</div>`}
  `;
}

function getAmedasRankingView(metricId) {
  if (metricId === "temperature") return amedasTemperatureRankingView;
  if (metricId === "wind") return amedasWindRankingView;
  if (metricId === "pressure") return amedasPressureRankingView;
  return "current";
}

function getAmedasRankingOrder(metricId, rankingView) {
  if (rankingView === "minimum") return "bottom";
  if (rankingView === "maximum") return "top";
  return amedasRankingOrderByMetric[metricId] ?? "top";
}

function getAmedasRankingSliderStyle(index, count) {
  const safeIndex = Math.max(0, Math.min(count - 1, Number(index) || 0));
  return `--ranking-index-offset:${safeIndex * 100}%;--ranking-gap-offset:${safeIndex * 3}px;--ranking-count:${count}`;
}

function getAmedasRankingLabel(metricId, rankingView, windKind, order) {
  if (metricId === "wind") {
    const period = rankingView === "daily" ? "今日" : "実況";
    return `${period}${windKind === "gust" ? "瞬間" : "平均"}`;
  }
  if (metricId === "pressure") {
    const period = rankingView === "daily" ? "今日最低" : "実況";
    return `${period}・${order === "bottom" ? "低い順" : "高い順"}`;
  }
  if (metricId === "humidity") return `実況・${order === "bottom" ? "低い順" : "高い順"}`;
  if (rankingView === "maximum") return "日最高";
  if (rankingView === "minimum") return "日最低";
  return order === "bottom" ? "下位" : "上位";
}

function getAmedasRankingEmptyMessage(metricId, rankingView) {
  if (rankingView === "current") return "表示できる観測値がありません";
  if (metricId === "wind") return "今日の風速ランキングを取得できません";
  if (metricId === "pressure") return "今日の最低海面気圧ランキングを取得できません";
  return "日最高・日最低ランキングを取得できません";
}

function renderAmedasDailyChart(tab, state, metric, root = document.getElementById("amedas-daily-chart"), { compact = false } = {}) {
  if (!root) return;
  bindAmedasChartInspection(root, null);

  const shouldShow = tab.id === "amedas";
  root.hidden = !shouldShow;
  if (!shouldShow) {
    revealAmedasChartAfterLoad = false;
    root.style.minHeight = "";
    root.innerHTML = "";
    return;
  }

  const chart = state.amedasDailyChart ?? { status: "idle" };
  const dayOffset = chart.dayOffset === 1 || state.amedasDailyChartDayOffset === 1 ? 1 : 0;
  const continuous = chart.displayMode === "continuous";
  const seriesDayOffset = continuous ? -1 : dayOffset;
  const precipitationPeriod = getAmedasPrecipitationPeriod(
    state.amedasPrecipitationPeriod ?? state.data?.precipitationPeriod
  );
  const chartDoesNotMatch = chart.metricId !== metric.id
    || (metric.id === "precipitation" && chart.precipitationPeriod !== precipitationPeriod.id);
  const periodToggle = compact ? "" : `<div class="amedas-chart-toolbar"><h2>${getCurrentLanguage() === "en" ? "Station observations" : "地点の観測"}</h2>${!continuous && state.selectedAmedasStationId ? buildAmedasDailyChartPeriodToggle(dayOffset) : ""}</div>`;
  if (!state.selectedAmedasStationId || chart.status === "idle" || chartDoesNotMatch) {
    root.innerHTML = `${periodToggle}<p class="amedas-temperature-chart-empty">${getCurrentLanguage() === "en" ? "Select a station on the map or in the ranking below to view its observations and daily trend." : `地図や下のランキングから観測点を選ぶと、${escapeHtml(getAmedasDailySeriesTitle(metric.id, 0, precipitationPeriod.id))}と推移を確認できます。`}</p>`;
    return;
  }
  if (chart.status === "loading") {
    // Retain the previous chart's footprint so the ranking below cannot jump
    // into its place while the replacement observation is fetched.
    if (!compact) root.style.minHeight = `${root.getBoundingClientRect().height}px`;
    root.innerHTML = compact
      ? buildMobileDockLoadingStatus("AMeDAS観測値を読み込み中")
      : `${periodToggle}<p class="amedas-temperature-chart-empty">${escapeHtml(chart.stationName || "観測点")}の${escapeHtml(getAmedasDailySeriesTitle(metric.id, seriesDayOffset, precipitationPeriod.id))}を読み込んでいます...</p>`;
    return;
  }
  root.style.minHeight = "";
  if (chart.status === "error") {
    revealAmedasChartAfterLoad = false;
    root.innerHTML = `${periodToggle}<p class="amedas-temperature-chart-empty">${escapeHtml(getAmedasDailySeriesTitle(metric.id, seriesDayOffset, precipitationPeriod.id))}を取得できませんでした。</p>`;
    return;
  }

  const points = chart.data?.points ?? [];
  if (!points.length) {
    revealAmedasChartAfterLoad = false;
    root.innerHTML = `${periodToggle}<p class="amedas-temperature-chart-empty">この観測点では${escapeHtml(getAmedasDailySeriesTitle(metric.id, seriesDayOffset, precipitationPeriod.id))}を観測していません。</p>`;
    return;
  }

  const latest = chart.data?.latest;
  const isRollingPrecipitation = metric.id === "precipitation" && precipitationPeriod.id === "24h";
  const temperatureNormal = !compact && metric.id === "temperature" ? chart.data?.temperatureNormal : null;
  const chartLayout = compact ? AMEDAS_SUMMARY_CHART_LAYOUT : AMEDAS_CHART_LAYOUT;
  const inspectionId = `${root.id || "amedas-daily-chart"}-inspection`;
  const graph = buildAmedasDailyChartSvg(points, chart.data?.min, chart.data?.max, metric, seriesDayOffset, precipitationPeriod.id, temperatureNormal, chartLayout, inspectionId, chart.data);
  const unavailableNote = chart.data?.unavailableDates?.length
    ? `<p class="amedas-temperature-chart-note">${escapeHtml(chart.data.unavailableDates.map(formatAmedasChartDate).join("・"))}${getCurrentLanguage() === "en" ? ": observations unavailable" : "の観測値を取得できませんでした。"}</p>` : "";
  root.style.setProperty("--amedas-series-color", metric.id === "temperature" ? "#E6EDF5" : metric.color);
  root.style.setProperty("--amedas-gust-color", metric.color);
  root.innerHTML = `
    ${periodToggle}
    <div class="amedas-temperature-chart-head">
      <div>
        <strong>${escapeHtml(chart.stationName || "観測点")}</strong>
        <span>${escapeHtml(getAmedasDailySeriesTitle(metric.id, seriesDayOffset, precipitationPeriod.id))}</span>
      </div>
      ${dayOffset === 0 && latest ? `<div class="amedas-temperature-chart-current">
        ${formatAmedasDailyColoredValue(latest?.value, metric, precipitationPeriod.id)}
        <span>${escapeHtml(latest?.label ?? "--:--")}${compact ? "" : (getCurrentLanguage() === "en" ? " observed" : " 観測")}</span>
      </div>` : ""}
    </div>
    ${!compact && metric.id === "wind" ? `
      <div class="amedas-temperature-chart-key" aria-label="グラフの凡例">
        <span>平均風速</span>
        <span class="gust">最大瞬間風速</span>
      </div>
    ` : !compact && metric.id === "temperature" ? `
      <div class="amedas-temperature-chart-key amedas-temperature-reference-key" aria-label="気温グラフの凡例">
        <span>実況</span>
        ${buildAmedasTemperatureNormalLegend(temperatureNormal, metric, chart.data?.normalSegments)}
      </div>
    ` : ""}
    ${compact ? `<div class="mobile-dock-amedas-plot">${graph}${unavailableNote}</div>` : `${graph}${unavailableNote}`}
    <div class="amedas-chart-inspection" id="${inspectionId}">
      <p class="amedas-chart-inspection-hint">${getCurrentLanguage() === "en" ? (compact ? "Trace to inspect observations" : "Trace the graph to inspect observations. Use arrow keys when focused.") : (compact ? "なぞって時刻ごとの観測値を確認" : "グラフをなぞると観測値を表示（キーボードは←→）")}</p>
      <div class="amedas-chart-inspection-reading" hidden aria-live="off"><time></time><strong></strong><small></small></div>
    </div>
    ${temperatureNormal ? `<p class="amedas-normal-period">${getCurrentLanguage() === "en" ? "Normals" : "平年値"}: ${escapeHtml(temperatureNormal.period)}</p>` : ""}
    ${!compact && isRollingPrecipitation ? `
      <p class="amedas-temperature-chart-note">${escapeHtml(getAmedasRollingPrecipitationNote())}</p>
    ` : ""}
    <div class="amedas-temperature-chart-range">
      <span>${escapeHtml(getAmedasDailyMinLabel(metric.id))} ${formatAmedasDailyColoredValue(chart.data?.min, metric, precipitationPeriod.id)}</span>
      <span>${escapeHtml(getAmedasDailyMaxLabel(metric.id))} ${formatAmedasDailyColoredValue(chart.data?.max, metric, precipitationPeriod.id)}</span>
      ${metric.id === "wind" && Number.isFinite(chart.data?.maxGust) ? `<span>最大瞬間 ${formatAmedasDailyColoredValue(chart.data.maxGust, metric, precipitationPeriod.id)}${chart.data.maxGustLabel ? ` (${escapeHtml(chart.data.maxGustLabel)})` : ""}</span>` : ""}
    </div>
  `;
  bindAmedasChartInspection(root, {
    points,
    layout: chartLayout,
    rangeMinutes: chart.data?.rangeMinutes ?? 1440,
    formatValue: value => formatAmedasDailyValue(value, metric),
    windLabel: !compact && metric.id === "wind" ? (getCurrentLanguage() === "en" ? "Gust" : "最大瞬間") : ""
  });
  if (!compact && revealAmedasChartAfterLoad) {
    revealAmedasChartAfterLoad = false;
    window.requestAnimationFrame(() => {
      const sidebar = document.getElementById("sidebar");
      if (!sidebar?.classList.contains("drawer-open") || root.hidden) return;
      const handleHeight = document.getElementById("sidebar-drawer-handle")?.getBoundingClientRect().height ?? 0;
      sidebar.scrollTo({ top: Math.max(0, sidebar.scrollTop + root.getBoundingClientRect().top
        - sidebar.getBoundingClientRect().top - handleHeight - 10), behavior: "instant" });
    });
  }
}

function buildAmedasDailyChartPeriodToggle(dayOffset) {
  return `
    <div class="amedas-chart-period-toggle" aria-label="グラフの日付" style="--amedas-chart-period-index:${dayOffset}">
      <button type="button" data-amedas-chart-day="0" aria-pressed="${dayOffset === 0}" class="${dayOffset === 0 ? "active" : ""}">今日</button>
      <button type="button" data-amedas-chart-day="1" aria-pressed="${dayOffset === 1}" class="${dayOffset === 1 ? "active" : ""}">昨日</button>
    </div>
  `;
}

function buildAmedasDailyChartSvg(points, minValue, maxValue, metric, dayOffset = 0, precipitationPeriodId = "1h", temperatureNormal = null, layout = AMEDAS_CHART_LAYOUT, inspectionId = "amedas-daily-chart-inspection", timeline = {}) {
  const { width, height, inset } = layout;
  const compact = layout === AMEDAS_SUMMARY_CHART_LAYOUT;
  const plotWidth = width - inset.left - inset.right;
  const plotHeight = height - inset.top - inset.bottom;
  const isPrecipitation = metric.id === "precipitation";
  const isRollingPrecipitation = isPrecipitation && precipitationPeriodId === "24h";
  const rangeMinutes = timeline.rangeMinutes ?? 1440;
  const normalSegments = temperatureNormal ? timeline.normalSegments ?? [] : [];
  const normalValues = metric.id === "temperature"
    ? [temperatureNormal?.minimum, temperatureNormal?.maximum, ...normalSegments.flatMap(segment => [segment.normal?.minimum, segment.normal?.maximum])].filter(Number.isFinite)
    : [];
  const chartMinimum = Math.min(...[minValue, ...normalValues].filter(Number.isFinite));
  const chartMaximum = Math.max(...[maxValue, ...normalValues].filter(Number.isFinite));
  const gustMax = metric.id === "wind" && !compact
    ? Math.max(...points.map((point) => point.gust).filter(Number.isFinite), Number.NEGATIVE_INFINITY)
    : Number.NEGATIVE_INFINITY;
  const { min, max, ticks } = getAmedasChartAxis(
    chartMinimum, Math.max(chartMaximum, gustMax), metric.id
  );
  const span = Math.max(Number.EPSILON, max - min);
  const xFor = (minute) => inset.left + (Math.max(0, Math.min(rangeMinutes, minute)) / rangeMinutes) * plotWidth;
  const yFor = (value) => inset.top + ((max - value) / span) * plotHeight;

  const buildSegments = (valueKey) => splitAmedasChartSegments(points, valueKey, metric.id)
    .map((segment) => segment.map((point) => `${xFor(point.minute).toFixed(1)},${yFor(point[valueKey]).toFixed(1)}`));
  const segments = buildSegments("value");

  const gridTicks = compact ? [ticks[0], ticks.at(-1)] : ticks;
  const grids = gridTicks.map((value) => {
    const y = yFor(value).toFixed(1);
    const labelY = compact ? y : Number(y) + 4;
    return `<g><line x1="${inset.left}" x2="${width - inset.right}" y1="${y}" y2="${y}"/><text x="${inset.left - (compact ? 5 : 8)}" y="${labelY}" text-anchor="end"${compact ? ' dominant-baseline="central"' : ""}>${formatAmedasDailyAxis(value, metric)}</text></g>`;
  }).join("");
  const times = [0, 1, 2, 3, 4].map(index => {
    const minute = index * rangeMinutes / 4;
    const x = xFor(minute).toFixed(1);
    const hour = minute === rangeMinutes ? 24 : (minute / 60) % 24;
    const date = rangeMinutes === 2880 && minute % 1440 === 0 && minute < rangeMinutes
      ? `${formatAmedasChartDate(timeline.dates?.[minute / 1440])} ` : "";
    const label = `${date}${String(hour).padStart(2, "0")}${getCurrentLanguage() === "en" ? "" : "時"}`;
    const anchor = index === 0 ? "start" : index === 4 ? "end" : "middle";
    return `<line${rangeMinutes === 2880 && minute === 1440 ? ' class="amedas-chart-day-boundary"' : ""} x1="${x}" x2="${x}" y1="${inset.top}" y2="${height - inset.bottom}"/><text x="${x}" y="${height - (compact ? 2 : 5)}" text-anchor="${anchor}">${label}</text>`;
  }).join("");
  const shapes = isPrecipitation && !isRollingPrecipitation
    ? points.filter(point => Number.isFinite(point.value) && point.value > 0).map((point) => {
      const barWidth = Math.min(2.2, plotWidth * 10 / rangeMinutes * 0.9);
      const x = xFor(point.minute) - barWidth / 2;
      const y = yFor(point.value);
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(2)}" height="${Math.max(1, inset.top + plotHeight - y).toFixed(1)}" rx="${(barWidth / 2).toFixed(2)}"/>`;
    }).join("")
    : segments.map((items) => metric.id === "snow" && items.length === 1
      ? `<circle cx="${items[0].split(",")[0]}" cy="${items[0].split(",")[1]}" r="2"/>`
      : `<polyline points="${items.join(" ")}"/>`).join("");
  const gustPaths = metric.id === "wind" && !compact
    ? buildSegments("gust").map((items) => `<polyline points="${items.join(" ")}"/>`).join("")
    : "";
  const referenceLines = buildAmedasTemperatureNormalLines(temperatureNormal, metric, inset, width, yFor, normalSegments, xFor);
  const latestPoint = points.filter(point => Number.isFinite(point.value)).at(-1);
  const latestMarker = latestPoint && (!isPrecipitation || isRollingPrecipitation)
    ? `<circle class="amedas-chart-latest" cx="${xFor(latestPoint.minute).toFixed(1)}" cy="${yFor(latestPoint.value).toFixed(1)}" r="3.5"/>` : "";

  return `
    <svg class="amedas-temperature-chart-plot" viewBox="0 0 ${width} ${height}"${compact ? ' preserveAspectRatio="none"' : ""} data-axis-min="${min}" data-axis-max="${max}" tabindex="0" aria-describedby="${inspectionId}" role="img" aria-label="${escapeHtml(getAmedasDailySeriesTitle(metric.id, dayOffset, precipitationPeriodId))}">
      <g class="amedas-temperature-chart-grid">${grids}</g>
      <g class="amedas-temperature-chart-axis">${times}</g>
      ${referenceLines ? `<g class="amedas-temperature-chart-reference-lines">${referenceLines}</g>` : ""}
      <g class="amedas-temperature-chart-line${isPrecipitation && !isRollingPrecipitation ? " is-bar" : ""}${isRollingPrecipitation ? " is-rolling-precipitation" : ""}">${shapes}${latestMarker}</g>
      ${gustPaths ? `<g class="amedas-temperature-chart-line-gust">${gustPaths}</g>` : ""}
      <g class="amedas-chart-inspection-guide" style="display:none" aria-hidden="true">
        <line y1="${inset.top}" y2="${height - inset.bottom}"/>
        <circle r="4"/>
      </g>
    </svg>
  `;
}

function getRadarFrameKindLabel(frame) {
  if (frame?.isShortTermRainfallForecast) return "1時間予想";
  return frame?.isForecast ? "予測" : "観測";
}

function buildAmedasTemperatureNormalLegend(normal, metric, segments = []) {
  return getAmedasTemperatureNormalEntries(normal).map(([kind, label, value]) => {
    const values = segments.map(segment => segment.normal?.[kind]).filter(Number.isFinite);
    const low = values.length ? Math.min(...values) : value;
    const high = values.length ? Math.max(...values) : value;
    const reading = low === high ? formatAmedasDailyValue(low, metric) : `${low}〜${formatAmedasDailyValue(high, metric)}`;
    return `<span class="reference ${kind}">${label} ${reading}</span>`;
  }).join("");
}

function buildAmedasTemperatureNormalLines(normal, metric, inset, width, yFor, segments = [], xFor) {
  if (!normal || metric.id !== "temperature") return "";
  const ranges = segments.length ? segments : [{ normal }];
  return ranges.map(segment => getAmedasTemperatureNormalEntries(segment.normal).map(([kind, label, value]) => {
    const y = yFor(value).toFixed(1);
    const x1 = Number.isFinite(segment.startMinute) ? xFor(segment.startMinute) : inset.left;
    const x2 = Number.isFinite(segment.endMinute) ? xFor(segment.endMinute) : width - inset.right;
    return `<line class="${kind}" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"><title>${escapeHtml(`${label}気温 ${formatAmedasDailyValue(value, metric)} (${segment.normal.period})`)}</title></line>`;
  }).join("")).join("");
}

function getAmedasTemperatureNormalEntries(normal) {
  if (!normal) return [];
  return [
    ["maximum", "平年最高", normal.maximum],
    ["minimum", "平年最低", normal.minimum]
  ].filter(([, , value]) => Number.isFinite(value));
}

function formatAmedasDailyAxis(value, metric) {
  const digits = metric.id === "snow" || Number.isInteger(value) ? 0 : 1;
  return `${value.toFixed(digits)}${metric.id === "temperature" ? "°" : ""}`;
}

function formatAmedasDailyValue(value, metric) {
  if (!Number.isFinite(value)) return "--";
  const digits = metric.id === "snow" || Number.isInteger(value) ? 0 : 1;
  return `${value.toFixed(digits)}${metric.unit}`;
}

function formatAmedasDailyColoredValue(value, metric, precipitationPeriodId = "1h") {
  const color = getAmedasObservationColor(metric.id, value, precipitationPeriodId);
  return `<b class="amedas-temperature-chart-value" style="--amedas-value-color:${escapeHtml(color)}">${escapeHtml(formatAmedasDailyValue(value, metric))}</b>`;
}

function getAmedasDailySeriesTitle(metricId, dayOffset = 0, precipitationPeriodId = "1h") {
  const isEnglish = getCurrentLanguage() === "en";
  const dayLabel = dayOffset === -1 ? (isEnglish ? "Yesterday–today" : "昨日から今日の")
    : dayOffset === 1 ? (isEnglish ? "Yesterday's" : "昨日の") : (isEnglish ? "Today's" : "今日の");
  if (metricId === "precipitation") {
    const period = getAmedasPrecipitationPeriod(precipitationPeriodId);
    if (period.id === "24h") {
      return isEnglish
        ? `${dayLabel} previous 24-hour rainfall trend`
        : `${dayLabel}前24時間降水量の推移`;
    }
    return isEnglish ? `${dayLabel} ${period.primary} rain` : `${dayLabel}${period.label}降水量`;
  }
  if (metricId === "wind") return `${dayLabel}${isEnglish ? " wind speed" : "風速"}`;
  if (metricId === "humidity") return `${dayLabel}${isEnglish ? " humidity" : "湿度"}`;
  if (metricId === "pressure") return `${dayLabel}${isEnglish ? " sea-level pressure" : "海面気圧"}`;
  if (metricId === "snow") return `${dayLabel}${isEnglish ? " snow depth" : "積雪深"}`;
  return `${dayLabel}${isEnglish ? " temperature" : "気温"}`;
}

function getAmedasPrecipitationDisplayLabel(precipitationPeriodId = "1h") {
  const period = getAmedasPrecipitationPeriod(precipitationPeriodId);
  if (period.id === "24h") {
    return getCurrentLanguage() === "en" ? "Previous 24-hour rainfall" : "前24時間降水量（移動合計）";
  }
  return getCurrentLanguage() === "en" ? `${period.primary} rainfall` : `${period.label}降水量`;
}

function getAmedasRollingPrecipitationNote() {
  return getCurrentLanguage() === "en"
    ? "This is the total for the preceding 24 hours at each time. It decreases when older rainfall leaves the window."
    : "各時刻から遡った24時間の合計です。古い雨が集計範囲から外れると値が下がります。";
}

function getAmedasDailyMinLabel(metricId) {
  if (metricId === "precipitation") return "最小";
  if (metricId === "wind") return "最小風速";
  if (metricId === "humidity") return "最低湿度";
  if (metricId === "pressure") return "最低気圧";
  if (metricId === "snow") return "最小積雪深";
  return "最低";
}

function getAmedasDailyMaxLabel(metricId) {
  if (metricId === "precipitation") return "最大";
  if (metricId === "wind") return "最大風速";
  if (metricId === "humidity") return "最高湿度";
  if (metricId === "pressure") return "最高気圧";
  if (metricId === "snow") return "最大積雪深";
  return "最高";
}

function buildAmedasRankingItems(
  data = {},
  metric,
  order = "top",
  rankingView = "current",
  windKind = "average",
  precipitationPeriodId = "1h"
) {
  const pointsById = new Map((data.points ?? []).map((point) => [String(point.id), point]));
  const usesDailyTemperature = metric.id === "temperature" && rankingView !== "current";
  const usesDailyWind = metric.id === "wind" && rankingView === "daily";
  const usesDailyPressure = metric.id === "pressure" && rankingView === "daily";
  const source = usesDailyTemperature
    ? (data.temperatureRankings?.[rankingView] ?? [])
    : (usesDailyWind
      ? (data.windRankings?.[windKind === "gust" ? "gust" : "maximum"] ?? [])
      : (usesDailyPressure ? (data.pressureRankings?.minimum ?? []) : (data.points ?? [])));
  return source
    .map((point) => ({
      id: point.id,
      name: point.name,
      coordinates: point.coordinates ?? pointsById.get(String(point.id))?.coordinates,
      value: usesDailyTemperature || usesDailyWind || usesDailyPressure
        ? point.value
        : point.values?.[metric.id === "wind" && windKind === "gust" ? "gust" : metric.id],
      observationTime: point.observationTime ?? (usesDailyTemperature || usesDailyWind || usesDailyPressure ? null : data.latestTime)
    }))
    .map((item) => ({
      ...item,
      color: getAmedasObservationColor(metric.id, item.value, precipitationPeriodId)
    }))
    .filter((item) => shouldIncludeAmedasValue(metric.id, item.value))
    .sort((a, b) => order === "bottom" ? a.value - b.value : b.value - a.value);
}

function shouldIncludeAmedasValue(metricId, value) {
  if (!Number.isFinite(value)) return false;
  if (metricId === "precipitation") return value >= 0.1;
  if (metricId === "snow") return value >= 1;
  return true;
}

function formatAmedasRankingValue(value, metric) {
  const fractionDigits = Number.isInteger(value) ? 0 : 1;
  return `${value.toFixed(fractionDigits)}${metric.unit}`;
}

function getAmedasRankingUpdatedAt(data = {}, metricId, rankingView, windKind) {
  if (metricId === "temperature" && rankingView !== "current") {
    return data.temperatureRankings?.[`${rankingView}UpdatedAt`] ?? null;
  }
  if (metricId === "wind" && rankingView === "daily") {
    const key = windKind === "gust" ? "gustUpdatedAt" : "maximumUpdatedAt";
    return data.windRankings?.[key] ?? null;
  }
  if (metricId === "pressure" && rankingView === "daily") {
    return data.pressureRankings?.minimumUpdatedAt ?? null;
  }
  return data.latestTime ?? null;
}

function getAmedasLevels(metricId) {
  return getAmedasDisplayLevels(metricId) ?? [];
}

function renderTyphoonDetails(tab, state) {
  const root = document.getElementById("typhoon-detail-grid");
  if (!root) return;

  const isTyphoon = tab.id === "typhoon";
  root.hidden = !isTyphoon;
  if (!isTyphoon) {
    setSocialSharePayload("typhoon", null);
    root.innerHTML = "";
    return;
  }

  if (state.data?.hasTyphoon === false) {
    setSocialSharePayload("typhoon", null);
    root.innerHTML = `
      <div class="typhoon-empty">
        <strong>${escapeHtml(NO_TYPHOON_MESSAGE)}</strong>
      </div>
    `;
    return;
  }

  const details = getTyphoonDetails(state);
  const selectedTyphoon = state.data?.selectedTyphoon
    ?? state.data?.typhoons?.[0]
    ?? null;
  const transitionStatus = selectedTyphoon?.transitionStatus
    ?? selectedTyphoon?.details?.transitionStatus
    ?? details.transitionStatus
    ?? "";
  if (selectedTyphoon) {
    setSocialSharePayload("typhoon", {
      type: "typhoon",
      name: selectedTyphoon.name ?? details.name ?? "台風",
      updatedAt: selectedTyphoon.updatedAt ?? state.data?.updatedAt ?? state.data?.latestTime ?? "-",
      center: selectedTyphoon.center,
      track: selectedTyphoon.track ?? selectedTyphoon.pastTrack ?? [],
      forecastTrack: selectedTyphoon.forecastTrack ?? [],
      forecastCircles: selectedTyphoon.forecastCircles ?? [],
      strongWindRadius: selectedTyphoon.strongWindRadius,
      strongWindCenter: selectedTyphoon.strongWindCenter ?? selectedTyphoon.center,
      stormRadius: selectedTyphoon.stormRadius,
      stormCenter: selectedTyphoon.stormCenter ?? selectedTyphoon.center,
      stormWarningArea: selectedTyphoon.stormWarningArea ?? [],
      stormWarningAreaShape: selectedTyphoon.stormWarningAreaShape ?? null,
      stormWarningGroups: selectedTyphoon.stormWarningGroups ?? [],
      transitionStatus,
      size: details.size,
      strength: details.strength,
      pressure: details.pressure,
      maxWind: details.maxWind,
      maxGust: details.maxGust,
      movement: formatTyphoonMovement(details.direction, details.speed),
      position: details.position
    });
  } else {
    setSocialSharePayload("typhoon", null);
  }
  const movement = formatTyphoonMovement(details.direction, details.speed);
  const statusPresentation = getTyphoonStatusPresentation(
    transitionStatus,
    selectedTyphoon?.details?.systemType ?? details.systemType
  );
  const statusMarkup = statusPresentation ? `
    <div class="typhoon-transition-status" role="status">
      <span>${escapeHtml(statusPresentation.label)}</span>
      <strong>${escapeHtml(statusPresentation.text)}</strong>
    </div>
  ` : "";
  const shareMarkup = selectedTyphoon ? `
    <button type="button" class="social-share-trigger typhoon-share-button" data-social-share="typhoon" aria-label="台風情報を画像で共有" title="台風情報を画像で共有">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0-11 4 4m-4-4L8 7M5 12v7h14v-7"/></svg>
    </button>
  ` : "";
  const classificationItems = getTyphoonClassificationItems(details);
  const classificationMarkup = classificationItems.length ? `
    <div class="typhoon-analysis-classification" aria-label="台風の大きさと強さ">
      ${classificationItems.map(([label, value, kind, toneClass]) => `
        <strong class="typhoon-analysis-classification-item is-${kind}${toneClass}" aria-label="${escapeHtml(label)}: ${escapeHtml(value)}">${escapeHtml(value)}</strong>
      `).join("")}
    </div>
  ` : "";
  const positionMarkup = details.position !== "-" ? `
    <dl class="typhoon-analysis-position">
      <div>
        <dt>中心位置</dt>
        <dd>${escapeHtml(details.position)}</dd>
      </div>
    </dl>
  ` : "";
  root.innerHTML = `
    <section class="typhoon-analysis-panel" aria-label="台風の解析値">
      <header class="typhoon-analysis-head">
        <strong>台風の解析値</strong>
        ${shareMarkup}
      </header>
      ${statusMarkup}
      ${classificationMarkup}
      <dl class="typhoon-analysis-primary">
        ${[
          ["中心気圧", details.pressure, "pressure"],
          ["最大風速", details.maxWind, "wind"],
          ["最大瞬間", details.maxGust, "gust"]
        ].map(([label, value, kind]) => `
          <div class="typhoon-analysis-metric is-${kind}">
            <dt>${escapeHtml(label)}</dt>
            <dd>${escapeHtml(value)}</dd>
          </div>
        `).join("")}
      </dl>
      ${positionMarkup}
      <dl class="typhoon-analysis-movement">
        <div>
          <dt>移動</dt>
          <dd>${escapeHtml(movement)}</dd>
        </div>
      </dl>
    </section>
  `;
}

const earthquakeDetailMarkup = new WeakMap();

function renderEarthquakeList(tab, state) {
  const root = document.getElementById("earthquake-list");
  if (!root) return;
  const render = (markup) => {
    root.innerHTML = markup;
    initializeMobileDockSegmentIndicators(root);
    applyMobileEarthquakeDetailPage(mobileEarthquakeSummaryPage);
  };

  const isEarthquake = tab.id === "earthquake";
  root.hidden = !isEarthquake;
  root.classList.remove("is-distribution-view", "is-history-view");
  if (!isEarthquake) {
    earthquakeDetailMarkup.delete(root);
    setSocialSharePayload("earthquake", null);
    root.innerHTML = "";
    return;
  }

  if (state.earthquakeContentMode === "volcano" || state.data?.earthquakeContentMode === "volcano") {
    earthquakeDetailMarkup.delete(root);
    setSocialSharePayload("earthquake", null);
    const detailKey = `${state.selectedVolcanoCode ?? state.data?.selectedVolcanoCode ?? ""}:${state.selectedVolcanoBulletinId ?? ""}`;
    const expandedSections = root.dataset.volcanoDetailKey === detailKey
      ? new Map([...root.querySelectorAll("details[data-volcano-section]")].map((section) => [section.dataset.volcanoSection, section.open]))
      : new Map();
    renderVolcanoList(state, (markup) => {
      render(markup);
      root.dataset.volcanoDetailKey = detailKey;
      root.querySelectorAll("details[data-volcano-section]").forEach((section) => {
        if (expandedSections.has(section.dataset.volcanoSection)) section.open = expandedSections.get(section.dataset.volcanoSection);
      });
    });
    return;
  }

  const view = state.data?.earthquakeView ?? "recent";
  const viewChanged = root.dataset.earthquakeView !== view;
  root.dataset.earthquakeView = view;
  if (viewChanged) {
    root.scrollTop = 0;
    earthquakeDetailMarkup.delete(root);
  }
  root.classList.toggle("is-distribution-view", view === "distribution");
  root.classList.toggle("is-history-view", view === "history");
  const viewToggle = buildEarthquakeViewToggle(view);
  const recentScope = state.recentEarthquakeScope;
  const isWorld = view === "recent" && recentScope === "world";
  const earthquakes = state.data?.earthquakes ?? [];
  const selectedEarthquake = state.data?.selectedEarthquake ?? earthquakes[0] ?? null;
  if (selectedEarthquake && !isWorld) {
    const unknownText = getEarthquakeUnknownText(selectedEarthquake);
    const selectedObservationSource = selectedEarthquake.intensityStations?.length
      ? selectedEarthquake.intensityStations
      : (selectedEarthquake.intensityCities ?? []);
    const selectedTsunamiState = getEarthquakeTsunamiState(
      selectedEarthquake,
      state.data?.tsunami,
      state.data?.tsunamiStatus
    );
    setSocialSharePayload("earthquake", {
      type: "earthquake",
      intensity: formatEarthquakeUnknownMetric(
        selectedEarthquake.maxIntensityShort ?? selectedEarthquake.maxIntensityLabel,
        unknownText
      ),
      intensityColor: getEarthquakeIntensityColor(selectedEarthquake.maxIntensity),
      eventTime: formatEarthquakeEventTime(
        selectedEarthquake.eventTime ?? selectedEarthquake.reportTime
      ),
      coordinates: selectedEarthquake.coordinates,
      hypocenter: formatEarthquakeHypocenterText(selectedEarthquake),
      magnitude: formatEarthquakeMagnitude(selectedEarthquake.magnitude, {
        prefix: true,
        unknownText
      }),
      depth: formatEarthquakeDepthText(selectedEarthquake.depth, { compact: true, unknownText }),
      tsunami: getEarthquakeTsunamiMetricText(selectedTsunamiState),
      observations: selectedObservationSource.map((observation) => ({
        name: observation.stationName
          ?? observation.cityName
          ?? observation.areaName
          ?? "観測地点",
        prefecture: observation.prefecture ?? "",
        intensity: observation.intensityShort
          ?? observation.intensityLabel
          ?? observation.intensity
          ?? "--",
        intensityColor: getEarthquakeIntensityColor(observation.intensity),
        coordinates: observation.coordinates
      }))
    });
  } else {
    setSocialSharePayload("earthquake", null);
  }
  const renderDetailPages = (earthquakeMarkup) => {
    const markup = `
    <div class="earthquake-detail-mode" data-mobile-earthquake-detail="earthquake">
      ${earthquakeMarkup}
    </div>
    <div class="earthquake-detail-mode tsunami-dedicated-detail" data-mobile-earthquake-detail="tsunami">
      ${buildTsunamiDedicatedDetailMarkup(
        selectedEarthquake,
        state.data?.tsunami,
        state.data?.tsunamiStatus
      )}
    </div>
    <div class="earthquake-detail-mode tide-dedicated-detail" data-mobile-earthquake-detail="tide">
      ${buildTideObservationDedicatedDetailMarkup(state.data?.tideObservation)}
    </div>
  `;
    const cacheable = view !== "distribution";
    if (cacheable && earthquakeDetailMarkup.get(root) === markup) return;
    render(markup);
    if (cacheable) earthquakeDetailMarkup.set(root, markup);
    else earthquakeDetailMarkup.delete(root);
  };

  if (view === "history") {
    setSocialSharePayload("earthquake", null);
    const data = state.data ?? {};
    // Selection/detail responses do not change the search results. Keep their
    // DOM, focused button and loaded mechanism instead of rebuilding the list.
    const markup = `${viewToggle}${buildEarthquakeArchiveMarkup({ ...data, selectedHistoricalEarthquakeId: "" })}`;
    renderDetailPages(markup);
    updateHistorySelection(root, data.selectedHistoricalEarthquakeId, data.earthquakeArchive?.items ?? [], data.selectedHistoricalEarthquakeDetail);
    return;
  }

  if (view === "distribution") {
    renderDetailPages(
      `${viewToggle}${buildEarthquakeDistributionMarkup(state.data ?? {})}`
    );
    return;
  }

  const renderRecent = (earthquakeMarkup) => renderDetailPages(
    `${viewToggle}${recentScope ? buildRecentEarthquakeScopeToggle(recentScope) : ""}${earthquakeMarkup}`
  );

  if (isWorld) {
    const focusedId = root.contains(document.activeElement) ? document.activeElement.dataset?.worldEarthquakeId : "";
    renderRecent(buildWorldEarthquakesList(state.worldEarthquakeState, state.selectedWorldEarthquakeId));
    if (focusedId) {
      root.querySelector(`[data-world-earthquake-id="${CSS.escape(focusedId)}"]`)?.focus({ preventScroll: true });
    }
    return;
  }

  if (!earthquakes.length) {
    renderRecent(`<div class="earthquake-empty">${buildRecentEarthquakeStatusContent(state.recentEarthquakeStatus)}</div>`);
    return;
  }

  const selectedId = String(state.data?.selectedEarthquakeId ?? earthquakes[0]?.id ?? "");
  const collapsedId = String(state.data?.collapsedEarthquakeId ?? "");
  const requestedVisibleCount = Number(state.data?.earthquakeHistoryVisibleCount);
  const visibleCount = Number.isFinite(requestedVisibleCount)
    ? Math.max(1, Math.min(earthquakes.length, Math.floor(requestedVisibleCount)))
    : earthquakes.length;
  const visibleEarthquakes = earthquakes.slice(0, visibleCount);
  const remainingCount = Math.max(0, earthquakes.length - visibleEarthquakes.length);
  const canFetchOlderHistory = state.data?.earthquakeHistoryHasMoreSourceEntries === true;
  const isLoadingMore = state.data?.earthquakeHistoryLoadingMore === true;
  const historyMarkup = visibleEarthquakes.map((earthquake, index) => {
    const isActive = String(earthquake.id) === selectedId;
    const isExpanded = isActive && String(earthquake.id) !== collapsedId;
    const intensityColor = getEarthquakeIntensityColor(earthquake.maxIntensity);
    const intensityTextClass = getEarthquakeIntensityTextClass(earthquake.maxIntensity);
    const unknownText = getEarthquakeUnknownText(earthquake);
    const magnitude = formatEarthquakeMagnitude(earthquake.magnitude, { prefix: true, unknownText });
    const depthText = formatEarthquakeDepthText(earthquake.depth, { compact: true, unknownText });
    const observations = isExpanded ? buildEarthquakeObservationRows(earthquake) : [];
    const observationsId = `earthquake-observations-${index}`;
    const tsunamiState = getEarthquakeTsunamiState(
      earthquake,
      state.data?.tsunami,
      state.data?.tsunamiStatus
    );
    const summaryMarkup = renderExpandedEarthquakeSummary({
      earthquake,
      intensityColor,
      intensityTextClass,
      magnitude,
      depthText,
      tsunamiState
    });
    return `
      <article class="earthquake-history-item${isActive ? " active" : ""}${isExpanded ? " expanded" : ""}">
        <button
          type="button"
          class="earthquake-select-button earthquake-detail-button"
          data-earthquake-id="${escapeHtml(earthquake.id)}"
          aria-expanded="${isExpanded ? "true" : "false"}"
          aria-pressed="${isActive ? "true" : "false"}"
          aria-controls="${observationsId}"
        >
          ${summaryMarkup}
          <span class="earthquake-card-chevron" aria-hidden="true"></span>
        </button>
        ${Array.isArray(earthquake.coordinates) && earthquake.coordinates.length === 2
          ? `<div class="earthquake-nearby-search-row"><button type="button" class="earthquake-nearby-search-button" data-mobile-dock-control data-earthquake-nearby-search="${escapeHtml(earthquake.id)}">この震源の近傍を検索</button></div>` : ""}
        ${isExpanded ? renderFocalMechanism(earthquake) : ""}
        ${isExpanded ? renderLongPeriodGroundMotion(earthquake.longPeriod) : ""}
        ${isExpanded ? renderEarthquakeObservations(observations, observationsId, { showShareButton: true }) : ""}
        ${isExpanded ? renderEarthquakeTsunamiDetails(tsunamiState) : ""}
      </article>
    `;
  }).join("");
  const loadMoreError = String(state.data?.earthquakeHistoryLoadMoreError ?? "").trim();
  const loadMoreMarkup = remainingCount > 0 || canFetchOlderHistory || isLoadingMore ? `
    ${loadMoreError ? `<p class="earthquake-history-load-more-error">${escapeHtml(loadMoreError)}</p>` : ""}
    <button
      type="button"
      class="earthquake-history-load-more"
      data-earthquake-history-load-more
      ${isLoadingMore ? 'disabled aria-busy="true"' : ""}
      aria-label="${isLoadingMore
        ? escapeHtml(localizeText("過去の地震履歴を読み込み中"))
        : escapeHtml(localizeText("地震履歴をさらに読み込む"))}"
    >
      <span class="earthquake-history-load-more-rule" aria-hidden="true"></span>
      <span class="earthquake-history-load-more-label">
        <span class="earthquake-history-load-more-icon" aria-hidden="true"></span>
        <span>${escapeHtml(localizeText(isLoadingMore ? "読み込み中…" : "さらに読み込む"))}</span>
      </span>
      <span class="earthquake-history-load-more-rule" aria-hidden="true"></span>
    </button>
  ` : "";
  renderRecent(historyMarkup + loadMoreMarkup);
}

function buildVolcanoMobileContextMarkup(state) {
  const reports = state.data?.reports ?? [];
  const selectedCode = String(state.selectedVolcanoCode ?? state.data?.selectedVolcanoCode ?? "");
  const report = reports.find((item) => String(item.volcanoCode ?? item.code ?? "") === selectedCode)
    ?? getHighestPriorityVolcanoReport(reports);
  if (state.status === "loading" && !report) {
    return `<div class="mobile-dock-content mobile-dock-volcano" aria-busy="true">${buildMobileDockLoadingStatus("火山情報を読み込み中")}</div>`;
  }
  if (!report) {
    return buildMobileContextMarkup(
      localizeText("火山情報"),
      state.status === "error" ? localizeText("火山情報を取得できませんでした。")
        : getCurrentLanguage() === "en" ? "No recent bulletins" : "直近の発表はありません",
      localizeText("素早く2回タップで地震へ")
    );
  }
  const level = Math.max(0, Math.min(5, Number(report.level) || 0));
  const priority = Math.max(0, Math.min(5, Number(report.alertPriority || level) || 0));
  const forecasts = getAvailableVolcanoAshForecasts(report);
  const forecastIndex = Math.max(0, Math.min(
    forecasts.length - 1,
    Number(state.selectedVolcanoAshForecastIndex ?? state.data?.selectedVolcanoAshForecastIndex) || 0
  ));
  const forecast = forecasts[forecastIndex];
  const forecastLabel = getVolcanoAshForecastLabel(forecast);
  const forecastTime = forecast
    ? `${formatVolcanoForecastTime(forecast.startTime)}～${formatVolcanoForecastTime(forecast.endTime)}`
    : "";
  const forecastTimes = forecasts.map((item) =>
    `${formatVolcanoForecastTime(item.startTime)}～${formatVolcanoForecastTime(item.endTime)}`
  );
  const rawStatus = String(report.currentStatus ?? report.kindName ?? report.infoKind ?? "警戒状況未確認");
  const conciseStatus = level > 0
    ? rawStatus
      .replace(new RegExp(`^(?:噴火警戒)?レベル\\s*${level}\\s*`), "")
      .replace(/^[(（]\s*|\s*[)）]$/g, "")
      .trim() || rawStatus
    : rawStatus;
  const displayStatus = localizeVolcanoText(
    conciseStatus,
    level > 0
      ? localizeText(VOLCANO_ALERT_LEVEL_GUIDE.find((item) => item.level === level)?.keyword ?? "警戒状況未確認")
      : localizeText("警戒状況未確認")
  );
  const displayVolcanoName = report.volcanoName
    ? localizeText(report.volcanoName)
    : localizeText("火山名不明");
  const displayReportTime = report.reportTime ?? localizeText("時刻不明");
  const badgeLabel = level > 0 ? `レベル${level}` : getVolcanoWarningCategory(rawStatus) ?? "火山情報";
  const badgeText = localizeText(badgeLabel === "噴火警報（周辺海域）" ? "噴火警報" : badgeLabel);
  return `
    <div class="mobile-dock-content mobile-dock-volcano level-${priority}">
      <div class="mobile-dock-volcano-main">
        <div class="mobile-dock-volcano-copy">
          <div class="mobile-dock-volcano-meta">
            <span>${escapeHtml(localizeText("気象庁発表"))}</span>
            <time>${escapeHtml(displayReportTime)}</time>
          </div>
          <div class="mobile-dock-volcano-title">
            <strong title="${escapeHtml(displayVolcanoName)}">${escapeHtml(displayVolcanoName)}</strong>
            <div class="mobile-dock-volcano-status${level > 0 ? "" : " has-category-label"}">
              <em class="mobile-dock-volcano-level" aria-label="${escapeHtml(localizeText(badgeLabel))}">${level > 0 ? `<small>${escapeHtml(localizeText("レベル"))}</small><strong>${level}</strong>` : escapeHtml(badgeText)}</em>
              <span title="${escapeHtml(displayStatus)}">${escapeHtml(displayStatus)}</span>
            </div>
          </div>
        </div>
      </div>
      ${forecasts.length > 1 ? `
        <div class="mobile-dock-volcano-forecast">
          <span><b>${escapeHtml(localizeText(forecastLabel))}</b><strong>${escapeHtml(forecastTime)}</strong></span>
          <div class="volcano-ash-timeline">
            <div class="volcano-ash-timeline-labels" aria-hidden="true">
              ${forecasts.map((item, index) => `<time class="${index === forecastIndex ? "active" : ""}" datetime="${escapeHtml(item.startTime)}">${index % Math.max(1, Math.ceil((forecasts.length - 1) / 5)) === 0 || index === forecasts.length - 1 ? escapeHtml(formatVolcanoForecastTime(item.startTime, false)) : ""}</time>`).join("")}
            </div>
            ${glassRangeMarkup(
              `<input class="volcano-ash-slider" type="range" min="0" max="${forecasts.length - 1}" step="1" value="${forecastIndex}" data-mobile-dock-control data-volcano-ash-forecast-index data-glass-range-rim data-volcano-ash-forecast-times="${escapeHtml(JSON.stringify(forecastTimes))}" aria-label="${escapeHtml(localizeText(`${forecastLabel}の予測時間`))}" aria-valuetext="${escapeHtml(forecastTime)}">`,
              {
                fraction: forecastIndex / (forecasts.length - 1),
                track: `<span class="volcano-ash-timeline-rail">${forecasts.map(() => "<i></i>").join("")}</span>`
              }
            )}
          </div>
        </div>` : forecast ? `<div class="mobile-dock-volcano-forecast"><span><b>${escapeHtml(localizeText(forecastLabel))}</b><strong>${escapeHtml(forecastTime)}</strong></span></div>` : ""}
    </div>`;
}

function formatVolcanoForecastTime(value, includeDate = true) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return String(value ?? localizeText("時刻不明"));
  return new Intl.DateTimeFormat(getCurrentLanguage() === "en" ? "en-US" : "ja-JP", {
    timeZone: "Asia/Tokyo",
    ...(includeDate ? { month: "numeric", day: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

function buildEarthquakeViewToggle(activeView) {
  return `
    <div class="earthquake-view-toggle mobile-dock-action-row mobile-dock-mode-switch mobile-dock-segmented" role="tablist" aria-label="地震情報の表示">
      <button type="button" role="tab" data-earthquake-view="recent" aria-selected="${activeView === "recent"}" class="mobile-dock-action${activeView === "recent" ? " active" : ""}">最近の地震</button>
      <button type="button" role="tab" data-earthquake-view="distribution" aria-selected="${activeView === "distribution"}" class="mobile-dock-action${activeView === "distribution" ? " active" : ""}">震央分布</button>
      <button type="button" role="tab" data-earthquake-view="history" aria-selected="${activeView === "history"}" class="mobile-dock-action${activeView === "history" ? " active" : ""}">過去の地震</button>
    </div>
  `;
}

function buildEarthquakeArchivePager(snapshot, requestedEnd, mobile = false) {
  const items = snapshot?.items ?? [];
  if (!snapshot?.archivePaged || !items.length) return "";
  const page = getEarthquakeHistoryPage(items, requestedEnd, snapshot.filters);
  const pages = page.pageCount;
  if (!pages) return "";
  const current = page.index;
  const control = mobile ? " data-mobile-dock-control" : "";
  const mobileArrow = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>';
  return `<nav class="earthquake-archive-pager" aria-label="${localizeText("検索結果のページ")}"${control}>
    <button type="button" data-earthquake-archive-list-more data-next-visible-count="${current - 1}"${control}${page.hasPrevious ? "" : " disabled"} aria-label="${localizeText("前のページ")}">${mobile ? mobileArrow : "‹"}</button>
    <span aria-live="polite">${current.toLocaleString("ja-JP")} / ${pages.toLocaleString("ja-JP")}</span>
    <button type="button" data-earthquake-archive-list-more data-next-visible-count="${current + 1}"${control}${page.hasNext ? "" : " disabled"} aria-label="${localizeText("次のページ")}">${mobile ? mobileArrow : "›"}</button>
  </nav>`;
}

function buildEarthquakeArchiveMarkup(data) {
  const snapshot = data.earthquakeArchive;
  const status = data.earthquakeArchiveStatus ?? "idle";
  const filters = data.earthquakeArchiveFilters ?? snapshot?.filters ?? {};
  const manifest = snapshot?.manifest;
  const startDate = filters.startDate ?? manifest?.startDate ?? "";
  const endDate = filters.endDate ?? manifest?.endDate ?? "";
  const includeRecent = data.earthquakeHistoryRecentEnabled === true;
  const latestDate = getEarthquakeHistoryLatestDate(includeRecent);
  const loading = status === "loading" || status === "refreshing";
  const nearby = filters.nearby;
  const activePeriod = startDate === EARTHQUAKE_HISTORY_EARLIEST_DATE ? "all"
    : EARTHQUAKE_HISTORY_PERIOD_PRESETS.find(([preset]) => getEarthquakeHistoryPresetRange(preset, endDate, { includeRecent }).startDate === startDate)?.[0];
  const form = `
    <form class="earthquake-archive-search" data-earthquake-archive-form data-include-recent="${includeRecent}" aria-label="過去の地震検索">
      <div class="earthquake-archive-head">
        <div><strong>気象庁 震度データベース</strong><span>${localizeText(includeRecent ? "1919年〜今日・最新情報はP2Pで補完" : "1919年〜公開済みの最新日・震度1以上を検索")}</span></div>
        <a href="https://www.data.jma.go.jp/eqdb/data/shindo/" target="_blank" rel="noopener noreferrer">気象庁 ↗</a>
      </div>
      <div class="earthquake-archive-periods earthquake-distribution-range-presets" role="group" aria-label="検索期間（終了日を基準）">
        ${EARTHQUAKE_HISTORY_PERIOD_PRESETS.map(([preset, label]) => `<button type="button" data-earthquake-archive-period="${preset}" class="${activePeriod === preset ? "active" : ""}" aria-pressed="${activePeriod === preset}">${label}</button>`).join("")}
      </div>
      <div class="earthquake-archive-date-grid earthquake-distribution-range-controls">
        <label><span>開始日</span><input type="date" name="startDate" value="${escapeHtml(startDate)}" min="1919-01-01" max="${escapeHtml(latestDate)}"></label>
        <label><span>終了日</span><input type="date" name="endDate" value="${escapeHtml(endDate)}" min="1919-01-01" max="${escapeHtml(latestDate)}"></label>
      </div>
      <div class="earthquake-archive-filter-grid">
        ${buildArchiveSelect("minIntensity", "最大震度", filters.minIntensity ?? "1", EARTHQUAKE_HISTORY_INTENSITY_OPTIONS)}
        <label><span>マグニチュード（≥指定値）</span><input type="number" name="minMagnitude" min="0" max="9" step="1" inputmode="numeric" placeholder="指定なし" value="${escapeHtml(Number(filters.minMagnitude) > 0 ? filters.minMagnitude : "")}"></label>
        <label><span>深さ（km以内）</span><input type="number" name="maxDepth" min="0" max="999" step="1" inputmode="numeric" placeholder="指定なし" value="${escapeHtml(filters.maxDepth == null || filters.maxDepth === "all" ? "" : filters.maxDepth)}"></label>
        ${buildArchiveSelect("sort", "並び順", filters.sort ?? "newest", EARTHQUAKE_HISTORY_SORT_OPTIONS)}
      </div>
      <label class="earthquake-archive-keyword"><span>震央地名</span><input type="search" name="keyword" value="${escapeHtml(filters.keyword ?? "")}" maxlength="40" placeholder="例：能登、宮城県沖"></label>
      ${nearby ? `<div class="earthquake-nearby-context"><span>震源近傍：北緯${Number(nearby.latitude).toFixed(3)}°・東経${Number(nearby.longitude).toFixed(3)}°</span><label><span>半径</span><select name="nearbyRadiusKm">${[10, 25, 50, 100, 200, 300].map((radius) => `<option value="${radius}"${Number(nearby.radiusKm) === radius ? " selected" : ""}>${radius} km</option>`).join("")}</select></label><input type="hidden" name="nearbyLat" value="${escapeHtml(nearby.latitude)}"><input type="hidden" name="nearbyLon" value="${escapeHtml(nearby.longitude)}"><button type="button" data-earthquake-nearby-clear>近傍条件を解除</button></div>` : ""}
      ${buildDistributionAreaControls(Boolean(filters.areaPolygon?.length), data.earthquakeArchiveAreaDrawing === true, "archive")}
      <button type="button" class="earthquake-archive-search-button" data-earthquake-archive-search>${loading ? "この条件で再検索" : "この条件で検索"}</button>
      <p>気象庁の震度データベースを検索します。通信障害時は、保存データで代替した期間と更新日時を表示します。</p>
    </form>
  `;
  if (status === "idle" || status === "loading") {
    return `${form}<div class="earthquake-empty" role="status" aria-live="polite">過去の地震データを読み込み中です。</div>`;
  }
  if (status === "error") {
    return `${form}<div class="earthquake-empty" role="alert">${escapeHtml(data.earthquakeArchiveError ?? "過去の地震を検索できませんでした")}<button type="button" class="earthquake-distribution-retry" data-earthquake-archive-retry>再試行</button></div>`;
  }
  const items = snapshot?.items ?? [];
  const requestedVisibleCount = Number(data.earthquakeArchiveListVisibleCount);
  const page = snapshot?.archivePaged ? getEarthquakeHistoryPage(items, requestedVisibleCount, snapshot.filters) : null;
  const visibleCount = Math.min(
    items.length,
    Number.isFinite(requestedVisibleCount) && requestedVisibleCount >= EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT
      ? Math.floor(requestedVisibleCount)
      : EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT
  );
  const visibleItems = page?.items ?? items.slice(0, visibleCount);
  const selectedId = String(data.selectedHistoricalEarthquakeId ?? "");
  const totalMatched = Number(snapshot?.totalMatched ?? snapshot?.matchedCount ?? items.length);
  const resultLimit = Math.min(items.length, EARTHQUAKE_HISTORY_RESULT_LIMIT);
  const coverageLabel = `${formatArchiveDate(snapshot?.filters?.startDate ?? startDate)}〜${formatArchiveDate(snapshot?.filters?.endDate ?? endDate)}`;
  const coverage = getEarthquakeHistoryStatus(snapshot, status);
  const progressNotice = status === "partial-error"
    ? `<p class="earthquake-archive-list-note" role="alert">${escapeHtml(data.earthquakeArchiveError ?? "続きのデータを取得できませんでした")}。取得済み分を表示しています。<button type="button" class="earthquake-distribution-retry" data-earthquake-archive-retry>再試行</button></p>`
    : "";
  const fallbackNotice = snapshot?.fallbackRanges?.length
    ? `<p class="earthquake-archive-list-note" role="status">通信障害のため保存データで代替：${snapshot.fallbackRanges.map((range) => `${escapeHtml(formatArchiveDate(range.startDate))} ${escapeHtml(range.startTime)}〜${escapeHtml(formatArchiveDate(range.endDate))} ${escapeHtml(range.endTime)}（更新 ${escapeHtml(formatArchiveDateTime(range.updatedAt))}）`).join("、")}</p>`
    : "";
  const unpublished = (snapshot?.unavailableRanges ?? []).filter(range => range.reason === "jma_not_yet_available");
  const failedRanges = (snapshot?.unavailableRanges ?? []).filter(range => range.reason !== "jma_not_yet_available");
  const formatRanges = ranges => ranges.map(range => `${escapeHtml(formatArchiveDate(range.startDate))}〜${escapeHtml(formatArchiveDate(range.endDate))}`).join("、");
  const missingNotice = `${unpublished.length ? `<p class="earthquake-archive-list-note" role="status">未公開の期間：${formatRanges(unpublished)}。${escapeHtml(coverage.kind === "unpublished" ? coverage.hint : `気象庁データは${formatArchiveDate(snapshot.availableThrough ?? unpublished[0].availableThrough)}まで`)}。</p>` : ""}${failedRanges.length ? `<p class="earthquake-archive-list-note" role="alert">取得できていない期間：${formatRanges(failedRanges)}。<button type="button" class="earthquake-distribution-retry" data-earthquake-archive-retry>再試行</button></p>` : ""}${snapshot?.invalidRecordCount ? `<p class="earthquake-archive-list-note" role="alert">一部の地震データが不正なため表示できません。<button type="button" class="earthquake-distribution-retry" data-earthquake-archive-retry>再試行</button></p>` : ""}`;
  const adjustedNotice = snapshot?.rangeAdjusted && snapshot.availableThrough
    ? `<p class="earthquake-archive-list-note" role="status">気象庁の公開済み最新日 ${escapeHtml(formatArchiveDate(snapshot.availableThrough))} に合わせ、直近7日間を検索しました。</p>` : "";
  const incompleteNotice = snapshot?.searchFinished && !snapshot.complete && !snapshot.cancelled && snapshot?.unsearchedRanges?.length
    ? snapshot.archivePaged
      ? `<p class="earthquake-archive-list-note" role="status">気象庁への問い合わせを抑えるため、未取得の期間が残っています。総件数は未確定です。${canContinueEarthquakeHistory(snapshot) ? `<button type="button" class="earthquake-distribution-retry" data-earthquake-archive-continue${loading ? " disabled" : ""}>続きの期間を検索</button>` : "期間を絞って再検索してください。"}</p>`
      : `<p class="earthquake-archive-list-note" role="status">${snapshot.filters.nearby && snapshot.filters.sort === "newest"
      ? "新しい地震から最大1,000件を表示しています。これより古い期間は未取得です。"
      : `${snapshot.limitExceeded ? snapshot.filters.keyword ? "地名条件を適用する前の候補が気象庁の上限1,000件を超えています。" : snapshot.filters.areaPolygon?.length ? "指定範囲内の検索候補が気象庁の上限1,000件を超えています。" : "検索結果が上限の1,000件を超えています。" : "取得上限に達しました。"}未取得の地震があります（総件数は未確定）。${(snapshot.filters.keyword || snapshot.filters.areaPolygon?.length) ? `範囲・地名条件の追加取得は候補${snapshot.acquisitionLimit.toLocaleString("ja-JP")}件・64回まで。並び順は取得済み分に適用しています。` : "選択した並び順の先頭1,000件を表示しています。"}期間や条件を絞って再検索してください。`}</p>` : "";
  const cancelledNotice = snapshot?.cancelled ? `<p class="earthquake-archive-list-note" role="status">条件変更のため検索を中断しました。取得済み分を表示しています。</p>` : "";
  const resultHead = `
    <div class="earthquake-archive-result-head">
      <div class="earthquake-archive-result-copy" role="status">
        <strong>${snapshot?.complete ? "" : "取得済み "}${totalMatched.toLocaleString("ja-JP")}件</strong>
        <span>${snapshot?.archivePaged ? coverageLabel : snapshot?.truncated && items.length >= EARTHQUAKE_HISTORY_RESULT_LIMIT
        ? `地図は先頭${resultLimit.toLocaleString("ja-JP")}件`
        : coverageLabel}${loading ? "・検索中" : snapshot?.complete === false ? `・${coverage.label}` : ""}</span>
      </div>
      ${buildEarthquakeArchivePager(snapshot, requestedVisibleCount)}
    </div>
  `;
  const nearbyNotice = snapshot?.filters?.nearby
    ? `<p class="earthquake-archive-list-note">震源から半径${escapeHtml(snapshot.filters.nearby.radiusKm)}km以内を検索しています。</p>` : "";
  const supplementation = snapshot?.supplementation;
  const supplementNotice = supplementation ? `<p class="earthquake-archive-list-note" role="status">${escapeHtml(formatArchiveDate(supplementation.startDate))}〜${escapeHtml(formatArchiveDate(supplementation.endDate))}：${supplementation.status === "loading" ? "P2P地震情報を取得中です。" : supplementation.status === "ok" ? "P2P地震情報で補完しています。気象庁の公開後に置き換えます。" : "P2Pの最新情報を一部取得できませんでした。取得済み分を表示しています。"} <a href="https://www.p2pquake.net/" target="_blank" rel="noopener noreferrer">P2P地震情報 ↗</a></p>` : "";
  const archiveNotice = snapshot?.archiveCoverage
    ? `<p class="earthquake-archive-list-note">保存データ：${escapeHtml(formatArchiveDate(snapshot.archiveCoverage.startDate))}〜${escapeHtml(formatArchiveDate(snapshot.archiveCoverage.endDate))}（気象庁資料）</p>`
    : "";
  const notices = `${nearbyNotice}${archiveNotice}${supplementNotice}${adjustedNotice}${progressNotice}${fallbackNotice}${missingNotice}${incompleteNotice}${cancelledNotice}`;
  if (!items.length) return `${form}${notices}${resultHead}${loading ? `<div class="earthquake-empty" role="status">取得済みの期間から順次表示します。</div>` : `<div class="earthquake-empty">${snapshot?.complete ? "条件に一致する地震はありません。" : "取得済み分には条件に一致する地震がありません。"}</div>`}`;
  const list = visibleItems.map((item) => {
    const active = String(item.id) === selectedId;
    const magnitude = Number.isFinite(item.magnitude) ? `M${item.magnitude.toFixed(1)}` : "M不明";
    const depth = Number.isFinite(item.depthKm) ? `深さ${item.depthKm}km` : "深さ不明";
    const intensityColor = getEarthquakeIntensityColor(item.maxIntensity);
    const summaryMarkup = renderExpandedEarthquakeSummary({
      earthquake: { maxIntensityShort: formatHistoricalIntensity(item.maxIntensity) },
      intensityColor,
      intensityTextClass: getEarthquakeIntensityTextClass(item.maxIntensity),
      magnitude,
      depthText: depth,
      displayTime: formatArchiveDateTime(item.originTime),
      displayPlace: item.place,
      showTsunami: false
    });
    return `
      <article class="earthquake-archive-item${active ? " active" : ""}">
        ${item.dataSource === "p2p" ? `<span class="earthquake-archive-source">P2P補完</span>` : ""}
        <button type="button" class="earthquake-select-button earthquake-detail-button" data-earthquake-archive-id="${escapeHtml(item.id)}" aria-pressed="${active ? "true" : "false"}">
          ${summaryMarkup}
        </button>
        ${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="気象庁でこの地震を確認">↗</a>` : ""}
        ${active ? renderFocalMechanism(item) : ""}
      </article>
    `;
  }).join("");
  const hasMoreListItems = visibleItems.length < items.length;
  const remainder = snapshot?.archivePaged
    ? `<p class="earthquake-archive-list-note">${escapeHtml(formatArchiveDate(page.startDate))}〜${escapeHtml(formatArchiveDate(page.endDate))} · ${page.items.length.toLocaleString("ja-JP")}件（地図は最大${EARTHQUAKE_HISTORY_MAP_LIMIT}件）</p>`
    : hasMoreListItems
    ? `<p class="earthquake-archive-list-note">一覧は${visibleItems.length.toLocaleString("ja-JP")}件表示中（${snapshot?.complete ? "検索結果" : "取得済み"}${totalMatched.toLocaleString("ja-JP")}件・地図表示は最大${EARTHQUAKE_HISTORY_RESULT_LIMIT.toLocaleString("ja-JP")}件）</p>`
    : "";
  const loadMore = snapshot?.archivePaged
    ? ""
    : hasMoreListItems
    ? `<button type="button" class="earthquake-archive-list-more" data-earthquake-archive-list-more data-next-visible-count="${Math.min(items.length, visibleItems.length + EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT)}">さらに${Math.min(EARTHQUAKE_HISTORY_LIST_VISIBLE_LIMIT, items.length - visibleItems.length).toLocaleString("ja-JP")}件を表示</button>`
    : "";
  const truncatedNotice = snapshot?.complete && snapshot?.truncated
    ? `<p class="earthquake-archive-list-note">検索結果が上限の${EARTHQUAKE_HISTORY_RESULT_LIMIT.toLocaleString("ja-JP")}件を超えています。期間や震度・規模を絞ると、ほかの地震も検索できます。</p>`
    : "";
  return `${form}${notices}${resultHead}${truncatedNotice}<div class="earthquake-archive-list">${list}</div>${remainder}${loadMore}`;
}

function buildArchiveSelect(name, label, value, options) {
  return `<label><span>${escapeHtml(label)}</span><select name="${escapeHtml(name)}">${options.map(([optionValue, optionLabel]) => (
    `<option value="${escapeHtml(optionValue)}"${String(optionValue) === String(value) ? " selected" : ""}>${escapeHtml(optionLabel)}</option>`
  )).join("")}</select></label>`;
}

function formatArchiveDate(value) {
  return String(value ?? "").replaceAll("-", "/") || "日付不明";
}

function formatArchiveDateTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return String(value ?? "時刻不明");
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function buildEarthquakeDepthLegend() {
  const gradientStops = HYPOCENTER_DEPTH_STOPS
    .map((stop) => `${stop.color} ${getHypocenterDepthStopPercentage(stop.depthKm)}%`)
    .join(", ");
  const labels = HYPOCENTER_DEPTH_STOPS.map((stop, index) => {
    const isFirst = index === 0;
    const isLast = index === HYPOCENTER_DEPTH_STOPS.length - 1;
    const edgeClass = isFirst ? " is-start" : isLast ? " is-end" : "";
    const label = isLast ? `${stop.depthKm}km` : String(stop.depthKm);
    return `<span class="earthquake-depth-gradient-label${edgeClass}" style="left:${getHypocenterDepthStopPercentage(stop.depthKm)}%">${label}</span>`;
  }).join("");

  return `
    <div class="earthquake-depth-legend" aria-label="深さの色分け">
      <div class="earthquake-depth-legend-title"><span>震源の深さ（km）</span><span>浅い → 深い</span></div>
      <div class="earthquake-depth-gradient" style="background:linear-gradient(90deg, ${escapeHtml(gradientStops)})" aria-hidden="true"></div>
      <div class="earthquake-depth-gradient-labels">${labels}</div>
    </div>
  `;
}

function buildEarthquakeDistributionMarkup(data) {
  const filters = data.distributionFilters ?? { dayOffset: 0, minMagnitude: "0", maxDepth: "all" };
  const rangeEnabled = filters.rangeEnabled === true;
  const hasArea = Array.isArray(filters.areaPolygon) && filters.areaPolygon.length >= 3;
  const areaDrawing = data.distributionAreaDrawing === true;
  const snapshot = data.distribution;
  const status = data.distributionStatus ?? "idle";
  const count = snapshot?.items?.length ?? 0;
  const availableDates = Array.isArray(snapshot?.availableDates)
    ? snapshot.availableDates.slice(0, HYPOCENTER_DISTRIBUTION_DAY_COUNT)
    : [];
  const maximumOffset = Math.max(0, availableDates.length - 1);
  const dayOffset = Math.min(maximumOffset, Math.max(0, Number(filters.dayOffset ?? snapshot?.dayOffset ?? 0)));
  const selectedDate = availableDates[dayOffset] ?? snapshot?.selectedSourceDate ?? "";
  const requestedRangeStartDate = filters.startDate || snapshot?.rangeStartDate || availableDates[Math.min(6, availableDates.length - 1)] || selectedDate;
  const requestedRangeEndDate = filters.endDate || snapshot?.rangeEndDate || availableDates[0] || selectedDate;
  const rangeStartDate = requestedRangeStartDate <= requestedRangeEndDate
    ? requestedRangeStartDate
    : requestedRangeEndDate;
  const rangeEndDate = requestedRangeStartDate <= requestedRangeEndDate
    ? requestedRangeEndDate
    : requestedRangeStartDate;
  const rangeExceeded = rangeEnabled
    && Boolean(rangeStartDate && rangeEndDate)
    && !isHypocenterDistributionRangeWithinLimit(rangeStartDate, rangeEndDate);
  const loading = status === "loading" || status === "refreshing" || status === "idle";
  const resolvedStartDate = snapshot?.rangeStartDate ?? rangeStartDate;
  const resolvedEndDate = snapshot?.rangeEndDate ?? rangeEndDate;
  const sourceType = snapshot?.selectedSource === "jma-xml"
    ? "jma-xml"
    : snapshot?.rangeMode
      ? "jma-combined"
      : "jma-daily";
  const resultMeta = sourceType === "jma-xml" ? "有感地震・XML"
    : sourceType === "jma-combined" ? `取得${snapshot.rangeDayCount}日分`
    : "暫定値";
  const syncStatusMarkup = buildDistributionSyncStatus(snapshot);
  const statusMarkup = loading
    ? `<p class="earthquake-distribution-result" role="status">${rangeEnabled ? "指定期間の震央分布を取得中です。" : "気象庁の震央分布を取得中です。"}</p>`
    : status === "error"
      ? `<div class="earthquake-empty">${escapeHtml(data.distributionError ?? "震央分布を取得できませんでした")}<button type="button" class="earthquake-distribution-retry" data-earthquake-distribution-retry>再試行</button></div>`
      : `<div class="earthquake-distribution-result">
          <div class="earthquake-distribution-result-date">
            <span>表示結果</span>
            <strong>${escapeHtml(rangeEnabled
              ? `${formatArchiveDate(resolvedStartDate)}〜${formatArchiveDate(resolvedEndDate)}`
              : selectedDate ? formatDistributionFullDate(selectedDate) : "取得日不明")}</strong>
          </div>
          <div class="earthquake-distribution-result-count">
            <strong>${count.toLocaleString("ja-JP")}件</strong>
            <span>${escapeHtml(resultMeta)}</span>
          </div>
        </div>`;
  return `
    <section class="earthquake-distribution-panel" aria-label="震央分布の条件">
      <div class="earthquake-distribution-controls" data-range-loading="${loading ? "true" : "false"}">
        <div class="earthquake-distribution-section-head">
          <h3>表示期間</h3>
          <div class="earthquake-distribution-range-mode mobile-dock-action-row mobile-dock-mode-switch mobile-dock-segmented" role="group" aria-label="震央分布の期間">
            <button type="button" class="mobile-dock-action${rangeEnabled ? "" : " active"}" data-earthquake-distribution-range-mode="day" aria-pressed="${rangeEnabled ? "false" : "true"}">1日</button>
            <button type="button" class="mobile-dock-action${rangeEnabled ? " active" : ""}" data-earthquake-distribution-range-mode="range" aria-pressed="${rangeEnabled ? "true" : "false"}">期間指定</button>
          </div>
        </div>
        ${rangeEnabled
          ? buildDistributionRangeControls(
            rangeStartDate,
            rangeEndDate,
            availableDates,
            rangeExceeded,
            loading
          )
          : buildDistributionDateButton(selectedDate, false, maximumOffset === 0, dayOffset, maximumOffset, availableDates)}
        <div class="earthquake-distribution-filters">
          ${buildDistributionSelect("minMagnitude", "規模", filters.minMagnitude, HYPOCENTER_DISTRIBUTION_MAGNITUDE_OPTIONS)}
          ${buildDistributionSelect("maxDepth", "深さ", filters.maxDepth, HYPOCENTER_DISTRIBUTION_DEPTH_OPTIONS)}
        </div>
        ${buildDistributionAreaControls(hasArea, areaDrawing)}
        ${rangeEnabled ? `
          <button type="button" class="earthquake-distribution-range-search" data-earthquake-distribution-range-search
            ${!rangeStartDate || !rangeEndDate || rangeExceeded || loading ? "disabled" : ""}
            aria-busy="${loading ? "true" : "false"}">${loading ? "取得中…" : "この期間で検索"}</button>
          <p class="earthquake-distribution-range-error" data-earthquake-distribution-range-error role="alert"
            ${rangeExceeded ? "" : "hidden"}>${escapeHtml(HYPOCENTER_DISTRIBUTION_RANGE_TOO_LONG_MESSAGE)}</p>` : ""}
      </div>
      ${statusMarkup}
      ${buildEarthquakeDepthLegend()}
      ${status === "ok" ? buildEarthquakeDistributionAnalysisMarkup(snapshot, {
        startDate: rangeEnabled ? resolvedStartDate : selectedDate,
        endDate: rangeEnabled ? resolvedEndDate : selectedDate,
        availableDates: rangeEnabled ? snapshot?.availableDates : undefined,
        hasArea,
        plateData: data.distributionPlateData,
        plateDataStatus: data.distributionPlateDataStatus,
        plateSource: data.plateDepthSource,
        plateBoundaryVisible: data.plateBoundaryVisible === true,
        plateDepthContoursVisible: data.plateDepthContoursVisible === true
      }) : ""}
      ${buildEarthquakeDistributionTrend(snapshot)}
      ${syncStatusMarkup}
      ${buildEarthquakeDistributionSourceNote(snapshot)}
    </section>
  `;
}

function buildDistributionRangeControls(
  startDate,
  endDate,
  availableDates = [],
  rangeExceeded = false,
  rangeLoading = false
) {
  const presets = [7, 15, 30].map((days) => {
    const endIndex = Math.max(0, availableDates.indexOf(endDate));
    const startIndex = Math.min(availableDates.length - 1, endIndex + days - 1);
    const presetStartDate = availableDates[startIndex] ?? startDate;
    const active = startDate === presetStartDate;
    return `<button type="button" class="${active ? "active" : ""}" data-earthquake-distribution-range-preset="${days}" data-range-start-date="${escapeHtml(presetStartDate)}" data-range-end-date="${escapeHtml(endDate)}" aria-pressed="${active ? "true" : "false"}" ${rangeLoading ? "disabled" : ""}>${days}日</button>`;
  }).join("");
  return `
    <div class="earthquake-distribution-range-controls">
      <div class="earthquake-distribution-range-presets" role="group" aria-label="期間のプリセット">${presets}<span>最大${HYPOCENTER_DISTRIBUTION_MAX_RANGE_DAYS}日</span></div>
      <label><span>開始日</span><input type="date" data-earthquake-distribution-range-date="startDate" value="${escapeHtml(startDate)}" aria-invalid="${rangeExceeded}" ${rangeLoading ? "disabled" : ""}></label>
      <label><span>終了日</span><input type="date" data-earthquake-distribution-range-date="endDate" value="${escapeHtml(endDate)}" aria-invalid="${rangeExceeded}" ${rangeLoading ? "disabled" : ""}></label>
    </div>
  `;
}

function buildDistributionAreaControls(hasArea, areaDrawing, scope = "distribution") {
  const isDistribution = scope === "distribution";
  const help = areaDrawing ? "1本指やマウスで範囲を囲みます。2本指やホイールで拡大・縮小できます。" : hasArea
    ? "地図上の囲み範囲内の震央を検索します。"
    : "囲って検索すると、地図上で指定した範囲だけに絞れます。";
  return `
    <div class="earthquake-distribution-area-controls">
      ${isDistribution ? `<span class="earthquake-distribution-area-scope">${hasArea ? "囲み範囲" : "全域"}</span>` : ""}
      <div class="earthquake-distribution-area-actions" role="group" aria-label="地図の範囲">
        <button
          type="button"
          class="earthquake-distribution-area-search${areaDrawing ? " is-drawing" : ""}"
          data-earthquake-${scope}-area-search
          aria-pressed="${areaDrawing ? "true" : "false"}"
        >${areaDrawing ? "範囲選択を中止" : hasArea ? "囲み直す" : "囲って検索"}</button>
        ${hasArea ? `<button type="button" class="earthquake-distribution-area-clear" data-earthquake-${scope}-area-clear>範囲解除</button>` : ""}
      </div>
      <p>${help}</p>
    </div>
  `;
}

function validateDistributionRangeDraft(controls) {
  const startInput = controls?.querySelector('[data-earthquake-distribution-range-date="startDate"]');
  const endInput = controls?.querySelector('[data-earthquake-distribution-range-date="endDate"]');
  const searchButton = controls?.querySelector("[data-earthquake-distribution-range-search]");
  const error = controls?.querySelector("[data-earthquake-distribution-range-error]");
  const startDate = startInput instanceof HTMLInputElement ? startInput.value : "";
  const endDate = endInput instanceof HTMLInputElement ? endInput.value : "";
  const complete = Boolean(startDate && endDate);
  const withinLimit = complete && isHypocenterDistributionRangeWithinLimit(startDate, endDate);
  const loading = controls?.dataset.rangeLoading === "true";
  const valid = withinLimit && !loading;
  const invalid = complete && !withinLimit;
  startInput?.setAttribute("aria-invalid", invalid ? "true" : "false");
  endInput?.setAttribute("aria-invalid", invalid ? "true" : "false");
  if (searchButton instanceof HTMLButtonElement) searchButton.disabled = !valid;
  if (error instanceof HTMLElement) error.hidden = !invalid;
  return { valid, startDate, endDate };
}

function buildEarthquakeDistributionSourceNote(snapshot) {
  const usesXml = snapshot?.selectedSource === "jma-xml";
  const url = usesXml
    ? "https://www.data.jma.go.jp/developer/xml/feed/eqvol.xml"
    : "https://www.data.jma.go.jp/eqev/data/daily_map/index.html";
  const label = usesXml ? "気象庁 防災情報XML" : "気象庁「日々の震源リスト」";
  const qualification = usesXml
    ? "当日・前日は防災情報XMLで発表された有感地震のみを表示しています。同一発表座標の地震は件数付きで重ねて表示します。"
    : "2日前以前の震源要素は暫定値で、後日変更される場合があります。";
  return `<p class="earthquake-distribution-note">出典：<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>。${qualification}</p>`;
}

function buildDistributionSyncStatus(snapshot) {
  if (!snapshot) return "";
  const statuses = [
    ["取得失敗", Number(snapshot.failedSourceDateCount ?? snapshot.failedDates ?? 0)],
    ["未保存", Number(snapshot.missingStoredDateCount ?? 0)],
    ["気象庁公開待ち", Number(snapshot.pendingPublicationDateCount ?? 0)]
  ].filter(([, count]) => Number.isFinite(count) && count > 0);
  if (!statuses.length) return "";
  return `<p class="earthquake-distribution-note">同期状況：${statuses
    .map(([label, count]) => `${escapeHtml(label)} ${escapeHtml(String(count))}日`)
    .join("・")}</p>`;
}

function buildEarthquakeDistributionTrend(snapshot) {
  if (!snapshot) return "";
  const points = (Array.isArray(snapshot.dailyCounts) ? snapshot.dailyCounts : [])
    .filter((item) => item?.source !== "jma-xml")
    .map((item) => ({ sourceDate: String(item?.sourceDate ?? ""), count: Math.max(0, Number(item?.count) || 0) }))
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/u.test(item.sourceDate))
    .sort((a, b) => a.sourceDate.localeCompare(b.sourceDate));
  return `
    <section class="earthquake-distribution-analytics" aria-labelledby="earthquake-distribution-trend-heading">
      <h3 id="earthquake-distribution-trend-heading">全国の日別地震回数（件）</h3>
      ${points.length ? `${buildEarthquakeDailyTrend(points, "全国の日別地震回数")}
        <p class="earthquake-distribution-chart-caption">全規模・全深さの収録件数です。当日・前日の有感地震XMLは含みません。</p>`
        : '<p class="earthquake-distribution-chart-caption">日別件数はデータ更新後に表示されます。</p>'}
    </section>
  `;
}

function buildEarthquakeDailyTrend(points, label) {
  const maximum = getChartAxisMaximum(Math.max(0, ...points.map((point) => point.count)));
  const width = 320;
  const height = 134;
  const left = 34;
  const right = 8;
  const top = 10;
  const bottom = 23;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: left + (points.length === 1 ? plotWidth / 2 : plotWidth * index / (points.length - 1)),
    y: point.count === null ? null : top + plotHeight * (1 - point.count / maximum)
  }));
  const grid = [...new Set([0, Math.floor(maximum / 2), maximum])].map((value) => {
    const y = top + plotHeight * (1 - value / maximum);
    return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" class="earthquake-chart-grid"></line><text x="${left - 6}" y="${y + 3}" text-anchor="end" class="earthquake-chart-axis-text">${value.toLocaleString("ja-JP")}</text>`;
  }).join("");
  const path = coordinates.map((point, index) => point.y === null ? ""
    : `${coordinates[index - 1]?.y == null ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const circles = coordinates.filter((point) => point.y !== null).map((point) =>
    `<circle cx="${point.x}" cy="${point.y}" r="2" class="earthquake-chart-point"><title>${escapeHtml(formatDistributionFullDate(point.sourceDate))} ${point.count.toLocaleString("ja-JP")}件</title></circle>`
  ).join("");
  const labelIndexes = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const labels = labelIndexes.map((index) => {
    const point = coordinates[index];
    const anchor = points.length === 1 ? "middle" : index === 0 ? "start" : index === points.length - 1 ? "end" : "middle";
    return `<text x="${point.x}" y="${height - 8}" text-anchor="${anchor}" class="earthquake-chart-axis-text">${escapeHtml(formatDistributionDate(point.sourceDate))}</text>`;
  }).join("");
  return `<svg class="earthquake-distribution-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">${grid}<path d="${path}" class="earthquake-chart-line"></path>${circles}${labels}</svg>`;
}

function getChartAxisMaximum(value) {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

function buildDistributionSelect(key, label, selectedValue, choices) {
  return `
    <label><span>${escapeHtml(label)}</span><select data-earthquake-distribution-filter="${escapeHtml(key)}">
      ${choices.map(([value, text]) => `<option value="${escapeHtml(value)}"${String(value) === String(selectedValue) ? " selected" : ""}>${escapeHtml(localizeText(text))}</option>`).join("")}
    </select></label>
  `;
}

function formatDistributionDate(value) {
  const match = String(value ?? "").match(/^\d{4}-(\d{2})-(\d{2})$/u);
  return match ? `${Number(match[1])}/${Number(match[2])}` : String(value ?? "日付不明");
}

function formatDistributionFullDate(value) {
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/u);
  return match
    ? `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`
    : String(value ?? "日付不明");
}

function buildEarthquakeDistributionMobileContextMarkup(data) {
  const isEnglish = getCurrentLanguage() === "en";
  const snapshot = data.distribution;
  const status = data.distributionStatus ?? "idle";
  const filters = data.distributionFilters ?? {};
  const availableDates = Array.isArray(snapshot?.availableDates)
    ? snapshot.availableDates.slice(0, HYPOCENTER_DISTRIBUTION_DAY_COUNT)
    : [];
  const maximumOffset = Math.max(0, availableDates.length - 1);
  const dayOffset = Math.min(maximumOffset, Math.max(0, Number(filters.dayOffset ?? snapshot?.dayOffset ?? 0)));
  const selectedDate = availableDates[dayOffset] ?? snapshot?.selectedSourceDate ?? "";
  const rangeEnabled = filters.rangeEnabled === true;
  const rangeStartDate = filters.startDate || snapshot?.rangeStartDate || "";
  const rangeEndDate = filters.endDate || snapshot?.rangeEndDate || "";
  const count = snapshot?.items?.length ?? 0;
  const isPendingDate = !rangeEnabled && snapshot && Number(snapshot.dayOffset) !== dayOffset;
  const loading = status === "loading" || status === "refreshing"
    || (!snapshot && status === "idle") || (isPendingDate && status !== "error");
  const countMarkup = loading ? buildMobileDockLoadingStatus("震央分布を読み込み中")
    : `<strong>${status === "error" ? escapeHtml(localizeText("取得失敗"))
      : isEnglish ? `${count.toLocaleString("en-US")} items` : `${count.toLocaleString("ja-JP")}件`}</strong>`;
  const earthquakes = data.earthquakes ?? [];
  const earthquake = data.selectedEarthquake ?? earthquakes[0];
  const periodLabel = rangeEnabled && rangeStartDate && rangeEndDate
    ? `${formatDistributionDate(rangeStartDate)}–${formatDistributionDate(rangeEndDate)}`
    : selectedDate ? formatDistributionDate(selectedDate) : "";
  const distributionKicker = isEnglish
    ? ["Epicenters", periodLabel, rangeEnabled ? "Selected" : "Provisional"].filter(Boolean).join(" · ")
    : ["震央分布", periodLabel, rangeEnabled ? "指定範囲" : "暫定値"].filter(Boolean).join("・");
  const primaryMarkup = `
    ${buildEarthquakeMobileViewSwitch("distribution")}
    <div class="mobile-dock-earthquake-distribution-summary">
      <div class="mobile-dock-earthquake-distribution-head">
        <span class="mobile-dock-kicker">${escapeHtml(distributionKicker)}</span>
        ${countMarkup}
      </div>
      ${rangeEnabled
        ? `<div class="mobile-dock-earthquake-distribution-range-hint">${isEnglish
          ? "Change the period or selected area in Details"
          : "詳細パネルで期間・囲み範囲を変更"}</div>`
        : buildDistributionDateButton(selectedDate, true, maximumOffset === 0, dayOffset, maximumOffset, availableDates)}
    </div>
  `;
  return buildMobileEarthquakeSummaryCarousel({
    containerClass: "mobile-dock-content mobile-dock-earthquake-distribution mobile-dock-earthquake-carousel",
    primaryAriaLabel: isEnglish ? "Epicenter distribution summary" : "震央分布要約",
    primaryDotLabel: isEnglish ? "Epicenter distribution" : "地震・震央分布",
    primaryMarkup,
    earthquake,
    tsunami: data.tsunami,
    tsunamiStatus: data.tsunamiStatus,
    tideObservation: data.tideObservation
  });
}

function buildEarthquakeDistributionAnalysisMarkup(snapshot, options) {
  if (!snapshot?.items?.length) return "";
  const analysis = buildEarthquakeDistributionAnalysis(snapshot.items, options);
  if (!analysis.count) return "";
  const depthMedian = formatAnalysisValue(analysis.depth.median, "km", 0);
  const magnitudeMaximum = formatAnalysisValue(analysis.magnitude.max, "M", 1);
  const dailyChartLabel = options.hasArea ? "囲み範囲の日別地震回数" : "検索結果の日別地震回数";
  const sectionAxisLabel = analysis.crossSection?.axisSource === "plate-boundary-axis"
    ? "近傍の収束境界から等深線を横切る方向"
    : analysis.crossSection?.axisSource === "plate-contour-axis"
      ? "等深線を横切る方向"
      : "震源分布の主軸";
  const plateAction = options.plateBoundaryVisible && options.plateDepthContoursVisible
    ? ""
    : '<button type="button" class="earthquake-analysis-plate-button" data-earthquake-distribution-show-plate-layers>プレート境界・等深線を表示</button>';
  return `
    <section class="earthquake-distribution-analysis" aria-labelledby="earthquake-distribution-analysis-heading">
      <h3 id="earthquake-distribution-analysis-heading">${options.hasArea ? "囲み範囲の集計" : "検索結果の集計"}</h3>
      <dl class="earthquake-analysis-summary">
        ${buildAnalysisMetric("最大規模", magnitudeMaximum)}
        ${buildAnalysisMetric("深さ中央値", depthMedian)}
        ${analysis.activity.comparable ? buildAnalysisMetric("活動変化", formatActivityChange(analysis.activity)) : ""}
      </dl>
      ${analysis.daily.length > 1 ? `
        <h4 class="earthquake-analysis-subhead">日別の地震回数（件）</h4>
        ${buildEarthquakeDailyTrend(analysis.daily, dailyChartLabel)}
        ${analysis.daily.some((day) => day.count === null) ? '<p class="earthquake-distribution-chart-caption">空白はデータを取得できていない日です。</p>' : ""}
      ` : ""}
      ${options.hasArea ? `
        ${buildEarthquakeCrossSection(analysis.crossSection, options.plateDataStatus, options.plateSource)}
        ${analysis.crossSection.available && options.plateDataStatus !== "loading" ? `
          <p class="earthquake-distribution-analysis-note">${escapeHtml(sectionAxisLabel)}に沿った簡易断面です。</p>
          ${plateAction}
        ` : ""}
      ` : '<p class="earthquake-distribution-analysis-note">地図で範囲を囲むと、震源の深さ断面を確認できます。</p>'}
    </section>
  `;
}

function buildAnalysisMetric(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function formatAnalysisValue(value, suffix, fractionDigits) {
  if (!Number.isFinite(value)) return "—";
  const formatted = Number(value).toLocaleString("ja-JP", {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits
  });
  return suffix === "M" ? `M${formatted}` : `${formatted}${suffix}`;
}

function formatActivityChange(activity) {
  if (!activity?.comparable) return "—";
  if (!Number.isFinite(activity.changePercent)) return "増加";
  const rounded = Math.round(activity.changePercent);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

function buildEarthquakeCrossSection(crossSection, plateDataStatus, plateSource) {
  const modelLabel = plateSource === "mri" ? "気象研究所・弘瀬ほか" : "Slab2";
  if (plateDataStatus === "loading") {
    return `
      <div class="earthquake-analysis-subhead"><strong>深さ断面</strong><span>準備中</span></div>
      <div class="earthquake-analysis-section-empty earthquake-analysis-section-loading" role="status" aria-live="polite" aria-busy="true">プレート面データを読み込み、深さ断面を準備しています。</div>
    `;
  }
  if (!crossSection.available) {
    return `<div class="earthquake-analysis-section-empty">${localizeText("断面図は、位置と深さがそろう2件以上の地震で表示します。")}</div>`;
  }
  const width = 320;
  const height = 146;
  const left = 30;
  const right = 8;
  const top = 20;
  const bottom = 24;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const plateColors = ["gold", "violet", "teal"];
  const plateProfiles = (crossSection.plateProfiles ?? []).map((profile, index) => ({
    ...profile,
    colorStyle: `--earthquake-plate-profile-color:var(--earthquake-chart-plate-${plateColors[index % plateColors.length]})`
  }));
  const maximumDepth = Math.max(
    10,
    ...crossSection.points.map((point) => point.depthKm),
    ...plateProfiles.flatMap((profile) => profile.points.map((point) => point.depthKm))
  );
  const xRange = Math.max(1, crossSection.maxDistanceKm - crossSection.minDistanceKm);
  const maxMagnitude = Math.max(1, ...crossSection.points.map((point) => point.magnitude ?? 1));
  const coordinates = crossSection.points.map((point) => ({
    ...point,
    x: left + ((point.distanceKm - crossSection.minDistanceKm) / xRange) * plotWidth,
    y: top + (point.depthKm / maximumDepth) * plotHeight,
    radius: 2.3 + Math.max(0, (point.magnitude ?? 1) / maxMagnitude) * 3.2
  }));
  const grids = [0, 0.5, 1].map((ratio) => {
    const y = top + plotHeight * ratio;
    const depth = Math.round(maximumDepth * ratio);
    return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" class="earthquake-chart-grid"></line><text x="${left - 5}" y="${y + 3}" text-anchor="end" class="earthquake-chart-axis-text">${depth}</text>`;
  }).join("");
  const plateMarkup = plateProfiles.map((profile) => {
    const coordinates = profile.points.map((point) => ({
      x: left + ((point.distanceKm - crossSection.minDistanceKm) / xRange) * plotWidth,
      y: top + (point.depthKm / maximumDepth) * plotHeight
    }));
    const path = buildPlateProfilePath(coordinates);
    const origin = profile.points.find((point) => point.depthKm === 0);
    const originMarkup = origin
      ? `<circle cx="${left + ((origin.distanceKm - crossSection.minDistanceKm) / xRange) * plotWidth}" cy="${top}" r="3.4" class="earthquake-analysis-plate-origin"><title>${escapeHtml(profile.plate)}の0km収束境界</title></circle>`
      : "";
    return `<g style="${profile.colorStyle}"><path d="${path}" class="earthquake-analysis-plate-line"><title>${escapeHtml(profile.plate)}（${escapeHtml(modelLabel)}）</title></path>${originMarkup}</g>`;
  }).join("");
  const usesProjectedPlateProfile = crossSection.plateProfileMethod === "nearby-projection";
  const plateLegend = plateProfiles.length
    ? `<p class="earthquake-analysis-plate-legend"><span>${usesProjectedPlateProfile ? "破線：近傍の等深線を断面方向に投影・丸印：0km収束境界" : "破線：プレート面（等深線の交点を補間）・丸印：0km収束境界"}</span>${plateProfiles.map((profile) => `<span style="${profile.colorStyle}"><i></i>${escapeHtml(profile.plate)}</span>`).join("")}</p>`
    : crossSection.plateProfileStatus === "shallow-inland"
      ? '<p class="earthquake-analysis-plate-legend">内陸の浅い地震群のため、離れたプレート面の投影を省略しています。</p>'
      : plateDataStatus === "loading"
      ? '<p class="earthquake-analysis-plate-legend">プレート面データを読み込み中です。</p>'
      : '<p class="earthquake-analysis-plate-legend">この断面ではプレート面との交点を確認できません。</p>';
  const pointMarkup = coordinates.map((point) => `
    <circle cx="${point.x}" cy="${point.y}" r="${point.radius}" fill="${getHypocenterDepthColor(point.depthKm)}" class="earthquake-analysis-section-point">
      <title>深さ ${Math.round(point.depthKm)}km${point.magnitude === null ? "" : `・M${point.magnitude.toFixed(1)}`}</title>
    </circle>
  `).join("");
  return `
    <div class="earthquake-analysis-subhead"><strong>深さ断面（km）</strong><span>横断 約${Math.round(crossSection.spanKm)}km</span></div>
    <svg class="earthquake-distribution-chart earthquake-analysis-section-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="選択地震とプレート面の深さ断面">${grids}<text x="${left}" y="11" class="earthquake-chart-axis-text">浅い</text>${plateMarkup}${pointMarkup}</svg>
    ${plateLegend}
    <p class="earthquake-analysis-plate-legend">等深線：${escapeHtml(modelLabel)}</p>
  `;
}

function buildEarthquakeArchiveMobileContextMarkup(data) {
  const snapshot = data.earthquakeArchive;
  const status = data.earthquakeArchiveStatus ?? "idle";
  const selectedId = String(data.selectedHistoricalEarthquakeId ?? "");
  const selected = (selectedId ? snapshot?.items?.find(item => String(item.id) === selectedId) : null)
    ?? snapshot?.items?.[0];
  const count = Number(snapshot?.totalMatched ?? snapshot?.matchedCount ?? snapshot?.items?.length ?? 0);
  const filters = snapshot?.filters ?? data.earthquakeArchiveFilters ?? {};
  const detailVisible = data.historicalEarthquakeDetailVisible === true && Boolean(selected);
  if (detailVisible) {
    const liveHypocenter = data.selectedHistoricalEarthquakeDetail?.id === String(selected.id)
      && data.selectedHistoricalEarthquakeDetail?.status === "ok"
      ? data.selectedHistoricalEarthquakeDetail.event?.hypocenter
      : null;
    const hypocenter = {
      hypocenterName: liveHypocenter?.place || selected.place,
      maxIntensity: liveHypocenter?.maxIntensity || selected.maxIntensity,
      magnitude: liveHypocenter?.magnitude ?? selected.magnitude,
      depth: liveHypocenter?.depthKm ?? selected.depthKm
    };
    const intensity = formatHistoricalIntensity(hypocenter.maxIntensity);
    const intensityColor = getEarthquakeIntensityColor(hypocenter.maxIntensity);
    const intensityTextClass = getEarthquakeIntensityTextClass(hypocenter.maxIntensity);
    const magnitude = formatEarthquakeMagnitude(hypocenter.magnitude, { prefix: true, compact: true });
    const depth = formatEarthquakeDepthText(hypocenter.depth, { compact: true });
    const time = formatMobileEarthquakeTime(liveHypocenter?.originTime || selected.originTime, true);
    const primaryMarkup = `
      ${buildEarthquakeMobileViewSwitch("history")}
      <div class="mobile-dock-earthquake-main is-event-summary">
        <em class="mobile-dock-earthquake-intensity ${intensityTextClass}">
          <small>最大震度</small>
          <span>${escapeHtml(intensity)}</span>
        </em>
        ${buildMobileEarthquakeEventText({
          statusLabel: "発生時刻：", time, place: formatEarthquakeHypocenterText(hypocenter), magnitude, depth,
          longPeriodMarkup: renderLongPeriodSummary(liveHypocenter ? data.selectedHistoricalEarthquakeDetail.event?.longPeriod : null),
          actionMarkup: '<button type="button" class="earthquake-nearby-search-button is-compact earthquake-history-summary-back" data-mobile-dock-control data-earthquake-history-detail-back>震央一覧</button>'
        })}
      </div>
    `;
    return buildMobileEarthquakeSummaryCarousel({
      containerClass: "mobile-dock-content mobile-dock-earthquake mobile-dock-earthquake-carousel",
      containerStyle: `--mobile-earthquake-intensity-bg: ${escapeHtml(intensityColor)};`,
      primaryAriaLabel: "選択した過去地震の要約",
      primaryDotLabel: "過去の地震",
      primaryMarkup,
      earthquake: null,
      tsunami: data.tsunami,
      tsunamiStatus: data.tsunamiStatus,
      tideObservation: data.tideObservation
    });
  }
  const failed = status === "error";
  const countVisible = Boolean(snapshot) && !failed;
  const coverage = getEarthquakeHistoryStatus(snapshot, status);
  const isSearching = coverage.kind === "searching";
  const hasSearchPeriod = Boolean(filters.startDate && filters.endDate);
  const week = snapshot?.archivePaged ? getEarthquakeHistoryPage(snapshot.items ?? [], data.earthquakeArchiveListVisibleCount, filters) : null;
  const primaryMarkup = `
    ${buildEarthquakeMobileViewSwitch("history")}
    <div class="mobile-dock-earthquake-distribution-summary is-archive-summary">
      <div class="mobile-dock-archive-period">
        ${hasSearchPeriod ? `<span class="mobile-dock-kicker">${localizeText(data.earthquakeNearbySearchActive ? "震源近傍・震度3以上" : "検索期間")}</span>
        <strong>${escapeHtml(formatArchiveDate(filters.startDate))}〜${escapeHtml(formatArchiveDate(filters.endDate))}</strong>` : ""}
      </div>
      <div class="mobile-dock-archive-count">
        ${countVisible || !isSearching ? `<strong>${countVisible ? `${count.toLocaleString("ja-JP")}<small>件</small>` : "—"}</strong>` : ""}
        ${isSearching ? buildMobileDockLoadingStatus("地震データを検索中") : `<span>${escapeHtml(coverage.label)}</span>`}
      </div>
      ${buildEarthquakeArchivePager(snapshot, data.earthquakeArchiveListVisibleCount, true)}
      ${isSearching ? "" : `<div class="mobile-dock-earthquake-distribution-range-hint">${week?.pageCount
        ? `${escapeHtml(formatArchiveDate(week.startDate))}〜${escapeHtml(formatArchiveDate(week.endDate))} · ${week.items.length.toLocaleString("ja-JP")}件`
        : escapeHtml(coverage.hint)}</div>`}
    </div>
  `;
  return buildMobileEarthquakeSummaryCarousel({
    containerClass: "mobile-dock-content mobile-dock-earthquake-distribution mobile-dock-earthquake-carousel",
    primaryAriaLabel: "過去の地震検索要約",
    primaryDotLabel: "過去の地震",
    primaryMarkup,
    earthquake: null,
    tsunami: data.tsunami,
    tsunamiStatus: data.tsunamiStatus,
    tideObservation: data.tideObservation
  });
}

function buildDistributionDateButton(
  selectedDate,
  compact = false,
  disabled = false,
  dayOffset = 0,
  maximumOffset = 0,
  availableDates = []
) {
  const isEnglish = getCurrentLanguage() === "en";
  const oldestDate = availableDates.at(-1) ?? selectedDate;
  const latestDate = availableDates[0] ?? selectedDate;
  const previousLabel = isEnglish ? "Previous day's epicenter distribution" : "前日の震央分布";
  const nextLabel = isEnglish ? "Next day's epicenter distribution" : "翌日の震央分布";
  return `
    <div class="earthquake-distribution-date-navigation${compact ? " compact" : ""}">
      <button type="button" class="earthquake-distribution-date-step" data-earthquake-distribution-date-step="1" data-current-day-offset="${dayOffset}"${compact ? " data-mobile-dock-control" : ""}${dayOffset >= maximumOffset ? " disabled" : ""} aria-label="${previousLabel}">${isEnglish ? "Prev" : "前日"}</button>
      <label class="earthquake-distribution-date-control${compact ? " compact" : ""}">
      <input type="date" class="earthquake-distribution-date-input" data-earthquake-distribution-date data-selected-date="${escapeHtml(selectedDate)}" value="${escapeHtml(selectedDate)}" min="${escapeHtml(oldestDate)}" max="${escapeHtml(latestDate)}"${compact ? " data-mobile-dock-control" : ""}${disabled ? " disabled" : ""} aria-label="${isEnglish ? "Select the epicenter distribution date" : "震央分布の日付を選択"}">
      </label>
      <button type="button" class="earthquake-distribution-date-step" data-earthquake-distribution-date-step="-1" data-current-day-offset="${dayOffset}"${compact ? " data-mobile-dock-control" : ""}${dayOffset <= 0 ? " disabled" : ""} aria-label="${nextLabel}">${isEnglish ? "Next" : "翌日"}</button>
    </div>`;
}

function buildEarthquakeMobileViewSwitch(activeView, scope) {
  return `
    <div class="mobile-dock-earthquake-view-header mobile-dock-switch-row">
      <div class="mobile-dock-action-row mobile-dock-mode-switch mobile-dock-segmented mobile-dock-earthquake-view-switch" role="tablist" aria-label="地震情報の表示">
        <button type="button" role="tab" class="mobile-dock-action${activeView === "recent" ? " active" : ""}" data-mobile-dock-control data-earthquake-view="recent" aria-selected="${activeView === "recent"}">最近の地震</button>
        <button type="button" role="tab" class="mobile-dock-action${activeView === "distribution" ? " active" : ""}" data-mobile-dock-control data-earthquake-view="distribution" aria-selected="${activeView === "distribution"}">震央分布</button>
        <button type="button" role="tab" class="mobile-dock-action${activeView === "history" ? " active" : ""}" data-mobile-dock-control data-earthquake-view="history" aria-selected="${activeView === "history"}">過去の地震</button>
      </div>
      ${activeView === "recent" && scope ? `<div class="mobile-dock-switch-slot">${buildRecentEarthquakeScopeToggle(scope, true)}</div>` : ""}
    </div>
  `;
}

function renderExpandedEarthquakeSummary({
  earthquake,
  intensityColor,
  intensityTextClass,
  magnitude,
  depthText,
  tsunamiState,
  displayTime,
  displayPlace,
  showTsunami = true
}) {
  const unknownText = getEarthquakeUnknownText(earthquake);
  const tsunamiMetricText = getEarthquakeTsunamiMetricText(tsunamiState);
  const magnitudeMetricText = magnitude === unknownText
    ? unknownText
    : String(magnitude).replace(/^M\s*/u, "M") || unknownText;
  const intensityMetricText = formatEarthquakeUnknownMetric(
    earthquake.maxIntensityShort ?? earthquake.maxIntensityLabel,
    unknownText
  );
  const intensityBadge = getEarthquakeIntensityBadge(earthquake, intensityMetricText, intensityTextClass);
  const depthMetric = getEarthquakeDepthMetric(formatEarthquakeUnknownMetric(depthText, unknownText));
  return `
    <span class="earthquake-card-intensity earthquake-card-intensity-detail">
      <strong class="${intensityBadge.textClass}" style="--earthquake-item-intensity-bg: ${escapeHtml(intensityColor)};">
        ${intensityBadge.label ? `<small>${intensityBadge.label}</small>` : ""}
        <span${intensityMetricText === "不明" ? ' class="is-unknown-value"' : ""}>${escapeHtml(intensityBadge.text)}</span>
      </strong>
    </span>
    <span class="earthquake-detail-heading">
      <time>${escapeHtml(displayTime ?? formatEarthquakeEventTime(earthquake.eventTime ?? earthquake.reportTime))}発生</time>
      <span class="earthquake-detail-epicenter-row">
        <small>震源地</small>
        <strong>${escapeHtml(displayPlace || formatEarthquakeHypocenterText(earthquake))}</strong>
      </span>
    </span>
    <span class="earthquake-detail-metrics${showTsunami ? "" : " earthquake-detail-metrics-two"}">
      <strong><small>規模</small><span>${escapeHtml(magnitudeMetricText)}</span></strong>
      <strong${depthMetric.title}><small>深さ</small><span>${escapeHtml(depthMetric.text)}</span></strong>
      ${showTsunami ? `<strong class="earthquake-detail-tsunami level-${escapeHtml(tsunamiState?.level ?? "unknown")}"><small>津波</small><span>${escapeHtml(tsunamiMetricText)}</span></strong>` : ""}
    </span>
  `;
}

function getEarthquakeTsunamiMetricText(state) {
  if (state?.level === "none") {
    return state?.label === "解除" ? "解除" : "津波の心配なし";
  }
  if (state?.level === "forecast") return "若干の海面変動";
  if (!state || state.level === "unknown" || state.label === "津波調査中") return "調査中";
  return state.label || "調査中";
}

function formatEarthquakeUnknownMetric(value, unknownText = "調査中") {
  const text = String(value ?? "").trim();
  return !text || /^(?:--|-|不明|未確認|震度不明)$/u.test(text) ? unknownText : text;
}

function getEarthquakeTsunamiState(earthquake, tsunami, status) {
  const unavailable = status === "unavailable";
  const matchingTsunami = earthquake?.tsunamiReport ?? tsunami;
  const eventId = String(earthquake?.eventId ?? "").trim();
  const tsunamiEventId = String(matchingTsunami?.eventId ?? "").trim();
  if (!unavailable && matchingTsunami && eventId && eventId === tsunamiEventId) {
    const isCancellation = matchingTsunami.highestLevel === "none"
      && matchingTsunami.isCancellation === true;
    return {
      level: matchingTsunami.highestLevel,
      label: isCancellation ? "解除" : getTsunamiLevelLabel(matchingTsunami.highestLevel),
      tsunami: matchingTsunami
    };
  }
  const tsunamiComment = earthquake?.tsunamiComment || earthquake?.headline;
  const activeLevel = eventId && tsunamiEventId && eventId === tsunamiEventId
    ? matchingTsunami?.highestLevel
    : "";
  const commentState = classifyEarthquakeTsunamiComment(
    tsunamiComment,
    activeLevel,
    tsunami?.highestLevel === "none" && tsunami?.isCancellation === true
  );
  if (commentState && (!unavailable || commentState.label === "津波調査中")) {
    return { ...commentState, tsunami: null };
  }
  return unavailable
    ? { level: "unavailable", label: "津波情報を確認できません", tsunami: null }
    : { level: "unknown", label: "津波情報未確認", tsunami: null };
}

function getCurrentTsunamiState(earthquake, tsunami, status) {
  if (status === "not-reported" && !tsunami) {
    return {level:"none",label:"現在、津波情報は発表されていません",tsunami:null,noBulletin:true};
  }
  if (["loading", "checking"].includes(status) && !tsunami) {
    return {level:"unknown",label:status === "loading" ? "津波情報を読み込み中" : "津波情報を照合中",tsunami:null,waiting:true};
  }
  if (status === "unavailable" && !tsunami) {
    return {level:"unavailable",label:"津波情報未確認",tsunami:null};
  }
  if (status === "available" && tsunami) {
    return {
      level: tsunami.highestLevel,
      label: tsunami.expired ? "津波予報の有効期限切れ" : tsunami.isCancellation ? "解除" : tsunami.highestLevel === "unknown" ? "津波情報未確認" : getTsunamiLevelLabel(tsunami.highestLevel),
      tsunami
    };
  }
  return getEarthquakeTsunamiState(earthquake, tsunami, status);
}

function buildTsunamiDedicatedDetailMarkup(earthquake, tsunami, status) {
  const state = getCurrentTsunamiState(earthquake, tsunami, status);
  const report = state.tsunami;
  const areas = (report?.areas ?? []).filter((area) => area.level !== "none");
  const clearedAreas = (report?.areas ?? []).filter((area) => area.level === "none");
  const coastalObservations = report?.observations ?? [];
  const offshoreObservations = report?.offshoreObservations ?? [];
  const reportTime = formatMobileEarthquakeTime(report?.reportTime);
  const reportLevel = report && (report.isCancellation || !["none", "unknown"].includes(state.level))
    ? state.label : "";
  const headline = report?.headline || (state.waiting || state.noBulletin ? state.label : (
    state.level === "none"
      ? "現在発表中の津波警報・注意報はありません。"
      : state.level === "unavailable"
        ? "津波情報を取得できませんでした。"
        : "気象庁の津波情報を確認しています。"
  ));

  return `
    <section class="tsunami-dedicated-panel level-${escapeHtml(state.level)}" aria-label="津波情報">
      ${report?.isTestScenario ? `
        <div class="tsunami-test-notice" role="status">
          <strong>${report.testScenarioKey === "tohoku2011" ? "2011年の記録" : "訓練・テスト表示"}</strong>
          <span>${report.testScenarioKey === "tohoku2011" ? "現在の津波情報ではありません" : "実際の津波情報ではありません"}</span>
        </div>
      ` : ""}
      <section class="tsunami-dedicated-section" aria-labelledby="tsunami-status-heading">
        <header class="tsunami-dedicated-section-header">
          <h3 id="tsunami-status-heading">発表状況</h3>
          ${reportTime !== "--" ? `<span>発表 ${escapeHtml(reportTime)}</span>` : ""}
        </header>
        <div class="tsunami-dedicated-status">
          ${reportLevel && reportLevel !== headline ? `<strong>${escapeHtml(reportLevel)}</strong>` : ""}
          <p class="tsunami-dedicated-headline">${escapeHtml(headline)}</p>
          ${report?.updateNotice ? `<p class="tsunami-dedicated-update" role="status">${escapeHtml(report.updateNotice)}</p>` : ""}
        </div>
      </section>
      ${areas.length ? `
        <section class="tsunami-dedicated-section" aria-labelledby="tsunami-area-heading">
          <header class="tsunami-dedicated-section-header">
            <h3 id="tsunami-area-heading">${areas.some((area) => area.level === "forecast") ? "津波の発表区域" : "警報・注意報の発表区域"}</h3>
          </header>
          ${buildTsunamiAreaList(areas)}
        </section>
      ` : ""}
      ${clearedAreas.length ? `
        <section class="tsunami-dedicated-section" aria-labelledby="tsunami-cleared-heading">
          <header class="tsunami-dedicated-section-header"><h3 id="tsunami-cleared-heading">解除された区域</h3></header>
          ${buildTsunamiAreaList(clearedAreas)}
        </section>
      ` : ""}
      ${buildTsunamiForecastStationSection(report?.forecastAreas ?? [])}
      ${buildTsunamiDedicatedObservationSection(
        "沿岸の津波観測",
        coastalObservations,
        "coastal"
      )}
      ${buildTsunamiDedicatedObservationSection(
        "沖合の津波観測",
        offshoreObservations,
        "offshore"
      )}
      ${buildTsunamiEstimatedSection(report?.estimatedAreas ?? [])}
      ${renderTsunamiOfficialLink()}
    </section>
  `;
}

function buildTsunamiDedicatedObservationSection(title, observations, type) {
  if (!observations.length) return "";
  const sort = tsunamiObservationSortMode.get(type) ?? "area";
  const sortedObservations = [...observations].sort((left, right) => compareTsunamiObservations(left, right, sort));
  return `
    <section class="tsunami-dedicated-section" aria-labelledby="tsunami-observation-${escapeHtml(type)}">
      <header class="tsunami-dedicated-section-header tsunami-observation-section-header">
        <h3 id="tsunami-observation-${escapeHtml(type)}">${escapeHtml(title)}</h3>
        <button type="button" class="tsunami-observation-sort-button" data-tsunami-observation-sort="${sort}" data-tsunami-observation-type="${escapeHtml(type)}" data-tsunami-observation-title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}の並び順：${TSUNAMI_OBSERVATION_SORT_LABELS[sort]}。タップして変更">${TSUNAMI_OBSERVATION_SORT_LABELS[sort]}</button>
      </header>
      <div class="tsunami-dedicated-observation-list">
        ${sortedObservations.map((observation) => {
          const height = Number.parseFloat(String(observation.maxHeight || "").normalize("NFKC"));
          const displayHeight = formatTsunamiObservationHeight(observation);
          const isObserving = displayHeight === "観測中";
          return `
          <article class="tsunami-observation-row tsunami-compact-observation-row" data-area="${escapeHtml(observation.areaName || "")}" data-height="${Number.isFinite(height) ? height : -1}" data-time="${escapeHtml(observation.maxHeightTime || "")}">
            <strong class="tsunami-observation-station-name">${escapeHtml(observation.stationName)}</strong>
            <span class="tsunami-observation-measurement">${isObserving ? "" : "<small class=\"tsunami-observation-height-label\">これまでの最大波</small>"}${buildTsunamiObservationValueMarkup(observation, displayHeight)}</span>
            <small class="tsunami-observation-first-wave">${escapeHtml(formatTsunamiObservedFirstWaveLabel(observation))}</small>
            <small class="tsunami-observation-max-time">${escapeHtml(formatTsunamiDisplayTime(observation.maxHeightTime))}</small>
          </article>`;
        }).join("")}
      </div>
    </section>
  `;
}

function buildTsunamiObservationValueMarkup(observation, displayHeight) {
  const isObserving = displayHeight === "観測中";
  const isRising = observation?.maxHeightTrend === "上昇中"
    && displayHeight.endsWith(" 上昇中")
    && !isObserving;
  const value = isRising
    ? displayHeight.slice(0, -" 上昇中".length)
    : displayHeight;
  const displayValue = value;
  return `<strong class="tsunami-observation-value${isObserving ? " is-observing" : ""}"${isRising ? ` aria-label="${escapeHtml(displayHeight)}"` : ""}>${escapeHtml(displayValue)}${isRising ? `
    <svg class="tsunami-observation-trend-icon" viewBox="0 0 12 18" aria-hidden="true" focusable="false">
      <path d="M2 17 6 13 10 17M2 11 6 7 10 11M2 5 6 1 10 5" />
    </svg>` : ""}</strong>`;
}

function buildTsunamiForecastStationSection(forecastAreas) {
  const groups = forecastAreas.filter(area => area.stations?.length);
  if (!groups.length) return "";
  return `<section class="tsunami-dedicated-section" aria-labelledby="tsunami-forecast-stations-heading">
    <header class="tsunami-dedicated-section-header"><h3 id="tsunami-forecast-stations-heading">各地の満潮・到達予想</h3></header>
    ${groups.map(area => `<details class="tsunami-dedicated-group"><summary>${escapeHtml(area.areaName || area.name || area.areaCode || area.code)} <small>${area.stations.length}地点</small></summary>
      <div class="tsunami-dedicated-observation-list">${area.stations.map(station => `<article class="tsunami-observation-row tsunami-forecast-row">
        <strong class="tsunami-observation-station-name">${escapeHtml(station.name || station.code)}</strong>
        <span class="tsunami-observation-measurement"><small class="tsunami-observation-height-label">満潮</small><strong class="tsunami-observation-value">${escapeHtml(formatTsunamiDisplayTime(station.highTideTime) || "未発表")}</strong></span>
        <small class="tsunami-observation-first-wave">第1波 ${escapeHtml(formatTsunamiArrivalTime(station))}</small>
      </article>`).join("")}</div>
    </details>`).join("")}
  </section>`;
}

function buildTsunamiEstimatedSection(estimatedAreas) {
  if (!estimatedAreas.length) return "";
  return `<section class="tsunami-dedicated-section" aria-labelledby="tsunami-estimated-heading">
    <header class="tsunami-dedicated-section-header"><h3 id="tsunami-estimated-heading">沖合観測に基づく沿岸推定</h3></header>
    <div class="tsunami-dedicated-observation-list">${estimatedAreas.map(area => `<article class="tsunami-observation-row tsunami-estimated-row">
      <strong class="tsunami-observation-station-name">${escapeHtml(area.areaName || area.name || area.areaCode || area.code)}</strong>
      <span class="tsunami-observation-measurement"><small class="tsunami-observation-height-label">推定最大波</small><strong class="tsunami-observation-value">${escapeHtml(formatTsunamiObservationHeight({ maxHeight: area.maxHeight || area.height, maxHeightCondition: area.maxHeightCondition || area.heightCondition }))}</strong></span>
      <span class="tsunami-observation-meta"><small>${area.reportTime ? `発表 ${escapeHtml(formatTsunamiDisplayTime(area.reportTime))}` : ""}</small></span>
      <small class="tsunami-observation-first-wave">第1波 ${escapeHtml(formatTsunamiArrivalTime(area))}</small>
      <small class="tsunami-observation-max-time">${escapeHtml(formatTsunamiDisplayTime(area.maxHeightTime))}</small>
    </article>`).join("")}</div>
  </section>
  <p class="tsunami-dedicated-note">気象庁による推定情報です。沿岸で実際に観測された値ではありません。</p>`;
}

function renderEarthquakeTsunamiDetails(state) {
  const tsunami = state?.tsunami;
  if (!tsunami) return "";
  const currentAreas = (tsunami.areas ?? []).filter((area) => area.level !== "none");
  const observations = [...(tsunami.observations ?? []), ...(tsunami.offshoreObservations ?? [])];
  return `
    <section class="earthquake-tsunami-details level-${escapeHtml(tsunami.highestLevel)}" aria-label="津波情報">
      <div class="tsunami-information-heading">
        <div><small>気象庁発表</small><strong>${escapeHtml(getTsunamiLevelLabel(tsunami.highestLevel))}</strong></div>
        <time>${escapeHtml(formatTsunamiDisplayTime(tsunami.reportTime) || "時刻未取得")}</time>
      </div>
      ${tsunami.headline ? `<p>${escapeHtml(tsunami.headline)}</p>` : ""}
      ${currentAreas.length ? buildTsunamiAreaList(currentAreas) : ""}
      ${observations.length ? `
        <details class="tsunami-observations">
          <summary>観測された津波 ${observations.length}地点</summary>
          <div>${observations.map((observation) => {
            const displayHeight = formatTsunamiObservationHeight(observation);
            const isObserving = displayHeight === "観測中";
            return `
            <article class="tsunami-observation-row tsunami-compact-observation-row">
              <strong class="tsunami-observation-station-name">${escapeHtml(observation.stationName)}</strong>
              <span class="tsunami-observation-measurement">${isObserving ? "" : "<small class=\"tsunami-observation-height-label\">これまでの最大波</small>"}${buildTsunamiObservationValueMarkup(observation, displayHeight)}</span>
              <small class="tsunami-observation-first-wave">${escapeHtml(formatTsunamiObservedFirstWaveLabel(observation))}</small>
              <small class="tsunami-observation-max-time">${escapeHtml(formatTsunamiDisplayTime(observation.maxHeightTime))}</small>
            </article>`;
          }).join("")}</div>
        </details>
      ` : ""}
      ${renderTsunamiOfficialLink()}
    </section>
  `;
}

function buildTsunamiAreaList(areas) {
  return `<div class="tsunami-area-list">
    ${[...areas].sort((left, right) => getTsunamiLevelRank(right.level) - getTsunamiLevelRank(left.level)
      || String(left.name).localeCompare(String(right.name), "ja")).map((area) => {
      const arrival = area.arrivalTime && !area.arrivalCondition
        ? `到達予想 ${formatTsunamiArrivalTime(area)}`
        : formatTsunamiArrivalTime(area, "到達予想時刻なし");
      const previousCode = area.lastGradeCode || "";
      const previousLevel = /大津波警報/u.test(area.lastGrade || "") ? "major-warning"
        : /津波警報/u.test(area.lastGrade || "") ? "warning"
        : /津波注意報/u.test(area.lastGrade || "") ? "advisory"
        : /津波予報/u.test(area.lastGrade || "") ? "forecast"
        : /津波なし/u.test(area.lastGrade || "") ? "none"
        : ({"53":"major-warning","52":"major-warning","51":"warning","62":"advisory","71":"forecast","00":"none"})[previousCode];
      const change = getTsunamiAreaChangeLabel(previousLevel, area.level);
      return `<article class="tsunami-area-row level-${escapeHtml(area.level)}">
        <div class="tsunami-area-heading">
          <strong>${escapeHtml(area.name)}</strong>
          <span class="tsunami-level-badge">${escapeHtml(getTsunamiLevelLabel(area.level))}</span>
        </div>
        ${change ? `<small class="tsunami-area-change">${escapeHtml(change)} · ${escapeHtml(getTsunamiLevelLabel(previousLevel))} → ${escapeHtml(getTsunamiLevelLabel(area.level))}</small>` : ""}
        <dl class="tsunami-area-metrics">
          <div><dt>第1波</dt><dd>${escapeHtml(arrival)}</dd></div>
          <div><dt>予想最大波</dt><dd>${escapeHtml(formatTsunamiForecastHeight(area) || "高さ未発表")}</dd></div>
        </dl>
      </article>`;
    }).join("")}
  </div>`;
}

function renderTsunamiOfficialLink() {
  return `<a class="tsunami-official-link" href="https://www.jma.go.jp/bosai/map.html#contents=tsunami" target="_blank" rel="noopener noreferrer">気象庁の津波情報を開く</a>`;
}

function renderEarthquakeObservations(observations, observationsId, { showShareButton = false } = {}) {
  const visibleObservations = getCurrentLanguage() === "en"
    ? groupEarthquakeObservationRowsByMunicipality(observations)
    : observations;
  const title = visibleObservations[0]?.kind === "city" ? "各地の震度（市区町村）" : "各地の震度";
  const body = visibleObservations.length
    ? `<div class="earthquake-observation-list">${visibleObservations.map((observation) => {
      const intensityColor = getEarthquakeIntensityColor(observation.intensity);
      const intensityTextClass = getEarthquakeIntensityTextClass(observation.intensity);
      return `
        <div class="earthquake-observation-row">
          <strong class="earthquake-observation-intensity ${intensityTextClass}" style="--earthquake-item-intensity-bg: ${escapeHtml(intensityColor)};" aria-label="${escapeHtml(observation.intensityLabel)}">${escapeHtml(observation.intensityShort)}</strong>
          <span class="earthquake-observation-prefecture">${escapeHtml(observation.prefecture || "--")}</span>
          <span class="earthquake-observation-name">${escapeHtml(observation.name)}</span>
        </div>
      `;
    }).join("")}</div>`
    : `<p class="earthquake-observation-empty">各地の震度情報はありません。</p>`;
  return `
    <section id="${observationsId}" class="earthquake-observations" aria-label="${escapeHtml(title)}">
      <div class="earthquake-observations-heading">
        <div class="earthquake-observations-title-row">
          <h2>${escapeHtml(title)}</h2>
          ${showShareButton ? `
            <button type="button" class="social-share-trigger earthquake-share-button" data-social-share="earthquake" aria-label="地震情報を画像で共有" title="地震情報を画像で共有">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0-11 4 4m-4-4L8 7M5 12v7h14v-7"/></svg>
            </button>
          ` : ""}
        </div>
        ${visibleObservations.length ? `<span>${visibleObservations.length}地点</span>` : ""}
      </div>
      ${body}
    </section>
  `;
}

function buildMobileTsunamiStatusMarkup(earthquake, tsunami, status) {
  const tsunamiState = getEarthquakeTsunamiState(earthquake, tsunami, status);
  const isBadge = ["forecast", "advisory", "warning", "major-warning"].includes(tsunamiState.level);
  const label = isBadge
    ? tsunamiState.level === "forecast" ? "若干の海面変動" : getTsunamiLevelLabel(tsunamiState.level)
    : getEarthquakeTsunamiMetricText(tsunamiState);
  return `<span class="earthquake-tsunami-status${isBadge ? " is-summary-badge" : ""} level-${escapeHtml(tsunamiState.level)}">${escapeHtml(label)}</span>`;
}

function formatEarthquakeEventTime(value) {
  const text = String(value ?? "").trim();
  if (!text || text === "--") return "--";
  return text.endsWith("頃") ? text : `${text}頃`;
}

function getTyphoonDetails(state) {
  if (state.status === "loading") {
    return buildEmptyTyphoonDetails();
  }
  if (state.status === "error") {
    return buildEmptyTyphoonDetails();
  }
  const details = state.data?.details ?? buildEmptyTyphoonDetails();
  return {
    ...details,
    size: normalizeSummaryValue(details.size),
    strength: normalizeSummaryValue(details.strength),
    pressure: normalizeSummaryValue(details.pressure),
    maxWind: normalizeSummaryValue(details.maxWind),
    maxGust: normalizeSummaryValue(details.maxGust),
    direction: normalizeSummaryValue(details.direction),
    speed: normalizeSummaryValue(details.speed),
    position: normalizeSummaryValue(details.position)
  };
}

function formatTyphoonMovement(direction, speed) {
  const normalizedDirection = normalizeSummaryValue(direction);
  const normalizedSpeed = normalizeSummaryValue(speed);
  const hasDirection = normalizedDirection !== "-";
  const hasSpeed = normalizedSpeed !== "-";
  if (hasDirection && hasSpeed) return `${normalizedDirection} ${normalizedSpeed}`;
  if (hasDirection) return normalizedDirection;
  if (hasSpeed) return normalizedSpeed;
  return "-";
}

function buildEmptyTyphoonDetails() {
  return {
    transitionStatus: null,
    size: "-",
    strength: "-",
    pressure: "-",
    maxWind: "-",
    maxGust: "-",
    direction: "-",
    speed: "-",
    position: "-"
  };
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function setPanelTitleVisible(isVisible) {
  const element = document.getElementById("panel-title");
  if (element) element.hidden = !isVisible;
}

function setPanelTimeVisible(isVisible) {
  const element = document.getElementById("panel-time");
  if (element) element.hidden = !isVisible;
}

function cssEscape(value) {
  if (window.CSS?.escape) return window.CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}

function formatWarningTime(value, includeYear = false) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const parts = new Intl.DateTimeFormat("ja-JP", {
    ...(includeYear ? { year: "numeric" } : {}),
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Tokyo"
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value ?? "00";
  const year = includeYear ? `${getPart("year")}/` : "";
  return `${year}${getPart("month")}/${getPart("day")} ${getPart("hour")}:${getPart("minute")}`;
}
