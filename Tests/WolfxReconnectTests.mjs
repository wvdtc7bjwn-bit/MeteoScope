import assert from "node:assert/strict";
import { createWolfxEewClient } from "../src/eew/wolfxEew.js";

let clock = Date.parse("2026-11-10T12:00:00Z"), nextId = 0;
const timers = new Map();
const schedule = (fn, delay, repeat = false) => {
  const id = ++nextId;
  timers.set(id, { fn, delay, repeat, at: clock + delay });
  return id;
};
const windowRef = {
  setTimeout: (fn, delay) => schedule(fn, delay),
  clearTimeout: id => timers.delete(id),
  setInterval: (fn, delay) => schedule(fn, delay, true),
  clearInterval: id => timers.delete(id)
};
class Socket {
  static OPEN = 1;
  static CONNECTING = 0;
  static instances = [];
  constructor() { this.readyState = 0; this.listeners = {}; Socket.instances.push(this); }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  close() { this.readyState = 3; this.listeners.close?.(); }
  open() { this.readyState = 1; this.listeners.open?.(); }
  send() {}
}
async function advance(ms) {
  const end = clock + ms;
  while (true) {
    const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
    if (!next) break;
    const [id, timer] = next;
    clock = timer.at;
    if (timer.repeat) timer.at += timer.delay;
    else timers.delete(id);
    timer.fn();
    for (let i = 0; i < 8; i++) await Promise.resolve();
  }
  clock = end;
}
let requests = 0;
const client = createWolfxEewClient({
  WebSocketImpl: Socket, windowRef, now: () => clock, random: () => 0,
  fetchImpl: async () => { requests++; return { ok: true, json: async () => ({}) }; }
});
client.start();
for (let i = 0; i < 8; i++) await Promise.resolve();
assert.ok(client.getSnapshot().connection.lastHttpSuccessAt);
Socket.instances[0].close();
client.refresh();
assert.equal(Socket.instances.length, 1, "refresh respects reconnect backoff");
await advance(9999);
assert.equal(Socket.instances.length, 1);
await advance(1);
assert.equal(Socket.instances.length, 2);
Socket.instances[1].close();
await advance(19999);
assert.equal(Socket.instances.length, 2);
await advance(1);
assert.equal(Socket.instances.length, 3);
assert.equal(requests, 2, "HTTP fallback continues during WebSocket outages");
await advance(15000);
assert.equal(Socket.instances[2].readyState, 3, "stalled handshake times out");
assert.equal(client.getSnapshot().connection.status, "reconnecting");
await advance(40000);
Socket.instances.at(-1).open();
assert.equal(client.getSnapshot().connection.status, "connected");
client.stop();
assert.equal(timers.size, 0, "stop clears all retry and polling timers");
console.log("Wolfx reconnect and HTTP fallback tests passed");
