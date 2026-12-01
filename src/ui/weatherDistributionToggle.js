const layerToggleControllers = new Map();

let updateWeatherDistributionToggle = () => {};
let toggleWeatherDistributionToggle = () => {};
let updateSatelliteLayerToggle = () => {};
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
  onChoice,
  syncChoice = () => {}
}) {
  const existing = layerToggleControllers.get(key);
  if (existing) return existing;

  const root = document.getElementById(rootId);
  const toggle = document.getElementById(toggleId);
  const choices = document.getElementById(choicesId);
  if (!root || !toggle || !choices) return null;

  const collapseDurationMs = 220;
  let collapseTimer = 0;
  let isCollapsed = true;
  const choiceButtons = [...choices.querySelectorAll(choiceSelector)];

  const finishCollapse = () => {
    if (!isCollapsed) return;
    choices.hidden = true;
    root.classList.remove("is-collapsing");
  };

  const syncDockPickerState = () => {
    if (!dockPickerSelector) return;
    document.querySelector(dockPickerSelector)?.setAttribute("aria-expanded", String(!isCollapsed));
  };

  const setCollapsed = (collapsed) => {
    window.clearTimeout(collapseTimer);
    isCollapsed = Boolean(collapsed);
    root.classList.toggle("collapsed", isCollapsed);
    root.classList.toggle("is-open", !isCollapsed);
    root.classList.toggle("is-collapsing", isCollapsed);
    toggle.setAttribute("aria-expanded", String(!isCollapsed));
    toggle.setAttribute("aria-label", isCollapsed ? closedLabel : openLabel);
    toggle.title = isCollapsed ? closedLabel : openLabel;
    choices.setAttribute("aria-hidden", String(isCollapsed));
    choices.inert = isCollapsed;
    syncDockPickerState();

    if (isCollapsed) {
      collapseTimer = window.setTimeout(finishCollapse, collapseDurationMs);
    } else {
      choices.hidden = false;
      void root.offsetWidth;
    }
  };

  toggle.addEventListener("click", () => setCollapsed(!isCollapsed));
  choiceButtons.forEach((choice) => {
    choice.addEventListener("pointerdown", (event) => event.stopPropagation());
    choice.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onChoice?.(choice);
    });
  });

  const controller = {
    toggle: () => {
      if (!root.hidden) setCollapsed(!isCollapsed);
    },
    update: ({ visible = false, isSelected = () => false } = {}) => {
      root.hidden = !visible;
      if (!visible) setCollapsed(true);
      choiceButtons.forEach((choice) => {
        const selected = Boolean(isSelected(choice));
        choice.classList.toggle("active", selected);
        choice.setAttribute("aria-pressed", String(selected));
        syncChoice(choice, selected);
      });
      syncDockPickerState();
    }
  };
  layerToggleControllers.set(key, controller);
  setCollapsed(true);
  return controller;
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

export function setupSatelliteLayerToggle({ onChange }) {
  const controller = setupLayerChoiceToggle({
    key: "satellite-layer",
    rootId: "satellite-layer-toggle",
    toggleId: "satellite-layer-toggle-button",
    choicesId: "satellite-layer-toggle-choices",
    choiceSelector: "[data-satellite-layer]",
    closedLabel: "雲画像に重ねるレイヤーを選択",
    openLabel: "雲画像に重ねるレイヤーを閉じる",
    onChoice: (choice) => onChange?.(choice.dataset.satelliteLayer)
  });
  if (!controller) return;
  updateSatelliteLayerToggle = ({ visible = false, weatherChartEnabled = false, radarEnabled = false } = {}) => controller.update({
    visible,
    isSelected: (choice) => (
      choice.dataset.satelliteLayer === "weather-chart"
        ? weatherChartEnabled
        : radarEnabled
    )
  });
}

export function syncSatelliteLayerToggle(options) {
  updateSatelliteLayerToggle(options);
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
      if (choice.dataset.earthquakeMapLayer) {
        onLayerChange?.(choice.dataset.earthquakeMapLayer, choice.dataset.earthquakeLayerVisible === "on");
      } else if (choice.dataset.earthquakeDistributionPresentation) {
        onPresentationChange?.(choice.getAttribute("aria-pressed") === "true" ? "flat" : "3d");
      }
    },
    syncChoice: (choice, selected) => {
      if (choice.dataset.earthquakeMapLayer) choice.dataset.earthquakeLayerVisible = selected ? "off" : "on";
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

export function setupCommonLayerToggle() {
  const controller = setupLayerChoiceToggle({
    key: "common-layer",
    rootId: "map-layer-toggle",
    toggleId: "map-layer-toggle-button",
    choicesId: "map-layer-toggle-choices",
    choiceSelector: "[data-common-layer-choice]",
    closedLabel: "地図のレイヤーを選択",
    openLabel: "地図のレイヤーを閉じる"
  });
  if (controller) updateCommonLayerToggle = (visible) => controller.update({ visible });
}

export function syncCommonLayerToggle(visible) {
  updateCommonLayerToggle(visible);
}
