import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { IMAGE_SIZE } from "../src/kyoshin/protocol.js";

const [sourcePath, licensePath] = process.argv.slice(2);
if (!sourcePath || !licensePath) {
  throw new Error("Usage: node scripts/generate-kyoshin-stations.mjs <intensity-points.json> <LICENSE>");
}
const license = await readFile(licensePath, "utf8");
if (!license.includes("MIT License") || !license.includes("2025 ingen084")) {
  throw new Error("Review the updated observation-point license before regenerating");
}
const source = JSON.parse((await readFile(sourcePath, "utf8")).replace(/^\uFEFF/, ""));
const codes = new Set();
const rows = [];
for (const station of source) {
  if (station?.is_suspended === true || !station?.point?.center_point || !station.location) continue;
  const { code, location: { longitude, latitude }, point: { center_point: point, offset } } = station;
  const x = point.x + (offset?.x ?? 0);
  const y = point.y + (offset?.y ?? 0);
  if (!code || codes.has(code) || !Number.isInteger(x) || !Number.isInteger(y)
    || x < 0 || x >= IMAGE_SIZE[0] || y < 0 || y >= IMAGE_SIZE[1]
    || !Number.isFinite(longitude) || Math.abs(longitude) > 180
    || !Number.isFinite(latitude) || Math.abs(latitude) > 90) {
    throw new Error(`Invalid or duplicate observation point: ${code}`);
  }
  codes.add(code);
  rows.push([x, y, longitude, latitude]);
}
if (!rows.length) throw new Error("No active observation points found");
const version = "sha256:" + createHash("sha256").update(JSON.stringify(rows)).digest("hex");
const directory = new URL("../src/kyoshin/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL("stations.json", directory), `{"version":${JSON.stringify(version)},"rows":[\n${rows.map(row => JSON.stringify(row)).join(",\n")}\n]}\n`);
const licenseDirectory = new URL("../public/licenses/", import.meta.url);
await mkdir(licenseDirectory, { recursive: true });
await writeFile(new URL("kyoshin-observation-points-MIT.txt", licenseDirectory), license);
console.log(`${rows.length} valid active stations. ${version}`);
