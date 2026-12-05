import { createLens } from "../vendor/glisse/lens.ts";

// Glisse Slider's magnified copy of the rail sits inside its lifted thumb.
const optics = { strength: 0.75, dispersion: 0.65, depth: 2, dome: 5, splay: 0.5 };

export function showSettingsRangeLens(surface) {
  const thumb = surface.querySelector(".settings-glass-range-thumb");
  const base = surface.querySelector(".settings-glass-range-bed");
  const magnified = surface.querySelector(".settings-glass-range-magnified");
  const view = surface.ownerDocument.defaultView;
  const lens = createLens(thumb, magnified, optics, base);
  let frame = 0;
  const update = () => {
    if (frame) return;
    frame = view.requestAnimationFrame(() => {
      frame = 0;
      lens.update();
    });
  };
  try {
    lens.setActive(true);
    update();
    surface.addEventListener("transitionend", update);
  } catch (error) {
    lens.destroy();
    throw error;
  }
  return {
    update: () => lens.update(),
    destroy() {
      view.cancelAnimationFrame(frame);
      surface.removeEventListener("transitionend", update);
      lens.destroy();
    }
  };
}
