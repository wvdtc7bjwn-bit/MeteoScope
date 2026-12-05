import { createMapMenuDisclosure } from "./mapMenuDisclosure.js";

const layerToggleControllers = new Map();

let updateWeatherDistributionToggle = () => {};
let toggleWeatherDistributionToggle = () => {};
let updateEarthquakeLayerToggle = () => {};
let updateCommonLayerToggle = () => {};

function setupLayerChoiceToggle({
  key,
  rootId,
  toggleId,
  choicesId,
  choiceSelector,
  dockPickerSelector = "",
  closedLabel,
  openLabel,
  onChoice
}) {
  const existing = layerToggleControllers.get(key);
  if (existing) return existing;

  const root = document.getElementById(rootId);
  const toggle = document.getElementById(toggleId);
  const choices = document.getElementById(choicesId);
  if (!root || !toggle || !choices) return null;

  const choiceButtons = [...choices.querySelectorAll(choiceSelector)];

  const syncDockPickerState = (open) => {
    if (!dockPickerSelector) return;
    document.querySelector(dockPickerSelector)?.setAttribute("aria-expanded", String(open));
  };

  const disclosure = createMapMenuDisclosure(root, toggle, choices, {
    closedLabel,
    openLabel,
    relatedTrigger: dockPickerSelector,
    trailing: true,
    onChange: syncDockPickerState
  });
  choiceButtons.forEach((choice) => {
    choice.addEventListener("pointerdown", (event) => event.stopPropagation());
    choice.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onChoice?.(choice);
    });
  });

  const controller = {
    close: disclosure.close,
    toggle: disclosure.toggle,
    update: ({ visible = false, isSelected = () => false, isAvailable } = {}) => {
      root.hidden = !visible;
      if (!visible && !choices.hidden) controller.close();
      choiceButtons.forEach((choice) => {
        if (isAvailable) choice.hidden = !isAvailable(choice);
        const selected = Boolean(isSelected(choice));
        choice.classList.toggle("active", selected);
        const stateAttribute = choice.getAttribute("role") === "switch" ? "aria-checked" : "aria-pressed";
        choice.setAttribute(stateAttribute, String(selected));
      });
      syncDockPickerState(disclosure.open);
    }
  };
  layerToggleControllers.set(key, controller);
  return controller;
}

export function closeMapLayerToggles() {
  for (const controller of layerToggleControllers.values()) controller.close();
}

export function setupWeatherDistributionToggle({ onChange }) {
  const controller = setupLayerChoiceToggle({
    key: "weather-distribution",
    rootId: "weather-distribution-toggle",
    toggleId: "weather-distribution-toggle-button",
    choicesId: "weather-distribution-toggle-choices",
    choiceSelector: "[data-weather-distribution-mode]",
    dockPickerSelector: "[data-weather-distribution-picker]",
    closedLabel: "天気分布予報の種類を選択",
    openLabel: "天気分布予報の種類を閉じる",
    onChoice: (choice) => {
      if (choice.getAttribute("aria-pressed") !== "true") onChange?.(choice.dataset.weatherDistributionMode);
    }
  });
  if (!controller) return;
  updateWeatherDistributionToggle = ({ visible = false, activeMode = null } = {}) => controller.update({
    visible,
    isSelected: (choice) => choice.dataset.weatherDistributionMode === activeMode
  });
  toggleWeatherDistributionToggle = controller.toggle;
}

export function syncWeatherDistributionToggle(options) {
  updateWeatherDistributionToggle(options);
}

export function toggleWeatherDistributionPicker() {
  toggleWeatherDistributionToggle();
}

export function setupEarthquakeLayerToggle({
  onLayerChange,
  onPresentationChange,
  onPlateSourceChange,
  onEewTestChange,
  localEewTestEnabled = false
}) {
  const root = document.getElementById("earthquake-layer-toggle");
  const sourceSelect = document.getElementById("earthquake-plate-source");
  const localEewTestControls = document.getElementById("local-eew-test-controls");
  const localEewTestSelect = document.getElementById("local-eew-test-scenario");
  sourceSelect?.addEventListener("change", () => onPlateSourceChange?.(sourceSelect.value));
  root?.classList.toggle("has-local-eew-test", localEewTestEnabled);
  if (localEewTestControls) localEewTestControls.hidden = !localEewTestEnabled;
  localEewTestSelect?.addEventListener("change", () => {
    if (!localEewTestEnabled) return;
    onEewTestChange?.(localEewTestSelect.value);
  });
  const controller = setupLayerChoiceToggle({
    key: "earthquake-layer",
    rootId: "earthquake-layer-toggle",
    toggleId: "earthquake-layer-toggle-button",
    choicesId: "earthquake-layer-toggle-choices",
    choiceSelector: "[data-earthquake-map-layer], [data-earthquake-distribution-presentation]",
    closedLabel: "地震地図のレイヤーを選択",
    openLabel: "地震地図のレイヤーを閉じる",
    onChoice: (choice) => {
      const enabled = choice.getAttribute("aria-checked") === "true";
      if (choice.dataset.earthquakeMapLayer) {
        onLayerChange?.(choice.dataset.earthquakeMapLayer, !enabled);
      } else if (choice.dataset.earthquakeDistributionPresentation) {
        onPresentationChange?.(enabled ? "flat" : "3d");
      }
    }
  });
  if (!controller) return;
  const tsunamiChoice = root?.querySelector?.('[data-earthquake-map-layer="tsunamiInundation"]');
  const estimatedIntensityChoice = root?.querySelector?.('[data-earthquake-map-layer="estimatedIntensity"]');
  updateEarthquakeLayerToggle = ({ visible = false, layers = {}, presentation3d = false, plateSource = "slab2", tsunamiInundationAvailable = false, estimatedIntensityAvailable = false } = {}) => {
    if (sourceSelect) sourceSelect.value = plateSource;
    if (tsunamiChoice) tsunamiChoice.hidden = !tsunamiInundationAvailable;
    if (estimatedIntensityChoice) estimatedIntensityChoice.hidden = !estimatedIntensityAvailable;
    controller.update({
      visible,
      isSelected: (choice) => choice.dataset.earthquakeMapLayer
        ? layers[choice.dataset.earthquakeMapLayer] === true
        : choice.dataset.earthquakeDistributionPresentation === "3d" && presentation3d
    });
  };
}

export function syncEarthquakeLayerToggle(options) {
  updateEarthquakeLayerToggle(options);
}

export function setupCommonLayerToggle({ onSatelliteLayerChange }) {
  const controller = setupLayerChoiceToggle({
    key: "common-layer",
    rootId: "map-layer-toggle",
    toggleId: "map-layer-toggle-button",
    choicesId: "map-layer-toggle-choices",
    choiceSelector: "[data-satellite-layer]",
    closedLabel: "地図のレイヤーを選択",
    openLabel: "地図のレイヤーを閉じる",
    onChoice: (choice) => onSatelliteLayerChange?.(choice.dataset.satelliteLayer)
  });
  if (controller) updateCommonLayerToggle = ({ visible, satellite }) => controller.update({
    visible,
    isAvailable: () => satellite?.enabled,
    isSelected: (choice) => choice.dataset.satelliteLayer === "radar"
      ? satellite?.radarOverlayEnabled
      : satellite?.weatherChartOverlayEnabled
  });
}

export function syncCommonLayerToggle(options) {
  updateCommonLayerToggle(options);
}
