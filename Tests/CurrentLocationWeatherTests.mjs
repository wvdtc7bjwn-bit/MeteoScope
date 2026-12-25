import assert from "node:assert/strict";
import { createCurrentLocationWeather, findCurrentWeatherForecast, findCurrentLocationForecast, getLocationWeatherErrorMessage } from "../src/ui/currentLocationWeather.js";
import { startClock } from "../src/ui/time.js";

assert.equal(getLocationWeatherErrorMessage({ code: 1 }), "位置情報が未許可");
assert.equal(getLocationWeatherErrorMessage({ code: 3 }), "現在地の取得が時間超過");
assert.equal(getLocationWeatherErrorMessage({ code: 2 }), "現在地の取得に失敗");

const slots = { threeHourlyForecasts: [
  { dateTime: "2026-11-08T12:00:00+09:00", duration: "PT3H", weather: "晴れ" },
  { dateTime: "2026-11-08T15:00:00+09:00", duration: "PT3H", weather: "くもり" }
] };
assert.equal(findCurrentWeatherForecast(slots, Date.parse("2026-11-08T14:59:00+09:00"))?.weather, "晴れ");
assert.equal(findCurrentWeatherForecast(slots, Date.parse("2026-11-08T15:00:00+09:00"))?.weather, "くもり");
assert.equal(findCurrentWeatherForecast(slots, Date.parse("2026-11-08T18:00:00+09:00")), null);
assert.equal(findCurrentWeatherForecast({ threeHourlyForecasts: [] }), null);
assert.equal(findCurrentWeatherForecast({ threeHourlyForecasts: [{ dateTime: "invalid", weather: "晴れ" }] }), null);
const dailyFallback = { ...slots, days: [{ date: "2026-11-08", weather: "晴れ後くもり", weatherCode: "101" }] };
assert.equal(findCurrentLocationForecast(dailyFallback, Date.parse("2026-11-08T15:00:00+09:00"))?.forecastType, "three-hourly");
assert.equal(findCurrentLocationForecast(dailyFallback, Date.parse("2026-11-08T05:00:00+09:00"))?.weather, "晴れ後くもり");
assert.equal(findCurrentLocationForecast(dailyFallback, Date.parse("2026-11-08T23:59:00+09:00"))?.forecastType, "daily");
assert.equal(findCurrentLocationForecast(dailyFallback, Date.parse("2026-11-09T00:00:00+09:00")), null);
const originalDocument = globalThis.document;
const originalWindow = globalThis.window;
const face = { innerHTML: "" };
const button = { innerHTML: "weather must remain", querySelector: () => face };
globalThis.document = { getElementById: (id) => id === "clock" ? button : null };
globalThis.window = { setTimeout: () => 1, clearTimeout: () => {} };
const stopClock = startClock("clock");
assert.match(face.innerHTML, /clock-seven-segment/u);
assert.equal(button.innerHTML, "weather must remain", "clock ticks must preserve weather content");
stopClock();
globalThis.document = originalDocument;
globalThis.window = originalWindow;

const icon = { innerHTML: "", hidden: false };
const text = { textContent: "" };
const label = { textContent: "" };
const weatherAttributes = new Map();
const weather = {
  hidden: true,
  title: "",
  setAttribute(name, value) { weatherAttributes.set(name, value); },
  querySelector: (selector) => selector.endsWith("-icon") ? icon : selector.endsWith(" small") ? label : text
};
const clock = { setAttribute() {} };
globalThis.document = { getElementById: (id) => id === "clock" ? clock : weather };
const current = createCurrentLocationWeather({ fetchForecast: async () => ({
  threeHourlyForecasts: [{ dateTime: new Date(Date.now() - 60000).toISOString(), duration: "PT3H", weather: "晴れ", weatherCode: "100" }]
}) });
current.clear("位置情報が許可されていません");
assert.equal(weather.hidden, false);
assert.equal(text.textContent, "位置情報が許可されていません");
assert.equal(icon.hidden, true);
await current.refresh({ status: "found", areaCode: "122010" });
assert.equal(text.textContent, "");
assert.equal(text.hidden, true);
assert.equal(weatherAttributes.get("data-has-forecast"), "true");
assert.match(weather.title, /晴れ/u);
assert.match(weatherAttributes.get("aria-label"), /晴れ.*週間天気予報を開く/u);
assert.equal(icon.hidden, false);
assert.equal(label.textContent, "3時間予報");
assert.match(icon.innerHTML, /weekly-weather-image|weekly-weather-glyph/u);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const daily = createCurrentLocationWeather({ fetchForecast: async () => ({ days: [{ date: today, weather: "くもり後雨" }] }) });
await daily.refresh({ status: "found", areaCode: "122010" });
assert.equal(text.textContent, "");
assert.equal(text.hidden, true);
assert.match(weather.title, /くもり後雨/u);
assert.equal(label.textContent, "今日の予報");
assert.match(weather.title, /今日の予報/u);
const missing = createCurrentLocationWeather({ fetchForecast: async () => ({ threeHourlyForecasts: [] }) });
await missing.refresh({ status: "found", areaCode: "122010" });
assert.equal(text.textContent, "予報を取得できません");
assert.equal(text.hidden, false);
assert.equal(icon.hidden, true);
assert.equal(weatherAttributes.get("data-has-forecast"), "false");
await missing.refresh({status:"found",coordinates:[135,35],geographyStatus:"unavailable"});
assert.equal(text.textContent,"地域情報を取得できません","regional data failure must not imply missing GPS");
globalThis.document = originalDocument;
console.log("Current location weather tests passed");
