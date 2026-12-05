import { getMeteoScopeAccountSessionToken } from "../domain/quizRankingClient.js";
import { WARNING_CHAT_LANGUAGES, warningChatQuestions, WARNING_CHAT_TOPICS, WARNING_CHAT_LIMITS } from "../ai/warningChatPolicy.js";
import { renderSeismicChatEvidence } from "./seismicChatEvidence.js";
import { localizeText } from "./locale.js";
import { PREFECTURE_NAMES } from "../jma/warningCore.js";
import { formatWarningOutlookTime } from "../warningOutlookTime.js";
import { createWarningChatConversation } from "./warningChatConversation.js";
import {
  loadWarningChatConsent, saveWarningChatConsent, WARNING_CHAT_CONSENT_STORAGE_KEY
} from "../preferences/warningChatConsent.js";

export function setupWarningChatModal({ isEarlyAccessEnabled = () => false, getCurrentLocation = () => ({}), onOpenAccount = () => {} } = {}) {
  const button = document.getElementById("warning-chat-button");
  const modal = document.getElementById("warning-chat-modal");
  if (!button || !modal) return;
  const byId = (id) => document.getElementById(`warning-chat-${id}`);
  const form = byId("form");
  const consent = byId("consent");
  const consentDetails = byId("consent-details");
  const status = byId("status");
  const areaSelect = byId("area");
  const prefecture = byId("prefecture");
  const language = byId("language");
  const topic = byId("topic");
  const eventSelect = byId("event");
  const forecastAreaSelect = byId("forecast-area");
  let areas = [];
  let history = [];
  let context = null;
  let configured = false;
  let availabilityNotice = "AI回答は準備中です。";
  let sequence = 0;
  let controller;
  let busy = false;
  const conversation = createWarningChatConversation({viewport: modal.querySelector(".warning-chat-body"),
    messages: byId("messages"), latestButton: byId("latest")});

  for (const [value, label] of Object.entries(PREFECTURE_NAMES).sort(([a], [b]) => a.localeCompare(b))) prefecture.add(new Option(label, value));
  for (const [value, label] of Object.entries(WARNING_CHAT_LANGUAGES)) language.add(new Option(label, value));
  for (const [value, label] of Object.entries(WARNING_CHAT_TOPICS)) topic.add(new Option(label, value));
  function syncTopic() {
    byId("event-label").hidden = topic.value === "weather";
    byId("forecast-area-label").hidden = topic.value !== "tsunami";
    byId("prefecture-label").hidden = topic.value === "tsunami";
    byId("area-label").hidden = topic.value === "tsunami";
    byId("empty").textContent = ({ weather: "天気予報や防災情報を聞けます", earthquake: "地震について、何を知りたいですか？", tsunami: "津波の発表について質問できます" })[topic.value];
    syncQuestions();
    syncSelection();
  }
  function syncQuestions() {
    byId("questions").replaceChildren();
    for (const question of warningChatQuestions({ topic: topic.value, eventId: eventSelect.value, areaName: areaSelect.selectedOptions[0]?.textContent || "選択した市区町村" })) {
      const quick = document.createElement("button");
      quick.type = "button";
      quick.textContent = question;
      quick.addEventListener("click", () => { byId("question").value = localizeText(question); resizeInput(); byId("question").focus(); });
      byId("questions").append(quick);
    }
  }

  function syncAccess() {
    button.hidden = !isEarlyAccessEnabled();
    if (button.hidden) close();
  }
  function setStatus(text) { status.textContent = text; }
  function syncConsentDetails(visible) {
    byId("consent-summary").textContent = localizeText(
      consent.checked ? "送信について確認済み" : "送信前に確認してください"
    );
    consentDetails.hidden = !visible;
    consentDetails.open = visible;
  }
  function hideHelp({ focus = false } = {}) {
    byId("help").hidden = true;
    byId("help").open = false;
    byId("info").setAttribute("aria-expanded", "false");
    if (focus) byId("info").focus({ preventScroll: true });
  }
  function showHelp() {
    byId("help").hidden = false;
    byId("help").open = true;
    byId("info").setAttribute("aria-expanded", "true");
    byId("settings").open = false;
    byId("official").open = false;
  }
  function clearConversation({keepCurrentTurn = false} = {}) {
    history = []; conversation.clear({keepCurrentTurn});
    byId("empty").hidden = keepCurrentTurn; byId("questions").hidden = keepCurrentTurn;
  }
  function resizeInput() {
    const input = byId("question");
    input.style.height = "auto";
    const style = getComputedStyle(input);
    const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const height = Math.ceil(input.scrollHeight + border);
    input.style.height = `${Math.min(120, height)}px`;
    input.style.overflowY = height > 120 ? "auto" : "hidden";
  }
  function syncSelection() {
    const region = topic.value === "tsunami" ? forecastAreaSelect.selectedOptions[0]?.textContent || "予報区の概要" : `${PREFECTURE_NAMES[prefecture.value] ?? ""} ${areaSelect.selectedOptions[0]?.textContent ?? ""}`;
    byId("selection").textContent = region.trim();
    byId("selection-language").textContent = WARNING_CHAT_LANGUAGES[language.value] ?? "";
  }
  function setBusy(value) {
    busy = value;
    form.setAttribute("aria-busy", String(value));
    byId("question").readOnly = value;
    byId("send").disabled = value || !configured || !/^\d{7}$/u.test(areaSelect.value);
    for (const select of [prefecture, areaSelect, language, topic, eventSelect, forecastAreaSelect]) select.disabled = value;
  }
  async function request(query = "", payload, signal) {
    const base = location.hostname.endsWith("github.io") ? "https://meteoscope.pages.dev/api/warning-chat" : "/api/warning-chat";
    const headers = new Headers();
    const token = getMeteoScopeAccountSessionToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (payload) headers.set("Content-Type", "application/json");
    let response;
    try {
      response = await fetch(`${base}${query}`, { method: payload ? "POST" : "GET", headers, body: payload ? JSON.stringify(payload) : undefined, signal, credentials: "include", cache: "no-store" });
    } catch (error) {
      if (error.name === "AbortError") throw error;
      throw new Error("チャットに接続できません。通信状態をご確認ください。");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "チャットに接続できませんでした。");
      error.data = data;
      error.status = response.status;
      throw error;
    }
    return data;
  }
  function fillAreas(preferred = "") {
    areaSelect.replaceChildren();
    for (const area of areas.filter((item) => item.code.startsWith(prefecture.value)).sort((a, b) => a.name.localeCompare(b.name, "ja"))) areaSelect.add(new Option(area.name, area.code));
    if (areas.some((area) => area.code === preferred && area.code.startsWith(prefecture.value))) areaSelect.value = preferred;
    syncSelection();
  }
  function appendSources(container, sources) {
    for (const source of sources) {
      const link = document.createElement("a");
      link.href = source.url;
      link.textContent = source.title;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      container.append(link);
    }
  }
  function renderContext(value) {
    context = value;
    if (value?.topic && value.topic !== topic.value) { topic.value = value.topic; syncTopic(); }
    const panel = byId("evidence");
    panel.replaceChildren();
    byId("subject").hidden = topic.value === "weather";
    byId("subject").disabled = !value;
    byId("subject-label").textContent = topic.value === "tsunami" ? "対象の津波情報" : "対象の地震";
    byId("subject-text").textContent = "対象を確認しています…";
    if (!value) return;
    if (value.referenceKind === "seismic-advisory") {
      byId("subject").hidden = true;
      const note = document.createElement("p");
      note.textContent = value.knowledgeOnly ? "気象庁の資料に基づく制度・防災対応の解説です。現在の発表状況とは区別してください。"
        : "公式ページの最新掲載欄です。掲載日と現在の発表状況は異なります。有効・解除の判定はしていません。";
      panel.append(note);
      for (const bulletin of value.advisories ?? []) {
        const row = document.createElement("p");
        row.textContent = bulletin.availability === "available" ? `${bulletin.issuedDate} 掲載 · ${bulletin.title}\n${bulletin.headline}${bulletin.assessment ? `\n${bulletin.assessment}` : ""}` : "公式資料を取得できません。発表なしを意味しません。";
        panel.append(row);
      }
      appendSources(panel, value.sources);
      return;
    }
    if (value.knowledgeOnly) {
      byId("subject").hidden = true;
      const note = document.createElement("p");
      note.textContent = value.referenceKind === "excluded" ? "指定された種類の情報は回答対象外です。"
        : value.referenceKind === "evacuation"
        ? "気象庁の資料に基づく一般的な避難行動です。現在の避難指示や避難所の開設状況は取得していません。"
        : "気象庁の用語解説です。現在の地域の発表状況は示していません。";
      panel.append(note);
      appendSources(panel, value.sources);
      return;
    }
    if (value.topic && value.topic !== "weather") {
      const oldEvent = eventSelect.value;
      eventSelect.replaceChildren(new Option("最新の発表を確認", ""));
      for (const event of value.selection?.events ?? []) eventSelect.add(new Option(`${event.eventTime ? new Date(event.eventTime).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "時刻調査中"} ${event.location}`, event.id));
      eventSelect.value = [...eventSelect.options].some((option) => option.value === oldEvent) ? oldEvent : "";
      const oldArea = forecastAreaSelect.value;
      forecastAreaSelect.replaceChildren(new Option("全予報区の概要", ""));
      for (const area of value.selection?.forecastAreas ?? []) forecastAreaSelect.add(new Option(area.name, area.code));
      forecastAreaSelect.value = [...forecastAreaSelect.options].some((option) => option.value === oldArea) ? oldArea : "";
      syncSelection();
      syncQuestions();
      if (value.recentEarthquakes) {
        byId("subject-text").textContent = `${value.areaName} · 最近${value.recentEarthquakes.searchedCount}件の地震を確認`;
        byId("subject").disabled = true;
        renderSeismicChatEvidence(panel, value);
        return;
      }
      const quake = value.earthquake;
      const selected = value.selection.events.find((event) => event.id === value.selection.eventId);
      const stamp = value.topic === "earthquake" ? quake?.eventTime || selected?.eventTime : value.issuedAt;
      const when = stamp ? new Date(stamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "時刻調査中";
      const ended = value.tsunami?.state === "expired" ? "（期限切れの資料）" : (value.tsunami?.state === "cancelled" || quake?.reportState === "取消") ? "（解除・取消の資料）" : "";
      byId("subject-text").textContent = value.availability === "empty" ? "対象の電文が見つかりません" : `${when}${value.topic === "tsunami" ? "発表" : "発生"} · ${quake?.location || selected?.location || value.tsunami?.kind || "調査中"}${ended}`;
      byId("subject").disabled = !value.selection.events.length;
      renderSeismicChatEvidence(panel, value);
      return;
    }
    if (value.appData) {
      const note = document.createElement("p");
      note.textContent = `${value.appData.label}の取得資料です。回答に記載された地点・対象地域・日時をご確認ください。`;
      panel.append(note);
      appendSources(panel, value.sources);
      return;
    }
    if (value.forecast || value.earlyWarning) {
      const note = document.createElement("p");
      note.textContent = value.forecast ? `${value.areaName}に対応する区域の天気予報です。気温は予報地点の値です。`
        : `${value.earlyWarning.areaName}の早期注意情報（警報級の可能性）です。発表中の警報とは異なります。`;
      const time = document.createElement("p");
      time.className = "warning-chat-meta";
      time.textContent = `発表 ${new Date(value.issuedAt).toLocaleString("ja-JP", {timeZone: "Asia/Tokyo", hour12: false})}（日本時間）`;
      panel.append(note, time);
      appendSources(panel, value.sources);
      return;
    }
    const facts = document.createElement("p");
    facts.textContent = value.warnings.length ? value.warnings.map((item) => item.label).join("／") : "この資料に発表中の気象警報・注意報はありません。安全を保証する表示ではありません。";
    const time = document.createElement("p");
    time.className = "warning-chat-meta";
    const formatTime = (input) => input ? new Date(input).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", hour12: false }) : "取得できていません";
    time.textContent = `発表 ${formatTime(value.issuedAt)} · 取得 ${formatTime(value.fetchedAt)}（日本時間）`;
    panel.append(facts);
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "時間帯別の見通し・出典";
    details.append(summary, time);
    const outlook = document.createElement("p");
    outlook.textContent = value.outlookAvailable
      ? value.outlook.map((row) => `${row.type}${row.localName ? `（${row.localName}）` : ""}：${row.slots.map((slot) => `${new Date(slot.time).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" })} ${formatWarningOutlookTime(slot)} ${slot.description}`).join("／")}`).join("\n") || "警報・注意報級の時間帯の掲載はありません。警報解除の確約ではありません。"
      : "時間帯別の見通しを取得できません。終了時刻は判断できません。";
    details.append(outlook);
    appendSources(details, value.sources);
    panel.append(details);
  }
  async function refreshContext() {
    const id = ++sequence;
    const selection = selectedContext();
    controller?.abort();
    controller = new AbortController();
    clearConversation();
    renderContext(null);
    setBusy(true);
    setStatus("気象庁の情報を確認しています…");
    try {
      const data = await request(`?${new URLSearchParams(selection)}`, undefined, controller.signal);
      if (id !== sequence || modal.hidden) return;
      renderContext(data.context);
      setStatus(availabilityNotice);
    } catch (error) { if (id === sequence && error.name !== "AbortError") {
      if ([401,403].includes(error.status)) configured = false;
      setStatus(error.message); byId("subject-text").textContent = "対象の情報を確認できません";
    } }
    finally { if (id === sequence) setBusy(false); }
  }
  async function open() {
    if (!isEarlyAccessEnabled()) return;
    syncConsentDetails(false);
    modal.hidden = false;
    document.body.classList.add("modal-open");
    button.setAttribute("aria-expanded", "true");
    byId("close").focus();
    const id = ++sequence;
    controller?.abort();
    controller = new AbortController();
    setBusy(true);
    setStatus("利用状態を確認しています…");
    try {
      const [availability, catalog] = await Promise.all([
        request("", undefined, controller.signal),
        areas.length ? Promise.resolve({ areas }) : fetch(`${import.meta.env?.BASE_URL ?? "/"}data/jma-weather-warning-municipality-index.json`, { signal: controller.signal }).then((response) => { if (!response.ok) throw new Error("地域一覧を取得できませんでした。"); return response.json(); })
      ]);
      if (id !== sequence || modal.hidden) return;
      configured = availability.configured === true;
      availabilityNotice = availability.message || (configured ? "" : "AI回答は準備中です。");
      areas = catalog.areas ?? [];
      const code = String(getCurrentLocation()?.areaCode || areaSelect.value || "1310100");
      prefecture.value = code.slice(0, 2);
      fillAreas(code);
      language.value = document.documentElement.lang === "en" ? "en" : "ja";
      syncTopic();
      byId("settings").open = false;
      byId("official").open = false;
      hideHelp();
      await refreshContext();
    } catch (error) { if (id === sequence && error.name !== "AbortError") { configured = false; setStatus(error.message); setBusy(false); if ([401, 403].includes(error.status)) showHelp(); } }
  }
  function close() {
    if (modal.hidden) return;
    hideHelp();
    modal.hidden = true;
    ++sequence;
    controller?.abort();
    clearConversation();
    renderContext(null);
    configured = false;
    setBusy(false);
    button.setAttribute("aria-expanded", "false");
    if (!document.querySelector(".warning-modal:not([hidden])")) document.body.classList.remove("modal-open");
    const focusTarget = button.closest("#map-utility-actions")
      ? document.getElementById("map-utility-menu-toggle") : button;
    if (!button.hidden) focusTarget?.focus({ preventScroll: true });
  }
  function addQuestion(text) {
    byId("empty").hidden = true;
    byId("questions").hidden = true;
    conversation.addQuestion("あなた", text);
  }
  function selectedContext() {
    return { areaCode: areaSelect.value, topic: topic.value, eventId: topic.value === "weather" ? "" : eventSelect.value,
      forecastAreaCode: topic.value === "tsunami" ? forecastAreaSelect.value : "",
      ...(topic.value === "earthquake" && !eventSelect.value && context?.earthquakeScope ? {earthquakeScope: context.earthquakeScope} : {}),
      ...(topic.value === "weather" && context?.weatherScope ? {weatherScope: context.weatherScope} : {}) };
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || !configured || !/^\d{7}$/u.test(areaSelect.value) || !isEarlyAccessEnabled() || !consent.checked) return;
    const question = byId("question").value.trim();
    if (!question) return;
    const id = ++sequence;
    controller?.abort();
    controller = new AbortController();
    setBusy(true);
    addQuestion(question);
    conversation.startPending();
    setStatus("回答を準備しています…");
    try {
      const data = await request("", { ...selectedContext(), language: language.value, question, history, revision: context?.revision ?? "", consent: true }, controller.signal);
      if (id !== sequence || modal.hidden || !isEarlyAccessEnabled()) return;
      if (data.context.revision !== context?.revision) clearConversation({keepCurrentTurn: true});
      renderContext(data.context);
      conversation.addAnswer(data.answerKind === "unsupported" ? "回答対象外" : data.answerKind === "official" ? "気象庁の資料から確認" : "AIによる説明 · Gemma 4", data.answer);
      history.push({ role: "user", content: question }, { role: "assistant", content: data.answer });
      history = history.slice(-4);
      byId("question").value = "";
      resizeInput();
      if (data.quota?.counted === false) {
        setStatus("AIを使用していません。1日10回の制限には含まれません。");
      } else if (data.quota) {
        const atLimit = data.quota.accountUsed >= WARNING_CHAT_LIMITS.perAccount || (data.quota.dailyLimit !== null && data.quota.used >= data.quota.dailyLimit);
        setStatus(`AI回答：本日 ${data.quota.accountUsed}/${WARNING_CHAT_LIMITS.perAccount}回${atLimit ? " · AI回答は上限に達しました（日本時間9時再開）。AIを使用しない回答は利用できます。" : ""}`);
      } else setStatus("回答対象外です。利用回数は消費していません。");
    } catch (error) {
      if (id !== sequence || error.name === "AbortError") return;
      if (error.data?.context) { clearConversation(); renderContext(error.data.context); }
      if ([401, 403].includes(error.status)) { configured = false; availabilityNotice = error.message; }
      if ([401, 403].includes(error.status)) showHelp();
      setStatus(error.message);
    } finally { if (id === sequence) { conversation.stopPending(); setBusy(false); } }
  });
  button.addEventListener("click", () => void open());
  byId("close").addEventListener("click", close);
  byId("account").addEventListener("click", () => { close(); onOpenAccount(); });
  byId("refresh").addEventListener("click", () => { if (!busy) void refreshContext(); });
  byId("info").addEventListener("click", () => {
    if (byId("help").hidden) showHelp();
    else hideHelp();
  });
  byId("privacy").addEventListener("click", () => {
    hideHelp();
    syncConsentDetails(true);
    consent.focus();
  });
  prefecture.addEventListener("change", () => { fillAreas(); void refreshContext(); });
  areaSelect.addEventListener("change", () => { syncSelection(); void refreshContext(); });
  language.addEventListener("change", () => { syncSelection(); clearConversation(); });
  topic.addEventListener("change", () => {
    byId("settings").open = false;
    byId("official").open = false;
    eventSelect.replaceChildren(new Option("最新の発表を確認", ""));
    forecastAreaSelect.replaceChildren(new Option("全予報区の概要", ""));
    syncTopic(); void refreshContext();
  });
  eventSelect.addEventListener("change", () => {
    forecastAreaSelect.replaceChildren(new Option("全予報区の概要", ""));
    void refreshContext();
  });
  forecastAreaSelect.addEventListener("change", () => { syncSelection(); void refreshContext(); });
  byId("subject").addEventListener("click", () => { byId("official").open = false; hideHelp(); byId("settings").open = true; eventSelect.focus(); });
  consent.checked = loadWarningChatConsent();
  consent.addEventListener("change", () => {
    saveWarningChatConsent(consent.checked);
    syncConsentDetails(!consent.checked);
    if (consent.checked) byId("question").focus();
  });
  consent.addEventListener("invalid", () => syncConsentDetails(true));
  window.addEventListener("storage", (event) => {
    if (event.key !== WARNING_CHAT_CONSENT_STORAGE_KEY && event.key !== null) return;
    const accepted = loadWarningChatConsent();
    if (consent.checked === accepted) return;
    consent.checked = accepted;
    syncConsentDetails(!accepted && !modal.hidden);
  });
  byId("question").addEventListener("input", resizeInput);
  byId("question").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!byId("send").disabled) form.requestSubmit();
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
    else {
      if (!event.target.closest("#warning-chat-help, #warning-chat-info")) hideHelp();
      if (!event.target.closest(".warning-chat-toolbar, #warning-chat-info, #warning-chat-help, #warning-chat-subject")) {
        byId("settings").open = false;
        byId("official").open = false;
      }
    }
  });
  modal.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      const tool = [byId("settings"), byId("official"), byId("help")].find((element) => element.open && !element.hidden);
      if (tool) {
        if (tool === byId("help")) hideHelp({ focus: true });
        else { tool.open = false; tool.querySelector("summary")?.focus({ preventScroll: true }); }
      }
      else close();
    }
    if (event.key === "Tab") {
      const focusable = [...modal.querySelectorAll("button:not(:disabled),select:not(:disabled),textarea,input,a[href],summary")].filter((element) => !element.hidden && element.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  document.addEventListener("meteoscope:early-access-change", syncAccess);
  window.addEventListener("meteoscope:account-change", close);
  syncAccess();
}
