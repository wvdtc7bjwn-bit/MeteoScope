import { createMapMenuDisclosure } from "./mapMenuDisclosure.js";

let closeLegend;

export function setupLegendToggle() {
  if (closeLegend) return;

  const legend = document.getElementById("map-legend");
  const toggle = document.getElementById("legend-toggle");
  const list = document.getElementById("legend-list");
  if (!legend || !toggle || !list) return;

  closeLegend = createMapMenuDisclosure(legend, toggle, list, {
    closedLabel: "凡例を開く",
    openLabel: "凡例を閉じる"
  }).close;
}

export function closeLegendToggle() {
  closeLegend?.();
}
