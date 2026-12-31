import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { JAPAN_FOCUS_BOUNDS, buildEarthquakeFocusCoordinates, buildTsunamiFocusCoordinates } from "../src/app/focusCoordinates.js";
import { isDistantEarthquakeReport } from "../src/earthquakeFormat.js";
import { CUSTOMIZATION_DEFAULTS, CUSTOMIZATION_KEY, LAST_TAB_KEY, LAST_VIEW_KEY, normalizeCustomization,
  normalizeMapView, loadCustomization, saveCustomization, resolveStartup, cameraDuration } from "../src/preferences/customization.js";
import { scaleStyleValue, createMapInformationController } from "../src/map/mapInformation.js";
import { customizationSettingsMarkup, setupCustomizationSettings } from "../src/ui/customizationSettings.js";
import { SETTINGS_CATEGORIES } from "../src/ui/settingsNavigation.js";

const values = new Map();
const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
assert.deepEqual(loadCustomization(storage), CUSTOMIZATION_DEFAULTS);
assert.equal(loadCustomization(storage).startup.photoMode, "random");
assert.equal(loadCustomization(storage).startup.photoDuration, "untilReady");
assert.equal(normalizeCustomization({ startup: { photoMode: "seasonal" } }).startup.photoMode, "seasonal");
assert.equal(normalizeCustomization({ startup: { photoMode: "unknown" } }).startup.photoMode, "random");
assert.equal(normalizeCustomization({ startup: { photoDuration: "untilReady" } }).startup.photoDuration, "untilReady");
assert.equal(normalizeCustomization({ startup: { photoDuration: "unknown" } }).startup.photoDuration, "untilReady");
assert.equal(normalizeCustomization({ appearance: {} }).appearance.glassEffects, true);
assert.equal(saveCustomization({ appearance: { glassEffects: false } }, storage).appearance.glassEffects, false);
assert.equal(loadCustomization(storage).appearance.glassEffects, false);
values.set(CUSTOMIZATION_KEY, "broken json");
assert.deepEqual(loadCustomization(storage), CUSTOMIZATION_DEFAULTS);
const invalid = normalizeCustomization({ startup: null, controls: { earthquakeFocus: "false", earthquakeZoom: Infinity },
  information: { markerScale: -4 }, menu: { hidden: ["settings-button", "x", "x", "<invalid>"] } });
assert.equal(invalid.controls.earthquakeFocus, true);
assert.equal(invalid.controls.tsunamiTilt, true);
const tiltValues = new Map();
const tiltStorage = { getItem: key => tiltValues.get(key), setItem: (key, value) => tiltValues.set(key, value) };
assert.equal(saveCustomization({ controls: { tsunamiTilt: false } }, tiltStorage).controls.tsunamiTilt, false);
assert.equal(loadCustomization(tiltStorage).controls.tsunamiTilt, false);
assert.equal(normalizeCustomization({ controls: { earthquakeFocus: false } }).controls.tsunamiFocus, true);
assert.equal(invalid.information.markerScale, 1);
assert.deepEqual(invalid.menu.hidden, ["x"]);
assert.equal(normalizeMapView({ center: [135, null], zoom: 7 }), null);
assert.equal(normalizeMapView({ center: [135, 90], zoom: 7 }), null);
const view = { center: [138, 36], zoom: 7.5, bearing: 20, pitch: 0 };
const preferences = saveCustomization({ ...CUSTOMIZATION_DEFAULTS, startup: { tab: "amedas", viewport: "saved", savedView: view } }, storage);
assert.deepEqual(loadCustomization(storage), preferences);
assert.deepEqual(resolveStartup(preferences, null, storage), { initialTab: "amedas", initialView: view });
assert.equal(resolveStartup(preferences, "earthquake", storage).initialTab, "earthquake", "deep links take priority");
values.set(LAST_TAB_KEY, JSON.stringify("typhoon")); values.set(LAST_VIEW_KEY, JSON.stringify(view));
assert.deepEqual(resolveStartup({ startup: { tab: "previous", viewport: "previous" } }, null, storage), { initialTab: "typhoon", initialView: view });
const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } };
assert.doesNotThrow(() => saveCustomization(preferences, blocked));
assert.equal(resolveStartup({ startup: { tab: "previous", viewport: "previous" } }, null, blocked).initialTab, "radar");
assert.deepEqual(resolveStartup(null, "unknown", storage), { initialTab: "radar", initialView: null });
assert.equal(cameraDuration("instant"), 0);
assert.equal(cameraDuration("slow", 850, true), 0, "system reduced motion always wins");
assert.equal(cameraDuration("fast", 320), 160);

const appSource = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
assert.match(appSource, /function startLocationWatchOnLaunch\(\)[\s\S]*?setBusy: false, flyTo: false/);
assert.match(appSource, /function locateCurrentPosition\(\)[\s\S]*?announceLoading: true, setBusy: true/);
const focusCalls = [];
const focus = vm.createContext({ TSUNAMI_DEFAULT_PITCH: 30, customization: normalizeCustomization({ controls: { earthquakeFocus: false } }),
  latestDataByTab: { earthquake: { earthquakes: [{ id: "sample", coordinates: [140, 35], intensityStations: [{ coordinates: [141, 36] }] }] } },
  activeEarthquakeId: "sample", buildEarthquakeFocusCoordinates, isDistantEarthquakeReport,
  weatherMap: { fitToCoordinates: (points, options) => focusCalls.push({ points, options }), flyToLocation: () => assert.fail("unexpected single-point focus") } });
vm.runInContext(appSource.slice(appSource.indexOf("  function focusSelectedEarthquake()"), appSource.indexOf("  function scheduleTabAutoFocus(")), focus);
focus.focusSelectedEarthquake();
assert.equal(focusCalls.length, 0, "disabled automatic focus must preserve the camera");
focus.customization = normalizeCustomization({ controls: { earthquakeZoom: 9 } });
focus.focusSelectedEarthquake();
assert.equal(focusCalls[0].options.maxZoom, 9);
assert.equal(focusCalls[0].points.length, 2, "zoom preferences still retain actual observations");
assert.equal(focusCalls[0].options.allowWorldZoom, false);
focus.latestDataByTab.earthquake.earthquakes[0] = { id: "sample", issueType: "Foreign", coordinates: [-172, 51] };
focus.focusSelectedEarthquake();
assert.equal(focusCalls[1].options.allowWorldZoom, true, "Distant reports can fit below the domestic zoom floor");
assert.equal(focusCalls[1].options.followViewport, true, "The fit follows changes to the visible map space");
assert.deepEqual(focusCalls[1].points.at(-1), [188, 51]);

const coast = { areas: [{ level: "warning" }], mapFeatures: [
  { properties: { tsunamiLevel: "warning" }, geometry: { type: "LineString", coordinates: [[140, 36], [141, 37]] } },
  { properties: { tsunamiLevel: "forecast" }, geometry: { type: "MultiLineString", coordinates: [[[142, 38], [143, 39]]] } },
  { properties: { tsunamiLevel: "none" }, geometry: { type: "LineString", coordinates: [[127, 26], [128, 27]] } },
  { properties: { tsunamiPoint: true }, geometry: { type: "Point", coordinates: [145, 38] } }
] };
const coastBounds = [[140, 36], [141, 37], [142, 38], [143, 39]];
assert.deepEqual(buildTsunamiFocusCoordinates(coast), coastBounds);
const tsunamiWithOrigin = { ...coast, earthquakes: [
  { coordinates: [137.2533, 37.495] }, { coordinates: [NaN, 35] }
] };
assert.deepEqual(buildTsunamiFocusCoordinates(tsunamiWithOrigin), [...coastBounds, [137.2533, 37.495]]);
assert.deepEqual(buildTsunamiFocusCoordinates({ ...tsunamiWithOrigin, isDistant: true }), coastBounds);
assert.deepEqual(buildTsunamiFocusCoordinates({ ...tsunamiWithOrigin, eventId: "remote" },
  [{ eventId: "remote", issueType: "Foreign" }]), coastBounds);
assert.deepEqual(buildTsunamiFocusCoordinates({ ...tsunamiWithOrigin, eventId: "local" },
  [{ eventId: "other", issueType: "Foreign" }]), [...coastBounds, [137.2533, 37.495]]);
assert.deepEqual(buildTsunamiFocusCoordinates({ ...coast, earthquakes: [{ coordinates: [-72, -35] }] }), coastBounds,
  "a far-away source without classification must not expand the coast view");
assert.deepEqual(buildTsunamiFocusCoordinates({ ...tsunamiWithOrigin, mapFeatures: [] }), [],
  "wait for the affected coast before focusing");
focus.activeTab = "earthquake";
focus.earthquakeContentMode = "earthquake";
focus.earthquakeSummaryPage = "tsunami";
focus.getDisplayedEewEvents = () => [];
focus.buildTsunamiFocusCoordinates = buildTsunamiFocusCoordinates;
focus.JAPAN_FOCUS_BOUNDS = JAPAN_FOCUS_BOUNDS;
vm.runInContext(appSource.slice(appSource.indexOf("  function isTsunamiSummaryActive("),
  appSource.indexOf("  function renderLeftPanelState(")), focus);
focusCalls.length = 0;
focus.tsunamiCoastFocusPending = focus.shouldAutoFocusTsunamiCoast();
assert.equal(focus.tsunamiCoastFocusPending, true);
focus.focusPendingTsunamiCoast({ tsunami: { ...coast, mapFeatures: [] } });
assert.equal(focus.tsunamiCoastFocusPending, true, "wait for the coastline geometry");
assert.equal(focusCalls.length, 0);
focus.focusPendingTsunamiCoast({ tsunami: coast });
assert.equal(focus.tsunamiCoastFocusPending, false);
assert.deepEqual(focusCalls[0].points, coastBounds);
assert.equal(focusCalls[0].options.followViewport, true);
focus.tsunamiCoastFocusPending = true;
focus.focusPendingTsunamiCoast({ tsunami: tsunamiWithOrigin });
assert.deepEqual(focusCalls[1].points, [...coastBounds, [137.2533, 37.495]]);
focus.tsunamiCoastFocusPending = focus.shouldAutoFocusTsunamiCoast();
focus.focusPendingTsunamiCoast({ tsunamiStatus: "not-reported" });
assert.equal(focus.tsunamiCoastFocusPending, false);
assert.deepEqual(focusCalls[2].points, JAPAN_FOCUS_BOUNDS, "no bulletin shows all of Japan");
assert.equal(focusCalls[2].options.followViewport, true);
focus.tsunamiCoastFocusPending = true;
focus.focusPendingTsunamiCoast({ tsunami: { highestLevel: "none", isCancellation: true } });
assert.deepEqual(focusCalls[3].points, JAPAN_FOCUS_BOUNDS, "cancellation returns to Japan overview");
focus.tsunamiCoastFocusPending = true;
focus.focusPendingTsunamiCoast({ tsunamiStatus: "loading" });
assert.equal(focus.tsunamiCoastFocusPending, true, "wait while the bulletin is loading");
focus.customization = normalizeCustomization({ controls: { tsunamiFocus: false } });
assert.equal(focus.shouldAutoFocusTsunamiCoast(), false);
focus.focusPendingTsunamiCoast({ tsunami: coast });
assert.equal(focusCalls.length, 4);

const expression = ["interpolate", ["linear"], ["zoom"], 4, 0.5, 8, 1];
assert.deepEqual(scaleStyleValue(expression, 0.5), ["interpolate", ["linear"], ["zoom"], 4, 0.25, 8, 0.5]);
assert.equal(expression[4], 0.5, "scaling must not mutate shared styles");
const paint = new Map([["japan-prefecture-line:line-opacity", expression], ["world-country-line:line-opacity", 0.4]]);
const layout = new Map();
const map = { getLayer: () => true, getPaintProperty: (id, name) => paint.get(`${id}:${name}`),
  setPaintProperty: (id, name, value) => paint.set(`${id}:${name}`, value),
  setLayoutProperty: (id, name, value) => layout.set(`${id}:${name}`, value) };
const controller = createMapInformationController();
const information = { ...CUSTOMIZATION_DEFAULTS.information, boundaries: false, boundaryOpacity: 0.45, markerScale: 1.2 };
controller.apply(map, information, "amedas", expression);
controller.apply(map, information, "amedas", expression);
assert.equal(paint.get("world-country-line:line-opacity"), 0.4 * 0.45, "repeated application must not compound opacity");
assert.equal(layout.get("jma-municipality-line:visibility"), "none");
assert.equal(layout.get("sample-amedas-value:icon-size"), 1.2);
controller.apply(map, CUSTOMIZATION_DEFAULTS.information, "earthquake", 0.95);
assert.equal(layout.get("jma-municipality-line:visibility"), "visible");
assert.equal(paint.get("world-country-line:line-opacity"), 0.4);
assert.equal(paint.get("japan-prefecture-line:line-opacity"), 0.95, "terrain baseline is preserved");
assert.equal(layout.get("sample-label:text-size")[4], 10, "AMeDAS size does not affect other modes");

const groups = [...customizationSettingsMarkup().matchAll(/<section\s+class="(settings-group(?: [^"]+)?)"([^>]*)>/g)];
assert.equal(groups.length, 4);
assert.match(customizationSettingsMarkup(), /data-customization-key="photoMode"/);
assert.match(customizationSettingsMarkup(), /data-customization-key="photoDuration"/);
for (const [, classes, attributes] of groups) {
  const categories = SETTINGS_CATEGORIES.filter(category => category.selector.split(", ").some(selector =>
    selector.startsWith(".") ? classes.split(" ").includes(selector.slice(1)) : attributes.includes('data-settings-section="support"')));
  assert.equal(categories.length, 1, `${classes} must have one settings category`);
}
console.log("Customization: validated storage, startup precedence, camera motion, idempotent map styles and settings coverage passed");

// The app renders the persisted boolean as the ARIA state used by the thumb.
let uiState = normalizeCustomization();
const attributes = new Map(), listeners = new Map();
const button = { dataset: { customizationGroup: "controls", customizationToggle: "tsunamiFocus" },
  setAttribute: (name, value) => attributes.set(name, value), hasAttribute: () => false };
const modal = { querySelector: selector => selector.startsWith(".settings-theme-group") ? { insertAdjacentHTML() {} } : {},
  querySelectorAll: selector => selector === "[data-customization-toggle]" ? [button] : [],
  addEventListener: (name, listener) => listeners.set(name, listener) };
const previousDocument = globalThis.document;
try {
  globalThis.document = { querySelectorAll: () => [] };
  const ui = setupCustomizationSettings(modal, { getState: () => ({ customization: uiState }),
    onChange: (group, patch) => { uiState = saveCustomization({ ...uiState, [group]: { ...uiState[group], ...patch } }, storage); } });
  ui.render();
  assert.equal(attributes.get("aria-checked"), "true");
  listeners.get("click")({ target: { closest: () => button } });
  assert.equal(uiState.controls.tsunamiFocus, false);
  assert.equal(attributes.get("aria-checked"), "false");
  uiState = loadCustomization(storage); ui.render();
  assert.equal(attributes.get("aria-checked"), "false", "restored switches must reflect their saved state");
  listeners.get("click")({ target: { closest: () => button } });
  assert.equal(uiState.controls.tsunamiFocus, true);
  assert.equal(attributes.get("aria-checked"), "true");
} finally { globalThis.document = previousDocument; }
console.log("Customization switches: actual click handler, persisted boolean, ARIA and thumb styling passed");
