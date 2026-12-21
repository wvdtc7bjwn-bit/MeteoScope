import { createSpring } from "../vendor/glisse/spring.ts";
import { createGlassThumbPull } from "./glassThumbPull.js";

const thumbs = new WeakMap();
const clamp = (value) => Math.max(0, Math.min(1, value));

function createRangeThumb(surface) {
  const view = surface.ownerDocument.defaultView;
  const pull = createGlassThumbPull(surface);
  let held = false;
  let revision = 0;
  let lift = 0;
  let lens = null;

  function updateLens() {
    if (!lens) return;
    if ((!held && lift < 0.005) || !surface.isConnected) {
      lens.destroy();
      lens = null;
    } else {
      lens.update(lift);
    }
  }

  const spring = createSpring(0, 720, 54, (value) => {
    lift = clamp(value);
    surface.style.setProperty("--glass-range-lift", lift);
    updateLens();
  });
  // Keep keyboard and native range changes in sync with the lens as well.
  surface.addEventListener("input", updateLens);

  return {
    press(pointerType, bounds) {
      const press = ++revision;
      if (surface.ownerDocument.documentElement.dataset.glassEffects === "off" || view.matchMedia("(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)").matches) {
        spring.set(0, true);
        return;
      }
      held = true;
      pull.press(pointerType, bounds, updateLens);
      spring.set(1);
      if (lens) return;
      import("./glassRangeLens.js").then(({ showGlassRangeLens }) => {
        if (held && press === revision && surface.isConnected) lens = showGlassRangeLens(surface, lift);
      }).catch(() => {
        // The input and thumb can still move if the filter is unavailable.
      });
    },
    move(dx, dy) {
      if (!held) return;
      pull.move(dx, dy);
      // The thumb spring calls updateLens when its shape changes.
    },
    release() {
      held = false;
      pull.release();
      spring.set(0);
    }
  };
}

export function beginGlassRangePress(input, event) {
  const surface = input.parentElement;
  const thumb = surface.querySelector(".glass-range-thumb");
  const thumbBox = thumb.getBoundingClientRect();
  if (!thumbBox.width || !thumbBox.height) return null;
  const startX = event.clientX;
  const startY = event.clientY;
  if (!thumbs.has(surface)) thumbs.set(surface, createRangeThumb(surface));
  const motion = thumbs.get(surface);
  motion.press(event.pointerType, thumbBox);

  surface.dataset.glassRangeDragging = "";
  return {
    id: event.pointerId,
    move(x, y) {
      motion.move(x - startX, y - startY);
    },
    release() {
      delete surface.dataset.glassRangeDragging;
      motion.release();
    }
  };
}
