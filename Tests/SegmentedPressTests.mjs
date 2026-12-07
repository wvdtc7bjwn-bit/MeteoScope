import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSegmentDrag, readSegmentIndicatorOffset, setupSegmentedPressFeedback, waitForSegmentedArrival, SEGMENTED_PRESS_SELECTOR } from "../src/ui/segmentedPress.js";

class Target {
  listeners = new Map();
  addEventListener(name, fn) { const listeners = this.listeners.get(name) ?? []; listeners.push(fn); this.listeners.set(name, listeners); }
  emit(name, event = {}) { for (const fn of this.listeners.get(name) ?? []) fn(event); }
}
function fixture({ disabled = false, active = true, id = "", width = 210, height = 30, tabIndex = 0, slideDuration = "340ms" } = {}) {
  const doc = new Target(), view = new Target(), timers = new Map();
  const frames = new Map();
  let railOffset = 0;
  let selectedTabIndex = 0;
  let now = 0, sequence = 0, observer;
  doc.documentElement = { dataset: {} }; doc.defaultView = view;
  view.performance = { now: () => now };
  view.setTimeout = (fn, delay) => { timers.set(++sequence, { fn, at: now + delay }); return sequence; };
  view.clearTimeout = id => timers.delete(id);
  view.requestAnimationFrame = fn => { frames.set(++sequence, fn); return sequence; };
  view.cancelAnimationFrame = id => frames.delete(id);
  view.getComputedStyle = (element, pseudo) => {
    assert.equal(pseudo, id === "main-tabs" ? "::after" : "::before");
    return { width: `${element.width}px`, height: `${height}px`, left: "0px", translate: `${railOffset}px`,
      getPropertyValue: () => slideDuration };
  };
  view.MutationObserver = class { constructor(fn) { this.fn = fn; observer = this; } observe() {} disconnect() { this.disconnected = true; } };
  const scope = { matches: () => false, querySelectorAll: () => [scope.current] };
  const rootClassList = new Set();
  const tabs = Array.from({ length: 5 }, (_, index) => ({
    classList: { contains: name => name === "active" && index === selectedTabIndex && (index !== tabIndex || active) },
    getAttribute: () => null,
    attributes: new Set(),
    offsetLeft: index * width, offsetWidth: width,
    setAttribute(name) { this.attributes.add(name); },
    removeAttribute(name) { this.attributes.delete(name); }
  }));
  const createRoot = (width) => {
    const styles = new Map();
    return { id, width, attributes: new Map(), isConnected: true, parentElement: scope,
      classList: { contains: name => rootClassList.has(name) },
      style: { setProperty: (name, value) => styles.set(name, value), removeProperty: name => styles.delete(name), getPropertyValue: name => styles.get(name) },
      closest: selector => selector === ".is-switch-changing" ? null : scope, querySelectorAll: () => tabs,
      hasAttribute(name) { return this.attributes.has(name); },
      setAttribute(name, value) { this.attributes.set(name, value); },
      removeAttribute(name) { this.attributes.delete(name); } };
  };
  scope.current = createRoot(width);
  const button = Object.assign(tabs[tabIndex], { disabled,
    closest: selector => selector === "button" ? button : selector === SEGMENTED_PRESS_SELECTOR ? scope.current : null });
  const send = (name, extra = {}) => doc.emit(name, { target: button, pointerType: "touch", button: 0, ...extra });
  setupSegmentedPressFeedback(doc);
  const advance = ms => { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); } };
  return { doc, view, send, advance, scope, timers, rootClassList, tabs, pressed: () => scope.current.attributes.has("data-segmented-press"),
    selectTab(index) { selectedTabIndex = index; },
    finishTravel() { send("animationend", { target: scope.current, animationName: "segmented-travel", pseudoElement: id === "main-tabs" ? "::after" : "::before" }); },
    moveTravelTo(offset) { railOffset = offset; for (const [id, frame] of [...frames]) { frames.delete(id); frame(); } },
    replace(newWidth = width) { const old = scope.current; old.isConnected = false; scope.current = createRoot(newWidth); observer.fn(); return old; } };
}

for (const disabled of [false, true]) {
  const f = fixture({ disabled });
  f.send("pointerdown"); assert.equal(f.pressed(), true, "selected disabled segments also provide feedback");
  f.advance(20); f.send("pointerup");
  assert.equal(f.pressed(), true, "a quick tap must remain visible long enough to inflate");
  f.advance(159); assert.equal(f.pressed(), true);
  f.advance(1); assert.equal(f.pressed(), false);
}
const unavailable = fixture({ disabled: true, active: false }); unavailable.send("pointerdown");
assert.equal(unavailable.pressed(), false, "unavailable options stay inactive");
const scale = element => element.style.getPropertyValue("--segmented-press-axes");
const assertGlisseGrowth = element => {
  const [scaleX, scaleY] = scale(element).split(", ").map(Number);
  assert.ok(Math.abs(element.width * (scaleX - 1) - 24) < 1e-9);
  assert.ok(Math.abs(30 * (scaleY - 1) - 16) < 1e-9);
};
const mainTabs = fixture({ id: "main-tabs", width: 71 });
mainTabs.send("pointerdown", { pointerId: 1, clientX: 50, clientY: 40 });
assert.equal(mainTabs.pressed(), true);
assertGlisseGrowth(mainTabs.scope.current);
const tabAxes = () => scale(mainTabs.scope.current).split(", ").map(Number);
const [tabWidth, tabHeight] = tabAxes();
mainTabs.rootClassList.add("is-dragging");
for (const clientX of [120, -20]) {
  mainTabs.send("pointermove", { pointerId: 1, clientX, clientY: 40 });
  assert.ok(tabAxes()[0] > tabWidth && tabAxes()[1] < tabHeight, "the tab lens stretches for pulls to either side");
}
for (const clientY of [110, -30]) {
  mainTabs.send("pointermove", { pointerId: 1, clientX: 50, clientY });
  assert.ok(tabAxes()[0] < tabWidth && tabAxes()[1] > tabHeight, "the tab lens stretches for pulls up and down");
}
mainTabs.send("pointermove", { pointerId: 1, clientX: 50, clientY: 40 });
assert.deepEqual(tabAxes(), [tabWidth, tabHeight], "returning to the press point removes the stretch");

for (const id of ["main-tabs", ""]) {
  const distantTab = fixture({ id, tabIndex: 4 });
  distantTab.send("pointerdown");
  assert.equal(distantTab.pressed(), false, "distant tabs move before lifting at the destination");
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), true);
  assert.equal(distantTab.scope.current.style.getPropertyValue("--segmented-travel-duration"), id === "main-tabs" ? "490ms" : "454ms");
  const arrival = waitForSegmentedArrival(distantTab.doc);
  assert.ok(arrival instanceof Promise);
  if (id === "main-tabs") {
    assert.equal(distantTab.scope.current.style.getPropertyValue("--segmented-travel-from"), "0px");
    assert.equal(distantTab.scope.current.style.getPropertyValue("--segmented-travel-to"), "var(--tab-indicator-x) 0px");
  }
  distantTab.send("pointerup");
  distantTab.selectTab(4);
  distantTab.advance(0);
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), true, "stretch continues on a quick release");
  distantTab.moveTravelTo(420);
  assert.equal(distantTab.tabs[2].attributes.has("data-tab-travel-highlight"), true, "blue follows the moving marker");
  assert.equal(distantTab.tabs[0].attributes.has("data-tab-travel-highlight"), false);
  const travelStyle = distantTab.scope.current.style;
  const progress = "--segmented-travel-arrival-progress";
  assert.equal(travelStyle.getPropertyValue(progress), undefined, "the marker stays flat midway");
  distantTab.moveTravelTo(808.5);
  assert.equal(travelStyle.getPropertyValue(progress), "0.156", "the arrival lift starts gently at the edge of its range");
  distantTab.moveTravelTo(819);
  assert.equal(travelStyle.getPropertyValue(progress), "0.500", "the marker grows near the destination");
  assert.equal(distantTab.tabs[4].attributes.has("data-tab-travel-highlight"), true);
  distantTab.moveTravelTo(840);
  assert.equal(travelStyle.getPropertyValue(progress), "1.000");
  distantTab.finishTravel();
  assert.ok(waitForSegmentedArrival(distantTab.doc), "map work waits until the marker finishes settling");
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel-settling"), true);
  distantTab.send("animationend", {
    target: distantTab.scope.current, animationName: "segmented-travel-settle", pseudoElement: id === "main-tabs" ? "::after" : "::before"
  });
  await arrival;
  assert.equal(waitForSegmentedArrival(distantTab.doc), undefined, "map work can resume after the marker settles");
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel-settling"), false);
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), false);
  assert.equal(travelStyle.getPropertyValue(progress), undefined);
  assert.equal(distantTab.scope.current.style.getPropertyValue("--segmented-travel-from"), undefined);
  assert.equal(distantTab.scope.current.style.getPropertyValue("--segmented-travel-duration"), undefined);
  assert.equal(distantTab.tabs[4].attributes.has("data-tab-travel-highlight"), false);
  assert.equal(distantTab.pressed(), false, "a released distant tab stays flat on arrival");
  distantTab.selectTab(0);
  distantTab.send("pointerdown");
  distantTab.rootClassList.add("is-dragging");
  distantTab.send("pointermove");
  assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), false);
  assertGlisseGrowth(distantTab.scope.current);

  const heldDistantTab = fixture({ id, tabIndex: 4 });
  heldDistantTab.send("pointerdown");
  heldDistantTab.selectTab(4);
  heldDistantTab.advance(454);
  heldDistantTab.finishTravel();
  assert.equal(heldDistantTab.scope.current.hasAttribute("data-tab-travel-settling"), false, "a held marker continues into the full lift");
  assert.equal(heldDistantTab.scope.current.hasAttribute("data-tab-travel"), false);
  assertGlisseGrowth(heldDistantTab.scope.current);
  heldDistantTab.advance(500);
  assert.equal(heldDistantTab.pressed(), true, "the arrived lens remains lifted while held");
  heldDistantTab.send("pointerup");
  heldDistantTab.advance(0);
  assert.equal(heldDistantTab.pressed(), false, "releasing a held destination clears the lift");
}

const rebuiltTravel = fixture({ tabIndex: 4, width: 66 });
rebuiltTravel.send("pointerdown");
rebuiltTravel.advance(60);
rebuiltTravel.moveTravelTo(66);
rebuiltTravel.send("pointerup");
rebuiltTravel.selectTab(4);
const detachedTravel = rebuiltTravel.replace();
rebuiltTravel.advance(0);
rebuiltTravel.moveTravelTo(264);
assert.equal(detachedTravel.hasAttribute("data-tab-travel"), false);
assert.equal(rebuiltTravel.scope.current.hasAttribute("data-tab-travel"), true);
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-offset"), "-198px");
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-delay"), "-60ms");
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-duration"), "454ms");
rebuiltTravel.moveTravelTo(247.5);
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-arrival-progress"), "0.500");
rebuiltTravel.finishTravel();
assert.equal(rebuiltTravel.scope.current.hasAttribute("data-tab-travel-settling"), true);
rebuiltTravel.advance(240);
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-offset"), undefined);
assert.equal(rebuiltTravel.scope.current.style.getPropertyValue("--segmented-travel-arrival-progress"), undefined);
assert.equal(rebuiltTravel.pressed(), false);

const adjacentTab = fixture({ id: "main-tabs", tabIndex: 1 });
adjacentTab.send("pointerdown");
assert.equal(adjacentTab.scope.current.hasAttribute("data-tab-travel"), false);
assertGlisseGrowth(adjacentTab.scope.current);

const minifiedTab = fixture({ id: "main-tabs", tabIndex: 4, slideDuration: ".34s" });
minifiedTab.send("pointerdown");
assert.equal(minifiedTab.scope.current.style.getPropertyValue("--segmented-travel-duration"), "490ms");

const dragged = fixture(); dragged.send("pointerdown"); dragged.rootClassList.add("is-dragging");
dragged.advance(30); dragged.send("pointerup"); dragged.advance(0);
assert.equal(dragged.pressed(), false, "a short drag settles immediately on release");

const pulled = fixture({ width: 64 });
const pullAxes = () => scale(pulled.scope.current).split(", ").map(Number);
pulled.send("pointerdown", { pointerId: 1, clientX: 0, clientY: 0 });
const [pressedX, pressedY] = pullAxes();
pulled.send("pointermove", { pointerId: 2, clientX: 200, clientY: 0 });
assert.deepEqual(pullAxes(), [pressedX, pressedY], "other pointers cannot stretch the pressed segment");
pulled.send("pointermove", { pointerId: 1, clientX: 200, clientY: 0 });
const [pulledX, pulledY] = pullAxes();
assert.ok(pulledX > pressedX && pulledY < pressedY, "pulling right stretches the segment horizontally");
assert.ok((pulledX - pressedX) * 64 <= 8.00001, "the stretch remains subtle at the edge of the track");
pulled.send("pointermove", { pointerId: 1, clientX: 0, clientY: -30 });
const [verticalX, verticalY] = pullAxes();
assert.ok(verticalX < pressedX && verticalY > pressedY, "pulling up stretches the segment vertically");
pulled.send("pointercancel");
assert.equal(scale(pulled.scope.current), undefined, "cancellation clears the stretched geometry");

const replacement = fixture(); replacement.send("pointerdown");
assertGlisseGrowth(replacement.scope.current);
const old = replacement.replace(66);
assert.equal(old.attributes.has("data-segmented-press"), false);
assert.equal(scale(old), undefined, "old rows release their temporary dimensions");
assert.equal(replacement.pressed(), true, "rebuilding the dock preserves its press feedback");
assertGlisseGrowth(replacement.scope.current);
replacement.send("pointerup"); replacement.advance(180); assert.equal(replacement.pressed(), false);
assert.equal(scale(replacement.scope.current), undefined);
const fallback = fixture({ disabled: true }); fallback.send("touchstart", { touches: [{}] });
assert.equal(fallback.pressed(), true, "iOS touch fallback includes the selected disabled segment");
fallback.send("touchcancel"); assert.equal(fallback.pressed(), false);
const keyboard = fixture(); keyboard.send("keydown", { key: " " }); assert.equal(keyboard.pressed(), true);
keyboard.send("keyup", { key: " " }); keyboard.advance(180); assert.equal(keyboard.pressed(), false);
for (const cancel of [f => f.send("pointercancel"), f => f.view.emit("blur"), f => { f.doc.hidden = true; f.doc.emit("visibilitychange"); }]) {
  const f = fixture(); f.send("pointerdown"); cancel(f);
  assert.equal(f.pressed(), false); assert.equal(f.timers.size, 0);
}
const css = readFileSync(new URL("../src/styles/17-segmented-press.css", import.meta.url), "utf8");
assert.match(css, /--segmented-press-scale: var\(--segmented-press-axes, 1\);/);
assert.match(css, /:is\(\[data-segmented-glisse\], \[data-segmented-press\], \[data-tab-travel\]\)\s*\{\s*overflow: visible;\s*clip-path: none;/);
assert.match(css, /\.segmented-glisse-labels\s*\{[^}]*inset: -12px -16px;/);
assert.match(css, /#main-tabs\[data-segmented-lensing\]::after,[^{}]*\[data-segmented-lensing\]::before\s*\{\s*opacity: 0;\s*\}/,
  "the optical layer hides the flat marker without interrupting its translation");
assert.match(css, /@keyframes segmented-travel\s*\{\s*0%, 100% \{ scale: 1 1; \}\s*35% \{ scale: 1\.14 1; \}/);
assert.match(css, /#main-tabs\[data-tab-travel-settling\]::after,[^{}]*\[data-tab-travel-settling\]::before\s*\{\s*animation: segmented-travel-settle 140ms ease-out both;/);
assert.match(css, /button:is\(\.active, \[aria-selected="true"\], \[aria-pressed="true"\]\)\s*\{\s*color: var\(--glisse-selected-label\);\s*background-color: transparent;/);
const renderer = readFileSync(new URL("../src/ui/segmentedGlisse.js", import.meta.url), "utf8");
assert.match(renderer, /createLens\(probe, ink, options, labels\)/, "filter the padded label layer, since the navigation shell disables filters");
assert.match(renderer, /if \(travelling\) \{[^}]*readTransform\(indicator\)[^}]*sy = arrival\.d;/,
  "the same lens follows the travelling marker and its arrival scale");
assert.match(renderer, /const volcanoMode = earthquakeTab\?\.classList\.contains\("is-volcano-mode"\);\s*const currentLayout = `[^`]*\$\{volcanoMode\}`;/,
  "switching earthquake and volcano refreshes the icon rendered in the lifted lens");
assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?--segmented-press-scale: 1;/);
assert.equal(readSegmentIndicatorOffset({ translate: "calc(200% + 6px)", width: "64px" }), 134);
assert.equal(readSegmentIndicatorOffset({ translate: "calc(100% - 12px) 0px", width: "64px" }), 52);
assert.equal(readSegmentIndicatorOffset({ translate: "0px 80px", height: "50px" }, true), 80);
const buttons = [0, 100, 200].map((position) => ({
  getBoundingClientRect: () => ({ left: position, width: 100, top: position, height: 100 })
}));
const horizontal = createSegmentDrag(buttons, buttons[0], 90);
assert.equal(horizontal.offsetAt(120), 30);
assert.equal(horizontal.buttonAt(120), buttons[0], "the indicator centre has not crossed the halfway point");
assert.equal(horizontal.buttonAt(150), buttons[1]);
assert.equal(horizontal.offsetAt(450), 200, "the indicator stays inside the track");
const vertical = createSegmentDrag(buttons, buttons[1], 190, "y");
assert.equal(vertical.offsetAt(130), -60);
assert.equal(vertical.buttonAt(130), buttons[0]);
assert.equal(vertical.buttonAt(Number.NaN), null);
console.log("Segmented press, release, pointer tracking, dock replacement, keyboard and cleanup passed");
