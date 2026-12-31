import { escapeHtmlStringPadded as escapeHtml } from "./utils/html.js";
import { setupLocale } from "./ui/locale.js";
import { renderSevenSegmentClock } from "./ui/time.js";
import { renderWarningChatUsage } from "./ui/adminWarningChatUsage.js";
import { renderWarningRegionAreas, renderWarningStatus } from "./ui/adminWarningStatus.js";
import { createAdminWorkspace, filterAdminAccounts, loadAdminResources, setAdminMessage as setMessage } from "./ui/adminWorkspace.js";

const API_BASE = "/api/admin";
const DEFAULT_CONFIG = {
  maintenance: {
    enabled: false,
    message: ""
  }
};

let currentConfig = structuredClone(DEFAULT_CONFIG);
let currentNotices = [];
let currentFeedback = [];
let currentPushBroadcasts = [];
let currentAccounts = [];
let currentAccountTotal = 0;
let nextAccountOffset = null;
let workspace;
let failedResources = [];
let dashboardLoading = false;
let warningStatusSnapshot = null;
let warningStatusSummary = null;
let warningStatusLastAttemptAt = 0;
let warningStatusFetchedLabel = "";
let warningStatusLoading = false;
let usageLoading = false;
let loginCooldownTimer = null;
const WARNING_STATUS_REFRESH_MS = 2 * 60 * 1000;
if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
  const usageSourceNote = document.getElementById("usage-source-note");
  if (usageSourceNote) usageSourceNote.hidden = false;
}

const elements = {
  loginView: document.getElementById("login-view"),
  dashboardView: document.getElementById("dashboard-view"),
  loginForm: document.getElementById("login-form"),
  password: document.getElementById("admin-password"),
  loginMessage: document.getElementById("login-message"),
  dashboardMessage: document.getElementById("dashboard-message"),
  logoutButton: document.getElementById("logout-button"),
  refreshStatusButton: document.getElementById("refresh-status-button"),
  refreshWarningStatusButton: document.getElementById("refresh-warning-status-button"),
  warningStatusMessage: document.getElementById("warning-status-message"),
  warningStatusTime: document.getElementById("warning-status-time"),
  warningStatusCounts: document.getElementById("warning-status-counts"),
  warningStatusRegions: document.getElementById("warning-status-regions"),
  refreshQuotaButton: document.getElementById("refresh-quota-button"),
  statusList: document.getElementById("status-list"),
  quotaOverallStatus: document.getElementById("quota-overall-status"),
  quotaPeriodLabel: document.getElementById("quota-period-label"),
  quotaMetrics: document.getElementById("quota-metrics"),
  quotaNote: document.getElementById("quota-note"),
  warningChatMetrics: document.getElementById("warning-chat-metrics"),
  quizMetricsList: document.getElementById("quiz-metrics-list"),
  accountList: document.getElementById("admin-account-list"),
  accountCount: document.getElementById("admin-account-count"),
  accountSearch: document.getElementById("admin-account-search"),
  accountFilter: document.getElementById("admin-account-filter"),
  accountFilterCount: document.getElementById("admin-account-filter-count"),
  loadErrors: document.getElementById("admin-load-errors"),
  loadErrorText: document.getElementById("admin-load-error-text"),
  retryLoadButton: document.getElementById("admin-retry-load-button"),
  refreshAccountsButton: document.getElementById("refresh-accounts-button"),
  loadMoreAccountsButton: document.getElementById("load-more-accounts-button"),
  maintenanceEnabled: document.getElementById("maintenance-enabled"),
  maintenanceMessage: document.getElementById("maintenance-message"),
  saveConfigButton: document.getElementById("save-config-button"),
  noticeList: document.getElementById("notice-list"),
  addNoticeButton: document.getElementById("add-notice-button"),
  saveNoticesButton: document.getElementById("save-notices-button"),
  feedbackList: document.getElementById("feedback-list"),
  refreshFeedbackButton: document.getElementById("refresh-feedback-button"),
  purgeCacheButton: document.getElementById("purge-cache-button"),
  pushForm: document.getElementById("admin-push-form"),
  pushTitle: document.getElementById("admin-push-title"),
  pushBody: document.getElementById("admin-push-body"),
  pushUrl: document.getElementById("admin-push-url"),
  pushSubmit: document.getElementById("admin-push-submit"),
  pushHistory: document.getElementById("admin-push-history"),
  pushRefresh: document.getElementById("admin-push-refresh"),
  discordTestButton: document.getElementById("discord-test-button"),
  discordTestMessage: document.getElementById("discord-test-message")
};

setupLocale();
const systemDarkTheme = window.matchMedia("(prefers-color-scheme: dark)");
function syncAdminTheme() {
  let preference = "system";
  try { preference = window.localStorage.getItem("meteoscope-theme") || "system"; } catch { /* Storage may be unavailable. */ }
  document.documentElement.dataset.adminTheme = preference === "dark" || (preference !== "light" && systemDarkTheme.matches)
    ? "dark" : "light";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = document.documentElement.dataset.adminTheme === "dark" ? "#171c24" : "#ffffff";
}
syncAdminTheme();
systemDarkTheme.addEventListener?.("change", syncAdminTheme);
window.addEventListener("storage", event => { if (event.key === "meteoscope-theme") syncAdminTheme(); });
const consoleClock = document.getElementById("admin-clock");
const jstClockFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});
function updateConsoleClock() {
  if (!consoleClock) return;
  const now = new Date();
  const value = jstClockFormat.format(now);
  if (consoleClock.dataset.value !== value) {
    consoleClock.innerHTML = renderSevenSegmentClock(value);
    consoleClock.dataset.value = value;
  }
  consoleClock.dateTime = now.toISOString();
}
updateConsoleClock();
setInterval(updateConsoleClock, 1000);
setInterval(() => {
  if (!elements.dashboardView.hidden && workspace?.activeId === "warning-status"
      && Date.now() - warningStatusLastAttemptAt >= WARNING_STATUS_REFRESH_MS) {
    void refreshWarningStatus();
  }
}, 30_000);
void initialize();

async function initialize() {
  bindEvents();
  workspace = createAdminWorkspace(elements.dashboardView, id => {
    if (!elements.dashboardView.hidden) history.replaceState(null, "", `#${id}`);
    if (id === "usage-monitoring" && !elements.dashboardView.hidden) void refreshDailyUsage();
    if (id === "warning-status" && !elements.dashboardView.hidden
        && Date.now() - warningStatusLastAttemptAt >= WARNING_STATUS_REFRESH_MS) void refreshWarningStatus();
  });
  window.addEventListener("hashchange", () => {
    if (!elements.dashboardView.hidden) workspace.selectSection(location.hash.slice(1));
  });
  try {
    const session = await requestJson("/session", { ignoreUnauthorized: true });
    if (session?.authenticated) {
      showDashboard();
      await refreshDashboard();
    } else {
      showLogin();
      if (session?.setup?.passwordConfigured === false) {
        setMessage(elements.loginMessage, "Cloudflareの管理者認証の設定を確認してください。", "error");
      }
    }
  } catch {
    showLogin();
    setMessage(elements.loginMessage, "接続できませんでした。時間をおいてログインしてください。", "error");
  }
}

function bindEvents() {
  document.getElementById("refresh-usage-button").addEventListener("click", () => { void refreshDailyUsage(); });
  const passwordForm = document.getElementById("admin-password-form");
  const passwordMessage = document.getElementById("admin-password-message");
  passwordForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = passwordForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    const values = Object.fromEntries(new FormData(passwordForm));
    if (values.newPassword !== values.confirmPassword) {
      setMessage(passwordMessage, "新しいパスワードが一致しません。", "error");
      return;
    }
    button.disabled = true;
    setMessage(passwordMessage, "変更中…");
    try {
      await requestJson("/password", { method: "PUT", body: values });
      passwordForm.reset();
      setMessage(passwordMessage, "パスワードを変更しました。", "success");
    } catch (error) {
      setMessage(passwordMessage, error.message || "変更できませんでした。", "error");
    } finally { button.disabled = false; }
  });
  elements.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = elements.loginForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    setMessage(elements.loginMessage, "確認中...");
    try {
      await requestJson("/login", {
        method: "POST",
        body: { password: elements.password.value }
      });
      elements.password.value = "";
      showDashboard();
      await refreshDashboard();
    } catch (error) {
      if (error.retryAfter > 0) {
        startLoginCooldown(button, error.retryAfter);
      } else {
        setMessage(elements.loginMessage, error.message || "ログインできませんでした。", "error");
      }
    } finally {
      if (!loginCooldownTimer) button.disabled = false;
    }
  });

  elements.logoutButton.addEventListener("click", async () => {
    await requestJson("/logout", { method: "POST" }).catch(() => null);
    showLogin();
  });

  elements.refreshStatusButton.addEventListener("click", () => {
    void runAdminAction(elements.refreshStatusButton, async () => {
      renderStatus(await requestJson("/status"));
      setMessage(elements.dashboardMessage, "稼働状況を更新しました。", "success");
    });
  });

  elements.refreshWarningStatusButton.addEventListener("click", () => { void refreshWarningStatus(); });
  elements.warningStatusRegions.addEventListener("toggle", event => {
    const region = event.target.closest("[data-warning-region]");
    if (!region?.open || !warningStatusSnapshot) return;
    const group = warningStatusSummary?.groups[Number(region.dataset.warningRegion)];
    if (group) renderWarningRegionAreas(region, group);
  }, true);

  elements.refreshQuotaButton?.addEventListener("click", () => {
    void refreshCloudflareQuota();
  });

  elements.saveConfigButton.addEventListener("click", () => {
    void runAdminAction(elements.saveConfigButton, saveConfig);
  });

  elements.addNoticeButton.addEventListener("click", () => {
    currentNotices.push(createEmptyNotice());
    renderNotices();
  });

  elements.saveNoticesButton.addEventListener("click", () => {
    void runAdminAction(elements.saveNoticesButton, saveNotices);
  });

  elements.refreshFeedbackButton.addEventListener("click", () => {
    void runAdminAction(elements.refreshFeedbackButton, refreshFeedback);
  });
  elements.feedbackList?.addEventListener("click", (event) => {
    const deleteButton = event.target.closest("[data-delete-feedback]");
    if (deleteButton instanceof HTMLButtonElement) {
      void deleteFeedbackFromControl(deleteButton);
      return;
    }
    const saveButton = event.target.closest("[data-save-feedback]");
    if (saveButton instanceof HTMLButtonElement) void updateFeedbackFromControl(saveButton);
  });

  elements.purgeCacheButton.addEventListener("click", () => {
    void runAdminAction(elements.purgeCacheButton, purgeCache);
  });
  elements.pushForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    void sendAdminPushBroadcast();
  });
  elements.pushRefresh?.addEventListener("click", () => {
    void runAdminAction(elements.pushRefresh, refreshPushHistory);
  });
  elements.pushHistory?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-push-broadcast]");
    if (button) void deletePushBroadcast(button.dataset.deletePushBroadcast, button);
  });
  elements.discordTestButton?.addEventListener("click", () => {
    void sendDiscordTestNotification();
  });
  elements.refreshAccountsButton?.addEventListener("click", () => {
    void refreshAccounts({ reset: true });
  });
  elements.loadMoreAccountsButton?.addEventListener("click", () => {
    void refreshAccounts({ reset: false });
  });
  elements.accountSearch?.addEventListener("input", renderAccounts);
  elements.accountFilter?.addEventListener("change", renderAccounts);
  elements.retryLoadButton?.addEventListener("click", () => { void refreshDashboard({ retry: true }); });
  elements.accountList?.addEventListener("click", (event) => {
    const access = event.target.closest("[data-account-early-access]");
    if (access) { void updateAccountAccess(access.dataset.accountEarlyAccess, access); return; }
    const button = event.target.closest("[data-delete-account]");
    if (button) void deleteAccount(button.dataset.deleteAccount, button);
  });
  elements.accountList?.addEventListener("change", (event) => {
    const source = event.target.closest("[data-account-active-fault-source]");
    if (source) void updateAccountActiveFaultSource(source.dataset.accountActiveFaultSource, source);
  });
}

async function refreshDailyUsage() {
  if (usageLoading) return;
  usageLoading = true;
  const button = document.getElementById("refresh-usage-button");
  const message = document.getElementById("usage-message");
  const rows = document.getElementById("usage-rows");
  button.disabled = true;
  message.textContent = "取得中…";
  try {
    const data = await requestJson("/daily-usage");
    const tabs = ["amedas", "warnings", "radar", "typhoon", "earthquake"];
    const byDay = new Map(data.days.map(item => [item.day, item.users]));
    const byTab = new Map(data.tabs.map(item => [`${item.day}:${item.tab}`, item.users]));
    rows.innerHTML = [...byDay].map(([day, users]) => `<tr><th scope="row">${escapeHtml(day)}</th><td>${formatInteger(users)}</td>${tabs.map(tab => `<td>${formatInteger(byTab.get(`${day}:${tab}`) ?? 0)}</td>`).join("")}</tr>`).join("");
    message.textContent = byDay.size ? "" : "計測データはまだありません。";
  } catch {
    message.textContent = "利用状況を取得できませんでした。D1のマイグレーションと接続を確認してください。";
  } finally { usageLoading = false; button.disabled = false; }
}

function showLogin() {
  elements.loginView.hidden = false;
  elements.dashboardView.hidden = true;
  elements.logoutButton.hidden = true;
  warningStatusSnapshot = null;
  warningStatusSummary = null;
  warningStatusLastAttemptAt = 0;
  warningStatusFetchedLabel = "";
  elements.warningStatusCounts.replaceChildren();
  elements.warningStatusRegions.replaceChildren();
  elements.warningStatusMessage.textContent = "表示時に取得します。";
  elements.warningStatusTime.textContent = "";
  elements.password.focus();
}

function showDashboard() {
  elements.loginView.hidden = true;
  elements.dashboardView.hidden = false;
  elements.logoutButton.hidden = false;
  setMessage(elements.loginMessage, "");
  workspace?.selectSection(location.hash.slice(1));
}

async function refreshWarningStatus() {
  if (warningStatusLoading || elements.dashboardView.hidden) return;
  warningStatusLoading = true;
  warningStatusLastAttemptAt = Date.now();
  elements.refreshWarningStatusButton.disabled = true;
  elements.warningStatusMessage.textContent = "取得中…";
  try {
    const { fetchWarningMap } = await import("./jma/warnings.js");
    const snapshot = await fetchWarningMap({ requireComplete: true });
    if (elements.dashboardView.hidden) return;
    const summary = renderWarningStatus(snapshot, {
      counts: elements.warningStatusCounts,
      regions: elements.warningStatusRegions
    });
    warningStatusSnapshot = snapshot;
    warningStatusSummary = summary;
    const noReport = !snapshot.raw?.length;
    elements.warningStatusMessage.textContent = noReport
      ? "発表データが空です。現在の発表状況を確認できません。"
      : summary.total ? `${summary.groups.length}都道府県で発表中` : "現在、発表中の警報・注意報はありません。";
    warningStatusFetchedLabel = `気象庁の発表 ${snapshot.latestTime || "時刻不明"} ・ 取得 ${formatAdminDate(new Date())}`;
    elements.warningStatusTime.textContent = warningStatusFetchedLabel;
  } catch {
    if (elements.dashboardView.hidden) return;
    elements.warningStatusMessage.textContent = warningStatusSnapshot
      ? "更新できませんでした。以下は前回取得した情報です。"
      : "警報・注意報を取得できませんでした。更新をお試しください。";
    elements.warningStatusTime.textContent = warningStatusSnapshot ? `${warningStatusFetchedLabel} ・ 更新失敗` : "";
  } finally {
    warningStatusLoading = false;
    elements.refreshWarningStatusButton.disabled = false;
  }
}

function dashboardResources() {
  return [
    { label: "稼働状況", load: () => requestJson("/status"), render: renderStatus },
    { label: "使用量・無料枠", load: () => requestJson("/quota"), render: quota => {
      renderCloudflareQuota(quota.usage || {});
      renderWarningChatUsage(elements.warningChatMetrics, quota.warningChat);
    } },
    { label: "メンテナンス", load: () => requestJson("/config"), render: config => {
      currentConfig = normalizeConfig(config.config); renderConfig();
    } },
    { label: "お知らせ", load: () => requestJson("/notices"), render: notices => {
      currentNotices = Array.isArray(notices.notices) ? notices.notices : []; renderNotices();
    } },
    { label: "サポート", load: () => requestJson("/feedback"), render: feedback => {
      currentFeedback = Array.isArray(feedback.feedback) ? feedback.feedback : []; renderFeedback();
    } },
    { label: "配信履歴", load: () => requestJson("/push/broadcasts"), render: data => {
      currentPushBroadcasts = Array.isArray(data.broadcasts) ? data.broadcasts : []; renderPushBroadcasts();
    } },
    { label: "アカウント", load: () => requestJson("/accounts?limit=100&offset=0"), render: accounts => {
      applyAccountPage(accounts, { append: false }); renderAccounts();
    } }
  ];
}

async function refreshDashboard({ retry = false } = {}) {
  if (dashboardLoading) return;
  dashboardLoading = true;
  elements.retryLoadButton.disabled = true;
  // Prevent an unloaded empty form from replacing an existing server setting.
  const resources = retry ? failedResources : dashboardResources();
  if (!retry) {
    elements.saveConfigButton.disabled = true;
    elements.saveNoticesButton.disabled = true;
    elements.addNoticeButton.disabled = true;
  }
  setMessage(elements.dashboardMessage, "読み込み中...");
  failedResources = await loadAdminResources(resources);
  const failed = new Set(failedResources.map(item => item.label));
  elements.saveConfigButton.disabled = failed.has("メンテナンス");
  elements.saveNoticesButton.disabled = failed.has("お知らせ");
  elements.addNoticeButton.disabled = failed.has("お知らせ");
  elements.loadErrors.hidden = !failedResources.length;
  elements.loadErrorText.textContent = failedResources.length
    ? `取得できなかった項目：${failedResources.map(item => item.label).join("、")}。ほかの項目は利用できます。` : "";
  if (elements.dashboardMessage.textContent === "読み込み中...") setMessage(elements.dashboardMessage, "");
  dashboardLoading = false;
  elements.retryLoadButton.disabled = false;
}

async function runAdminAction(button, action) {
  if (button.disabled) return;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try { await action(); }
  catch (error) { setMessage(elements.dashboardMessage, error.message || "処理に失敗しました。もう一度お試しください。", "error"); }
  finally { button.disabled = false; button.removeAttribute("aria-busy"); }
}

async function refreshAccounts({ reset }) {
  const offset = reset ? 0 : nextAccountOffset;
  if (offset === null) return;
  const button = reset ? elements.refreshAccountsButton : elements.loadMoreAccountsButton;
  if (button?.disabled) return;
  if (button) button.disabled = true;
  setMessage(elements.dashboardMessage, "アカウントを読み込み中...");
  try {
    const response = await requestJson(`/accounts?limit=100&offset=${encodeURIComponent(offset)}`);
    applyAccountPage(response, { append: !reset });
    renderAccounts();
    setMessage(elements.dashboardMessage, "アカウント一覧を更新しました。", "success");
  } catch (error) {
    setMessage(elements.dashboardMessage, error.message || "アカウント一覧を取得できませんでした。", "error");
  } finally {
    if (button) button.disabled = false;
  }
}

function applyAccountPage(page, { append }) {
  const incoming = Array.isArray(page?.accounts) ? page.accounts : [];
  if (append) {
    const byID = new Map(currentAccounts.map((account) => [account.id, account]));
    incoming.forEach((account) => byID.set(account.id, account));
    currentAccounts = [...byID.values()];
  } else {
    currentAccounts = incoming;
  }
  currentAccountTotal = Math.max(0, Number(page?.total || 0));
  nextAccountOffset = Number.isInteger(page?.nextOffset) ? page.nextOffset : null;
}

function renderAccounts() {
  if (!elements.accountList) return;
  if (elements.accountCount) elements.accountCount.textContent = `${formatInteger(currentAccountTotal)}件`;
  const accounts = filterAdminAccounts(currentAccounts, elements.accountSearch?.value, elements.accountFilter?.value);
  if (elements.accountFilterCount) {
    const filtering = Boolean(elements.accountSearch.value.trim() || elements.accountFilter.value !== "all");
    elements.accountFilterCount.textContent = filtering
      ? `${formatInteger(accounts.length)}件が一致（読み込み済み ${formatInteger(currentAccounts.length)}件）`
      : "";
  }
  if (!currentAccounts.length) {
    elements.accountList.innerHTML = `<p class="admin-muted">登録済みアカウントはありません。</p>`;
  } else if (!accounts.length) {
    elements.accountList.innerHTML = `<p class="admin-empty-state">条件に一致するアカウントはありません。検索語や許可状態を変更してください。</p>`;
  } else {
    elements.accountList.innerHTML = accounts.map((account) => `
      <article class="admin-account-item">
        <div class="admin-account-name">
          <strong>${escapeHtml(account.displayName || "名称未設定")}</strong>
          <span>${escapeHtml(account.username || "--")} · 登録 ${escapeHtml(formatAdminDate(account.createdAt))}</span>
          <small>ID ${escapeHtml(account.id || "--")}</small>
        </div>
        <div class="admin-account-access">
          <div class="admin-account-access-row">
            <span class="admin-access-state" data-access="${account.earlyAccessAllowed ? "allowed" : "off"}">${account.earlyAccessAllowed ? "先行機能を許可中" : "先行機能は未許可"}</span>
            <button class="admin-small-button" type="button" data-account-early-access="${escapeAttribute(account.id || "")}">${account.earlyAccessAllowed ? "解除" : "許可"}</button>
          </div>
          ${account.earlyAccessAllowed ? `<label class="admin-account-fault-source">断層データの利用範囲
            <select data-account-active-fault-source="${escapeAttribute(account.id || "")}">
              <option value="jshis" ${account.activeFaultSource === "gsj" ? "" : "selected"}>J-SHIS・気象庁</option>
              <option value="gsj" ${account.activeFaultSource === "gsj" ? "selected" : ""}>産総研も選択可</option>
            </select>
          </label>` : ""}
        </div>
        <details class="admin-account-actions">
          <summary>その他</summary>
          <button class="admin-small-button danger" type="button" data-delete-account="${escapeAttribute(account.id || "")}">アカウント削除</button>
        </details>
      </article>
    `).join("");
  }
  if (elements.loadMoreAccountsButton) {
    elements.loadMoreAccountsButton.hidden = nextAccountOffset === null;
    elements.loadMoreAccountsButton.textContent = `さらに表示（${formatInteger(currentAccounts.length)} / ${formatInteger(currentAccountTotal)}件）`;
  }
}

async function updateAccountAccess(accountID, button) {
  const account = currentAccounts.find((item) => item.id === accountID);
  if (!account || button.disabled) return;
  const buttons = [...button.closest(".admin-account-access").querySelectorAll("button")];
  buttons.forEach(control => { control.disabled = true; });
  try {
    const result = await requestJson(`/accounts/${encodeURIComponent(accountID)}/early-access`, {
      method: "PUT", body: { allowed: !account.earlyAccessAllowed }
    });
    account.earlyAccessAllowed = result.allowed === true;
    if (!account.earlyAccessAllowed) {
      account.activeFaultSource = "jshis";
    }
    renderAccounts();
    setMessage(elements.dashboardMessage, account.earlyAccessAllowed ? "アーリーアクセスを許可しました。" : "アーリーアクセスの許可を解除しました。", "success");
  } catch (error) {
    buttons.forEach(control => { control.disabled = false; });
    setMessage(elements.dashboardMessage, error.message || "許可状態を変更できませんでした。", "error");
  }
}

async function updateAccountActiveFaultSource(accountID, select) {
  const account = currentAccounts.find((item) => item.id === accountID);
  if (!account?.earlyAccessAllowed || select.disabled) return;
  select.disabled = true;
  try {
    const result = await requestJson(`/accounts/${encodeURIComponent(accountID)}/active-fault-source`, {
      method: "PUT", body: { source: select.value }
    });
    account.activeFaultSource = result.source;
    renderAccounts();
    setMessage(elements.dashboardMessage, result.source === "gsj" ? "産総研データの利用を許可しました。" : "産総研データの利用許可を解除しました。", "success");
  } catch (error) {
    select.value = account.activeFaultSource === "gsj" ? "gsj" : "jshis";
    select.disabled = false;
    setMessage(elements.dashboardMessage, error.message || "産総研データの利用許可を変更できませんでした。", "error");
  }
}

async function deleteAccount(accountID, button) {
  const account = currentAccounts.find((item) => item.id === accountID);
  if (!account) return;
  const confirmed = confirm(
    `${account.displayName}（${account.username}）を完全に削除しますか？\n\nD1のセッション、クイズ記録、ランキング、現在地投稿、通報、アーリーアクセス紐付けも削除され、元に戻せません。`
  );
  if (!confirmed) return;
  button.disabled = true;
  setMessage(elements.dashboardMessage, "アカウントと関連データを削除中...");
  try {
    await requestJson(`/accounts/${encodeURIComponent(accountID)}`, { method: "DELETE" });
    await refreshAccounts({ reset: true });
    renderStatus(await requestJson("/status"));
    setMessage(elements.dashboardMessage, `${account.displayName} と関連するD1データを削除しました。`, "success");
  } catch (error) {
    button.disabled = false;
    setMessage(elements.dashboardMessage, error.message || "アカウントを削除できませんでした。", "error");
  }
}

async function sendAdminPushBroadcast() {
  const title = elements.pushTitle?.value.trim() || "";
  const body = elements.pushBody?.value.trim() || "";
  const url = elements.pushUrl?.value || "/";
  if (!title || !body) {
    setMessage(elements.dashboardMessage, "通知タイトルと本文を入力してください。", "error");
    return;
  }
  if (!confirm(`「${title}」を通知購読端末へ配信しますか？`)) return;

  setMessage(elements.dashboardMessage, "プッシュ通知を配信中...");
  if (elements.pushSubmit) elements.pushSubmit.disabled = true;
  try {
    const response = await requestJson("/push/broadcasts", {
      method: "POST",
      body: { title, body, url }
    });
    currentPushBroadcasts = Array.isArray(response.broadcasts) ? response.broadcasts : [];
    renderPushBroadcasts();
    if (elements.pushTitle) elements.pushTitle.value = "";
    if (elements.pushBody) elements.pushBody.value = "";
    if (elements.pushUrl) elements.pushUrl.value = "/";
    const total = Number(response.broadcast?.total || 0);
    const sent = Number(response.broadcast?.sent || 0);
    const pending = Math.max(0, total - sent - Number(response.broadcast?.removed || 0) - Number(response.broadcast?.failed || 0));
    setMessage(
      elements.dashboardMessage,
      total
        ? pending > 0
          ? `配信を受け付けました。対象${total}件、配信待ち${pending}件です。`
          : `${sent}/${total}端末への通知配信を処理しました。`
        : "配信対象の通知購読端末はありませんでした。",
      total ? "success" : ""
    );
  } catch (error) {
    setMessage(elements.dashboardMessage, error.message || "プッシュ通知を予約できませんでした。", "error");
  } finally {
    if (elements.pushSubmit) elements.pushSubmit.disabled = false;
  }
}

async function sendDiscordTestNotification() {
  if (elements.discordTestButton?.disabled) return;
  if (!confirm("1つ前の地震を使い、テキストのTEST投稿をDiscordへ送信しますか？")) return;
  if (elements.discordTestButton) elements.discordTestButton.disabled = true;
  setMessage(elements.discordTestMessage, "Discordへ送信中...");
  try {
    const response = await requestJson("/discord/test", { method: "POST" });
    setMessage(
      elements.discordTestMessage,
      `テスト投稿を送信しました（${formatDateTime(response.sentAt)}、地震ID: ${response.eventId}）。`,
      "success"
    );
  } catch (error) {
    setMessage(
      elements.discordTestMessage,
      error.message || "Discordテスト投稿に失敗しました。",
      "error"
    );
  } finally {
    if (elements.discordTestButton) elements.discordTestButton.disabled = false;
  }
}

function renderPushBroadcasts() {
  if (!elements.pushHistory) return;
  if (!currentPushBroadcasts.length) {
    elements.pushHistory.innerHTML = `<p class="admin-muted">配信履歴はありません。</p>`;
    return;
  }
  elements.pushHistory.innerHTML = currentPushBroadcasts.map((broadcast) => `
    <article class="admin-push-history-item">
      <div class="admin-push-history-head">
        <strong>${escapeHtml(broadcast.title || "通知")}</strong>
        <div class="admin-push-history-actions">
          <span data-status="${escapeAttribute(broadcast.status || "queued")}">${escapeHtml(pushBroadcastStatusLabel(broadcast.status))}</span>
          ${broadcast.status === "completed" ? `<button class="admin-danger-button" type="button" data-delete-push-broadcast="${escapeAttribute(broadcast.id || "")}">履歴を削除</button>` : ""}
        </div>
      </div>
      <p>${escapeHtml(broadcast.body || "")}</p>
      <div class="admin-push-counts">
        <span>対象 ${Number(broadcast.total || 0)}</span>
        <span>配信 ${Number(broadcast.sent || 0)}</span>
        <span>失効 ${Number(broadcast.removed || 0)}</span>
        <span>失敗 ${Number(broadcast.failed || 0)}</span>
      </div>
      <small>${escapeHtml(formatAdminDate(broadcast.createdAt))}</small>
    </article>
  `).join("");
}

async function refreshPushHistory() {
  try {
    const response = await requestJson("/push/broadcasts");
    currentPushBroadcasts = Array.isArray(response.broadcasts) ? response.broadcasts : [];
    renderPushBroadcasts();
  } catch (error) {
    setMessage(elements.dashboardMessage, error.message || "配信履歴を更新できませんでした。", "error");
  }
}

async function deletePushBroadcast(broadcastID, button) {
  const broadcast = currentPushBroadcasts.find((item) => item.id === broadcastID);
  if (!broadcast || !confirm(`「${broadcast.title || "通知"}」の配信履歴をD1から削除しますか？`)) return;
  button.disabled = true;
  setMessage(elements.dashboardMessage, "通知履歴を削除中...");
  try {
    const response = await requestJson(`/push/broadcasts/${encodeURIComponent(broadcastID)}`, { method: "DELETE" });
    currentPushBroadcasts = Array.isArray(response.broadcasts) ? response.broadcasts : [];
    renderPushBroadcasts();
    setMessage(elements.dashboardMessage, "通知履歴と関連するD1データを削除しました。", "success");
  } catch (error) {
    button.disabled = false;
    setMessage(elements.dashboardMessage, error.message || "通知履歴を削除できませんでした。", "error");
  }
}

function pushBroadcastStatusLabel(status) {
  return {
    queued: "配信待ち",
    sending: "配信中",
    completed: "完了"
  }[status] || "配信待ち";
}

function formatAdminDate(value) {
  if (!value) return "--";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "--" : new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "short", timeStyle: "short" }).format(date);
}

function renderStatus(status) {
  const bindingRows = [
    ["D1 データベース", "d1", "利用可能"],
    ["R2 ストレージ", "r2", "利用可能"],
    ["CDNキャッシュ削除", "cachePurge", "設定済み"]
  ].map(([label, key, message]) => status.bindings?.[key]
    ? [label, message, "available"] : [label, "未設定", "unconfigured"]);
  const rows = [
    ...bindingRows,
    ["取得時刻", status.nowJst || "--"],
    ["設定更新", formatAdminDate(status.configUpdatedAt)],
    ["現在地投稿（UTC当日）", status.communityReports?.migrationRequired
      ? "D1 migration 0009の適用が必要"
      : status.communityReports?.configured
        ? `${formatInteger(status.communityReports.postsToday)} / ${formatInteger(status.communityReports.globalDailyLimit)}回`
        : "未設定"],
    ["投稿アカウント（UTC当日）", status.communityReports?.configured && !status.communityReports?.migrationRequired
      ? `${formatInteger(status.communityReports.activeAccounts)}人・1人${formatInteger(status.communityReports.accountDailyLimit)}回まで`
      : "--"],
    ["地図に有効な投稿", status.communityReports?.configured && !status.communityReports?.migrationRequired
      ? `${formatInteger(status.communityReports.activeReports)}件`
      : "--"]
  ];
  elements.statusList.innerHTML = rows.map(([label, value, tone]) => `
    <div>
      <dt>${escapeHtml(label)}</dt>
      <dd${tone ? ` data-tone="${tone}"` : ""}>${escapeHtml(value)}</dd>
    </div>
  `).join("");
  renderQuizMetrics(status.quiz || {});
}

async function refreshCloudflareQuota() {
  if (elements.refreshQuotaButton?.disabled) return;
  elements.refreshQuotaButton.disabled = true;
  if (elements.quotaOverallStatus) elements.quotaOverallStatus.textContent = "更新中";
  try {
    const response = await requestJson("/quota");
    renderCloudflareQuota(response.usage || {});
    renderWarningChatUsage(elements.warningChatMetrics, response.warningChat);
    setMessage(elements.dashboardMessage, "Cloudflare無料枠の使用量を更新しました。", "success");
  } catch (error) {
    if (elements.quotaOverallStatus) elements.quotaOverallStatus.textContent = "取得失敗";
    setMessage(
      elements.dashboardMessage,
      error.message || "Cloudflare無料枠の使用量を取得できませんでした。",
      "error"
    );
  } finally {
    elements.refreshQuotaButton.disabled = false;
  }
}

function renderCloudflareQuota(usage) {
  if (!elements.quotaMetrics) return;
  const resetTime = usage.period?.resetTimeJst || "09:00";
  const updatedAt = formatAdminDate(usage.updatedAt);
  if (elements.quotaPeriodLabel) {
    elements.quotaPeriodLabel.textContent = `毎日${resetTime}（日本時間）に更新 ・ 最終取得 ${updatedAt}`;
  }

  if (!usage.configured) {
    elements.quotaOverallStatus.textContent = "未設定";
    elements.quotaOverallStatus.dataset.level = "unavailable";
    elements.quotaMetrics.innerHTML = `
      <div class="admin-quota-empty">
        <strong>Analytics APIトークンが未設定です</strong>
        <p>CLOUDFLARE_ACCOUNT_IDと、読取専用のCLOUDFLARE_ANALYTICS_API_TOKENを設定すると使用量を表示できます。</p>
      </div>`;
    elements.quotaNote.textContent = "秘密情報は管理画面へ返さず、Cloudflare Pagesの環境変数内だけで使用します。";
    return;
  }

  const limits = usage.limits || {};
  const earthquakeStorage = quotaMetric(
    "地震D1保存容量",
    usage.d1?.earthquakeDatabase?.storageBytes,
    limits.d1DatabaseStorageBytes,
    "bytes",
    "100MB注意・200MB警戒・350MB危険"
  );
  if (earthquakeStorage.available) {
    const storageLevel = usage.d1?.earthquakeStorageStatus?.level;
    earthquakeStorage.level = storageLevel === "danger"
      ? "danger"
      : ["notice", "warning"].includes(storageLevel)
        ? "warning"
        : "ok";
  }
  const metrics = [
    quotaMetric("Workersリクエスト", usage.workers?.requests, limits.workerRequests, "count", formatWorkerErrorDetail(usage.workers)),
    quotaMetric("DOリクエスト", usage.durableObjects?.requests, limits.durableObjectRequests, "count"),
    quotaMetric("DO実行時間", usage.durableObjects?.durationGbSeconds, limits.durableObjectDurationGbSeconds, "duration", usage.durableObjects?.fatalInternalErrors == null ? "" : `内部エラー ${formatInteger(usage.durableObjects.fatalInternalErrors)}件`),
    quotaMetric("D1読取行数", usage.d1?.rowsRead, limits.d1RowsRead, "rows"),
    quotaMetric("D1書込行数", usage.d1?.rowsWritten, limits.d1RowsWritten, "rows"),
    quotaMetric("D1保存容量", usage.d1?.storageBytes, limits.d1StorageBytes, "bytes", usage.d1?.databaseCount == null ? "" : `${formatInteger(usage.d1.databaseCount)}データベース合計`),
    earthquakeStorage,
    quotaMetric("Browser Run", usage.browserRun?.milliseconds, limits.browserRunMilliseconds, "browserTime", "アカウント全体・当日概算")
  ];
  const availableMetrics = metrics.filter((metric) => metric.available);
  const maximumPercent = availableMetrics.length
    ? Math.max(...availableMetrics.map((metric) => metric.percent))
    : null;
  const hasDangerMetric = availableMetrics.some((metric) => metric.level === "danger");
  const hasWarningMetric = availableMetrics.some((metric) => metric.level === "warning");
  const overallLevel = maximumPercent == null
    ? "unavailable"
    : hasDangerMetric || maximumPercent >= 90
      ? "danger"
      : hasWarningMetric || maximumPercent >= 75
        ? "warning"
        : "ok";
  const overallLabel = maximumPercent == null
    ? "取得不可"
    : usage.partial
      ? "一部取得不可"
      : overallLevel === "danger"
        ? "上限接近"
        : overallLevel === "warning"
          ? "注意"
          : "余裕あり";
  elements.quotaOverallStatus.textContent = overallLabel;
  elements.quotaOverallStatus.dataset.level = overallLevel;
  elements.quotaMetrics.innerHTML = metrics.map(renderQuotaMetric).join("");

  const largest = usage.d1?.largestDatabase;
  const largestText = largest?.name
    ? ` 最大のD1は${largest.name}（${formatBytes(Number(largest.storageBytes || 0))}）です。`
    : "";
  elements.quotaNote.textContent = `Cloudflareアカウント全体の当日概算です。請求・上限判定の確定値と一致しない場合があります。${largestText}`;
}

function formatWorkerErrorDetail(workers = {}) {
  if (workers?.errors == null) return "";
  const total = Number(workers.errors || 0);
  if (total <= 0) return "エラー 0件";
  const labels = {
    exceededResources: "CPU・上限超過",
    internalError: "Cloudflare内部",
    scriptThrewException: "スクリプト例外",
    clientDisconnected: "クライアント切断",
    unknown: "分類不明"
  };
  const statuses = Array.isArray(workers?.errorBreakdown?.byStatus)
    ? workers.errorBreakdown.byStatus
    : [];
  const breakdown = statuses
    .filter((item) => Number(item?.errors || 0) > 0)
    .slice(0, 4)
    .map((item) => `${labels[item.status] || item.status} ${formatInteger(item.errors)}件`)
    .join("・");
  return breakdown || `エラー ${formatInteger(total)}件`;
}

function quotaMetric(label, value, limit, format, detail = "") {
  const amount = Number(value);
  const maximum = Number(limit);
  const available = value !== null
    && value !== undefined
    && Number.isFinite(amount)
    && amount >= 0
    && Number.isFinite(maximum)
    && maximum > 0;
  const percent = available ? amount / maximum * 100 : 0;
  return {
    label,
    value: amount,
    limit: maximum,
    format,
    detail,
    available,
    percent,
    level: !available ? "unavailable" : percent >= 90 ? "danger" : percent >= 75 ? "warning" : "ok"
  };
}

function renderQuotaMetric(metric) {
  if (!metric.available) {
    return `<article class="admin-quota-card" data-level="unavailable">
      <div class="admin-quota-card-head"><span>${escapeHtml(metric.label)}</span><strong>取得不可</strong></div>
      <p>Cloudflare Analyticsの権限または応答を確認してください。</p>
    </article>`;
  }
  const percent = Math.max(0, metric.percent);
  const width = Math.min(100, percent);
  return `<article class="admin-quota-card" data-level="${metric.level}">
    <div class="admin-quota-card-head">
      <span>${escapeHtml(metric.label)}</span>
      <strong>${escapeHtml(formatPercent(metric.value, metric.limit))}</strong>
    </div>
    <p><b>${escapeHtml(formatQuotaAmount(metric.value, metric.format))}</b><span> / ${escapeHtml(formatQuotaAmount(metric.limit, metric.format))}</span></p>
    <div class="admin-quota-progress" role="progressbar" aria-label="${escapeAttribute(metric.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, percent).toFixed(1)}">
      <span style="--quota-progress:${width.toFixed(2)}%"></span>
    </div>
    <small>残り ${escapeHtml(formatQuotaAmount(Math.max(0, metric.limit - metric.value), metric.format))}${metric.detail ? ` ・ ${escapeHtml(metric.detail)}` : ""}</small>
  </article>`;
}

function formatQuotaAmount(value, format) {
  if (format === "browserTime") return `${(value / 60_000).toFixed(1)}分`;
  if (format === "bytes") return formatBytes(value);
  if (format === "duration") return `${new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 }).format(value)} GB-s`;
  if (format === "rows") return `${formatInteger(value)}行`;
  return `${formatInteger(value)}回`;
}

function renderQuizMetrics(quiz) {
  if (!elements.quizMetricsList) return;
  if (quiz.migrationRequired) {
    elements.quizMetricsList.innerHTML = statusRow("状態", "D1 migration 0007までの適用が必要です");
    return;
  }
  const rows = [
    ["アカウント数", quiz.configured ? `${formatInteger(quiz.accountCount)}件` : "未設定"],
    ["DAU（UTC当日）", quiz.configured ? `${formatInteger(quiz.dailyActiveAccounts)}人` : "--"],
    ["クイズ完了（24時間）", quiz.configured ? `${formatInteger(quiz.attempts24h)}回` : "--"],
    ["本日のランキング記録", quiz.configured ? `${formatInteger(quiz.dailyScoreRows)}件` : "--"],
    ["詳細挑戦履歴", quiz.configured ? `${formatInteger(quiz.attemptRows)}件` : "--"],
    ["挑戦履歴の保持", quiz.configured ? `${Number(quiz.attemptRetentionDays || 15)}日` : "--"],
    ["最終自動整理", formatAdminDate(quiz.maintenance?.completedAt)]
  ];
  elements.quizMetricsList.innerHTML = rows.map(([label, value]) => statusRow(label, value)).join("");
}

function statusRow(label, value) {
  return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function formatInteger(value) {
  return new Intl.NumberFormat("ja-JP").format(Number(value || 0));
}

function formatPercent(value, limit) {
  return `${Math.min(999, Math.max(0, value / limit * 100)).toFixed(2)}%`;
}

function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) return "--";
  if (value < 1_000_000) return `${(value / 1_000).toFixed(1)} KB`;
  if (value < 1_000_000_000) return `${(value / 1_000_000).toFixed(1)} MB`;
  return `${(value / 1_000_000_000).toFixed(2)} GB`;
}

function renderConfig() {
  elements.maintenanceEnabled.checked = Boolean(currentConfig.maintenance?.enabled);
  elements.maintenanceMessage.value = currentConfig.maintenance?.message || "";
}

async function saveConfig() {
  currentConfig.maintenance = {
    enabled: elements.maintenanceEnabled.checked,
    message: elements.maintenanceMessage.value.trim()
  };
  setMessage(elements.dashboardMessage, "設定を保存中...");
  const response = await requestJson("/config", {
    method: "PUT",
    body: { config: currentConfig }
  });
  currentConfig = normalizeConfig(response.config);
  renderConfig();
  setMessage(elements.dashboardMessage, "設定を保存しました。", "success");
}

function renderNotices() {
  if (!currentNotices.length) {
    elements.noticeList.innerHTML = `<p class="admin-muted">お知らせはありません。</p>`;
    return;
  }

  elements.noticeList.innerHTML = "";
  currentNotices.forEach((notice, index) => {
    const editor = document.createElement("article");
    editor.className = "admin-notice-editor";
    editor.innerHTML = `
      <div class="admin-notice-top">
        <label class="admin-notice-toggle">
          <input type="checkbox" data-notice-field="enabled" ${notice.enabled !== false ? "checked" : ""} />
          表示
        </label>
        <label class="admin-notice-toggle">
          <input type="checkbox" data-notice-field="isTicker" ${notice.isTicker ? "checked" : ""} />
          テロップ
        </label>
        <button class="admin-small-button danger" type="button" data-notice-remove>削除</button>
      </div>
      <div class="admin-notice-fields">
        <input type="text" data-notice-field="title" value="${escapeAttribute(notice.title || "")}" placeholder="タイトル" aria-label="お知らせのタイトル" />
        <select data-notice-field="level" aria-label="お知らせの重要度">
          <option value="info" ${notice.level === "info" ? "selected" : ""}>通常</option>
          <option value="warning" ${notice.level === "warning" ? "selected" : ""}>注意</option>
          <option value="critical" ${notice.level === "critical" ? "selected" : ""}>重要</option>
        </select>
        <select data-notice-field="tickerSpeed" aria-label="テロップの速度">
          <option value="slow" ${notice.tickerSpeed === "slow" ? "selected" : ""}>ゆっくり</option>
          <option value="normal" ${!notice.tickerSpeed || notice.tickerSpeed === "normal" ? "selected" : ""}>標準</option>
          <option value="fast" ${notice.tickerSpeed === "fast" ? "selected" : ""}>速い</option>
        </select>
        <select data-notice-field="tickerDirection" aria-label="テロップの方向">
          <option value="left" ${notice.tickerDirection !== "right" ? "selected" : ""}>右から左</option>
          <option value="right" ${notice.tickerDirection === "right" ? "selected" : ""}>左から右</option>
        </select>
      </div>
      <textarea data-notice-field="body" aria-label="お知らせの本文" placeholder="本文。テロップ表示ではこの文章が横に流れます。">${escapeHtml(notice.body || "")}</textarea>
      <div class="admin-ticker-preview ${notice.isTicker ? "" : "is-card"}">
        <span>${escapeHtml(notice.isTicker ? "テロップ表示" : "通常カード表示")}</span>
        <strong>${escapeHtml(buildNoticePreviewText(notice))}</strong>
      </div>
    `;

    editor.querySelectorAll("[data-notice-field]").forEach((input) => {
      input.addEventListener("input", () => updateNoticeFromEditor(index, editor));
      input.addEventListener("change", () => updateNoticeFromEditor(index, editor));
    });
    editor.querySelector("[data-notice-remove]").addEventListener("click", () => {
      currentNotices.splice(index, 1);
      renderNotices();
    });
    elements.noticeList.appendChild(editor);
  });
}

function updateNoticeFromEditor(index, editor) {
  const notice = currentNotices[index];
  if (!notice) return;
  editor.querySelectorAll("[data-notice-field]").forEach((field) => {
    const key = field.dataset.noticeField;
    notice[key] = field.type === "checkbox" ? field.checked : field.value;
  });
  const preview = editor.querySelector(".admin-ticker-preview");
  if (preview) {
    preview.classList.toggle("is-card", !notice.isTicker);
    preview.querySelector("span").textContent = notice.isTicker ? "テロップ表示" : "通常カード表示";
    preview.querySelector("strong").textContent = buildNoticePreviewText(notice);
  }
}

async function saveNotices() {
  setMessage(elements.dashboardMessage, "お知らせを保存中...");
  const response = await requestJson("/notices", {
    method: "PUT",
    body: { notices: currentNotices.map(normalizeNotice) }
  });
  currentNotices = response.notices || [];
  renderNotices();
  setMessage(elements.dashboardMessage, "お知らせを保存しました。", "success");
}

async function refreshFeedback() {
  setMessage(elements.dashboardMessage, "利用者意見を読み込み中...");
  const response = await requestJson("/feedback");
  currentFeedback = Array.isArray(response.feedback) ? response.feedback : [];
  renderFeedback();
  setMessage(elements.dashboardMessage, "利用者意見を更新しました。", "success");
}

function renderFeedback() {
  if (!elements.feedbackList) return;
  if (!currentFeedback.length) {
    elements.feedbackList.replaceChildren(createFeedbackEmptyState());
    return;
  }
  elements.feedbackList.replaceChildren(...currentFeedback.map(createFeedbackCard));
}

async function updateFeedbackFromControl(button) {
  const card = button.closest(".admin-feedback-item");
  const id = card?.dataset.feedbackId;
  const status = card?.querySelector("[data-feedback-status]");
  const response = card?.querySelector("[data-feedback-response]");
  if (!id || !(status instanceof HTMLSelectElement) || !(response instanceof HTMLTextAreaElement)) return;

  button.disabled = true;
  setMessage(elements.dashboardMessage, "サポート対応状況を保存中...");
  try {
    const result = await requestJson("/feedback/" + encodeURIComponent(id), {
      method: "PUT",
      body: { status: status.value, response: response.value }
    });
    const index = currentFeedback.findIndex((item) => item.id === id);
    if (index >= 0 && result.feedback) currentFeedback[index] = result.feedback;
    renderFeedback();
    setMessage(elements.dashboardMessage, "サポート対応状況を保存しました。", "success");
  } catch (error) {
    button.disabled = false;
    setMessage(elements.dashboardMessage, error.message || "サポート対応状況を保存できませんでした。", "error");
  }
}

async function deleteFeedbackFromControl(button) {
  const card = button.closest(".admin-feedback-item");
  const id = card?.dataset.feedbackId;
  if (!id) return;
  if (!confirm("このサポート履歴をD1から完全に削除します。元に戻すことはできません。")) return;

  button.disabled = true;
  setMessage(elements.dashboardMessage, "サポート履歴をD1から削除中...");
  try {
    await requestJson("/feedback/" + encodeURIComponent(id), { method: "DELETE" });
    currentFeedback = currentFeedback.filter((item) => item.id !== id);
    renderFeedback();
    setMessage(elements.dashboardMessage, "サポート履歴をD1から完全に削除しました。", "success");
  } catch (error) {
    button.disabled = false;
    setMessage(elements.dashboardMessage, error.message || "サポート履歴を削除できませんでした。", "error");
  }
}

function createFeedbackEmptyState() {
  const empty = document.createElement("p");
  empty.className = "admin-muted";
  empty.textContent = "利用者意見はまだありません。";
  return empty;
}

function createFeedbackCard(item) {
  const card = document.createElement("article");
  card.className = "admin-feedback-item";
  card.dataset.feedbackId = item.id || "";

  const meta = document.createElement("div");
  meta.className = "admin-feedback-meta";
  const category = document.createElement("span");
  category.textContent = feedbackCategoryLabel(item.category);
  const topic = document.createElement("span");
  topic.textContent = feedbackTopicLabel(item.topic);
  const state = document.createElement("span");
  state.className = "admin-feedback-state";
  state.textContent = feedbackStatusLabel(item.status);
  const time = document.createElement("time");
  time.textContent = formatDateTime(item.createdAt);
  meta.append(category, topic, state, time);
  card.append(meta);

  const message = document.createElement("p");
  message.textContent = item.message || "";
  card.append(message);
  if (item.expected) {
    const expected = document.createElement("p");
    expected.className = "admin-feedback-expected";
    expected.textContent = "期待する結果: " + item.expected;
    card.append(expected);
  }

  const details = document.createElement("small");
  details.textContent = [item.page || "/", feedbackContextLabel(item.context)].filter(Boolean).join(" · ");
  card.append(details);
  if (item.email) {
    const email = document.createElement("a");
    email.className = "admin-feedback-email";
    email.href = "mailto:" + encodeURIComponent(item.email);
    email.textContent = item.email;
    card.append(email);
  }

  const controls = document.createElement("div");
  controls.className = "admin-feedback-controls";
  const statusLabel = document.createElement("label");
  statusLabel.textContent = "対応状況";
  const status = document.createElement("select");
  status.dataset.feedbackStatus = "";
  for (const value of ["received", "reviewing", "planned", "resolved", "closed"]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = feedbackStatusLabel(value);
    option.selected = value === (item.status || "received");
    status.append(option);
  }
  statusLabel.append(status);

  const responseLabel = document.createElement("label");
  responseLabel.textContent = "端末へ表示する案内";
  const response = document.createElement("textarea");
  response.rows = 3;
  response.maxLength = 600;
  response.value = item.response || "";
  response.dataset.feedbackResponse = "";
  responseLabel.append(response);

  const save = document.createElement("button");
  save.type = "button";
  save.className = "admin-small-button";
  save.dataset.saveFeedback = "";
  save.textContent = "対応状況を保存";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "admin-small-button admin-feedback-delete";
  remove.dataset.deleteFeedback = "";
  remove.textContent = "D1から削除";
  remove.setAttribute("aria-label", "このサポート履歴をD1から完全に削除");
  controls.append(statusLabel, responseLabel, save, remove);
  card.append(controls);
  return card;
}

async function purgeCache() {
  setMessage(elements.dashboardMessage, "キャッシュ削除APIを実行中...");
  const response = await requestJson("/cache/purge", { method: "POST" });
  setMessage(elements.dashboardMessage, response.message || "完了しました。", response.ok ? "success" : "error");
}

function startLoginCooldown(button, seconds) {
  if (loginCooldownTimer) clearInterval(loginCooldownTimer);
  const until = Date.now() + seconds * 1000;
  let previousMinutes = -1;
  const update = () => {
    const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    const minutes = Math.ceil(remaining / 60);
    button.disabled = remaining > 0;
    if (!remaining) {
      clearInterval(loginCooldownTimer);
      loginCooldownTimer = null;
      setMessage(elements.loginMessage, "ログインを再試行できます。");
    } else if (minutes !== previousMinutes) {
      previousMinutes = minutes;
      setMessage(elements.loginMessage, `ログイン試行回数の上限に達しました。約${minutes}分後に再試行できます。`, "error");
    }
  };
  loginCooldownTimer = setInterval(update, 1000);
  update();
}

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: "same-origin",
    signal: AbortSignal.timeout(20_000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !options.ignoreUnauthorized) showLogin();
    if (response.status === 401 && options.ignoreUnauthorized) return payload;
    const error = new Error(payload.error || `HTTP ${response.status}`);
    if (response.status === 429) error.retryAfter = Number(response.headers.get("Retry-After")) || 0;
    throw error;
  }
  return payload;
}

function normalizeConfig(config) {
  return {
    ...structuredClone(DEFAULT_CONFIG),
    ...(config || {}),
    maintenance: {
      ...DEFAULT_CONFIG.maintenance,
      ...(config?.maintenance || {})
    }
  };
}

function normalizeNotice(notice) {
  return {
    id: notice.id || crypto.randomUUID(),
    title: String(notice.title || "").trim() || "お知らせ",
    body: String(notice.body || "").trim(),
    level: ["info", "warning", "critical"].includes(notice.level) ? notice.level : "info",
    enabled: notice.enabled !== false,
    isTicker: Boolean(notice.isTicker),
    tickerSpeed: ["slow", "normal", "fast"].includes(notice.tickerSpeed) ? notice.tickerSpeed : "normal",
    tickerDirection: notice.tickerDirection === "right" ? "right" : "left",
    updatedAt: new Date().toISOString()
  };
}

function createEmptyNotice() {
  return {
    id: crypto.randomUUID(),
    title: "",
    body: "",
    level: "info",
    enabled: true,
    isTicker: true,
    tickerSpeed: "normal",
    tickerDirection: "left"
  };
}

function buildNoticePreviewText(notice) {
  const title = String(notice.title || "").trim();
  const body = String(notice.body || "").trim();
  if (title && body) return `${title}：${body}`;
  return body || title || "お知らせ本文を入力してください。";
}

function feedbackCategoryLabel(category) {
  return {
    support: "使い方・サポート",
    request: "改善要望",
    bug: "不具合",
    design: "デザイン",
    other: "その他"
  }[category] || "その他";
}

function feedbackTopicLabel(topic) {
  return {
    general: "全般",
    radar: "雨雲・雷",
    amedas: "アメダス",
    warnings: "警報・注意報",
    typhoon: "台風",
    earthquake: "地震・火山",
    settings: "設定・表示",
    account: "アカウント",
    notification: "お知らせ通知",
    accessibility: "操作・見やすさ",
    other: "その他"
  }[topic] || "全般";
}

function feedbackStatusLabel(status) {
  return {
    received: "受付済み",
    reviewing: "確認中",
    planned: "対応予定",
    resolved: "対応済み",
    closed: "対応を終了"
  }[status] || "受付済み";
}

function feedbackContextLabel(context) {
  if (!context || typeof context !== "object") return "";
  const tab = feedbackTopicLabel(context.tab);
  const theme = context.theme === "light" ? "ライト" : context.theme === "dark" ? "ダーク" : "システム";
  const language = context.language === "en" ? "英語" : "日本語";
  return [tab, theme, language, context.viewport].filter(Boolean).join(" / ");
}

function formatDateTime(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
