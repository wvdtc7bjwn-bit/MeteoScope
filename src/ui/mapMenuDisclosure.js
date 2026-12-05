import { mapMenuPose } from "../vendor/glisse/menuMotion.js";
import { createSpring } from "../vendor/glisse/spring.ts";

export function createMapMenuDisclosure(root, toggle, content, {
  closedLabel, openLabel, relatedTrigger = "", trailing = false, onChange
}) {
  const doc = root.ownerDocument;
  const view = doc?.defaultView;
  let open = false;
  let motion = null;
  let trigger = null;
  root.setAttribute("data-map-menu", "");

  const layout = (expanded) => {
    root.classList.toggle("collapsed", !expanded);
    root.classList.toggle("is-open", expanded);
    content.hidden = !expanded;
  };

  const updateAria = () => {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? openLabel : closedLabel);
    toggle.title = open ? openLabel : closedLabel;
    content.setAttribute("aria-hidden", String(!open));
    content.inert = !open;
    onChange?.(open);
  };

  const settle = () => {
    motion?.stop();
    motion = null;
    layout(open);
  };

  const createElement = (className) => {
    const element = doc.createElement("div");
    element.className = className;
    return element;
  };

  function keepFocus(move) {
    const focused = doc.activeElement;
    const restore = focused === toggle || content.contains(focused);
    move();
    if (restore) focused.focus({ preventScroll: true });
  }

  const captureTrigger = () => {
    const iconStyle = view.getComputedStyle(toggle, trailing ? "::before" : "::after");
    return {
      width: root.clientWidth, height: root.clientHeight,
      fill: view.getComputedStyle(root).backgroundColor,
      icon: {
        width: iconStyle.width, height: iconStyle.height,
        background: iconStyle.background, borderRadius: iconStyle.borderRadius,
        boxShadow: iconStyle.boxShadow, mask: iconStyle.mask, webkitMask: iconStyle.webkitMask
      }
    };
  };

  const startMotion = (initial) => {
    const style = view.getComputedStyle(root);
    const to = {
      width: root.clientWidth, height: root.clientHeight,
      radius: parseFloat(style.borderTopLeftRadius) || 14
    };
    if (!trigger?.width || !trigger.height || to.width <= trigger.width || to.height <= trigger.height) return null;

    const surface = createElement("map-menu-morph-surface");
    const glyph = createElement("map-menu-morph-glyph");
    const icon = doc.createElement("span");
    const body = createElement("map-menu-morph-content");
    const hit = createElement("map-menu-morph-hit");
    for (const element of [surface, glyph, hit]) element.setAttribute("aria-hidden", "true");
    Object.assign(icon.style, trigger.icon);
    glyph.append(icon);
    for (const element of [glyph, hit]) {
      element.style.width = `${trigger.width}px`;
      element.style.height = `${trigger.height}px`;
    }
    surface.style.setProperty("--map-menu-trigger-fill", trigger.fill);
    body.style.padding = style.padding;
    root.style.setProperty("--map-menu-width", style.width);
    root.style.setProperty("--map-menu-height", style.height);
    root.dataset.mapMenuMorph = trailing ? "end" : "start";
    root.append(surface, body, glyph, hit);
    keepFocus(() => body.append(toggle, content));
    hit.addEventListener("click", () => setOpen(!open));

    let active = true;
    const spring = createSpring(initial, 600, 46, (value) => {
      if (!active) return;
      if (open ? value >= 0.999 : value <= 0) {
        settle();
        return;
      }
      const pose = mapMenuPose(value, trigger, to, trailing, !open);
      Object.assign(surface.style, {
        width: `${pose.width}px`, height: `${pose.height}px`, borderRadius: pose.radius,
        transform: `translate(${pose.left}px, ${pose.top}px) rotate(${pose.lean}deg)`
      });
      surface.style.setProperty("--map-menu-glass-mix", `${pose.glassMix * 100}%`);
      glyph.style.opacity = pose.glyphOpacity;
      glyph.style.transform = pose.glyphTransform;
      Object.assign(body.style, {
        opacity: pose.contentOpacity,
        transform: pose.contentTransform,
        clipPath: pose.contentClip,
        filter: pose.contentBlur
      });
    });
    return {
      set(expanded) {
        root.dataset.mapMenuMotion = expanded ? "opening" : "closing";
        spring.tune(expanded ? 600 : 121, expanded ? 46 : 15.4);
        spring.paint();
        if (active) spring.set(expanded ? 1 : 0);
      },
      stop() {
        active = false;
        spring.stop();
        keepFocus(() => root.prepend(toggle, content));
        surface.remove();
        body.remove();
        glyph.remove();
        hit.remove();
        delete root.dataset.mapMenuMotion;
        delete root.dataset.mapMenuMorph;
        root.style.removeProperty("--map-menu-width");
        root.style.removeProperty("--map-menu-height");
      }
    };
  };

  function setOpen(expanded, { animate = true } = {}) {
    if (expanded === open && animate) return;
    const wasOpen = open;
    open = expanded;
    updateAria();
    if (!animate || !view || root.hidden || doc.hidden || view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle();
      return;
    }
    if (!motion) {
      if (open) trigger = captureTrigger();
      layout(true);
      motion = startMotion(wasOpen ? 1 : 0);
    }
    if (motion) motion.set(open);
    else settle();
  }

  toggle.addEventListener("click", () => setOpen(!open));
  doc?.addEventListener("pointerdown", (event) => {
    if (!open || root.contains(event.target) || (relatedTrigger && event.target.closest?.(relatedTrigger))) return;
    setOpen(false);
  }, true);
  doc?.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || !open) return;
    event.preventDefault();
    setOpen(false);
    toggle.focus({ preventScroll: true });
  });
  view?.addEventListener("resize", () => { if (motion) settle(); });
  setOpen(false, { animate: false });
  return {
    get open() { return open; },
    close: () => setOpen(false, { animate: false }),
    toggle: () => {
      if (!root.hidden) setOpen(!open);
      return open;
    }
  };
}
