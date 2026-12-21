import { createSpring, prefersReducedMotion } from "../vendor/glisse/spring.ts";
import { createGlassThumbPull } from "./glassThumbPull.js";

// Glisse Switch, ported to the app's native buttons (MIT).
// https://github.com/0kzh/glisse/blob/main/src/switch.tsx
export const GLASS_SWITCH_SELECTOR = "button.settings-switch, .weather-distribution-toggle-choices button[role='switch']";
const optics = { strength: 0.45, dispersion: 1, depth: 2, dome: 6, splay: 0.4 };
const drawnOptics = { depth: 0.35, bend: 0.6, dispersion: 0.5, blur: 1, zoom: 0.9, saturate: 1.45, rim: 0.9 };
const clamp = (value) => Math.min(1, Math.max(0, value));
const checked = (button) => Number(button.getAttribute("aria-checked") === "true");
const track = '<span class="glass-switch-track"><span class="glass-switch-fill"></span></span>';
const markup = `<span class="glass-switch-visual" aria-hidden="true">
  <span class="glass-switch-bed">${track}</span>
  <span class="glass-switch-bed glass-switch-inset">${track}</span>
  <span class="glass-switch-thumb"><span class="glass-switch-face"></span></span>
</span>`;

function mountSwitch(button) {
  button.insertAdjacentHTML("beforeend", markup);
  const visual = button.querySelector(".glass-switch-visual");
  const thumb = visual.querySelector(".glass-switch-thumb");
  const base = visual.querySelector(".glass-switch-bed");
  const track = base.querySelector(".glass-switch-track");
  const inset = visual.querySelector(".glass-switch-inset");
  const view = button.ownerDocument.defaultView;
  const initial = checked(button);
  let held = false;
  let liftValue = 0;
  let lens = null;
  let revision = 0;

  function updateLens() {
    if (!lens) return;
    if (!button.isConnected || (!held && liftValue < 0.01)) {
      lens.destroy();
      lens = null;
      delete visual.dataset.glassSwitchLensing;
      return;
    }
    lens.update();
  }

  const position = createSpring(initial, 1000, 80, (value) => {
    visual.style.setProperty("--glass-switch-position", value);
    updateLens();
  });
  const color = createSpring(initial, 1000, 80, (value) => {
    visual.style.setProperty("--glass-switch-fill", clamp(value));
  });
  const pull = createGlassThumbPull(visual);
  const lift = createSpring(0, 2000, 80, (value) => {
    liftValue = value;
    visual.style.setProperty("--glass-switch-lift", clamp(value));
    updateLens();
  });

  function sync() {
    if (held) return;
    const value = checked(button);
    position.set(value);
    color.set(value);
  }

  async function liftLens(press) {
    const { createLens, boxUnits } = await import("../vendor/glisse/lens.ts");
    // Glisse draws the small switch lens on a canvas in WebKit and uses the
    // SVG filter elsewhere. Both paths replace the track under the thumb.
    const drawing = boxUnits() ? await import("../vendor/glisse/optics.ts") : null;
    if (!held || revision !== press || !visual.isConnected) return;
    const filtered = () => createLens(thumb, inset, optics, base);
    const next = drawing?.drawsGlass() ? drawing.createOpticLens(thumb, null, optics, {
      layers: () => [track, track.firstElementChild],
      replaces: base,
      tune: drawnOptics,
      instead: filtered
    }) : filtered();
    try {
      next.setActive(true);
      if (inset.style.filter || thumb.hasAttribute("data-drawn")) {
        lens = next;
        visual.dataset.glassSwitchLensing = "";
      } else next.destroy();
    } catch (error) {
      next.destroy();
      throw error;
    }
  }

  return {
    visual,
    sync,
    press(pointerType, bounds) {
      if (button.ownerDocument.documentElement.dataset.glassEffects === "off") return;
      held = true;
      pull.press(pointerType, bounds, updateLens);
      if (prefersReducedMotion()) return;
      lift.set(1);
      if (lens || view.matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)").matches) return;
      void liftLens(++revision).catch(() => {
        // The lifted CSS surface remains available without a filter.
      });
    },
    movePull: pull.move,
    drag(progress) {
      position.set(clamp(progress));
      color.set(Number(progress > 0.5));
    },
    release() {
      held = false;
      lift.set(0);
      pull.release();
      sync();
    }
  };
}

export function setupGlassSwitches(doc, onTouchMove) {
  const controls = new WeakMap();
  function controlFor(button) {
    if (!controls.has(button)) {
      controls.set(button, mountSwitch(button));
      button.addEventListener("touchmove", onTouchMove, { passive: false });
    }
    return controls.get(button);
  }

  doc.querySelectorAll(GLASS_SWITCH_SELECTOR).forEach(controlFor);
  const observer = new doc.defaultView.MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "attributes") {
        if (change.oldValue !== change.target.getAttribute("aria-checked")) controls.get(change.target)?.sync();
        continue;
      }
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1 || !node.isConnected) continue;
        if (node.matches(GLASS_SWITCH_SELECTOR)) controlFor(node);
        if (node.firstElementChild) node.querySelectorAll(GLASS_SWITCH_SELECTOR).forEach(controlFor);
      }
    }
  });
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-checked"], attributeOldValue: true });
  return controlFor;
}
