import { createLens } from "../vendor/glisse/lens.ts";

// Keep the boundary between the two rail colors legible under the small lens.
const optics = { strength: 0.38, dispersion: 0.2, depth: 2, dome: 5, splay: 0.5, paintsLight: true };

export function showSettingsRangeLens(surface, lift) {
  const thumb = surface.querySelector(".settings-glass-range-thumb");
  const base = surface.querySelector(".settings-glass-range-bed");
  const magnified = surface.querySelector(".settings-glass-range-magnified");
  const view = surface.ownerDocument.defaultView;
  const lens = createLens(thumb, magnified, optics, base);
  let frame = 0;
  let amount = lift;
  try {
    lens.update(lift);
    lens.setActive(true);
  } catch (error) {
    lens.destroy();
    throw error;
  }
  return {
    update(next) {
      amount = next;
      if (frame) return;
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        lens.update(amount);
      });
    },
    destroy() {
      view.cancelAnimationFrame(frame);
      lens.destroy();
    }
  };
}
