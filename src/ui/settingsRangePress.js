import { createGlassThumbPull } from "./glassThumbPull.js";

const thumbPulls = new WeakMap();

export function beginSettingsRangePress(input, event) {
  const surface = input.parentElement;
  const view = surface.ownerDocument.defaultView;
  const thumb = surface.querySelector(".settings-glass-range-thumb");
  const thumbBox = thumb.getBoundingClientRect();
  const bounds = input.getBoundingClientRect();
  const scale = bounds.width / input.offsetWidth || 1;
  const inset = parseFloat(view.getComputedStyle(surface).getPropertyValue("--glass-range-thumb-inset")) * scale;
  const width = bounds.width - 2 * inset;
  if (!(width > 0)) return null;

  const left = bounds.left + inset;
  const distanceFromThumb = event.clientX - (thumbBox.left + thumbBox.width / 2);
  // Keep the grab point when the user starts on the native thumb. A press
  // elsewhere in the track follows the pointer from the start.
  const grab = Math.abs(distanceFromThumb) <= inset ? distanceFromThumb : 0;
  let active = true;
  let frame = 0;
  const startX = event.clientX;
  const startY = event.clientY;
  let latestX = event.clientX;
  let latestY = event.clientY;
  let optics = null;
  if (!thumbPulls.has(surface)) thumbPulls.set(surface, createGlassThumbPull(surface));
  const pull = thumbPulls.get(surface);
  pull.press(event.pointerType, thumbBox, () => optics?.update());

  function paint() {
    frame = 0;
    const position = Math.max(0, Math.min(1, (latestX - grab - left) / width));
    surface.style.setProperty("--glass-range-drag-position", position);
    pull.move(latestX - startX, latestY - startY);
    optics?.update();
  }

  surface.dataset.glassRangeDragging = "";
  paint();
  if (!view.matchMedia("(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active)").matches) {
    import("./settingsRangeLens.js").then(({ showSettingsRangeLens }) => {
      if (active && surface.isConnected) optics = showSettingsRangeLens(surface);
    }).catch(() => {
      // The slider's native input and glass thumb are independent of the lens.
    });
  }
  return {
    id: event.pointerId,
    move(x, y) {
      latestX = x;
      latestY = y;
      if (!frame) frame = view.requestAnimationFrame(paint);
    },
    release() {
      active = false;
      pull.release();
      view.cancelAnimationFrame(frame);
      delete surface.dataset.glassRangeDragging;
      surface.style.removeProperty("--glass-range-drag-position");
      optics?.destroy();
    }
  };
}
