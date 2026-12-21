import { createBackdropLens, createLens } from "../vendor/glisse/lens.ts";
import { fitSelectionRim } from "../vendor/glisse/selection.ts";
import { createSpring } from "../vendor/glisse/spring.ts";
import { glassPullScale } from "./glassPullMotion.js";
import { readSegmentIndicatorOffset } from "./segmentedPress.js";

// Glisse's Tab Bar and Segmented Control use separate surfaces for the
// rail, the lifted glass and the ink. Keep the real buttons as hit targets.
const segmentOptics = { strength: 0.3, dispersion: 0.1, depth: 2.5, dome: 0, splay: 1, lightLifts: true };
const tabOptics = { strength: 0.2, dispersion: 4, depth: 4, dome: 0, splay: 1, ink: true, blur: 3, lightLifts: true };
// Solid-colour tab labels only need one set of displacement passes.
const tabLabelOptics = { ...tabOptics, dispersion: 0 };
const activeLenses = new WeakMap();
const unit = (value) => Math.max(0, Math.min(1, value));

function makeLayer(document, className) {
  const layer = document.createElement("span");
  layer.className = className;
  layer.setAttribute("aria-hidden", "true");
  return layer;
}

function drawLabels(root, labels, ink, tabBar) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  const frame = labels.getBoundingClientRect();
  const scale = frame.width / labels.offsetWidth || 1;
  const layer = document.createDocumentFragment();

  for (const button of root.querySelectorAll("button")) {
    const rect = button.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const text = tabBar ? button.querySelector(".tab-button-label") ?? button : button;
    const style = view.getComputedStyle(text);
    const label = document.createElement("span");
    label.className = "segmented-glisse-label";
    Object.assign(label.style, {
      left: `${(rect.left - frame.left) / scale}px`,
      top: `${(rect.top - frame.top) / scale}px`,
      width: `${rect.width / scale}px`,
      height: `${rect.height / scale}px`,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      letterSpacing: style.letterSpacing,
      lineHeight: style.lineHeight
    });
    if (tabBar) {
      const icon = document.createElement("span");
      icon.className = "segmented-glisse-icon";
      icon.style.setProperty("--tab-icon", view.getComputedStyle(button).getPropertyValue("--tab-icon"));
      label.append(icon);
      if (button.matches(".has-eew-alert")) {
        const badge = document.createElement("span");
        badge.className = "segmented-glisse-alert";
        label.append(badge);
      }
    }
    label.append(text.textContent);
    layer.append(label);
  }
  ink.replaceChildren(layer.cloneNode(true));
  labels.replaceChildren(layer);
}

export function showSegmentedGlisse(root, growthX, growthY, { travelling = false } = {}) {
  const document = root.ownerDocument;
  if (document.documentElement.dataset.glassEffects === "off") return null;
  const view = document.defaultView;
  if (!view || view.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return null;

  const tabBar = root.id === "main-tabs";
  const earthquakeTab = tabBar ? root.querySelector('button[data-tab="earthquake"]') : null;
  if (!travelling && root.closest(".is-switch-changing")) return null;
  const activeLens = activeLenses.get(root);
  if (activeLens) {
    if (!travelling) activeLens.press();
    return activeLens;
  }

  const pseudo = tabBar ? "::after" : "::before";
  const bounds = root.getBoundingClientRect();
  const vertical = tabBar && bounds.height > bounds.width;
  const tabOffsetProperty = vertical ? "--tab-indicator-y" : "--tab-indicator-x";
  const readTransform = (style) => new view.DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
  const getOffset = (style) => readSegmentIndicatorOffset(style, vertical);
  const initial = view.getComputedStyle(root, pseudo);
  const width = parseFloat(initial.width);
  const height = parseFloat(initial.height);
  if (!(width > 0 && height > 0)) return null;
  const initialTransform = readTransform(initial);

  const probe = makeLayer(document, "segmented-glisse-probe");
  const rim = makeLayer(document, "segmented-glisse-rim");
  const labels = makeLayer(document, "segmented-glisse-labels");
  const ink = makeLayer(document, "segmented-glisse-labels segmented-glisse-ink");
  probe.append(rim);
  root.append(probe, labels, ink);
  const light = document.documentElement.dataset.theme === "light";
  const options = tabBar ? tabLabelOptics : light ? tabOptics : segmentOptics;
  const lens = createLens(probe, ink, options, labels);
  // The upstream backdrop displacement is supported by Chromium. The
  // foreground label displacement and the drawn rim work on WebKit too.
  const bendsBackdrop = light && /Chrom(?:e|ium)\//.test(view.navigator.userAgent);
  const backdrop = bendsBackdrop ? createBackdropLens(probe, tabOptics) : null;
  let frame = 0;
  let lift = unit((initialTransform.a - 1) * width / growthX);
  let offset = getOffset(initial);
  let target = offset;
  let releasing = false;
  let settling = false;
  let disposed = false;
  let visible = false;
  let pose = "";
  let shape = "";
  let layout = "";
  let paintedLift = -1;
  let inkBounds;
  let stretch = 0;
  let stretchTarget = 0;
  const liftSpring = createSpring(lift, 576, 44.2, (amount) => { lift = amount; });
  const stretchSpring = createSpring(0, 576, 44.2, (amount) => { stretch = amount; });
  const slideSpring = tabBar ? null : createSpring(offset, 2500, 94, (position) => { offset = position; });
  const settleLift = () => {
    settling = true;
    liftSpring.tune(676, 47.8);
    liftSpring.set(0);
  };

  const destroy = () => {
    if (disposed) return;
    disposed = true;
    view.cancelAnimationFrame(frame);
    liftSpring.stop();
    stretchSpring.stop();
    slideSpring?.stop();
    lens.destroy();
    backdrop?.destroy();
    root.removeAttribute("data-segmented-glisse");
    root.removeAttribute("data-segmented-lensing");
    probe.remove();
    labels.remove();
    ink.remove();
    activeLenses.delete(root);
  };

  const schedulePaint = () => {
    if (frame) return;
    frame = view.requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  };
  const paint = (indicator = view.getComputedStyle(root, pseudo), nextOffset = getOffset(indicator)) => {
    const travelling = root.hasAttribute("data-tab-travel");
    if (disposed) return;
    if (!root.isConnected || document.hidden || (!travelling && root.closest(".is-switch-changing"))) {
      destroy();
      return;
    }
    if (tabBar || travelling) {
      // Follow the same transition as the flat indicator through presses,
      // rapid retargets and release. Lift has its own independent spring.
      offset = nextOffset;
      target = tabBar ? parseFloat(indicator.getPropertyValue(tabOffsetProperty)) || 0 : nextOffset;
    } else if (nextOffset !== target) {
      target = nextOffset;
      slideSpring.set(target, root.classList.contains("is-dragging"));
    }
    const arrived = Math.abs(target - offset) <= 0.15;
    if (!travelling && releasing && arrived) {
      // Keep the lifted rim visible until the tab underneath it is reached.
      if (!settling) settleLift();
      else if (lift < 0.002 && Math.abs(stretch) < 0.002) {
        destroy();
        return;
      }
    }
    const width = parseFloat(indicator.width);
    const height = parseFloat(indicator.height);
    if (!(width > 0 && height > 0)) {
      destroy();
      return;
    }
    let amount = unit(lift);
    let [sx, sy] = glassPullScale(stretch);
    if (travelling) {
      // Use the animated shape as well as the position of the CSS indicator.
      const arrival = readTransform(indicator);
      sx = (parseFloat(indicator.scale) || 1) * arrival.a;
      sy = arrival.d;
      amount = root.hasAttribute("data-tab-travel-settling")
        ? unit((sy - 1) / parseFloat(indicator.getPropertyValue("--segmented-travel-grow-y")))
        : unit(0.55 + (sy - 1) * 3);
    } else {
      sx *= 1 + growthX * amount / width;
      sy *= 1 + growthY * amount / height;
    }
    const transform = `translate3d(${vertical ? 0 : offset}px, ${vertical ? offset : 0}px, 0) scale(${sx}, ${sy})`;
    const currentShape = `${indicator.width}/${indicator.height}/${indicator.borderRadius}`;
    const currentPose = `${indicator.left}/${indicator.top}/${transform}`;
    // The earthquake button can change modes while the real icon is hidden by the lens.
    const volcanoMode = earthquakeTab?.classList.contains("is-volcano-mode");
    const currentLayout = `${root.offsetWidth}/${root.offsetHeight}/${currentShape}/${volcanoMode}`;
    const layoutChanged = currentLayout !== layout;
    if (layoutChanged) {
      drawLabels(root, labels, ink, tabBar);
      inkBounds = { left: ink.offsetLeft, top: ink.offsetTop, width: ink.offsetWidth, height: ink.offsetHeight };
      layout = currentLayout;
    }
    const left = parseFloat(indicator.left);
    const top = parseFloat(indicator.top);
    const position = travelling && Number.isFinite(left + top) ? {
      contentWidth: inkBounds.width,
      contentHeight: inkBounds.height,
      left: left - inkBounds.left + (vertical ? 0 : offset) - width * (sx - 1) / 2,
      top: top - inkBounds.top + (vertical ? offset : 0) - height * (sy - 1) / 2,
      width: width * sx,
      height: height * sy
    } : undefined;
    if (currentShape !== shape) {
      probe.style.width = indicator.width;
      probe.style.height = indicator.height;
      probe.style.borderRadius = indicator.borderRadius;
      fitSelectionRim(probe);
      backdrop?.refit();
    }
    if (currentPose !== pose) {
      probe.style.left = indicator.left;
      probe.style.top = indicator.top;
      probe.style.transform = transform;
      probe.style.setProperty("--lg-lift-y", sy);
    }
    if (amount !== paintedLift) {
      probe.style.setProperty("--lg-lift", amount);
      const under = unit((amount - 0.5) / 0.5);
      probe.style.setProperty("--lg-under", under);
      probe.style.setProperty("--lg-rest", unit(1 - amount / 0.5));
      backdrop?.update(under);
    }
    if (!visible && amount > 0.01) {
      lens.update(amount, position);
      lens.setActive(true);
      if (ink.style.filter) {
        visible = true;
        root.setAttribute("data-segmented-lensing", "");
      }
    } else if (visible) {
      if (currentShape !== shape) lens.refit();
      if (currentPose !== pose || amount !== paintedLift || layoutChanged) lens.update(amount, position);
    }
    shape = currentShape;
    pose = currentPose;
    paintedLift = amount;
    if (!travelling) schedulePaint();
  };

  const controls = {
    press() {
      releasing = false;
      settling = false;
      liftSpring.tune(576, 44.2);
      liftSpring.set(1);
      stretchSpring.tune(576, 44.2);
      slideSpring?.set(offset, true);
      slideSpring?.tune(2500, 94);
      schedulePaint();
    },
    paintTravel(indicator, offset) {
      if (frame) {
        view.cancelAnimationFrame(frame);
        frame = 0;
      }
      paint(indicator, offset);
    },
    setPull(amount) {
      if (amount === stretchTarget) return;
      stretchTarget = amount;
      stretchSpring.set(amount);
    },
    release() {
      if (disposed) return;
      if (document.hidden) {
        destroy();
        return;
      }
      releasing = true;
      stretchSpring.tune(230, 23.7);
      controls.setPull(0);
      slideSpring?.tune(1024, 58.9);
    },
    destroy
  };
  activeLenses.set(root, controls);
  root.setAttribute("data-segmented-glisse", "");
  if (!travelling) controls.press();
  try {
    paint();
  } catch (error) {
    destroy();
    throw error;
  }
  return controls;
}
