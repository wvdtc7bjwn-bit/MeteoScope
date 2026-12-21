import { bindChartPreview } from "./weatherChartPreview.js";

const OFFICIAL_ARCHIVE_URL = "https://www.data.jma.go.jp/yoho/wxchart/archive/index.html";
const LEVELS = [850, 700, 500, 300];

export function formatUpperAirChartTime(hour) {
  return `${hour === "00" ? "09" : "21"}:00 JST`;
}

export function getUpperAirArchiveApiUrl(hostname = globalThis.location?.hostname ?? "") {
  return hostname.endsWith(".github.io")
    ? "https://meteoscope.pages.dev/api/jma-upper-air-archive"
    : "/api/jma-upper-air-archive";
}

function createSelect(labelText) {
  const label = document.createElement("label");
  label.textContent = labelText;
  const select = document.createElement("select");
  select.disabled = true;
  label.append(select);
  return { label, select };
}

function fillSelect(select, options, preferredValue) {
  select.replaceChildren();
  options.forEach(({ value, label }) => select.add(new Option(label, value)));
  select.disabled = options.length === 0;
  select.value = options.some(({ value }) => value === preferredValue) ? preferredValue : options[0]?.value ?? "";
}

async function fetchArchive(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`JMA archive request failed: ${response.status}`);
  return response.json();
}

export function createUpperAirArchivePicker() {
  const section = document.createElement("section");
  section.className = "numeric-weather-archive";
  const title = document.createElement("h3");
  title.textContent = "過去の高層天気図を探す";
  const description = document.createElement("p");
  description.textContent = "気象庁は保存用天気図を3か月後の月末ごろに公開します。";
  const controls = document.createElement("div");
  controls.className = "numeric-weather-archive-controls";
  const month = createSelect("公開済みの年月");
  const day = createSelect("日付");
  const level = createSelect("気圧面");
  const hour = createSelect("観測時刻");
  controls.append(month.label, day.label, level.label, hour.label);
  const status = document.createElement("p");
  status.className = "numeric-weather-archive-status";
  status.setAttribute("role", "status");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "numeric-weather-archive-retry";
  retry.textContent = "再読み込み";
  retry.hidden = true;
  const openLink = document.createElement("a");
  openLink.className = "numeric-weather-archive-open";
  openLink.target = "_blank";
  openLink.rel = "noopener noreferrer";
  const openLabel = document.createElement("strong");
  openLabel.textContent = "選んだ高層天気図を表示";
  const selectedDetails = document.createElement("small");
  openLink.append(openLabel, selectedDetails);
  openLink.hidden = true;
  const officialLink = document.createElement("a");
  officialLink.className = "numeric-weather-archive-official";
  officialLink.href = OFFICIAL_ARCHIVE_URL;
  officialLink.target = "_blank";
  officialLink.rel = "noopener noreferrer";
  officialLink.textContent = "気象庁の保存用天気図一覧（さらに古い資料の案内）↗";
  section.append(title, description, controls, status, retry, openLink, officialLink);

  const apiUrl = getUpperAirArchiveApiUrl();
  const chartCache = new Map();
  let monthsPromise;
  let preferredMonth;
  let charts = [];
  let selectedChart;
  bindChartPreview(openLink, () => selectedChart && ({
    url: selectedChart.url,
    title: selectedDetails.textContent
  }));

  function updateLink() {
    const selected = charts.find((chart) =>
      String(chart.level) === level.select.value && chart.date === day.select.value && chart.hour === hour.select.value
    );
    selectedChart = selected;
    openLink.hidden = !selected;
    if (!selected) return;
    openLink.href = selected.url;
    const { date, level: selectedLevel, hour: selectedHour } = selected;
    selectedDetails.textContent = `${date.slice(0, 4)}/${date.slice(4, 6)}/${date.slice(6, 8)} · ${selectedLevel} hPa · ${formatUpperAirChartTime(selectedHour)}`;
  }

  function updateHours() {
    const hours = charts
      .filter((chart) => String(chart.level) === level.select.value && chart.date === day.select.value)
      .map((chart) => chart.hour);
    const options = [...new Set(hours)].sort().map((value) => ({ value, label: formatUpperAirChartTime(value) }));
    fillSelect(hour.select, options, hour.select.value);
    updateLink();
  }

  function updateLevels() {
    const levels = new Set(charts.filter((chart) => chart.date === day.select.value).map((chart) => chart.level));
    const options = LEVELS.filter((value) => levels.has(value)).map((value) => ({ value: String(value), label: `${value} hPa` }));
    fillSelect(level.select, options, level.select.value);
    updateHours();
  }

  function updateDays() {
    const dates = [...new Set(charts.map((chart) => chart.date))].sort().reverse();
    fillSelect(day.select, dates.map((value) => ({ value, label: `${Number(value.slice(6, 8))}日` })), day.select.value);
    updateLevels();
    status.textContent = `${dates.length}日分の高層天気図があります。`;
  }

  async function loadMonth() {
    const selectedMonth = month.select.value;
    charts = [];
    level.select.disabled = true;
    day.select.disabled = true;
    hour.select.disabled = true;
    openLink.hidden = true;
    retry.hidden = true;
    status.textContent = `${selectedMonth.replace("_", "年")}月の資料を読み込んでいます…`;
    try {
      if (!chartCache.has(selectedMonth)) {
        chartCache.set(selectedMonth, fetchArchive(`${apiUrl}?month=${selectedMonth}`));
      }
      const data = await chartCache.get(selectedMonth);
      if (month.select.value !== selectedMonth) return;
      charts = Array.isArray(data.charts) ? data.charts : [];
      if (!charts.length) throw new Error("No charts for selected month");
      updateDays();
    } catch (error) {
      chartCache.delete(selectedMonth);
      if (month.select.value !== selectedMonth) return;
      status.textContent = "資料を読み込めませんでした。";
      retry.hidden = false;
      console.warn("[MeteoScope] upper-air archive month unavailable", error);
    }
  }

  month.select.addEventListener("change", () => {
    preferredMonth = month.select.value;
    void loadMonth();
  });
  day.select.addEventListener("change", updateLevels);
  level.select.addEventListener("change", updateHours);
  hour.select.addEventListener("change", updateLink);
  retry.addEventListener("click", () => {
    if (month.select.value) void loadMonth();
    else void load();
  });

  function load() {
    if (monthsPromise) return monthsPromise;
    if (!month.select.value) {
      status.textContent = "保存用天気図の公開月を読み込んでいます…";
      retry.hidden = true;
    }
    monthsPromise = fetchArchive(apiUrl)
      .then(async (data) => {
        if (!Array.isArray(data.months) || !data.months.length) throw new Error("No published months");
        const previousMonth = month.select.value;
        fillSelect(month.select, data.months, preferredMonth);
        if (month.select.value !== previousMonth || !chartCache.has(previousMonth)) await loadMonth();
      })
      .catch((error) => {
        if (!month.select.value) {
          status.textContent = "公開月を読み込めませんでした。";
          retry.hidden = false;
        }
        console.warn("[MeteoScope] upper-air archive unavailable", error);
      })
      .finally(() => {
        monthsPromise = null;
      });
    return monthsPromise;
  }

  return { section, load };
}
