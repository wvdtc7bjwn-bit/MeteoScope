import { escapeHtmlString as escapeMarkup } from "../utils/html.js";
import { getCurrentLanguage } from "./locale.js";

const STORAGE_KEY = "meteoscope-onboarding-v1";
const BASE_URL = import.meta.env?.BASE_URL ?? "/";

export const ONBOARDING_TOPICS = [
  {
    id: "map",
    label: "地図の基本",
    title: "下部のタブで情報を切り替える",
    imageAlt: "雨雲レーダーの要約パネルと下部のタブ",
    imageSize: [615, 441],
    steps: [
      "画面下のタブから、アメダス・警報・レーダー・台風・地震を開けます。",
      "下部の地震・火山ボタンを素早く2回タップすると、地震と火山が切り替わります。",
      "雨雲レーダーでは、要約パネルの時刻を選ぶと、その時刻の雨雲を確認できます。"
    ]
  },
  {
    id: "details",
    label: "詳細と地図の見方",
    title: "要約パネルを上に引き出す",
    imageAlt: "開いた地震の詳細パネル。上にハンドルがあり、震源と各地の震度が表示されている",
    imageSize: [621, 488],
    steps: [
      "要約パネル上端のバーを上に引くと、詳しい情報が開きます。地震では、一覧から地震を選ぶと各地の震度を確認できます。",
      "地図の色や記号は凡例で確認できます。現在地ボタンを使うと、位置情報の許可後に周辺へ移動できます。"
    ]
  },
  {
    id: "account",
    label: "アカウント作成",
    title: "新規作成からアカウントを登録する",
    imageAlt: "アカウントID、表示名、パスワードを入力する新規作成フォーム",
    imageSize: [576, 653],
    path: "設定 → アカウント",
    steps: [
      "「新規作成」を選び、アカウントID、表示名、パスワードを入力します。",
      "プライバシーポリシーを確認し、同意のうえ「アカウントを作成」を押します。"
    ],
    note: "アカウントIDは非公開です。表示名はランキングや投稿に表示されます。",
    settings: { group: ".settings-account-group", label: "アカウント設定を開く" }
  },
  {
    id: "notifications",
    label: "お知らせ通知",
    title: "お知らせ通知を有効にする",
    imageAlt: "お知らせ通知の設定。通知は無効で、有効にするボタンが表示されている",
    imageSize: [576, 272],
    path: "設定 → 地域・通知 → お知らせ通知",
    steps: [
      "iPhone・iPadでは、Safariの共有メニューで「ホーム画面に追加」を選びます。「Webアプリとして開く」が表示されたらオンにし、ホーム画面のアイコンから開きます。",
      "「有効にする」を押し、ブラウザーや端末に表示される通知の許可を選びます。"
    ],
    note: "お知らせ通知はメンテナンスなどの運営からの案内です。気象警報や地震速報は、アプリの画面や公式情報で確認してください。",
    settings: { group: ".settings-push-group", label: "通知設定を開く" }
  },
  {
    id: "areas",
    label: "マイエリア",
    title: "よく見る市区町村を登録する",
    imageAlt: "マイエリアの市区町村検索欄と現在地を追加するボタン",
    imageSize: [576, 444],
    path: "設定 → 地域・通知 → マイエリア",
    steps: [
      "市区町村名を入力し、検索結果から登録する地域を選びます。",
      "位置情報を許可しているときは、「現在地をマイエリアに追加」を使えます。"
    ],
    note: "登録した地域は、警報・雨雲・台風の補助表示で確認できます。",
    settings: { group: ".settings-my-area-group", label: "マイエリア設定を開く" }
  }
];

function getTopicImage(topic, language = getCurrentLanguage()) {
  return `${BASE_URL}guide/${topic.id}.${language === "en" ? "en" : "ja"}.webp`;
}

export function buildOnboardingTopicMarkup(topic) {
  const image = getTopicImage(topic);
  const [width, height] = topic.imageSize;
  return `
    <h3 id="onboarding-topic-title" tabindex="-1">${escapeMarkup(topic.title)}</h3>
    <div class="onboarding-example">
      <img src="${image}" width="${width}" height="${height}" alt="${escapeMarkup(topic.imageAlt)}" draggable="false">
      <small>撮影時の画面例</small>
    </div>
    <div class="onboarding-instructions">
      ${topic.path ? `<p class="onboarding-path">${escapeMarkup(topic.path)}</p>` : ""}
      <ol>${topic.steps.map(step => `<li>${escapeMarkup(step)}</li>`).join("")}</ol>
      ${topic.note ? `<p class="onboarding-note">${escapeMarkup(topic.note)}</p>` : ""}
      ${topic.settings ? `<button class="onboarding-settings-button" type="button" data-onboarding-open-settings>${escapeMarkup(topic.settings.label)}</button>` : ""}
    </div>
  `;
}

let controller;

export function setupOnboardingModal(options = {}) {
  controller ??= createController(options);
  return controller;
}

function createController({ onOpenSettings } = {}) {
  const modal = document.getElementById("onboarding-modal");
  const body = document.getElementById("onboarding-viewport");
  const article = document.getElementById("onboarding-topic");
  const topics = document.getElementById("onboarding-topics");
  if (!modal || !body || !article || !topics) return { open() {}, showFirstRun() {} };

  const previous = modal.querySelector("[data-onboarding-prev]");
  const next = modal.querySelector("[data-onboarding-next]");
  const progress = document.getElementById("onboarding-progress");
  let currentPage = 0;
  let returnFocus;
  let firstRunTimer = null;
  let swipeStart = null;
  topics.innerHTML = ONBOARDING_TOPICS.map((topic, index) => `<option value="${index}">${escapeMarkup(topic.label)}</option>`).join("");

  function setPage(page, { focus = false } = {}) {
    currentPage = Math.max(0, Math.min(ONBOARDING_TOPICS.length - 1, page));
    topics.value = String(currentPage);
    article.innerHTML = buildOnboardingTopicMarkup(ONBOARDING_TOPICS[currentPage]);
    progress.textContent = `${currentPage + 1} / ${ONBOARDING_TOPICS.length}`;
    previous.disabled = currentPage === 0;
    next.textContent = currentPage === ONBOARDING_TOPICS.length - 1 ? "使い始める" : "次へ";
    body.scrollTop = 0;
    if (focus) article.querySelector("h3")?.focus({ preventScroll: true });
  }

  function open(topicId) {
    window.clearTimeout(firstRunTimer);
    if (!modal.hidden) return;
    returnFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const topicIndex = ONBOARDING_TOPICS.findIndex(topic => topic.id === topicId);
    setPage(topicIndex >= 0 ? topicIndex : 0, { focus: true });
  }

  function close({ restoreFocus = true } = {}) {
    if (modal.hidden) return;
    modal.hidden = true;
    rememberOnboarding();
    if (!document.querySelector(".warning-modal:not([hidden])")) document.body.classList.remove("modal-open");
    if (restoreFocus) {
      const target = returnFocus?.isConnected && returnFocus !== document.body && !returnFocus.closest("[hidden]")
        ? returnFocus : document.getElementById("map-utility-menu-toggle");
      target?.focus({ preventScroll: true });
    }
  }

  topics.addEventListener("change", () => setPage(Number(topics.value)));
  modal.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-onboarding-open-settings]")) {
      const destination = ONBOARDING_TOPICS[currentPage].settings;
      close({ restoreFocus: false });
      onOpenSettings?.(destination.group);
    } else if (event.target.closest("[data-onboarding-close]")) {
      close();
    } else if (event.target.closest("[data-onboarding-prev]")) {
      setPage(currentPage - 1, { focus: true });
    } else if (event.target.closest("[data-onboarding-next]")) {
      if (currentPage === ONBOARDING_TOPICS.length - 1) close();
      else setPage(currentPage + 1, { focus: true });
    }
  });

  body.addEventListener("pointerdown", event => {
    if (event.isPrimary && !event.target.closest?.("button, a, input, select")) swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  body.addEventListener("pointerup", event => {
    if (!swipeStart || swipeStart.id !== event.pointerId) return;
    const x = event.clientX - swipeStart.x;
    const y = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(x) < 44 || Math.abs(x) <= Math.abs(y)) return;
    const page = currentPage + (x < 0 ? 1 : -1);
    if (page >= 0 && page < ONBOARDING_TOPICS.length) setPage(page);
  });
  body.addEventListener("pointercancel", () => { swipeStart = null; });

  document.addEventListener("keydown", event => {
    if (modal.hidden) return;
    if (event.key === "Escape") {
      close();
      return;
    }
    if (event.key === "Tab") {
      const controls = [...modal.querySelectorAll("button:not(:disabled), select, a[href]")];
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (document.activeElement === edge || !modal.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
      }
      return;
    }
    if (event.target === topics || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const page = currentPage + (event.key === "ArrowRight" ? 1 : -1);
    if (page >= 0 && page < ONBOARDING_TOPICS.length) setPage(page, { focus: true });
  });
  window.addEventListener("meteoscope-language-change", () => {
    if (modal.hidden) return;
    const img = article.querySelector("img");
    img.src = getTopicImage(ONBOARDING_TOPICS[currentPage]);
  });

  return {
    open,
    showFirstRun() {
      if (hasSeenOnboarding()) return;
      window.clearTimeout(firstRunTimer);
      firstRunTimer = window.setTimeout(() => {
        if (!hasSeenOnboarding()) open();
      }, 450);
    }
  };
}

function hasSeenOnboarding() {
  try { return localStorage.getItem(STORAGE_KEY) === "seen"; } catch { return true; }
}

function rememberOnboarding() {
  try { localStorage.setItem(STORAGE_KEY, "seen"); } catch { /* Ignore unavailable storage. */ }
}
