import { getAmedasChartAxis } from "../amedasChart.js";
import { escapeHtmlPadded as escapeHtml } from "../utils/html.js";
import { localizeText } from "./locale.js";
import { renderWeeklyWeatherIcon } from "./weeklyWeatherIcon.js";

const METRICS = [
  { id: "temperature", key: "temperature", label: "気温", unit: "℃", digits: 1 },
  { id: "snow", key: "snowDepth", label: "積雪深", unit: "cm", digits: 0 },
  { id: "wind", key: "wind", label: "風速", unit: "m/s", digits: 1 }
];

// Translate Open-Meteo's WMO codes to the app's existing weather artwork.
const WEATHER_ICONS = new Map([
  [[0, 1], "晴れ", "100", "700"],
  [[2], "一部に雲", "101", "701"],
  [[3], "くもり", "200"],
  [[45, 48], "霧", "209"],
  [[51, 53, 55], "霧雨", "300"],
  [[56, 57, 66, 67], "着氷性の雨・霧雨", "300"],
  [[61, 63, 65, 80, 81, 82], "雨", "300"],
  [[71, 73, 75, 77, 85, 86], "雪", "400"],
  [[95, 97], "雷雨", "350"],
  [[96, 99], "ひょうを伴う雷雨", "350"]
].flatMap(([codes, label, icon, nightIcon]) => codes.map(code => [code, { label, icon, nightIcon }])));

const PLOT_WIDTH = 480;
const PLOT_HEIGHT = 54;
const PLOT_INSET = 7;

export function renderSkiResortForecastChart(root, rows, language) {
  const label = (text) => escapeHtml(localizeText(text, language));
  const dayFormat = new Intl.DateTimeFormat(language, { month: "numeric", day: "numeric", timeZone: "Asia/Tokyo" });
  const hourFormat = new Intl.DateTimeFormat(language, { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Tokyo" });
  const samples = rows.map(row => {
    const date = new Date(row.time * 1000);
    const day = dayFormat.format(date);
    const hour = hourFormat.formatToParts(date).find(part => part.type === "hour").value;
    const weather = WEATHER_ICONS.get(row.weatherCode);
    return {
      ...row,
      day,
      hour,
      timeLabel: `${day} ${hour}:00`,
      weatherLabel: label(weather?.label ?? "天気データなし"),
      icon: weather && renderWeeklyWeatherIcon((row.isNight && weather.nightIcon) || weather.icon)
    };
  });
  const days = [];
  for (const sample of samples) {
    if (days.at(-1)?.label === sample.day) days.at(-1).count += 1;
    else days.push({ label: sample.day, count: 1 });
  }

  root.style.setProperty("--ski-forecast-columns", samples.length);
  root.innerHTML = `
    <div class="ski-resort-chart-reading" role="status"></div>
    ${METRICS.map(metric => renderSeries(samples, metric, label)).join("")}
    <div class="ski-resort-chart-axis">
      <abbr title="${label("日本時間")}">JST</abbr>
      <div class="ski-resort-chart-hours" role="group" aria-label="${label("予想時刻（日本時間）")}">
        ${samples.map((sample, index) => {
          const description = `${escapeHtml(sample.timeLabel)} ${sample.weatherLabel}`;
          return `<button type="button" data-ski-forecast-sample="${index}" aria-label="${description}" title="${description}" aria-pressed="false" tabindex="-1">
            <span class="ski-resort-chart-weather" aria-hidden="true">${sample.icon || "—"}</span>
            <span>${sample.hour}<span class="ski-resort-chart-minute">:00</span></span>
          </button>`;
        }).join("")}
      </div>
      <div class="ski-resort-chart-days" aria-hidden="true">
        ${days.map(day => `<span style="grid-column:span ${day.count}">${escapeHtml(day.label)}</span>`).join("")}
      </div>
    </div>
  `;
  bindChartInspection(root, samples, label);
}

function metricValue(sample, metric) {
  const value = sample[metric.key];
  return metric.id === "snow" && Number.isFinite(value) ? value * 100 : value;
}

function renderSeries(samples, metric, label) {
  const points = samples.map(sample => metricValue(sample, metric));
  const values = points.filter(Number.isFinite);
  const { min, ticks } = getAmedasChartAxis(Math.min(...values), Math.max(...values), metric.id);
  const stride = Math.ceil((ticks.length - 1) / 3);
  const gridTicks = ticks.filter((_, index) => index % stride === 0);
  if ((ticks.length - 1) % stride !== 0) {
    const interval = (ticks[1] - min) * stride;
    gridTicks.push(Number((gridTicks.at(-1) + interval).toFixed(8)));
  }
  const axisMaximum = gridTicks.at(-1);
  const yFor = (value) => PLOT_INSET + (PLOT_HEIGHT - 2 * PLOT_INSET) * (axisMaximum - value) / (axisMaximum - min);
  const tickPositions = gridTicks.map(value => ({ value, y: yFor(value).toFixed(1) }));
  const timePositions = points.map((_, index) => samplePosition(index, points.length) * PLOT_WIDTH);
  let previousPoint = false;
  const line = points.map((value, index) => {
    const command = previousPoint ? "L" : "M";
    previousPoint = Number.isFinite(value);
    return previousPoint ? `${command}${timePositions[index]},${yFor(value).toFixed(1)}` : "";
  }).join(" ");
  const dots = points.map((value, index) => Number.isFinite(value)
    ? `<circle cx="${timePositions[index]}" cy="${yFor(value).toFixed(1)}" r="2.2"/>`
    : "").join("");
  return `
    <section class="ski-resort-chart-series" data-metric="${metric.id}" aria-label="${label(metric.label)} (${metric.unit})">
      <h3>${label(metric.label)} <span>(${metric.unit})</span></h3>
      ${values.length ? `
        <div class="ski-resort-chart-scale" aria-hidden="true">
          ${tickPositions.map(tick => `<span style="top:${(tick.y / PLOT_HEIGHT * 100).toFixed(2)}%">${tick.value}</span>`).join("")}
        </div>
        <div class="ski-resort-chart-plot" data-ski-forecast-plot>
          <svg viewBox="0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
            ${timePositions.map(x => `<line class="ski-resort-chart-time-grid" x1="${x}" x2="${x}" y1="${PLOT_INSET}" y2="${PLOT_HEIGHT - PLOT_INSET}"/>`).join("")}
            ${tickPositions.map(tick => `<line x1="0" x2="${PLOT_WIDTH}" y1="${tick.y}" y2="${tick.y}"/>`).join("")}
            <path d="${line}" />
            ${dots}
          </svg>
        </div>
      ` : `<p class="ski-resort-chart-unavailable">${label("データなし")}</p>`}
    </section>
  `;
}

function samplePosition(index, count) {
  return (index + 0.5) / count;
}

function bindChartInspection(root, samples, label) {
  const reading = root.querySelector(".ski-resort-chart-reading");
  const buttons = [...root.querySelectorAll("[data-ski-forecast-sample]")];
  let selected = -1;
  const select = (index) => {
    if (index === selected || !samples[index]) return;
    if (selected >= 0) {
      buttons[selected].setAttribute("aria-pressed", "false");
      buttons[selected].tabIndex = -1;
    }
    selected = index;
    buttons[index].setAttribute("aria-pressed", "true");
    buttons[index].tabIndex = 0;
    root.style.setProperty("--ski-forecast-selection", `${samplePosition(index, samples.length) * 100}%`);
    const sample = samples[index];
    reading.innerHTML = `
      <strong>${escapeHtml(sample.timeLabel)} <span>${sample.weatherLabel}</span></strong>
      <dl>
        ${METRICS.map(metric => {
          const value = metricValue(sample, metric);
          return `<div><dt>${label(metric.label)}</dt><dd>${Number.isFinite(value) ? `${value.toFixed(metric.digits)} <small>${metric.unit}</small>` : "—"}</dd></div>`;
        }).join("")}
      </dl>`;
  };

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-ski-forecast-sample]");
    if (button) return select(Number(button.dataset.skiForecastSample));
    const plot = event.target.closest("[data-ski-forecast-plot]");
    if (!plot) return;
    const rect = plot.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    select(Math.max(0, Math.min(samples.length - 1, Math.floor(fraction * samples.length))));
  });
  root.addEventListener("keydown", (event) => {
    if (!event.target.matches("[data-ski-forecast-sample]")) return;
    const destination = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: samples.length - 1 }[event.key];
    if (!Number.isFinite(destination)) return;
    event.preventDefault();
    select(Math.max(0, Math.min(samples.length - 1, destination)));
    buttons[selected].focus({ preventScroll: true });
  });
  const firstAvailable = samples.findIndex(sample => METRICS.some(metric => Number.isFinite(metricValue(sample, metric))));
  select(Math.max(0, firstAvailable));
}
