import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSegmentDrag, setupSegmentedPressFeedback, SEGMENTED_PRESS_SELECTOR } from "../src/ui/segmentedPress.js";

class Target {
  listeners = new Map();
  addEventListener(name, fn) { const listeners = this.listeners.get(name) ?? []; listeners.push(fn); this.listeners.set(name, listeners); }
  emit(name, event = {}) { for (const fn of this.listeners.get(name) ?? []) fn(event); }
}
function fixture({ disabled = false, active = true, id = "", width = 210, height = 30, tabIndex = 0 } = {}) {
  const doc = new Target(), view = new Target(), timers = new Map();
  const frames = new Map();
  let railOffset = 0;
  let now = 0, sequence = 0, observer;
  doc.documentElement = { dataset: {} }; doc.defaultView = view;
  view.performance = { now: () => now };
  view.setTimeout = (fn, delay) => { timers.set(++sequence, { fn, at: now + delay }); return sequence; };
  view.clearTimeout = id => timers.delete(id);
  view.requestAnimationFrame = fn => { frames.set(++sequence, fn); return sequence; };
  view.cancelAnimationFrame = id => frames.delete(id);
  view.getComputedStyle = (element, pseudo) => {
    assert.equal(pseudo, id === "main-tabs" ? "::after" : "::before");
    return { width: `${element.width}px`, height: `${height}px`, left: "0px", translate: `${railOffset}px` };
  };
  view.MutationObserver = class { constructor(fn) { this.fn = fn; observer = this; } observe() {} disconnect() { this.disconnected = true; } };
  const scope = { matches: () => false, querySelectorAll: () => [scope.current] };
  const rootClassList = new Set();
  const tabs = Array.from({ length: 5 }, (_, index) => ({
    classList: { contains: name => name === "active" && index === 0 },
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
  const button = Object.assign(tabs[tabIndex], { disabled, matches: () => active,
    closest: selector => selector === "button" ? button : selector === SEGMENTED_PRESS_SELECTOR ? scope.current : null });
  const send = (name, extra = {}) => doc.emit(name, { target: button, pointerType: "touch", button: 0, ...extra });
  setupSegmentedPressFeedback(doc);
  const advance = ms => { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); } };
  return { doc, view, send, advance, scope, timers, rootClassList, tabs, pressed: () => scope.current.attributes.has("data-segmented-press"),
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
const tabPressAxes = scale(mainTabs.scope.current);
mainTabs.rootClassList.add("is-dragging");
for (const clientX of [120, 192, 264, 336, 50]) {
  mainTabs.send("pointermove", { pointerId: 1, clientX, clientY: 34 });
  assert.equal(scale(mainTabs.scope.current), tabPressAxes, "the tab lens keeps its pressed shape at every stop");
}

const distantTab = fixture({ id: "main-tabs", tabIndex: 4 });
distantTab.send("pointerdown");
assert.equal(distantTab.pressed(), false, "distant tabs do not start a lifted lens");
assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), true);
distantTab.send("pointerup");
distantTab.advance(0);
assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), true, "stretch continues on a quick release");
distantTab.moveTravelTo(420);
assert.equal(distantTab.tabs[2].attributes.has("data-tab-travel-highlight"), true, "blue follows the moving marker");
assert.equal(distantTab.tabs[0].attributes.has("data-tab-travel-highlight"), false);
distantTab.send("animationend", { target: distantTab.scope.current, animationName: "main-tab-travel", pseudoElement: "::after" });
assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), false);
assert.equal(distantTab.tabs[2].attributes.has("data-tab-travel-highlight"), false);
distantTab.send("pointerdown");
distantTab.rootClassList.add("is-dragging");
distantTab.send("pointermove");
assert.equal(distantTab.scope.current.hasAttribute("data-tab-travel"), false);
assertGlisseGrowth(distantTab.scope.current);

const adjacentTab = fixture({ id: "main-tabs", tabIndex: 1 });
adjacentTab.send("pointerdown");
assertGlisseGrowth(adjacentTab.scope.current);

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
assert.match(css, /:is\(\[data-segmented-glisse\], \[data-segmented-press\]\)\s*\{\s*overflow: visible;\s*clip-path: none;/);
assert.match(css, /\.segmented-glisse-labels\s*\{[^}]*inset: -12px -16px;/);
assert.match(css, /#main-tabs\[data-segmented-glisse\]:not\(\[data-tab-travel\]\)::after\s*\{\s*opacity: 0;\s*\}/,
  "the optical layer hides the flat marker without interrupting its translation");
assert.match(css, /@keyframes main-tab-travel\s*\{\s*0%, 100% \{ transform: scaleX\(1\); \}\s*35% \{ transform: scaleX\(1\.14\); \}/);
assert.match(css, /button:is\(\.active, \[aria-selected="true"\], \[aria-pressed="true"\]\)\s*\{\s*color: var\(--glisse-selected-label\);\s*background-color: transparent;/);
const renderer = readFileSync(new URL("../src/ui/segmentedGlisse.js", import.meta.url), "utf8");
assert.match(renderer, /createLens\(probe, ink, options, labels\)/, "filter the padded label layer, since the navigation shell disables filters");
assert.match(renderer, /const volcanoMode = earthquakeTab\?\.classList\.contains\("is-volcano-mode"\);\s*const currentLayout = `[^`]*\$\{volcanoMode\}`;/,
  "switching earthquake and volcano refreshes the icon rendered in the lifted lens");
assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?--segmented-press-scale: 1;/);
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
