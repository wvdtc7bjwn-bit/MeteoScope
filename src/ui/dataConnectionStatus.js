const STATUS_LABELS = {
  stopped: "停止中", connecting: "接続中", connected: "接続済み", reconnecting: "再接続中",
  disconnected: "切断", error: "接続失敗", unsupported: "利用不可", suspended: "一時停止", stale: "応答なし"
};

export function formatConnectionStatus({ status = "stopped", lastHttpSuccessAt = null, httpFailed = false } = {}, now = Date.now()) {
  const socket = STATUS_LABELS[status] ?? "状態不明";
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
    if (key === "wolfx-tsunami") {
      const row = root?.querySelector('[data-connection="wolfx-earthquake"]');
      const node = row?.querySelector("[data-tsunami-http-status]");
      const { http } = formatConnectionStatus(states.get(key));
      if (node && node.textContent !== http) node.textContent = http;
      return;
    }
    const row = root?.querySelector(`[data-connection="${key}"]`);
    if (!row) return;
    const { socket, http } = formatConnectionStatus(states.get(key));
    const socketNode = row.querySelector("[data-socket-status]");
    const httpNode = row.querySelector("[data-http-status]");
    if (socketNode && socketNode.textContent !== socket) socketNode.textContent = socket;
    if (httpNode && httpNode.textContent !== http) httpNode.textContent = http;
  };
  update.refresh = () => { for (const key of states.keys()) update(key, {}); };
  return update;
}
