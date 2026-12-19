import { loadUsgsMechanism, parseUsgsMagnitude, tensorAmplitude, mechanismPlaneLine } from '../earthquake/usgsFocalMechanism.js';
import { mechanismEvent, mechanismMonths, matchMechanism, mechanismLinks, MECHANISM_TYPES, MECHANISM_ROOT } from "../earthquake/focalMechanism.js";
import { doubleCoupleAmplitude } from "../earthquake/focalMechanismArchive.js";

const cache = new Map();
const openedEvents = new Set();
const selectedSources = new Map();
const timeFormatter = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "short", timeStyle: "medium" });
const formatPercent = new Intl.NumberFormat("ja-JP", { style: "percent", maximumFractionDigits: 2 }).format;
const formatMagnitude = new Intl.NumberFormat("ja-JP", { minimumFractionDigits: 1 }).format;
const reviewLabels = new Map([["reviewed", "レビュー済み"], ["manual", "レビュー済み"], ["automatic", "自動解析"]]);
let manifestPromise;
async function archiveManifest() {
  if (!manifestPromise) manifestPromise = fetch(`${import.meta.env.BASE_URL}data/focal-mechanism/manifest.json`, { signal: AbortSignal.timeout(15000) })
    .then(response => { if (!response.ok) throw new Error("archive unavailable"); return response.json(); })
    .catch(error => { manifestPromise = null; throw error; });
  return manifestPromise;
}
function cachedJmaRequest(key, load) {
  const previous = cache.get(key);
  if (previous && Date.now() - previous.time < 900000) return previous.promise;
  const promise = load().catch(error => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
    throw error;
  });
  if (cache.size >= 24) cache.delete(cache.keys().next().value);
  cache.set(key, { time: Date.now(), promise });
  return promise;
}

async function fetchJmaMechanism(params) {
  const origin = globalThis.location?.hostname?.endsWith("github.io") ? "https://meteoscope.pages.dev" : "";
  const response = await fetch(`${origin}/api/jma-focal-mechanism?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("unavailable");
  return response.json();
}

function catalogue(month, type) {
  return cachedJmaRequest(`${type}:${month}`, async () => {
    const manifest = await archiveManifest();
    if (!manifest.months.includes(month)) return fetchJmaMechanism({ month, type });
    if (type === "initial") return { records: [], archiveOnly: true };
    const response = await fetch(`${import.meta.env.BASE_URL}data/focal-mechanism/${month}.json`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("unavailable");
    return response.json();
  });
}

export function renderFocalMechanism(event) {
  const target = mechanismEvent(event);
  const magnitude = parseUsgsMagnitude(event?.magnitude);
  // Attributes contain only validated numbers, never external HTML or place names.
  return `<focal-mechanism${target ? ` data-time="${target.time}" data-lon="${target.coordinates[0]}" data-lat="${target.coordinates[1]}"${magnitude !== null ? ` data-magnitude="${magnitude}"` : ""}` : ""}></focal-mechanism>`;
}

function textElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function mechanismMetadata(record, type, missing = "掲載なし") {
  const initial = type === "initial" || record.type === "focal-mechanism";
  const review = record.usgs ? reviewLabels.get(record.review) : record.archive ? "地震月報掲載" : "精査後";
  const magnitude = Number.isFinite(record.mw) ? `${record.magnitudeType ?? "Mw"} ${formatMagnitude(record.mw)}` : null;
  const doubleCouple = record.usgs ? record.doubleCouple : record.nonDoubleCouple;
  const rows = [];
  if (!initial) {
    const label = record.usgs ? "ダブルカップル成分（DC）" : "非ダブルカップル成分比";
    const ratio = Number.isFinite(doubleCouple) ? (record.usgs ? formatPercent(doubleCouple) : String(doubleCouple)) : null;
    rows.push(["セントロイド Mw", magnitude], [label, ratio]);
  }
  rows.push(["使用観測点数", Number.isFinite(record.stationCount) ? `${record.stationCount}点` : null]);
  if (!record.usgs) {
    const quality = initial ? record.score : record.varianceReduction;
    rows.push([initial ? "スコア" : "波形の一致度（V.R.）", Number.isFinite(quality) ? `${quality}%` : null]);
  }
  rows.push(["レビュー状況", review ?? "記載なし"]);
  if (Number.isFinite(record.centroidTime)) rows.push(["セントロイド時刻（JST）", timeFormatter.format(record.centroidTime)]);
  if (Number.isFinite(record.centroidDepth)) rows.push(["セントロイド深さ", `${record.centroidDepth} km`]);
  const table = document.createElement("table");
  table.className = "focal-mechanism-metadata";
  table.append(textElement("caption", "解析結果"));
  const body = table.createTBody();
  for (const [label, value] of rows) {
    const heading = textElement("th", label);
    heading.scope = "row";
    const cell = textElement("td", value ?? missing);
    if (value == null) cell.classList.add("is-unavailable");
    body.insertRow().append(heading, cell);
  }
  return table;
}

function nodalPlanes(planes) {
  const table = document.createElement("table");
  table.append(textElement("caption", "節面の角度（°）"));
  const header = table.createTHead().insertRow();
  for (const label of ["節面", "走向", "傾斜", "すべり角"]) {
    const heading = textElement("th", label);
    heading.scope = "col";
    header.append(heading);
  }
  const body = table.createTBody();
  planes.forEach((plane, index) => {
    const heading = textElement("th", String(index + 1));
    heading.scope = "row";
    body.insertRow().append(heading, ...plane.map(value => textElement("td", String(value))));
  });
  return table;
}

function archiveDiagram(record) {
  const figure = document.createElement("figure");
  const canvas = document.createElement("canvas");
  canvas.width = 320; canvas.height = 320;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `下半球等積投影の発震機構図。上が北、右が東。${record.usgs ? "青" : "黒"}は押し、白は引き。`);
  const context = canvas.getContext("2d");
  if (!context) return textElement("p", "図を描画できません。節面の角度をご確認ください。");
  const pixels = context.createImageData(320, 320);
  for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) {
    const value = record.tensor
      ? tensorAmplitude(record.tensor, (x + .5 - 160)/150, (y + .5 - 160)/150)
      : doubleCoupleAmplitude(record.planes[0], (x + .5 - 160)/150, (y + .5 - 160)/150);
    if (value === null) continue;
    const index = (y*320+x)*4, shade = value >= 0 ? 20 : 255;
    pixels.data.set(record.usgs && value >= 0 ? [107,163,255,255] : [shade,shade,shade,255], index);
  }
  context.putImageData(pixels,0,0);
  context.strokeStyle = "#555"; context.lineWidth = 1.5; context.beginPath(); context.arc(160,160,150,0,Math.PI*2); context.stroke();
  if (record.usgs) {
    context.save();
    context.beginPath(); context.arc(160,160,150,0,Math.PI*2); context.clip();
    context.strokeStyle = "#607080"; context.lineWidth = 0.8;
    for (const plane of record.planes) {
      context.beginPath();
      mechanismPlaneLine(plane).forEach((point,index) => context[index ? "lineTo" : "moveTo"](160+150*point.x,160+150*point.y));
      context.stroke();
    }
    context.fillStyle = "#111"; context.font = "20px sans-serif";
    context.textAlign = "center"; context.textBaseline = "middle";
    for (const axis of record.axes ?? []) context.fillText(axis.name,160+150*axis.x,160+150*axis.y);
    context.restore();
  }
  figure.append(canvas, textElement("figcaption", `北 ↑ ・東 → ／ ${record.usgs ? "青" : "黒"}：押し、白：引き。${record.usgs ? "USGS" : "気象庁"}の${record.tensor ? "モーメントテンソルから描画（全成分）" : "節面データから描画（ダブルカップル成分）"}。下半球等積投影。`));
  return figure;
}

// A self-contained element also works when the earthquake list is re-rendered.
if (globalThis.customElements && !customElements.get("focal-mechanism")) {
  customElements.define("focal-mechanism", class extends HTMLElement {
    connectedCallback() {
      if (this.childElementCount) return;
      this.hidden = true;
      const eventKey = `${this.dataset.time}:${this.dataset.lon}:${this.dataset.lat}`;
      const details = document.createElement("details");
      details.append(textElement("summary", "発震機構"));
      const body = document.createElement("div");
      body.className = "focal-mechanism-body";
      details.append(body);
      this.append(details);
      let busy = false, loaded = false;
      const pendingDetails = [];
      const loadDetails = () => {
        if (details.open) pendingDetails.splice(0).forEach(request => void request());
      };
      const load = async () => {
        if (busy || loaded) return;
        if (!this.hasAttribute("data-time")) {
          return;
        }
        busy = true;
        pendingDetails.length = 0;
        body.setAttribute("aria-busy", "true");
        body.replaceChildren(textElement("p", "解析結果を確認しています…"));
        const time = Number(this.dataset.time);
        const event = { originTime: new Date(time).toISOString(), coordinates: [Number(this.dataset.lon), Number(this.dataset.lat)], magnitude: this.dataset.magnitude };
        const results = await Promise.all([...Object.entries(MECHANISM_TYPES).map(async ([type, definition]) => {
          try {
            const pages = await Promise.all(mechanismMonths(time).map(month => catalogue(month, type)));
            const match = matchMechanism(pages.flatMap(page => page.records), event);
            return { type, definition, archiveOnly: pages.every(page => page.archiveOnly), ...match };
          } catch { return { type, definition, status: "error" }; }
        }), loadUsgsMechanism(event).then(record => ({
          type: "usgs", definition: { label: record?.label ?? "USGS" }, status: record ? "matched" : "missing", record
        })).catch(() => ({ type: "usgs", definition: { label: "USGS" }, status: "error" }))]);
        busy = false;
        if (!this.isConnected) return;
        body.removeAttribute("aria-busy");
        body.replaceChildren();
        this.hidden = !results.some(result => result.status === "matched" || result.status === "error");
        const switcher = document.createElement("div");
        switcher.className = "focal-mechanism-source-switch mobile-dock-action-row mobile-dock-mode-switch mobile-dock-segmented";
        switcher.setAttribute("role", "group");
        switcher.setAttribute("aria-label", "発震機構の情報源");
        const panels = new Map();
        const buttons = new Map();
        let syncSwitcher = () => {};
        const selectSource = (key) => {
          for (const [id, panel] of panels) panel.hidden = id !== key;
          for (const [id, button] of buttons) {
            const selected = id === key;
            button.classList.toggle("active", selected);
            button.setAttribute("aria-pressed", String(selected));
          }
          if (selectedSources.size >= 40) selectedSources.delete(selectedSources.keys().next().value);
          selectedSources.set(eventKey, key);
          syncSwitcher();
        };
        body.append(switcher);
        for (const [key, label] of [["jma", "気象庁"], ["usgs", "USGS"]]) {
          const panel = document.createElement("div");
          panel.className = "focal-mechanism-source-panel";
          panel.setAttribute("role", "region");
          panel.setAttribute("aria-label", `${label}の発震機構`);
          const button = textElement("button", label);
          button.type = "button";
          button.className = "mobile-dock-action";
          button.addEventListener("click", () => selectSource(key));
          panels.set(key, panel); buttons.set(key, button);
          switcher.append(button); body.append(panel);
        }
        for (const result of results) {
          if (result.status !== "matched" && result.status !== "error") continue;
          const section = document.createElement("section");
          section.append(textElement("h4", result.definition.label));
          if (result.status !== "matched") {
            section.append(textElement("p", result.status === "error" ? "取得できませんでした。時間をおいて再試行してください。" : result.archiveOnly ? "この期間は確定CMTデータを表示しています。初動解の過去資料は対象外です。" : result.status === "ambiguous" ? "近い時刻・位置に複数の解析結果があり、自動照合できません。" : "公開一覧に一致する解析結果がありません。未掲載・公開対象外の場合があります。"));
          } else {
            const record = result.record;
            const links = record.usgs ? { source: record.source } : record.archive ? { source: "https://www.data.jma.go.jp/eqev/data/bulletin/cmt.html" } : mechanismLinks(result.type, record.id);
            if (!links) continue;
            const metadata = textElement("p", `${timeFormatter.format(record.time)}（日本時間） ${record.place}`);
            metadata.className = "focal-mechanism-origin";
            const fetchDetails = !record.archive;
            const table = mechanismMetadata(record, result.type, fetchDetails ? "取得中…" : undefined);
            section.append(metadata, table);
            if (record.archive) section.append(archiveDiagram(record));
            else {
              const image = document.createElement("img");
              image.src = links.image;
              image.alt = `${record.place}の${result.definition.label}（気象庁作成）`;
              image.loading = "lazy";
              image.addEventListener("error", () => image.replaceWith(textElement("p", "図を読み込めません。気象庁の詳細ページをご確認ください。")), { once: true });
              section.append(image);
            }
            if (fetchDetails) pendingDetails.push(async () => {
              try {
                const { details: extra } = await cachedJmaRequest(record.id, () => fetchJmaMechanism({ id: record.id, type: result.type }));
                if (!extra) throw new Error("unavailable");
                table.replaceWith(mechanismMetadata({ ...record, ...extra }, result.type));
              } catch {
                table.replaceWith(mechanismMetadata(record, result.type, "取得できませんでした"));
              }
            });
            if (record.planes.length) section.append(nodalPlanes(record.planes));
            const link = textElement("a", record.usgs ? "USGSの解析結果を開く ↗" : "気象庁の詳細・原図を開く ↗");
            link.href = links.source; link.target = "_blank"; link.rel = "noopener noreferrer";
            section.append(link);
          }
          panels.get(result.type === "usgs" ? "usgs" : "jma").append(section);
        }
        for (const panel of panels.values()) {
          if (!panel.childElementCount) panel.append(textElement("p", "一致する解析結果は公開されていません。"));
        }
        selectSource(selectedSources.get(eventKey) ?? (results.some(r => r.type !== "usgs" && r.status === "matched") ? "jma" : "usgs"));
        // The switch is created after the asynchronous mechanism lookup.
        void import("./leftPanel.js").then(({ setupSegmentedControls, syncMobileDockSegmentIndicators }) => {
          if (!switcher.isConnected) return;
          syncSwitcher = () => syncMobileDockSegmentIndicators(switcher);
          setupSegmentedControls(switcher);
        });
        body.append(textElement("p", "解析結果は機関ごとに異なり、未掲載・後日修正の場合があります。2つの節面だけでは実際の断層面は特定できません。"));
        const source = textElement("a", "発震機構の公開一覧 ↗");
        source.href = `${MECHANISM_ROOT}index.html`; source.target = "_blank"; source.rel = "noopener noreferrer";
        panels.get("jma").append(source);
        loaded = !results.some(result => result.status === "error");
        if (!loaded) { const retry = textElement("button", "再読み込み"); retry.type = "button"; retry.addEventListener("click", load); body.append(retry); }
        details.open = openedEvents.has(eventKey);
        loadDetails();
      };
      details.addEventListener("toggle", () => {
        if (!this.isConnected) return;
        if (details.open) {
          if (openedEvents.size >= 40) openedEvents.delete(openedEvents.values().next().value);
          openedEvents.add(eventKey);
          loadDetails();
        } else openedEvents.delete(eventKey);
      });
      void load();
    }
  });
}
