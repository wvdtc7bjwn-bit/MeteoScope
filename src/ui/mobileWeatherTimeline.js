import { escapeHtml } from "../utils/html.js";
import { localizeText } from "./locale.js";

const icons = {
  prev: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  play: '<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
  stop: '<path d="M8 5v14M16 5v14"/>'
};

export function renderMobileWeatherTimelineToolbar({ date, time, kind, fullTime, playing, disabled, index, length, currentIndex, mode, loadingMarkup = "", satelliteArea }) {
  const attribute = mode === "weather-chart" ? "data-weather-chart-action" : mode === "satellite" ? "data-weather-satellite-action" : "data-mobile-weather-action";
  const latestLabel = mode === "weather-chart" ? "最新の実況へ" : mode === "weather-distribution" ? "現在に最も近い予報" : "最新の観測へ";
  const actions = [["prev", "前の時刻", disabled || index <= 0], ["play", playing ? "停止" : "再生", disabled],
    ["latest", latestLabel, disabled || (index === currentIndex && !playing)], ["next", "次の時刻", disabled || index >= length - 1]];
  const isSatellite = mode === "satellite";
  const isJapanArea = satelliteArea === "jp";
  const kindLabel = `<span ${isSatellite ? 'id="mobile-satellite-product" ' : ""}data-mobile-weather-kind>${escapeHtml(localizeText(kind))}</span>`;
  const nextProductLabel = escapeHtml(localizeText("次の衛星画像に切り替え"));
  const nextAreaLabel = escapeHtml(localizeText(isJapanArea ? "全球に切り替え" : "日本周辺に切り替え"));
  const satellitePickers = isSatellite ? `
    <div class="mobile-weather-satellite-options" role="group" aria-label="${escapeHtml(localizeText("衛星画像の表示"))}">
      <button type="button" class="mobile-dock-cycle-button" data-mobile-dock-control data-satellite-product-next aria-describedby="mobile-satellite-product" aria-label="${nextProductLabel}" title="${nextProductLabel}">${kindLabel}</button>
      <button type="button" class="mobile-dock-cycle-button" data-mobile-dock-control data-satellite-area-next="${isJapanArea ? "fd" : "jp"}" aria-label="${nextAreaLabel}" title="${nextAreaLabel}"><span>${escapeHtml(localizeText(isJapanArea ? "日本周辺" : "全球"))}</span></button>
    </div>` : "";
  return `<div class="mobile-weather-toolbar${isSatellite ? " is-satellite" : ""}" data-mobile-dock-control>
    <div class="mobile-weather-readout">${loadingMarkup || `<time data-mobile-weather-date>${escapeHtml(date)}</time><strong data-mobile-weather-time title="${escapeHtml(fullTime)}">${escapeHtml(time)}</strong>${isSatellite ? "" : kindLabel}`}</div>
    ${satellitePickers}
    <div class="mobile-weather-actions">${actions.map(([action, label, inactive]) => `<button type="button" class="mobile-weather-control" data-mobile-dock-control ${attribute}="${action}" aria-label="${escapeHtml(localizeText(label))}" title="${escapeHtml(localizeText(label))}"${action === "play" ? ` aria-pressed="${Boolean(playing)}"` : ""}${inactive ? " disabled" : ""}>${action === "latest" ? escapeHtml(localizeText(mode === "weather-distribution" ? "現在" : "最新")) : `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[action === "play" && playing ? "stop" : action]}</svg>`}</button>`).join("")}</div>
  </div>`;
}

export function getMobileWeatherFocusSelector(root) {
  const active = root.ownerDocument?.activeElement;
  if (!active || !root.contains(active)) return "";
  if (active.hasAttribute("data-satellite-product-next")) return "[data-satellite-product-next]";
  if (active.hasAttribute("data-satellite-area-next")) return "[data-satellite-area-next]";
  for (const attribute of ["data-mobile-weather-action", "data-weather-chart-action", "data-weather-satellite-action"]) {
    const action = active.getAttribute(attribute);
    if (["prev", "next", "play", "latest"].includes(action)) return `[${attribute}="${action}"]`;
  }
  for (const attribute of ["data-world-typhoon-model-toggle"]) {
    const value = active.getAttribute(attribute);
    if (value && /^[-a-z0-9]+$/.test(value)) return `[${attribute}="${value}"]`;
  }
  for (const attribute of ["data-mobile-radar-slider", "data-mobile-lightning-slider", "data-mobile-weather-distribution-slider", "data-mobile-weather-chart-slider", "data-mobile-weather-satellite-slider", "data-world-typhoon-time-slider"]) {
    if (active.hasAttribute(attribute)) return `[${attribute}]`;
  }
  return "";
}
