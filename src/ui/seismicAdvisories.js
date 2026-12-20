import { createSeismicLongRefreshSchedule, fetchSeismicAdvisories, formatSeismicAdvisoryText, seismicAdvisoryParagraphs, isNankaiCautionPeriod, isRecentSeismicAdvisory, mergeSeismicAdvisories } from "../jma/seismicAdvisories.js";
import { localizeText } from "./locale.js";
import { formatConnectionStatus } from "./dataConnectionStatus.js";

const GUIDES = {
  VYSE50: "https://www.jma.go.jp/jma/kishou/know/jishin/nteq/info_criterion.html",
  VYSE60: "https://www.jma.go.jp/jma/kishou/know/jishin/nceq/bosai.html"
};
const formatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
let initialized = false;

export function setupSeismicAdvisories() {
  const clock = document.getElementById("clock");
  if (initialized || !clock) return;
  initialized = true;
  const labels = document.createElement("div");
  labels.className = "seismic-advisory-labels";
  labels.hidden = true;
  clock.append(labels);
  // Anchor notices below the clock and any advisory labels.
  const syncLabelSpace = () => {
    const height = labels.hidden ? 0 : Math.ceil(labels.getBoundingClientRect().height) + 12;
    const root = document.documentElement.style;
    root.setProperty("--seismic-label-space", `${height}px`);
    const clockRect = clock.getBoundingClientRect();
    const bottom = Math.max(clockRect.bottom, labels.hidden ? 0 : labels.getBoundingClientRect().bottom);
    root.setProperty("--notice-anchor-top", `${Math.ceil(bottom + 8)}px`);
    root.setProperty("--notice-anchor-right", `${Math.max(12, Math.ceil(window.innerWidth - clockRect.right))}px`);
    const menu = document.getElementById("map-utility-menu-toggle");
    if (menu) {
      const rect = menu.getBoundingClientRect();
      root.setProperty("--notice-menu-right", `${Math.ceil(rect.right + 8)}px`);
      root.setProperty("--notice-menu-top", `${Math.max(8, Math.floor(rect.top + rect.height / 2 - 28))}px`);
      root.setProperty("--notice-clock-left", `${Math.floor(clockRect.left)}px`);
    }
  };
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(syncLabelSpace);
    observer.observe(labels);
    observer.observe(clock);
    const menu = document.getElementById("map-utility-menu-toggle");
    if (menu) observer.observe(menu);
  }
  window.addEventListener("resize", syncLabelSpace);
  syncLabelSpace();

  const modal = document.createElement("div");
  modal.className = "warning-modal seismic-advisory-modal";
  modal.hidden = true;
  modal.innerHTML = `<div class="warning-modal-backdrop" data-advisory-close></div>
    <section class="warning-modal-panel seismic-advisory-panel" role="dialog" aria-modal="true" aria-labelledby="seismic-advisory-title">
      <header class="settings-modal-header"><h2 id="seismic-advisory-title"></h2>
      <button class="warning-modal-close" type="button" data-advisory-close aria-label="閉じる"></button></header>
      <div class="warning-modal-body seismic-advisory-body">
        <p class="seismic-advisory-time"></p><p class="seismic-advisory-period" hidden>巨大地震注意対応の期間です。気象庁の発表内容は以下をご確認ください。</p><div class="seismic-advisory-text"></div>
        <details class="seismic-advisory-appendix"><summary>参考情報</summary><p></p></details>
        <p class="seismic-advisory-next"></p>
        <div class="seismic-advisory-links"><a target="_blank" rel="noopener noreferrer">気象庁の発表電文 ↗</a>
        <a target="_blank" rel="noopener noreferrer">気象庁の解説 ↗</a></div>
      </div>
    </section>`;
  document.body.append(modal);
  let items = [], selectedCode = "", opener = null, busy = false, detailKey = "";
  const longSchedule = createSeismicLongRefreshSchedule();
  let lastCompleteFetch = null, longFetchFailed = false;
  function updateFetchStatus(state) {
    const node = document.querySelector("[data-jma-advisory-status]");
    if (!node) return;
    const last = lastCompleteFetch ? formatConnectionStatus({ lastHttpSuccessAt: lastCompleteFetch }).http : "";
    node.textContent = state === "success" ? last
      : `${state === "partial" ? "一部取得失敗" : "取得失敗"}（前回情報を保持）${last ? ` · ${last}` : ""}`;
  }
  const buttons = new Map();
  const close = () => {
    modal.hidden = true;
    if (!document.querySelector(".warning-modal:not([hidden])")) document.body.classList.remove("modal-open");
    selectedCode = "";
    if (opener?.isConnected) opener.focus();
    else document.getElementById("clock-display-button")?.focus();
    opener = null;
  };
  function renderDetail(item) {
    const caution = isNankaiCautionPeriod(item);
    const key = JSON.stringify([item.title, item.published, item.body, item.appendix, item.nextAdvisory, item.url, caution]);
    if (key === detailKey) return;
    detailKey = key;
    const title = modal.querySelector("h2");
    title.textContent = item.title;
    title.classList.toggle("is-long-title", item.title.length > 17);
    modal.querySelector(".seismic-advisory-time").textContent = `発表 ${formatter.format(item.published)}（日本時間） · 気象庁`;
    modal.querySelector(".seismic-advisory-period").hidden = !caution;
    modal.querySelector(".seismic-advisory-text").replaceChildren(...seismicAdvisoryParagraphs(item.body).map(text => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      return paragraph;
    }));
    const appendix = modal.querySelector(".seismic-advisory-appendix");
    appendix.hidden = !item.appendix;
    appendix.querySelector("p").textContent = formatSeismicAdvisoryText(item.appendix);
    const next = modal.querySelector(".seismic-advisory-next");
    next.hidden = !item.nextAdvisory;
    next.textContent = item.nextAdvisory ? `次回発表予定　${formatSeismicAdvisoryText(item.nextAdvisory)}` : "";
    const links = modal.querySelectorAll(".seismic-advisory-links a");
    links[0].href = item.url;
    links[1].href = GUIDES[item.code];
  }
  function open(item, button) {
    selectedCode = item.code; opener = button;
    renderDetail(item);
    modal.querySelector(".seismic-advisory-appendix").open = false;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    modal.querySelector("[data-advisory-close].warning-modal-close").focus();
  }
  function render() {
    const visible = items.filter(item => isRecentSeismicAdvisory(item));
    for (const [code, button] of buttons) {
      if (!visible.some(item => item.code === code)) { button.remove(); buttons.delete(code); }
    }
    for (const item of visible) {
      let button = buttons.get(item.code);
      if (!button) {
        button = document.createElement("button");
        button.type = "button"; button.setAttribute("aria-haspopup", "dialog");
        button.addEventListener("click", () => {
          const current = items.find(value => value.code === item.code && isRecentSeismicAdvisory(value));
          if (current) open(current, button);
        });
        labels.append(button); buttons.set(item.code, button);
      }
      const cautionPeriod = isNankaiCautionPeriod(item);
      const label = cautionPeriod ? "南海トラフ地震臨時情報（注意対応期間）" : item.title;
      button.dataset.level = item.keyword === "調査終了" ? "ended"
        : item.keyword === "巨大地震警戒" && !cautionPeriod ? "warning" : "advisory";
      if (button.textContent !== label) button.textContent = label;
      button.title = `気象庁発表 ${formatter.format(item.published)}`;
    }
    labels.hidden = !visible.length;
    syncLabelSpace();
    if (selectedCode) {
      const current = visible.find(item => item.code === selectedCode);
      if (!current) close();
      else renderDetail(current);
    }
  }
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    const includeLong = longSchedule.due();
    try {
      const result = await fetchSeismicAdvisories({ includeLong, withStatus: true });
      labels.dataset.connectionState = result.failed ? "unavailable" : "available";
      if (includeLong) {
        longFetchFailed = !result.longSucceeded;
        longSchedule.complete(result.longSucceeded);
      }
      const partial = result.partial || longFetchFailed;
      if (!partial) lastCompleteFetch = new Date().toISOString();
      updateFetchStatus(result.failed ? "failed" : partial ? "partial" : "success");
      items = mergeSeismicAdvisories(items, result.items);
    }
    catch {
      labels.dataset.connectionState = "unavailable";
      updateFetchStatus("failed");
      if (includeLong) { longFetchFailed = true; longSchedule.complete(false); }
      /* Preserve the last published bulletin until its display window ends. */
    }
    finally { busy = false; render(); }
  }
  modal.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("[data-advisory-close]")) close();
  });
  document.addEventListener("keydown", event => {
    if (modal.hidden) return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    if (event.key === "Tab") {
      const focusable = [...modal.querySelectorAll("button, a[href], summary")].filter(el => el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  // Translate interface labels using the same locale service as the other dialogs.
  modal.querySelector(".warning-modal-close").setAttribute("aria-label", localizeText("閉じる"));
  window.setInterval(() => { render(); void refresh(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { render(); void refresh(); } });
  void refresh();
}
