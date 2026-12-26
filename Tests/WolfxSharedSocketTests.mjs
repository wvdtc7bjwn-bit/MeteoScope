import assert from "node:assert/strict";
import { createWolfxSharedSocketClass, WOLFX_SHARED_URL } from "../src/utils/wolfxSharedSocket.js";

class NativeSocket {
  static instances = [];
  readyState = 0;
  sent = [];
  constructor(url) { this.url = url; NativeSocket.instances.push(this); }
  open() { this.readyState = 1; this.onopen?.(); }
  send(message) { this.sent.push(message); }
  close() { this.readyState = 3; this.onclose?.(); }
  receive(payload) { this.onmessage?.({ data: JSON.stringify(payload) }); }
}
let now = 100;
const Shared = createWolfxSharedSocketClass({ WebSocketImpl: NativeSocket, now: () => now });
const quake = new Shared("wss://ws-api.wolfx.jp/jma_eqlist");
const tsunami = new Shared("wss://ws-api.wolfx.jp/jma_tsunami");
const messages = [[], []];
quake.onopen = () => quake.send("query_jmaeqlist");
tsunami.onopen = () => tsunami.send("query_jmatsunami");
quake.onmessage = event => messages[0].push(JSON.parse(event.data).type);
tsunami.onmessage = event => messages[1].push(JSON.parse(event.data).type);
assert.equal(NativeSocket.instances.length, 1);
const native = NativeSocket.instances[0];
assert.equal(native.url, WOLFX_SHARED_URL);
native.open();
assert.deepEqual(native.sent, ["query_jmaeqlist", "query_jmatsunami"]);
native.receive({ type: "heartbeat" });
assert.equal(native.sent.filter(x => x === "ping").length, 1);
native.receive({ type: "jma_eqlist" });
native.receive({ type: "jma_tsunami" });
assert.deepEqual(messages, [["heartbeat", "jma_eqlist"], ["heartbeat", "jma_tsunami"]]);
quake.send("ping"); tsunami.send("ping");
assert.equal(native.sent.filter(x => x === "ping").length, 1);
now += 55000; tsunami.send("ping");
assert.equal(native.sent.filter(x => x === "ping").length, 2);
let closed = 0;
quake.onclose = tsunami.onclose = () => closed++;
Shared.invalidate();
assert.equal(closed, 2);
assert.equal(native.readyState, 3);
const next = new Shared("wss://ws-api.wolfx.jp/jma_eqlist");
assert.equal(NativeSocket.instances.length, 2);
next.close();
const retryQuake = new Shared("wss://ws-api.wolfx.jp/jma_eqlist");
const retryTsunami = new Shared("wss://ws-api.wolfx.jp/jma_tsunami");
const failedNative = NativeSocket.instances.at(-1);
let errors = 0, closes = 0;
for (const socket of [retryQuake, retryTsunami]) {
  socket.onerror = () => { errors++; socket.close(); };
  socket.onclose = () => closes++;
}
const lateClose = failedNative.onclose;
failedNative.onerror?.({ type: "error" });
lateClose?.({ type: "close" });
assert.equal(errors, 2);
assert.equal(closes, 2);
assert.equal(failedNative.readyState, 3);
const recovered = new Shared("wss://ws-api.wolfx.jp/jma_eqlist");
assert.notEqual(NativeSocket.instances.at(-1), failedNative);
recovered.close();
const eew = new Shared("wss://ws-api.wolfx.jp/jma_eew");
const list = new Shared("wss://ws-api.wolfx.jp/jma_eqlist");
const sea = new Shared("wss://ws-api.wolfx.jp/jma_tsunami");
const aggregate = NativeSocket.instances.at(-1);
const routed = [];
eew.addEventListener("open", () => eew.send("query_jmaeew"));
eew.addEventListener("message", event => routed.push(JSON.parse(event.data).type));
aggregate.open();
assert.deepEqual(aggregate.sent, ["query_jmaeew"]);
aggregate.receive({ type: "jma_eqlist" });
aggregate.receive({ type: "jma_tsunami" });
aggregate.receive({ type: "jma_eew" });
aggregate.receive({ type: "heartbeat" });
assert.deepEqual(routed, ["jma_eew", "heartbeat"]);
eew.close(); list.close();
assert.equal(aggregate.readyState, 1);
sea.close();
assert.equal(aggregate.readyState, 3);
console.log("Wolfx shared socket tests passed");
