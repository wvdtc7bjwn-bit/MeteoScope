import assert from "node:assert/strict";
import { createDataConnectionStatus, formatConnectionStatus } from "../src/ui/dataConnectionStatus.js";

assert.deepEqual(formatConnectionStatus(), { socket: "停止中", http: "未取得" });
assert.deepEqual(formatConnectionStatus({ status: "reconnecting", lastHttpSuccessAt: "2026-12-18T12:00:00Z" }),
  { socket: "再接続中", http: "取得成功 21:00:00 JST" });
assert.deepEqual(formatConnectionStatus({ status: "connected", lastHttpSuccessAt: "invalid", httpFailed: true }),
  { socket: "接続済み", http: "取得失敗" });

const nodes = { "[data-socket-status]": { textContent: "" }, "[data-http-status]": { textContent: "" } };
const update = createDataConnectionStatus({ querySelector: () => ({ querySelector: key => nodes[key] }) });
update("p2p", { status: "connected" });
update("p2p", { lastHttpSuccessAt: "2026-12-18T12:00:00Z" });
assert.equal(nodes["[data-socket-status]"].textContent, "接続済み");
assert.equal(nodes["[data-http-status]"].textContent, "取得成功 21:00:00 JST");
update("p2p", { httpFailed: true });
assert.equal(nodes["[data-http-status]"].textContent, "取得失敗");
const sharedNodes = { "[data-socket-status]": { textContent: "" }, "[data-http-status]": { textContent: "" },
  "[data-tsunami-http-status]": { textContent: "" } };
const updateShared = createDataConnectionStatus({ querySelector: selector => selector === '[data-connection="wolfx-earthquake"]'
  ? { querySelector: key => sharedNodes[key] } : null });
updateShared("wolfx-earthquake", { status: "connected", lastHttpSuccessAt: "2026-12-18T12:00:00Z" });
updateShared("wolfx-tsunami", { status: "connected", httpFailed: true });
assert.equal(sharedNodes["[data-socket-status]"].textContent, "接続済み");
assert.equal(sharedNodes["[data-http-status]"].textContent, "取得成功 21:00:00 JST");
assert.equal(sharedNodes["[data-tsunami-http-status]"].textContent, "取得失敗");
console.log("Data connection status tests passed");
