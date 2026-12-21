const MODAL_SELECTOR = ".warning-modal";
const SCROLL_BODY = '.warning-modal-panel > :is([class$="-body"], .feedback-form), #warning-modal-content > .warning-modal-body';
const OPENING_MS = 320;

// Glisse Modal uses Dialog's glass Card. Reuse its optics on the existing
// panel while each feature keeps control of focus, dismissal and content.
export function setupGlisseModals() {
  document.addEventListener("scroll", ({ target }) => {
    if (!target.matches?.(SCROLL_BODY)) return;
    const scrolled = target.scrollTop > 1;
    if (target.hasAttribute("data-glisse-scrolled") !== scrolled) {
      target.toggleAttribute("data-glisse-scrolled", scrolled);
    }
  }, { capture: true, passive: true });

  if (!/Chrom(?:e|ium)\//.test(navigator.userAgent) || !CSS.supports("backdrop-filter", 'url("#glass")')) return;

  const root = document.documentElement;
  const reducedTransparency = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");
  let activePanel = null;
  let activeLens = null;
  let pendingFit = 0;
  let revision = 0;

  const fit = async (panel, request) => {
    try {
      const [{ createBackdropLens, flat }, { GLASS }] = await Promise.all([
        import("../vendor/glisse/lens.ts"), import("../vendor/glisse/button.ts")
      ]);
      if (request !== revision || panel !== activePanel || flat(panel)) return;
      // Fit only the frontmost, settled panel. A lower-res displacement map
      // keeps the large modal from costing as much per pixel as a small button.
      activeLens ??= createBackdropLens(panel, { ...GLASS, maxMapPixels: 160_000 });
      activeLens.refit();
      activeLens.update(1);
    } catch {
      if (request !== revision) return;
      activeLens?.destroy();
      activeLens = null;
    }
  };

  const scheduleFit = () => {
    clearTimeout(pendingFit);
    const request = ++revision;
    if (activePanel) pendingFit = setTimeout(fit, OPENING_MS, activePanel, request);
  };

  const synchronize = () => {
    let panel = null;
    const standard = root.dataset.glassEffects !== "off" && !["opaque", "translucent"].includes(root.dataset.surfaceAppearance);
    if (standard && !document.hidden && !reducedTransparency.matches) {
      let front = -Infinity;
      for (const modal of document.querySelectorAll(`${MODAL_SELECTOR}:not([hidden])`)) {
        const candidate = modal.querySelector(":scope > .warning-modal-panel");
        if (!candidate) continue;
        const z = Number(getComputedStyle(modal).zIndex) || 0;
        if (z < front) continue;
        front = z;
        panel = candidate;
      }
    }
    if (panel === activePanel) return;
    activeLens?.destroy();
    activeLens = null;
    activePanel = panel;
    scheduleFit();
  };

  const observer = new MutationObserver((records) => {
    let changed = false;
    for (const record of records) {
      if (record.type === "attributes") {
        changed = true;
        continue;
      }
      for (const node of record.addedNodes) {
        if (!node.matches?.(MODAL_SELECTOR)) continue;
        observer.observe(node, { attributes: true, attributeFilter: ["hidden"] });
        changed = true;
      }
      changed ||= [...record.removedNodes].some((node) => node.matches?.(MODAL_SELECTOR));
    }
    if (changed) synchronize();
  });

  for (const modal of document.querySelectorAll(MODAL_SELECTOR)) {
    observer.observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  }
  // Built-in panels live at the app root. Temporary dialogs are mounted on body.
  observer.observe(document.getElementById("app"), { childList: true });
  observer.observe(document.body, { childList: true });
  observer.observe(root, { attributes: true, attributeFilter: ["data-surface-appearance", "data-glass-effects"] });
  reducedTransparency.addEventListener("change", synchronize);
  document.addEventListener("visibilitychange", synchronize);
  window.addEventListener("resize", scheduleFit);
  synchronize();
}
