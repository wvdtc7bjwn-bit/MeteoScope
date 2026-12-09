import { localizeText } from "../ui/locale.js";
import { getMeteoScopeAccountSessionToken } from "../domain/quizRankingClient.js";
import { KYOSHIN_SOCKET_PROTOCOL } from "./protocol.js";

const labels = {
  stopped: "停止",
  connecting: "接続中",
  reconnecting: "再接続中",
  stale: "データ遅延",
  live: "受信中",
  unavailable: "読み込みに失敗"
};

const jst = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
});

export function resolveKyoshinConfig(env = {}, location = window.location) {
  const local = env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (local) {
    const mode = new URLSearchParams(location.search).get("kyoshin");
    if (mode === "demo") return { local: true, demo: true };
    if (mode === "worker") return { local: true, url: "ws://127.0.0.1:8787/kyoshin/ws", demoWorker: true };
    return { local: true, live: true };
  }
  if (location.protocol !== "https:") return null;
  const external = location.hostname === "wvdtc7bjwn-bit.github.io";
  return { url: `wss://${external ? "meteoscope.pages.dev" : location.host}/api/kyoshin/ws`, external };
}

export function setupKyoshinControl(config, onMapFrame) {
  if (!config) return null;
  const choices = document.getElementById("earthquake-layer-toggle-choices");
  if (!choices) return null;
  let view;
  let permitted = Boolean(config.local);
  let wanted = false;
  let eligible = false;
  let inPage = true;
  let synthetic = Boolean(config.demo || config.demoWorker);
  let client;
  let loading;

  function showStatus(state, observedAt = 0) {
    if (!view) return;
    const { status, time, description } = view;
    const label = localizeText(labels[state]);
    if (status.textContent !== label) status.textContent = label;
    status.dataset.state = state;
    description.textContent = localizeText(synthetic ? "合成データのデモです。" : config.live || observedAt
      ? "観測点の色を表示します。発表震度とは異なります。" : "オンにするとデータを受信します。");
    time.hidden = !observedAt;
    if (observedAt) {
      time.dateTime = new Date(observedAt).toISOString();
      time.textContent = localizeText(synthetic ? "デモ時刻" : state === "live" ? "観測" : "最終観測")
        + " " + jst.format(observedAt) + " JST";
    }
  }

  function attach() {
    const template = document.createElement("template");
    template.innerHTML = `<button type="button" role="switch" aria-checked="false" data-earthquake-map-layer="kyoshin" aria-describedby="kyoshin-layer-details">強震モニタ</button>
      <div id="kyoshin-layer-details" class="kyoshin-layer-details">
        <span id="kyoshin-layer-status" role="status"></span><time hidden></time><small></small>
        <small><a href="https://www.kyoshin.bosai.go.jp/ja/about_kmoni/" target="_blank" rel="noopener noreferrer">防災科研 強震モニタ</a> · <a href="${import.meta.env.BASE_URL}licenses/kyoshin-observation-points-MIT.txt">観測点 ingen084（MIT）</a></small>
      </div>`;
    const [button, details] = template.content.children;
    view = { button, details, status: details.querySelector("[role=status]"), time: details.querySelector("time"), description: details.querySelector("small") };
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      wanted = !wanted;
      sync();
    });
    choices.prepend(template.content);
    showStatus("stopped");
  }

  function setPermission(value) {
    permitted = Boolean(config.local || value);
    if (!permitted) wanted = false;
    sync();
  }

  function sync() {
    if (permitted && eligible) {
      if (!view) attach();
      view.button.classList.toggle("active", wanted);
      view.button.setAttribute("aria-checked", String(wanted));
    } else if (view) {
      view.button.remove();
      view.details.remove();
      view = undefined;
    }
    const active = wanted && permitted && eligible && inPage && !document.hidden;
    if (client) {
      client.setActive(active);
    } else if (active && !loading) {
      showStatus("connecting");
      loading = Promise.all([
        import("./client.js"), import("./stations.json"),
        import.meta.env.DEV && config.demo ? import("./demo.js") : null,
        import.meta.env.DEV && config.live ? import("./local.js") : null
      ]).then(([{ createKyoshinClient }, { default: stationTable }, demo, local]) => {
        client = createKyoshinClient({
          stationTable,
          connect: () => {
            if (demo) return demo.createKyoshinDemoConnection(stationTable);
            if (local) return local.createLocalKyoshinConnection();
            if (config.local) return new WebSocket(config.url);
            const protocols = [KYOSHIN_SOCKET_PROTOCOL];
            const token = config.external ? getMeteoScopeAccountSessionToken() : "";
            if (token) protocols.push(token);
            return new WebSocket(config.url, protocols);
          },
          onFrame: (frame) => {
            if (frame) synthetic = Boolean(config.demo || frame.demo);
            onMapFrame(frame, stationTable);
          },
          onStatus: showStatus,
          onAccessRevoked: () => setPermission(false)
        });
        sync();
      }).catch(() => { showStatus("unavailable"); }).finally(() => { loading = undefined; });
    } else if (!active) {
      showStatus("stopped");
    }
  }

  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => { inPage = false; sync(); });
  window.addEventListener("pageshow", () => { inPage = true; sync(); });
  return {
    setAvailable(value) { eligible = value; sync(); },
    setPermission
  };
}
