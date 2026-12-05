import { createSpring, prefersReducedMotion } from "../vendor/glisse/spring.ts";
import { glassPullFeel, glassPullMotion, glassPullScale } from "./glassPullMotion.js";

const MAX_STRETCH = 0.10;
const limitStretch = (value) => Math.max(-MAX_STRETCH, Math.min(MAX_STRETCH, value));

export function createGlassThumbPull(surface) {
  let feel = glassPullFeel("mouse");
  let width = 0;
  let height = 0;
  let repaint = null;
  let target = 0;
  const spring = createSpring(0, ...feel.release, (value) => {
    const [sx, sy] = glassPullScale(limitStretch(value));
    surface.style.setProperty("--glass-thumb-pull-x", sx);
    surface.style.setProperty("--glass-thumb-pull-y", sy);
    repaint?.();
  });

  return {
    press(pointerType, size, onFrame) {
      feel = glassPullFeel(pointerType);
      width = prefersReducedMotion() ? 0 : size.width;
      height = size.height;
      repaint = onFrame;
      spring.tune(...feel.press);
    },
    move(dx, dy) {
      if (!(width > 0 && height > 0)) return;
      const { stretch } = glassPullMotion(width, height, dx, dy, 1);
      const next = limitStretch(stretch);
      if (next === target) return;
      target = next;
      spring.set(next);
    },
    release() {
      repaint = null;
      spring.tune(...feel.release);
      if (target === 0) return;
      target = 0;
      spring.set(0);
    }
  };
}
