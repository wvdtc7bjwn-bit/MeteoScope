import { alongRimMap, GLASS } from "../vendor/glisse/button.ts";
import { createBackdropLens, fitBackdropLens, shapeOf } from "../vendor/glisse/lens.ts";
import { setupGlassButtonPull } from "./glassButtonPull.js";

const glassSelector = "[data-map-glass-control]";
const mapButtonOptics = { ...GLASS, strength: 3.1, dispersion: 0.35 };
const panelOptics = { ...GLASS, depth: 12, relative: false, strength: 1.6, dispersion: 0.15, maxMapPixels: 24000 };
const rimImages = new Map();

function rimImage(shape, shine, density) {
  const key = [shape.width, shape.height, shape.radius, shape.exponent, shine, density].join("/");
  const cached = rimImages.get(key);
  if (cached) return cached;
  const { columns, rows, data } = alongRimMap(shape, shine, density);
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const pixels = context.createImageData(columns, rows);
  pixels.data.set(data);
  context.putImageData(pixels, 0, 0);
  const image = `url("${canvas.toDataURL()}")`;
  rimImages.set(key, image);
  return image;
}

export function setupMapGlassButtons() {
  const controls = [...document.querySelectorAll(glassSelector)];
  if (!controls.length) return;
  controls.forEach(setupGlassButtonPull);
  const css = document.documentElement;
  const reduction = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");
  const refracts = /Chrom(?:e|ium)\//.test(navigator.userAgent);
  const fitted = new WeakMap();
  const panels = refracts ? [...document.querySelectorAll("#main-tabs, #mobile-context-dock")] : [];
  const panelLenses = new Map();
  let frame = 0;
  let panelFitTimer;

  const paint = () => {
    frame = 0;
    if (document.hidden || reduction.matches || css.dataset.surfaceAppearance === "opaque") return;
    for (const control of controls) {
      // The expanded panel has its own frost. Fit the optical rim once the
      // circular trigger has returned to its final size.
      if (control.tagName === "SECTION" && !control.classList.contains("collapsed")) continue;
      if (control.getAnimations?.().some((motion) => ["width", "max-height", "border-radius"].includes(motion.transitionProperty))) continue;
      const style = getComputedStyle(control);
      const shape = shapeOf(control, style);
      if (!shape) continue;
      const shine = parseFloat(style.getPropertyValue("--map-glass-rim-shine")) || 0.13;
      const density = Math.min(devicePixelRatio || 1, 2);
      const soften = style.getPropertyValue("--map-glass-soften").trim();
      const key = [shape.width, shape.height, shape.radius, shape.exponent, shine, density, soften].join("/");
      if (fitted.get(control) === key) continue;
      fitted.set(control, key);
      const rim = rimImage(shape, shine, density);
      if (rim) control.style.setProperty("--map-glass-rim", rim);
      if (refracts) {
        fitBackdropLens(control, mapButtonOptics);
        const lens = control.style.getPropertyValue("--lg-filter");
        if (lens) {
          // Bend the map first so blur controls the finish without erasing the lens.
          const filter = soften && soften !== "none" ? `${lens} ${soften}` : lens;
          control.style.setProperty("--map-glass-filter", filter);
        }
      }
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };

  function schedulePanelFit() {
    if (!panels.length) return;
    clearTimeout(panelFitTimer);
    const appearance = css.dataset.surfaceAppearance;
    if (document.hidden || reduction.matches || appearance === "opaque" || appearance === "translucent") return;

    // Refitting the two larger displacement maps can wait until the layout settles.
    panelFitTimer = setTimeout(() => {
      for (const panel of panels) {
        const shape = shapeOf(panel);
        if (!shape) continue;
        const key = [shape.width, shape.height, shape.radius, shape.exponent, devicePixelRatio].join("/");
        const existing = panelLenses.get(panel);
        if (existing?.key === key) continue;
        const lens = existing?.lens ?? createBackdropLens(panel, panelOptics, "--ui-panel-refraction");
        lens.update(1);
        lens.refit();
        panelLenses.set(panel, { lens, key });
      }
    }, 120);
  }

  const refresh = () => {
    schedule();
    schedulePanelFit();
  };
  const observer = new MutationObserver(refresh);
  observer.observe(css, { attributes: true, attributeFilter: ["data-theme", "data-surface-appearance", "style"] });
  if (typeof ResizeObserver === "function") {
    const resize = new ResizeObserver((entries) => {
      if (entries.some(({ target }) => panels.includes(target))) schedulePanelFit();
      if (entries.some(({ target }) => !panels.includes(target))) schedule();
    });
    controls.forEach((control) => resize.observe(control));
    panels.forEach((panel) => resize.observe(panel));
  }
  for (const control of controls) control.addEventListener("transitionend", schedule);
  reduction.addEventListener?.("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("resize", schedulePanelFit);
  refresh();
}
