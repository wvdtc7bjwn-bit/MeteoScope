import { createLens } from "../vendor/glisse/lens.ts";
import { fitSelectionRim } from "../vendor/glisse/selection.ts";

// Keep the boundary between the two rail colors legible under the small lens.
const optics = { strength: 0.38, dispersion: 0.2, depth: 2, dome: 5, splay: 0.5, paintsLight: true };

export function showGlassRangeLens(surface, lift) {
  const thumb = surface.querySelector(".glass-range-thumb");
  const base = surface.querySelector(".glass-range-bed");
  const magnified = surface.querySelector(".glass-range-magnified");
  const view = surface.ownerDocument.defaultView;
  if (surface.querySelector("[data-glass-range-rim]")) fitSelectionRim(thumb);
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
