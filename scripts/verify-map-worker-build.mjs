import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const original = require.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs");
const assets = "dist/assets";
const workers = (await readdir(assets)).filter(name => /^maplibre-gl-worker-[\w-]+\.mjs$/u.test(name));
const hash = data => createHash("sha256").update(data).digest("hex");
if (workers.length !== 1 || hash(await readFile(join(assets, workers[0]))) !== hash(await readFile(original))) {
  throw new Error("The production map worker must match MapLibre's original bundle.");
}
console.log("MapLibre production worker verified.");
