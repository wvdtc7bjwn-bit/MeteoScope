import { fetchJson } from "../jma/jmaClient.js";
import { escapeHtmlPadded as escapeHtml } from "../utils/html.js";
import { getCurrentLanguage, localizeText } from "./locale.js";
import { buildModalLoadingState } from "./modalLoadingState.js";
import { renderSkiResortForecastChart } from "./skiResortForecastChart.js";

const MODELS = {
  ecmwf_ifs025: {
    label: "ECMWF IFS 0.25°",
    source: "© European Centre for Medium-Range Weather Forecasts (ECMWF)",
    url: "https://www.ecmwf.int/en/forecasts/datasets/open-data"
  },
  gfs_global: {
    label: "NOAA GFS",
    source: "NOAA National Centers for Environmental Prediction",
    url: "https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast"
  },
  dwd_icon_global: {
    label: "DWD ICON Global",
    source: "Deutscher Wetterdienst (DWD)",
    url: "https://opendata.dwd.de/weather/nwp/icon/"
  }
};
const SIX_HOURS_IN_SECONDS = 6 * 60 * 60;

let activeResort = null;
let renderSequence = 0;
let returnFocus = null;

export function setupSkiResortForecastModal() {
  const modal = document.getElementById("ski-resort-forecast-modal");
  const select = document.getElementById("ski-resort-forecast-model");
  if (!modal || !select) return;

  select.replaceChildren(...Object.entries(MODELS).map(([id, model]) => new Option(model.label, id)));
  select.addEventListener("change", () => void renderSkiResortForecast());
  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-ski-forecast-close]")) closeSkiResortForecastModal();
    if (event.target.closest("[data-ski-forecast-retry]")) void renderSkiResortForecast();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSkiResortForecastModal();
  });
  window.addEventListener("meteoscope-language-change", () => void renderSkiResortForecast());
}

export function openSkiResortForecastModal(resort) {
  const modal = document.getElementById("ski-resort-forecast-modal");
  if (!modal || !resort?.name) return;
  if (modal.hidden) returnFocus = document.activeElement;
  activeResort = resort;
  document.getElementById("ski-resort-forecast-title").textContent = resort.name;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  modal.querySelector("button[data-ski-forecast-close]").focus({ preventScroll: true });
  void renderSkiResortForecast();
}

export function closeSkiResortForecastModal() {
  const modal = document.getElementById("ski-resort-forecast-modal");
  if (!modal || modal.hidden) return;
  activeResort = null;
  renderSequence += 1;
  modal.hidden = true;
  if (!document.querySelector(".warning-modal:not([hidden])")) document.body.classList.remove("modal-open");
  returnFocus?.focus({ preventScroll: true });
  returnFocus = null;
}

async function renderSkiResortForecast() {
  if (!activeResort) return;
  const body = document.getElementById("ski-resort-forecast-body");
  const modelId = document.getElementById("ski-resort-forecast-model").value;
  const sequence = ++renderSequence;
  body.innerHTML = buildModalLoadingState({ title: localizeText("数値予報モデルを読み込み中") });
  body.scrollTop = 0;

  try {
    const forecast = await fetchGridForecast(activeResort.coordinates, modelId);
    if (sequence !== renderSequence) return;
    renderGridForecast(body, forecast, MODELS[modelId]);
    const credit = document.getElementById("ski-resort-attribution");
    if (credit) {
      const copy = credit.cloneNode(true);
      copy.removeAttribute("id");
      copy.hidden = false;
      body.querySelector(".ski-resort-forecast-sources").append(copy);
    }
  } catch (error) {
    if (sequence !== renderSequence) return;
    console.warn("[MeteoScope] ski resort model data unavailable", error);
    body.innerHTML = `
      <div class="weekly-weather-state" role="status">
        <strong>${escapeHtml(localizeText("モデルのデータを取得できませんでした"))}</strong>
        <button type="button" data-ski-forecast-retry>${escapeHtml(localizeText("再読み込み"))}</button>
      </div>
    `;
  }
}

async function fetchGridForecast([longitude, latitude], model) {
  const query = new URLSearchParams({
    latitude: latitude.toFixed(5),
    longitude: longitude.toFixed(5),
    models: model,
    hourly: "temperature_2m,snow_depth,wind_speed_10m,weather_code,is_day",
    cell_selection: "nearest",
    elevation: "nan",
    wind_speed_unit: "ms",
    forecast_hours: "72",
    timeformat: "unixtime"
  });
  const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${query}`, {
    ttlMs: 15 * 60 * 1000,
    retryCount: 0,
    staleIfError: false,
    validate: (result) => Number.isFinite(result?.latitude) && Number.isFinite(result?.longitude)
      && Array.isArray(result.hourly?.time)
      && result.hourly.time.some((time, index) => isDisplayTime(time)
        && [result.hourly.temperature_2m, result.hourly.snow_depth, result.hourly.wind_speed_10m]
          .some((values) => Number.isFinite(values?.[index])))
  });
  const hourly = data.hourly;
  const rows = hourly.time.flatMap((time, index) => {
    if (!isDisplayTime(time)) return [];
    return [{
      time,
      temperature: hourly.temperature_2m?.[index],
      snowDepth: hourly.snow_depth?.[index],
      wind: hourly.wind_speed_10m?.[index],
      weatherCode: hourly.weather_code?.[index],
      isNight: hourly.is_day?.[index] === 0
    }];
  });
  return { latitude: data.latitude, longitude: data.longitude, elevation: data.elevation, rows };
}

function isDisplayTime(time) {
  return Number.isFinite(time) && time % SIX_HOURS_IN_SECONDS === 0;
}

function renderGridForecast(body, forecast, model) {
  const locale = getCurrentLanguage();
  const label = (text) => escapeHtml(localizeText(text, locale));
  const coordinateLabel = `${forecast.latitude.toFixed(3)}°N / ${forecast.longitude.toFixed(3)}°E`;
  body.innerHTML = `
    <div class="ski-resort-grid-details">
      <strong>${label("格子点の数値予報")}</strong>
      <span>${coordinateLabel}${Number.isFinite(forecast.elevation) ? ` · ${label("モデル標高")} ${forecast.elevation.toFixed(0)} m` : ""}</span>
      <p>${label("格子点の値には大きな誤差が生じる場合があります。")}</p>
    </div>
    <div class="ski-resort-forecast-chart"></div>
    <footer class="weekly-weather-source ski-resort-forecast-sources">
      <a href="${model.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(model.source)}</a>
      <a href="https://open-meteo.com/en/license" target="_blank" rel="noopener noreferrer">Open-Meteo · CC BY 4.0</a>
    </footer>
  `;
  renderSkiResortForecastChart(body.querySelector(".ski-resort-forecast-chart"), forecast.rows, locale);
}
