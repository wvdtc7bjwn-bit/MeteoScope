import { HIMAWARI_PRODUCTS } from "../jma/himawariSatellite.js";
import { localizeText } from "./locale.js";

export function findSatelliteSlideChoice(rows, x, y) {
  return rows.find(({ rect }) => x >= rect.left && x <= rect.right && y >= rect.top && y < rect.bottom)?.value ?? null;
}

export function setupSatellitePressSlide(root, { onProduct, onArea }) {
  if (!root) return;
  let gesture = null;
  let suppressClick = false;
  const selector = "[data-satellite-product-next], [data-satellite-area-next]";

  function clearGesture() {
    if (!gesture) return;
    clearTimeout(gesture.timer);
    gesture.panel?.remove();
    gesture = null;
  }

  function showChoices(g) {
    if (gesture !== g || !g.button.isConnected) return;
    const product = g.button.hasAttribute("data-satellite-product-next");
    const choices = product
      ? Object.entries(HIMAWARI_PRODUCTS).map(([value, item]) => [value, item.shortLabel])
      : [["fd", "全球"], ["jp", "日本周辺"]];
    const current = product ? g.button.dataset.satelliteCurrentProduct
      : g.button.dataset.satelliteAreaNext === "fd" ? "jp" : "fd";
    const panel = document.createElement("div");
    panel.className = "satellite-slide-panel";
    panel.setAttribute("aria-hidden", "true");
    const hint = document.createElement("div");
    hint.className = "satellite-slide-hint";
    hint.textContent = localizeText("滑らせて離す");
    panel.append(hint);
    const rows = choices.map(([value, label]) => {
      const row = document.createElement("div");
      row.className = "satellite-slide-choice";
      row.textContent = localizeText(label);
      row.classList.toggle("is-current", value === current);
      panel.append(row);
      return { value, row };
    });
    document.body.append(panel);
    const anchor = g.button.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - bounds.width - 8));
    const above = anchor.top - bounds.height - 8;
    const top = above >= 8 ? above : Math.min(anchor.bottom + 8, window.innerHeight - bounds.height - 8);
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.max(8, top)}px`;
    g.panel = panel;
    g.rows = rows;
    g.product = product;
  }

  function updateChoice(g, x, y) {
    const value = findSatelliteSlideChoice(g.rows.map(({ value, row }) => ({ value, rect: row.getBoundingClientRect() })), x, y);
    g.value = value;
    for (const { value: id, row } of g.rows) row.classList.toggle("is-pointed", id === value);
  }

  root.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
    const button = event.target.closest(selector);
    if (!button) return;
    clearGesture();
    suppressClick = false;
    const g = { button, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    gesture = g;
    g.timer = setTimeout(() => showChoices(g), 350);
    button.setPointerCapture?.(event.pointerId);
  });
  document.addEventListener("pointermove", event => {
    const g = gesture;
    if (!g || event.pointerId !== g.pointerId) return;
    if (!g.panel) {
      if (Math.hypot(event.clientX - g.x, event.clientY - g.y) > 12) {
        clearTimeout(g.timer);
        suppressClick = true;
      }
      return;
    }
    updateChoice(g, event.clientX, event.clientY);
  });
  document.addEventListener("pointerup", event => {
    const g = gesture;
    if (!g || event.pointerId !== g.pointerId) return;
    if (g.panel) {
      updateChoice(g, event.clientX, event.clientY);
      suppressClick = true;
      const { value, product } = g;
      clearGesture();
      if (value) (product ? onProduct : onArea)?.(value);
    } else clearGesture();
  });
  document.addEventListener("pointercancel", clearGesture);
  root.addEventListener("click", event => {
    if (event.detail !== 0 && suppressClick && event.target instanceof Element && event.target.closest(selector)) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  root.addEventListener("keydown", event => {
    if (!(event.target instanceof Element) || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const button = event.target.closest(selector);
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (button.hasAttribute("data-satellite-product-next")) {
      const products = Object.keys(HIMAWARI_PRODUCTS);
      const index = products.indexOf(button.dataset.satelliteCurrentProduct);
      onProduct?.(products[(index + (event.key === "ArrowRight" ? 1 : -1) + products.length) % products.length]);
    } else {
      onArea?.(button.dataset.satelliteAreaNext);
    }
  });
  root.addEventListener("contextmenu", event => {
    if (event.target instanceof Element && event.target.closest(selector)) event.preventDefault();
  });
  window.addEventListener("blur", clearGesture);
}
