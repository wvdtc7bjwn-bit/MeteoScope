import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  compressJmaDailyPayload,
  JMA_DAILY_GZIP_PREFIX,
  JMA_DAILY_PAYLOAD_FORMATS_HEADER,
  MAX_JMA_DAILY_PAYLOAD_BYTES,
  readJmaDailyPayload
} from "../workers/earthquake-realtime/src/jmaDailyPayload.js";

const TABLE = "jma_daily_hypocenter_days";
const encoder = new TextEncoder();

export async function migrateJmaDailyPayloadBatch(query, { mode, apply, limit, after }) {
  const useGzip = mode === "gzip";
  const { results: candidates } = await query(`
    SELECT source_date FROM ${TABLE}
    WHERE source_date > ? AND (substr(payload_json, 1, ?) = ?) = CAST(? AS INTEGER)
    ORDER BY source_date LIMIT ?
  `, [after, JMA_DAILY_GZIP_PREFIX.length, JMA_DAILY_GZIP_PREFIX, useGzip ? 0 : 1, limit].map(String));

  const days = [];
  for (const { source_date: date } of candidates) {
    const { results: [row] } = await query(`
      SELECT record_count, payload_bytes, payload_json, fetched_at FROM ${TABLE}
      WHERE source_date = ?
    `, [date]);
    if (!row || row.payload_json.startsWith(JMA_DAILY_GZIP_PREFIX) === useGzip) {
      days.push({ date, status: "changed" });
      continue;
    }

    let next;
    let bytesSaved;
    try {
      const json = await readJmaDailyPayload(row.payload_json, row.payload_bytes);
      const bytes = encoder.encode(json).byteLength;
      const items = JSON.parse(json);
      if (bytes !== row.payload_bytes || bytes > MAX_JMA_DAILY_PAYLOAD_BYTES
          || !Array.isArray(items) || items.length !== row.record_count) {
        throw new Error("archive_metadata_mismatch");
      }
      next = useGzip ? await compressJmaDailyPayload(json) : json;
      if (await readJmaDailyPayload(next, bytes) !== json) throw new Error("archive_round_trip_mismatch");
      bytesSaved = encoder.encode(row.payload_json).byteLength - encoder.encode(next).byteLength;
    } catch {
      days.push({ date, status: "unverifiable" });
      continue;
    }
    if (useGzip && bytesSaved <= 0) {
      days.push({ date, status: "no_savings" });
      continue;
    }
    if (apply) {
      // Do not replace a row changed by ingestion, retention, or another migration since it was read.
      const { meta } = await query(`
        UPDATE ${TABLE} SET payload_json = ?
        WHERE source_date = ? AND payload_json = ? AND fetched_at = ?
          AND payload_bytes = ? AND record_count = ?
      `, [next, date, row.payload_json, row.fetched_at, String(row.payload_bytes), String(row.record_count)]);
      if (meta?.changes !== 1) {
        days.push({ date, status: "changed" });
        continue;
      }
    }
    days.push({ date, status: apply ? "applied" : "verified", bytesSaved });
  }
  return { mode, apply, nextAfter: candidates.at(-1)?.source_date ?? null, days };
}

async function run() {
  const { values } = parseArgs({
    options: {
      mode: { type: "string", default: "gzip" },
      limit: { type: "string", default: "10" },
      after: { type: "string", default: "" },
      apply: { type: "boolean", default: false }
    }
  });
  const { mode, apply, after } = values;
  const limit = Number(values.limit);
  if (!["gzip", "json"].includes(mode) || !Number.isInteger(limit) || limit < 1 || limit > 30
      || (after !== "" && !/^\d{4}-\d{2}-\d{2}$/u.test(after))) {
    throw new Error("Use --mode gzip|json, --limit 1..30 and optionally --after YYYY-MM-DD.");
  }
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!token) throw new Error("Set CLOUDFLARE_API_TOKEN before running the migration.");

  const accountConfig = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const workerConfig = await readFile(new URL("../workers/earthquake-realtime/wrangler.toml", import.meta.url), "utf8");
  const account = accountConfig.match(/^CLOUDFLARE_ACCOUNT_ID\s*=\s*"([a-f0-9]{32})"/mu)?.[1];
  const database = workerConfig.match(/^database_id\s*=\s*"([a-f0-9-]{36})"/mu)?.[1];
  if (!account || !database) throw new Error("The MeteoScope account or earthquake database is missing.");
  if (apply && mode === "gzip") {
    const url = new URL("https://meteoscope.pages.dev/api/earthquakes/distribution");
    url.search = new URLSearchParams({ minMagnitude: "9", fresh: "1", migrationCheck: String(Date.now()) });
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    const formats = response.headers.get(JMA_DAILY_PAYLOAD_FORMATS_HEADER)?.split(",").map((s) => s.trim());
    const payload = await response.json();
    if (!response.ok || payload.ok !== true || !formats?.includes("gzip-v1")) {
      throw new Error("Deploy and verify the gzip-compatible earthquake reader before applying.");
    }
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`;
  const query = async (sql, params) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ sql, params }),
      signal: AbortSignal.timeout(30_000)
    });
    const data = await response.json();
    if (!response.ok || !data.success || !data.result?.[0]?.success) {
      const codes = (data.errors ?? []).map((error) => error.code).filter(Boolean).join(", ");
      throw new Error(`D1 query failed (HTTP ${response.status}${codes ? `, code ${codes}` : ""}).`);
    }
    return data.result[0];
  };
  console.log(JSON.stringify(await migrateJmaDailyPayloadBatch(query, { mode, apply, limit, after }), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await run();
}
