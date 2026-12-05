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
  // Refit the mask in the same frame as the position set by the native range.
  surface.addEventListener("input", updateLens);

  return {
    press(pointerType, bounds) {
      const press = ++revision;
      if (view.matchMedia("(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)").matches) {
        spring.set(0, true);
        return;
      }
      held = true;
      pull.press(pointerType, bounds, updateLens);
      spring.set(1);
      if (lens) return;
      import("./settingsRangeLens.js").then(({ showSettingsRangeLens }) => {
        if (held && press === revision && surface.isConnected) lens = showSettingsRangeLens(surface, lift);
      }).catch(() => {
        // The input and thumb can still move if the filter is unavailable.
      });
    },
    move(dx, dy) {
      if (held) pull.move(dx, dy);
    },
    release() {
      held = false;
      pull.release();
      spring.set(0);
    }
  };
}

export function beginSettingsRangePress(input, event) {
  const surface = input.parentElement;
  const view = surface.ownerDocument.defaultView;
  const thumb = surface.querySelector(".settings-glass-range-thumb");
  const thumbBox = thumb.getBoundingClientRect();
  if (!thumbBox.width || !thumbBox.height) return null;
  let frame = 0;
  const startX = event.clientX;
  const startY = event.clientY;
  let latestX = event.clientX;
  let latestY = event.clientY;
  if (!thumbs.has(surface)) thumbs.set(surface, createRangeThumb(surface));
  const motion = thumbs.get(surface);
  motion.press(event.pointerType, thumbBox);

  function paint() {
    frame = 0;
    motion.move(latestX - startX, latestY - startY);
  }

  surface.dataset.glassRangeDragging = "";
  return {
    id: event.pointerId,
    move(x, y) {
      latestX = x;
      latestY = y;
      if (!frame) frame = view.requestAnimationFrame(paint);
    },
    release() {
      view.cancelAnimationFrame(frame);
      delete surface.dataset.glassRangeDragging;
      motion.release();
    }
  };
}
