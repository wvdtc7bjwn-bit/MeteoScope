import assert from "node:assert/strict";
import { createWolfxEarthquakeClient } from "../src/earthquake/wolfxEarthquake.js";
import { createWolfxTsunamiObservationClient } from "../src/tsunami/wolfxObservations.js";

class Socket {
  static instances = [];
  readyState = 0;
  sent = [];
  constructor() { Socket.instances.push(this); }
  send(message) { this.sent.push(message); }
  open() { this.readyState = 1; this.onopen?.(); }
  close() { this.readyState = 3; this.onclose?.(); }
}

for (const createClient of [createWolfxEarthquakeClient, createWolfxTsunamiObservationClient]) {
  Socket.instances = [];
  const client = createClient({ WebSocketImpl: Socket, fetchImpl: async () => ({ ok: false }) });
  try {
    client.start();
    const first = Socket.instances[0];
    first.open();
    client.resume();
    assert.equal(Socket.instances.length, 1, "a live socket is reused on a short resume");
    assert.equal(first.sent.length, 2, "the latest report is requested again");
    client.resume({ reconnect: true });
    assert.equal(first.readyState, 3);
    assert.equal(Socket.instances.length, 2, "a suspended socket is replaced immediately");
    Socket.instances[1].close();
    client.resume();
    assert.equal(Socket.instances.length, 3, "resume bypasses an outstanding retry timer");
  } finally { client.stop(); }
}
console.log("Wolfx resume tests passed");
