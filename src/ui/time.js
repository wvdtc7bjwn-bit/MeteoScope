import { formatJstDate } from "../utils/jstDateTime.js";
import { getCurrentLanguage } from "./locale.js";
import { showNewYearFireworks } from "./newYearFireworks.js";

const CLOCK_SEGMENTS = [
  "2,1 5,0 18,0 20,1.8 17,3.4 4,3.4",
  "19,3 21,5 21,16 19,18 17.5,16 17.5,5",
  "19,20 21,22 21,33 19,35 17.5,33 17.5,22",
  "4,34.6 17,34.6 20,36.2 18,38 5,38 2,36.2",
  "1,20 3.5,22 3.5,33 1,35 0,33 0,22",
  "1,3 3.5,5 3.5,16 1,18 0,16 0,5",
  "4,17.5 17,17.5 19,19 17,20.5 4,20.5 2,19"
];
const CLOCK_DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd", "abc", "abcdefg", "abfgcd"];
const clockTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
});

export function renderSevenSegmentClock(value) {
  const text = String(value);
  if (!/^(?:\d{2,3}:\d{2}:\d{2}|\d{1,4})$/.test(text)) return "";
  let offset = 0;
  const shapes = [...text].map((character) => {
    if (character === ":") {
      const colon = `<g transform="translate(${offset} 0)"><rect x="1" y="11" width="4" height="4"/><rect x="1" y="25" width="4" height="4"/></g>`;
      offset += 10;
      return colon;
    }
    const active = CLOCK_DIGITS[Number(character)];
    const segments = CLOCK_SEGMENTS.map((points, index) => active.includes("abcdefg"[index])
      ? `<polygon points="${points}"/>`
      : "").join("");
    const digit = `<g transform="translate(${offset} 0)">${segments}</g>`;
    offset += 26;
    return digit;
  }).join("");
  return `<svg class="clock-seven-segment" viewBox="-1 0 ${offset + 2} 38" aria-hidden="true" focusable="false"><g transform="translate(6 0) skewX(-8)" fill="currentColor">${shapes}</g></svg><span class="clock-readable-time">${text}</span>`;
}

export function getNewYearCountdown(now = Date.now()) {
  const [year, month, day] = formatJstDate(new Date(now).toISOString()).split("-").map(Number);
  if (month === 1 && day === 1) return { year, time: "00:00:00", isNewYearsDay: true };
  if (month !== 12) return null;

  const targetYear = year + 1;
  const target = Date.parse(`${targetYear}-01-01T00:00:00+09:00`);
  const seconds = Math.ceil((target - now) / 1000);
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0"))
    .join(":");
  return { year: targetYear, time, isNewYearsDay: false };
}

function renderNewYearCountdown(now) {
  const board = document.getElementById("new-year-countdown");
  if (!board || document.hidden) return;

  const countdown = getNewYearCountdown(now);
  board.hidden = !countdown;
  if (!countdown) return;

  const isEnglish = getCurrentLanguage() === "en";
  const title = document.getElementById("new-year-countdown-title");
  const days = document.getElementById("new-year-countdown-days");
  const time = document.getElementById("new-year-countdown-time");
  const heading = countdown.isNewYearsDay
    ? (isEnglish ? "Happy New Year" : "謹賀新年")
    : (isEnglish ? `Until ${countdown.year}` : "年越しまで");
  const value = countdown.isNewYearsDay ? String(countdown.year) : countdown.time;
  if (title.textContent !== heading) title.textContent = heading;
  if (days.textContent) days.textContent = "";
  if (countdown.isNewYearsDay) {
    if (time.textContent !== value || time.firstElementChild) time.textContent = value;
  } else if (time.textContent !== value || !time.firstElementChild) {
    time.innerHTML = renderSevenSegmentClock(value) || value;
  }
  board.classList.toggle("is-new-year", countdown.isNewYearsDay);
  if (countdown.isNewYearsDay) {
    board.setAttribute("role", "button");
    board.setAttribute("tabindex", "0");
    board.setAttribute("aria-label", isEnglish ? "Play New Year fireworks" : "謹賀新年、花火を表示");
  } else {
    for (const attr of ["role", "tabindex", "aria-label"]) board.removeAttribute(attr);
  }
}

export function startClock(elementId) {
  const element = document.getElementById(elementId);
  if (!element) return;
  const face = element.querySelector(".clock-face") ?? element;

  let timerId = null;
  const greeting = document.getElementById("new-year-countdown");
  const celebrate = event => {
    if (!greeting?.classList.contains("is-new-year")) return;
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    showNewYearFireworks();
  };
  greeting?.addEventListener("click", celebrate);
  greeting?.addEventListener("keydown", celebrate);
  const update = () => {
    const now = new Date();
    const value = clockTimeFormatter.format(now);
    const clockMarkup = renderSevenSegmentClock(value) || value;
    face.innerHTML = clockMarkup;
    const displayTime = document.getElementById("clock-display-time");
    if (displayTime) displayTime.innerHTML = clockMarkup;
    renderNewYearCountdown(now.getTime());
    const delay = Math.max(20, 1000 - (now.getTime() % 1000) + 8);
    timerId = window.setTimeout(update, delay);
  };

  update();
  return () => {
    if (timerId !== null) window.clearTimeout(timerId);
    greeting?.removeEventListener("click", celebrate);
    greeting?.removeEventListener("keydown", celebrate);
  };
}
