import { APP_BASE_URL } from "../config.js";
import { JMA_WEEKLY_WEATHER_LABELS, renderWeeklyWeatherGlyph } from "./weeklyWeatherGlyph.js";
import { WEEKLY_WEATHER_ICON_CODES } from "./weeklyWeatherIconCodes.js";

// Three-hourly JMA forecasts often provide simple text without a weather code.
// Only map exact terms; leave more complex or unknown descriptions to the fallback.
const THREE_HOURLY_WEATHER_CODES = Object.freeze({
  "晴": "100", "晴れ": "100", "くもり": "200", "曇": "200", "曇り": "200",
  "雨": "300", "雪": "400", "霧": "209"
});

function normalizeWeatherLabel(value) {
  return String(value ?? "").replace(/\s+/gu, "")
    .replace(/晴れ/gu, "晴").replace(/くもり|曇り/gu, "曇")
    .replace(/のち/gu, "後").replace(/または|又は/gu, "か");
}

const WEATHER_CODE_BY_LABEL = new Map();
for (const [code, label] of Object.entries(JMA_WEEKLY_WEATHER_LABELS)) {
  const key = normalizeWeatherLabel(label);
  if (!WEATHER_CODE_BY_LABEL.has(key)) WEATHER_CODE_BY_LABEL.set(key, code);
}

export function getWeeklyWeatherCodeFromText(text) {
  return WEATHER_CODE_BY_LABEL.get(normalizeWeatherLabel(text)) || "";
}

export function renderWeeklyWeatherIcon(weatherCode, weatherText = "") {
  const rawCode = String(weatherCode ?? "").trim();
  const code = rawCode || THREE_HOURLY_WEATHER_CODES[String(weatherText ?? "").trim()]
    || getWeeklyWeatherCodeFromText(weatherText);
  if (!WEEKLY_WEATHER_ICON_CODES.has(code)) return renderWeeklyWeatherGlyph(weatherCode, weatherText);
  return `<img class="weekly-weather-image" src="${APP_BASE_URL}data/weekly-weather-icons/${code}.png" alt="" aria-hidden="true" decoding="async">`;
}
