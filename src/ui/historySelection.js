import { renderFocalMechanism } from "./focalMechanism.js";
import { renderHistoricalLongPeriod } from "./longPeriodGroundMotion.js";
import { prepareSidebarRowAnchor } from "./sidebarScroll.js";

const longPeriodViews = new WeakMap();

// Keep the selected card at the same screen position when removing a mechanism
// from an earlier card. Never focus/scroll an unrelated result into view.
export function updateHistorySelection(root, selectedId, items, detail) {
  const buttons = [...root.querySelectorAll("[data-earthquake-archive-id]")];
  const id = String(selectedId ?? "");
  const selected = buttons.find(button => button.dataset.earthquakeArchiveId === id);
  const restoreRow = selected && prepareSidebarRowAnchor(root, selected);
  for (const button of buttons) {
    const active = button === selected;
    const card = button.closest(".earthquake-archive-item");
    card.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    const mechanism = card.querySelector("focal-mechanism");
    if (!active) mechanism?.remove();
    else if (!mechanism) {
      const item = items.find(item => String(item.id) === id);
      if (item) card.insertAdjacentHTML("beforeend", renderFocalMechanism(item));
    }
    const event = active && detail?.id === id && detail.status === "ok" ? detail.event : null;
    if (longPeriodViews.get(card) !== event) {
      card.querySelector(".earthquake-long-period")?.remove();
      if (event) card.insertAdjacentHTML("beforeend", renderHistoricalLongPeriod(event));
      longPeriodViews.set(card, event);
    }
  }
  restoreRow?.();
}
