import { glassPullMotion, glassPullScale } from "./glassPullMotion.js";

export const SEGMENTED_PRESS_SELECTOR = "#main-tabs, .mobile-dock-segmented, .amedas-chart-period-toggle, .amedas-ranking-slider";
// The upstream SegmentedControl and icon TabBar use the same expanded size.
const GLISSE_GROWTH_X = 24;
const GLISSE_GROWTH_Y = 16;
const GLISSE_HOLD_MS = 150;
const MAX_PULL_GROWTH = 8;

export function readTabIndicatorOffset(style, vertical) {
  const [x, y] = style.translate.split(" ");
  return parseFloat(vertical ? y : x) || 0;
}

function distantTabButtons(root, button) {
  if (root.id !== "main-tabs" || !button) return null;
  const tabs = [...root.querySelectorAll(".tab-button:not([hidden])")];
  const from = tabs.findIndex((tab) => tab.classList.contains("active"));
  const to = tabs.indexOf(button);
  return from >= 0 && to >= 0 && Math.abs(to - from) > 1 ? tabs : null;
}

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
  const clearTravel = () => {
    if (!travel) return;
    view.cancelAnimationFrame(travel.frame);
    travel.highlight?.removeAttribute("data-tab-travel-highlight");
    travel.element.removeAttribute("data-tab-travel");
    travel = null;
  };
  const startTravel = (element, buttons) => {
    const vertical = element.offsetHeight > element.offsetWidth;
    const centers = buttons.map((button) => vertical
      ? button.offsetTop + button.offsetHeight / 2
      : button.offsetLeft + button.offsetWidth / 2);
    const motion = { element, highlight: null, frame: 0 };
    travel = motion;
    element.setAttribute("data-tab-travel", "");
    const paintHighlight = () => {
      const indicator = view.getComputedStyle(element, "::after");
      const center = readTabIndicatorOffset(indicator, vertical)
        + parseFloat(vertical ? indicator.top : indicator.left)
        + parseFloat(vertical ? indicator.height : indicator.width) / 2;
      let index = 0;
      for (let next = 1; next < centers.length; next += 1) {
        if (Math.abs(center - centers[next]) < Math.abs(center - centers[index])) index = next;
      }
      const highlight = buttons[index];
      if (highlight !== motion.highlight) {
        motion.highlight?.removeAttribute("data-tab-travel-highlight");
        highlight.setAttribute("data-tab-travel-highlight", "");
        motion.highlight = highlight;
      }
      motion.frame = view.requestAnimationFrame(paintHighlight);
    };
    paintHighlight();
  };
  const roots = scope => [ ...(scope.matches(SEGMENTED_PRESS_SELECTOR) ? [scope] : []), ...scope.querySelectorAll(SEGMENTED_PRESS_SELECTOR) ];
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
    const indicator = view.getComputedStyle(element, element.id === "main-tabs" ? "::after" : "::before");
    press.width = parseFloat(indicator.width);
    press.height = parseFloat(indicator.height);
    updatePressShape();
    element.setAttribute("data-segmented-press", "");
    if (!doc.createElement || press.reduceMotion) return;
    const currentPress = press;
    import("./segmentedGlisse.js").then(({ showSegmentedGlisse }) => {
      if (press === currentPress && press?.element === element && element.isConnected) {
        glass = showSegmentedGlisse(element, GLISSE_GROWTH_X, GLISSE_GROWTH_Y);
        glass?.setPull(press.pull);
      }
    }).catch(() => {
      // The flat indicator remains available if the optical layer cannot load.
    });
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
    if (!element || (button?.disabled && !button.matches('.active, [aria-pressed="true"], [aria-selected="true"]'))) return;
    if (press?.element === element && press.down) return;
    clear();
    const scope = element.closest("#main-tabs, #mobile-context-dock, #sidebar") ?? element.parentElement;
    const index = roots(scope).indexOf(element);
    const reduceMotion = Boolean(view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const travelButtons = !reduceMotion && distantTabButtons(element, button);
    press = {
      element, scope, index, kind, reduceMotion, travelling: Boolean(travelButtons),
      contactId: contact?.pointerId ?? contact?.identifier, x: contact?.clientX, y: contact?.clientY,
      dx: 0, dy: 0, pull: 0, down: true, started: view.performance.now()
    };
    if (travel?.element === element) {
      clearTravel();
      // Flush the previous animation before a second, fast tap restarts it.
      if (press.travelling) view.getComputedStyle(element, "::after").animationName;
    }
    if (travelButtons) startTravel(element, travelButtons);
    else markPressed(element);
    // A tap can rebuild the dock. Carry the brief feedback to the same row in
    // the replacement DOM instead of dropping it before the user can see it.
    if (view.MutationObserver) {
      observer = new view.MutationObserver(() => {
        if (!press || press.element.isConnected) return;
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
    // The tab bar carries the same lifted capsule to every tab.
    if (!press?.down || press.element.id === "main-tabs" || press.reduceMotion ||
      press.kind !== kind || !contact ||
      press.contactId !== (contact.pointerId ?? contact.identifier)) return;
    const dx = contact.clientX - press.x;
    const dy = contact.clientY - press.y;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    press.dx = dx;
    press.dy = dy;
    if (!press.travelling) updatePressShape();
  };
  const release = () => {
    if (!press || !press.down) return;
    press.down = false;
    const minimum = glass || press.travelling || press.element.classList.contains("is-dragging") ? 0 : 180;
    timer = view.setTimeout(clear, Math.max(0, minimum - (view.performance.now() - press.started)));
  };
  doc.addEventListener("pointerdown", event => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    start(event.target, "pointer", event);
  }, true);
  // Some sliders consume the move while dragging, so read it in capture.
  doc.addEventListener("pointermove", event => trackPull("pointer", event), true);
  doc.addEventListener("pointermove", () => {
    if (!press?.down || !press.travelling || !press.element.classList.contains("is-dragging")) return;
    // Once the existing tab gesture becomes a drag, lift the normal lens.
    press.travelling = false;
    clearTravel();
    markPressed(press.element);
  });
  doc.addEventListener("animationend", event => {
    if (event.target === travel?.element && event.animationName === "main-tab-travel" && event.pseudoElement === "::after") {
      clearTravel();
    }
  });
  doc.addEventListener("pointerup", release, true);
  doc.addEventListener("pointercancel", clear, true);
  // Touch events also reach disabled selected controls on iOS Safari.
  doc.addEventListener("touchstart", event => {
    if (event.touches.length !== 1) { clear(); return; }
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
  doc.addEventListener("touchcancel", clear, true);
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
  view.addEventListener("blur", clear);
  doc.addEventListener("visibilitychange", () => {
    if (!doc.hidden) return;
    clear();
    clearTravel();
  });
}
