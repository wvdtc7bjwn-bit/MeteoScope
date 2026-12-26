import assert from "node:assert/strict";
import { createDataConnectionStatus, formatConnectionStatus } from "../src/ui/dataConnectionStatus.js";

assert.deepEqual(formatConnectionStatus(), { socket: "停止中", http: "未取得" });
assert.deepEqual(formatConnectionStatus({ status: "reconnecting", httpFailed: true }),
  { socket: "接続失敗・再試行中", http: "取得失敗" });
assert.deepEqual(formatConnectionStatus({ status: "reconnecting", lastHttpSuccessAt: "2026-12-18T12:00:00Z" }, Date.parse("2026-12-18T12:05:00Z")),
  { socket: "再接続中", http: "取得成功 2026/12/18 21:00:00 JST（5分前）" });
assert.deepEqual(formatConnectionStatus({ status: "connected", lastHttpSuccessAt: "invalid", httpFailed: true }),
  { socket: "接続済み", http: "取得失敗" });

const nodes = { "[data-socket-status]": { textContent: "" }, "[data-http-status]": { textContent: "" } };
const update = createDataConnectionStatus({ querySelector: () => ({ querySelector: key => nodes[key] }) });
update("p2p", { status: "connected" });
update("p2p", { lastHttpSuccessAt: "2026-12-18T12:00:00Z" });
assert.equal(nodes["[data-socket-status]"].textContent, "接続済み");
assert.match(nodes["[data-http-status]"].textContent, /^取得成功 2026\/12\/18 21:00:00 JST/u);
update("p2p", { httpFailed: true });
assert.match(nodes["[data-http-status]"].textContent, /^取得失敗・前回 2026\/12\/18 21:00:00 JST/u);
const sharedNodes = { "[data-socket-status]": { textContent: "" }, "[data-http-status]": { textContent: "" },
  "[data-tsunami-http-status]": { textContent: "" }, "[data-eew-http-status]": { textContent: "" } };
const updateShared = createDataConnectionStatus({ querySelector: selector => selector === '[data-connection="wolfx-earthquake"]'
  ? { querySelector: key => sharedNodes[key] } : null });
updateShared("wolfx-earthquake", { status: "connected", lastHttpSuccessAt: "2026-12-18T12:00:00Z" });
updateShared("wolfx-tsunami", { status: "connected", httpFailed: true });
updateShared("wolfx-eew", { status: "stopped" });
assert.equal(sharedNodes["[data-eew-http-status]"].textContent, "停止中");
updateShared("wolfx-eew", { status: "reconnecting", httpFailed: true });
assert.equal(sharedNodes["[data-eew-http-status]"].textContent, "取得失敗");
assert.equal(sharedNodes["[data-socket-status]"].textContent, "接続済み");
assert.match(sharedNodes["[data-http-status]"].textContent, /^取得成功 2026\/12\/18 21:00:00 JST/u);
assert.equal(sharedNodes["[data-tsunami-http-status]"].textContent, "取得失敗");
console.log("Data connection status tests passed");
