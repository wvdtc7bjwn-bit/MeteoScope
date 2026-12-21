import { createUpperAirArchivePicker, formatUpperAirChartTime } from "./upperAirArchivePicker.js";
import { setupSegmentedControls, syncMobileDockSegmentIndicators } from "./leftPanel.js";
import { bindChartPreview } from "./weatherChartPreview.js";

const JMA_NUMERIC_MAP_BASE = "https://www.jma.go.jp/bosai/numericmap/";
const JMA_LONG_FORECAST_BASE = "https://www.data.jma.go.jp/cpd/data/longfcst/fax/";
const FEATURED_CHART_CODES = ["AUPQ78", "AUPQ35"];

const utcCharts = (entries) => entries.flatMap(({
  code,
  label,
  times,
  forecast = "実況・解析",
  leadHours = 0
}) => times.map((time) => ({
  code,
  time,
  label,
  forecast,
  leadHours,
  meta: `${forecast}｜${code}｜${time}:00 UTC（${formatUpperAirChartTime(time)}）`,
  href: `${JMA_NUMERIC_MAP_BASE}data/nwpmap/${code.toLowerCase()}_${time}.pdf`
})));

const imageCharts = (entries, baseUrl = JMA_NUMERIC_MAP_BASE) => entries.map(({
  code,
  label,
  forecast = "長期予報",
  leadHours = 720
}) => ({
  code,
  label,
  forecast,
  leadHours,
  meta: `${forecast}｜${code}｜PNG`,
  href: `${baseUrl}${baseUrl === JMA_NUMERIC_MAP_BASE ? "data/nwpmap/" : ""}${code.toLowerCase()}${baseUrl === JMA_LONG_FORECAST_BASE ? "_12" : ""}.png`
}));

export const numericWeatherChartGroups = [
  {
    title: "上層・広域天気図",
    description: "高層の気温・風・湿数など",
    links: utcCharts([
      { code: "AUPA20", label: "アジア太平洋 200hPa", times: ["00", "12"] },
      { code: "AUPA25", label: "アジア太平洋 250hPa", times: ["00", "12"] },
      { code: "AUPN30", label: "北太平洋 300hPa", times: ["00", "12"] },
      { code: "AUPQ35", label: "アジア 500・300hPa", times: ["00", "12"] },
      { code: "AUPQ78", label: "アジア 850・700hPa", times: ["00", "12"] },
      { code: "AUXN50", label: "北半球 500hPa", times: ["12"] },
      { code: "AXFE578", label: "極東 850・700・500hPa", times: ["00", "12"] },
      { code: "FEAS50", label: "アジア 地上・850・500hPa", times: ["12"] },
      { code: "AXJP140", label: "高層断面図（東経140度）", times: ["00", "12"] }
    ])
  },
  {
    title: "短期・中期予報天気図",
    description: "12時間から11日先までの予報",
    links: utcCharts([
      { code: "FUPA252", label: "北太平洋 250hPa予報", times: ["00", "12"], forecast: "24時間後", leadHours: 24 },
      { code: "FUPA302", label: "北太平洋 300hPa予報", times: ["00", "12"], forecast: "24時間後", leadHours: 24 },
      { code: "FUPA402", label: "北太平洋 400hPa予報", times: ["00", "12"], forecast: "24時間後", leadHours: 24 },
      { code: "FUPA502", label: "北太平洋 500hPa予報", times: ["00", "12"], forecast: "24時間後", leadHours: 24 },
      { code: "FXFE502", label: "極東 地上・500hPa予報", times: ["00", "12"], forecast: "12・24時間後", leadHours: 24 },
      { code: "FXFE504", label: "極東 地上・500hPa予報", times: ["00", "12"], forecast: "36・48時間後", leadHours: 48 },
      { code: "FXFE507", label: "極東 地上・500hPa予報", times: ["00", "12"], forecast: "72時間後", leadHours: 72 },
      { code: "FXFE577", label: "極東 850・700・500hPa予報", times: ["00", "12"], forecast: "72時間後", leadHours: 72 },
      { code: "FXFE5782", label: "極東 850・700・500hPa予報", times: ["00", "12"], forecast: "12・24時間後", leadHours: 24 },
      { code: "FXFE5784", label: "極東 850・700・500hPa予報", times: ["00", "12"], forecast: "36・48時間後", leadHours: 48 },
      { code: "FXJP854", label: "日本 850hPa予想気温・風", times: ["00", "12"], forecast: "12・24・36・48時間後", leadHours: 48 },
      ...Object.entries({
        "502": 24,
        "504": 48,
        "507": 72,
        "509": 96,
        "512": 120,
        "514": 144,
        "516": 168,
        "519": 192,
        "521": 216,
        "524": 240,
        "526": 264
      }).map(([lead, leadHours]) => ({
        code: `FEAS${lead}`,
        label: "アジア 地上・850・500hPa予報",
        forecast: `${leadHours}時間後`,
        leadHours,
        times: ["12"]
      }))
    ])
  },
  {
    title: "週間アンサンブル・支援図",
    description: "週間予報や2週間予報の参考資料",
    links: imageCharts([
      { code: "FEFE19", label: "週間アンサンブル予報図", forecast: "1週間後まで", leadHours: 168 },
      { code: "FXXN519", label: "週間予報支援図", forecast: "1週間後まで", leadHours: 168 },
      { code: "FZCX50", label: "週間予報支援図（アンサンブル）", forecast: "1週間後まで", leadHours: 168 }
    ])
  },
  {
    title: "長期予報天気図",
    description: "2週間・1か月予報",
    links: imageCharts([
      { code: "FCVX21", label: "2週間予報・実況解析図", forecast: "2週間予報", leadHours: 336 },
      { code: "FCVX22", label: "2週間予報・北半球予想図", forecast: "2週間予報", leadHours: 336 },
      { code: "FCVX23", label: "2週間予報・確率予報図", forecast: "2週間予報", leadHours: 336 },
      { code: "FCVX24", label: "2週間予報・各種時系列", forecast: "2週間予報", leadHours: 336 },
      { code: "FCVX11", label: "1か月予報・実況解析図", forecast: "1か月予報", leadHours: 720 },
      { code: "FCVX12", label: "1か月予報・北半球予想図", forecast: "1か月予報", leadHours: 720 },
      { code: "FCVX13", label: "1か月予報・高偏差確率", forecast: "1か月予報", leadHours: 720 },
      { code: "FCVX14", label: "1か月予報・各種時系列", forecast: "1か月予報", leadHours: 720 },
      { code: "FCVX15", label: "1か月予報・熱帯・中緯度予想図", forecast: "1か月予報", leadHours: 720 }
    ], JMA_LONG_FORECAST_BASE)
  }
];

let initialized = false;
let prepareChartTabs;

function createChartLink(href, label, className) {
  const link = document.createElement("a");
  link.className = className;
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;
  return link;
}

const timelineStages = [
  { title: "12〜24時間後", description: "短期予報", min: 1, max: 24 },
  { title: "36〜48時間後", description: "短期予報", min: 25, max: 48 },
  { title: "72〜96時間後", description: "3〜4日後の予報", min: 49, max: 96 },
  { title: "120〜144時間後", description: "5〜6日後の予報", min: 97, max: 144 },
  { title: "168〜264時間後", description: "1週間〜11日後の予報", min: 145, max: 264 },
  { title: "2週間予報", description: "週間・長期予報", min: 265, max: 336 },
  { title: "1か月予報", description: "長期予報", min: 337, max: Infinity }
];

function fillChartList(list, links) {
  const products = new Map();
  for (const chart of links) {
    if (!products.has(chart.code)) {
      const card = document.createElement("li");
      const title = document.createElement("strong");
      title.id = `numeric-weather-chart-${chart.code.toLowerCase()}`;
      title.textContent = chart.label;
      card.append(title);
      if (chart.leadHours > 0) {
        const detail = document.createElement("small");
        detail.textContent = chart.forecast;
        card.append(detail);
      }
      const actions = document.createElement("div");
      actions.className = "numeric-weather-chart-run-links";
      card.append(actions);
      list.append(card);
      products.set(chart.code, { title, actions });
    }
    const { title, actions } = products.get(chart.code);
    const label = chart.time ? formatUpperAirChartTime(chart.time) : "画像を開く";
    const link = createChartLink(chart.href, label, "numeric-weather-chart-run-link");
    bindChartPreview(link, () => ({ url: chart.href, title: `${chart.label} · ${label}` }));
    link.id = `${title.id}-${chart.time ?? "image"}`;
    link.setAttribute("aria-labelledby", `${title.id} ${link.id}`);
    actions.append(link);
  }
}

function setNumericWeatherChartGroupExpanded(group, expanded) {
  const toggle = group.querySelector("[data-numeric-weather-chart-group-toggle]");
  const content = group.querySelector(".numeric-weather-chart-group-content");
  group.classList.toggle("is-expanded", expanded);
  toggle?.setAttribute("aria-expanded", String(expanded));
  if (content) content.hidden = !expanded;
}

function toggleNumericWeatherChartGroup(toggle) {
  const group = toggle.closest(".numeric-weather-chart-group");
  if (!group) return;
  const expanded = toggle.getAttribute("aria-expanded") !== "true";
  if (expanded) {
    group.parentElement.querySelectorAll(".numeric-weather-chart-group.is-expanded").forEach((otherGroup) => {
      if (otherGroup !== group) setNumericWeatherChartGroupExpanded(otherGroup, false);
    });
  }
  setNumericWeatherChartGroupExpanded(group, expanded);
  if (expanded) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    toggle.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }
}

function appendChartGroup(parent, group) {
  if (!group.links.length) return;
  const section = document.createElement("section");
  section.className = "numeric-weather-chart-group";
  const toggle = document.createElement("button");
  toggle.className = "numeric-weather-chart-group-toggle";
  toggle.type = "button";
  toggle.dataset.numericWeatherChartGroupToggle = "";
  toggle.setAttribute("aria-expanded", "false");
  const copy = document.createElement("span");
  copy.className = "numeric-weather-chart-group-copy";
  const heading = document.createElement("strong");
  heading.textContent = group.title;
  copy.append(heading);
  if (group.description) {
    const description = document.createElement("small");
    description.textContent = group.description;
    copy.append(description);
  }
  toggle.append(copy);
  // Bind directly for installed PWA webviews that do not bubble these clicks consistently.
  toggle.addEventListener("click", () => toggleNumericWeatherChartGroup(toggle));

  const links = document.createElement("ul");
  links.className = "numeric-weather-chart-group-content numeric-weather-chart-links";
  links.id = `numeric-weather-chart-group-${group.id}`;
  links.hidden = true;
  toggle.setAttribute("aria-controls", links.id);
  fillChartList(links, group.links);
  section.append(toggle, links);
  parent.append(section);
}

function renderNumericWeatherChartLinks(body) {
  const tabList = document.createElement("div");
  tabList.className = "numeric-weather-chart-tabs mobile-dock-segmented";
  tabList.setAttribute("role", "tablist");
  tabList.setAttribute("aria-label", "天気図の種類");
  const archivePicker = createUpperAirArchivePicker();
  const panels = [
    ["analysis", "最新の実況"],
    ["archive", "保存用"],
    ["forecast", "予報"]
  ].map(([id, label]) => {
    const panel = document.createElement("section");
    panel.className = "numeric-weather-chart-content";
    panel.id = `numeric-weather-chart-panel-${id}`;
    panel.setAttribute("role", "tabpanel");
    const tab = document.createElement("button");
    tab.id = `numeric-weather-chart-tab-${id}`;
    tab.type = "button";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    tab.textContent = label;
    panel.setAttribute("aria-labelledby", tab.id);
    tabList.append(tab);
    return { tab, panel };
  });
  const [analysis, archive, forecast] = panels;
  const charts = numericWeatherChartGroups.flatMap(({ links }) => links);
  const currentCharts = charts.filter(({ leadHours }) => leadHours === 0);
  const featured = FEATURED_CHART_CODES.flatMap((code) => currentCharts.filter((chart) => chart.code === code));
  const heading = document.createElement("h3");
  heading.textContent = "アジアの高層実況図";
  const intro = document.createElement("p");
  intro.className = "numeric-weather-chart-note";
  intro.textContent = "直近24時間の実況図を観測時刻で選べます。";
  const featuredList = document.createElement("ul");
  featuredList.className = "numeric-weather-chart-links numeric-weather-chart-featured";
  fillChartList(featuredList, featured);
  analysis.panel.append(heading, intro, featuredList);
  appendChartGroup(analysis.panel, {
    id: "other-analysis",
    title: "その他の実況図",
    links: currentCharts.filter(({ code }) => !FEATURED_CHART_CODES.includes(code))
  });
  analysis.panel.append(createChartLink(`${JMA_NUMERIC_MAP_BASE}#type=upper`, "気象庁の高層天気図一覧", "numeric-weather-chart-all-link"));

  archive.panel.append(archivePicker.section);

  timelineStages.forEach((stage, index) => appendChartGroup(forecast.panel, {
    ...stage,
    id: `forecast-${index}`,
    links: charts.filter(({ leadHours }) => leadHours >= stage.min && leadHours <= stage.max)
  }));
  forecast.panel.append(createChartLink(JMA_NUMERIC_MAP_BASE, "気象庁の数値予報天気図一覧", "numeric-weather-chart-all-link"));

  const loadVisibleArchive = () => {
    if (!archive.panel.hidden) void archivePicker.load();
  };
  let activeIndex = -1;
  function selectTab(index) {
    if (activeIndex === index) return;
    activeIndex = index;
    panels.forEach(({ tab, panel }, panelIndex) => {
      const active = panelIndex === index;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    if (!tabList.classList.contains("is-dragging")) syncMobileDockSegmentIndicators(tabList);
    body.scrollTop = 0;
    loadVisibleArchive();
  }
  panels.forEach(({ tab }, index) => {
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", (event) => {
      const targets = {
        ArrowLeft: (index + panels.length - 1) % panels.length,
        ArrowRight: (index + 1) % panels.length,
        Home: 0,
        End: panels.length - 1
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const target = targets[event.key];
      selectTab(target);
      panels[target].tab.focus({ preventScroll: true });
    });
  });
  selectTab(0);
  body.replaceChildren(tabList, ...panels.map(({ panel }) => panel));
  setupSegmentedControls(tabList);
  prepareChartTabs = () => {
    syncMobileDockSegmentIndicators(tabList);
    panels[activeIndex].tab.focus({ preventScroll: true });
    loadVisibleArchive();
  };
}

export function setupNumericWeatherChartModal() {
  if (initialized) return;
  initialized = true;

  const button = document.getElementById("numeric-weather-chart-button");
  const modal = document.getElementById("numeric-weather-chart-modal");
  const body = document.getElementById("numeric-weather-chart-body");
  if (!button || !modal || !body) return;

  renderNumericWeatherChartLinks(body);
  button.addEventListener("click", openNumericWeatherChartModal);
  modal.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-numeric-weather-chart-close]")) {
      closeNumericWeatherChartModal();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNumericWeatherChartModal();
  });
}

export function openNumericWeatherChartModal() {
  const modal = document.getElementById("numeric-weather-chart-modal");
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  document.getElementById("numeric-weather-chart-button")?.setAttribute("aria-expanded", "true");
  prepareChartTabs?.();
}

function closeNumericWeatherChartModal() {
  const modal = document.getElementById("numeric-weather-chart-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.getElementById("numeric-weather-chart-button")?.setAttribute("aria-expanded", "false");
  if (!document.querySelector(".warning-modal:not([hidden])")) document.body.classList.remove("modal-open");
  document.getElementById("map-utility-menu-toggle")?.focus({ preventScroll: true });
}
