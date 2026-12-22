import { setupGlassButtonPull } from "./glassButtonPull.js";
import { SEGMENTED_PRESS_SELECTOR } from "./segmentedPress.js";
import { beginGlassRangePress } from "./glassRangePress.js";
import { GLASS_SWITCH_SELECTOR, setupGlassSwitches } from "./glassSwitch.js";

const buttonScope = ":is(.warning-modal-panel, #map-utility-actions) button, .weather-chart-preview .warning-modal-close";
const SWITCH_HOLD_MS = 150;

export function setupGlassControlInteractions(doc = document) {
  const view = doc.defaultView;
  const pullingButtons = new WeakSet();
  let gesture = null;
  let suppressedClick = null;
  let rangePress = null;
  const switchFor = setupGlassSwitches(doc, keepSwitchTouch);

  function resetSwitch() {
    if (!gesture) return;
    gesture.motion.release();
    gesture = null;
  }

  function releaseRange() {
    rangePress?.release();
    rangePress = null;
  }

  doc.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressedClick = null;
    const input = event.target.closest?.('.glass-range > input[type="range"]');
    if (input && !input.disabled) {
      releaseRange();
      rangePress = beginGlassRangePress(input, event);
      return;
    }
    const button = event.target.closest?.("button");
    if (!button || button.matches(":disabled, [aria-disabled='true']")) return;
    if (button.matches(GLASS_SWITCH_SELECTOR)) {
      resetSwitch();
      const motion = switchFor(button);
      const ratio = parseFloat(view.getComputedStyle(motion.visual).getPropertyValue("--glass-switch-travel-ratio"));
      const bounds = motion.visual.getBoundingClientRect();
      const travel = bounds.width * ratio;
      if (!travel) return;
      gesture = {
        button, motion, id: event.pointerId, x: event.clientX, y: event.clientY, travel,
        bounds, started: view.performance.now(),
        from: Number(button.getAttribute("aria-checked") === "true"), moved: false, pulled: false
      };
      motion.press(event.pointerType, bounds);
      return;
    }
    if (button.matches(buttonScope) && !button.closest(SEGMENTED_PRESS_SELECTOR) &&
      !button.matches("[draggable='true'], [data-map-glass-control]") &&
      !pullingButtons.has(button)) {
      pullingButtons.add(button);
      setupGlassButtonPull(button);
    }
  }, true);

  function switchProgress(event) {
    return gesture.from + (event.clientX - gesture.x) / gesture.travel;
  }

  function switchHeld() {
    return gesture && (gesture.moved || view.performance.now() - gesture.started >= SWITCH_HOLD_MS);
  }

  function keepSwitchTouch(event) {
    if (event.cancelable && gesture?.button === event.currentTarget && switchHeld()) event.preventDefault();
  }

  doc.addEventListener("pointermove", (event) => {
    if (event.pointerId === rangePress?.id) rangePress.move(event.clientX, event.clientY);
    if (event.pointerId !== gesture?.id) return;
    const { button, x, y, moved } = gesture;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const across = Math.abs(dx);
    if (event.pointerType === "touch" && !switchHeld() && Math.abs(dy) > 10 && Math.abs(dy) > across + 4) {
      // A vertical swipe on a switch can still scroll the settings.
      suppressedClick = { button, id: gesture.id };
      resetSwitch();
      return;
    }
    if (!gesture.pulled && Math.hypot(dx, dy) >= 4) {
      gesture.pulled = true;
      if (event.pointerType !== "touch") button.setPointerCapture(event.pointerId);
    }
    if (gesture.pulled) gesture.motion.movePull(dx, dy);
    if (!moved && across < 4) return;
    gesture.moved = true;
    gesture.motion.drag(switchProgress(event));
  }, true);

  doc.addEventListener("pointerup", (event) => {
    if (event.pointerId === rangePress?.id) releaseRange();
    if (event.pointerId !== gesture?.id) return;
    const { button, bounds, moved, pulled, id } = gesture;
    const checked = switchProgress(event) > 0.5;
    resetSwitch();
    if (!moved) {
      if (pulled || event.clientY < bounds.top - 24 || event.clientY > bounds.bottom + 24) suppressedClick = { button, id };
      return;
    }
    suppressedClick = { button, id };
    if (button.isConnected && !button.closest("[hidden]") && checked !== (button.getAttribute("aria-checked") === "true")) {
      button.click();
    }
  }, true);

  function cancelPress(event) {
    if (event.pointerId === rangePress?.id) releaseRange();
    if (event.pointerId === gesture?.id) resetSwitch();
  }
  doc.addEventListener("pointercancel", cancelPress, true);
  doc.addEventListener("lostpointercapture", cancelPress, true);
  view.addEventListener("blur", () => {
    releaseRange();
    resetSwitch();
  });
  view.addEventListener("resize", releaseRange);
  doc.addEventListener("click", (event) => {
    if (!suppressedClick || event.detail === 0 || !suppressedClick.button.contains(event.target) ||
      (event.pointerId !== undefined && event.pointerId !== suppressedClick.id)) return;
    suppressedClick = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
