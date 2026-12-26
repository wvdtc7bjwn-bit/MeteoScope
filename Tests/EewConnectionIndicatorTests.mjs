import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { formatConnectionStatus } from "../src/ui/dataConnectionStatus.js";

const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const start = app.indexOf("  function syncEewConnectionIndicator() {");
const end = app.indexOf("  function syncEewAlertIndicator() {", start);
assert.ok(start >= 0 && end > start);
const indicator = { hidden: true, dataset: {}, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
const state = { wolfxSharedConnection: {}, formatConnectionStatus,
  document: { getElementById: () => indicator } };
vm.createContext(state);
vm.runInContext(`${app.slice(start, end)}; this.sync = syncEewConnectionIndicator;`, state);

for (const status of [undefined, "stopped", "suspended", "connected"]) {
  state.wolfxSharedConnection.status = status;
  state.sync();
  assert.equal(indicator.hidden, true, `${status} does not show an abnormal-connection indicator`);
  assert.notEqual(indicator.dataset.state, "error");
}
for (const status of ["stale", "unsupported", "error", "disconnected"]) {
  state.wolfxSharedConnection.status = status;
  state.sync();
  assert.equal(indicator.hidden, false, `${status} shows the error state`);
  assert.equal(indicator.dataset.state, "error");
  assert.match(indicator.attributes["aria-label"], /^Wolfx共通 WebSocket：/u);
}
for (const status of ["reconnecting", "connecting"]) {
  state.wolfxSharedConnection.status = status;
  state.sync();
  assert.equal(indicator.hidden, false, "reconnection stays visible throughout the retry");
  assert.equal(indicator.dataset.state, "reconnecting", "reconnection uses the orange state");
  assert.match(indicator.attributes["aria-label"], /^Wolfx共通 WebSocket：/u);
}
state.wolfxSharedConnection.status = "reconnecting";
state.wolfxSharedConnection.httpFailed = true;
state.sync();
assert.equal(indicator.attributes["aria-label"], "Wolfx共通 WebSocket：接続失敗・再試行中");
state.wolfxSharedConnection.status = "connected";
state.sync();
assert.equal(indicator.hidden, true, "recovery immediately hides the previous alarm");
state.document.getElementById = () => null;
assert.doesNotThrow(() => state.sync());
console.log("Wolfx connection indicator state tests passed");
