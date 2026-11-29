import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { migrateJmaDailyPayloadBatch } from "../scripts/migrate-earthquake-gzip.mjs";
import {
  JMA_DAILY_PAYLOAD_FORMATS_HEADER,
  JMA_DAILY_GZIP_PREFIX,
  readJmaDailyPayload
} from "../workers/earthquake-realtime/src/jmaDailyPayload.js";
import {
  buildJmaDailyPayload,
  JMA_DAILY_RETENTION_DAYS,
  readJmaDailyHypocenterDistribution,
  runJmaDailyFastBackfill
} from "../workers/earthquake-realtime/src/jmaDailyHypocenters.js";

const db = new DatabaseSync(":memory:");
for (const filename of ["0002_jma_daily_hypocenters.sql", "0004_jma_xml_hypocenters.sql"]) {
  db.exec(await readFile(new URL(`../workers/earthquake-realtime/migrations/${filename}`, import.meta.url), "utf8"));
}
const adapter = {
  prepare(sql) {
    const statement = db.prepare(sql);
    return {
      bind(...params) {
        return {
          async all() { return { results: statement.all(...params) }; },
          async first() { return statement.get(...params) ?? null; },
          async run() { return { meta: { changes: Number(statement.run(...params).changes) } }; }
        };
      }
    };
  },
  async batch(statements) { return Promise.all(statements.map((statement) => statement.run())); }
};
async function query(sql, params) {
  const statement = adapter.prepare(sql).bind(...params);
  return sql.trimStart().startsWith("SELECT") ? statement.all() : statement.run();
}
const dates = Array.from({ length: 731 }, (_, index) => new Date(Date.UTC(2024, 0, index + 1)).toISOString().slice(0, 10));
const fetchedAt = "2026-01-05T02:00:00.000Z";
const insert = db.prepare("INSERT INTO jma_daily_hypocenter_days VALUES (?, ?, ?, ?, ?)");
const select = db.prepare("SELECT * FROM jma_daily_hypocenter_days WHERE source_date = ?");
for (const date of dates) {
  const items = Array.from({ length: 4 }, (_, index) => ({
    id: `fixture-${date}-${index}`, sourceDate: date, originTime: `${date}T00:00:0${index}+09:00`,
    latitude: 35.1, longitude: 139.2, depthKm: 30, magnitude: 2.5, place: "震央分布の試験データ"
  }));
  const payload = buildJmaDailyPayload(items);
  insert.run(date, items.length, payload.bytes, payload.json, fetchedAt);
}

function archiveDates() {
  return db.prepare("SELECT source_date, record_count, payload_bytes, fetched_at FROM jma_daily_hypocenter_days ORDER BY source_date").all();
}
const originalMetadata = archiveDates();
const getDistribution = async (queryString) => {
  const response = await readJmaDailyHypocenterDistribution(
    new Request(`https://example.test/distribution?${queryString}`), { EQ_D1: adapter }
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get(JMA_DAILY_PAYLOAD_FORMATS_HEADER), "json,gzip-v1");
  return response.json();
};
// The existing API summary reserves two slots for recent XML days; test its oldest visible daily row.
const original = select.get(dates[2]);
const dayQuery = "dayOffset=730&includeRecentXml=0";
const rangeQuery = `startDate=${dates[2]}&endDate=${dates[31]}&includeRecentXml=0`;
const originalDay = await getDistribution(dayQuery);
const originalRange = await getDistribution(rangeQuery);
assert.equal(originalDay.retentionDays, JMA_DAILY_RETENTION_DAYS);
assert.equal(originalMetadata.length, 731);
assert.equal(originalDay.selectedSourceDate, dates[2]);
assert.equal(originalDay.items.length, 4);
assert.equal(originalRange.items.length, 120);

const options = { mode: "gzip", limit: 1, after: dates[1] };
const dryRun = await migrateJmaDailyPayloadBatch(query, { ...options, apply: false });
assert.equal(dryRun.days[0].status, "verified");
assert.ok(dryRun.days[0].bytesSaved > 0);
assert.deepEqual(select.get(dates[2]), original);

const compressed = await migrateJmaDailyPayloadBatch(query, { ...options, apply: true });
assert.equal(compressed.days[0].status, "applied");
const gzipRow = select.get(dates[2]);
assert.ok(gzipRow.payload_json.startsWith(JMA_DAILY_GZIP_PREFIX));
assert.equal(await readJmaDailyPayload(gzipRow.payload_json, gzipRow.payload_bytes), original.payload_json);
await assert.rejects(readJmaDailyPayload(gzipRow.payload_json, gzipRow.payload_bytes - 1), /size_mismatch/u);
await assert.rejects(readJmaDailyPayload(JMA_DAILY_GZIP_PREFIX + "AAAAAA==", gzipRow.payload_bytes));
assert.deepEqual(await getDistribution(dayQuery), originalDay);
assert.deepEqual(await getDistribution(rangeQuery), originalRange, "A range can read both formats without changing records.");
assert.deepEqual(archiveDates(), originalMetadata);

const collision = await migrateJmaDailyPayloadBatch(async (sql, params) => {
  if (sql.trimStart().startsWith("UPDATE")) {
    db.prepare("UPDATE jma_daily_hypocenter_days SET fetched_at = ? WHERE source_date = ?")
      .run("2026-01-06T00:00:00.000Z", params[1]);
  }
  return query(sql, params);
}, { ...options, apply: true });
assert.equal(collision.days[0].date, dates[3], "Resuming skips already migrated dates.");
assert.equal(collision.days[0].status, "changed");
assert.ok(select.get(dates[3]).payload_json.startsWith("["));

db.prepare("UPDATE jma_daily_hypocenter_days SET record_count = 999 WHERE source_date = ?").run(dates[4]);
const unverifiable = await migrateJmaDailyPayloadBatch(query, { ...options, apply: true, after: dates[3] });
assert.equal(unverifiable.days[0].status, "unverifiable");
assert.ok(select.get(dates[4]).payload_json.startsWith("["));

const restored = await migrateJmaDailyPayloadBatch(query, { ...options, mode: "json", apply: true });
assert.equal(restored.days[0].status, "applied");
assert.deepEqual(select.get(dates[2]), original, "Restoration writes the exact original row.");
assert.equal(db.prepare("SELECT COUNT(*) AS count FROM jma_daily_hypocenter_days").get().count, 731);

for (const gzipWrites of [false, true]) {
  const result = await runJmaDailyFastBackfill({
    EQ_D1: adapter,
    JMA_DAILY_GZIP_WRITES: gzipWrites ? "true" : "false"
  }, {
    now: Date.parse(gzipWrites ? "2026-01-12T03:00:00Z" : "2026-01-11T03:00:00Z"),
    fetchImpl: async (url) => {
      const [, year, month, day] = /\/(\d{4})(\d{2})(\d{2})\.html$/u.exec(url);
      const line = `${year} ${month} ${day} 01:23 45.6 35° 5.0'N 139° 7.0'E 10 2.1 圧縮の試験データ\n`;
      return new Response(`<pre>${line.repeat(4)}</pre>`);
    }
  });
  assert.equal(result.results[0].ok, true);
  const row = select.get(result.results[0].date);
  assert.equal(row.payload_json.startsWith(JMA_DAILY_GZIP_PREFIX), gzipWrites);
  assert.equal(JSON.parse(await readJmaDailyPayload(row.payload_json, row.payload_bytes)).length, 4);
}
db.close();
console.log("JMA daily gzip: mixed reads, exact restoration, batch safety, concurrent updates and write switch passed.");
