import { glassPullMotion, glassPullScale } from "./glassPullMotion.js";

export const SEGMENTED_PRESS_SELECTOR = "#main-tabs, .mobile-dock-segmented, .amedas-chart-period-toggle, .amedas-ranking-slider";
// The upstream SegmentedControl and icon TabBar use the same expanded size.
const GLISSE_GROWTH_X = 24;
const GLISSE_GROWTH_Y = 16;
const GLISSE_HOLD_MS = 150;
const ARRIVAL_CLEANUP_MS = 240;
const MAX_PULL_GROWTH = 8;
const EXTRA_TRAVEL_MS_PER_SEGMENT = 38;
const MAIN_TAB_TRAVEL_EXTRA_MS = 36;

export function readSegmentIndicatorOffset(style, vertical = false) {
  const [x, y] = style.translate?.match(/calc\([^)]*\)|\S+/g) ?? [];
  const translation = vertical ? y : x;
  if (!translation) return 0;
  // The day and ranking controls can combine a percentage with a pixel gap.
  const size = parseFloat(vertical ? style.height : style.width);
  const lengths = translation.match(/[+-]?\s*[\d.]+(?:px|%)/g) ?? [];
  return lengths.reduce((offset, value) => {
    const amount = parseFloat(value.replace(/\s/g, ""));
    return offset + (value.endsWith("%") ? amount * size / 100 : amount);
  }, 0);
}

export function isSegmentButtonActive(button) {
  return button.classList.contains("active")
    || button.getAttribute("aria-selected") === "true"
    || button.getAttribute("aria-pressed") === "true";
}

export function shouldCommitCanceledSegmentDrag(eventType, state, axis = "x", endX = state?.lastX, endY = state?.lastY) {
  if (eventType !== "pointercancel" || state?.pointerType !== "touch" || !state.moved) return false;
  const deltaX = Number(endX) - Number(state.startX);
  const deltaY = Number(endY) - Number(state.startY);
  const primary = axis === "y" ? Math.abs(deltaY) : Math.abs(deltaX);
  const cross = axis === "y" ? Math.abs(deltaX) : Math.abs(deltaY);
  return Number.isFinite(primary) && Number.isFinite(cross) && primary > cross;
}

const visibleButtons = (element) => [...element.querySelectorAll(":scope > button:not([hidden])")];
const indicatorPseudo = (element) => element.id === "main-tabs" ? "::after" : "::before";
const pendingTravel = new WeakMap();

export function waitForSegmentedArrival(doc = document, elementId) {
  // Wait for the glass to settle as well as reach the destination. A second
  // tap can start another slide before the awaiting map work resumes.
  const motion = pendingTravel.get(doc);
  if (motion && (!elementId || motion.element.id === elementId)) {
    return motion.arrival.then(() => waitForSegmentedArrival(doc, elementId));
  }
}

const arrivalProgress = "--segmented-travel-arrival-progress";
const travelProperties = [
  "--segmented-travel-delay", "--segmented-travel-duration", "--segmented-travel-continuation", "--segmented-travel-offset",
  "--segmented-travel-from", "--segmented-travel-to", arrivalProgress
];

export function createSegmentDrag(buttons, originButton, startCoordinate, axis = "x") {
  const positions = buttons.map((button) => {
    const bounds = button.getBoundingClientRect();
    const center = axis === "y" ? bounds.top + bounds.height / 2 : bounds.left + bounds.width / 2;
    return { button, center };
  });
  const origin = positions.find(({ button }) => button === originButton)?.center ?? startCoordinate;
  const bounds = originButton?.getBoundingClientRect();
  const localSize = axis === "y" ? originButton?.offsetHeight : originButton?.offsetWidth;
  const screenSize = axis === "y" ? bounds?.height : bounds?.width;
  const scale = localSize > 0 && screenSize > 0 ? screenSize / localSize : 1;
  const offsets = positions.map(({ center }) => center - origin);
  const minOffset = Math.min(0, ...offsets);
  const maxOffset = Math.max(0, ...offsets);
  const screenOffset = (coordinate) => Math.min(maxOffset, Math.max(minOffset, coordinate - startCoordinate));
  return {
    offsetAt: (coordinate) => screenOffset(coordinate) / scale,
    buttonAt(coordinate) {
      if (!Number.isFinite(coordinate)) return null;
      // Snap from the centre of the moving indicator, including its grab offset.
      const center = origin + screenOffset(coordinate);
      return positions.reduce((nearest, position) =>
        !nearest || Math.abs(center - position.center) < Math.abs(center - nearest.center)
          ? position : nearest, null)?.button ?? null;
    }
  };
}

// Selected segments are sometimes disabled to prevent redundant data requests.
// Pointer/touch feedback belongs to their shared lens, independently of clicks.
export function setupSegmentedPressFeedback(doc = document) {
  const view = doc.defaultView;
  if (!view || doc.documentElement.dataset.segmentedPressReady) return;
  doc.documentElement.dataset.segmentedPressReady = "true";
  let press = null, timer = null, observer = null;
  let glass = null;
  let travel = null;
  let lensModule;
  const loadLens = () => lensModule ??= import("./segmentedGlisse.js").catch(() => {
    // The flat indicator remains available and a later press can retry.
    lensModule = null;
  });
  const roots = scope => [ ...(scope.matches(SEGMENTED_PRESS_SELECTOR) ? [scope] : []), ...scope.querySelectorAll(SEGMENTED_PRESS_SELECTOR) ];
  const highlightTravelButton = (motion, button) => {
    if (motion.highlight === button) return;
    motion.highlight?.removeAttribute("data-tab-travel-highlight");
    button.setAttribute("data-tab-travel-highlight", "");
    motion.highlight = button;
  };
  const unmarkTravel = ({ element, highlight }) => {
    highlight?.removeAttribute("data-tab-travel-highlight");
    element.removeAttribute("data-tab-travel");
    element.removeAttribute("data-tab-travel-settling");
    for (const property of travelProperties) element.style.removeProperty(property);
  };
  const clearTravel = (keepLens = false) => {
    if (!travel) return;
    view.cancelAnimationFrame(travel.frame);
    if (travel.settleTimer !== undefined) view.clearTimeout(travel.settleTimer);
    unmarkTravel(travel);
    if (!keepLens) travel.lens?.destroy();
    pendingTravel.delete(doc);
    travel.resolveArrival();
    travel = null;
  };
  const startTravel = (element, buttons, destinationIndex, duration, origin, lens) => {
    const { scope, index, started } = press;
    const tabBar = element.id === "main-tabs";
    const vertical = tabBar && element.offsetHeight > element.offsetWidth;
    const buttonCenters = (items) => items.map((button) => vertical
      ? button.offsetTop + button.offsetHeight / 2 : button.offsetLeft + button.offsetWidth / 2);
    const readIndicator = (root) => view.getComputedStyle(root, indicatorPseudo(root));
    const indicatorCenter = (indicator, offset) => offset
      + parseFloat(vertical ? indicator.top : indicator.left)
      + parseFloat(vertical ? indicator.height : indicator.width) / 2;
    const arrivalRadius = (button) => Math.min(42, (vertical ? button.offsetHeight : button.offsetWidth) / 2);
    const motion = {
      element, buttons, centers: buttonCenters(buttons), destinationIndex,
      radius: arrivalRadius(buttons[destinationIndex]), highlight: null, frame: 0, lens
    };
    const setTravelDuration = (root) => root.style.setProperty("--segmented-travel-duration", `${duration}ms`);
    travel = motion;
    motion.arrival = new Promise(resolve => { motion.resolveArrival = resolve; });
    pendingTravel.set(doc, motion);
    setTravelDuration(element);
    if (tabBar) {
      // Animate from the painted position even when a style or layout change
      // would otherwise make the browser jump to the new tab's CSS offset.
      element.style.setProperty("--segmented-travel-from", origin);
      element.style.setProperty("--segmented-travel-to", vertical ? "0px var(--tab-indicator-y)" : "var(--tab-indicator-x) 0px");
    }
    const attachTravelLens = () => {
      if (!doc.createElement || motion.lens) return;
      const { element } = motion;
      loadLens().then((module) => {
        if (module && travel === motion && motion.element === element && element.isConnected) {
          motion.lens = module.showSegmentedGlisse(element, GLISSE_GROWTH_X, GLISSE_GROWTH_Y, { travelling: true });
        }
      }).catch(() => {
        // Keep the CSS animation if the moving lens is unavailable.
      });
    };
    element.setAttribute("data-tab-travel", "");
    attachTravelLens();
    const paintTravel = () => {
      const elapsed = view.performance.now() - started;
      if (!motion.element.isConnected) {
        const replacement = roots(scope)[index];
        const replacements = replacement ? visibleButtons(replacement) : [];
        if (tabBar || motion.settleTimer !== undefined || elapsed >= duration || replacements.length !== buttons.length
          || !replacements.every((button, i) => button.textContent === buttons[i].textContent)) {
          clearTravel();
          return;
        }
        // Content can re-render on release. Resume from the last drawn point
        // while the new row already has its committed selection underneath.
        if (press?.element === motion.element && press.travelling) press.element = replacement;
        unmarkTravel(motion);
        motion.lens?.destroy();
        motion.lens = null;
        motion.element = replacement;
        motion.buttons = replacements;
        motion.centers = buttonCenters(replacements);
        motion.radius = arrivalRadius(replacements[destinationIndex]);
        motion.highlight = null;
        const initial = readIndicator(replacement);
        replacement.style.setProperty("--segmented-travel-offset",
          `${motion.center - indicatorCenter(initial, readSegmentIndicatorOffset(initial, vertical))}px`);
        setTravelDuration(replacement);
        replacement.style.setProperty("--segmented-travel-delay", `${-elapsed}ms`);
        replacement.style.setProperty("--segmented-travel-continuation",
          `segmented-travel-resume ${duration - elapsed}ms cubic-bezier(0.18, 0.55, 0.38, 1) both`);
        replacement.setAttribute("data-tab-travel", "");
        attachTravelLens();
      }
      if (motion.settleTimer === undefined && elapsed >= duration + 100) {
        finishTravel();
        if (travel !== motion) return;
      }
      const indicator = readIndicator(motion.element);
      const offset = readSegmentIndicatorOffset(indicator, vertical);
      const moving = motion.settleTimer === undefined;
      if (moving) motion.center = indicatorCenter(indicator, offset);
      // Read the lens pose before changing the indicator styles for the next paint.
      try {
        motion.lens?.paintTravel(indicator, offset);
      } catch {
        // The CSS indicator can finish the slide if a filter repaint fails.
        motion.lens?.destroy();
        motion.lens = null;
      }
      if (moving) {
        const { centers, radius } = motion;
        const distance = Math.abs(motion.center - centers[destinationIndex]);
        if (distance < radius) {
          const progress = 1 - distance / radius;
          motion.element.style.setProperty(arrivalProgress, (progress ** 2 * (3 - 2 * progress)).toFixed(3));
        } else if (motion.element.style.getPropertyValue(arrivalProgress)) {
          motion.element.style.removeProperty(arrivalProgress);
        }
        let closest = 0;
        for (let next = 1; next < centers.length; next += 1) {
          if (Math.abs(motion.center - centers[next]) < Math.abs(motion.center - centers[closest])) closest = next;
        }
        highlightTravelButton(motion, motion.buttons[closest]);
      }
      motion.frame = view.requestAnimationFrame(paintTravel);
    };
    paintTravel();
  };
  const updatePressShape = () => {
    const { element, width, height, dx, dy } = press;
    if (!(width > 0 && height > 0)) return;
    const pull = Math.hypot(dx, dy) > 4 ? glassPullMotion(width, height, dx, dy, 1).stretch : 0;
    const stretch = Math.min(MAX_PULL_GROWTH / (width + GLISSE_GROWTH_X),
      Math.max(-MAX_PULL_GROWTH / (height + GLISSE_GROWTH_Y), pull));
    const [sx, sy] = glassPullScale(stretch);
    element.style.setProperty("--segmented-press-axes", `${(1 + GLISSE_GROWTH_X / width) * sx}, ${(1 + GLISSE_GROWTH_Y / height) * sy}`);
    press.pull = stretch;
    glass?.setPull(stretch);
  };
  const markPressed = (element) => {
    if (element.closest(".is-switch-changing")) return;
    const indicator = view.getComputedStyle(element, indicatorPseudo(element));
    press.width = parseFloat(indicator.width);
    press.height = parseFloat(indicator.height);
    updatePressShape();
    element.setAttribute("data-segmented-press", "");
    if (!doc.createElement || press.reduceMotion) return;
    const currentPress = press;
    loadLens().then((module) => {
      if (module && press === currentPress && press.element === element && element.isConnected) {
        glass = module.showSegmentedGlisse(element, GLISSE_GROWTH_X, GLISSE_GROWTH_Y);
        glass?.setPull(press.pull);
      }
    }).catch(() => {
      // The flat indicator remains available if the optical layer cannot load.
    });
  };
  const liftTravelPress = () => {
    const keepLens = !press.element.closest(".is-switch-changing");
    if (keepLens) glass = travel.lens ?? glass;
    clearTravel(keepLens);
    press.travelling = false;
    markPressed(press.element);
  };
  const finishTravel = () => {
    const { element, buttons, destinationIndex } = travel;
    if (!isSegmentButtonActive(buttons[destinationIndex])) {
      clearTravel();
    } else if (press?.down && press.travelling && press.element === element) {
      liftTravelPress();
    } else {
      // Give the arrival a visible frame even if a map redraw skipped the end of the slide.
      element.style.setProperty(arrivalProgress, "1");
      element.setAttribute("data-tab-travel-settling", "");
      highlightTravelButton(travel, buttons[destinationIndex]);
      travel.settleTimer = view.setTimeout(clearTravel, ARRIVAL_CLEANUP_MS);
    }
  };
  const unmarkPressed = (element) => {
    element.removeAttribute("data-segmented-press");
    element.style.removeProperty("--segmented-press-axes");
  };
  const clear = () => {
    if (timer !== null) view.clearTimeout(timer);
    timer = null;
    observer?.disconnect(); observer = null;
    glass?.release();
    glass = null;
    if (press) unmarkPressed(press.element);
    press = null;
  };
  const start = (target, kind, contact) => {
    const button = target?.closest?.("button");
    const element = target?.closest?.(SEGMENTED_PRESS_SELECTOR);
    if (!element || (button?.disabled && !isSegmentButtonActive(button))) return;
    if (press?.element === element && press.down) return;
    clear();
    const scope = element.closest("#main-tabs, #mobile-context-dock, #sidebar") ?? element.parentElement;
    const index = roots(scope).indexOf(element);
    const reduceMotion = Boolean(view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const buttons = !reduceMotion && kind !== "keyboard" && button ? visibleButtons(element) : [];
    const from = buttons.findIndex(isSegmentButtonActive);
    const destination = buttons.indexOf(button);
    const steps = Math.abs(destination - from);
    const indicator = from >= 0 && destination >= 0 && steps > 1
      ? view.getComputedStyle(element, indicatorPseudo(element)) : null;
    const slideDuration = indicator?.getPropertyValue("--segmented-slide-duration").trim() ?? "";
    const millisecondsPerUnit = slideDuration.endsWith("s") && !slideDuration.endsWith("ms") ? 1000 : 1;
    const duration = parseFloat(slideDuration) * millisecondsPerUnit
      + EXTRA_TRAVEL_MS_PER_SEGMENT * (steps - 1)
      + (element.id === "main-tabs" ? MAIN_TAB_TRAVEL_EXTRA_MS : 0);
    const origin = indicator?.translate;
    press = {
      element, scope, index, kind, reduceMotion, travelling: duration > 0,
      contactId: contact?.pointerId ?? contact?.identifier, x: contact?.clientX, y: contact?.clientY,
      dx: 0, dy: 0, pull: 0, down: true, started: view.performance.now()
    };
    let continuingLens = null;
    if (travel) {
      const restart = travel.element === element && press.travelling;
      if (restart) continuingLens = travel.lens;
      clearTravel(restart);
      // Flush the previous animation before a second, fast tap restarts it.
      if (restart) view.getComputedStyle(element, indicatorPseudo(element)).animationName;
    }
    if (press.travelling) startTravel(element, buttons, destination, duration, origin, continuingLens);
    else markPressed(element);
    // A tap can rebuild the dock. Carry the brief feedback to the same row in
    // the replacement DOM instead of dropping it before the user can see it.
    if (view.MutationObserver) {
      observer = new view.MutationObserver(() => {
        if (!press || press.travelling || press.element.isConnected) return;
        const replacement = roots(press.scope)[press.index];
        if (replacement) {
          glass?.destroy();
          glass = null;
          unmarkPressed(press.element);
          press.element = replacement;
          markPressed(replacement);
        }
      });
      observer.observe(scope, { childList: true, subtree: true });
    }
  };
  const trackPull = (kind, contact) => {
    if (!press?.down || press.reduceMotion ||
      press.kind !== kind || !contact ||
      press.contactId !== (contact.pointerId ?? contact.identifier)) return;
    const dx = contact.clientX - press.x;
    const dy = contact.clientY - press.y;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const flatDrag = press.element.id !== "main-tabs" && press.element.classList.contains("is-dragging");
    press.dx = flatDrag ? 0 : dx;
    press.dy = flatDrag ? 0 : dy;
    if (!press.travelling) updatePressShape();
  };
  const release = () => {
    if (!press || !press.down) return;
    press.down = false;
    const elapsed = view.performance.now() - press.started;
    const minimum = glass || press.travelling || press.element.classList.contains("is-dragging") ? 0 : 180;
    timer = view.setTimeout(clear, Math.max(0, minimum - elapsed));
  };
  doc.addEventListener("pointerdown", event => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    start(event.target, "pointer", event);
  }, true);
  // Some sliders consume the move while dragging, so read it in capture.
  doc.addEventListener("pointermove", event => trackPull("pointer", event), true);
  doc.addEventListener("pointermove", () => {
    if (!press?.down || !press.element.classList.contains("is-dragging")) return;
    const resetPull = press.element.id !== "main-tabs" && (press.dx || press.dy);
    if (resetPull) press.dx = press.dy = 0;
    if (press.travelling) liftTravelPress();
    else if (resetPull) updatePressShape();
  });
  doc.addEventListener("animationend", event => {
    if (!travel || event.target !== travel.element || event.pseudoElement !== indicatorPseudo(travel.element)) return;
    // A held destination takes over from the moving indicator on arrival.
    if (event.animationName === "segmented-travel" && travel.settleTimer === undefined) finishTravel();
    if (event.animationName === "segmented-travel-settle") clearTravel();
  });
  const cancel = () => { clear(); clearTravel(); };
  doc.addEventListener("pointerup", release, true);
  doc.addEventListener("pointercancel", cancel, true);
  // Touch events also reach disabled selected controls on iOS Safari.
  doc.addEventListener("touchstart", event => {
    if (event.touches.length !== 1) { cancel(); return; }
    start(event.target, "touch", event.touches[0]);
  }, { capture: true, passive: true });
  doc.addEventListener("touchmove", (event) => {
    trackPull("touch", event.touches[0]);
    if (!press?.down || !event.cancelable || !press.element.contains(event.target)) return;
    if (press.element.classList.contains("is-dragging") || view.performance.now() - press.started >= GLISSE_HOLD_MS) {
      event.preventDefault();
    }
  }, { capture: true, passive: false });
  doc.addEventListener("touchend", release, true);
  doc.addEventListener("touchcancel", cancel, true);
  doc.addEventListener("keydown", event => {
    if (!event.repeat && [" ", "Enter"].includes(event.key)) start(event.target, "keyboard");
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const button = event.target?.closest?.("button");
    const element = button?.closest(SEGMENTED_PRESS_SELECTOR);
    if (!element) return;
    const buttons = [...element.querySelectorAll("button:not(:disabled):not([hidden])")];
    const current = buttons.indexOf(button);
    if (current < 0) return;
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : (current + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
    const selection = buttons[next];
    event.preventDefault();
    selection.focus({ preventScroll: true });
    selection.click();
  }, true);
  doc.addEventListener("keyup", event => { if ([" ", "Enter"].includes(event.key)) release(); }, true);
  view.addEventListener("blur", cancel);
  doc.addEventListener("visibilitychange", () => {
    if (!doc.hidden) return;
    cancel();
  });
}
