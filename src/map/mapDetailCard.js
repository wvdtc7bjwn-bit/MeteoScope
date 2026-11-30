import { escapeHtmlString as escapePopup } from "../utils/html.js";

export function buildEarthquakeMapCard({ title, time, description, facts = [], detailsMarkup = "", note, actionMarkup = "" }) {
  return `
    <section class="map-detail-card earthquake-map-popup">
      <h3 class="map-detail-title">${escapePopup(title)}</h3>
      ${description ? `<p class="map-detail-meta">${escapePopup(description)}</p>` : ""}
      ${time ? `<p class="map-detail-meta map-detail-time">${escapePopup(time)}</p>` : ""}
      ${facts.length ? `<dl class="earthquake-map-popup-facts">
        ${facts.map(([label, value]) => `<div><dt>${escapePopup(label)}</dt><dd>${escapePopup(value)}</dd></div>`).join("")}
      </dl>` : ""}
      ${detailsMarkup}
      ${note ? `<p class="map-detail-meta">${escapePopup(note)}</p>` : ""}
      ${actionMarkup}
    </section>
  `;
}
