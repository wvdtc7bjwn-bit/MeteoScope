import { alongRimMap, GLASS } from "../vendor/glisse/button.ts";
import { fitBackdropLens, shapeOf } from "../vendor/glisse/lens.ts";
import { setupGlassButtonPull } from "./glassButtonPull.js";

const glassSelector = "[data-map-glass-control]";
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
  let frame = 0;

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
        fitBackdropLens(control, GLASS);
        const lens = control.style.getPropertyValue("--lg-filter");
        if (lens) control.style.setProperty("--map-glass-filter", soften === "none" ? "none" : `${soften} ${lens}`);
      }
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(css, { attributes: true, attributeFilter: ["data-theme", "data-surface-appearance", "style"] });
  if (typeof ResizeObserver === "function") {
    const resize = new ResizeObserver(schedule);
    controls.forEach((control) => resize.observe(control));
  }
  for (const control of controls) control.addEventListener("transitionend", schedule);
  reduction.addEventListener?.("change", schedule);
  document.addEventListener("visibilitychange", schedule);
  schedule();
}
