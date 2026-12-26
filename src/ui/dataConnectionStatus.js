const STATUS_LABELS = {
  stopped: "停止中", connecting: "接続中", connected: "接続済み", reconnecting: "再接続中",
  disconnected: "切断", error: "接続失敗", unsupported: "利用不可", suspended: "一時停止", stale: "応答なし"
};

function setStatusTone(node, tone) {
  if (node?.dataset) node.dataset.tone = tone;
}

function renderStatus(node, value, { timestamp = false } = {}) {
  if (!node) return;
  const doc = node.ownerDocument;
  if (!doc || !node.replaceChildren) {
    if (node.textContent !== value) node.textContent = value;
    return;
  }
  if (node.dataset.renderedStatus === value) return;
  node.dataset.renderedStatus = value;
  const match = timestamp && value.match(/^(取得成功|取得失敗・前回) (.+)$/u);
  const badge = doc.createElement("span");
  badge.className = "connection-status-badge";
  badge.textContent = match ? match[1] : value;
  if (!match) { node.replaceChildren(badge); return; }
  const detail = doc.createElement("small");
  detail.className = "connection-status-time";
  detail.textContent = match[2];
  node.replaceChildren(badge, detail);
}

function socketTone(status) {
  if (status === "connected") return "good";
  if (["error", "stale", "disconnected", "unsupported"].includes(status)) return "bad";
  if (["connecting", "reconnecting"].includes(status)) return "pending";
  return "muted";
}

export function formatConnectionStatus({ status = "stopped", lastHttpSuccessAt = null, httpFailed = false } = {}, now = Date.now()) {
  const socket = status === "reconnecting" && httpFailed
    ? "接続失敗・再試行中"
    : STATUS_LABELS[status] ?? "状態不明";
  const date = lastHttpSuccessAt ? new Date(lastHttpSuccessAt) : null;
  const time = date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(date).replaceAll("-", "/") : null;
  const minutes = date ? Math.max(0, Math.floor((now - date.getTime()) / 60000)) : 0;
  const age = minutes >= 1440 ? `${Math.floor(minutes / 1440)}日前` : minutes >= 60
    ? `${Math.floor(minutes / 60)}時間前` : minutes ? `${minutes}分前` : "1分未満";
  const http = time ? `${httpFailed ? "取得失敗・前回" : "取得成功"} ${time} JST（${age}）` : httpFailed ? "取得失敗" : "未取得";
  return { socket, http };
}

export function createDataConnectionStatus(root) {
  const states = new Map();
  const update = (key, patch) => {
    states.set(key, { ...states.get(key), ...patch });
    if (key === "wolfx-eew") {
      const row = root?.querySelector('[data-connection="wolfx-earthquake"]');
      const node = row?.querySelector("[data-eew-http-status]");
      const state = states.get(key);
      const { http } = formatConnectionStatus(state);
      const label = state.status === "stopped" && !state.lastHttpSuccessAt && !state.httpFailed ? "停止中" : http;
      renderStatus(node, label, { timestamp: true });
      setStatusTone(node, state.httpFailed ? "bad" : state.lastHttpSuccessAt ? "good" : "muted");
      return;
    }
    if (key === "wolfx-tsunami") {
      const row = root?.querySelector('[data-connection="wolfx-earthquake"]');
      const node = row?.querySelector("[data-tsunami-http-status]");
      const { http } = formatConnectionStatus(states.get(key));
      renderStatus(node, http, { timestamp: true });
      setStatusTone(node, states.get(key).httpFailed ? "bad" : states.get(key).lastHttpSuccessAt ? "good" : "muted");
      return;
    }
    const row = root?.querySelector(`[data-connection="${key}"]`);
    if (!row) return;
    const { socket, http } = formatConnectionStatus(states.get(key));
    const socketNode = row.querySelector("[data-socket-status]");
    const httpNode = row.querySelector("[data-http-status]");
    renderStatus(socketNode, socket);
    renderStatus(httpNode, http, { timestamp: true });
    setStatusTone(socketNode, socketTone(states.get(key).status));
    setStatusTone(httpNode, states.get(key).httpFailed ? "bad" : states.get(key).lastHttpSuccessAt ? "good" : "muted");
  };
  update.refresh = () => { for (const key of states.keys()) update(key, {}); };
  return update;
}
