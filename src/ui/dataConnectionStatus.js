const STATUS_LABELS = {
  stopped: "停止中", connecting: "接続中", connected: "接続済み", reconnecting: "再接続中",
  disconnected: "切断", error: "接続失敗", unsupported: "利用不可", suspended: "一時停止", stale: "応答なし"
};

export function formatConnectionStatus({ status = "stopped", lastHttpSuccessAt = null, httpFailed = false } = {}) {
  const socket = STATUS_LABELS[status] ?? "状態不明";
  const date = lastHttpSuccessAt ? new Date(lastHttpSuccessAt) : null;
  const time = date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(date) : null;
  const http = httpFailed ? "取得失敗" : time ? `取得成功 ${time} JST` : "未取得";
  return { socket, http };
}

export function createDataConnectionStatus(root) {
  const states = new Map();
  return (key, patch) => {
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
}
