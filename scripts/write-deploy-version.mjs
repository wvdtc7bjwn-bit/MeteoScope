import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA
  || execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();

if (!/^[a-f0-9]{40}$/i.test(commit)) {
  throw new Error("Cannot identify the source commit for deploy-version.txt");
}

await writeFile(new URL("../dist/deploy-version.txt", import.meta.url),
  `MeteoScope deployment marker\nsource_commit=${commit.toLowerCase()}\n`, "utf8");
console.log(`Deployment marker: ${commit.slice(0, 8)}`);
