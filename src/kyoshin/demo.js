import { IMAGE_SIZE } from "./protocol.js";

export function createDemoStationFrame(stations, time = Date.now()) {
  const t = Math.floor(time / 1000) * 1000;
  const phase = Math.floor(t / 1000) % 16;
  const p = [];
  for (let index = 0; index < stations.rows.length; index += 6) {
    p.push([index, 24 + ((index / 6 + phase) % 16) * 14, 120 + phase * 7, 190 - phase * 5]);
  }
  return { t, s: IMAGE_SIZE, v: stations.version, p };
}

export function createKyoshinDemoConnection(stations) {
  const connection = new EventTarget();
  const timer = setInterval(() => {
    connection.dispatchEvent(new MessageEvent("message", {
      data: JSON.stringify({ type: "kyoshin", source: "kyoshin", data: createDemoStationFrame(stations) })
    }));
  }, 1_000);
  connection.close = () => clearInterval(timer);
  return connection;
}
