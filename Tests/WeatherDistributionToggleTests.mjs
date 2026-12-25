import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createSegmentDrag, shouldCommitCanceledSegmentDrag } from "../src/ui/segmentedPress.js";
import { createMapMenuDisclosure } from "../src/ui/mapMenuDisclosure.js";
import { mapMenuPose } from "../src/vendor/glisse/menuMotion.js";

const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const panel = fs.readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const toggle = fs.readFileSync(new URL("../src/ui/weatherDistributionToggle.js", import.meta.url), "utf8");
const distribution = fs.readFileSync(new URL("../src/jma/weatherDistribution.js", import.meta.url), "utf8");

assert.match(index, /id="weather-distribution-toggle"/);
assert.match(index, /data-weather-distribution-mode="weather"/);
assert.match(index, /data-weather-distribution-mode="temperature"/);
assert.match(index, /data-weather-distribution-mode="snowfall"/);
assert.match(app, /setupWeatherDistributionToggle/);
assert.match(app, /snowfall-distribution/);
assert.match(distribution, /snowfall:\s*\{\s*element: "s3",\s*label: "降雪量",\s*usesForecastPeriod: true/s);
assert.match(app, /syncWeatherDistributionToggle/);
assert.match(app, /visible: tab\?\.id === "radar" && Boolean\(weatherDistributionMode\)/);
assert.doesNotMatch(panel, /data-weather-distribution-picker/);
assert.match(panel, /const isWeatherDistribution = Boolean\(weatherDistributionMode\);/);
assert.match(panel, /state\.weatherDistribution \?\? state\.data\?\.weatherDistribution/);
assert.match(panel, /\$\{distributionLabel\}の時刻を選択/);
assert.match(panel, /timeLabelPrefix = isWeatherDistribution\s*\?\s*"対象時刻"/);
assert.match(panel, /weatherDistributionMode === "weather"[\s\S]*?\["雨または雪", "", "#[0-9a-f]{6}"\]/);
assert.match(panel, /renderWeatherTimeTimeline\([\s\S]*?\{ compact: true \}/);
assert.doesNotMatch(panel, />気温分布<\/button>/);
assert.match(toggle, /data-weather-distribution-mode/);

assert.match(toggle, /pointerdown/);
assert.match(toggle, /if \(!root \|\| !toggle \|\| !choices\) return null;/);

console.log("Weather distribution dock and map picker: OK");

// Exercise the actual delegated slider and overlay handlers together.
class Node {
  constructor(kind, parent = null) {
    this.kind = kind; this.parent = parent; this.dataset = {}; this.attributes = new Map(); this.listeners = new Map();
    this.style = { setProperty() {} }; this.disabled = false;
    const classes = new Set();
    this.classList = { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name),
      toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } };
  }
  addEventListener(name, fn, capture) { const list = this.listeners.get(name) ?? []; list.push({ fn, capture: capture === true }); this.listeners.set(name, list); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  closest(selector) {
    if (this.kind === "button" && (selector === "button" || selector === ".mobile-dock-segmented button"
      || selector === "[data-radar-overlay]" && this.dataset.radarOverlay)) return this;
    if (this.kind === "segment" && selector === ".mobile-dock-segmented") return this;
    return this.parent?.closest(selector) ?? null;
  }
  contains(node) { return node === this || Boolean(node.parent && this.contains(node.parent)); }
  querySelectorAll() { return this.buttons ?? []; }
  getBoundingClientRect() { return { left: this.offsetLeft, width: this.offsetWidth }; }
  hasPointerCapture() { return false; }
  setPointerCapture() {}
  click() { if (!this.disabled) (this.parent.parent ?? this.parent).emit("click", { target: this, isTrusted: false }); }
  emit(name, properties) {
    const event = { type: name, pointerId: 1, pointerType: "touch", button: 0, isTrusted: true,
      preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { this.stopped = true; }, ...properties };
    for (const capture of [true, false]) for (const listener of this.listeners.get(name) ?? []) {
      if (listener.capture === capture && !event.stopped) listener.fn(event);
    }
  }
}

const commonChoices = index.match(/<section id="map-layer-toggle"[\s\S]*?<\/section>/)?.[0];
assert.match(commonChoices, /role="switch" aria-checked="false" data-satellite-layer="radar" hidden/);
assert.match(commonChoices, /role="switch" aria-checked="false" data-satellite-layer="weather-chart" hidden/);
const commonLayers = new Node("root");
const commonToggle = new Node("button");
const commonLayerChoices = new Node("choices");
const satelliteChoices = ["radar", "weather-chart"].map(layer => {
  const choice = new Node("button");
  choice.dataset.satelliteLayer = layer;
  choice.setAttribute("role", "switch");
  return choice;
});
commonLayerChoices.buttons = satelliteChoices;
const layerElements = {
  "map-layer-toggle": commonLayers,
  "map-layer-toggle-button": commonToggle,
  "map-layer-toggle-choices": commonLayerChoices
};
const overlayChanges = [];
const layersContext = vm.createContext({
  createMapMenuDisclosure,
  document: { getElementById: id => layerElements[id] },
  window: { setTimeout: () => 1, clearTimeout() {} }
});
vm.runInContext(toggle.replace(/^import .*\r?\n/gm, "").replace(/^export /gm, ""), layersContext);
layersContext.setupCommonLayerToggle({ onSatelliteLayerChange: id => overlayChanges.push(id) });
assert.equal(commonLayerChoices.hidden, true);
layersContext.syncCommonLayerToggle({ visible: true, satellite: { enabled: true, radarOverlayEnabled: true } });
assert.deepEqual(satelliteChoices.map(choice => choice.hidden), [false, false]);
assert.deepEqual(satelliteChoices.map(choice => choice.getAttribute("aria-checked")), ["true", "false"]);
assert.ok(satelliteChoices.every(choice => !choice.hasAttribute("aria-pressed")));
commonToggle.emit("click", {});
assert.equal(commonToggle.getAttribute("aria-expanded"), "true");
layersContext.closeMapLayerToggles();
assert.equal(commonToggle.getAttribute("aria-expanded"), "false");
assert.equal(commonLayerChoices.hidden, true, "switching tabs closes the menu without waiting for an animation");
assert.equal(commonLayerChoices.inert, true);
assert.equal(satelliteChoices[0].getAttribute("aria-checked"), "true", "closing the menu preserves enabled layers");
commonToggle.emit("click", {});
assert.equal(commonLayerChoices.hidden, false);
satelliteChoices[1].emit("click", {});
assert.deepEqual(overlayChanges, ["weather-chart"]);
assert.equal(commonLayerChoices.hidden, false, "changing an overlay keeps the menu open");
layersContext.syncCommonLayerToggle({ visible: true, satellite: { enabled: false, radarOverlayEnabled: true } });
assert.deepEqual(satelliteChoices.map(choice => choice.hidden), [true, true]);
assert.equal(commonLayers.hidden, false, "Other map layers remain accessible outside satellite mode");
layersContext.syncCommonLayerToggle({ visible: false });
assert.equal(commonLayers.hidden, true);
assert.equal(commonLayerChoices.hidden, true);

const distributionLayers = new Node("root");
const distributionLayerToggle = new Node("button", distributionLayers);
const distributionLayerChoices = new Node("choices", distributionLayers);
distributionLayerChoices.buttons = ["weather", "temperature", "snowfall"].map(mode => {
  const choice = new Node("button", distributionLayerChoices);
  choice.dataset.weatherDistributionMode = mode;
  return choice;
});
layerElements["weather-distribution-toggle"] = distributionLayers;
layerElements["weather-distribution-toggle-button"] = distributionLayerToggle;
layerElements["weather-distribution-toggle-choices"] = distributionLayerChoices;
const distributionChanges = [];
layersContext.setupWeatherDistributionToggle({ onChange: mode => distributionChanges.push(mode) });
layersContext.syncWeatherDistributionToggle({ visible: true, activeMode: "weather" });
assert.equal(distributionLayerChoices.hidden, true, "showing the weather distribution keeps its choices closed");
distributionLayerToggle.emit("click", {});
assert.equal(distributionLayerChoices.hidden, false, "the map's layer button opens the choices");
distributionLayerChoices.buttons[1].emit("click", {});
assert.deepEqual(distributionChanges, ["temperature"]);

const earthquakeChoices = [...index.matchAll(/<button\b[^>]*data-earthquake-(map-layer|distribution-presentation)="([^"]+)"[^>]*>/g)];
assert.equal(earthquakeChoices.length, 6);
assert.ok(earthquakeChoices.every(([markup]) => markup.includes('role="switch"') && markup.includes('aria-checked="false"')));
const earthquakeLayers = new Node("root");
const earthquakeLayerChoices = new Node("choices");
earthquakeLayerChoices.buttons = earthquakeChoices.map(([, type, key]) => {
  const choice = new Node("button");
  choice.dataset[type === "map-layer" ? "earthquakeMapLayer" : "earthquakeDistributionPresentation"] = key;
  choice.setAttribute("role", "switch");
  return choice;
});
layerElements["earthquake-layer-toggle"] = earthquakeLayers;
layerElements["earthquake-layer-toggle-button"] = new Node("button");
layerElements["earthquake-layer-toggle-choices"] = earthquakeLayerChoices;
const earthquakeChanges = [];
layersContext.setupEarthquakeLayerToggle({
  onLayerChange: (...args) => earthquakeChanges.push(args),
  onPresentationChange: mode => earthquakeChanges.push(mode)
});
const activeFault = earthquakeLayerChoices.buttons.find(choice => choice.dataset.earthquakeMapLayer === "activeFault");
const presentation = earthquakeLayerChoices.buttons.find(choice => choice.dataset.earthquakeDistributionPresentation);
layersContext.syncEarthquakeLayerToggle({ visible: true, layers: { activeFault: true } });
assert.equal(activeFault.getAttribute("aria-checked"), "true");
assert.equal(presentation.getAttribute("aria-checked"), "false");
activeFault.emit("click", {});
presentation.emit("click", {});
layersContext.syncEarthquakeLayerToggle({ visible: true, presentation3d: true });
activeFault.emit("click", {});
presentation.emit("click", {});
assert.deepEqual(earthquakeChanges, [["activeFault", false], "3d", ["activeFault", true], "flat"]);

const trigger = { width: 44, height: 44 };
const card = { width: 236, height: 186, radius: 14 };
for (const trailing of [false, true]) {
  const start = mapMenuPose(0, trigger, card, trailing, false);
  assert.deepEqual([start.left, start.top, start.width, start.height], [trailing ? 192 : 0, 142, 44, 44]);
  const lifted = mapMenuPose(0.2, trigger, card, trailing, false);
  assert.ok(lifted.width < trigger.width && lifted.lean !== 0);
  const end = mapMenuPose(1, trigger, card, trailing, false);
  assert.deepEqual([end.left, end.top, end.width, end.height], [0, 0, 236, 186]);
  assert.equal(end.contentOpacity, 1);
  const downwardStart = mapMenuPose(0, trigger, card, trailing, true, true);
  const downwardEnd = mapMenuPose(1, trigger, card, trailing, true, true);
  assert.deepEqual([downwardStart.left, downwardStart.top, downwardStart.width, downwardStart.height],
    [trailing ? 192 : 0, 0, 44, 44]);
  assert.equal(downwardStart.glyphTransform, "translate(0px, 0px) rotate(0deg) scale(1)");
  assert.deepEqual([downwardEnd.left, downwardEnd.top, downwardEnd.width, downwardEnd.height], [0, 0, 236, 186]);
}

function sliderFixture(selected = "weather-distribution", inDetailPanel = false) {
  const dock = new Node("root"), doc = new Node("document"), win = new Node("window");
  const segment = new Node("segment", inDetailPanel ? null : dock);
  const root = inDetailPanel ? segment : dock;
  const frames = new Map(); let sequence = 0;
  const changed = [];
  win.requestAnimationFrame = fn => { frames.set(++sequence, fn); return sequence; };
  win.cancelAnimationFrame = id => frames.delete(id);
  segment.buttons = ["radar", "weather-distribution", "weather-chart", "satellite", "lightning"].map((mode, index) => {
    const button = new Node("button", segment); button.offsetLeft = index * 100; button.offsetWidth = 100;
    button.dataset.radarOverlay = mode;
    button.disabled = mode === selected;
    button.setAttribute("aria-pressed", String(button.disabled)); button.classList.toggle("active", button.disabled);
    return button;
  });
  doc.getElementById = id => id === (inDetailPanel ? "radar-overlay-tabs" : "mobile-context-dock") ? root : null;
  const ctx = vm.createContext({ Element: Node, window: win, document: doc,
    createSegmentDrag, shouldCommitCanceledSegmentDrag,
    setupSatellitePressSlide() {},
    syncMobileDockSegmentIndicators() {}, syncMobileDockSegmentIndicator() {},
    isSegmentButtonActive: button => button.classList.contains("active") });
  vm.runInContext(panel.slice(panel.indexOf("function setupSegmentedControls(root)"), panel.indexOf("export function setupMobileDockSegmentedControls")), ctx);
  vm.runInContext(panel.slice(panel.indexOf("export function setupRadarOverlayToggle("), panel.indexOf("export function setupWeatherChartControls(")).replace("export function", "function"), ctx);
  if (!inDetailPanel) ctx.setupSegmentedControls(root);
  ctx.setupRadarOverlayToggle({ onChange: mode => changed.push(mode) });
  const send = (name, x, source = segment.buttons[1]) => root.emit(name, { target: source, clientX: x });
  return { buttons: segment.buttons, segment, changed, send };
}
for (const [x, mode] of [[50, "radar"], [250, "weather-chart"], [350, "satellite"], [450, "lightning"]]) {
  const f = sliderFixture(); f.send("pointerdown", 150); f.send("pointermove", x); f.send("pointerup", x);
  f.send("click", x);
  assert.deepEqual(f.changed, [mode], `slide from distribution to ${mode} commits once`);
}
const entry = sliderFixture("radar");
entry.send("pointerdown", 150); entry.send("pointerup", 150); entry.send("click", 150);
assert.deepEqual(entry.changed, ["weather-distribution"], "a tap switches from rain radar once");
const detail = sliderFixture("radar", true);
detail.send("pointerdown", 150); detail.send("pointermove", 450); detail.send("pointerup", 450); detail.send("click", 450);
assert.deepEqual(detail.changed, ["lightning"], "the detail panel uses the same drag and overlay selection handler");
const tap = sliderFixture();
tap.send("pointerdown", 150, tap.segment); tap.send("pointerup", 150, tap.segment); tap.send("click", 150, tap.segment);
assert.deepEqual(tap.changed, [], "tapping the selected distribution leaves the current overlay alone");
const returned = sliderFixture(); returned.send("pointerdown", 150); returned.send("pointermove", 350); returned.send("pointerup", 150); returned.send("click", 150);
assert.equal(returned.changed.length, 0);
const cancelled = sliderFixture(); cancelled.send("pointerdown", 150); cancelled.send("pointermove", 350); cancelled.send("pointercancel", 350);
assert.equal(cancelled.changed.length, 0);
assert.equal(cancelled.buttons[1].getAttribute("aria-pressed"), "true");
const offCenter = sliderFixture(); offCenter.send("pointerdown", 195); offCenter.send("pointermove", 220); offCenter.send("pointerup", 220);
assert.equal(offCenter.changed.length, 0, "release should follow the indicator centre, not the edge of the finger grab");
const unavailable = sliderFixture(); unavailable.buttons[3].disabled = true;
unavailable.send("pointerdown", 150); unavailable.send("pointermove", 350); unavailable.send("pointerup", 350);
assert.equal(unavailable.changed.length, 0);
assert.equal(unavailable.buttons[1].getAttribute("aria-pressed"), "true", "releasing over an unavailable option restores the selected state");
console.log("Distribution gestures: all destinations, selected tap, compatibility click, return and cancellation passed");
