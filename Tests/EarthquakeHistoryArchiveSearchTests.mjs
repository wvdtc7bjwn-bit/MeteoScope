import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  searchEarthquakeHistory, continueEarthquakeHistorySearch, canContinueEarthquakeHistory, getEarthquakeHistoryPage
} from "../src/jma/earthquakeHistory.js";

const originalFetch = globalThis.fetch;
let apiCalls = 0;
let archiveCalls = 0;
let activeArchiveReads = 0;
let peakArchiveReads = 0;
const progress = [];
const directory = new URL("../public/data/earthquake-history/", import.meta.url);
globalThis.fetch = async input => {
  const url = String(input);
  const file = url.match(/(?:^|\/)(manifest\.json|\d{4}\.json)$/u)?.[1];
  if (file) {
    archiveCalls += 1;
    activeArchiveReads += 1;
    peakArchiveReads = Math.max(peakArchiveReads, activeArchiveReads);
    try {
      return new Response(await readFile(new URL(file, directory)), { headers: { "content-type": "application/json" } });
    } finally {
      activeArchiveReads -= 1;
    }
  }
  apiCalls += 1;
  throw new Error(`Unexpected upstream request: ${url}`);
};
try {
  const result = await searchEarthquakeHistory({
    startDate: "1976-09-28", endDate: "2026-09-28", minIntensity: "1"
  }, { preferArchive: true, onProgress: partial => progress.push({ count: partial.items.length, finished: partial.searchFinished }) });
  assert.equal(result.complete, true);
  assert.equal(result.items.length, 102941, "all saved events must be reachable");
  assert.equal(new Set(result.items.map(item => item.id)).size, result.items.length);
  const first = getEarthquakeHistoryPage(result.items, 1, result.filters);
  const second = getEarthquakeHistoryPage(result.items, 2, result.filters);
  const last = getEarthquakeHistoryPage(result.items, 1e9, result.filters);
  assert.ok(first.items.length > 0);
  assert.equal(second.index, 2);
  assert.ok(first.startDate > second.endDate);
  assert.equal(last.hasNext, false);
  assert.equal(first.hasPrevious, false);
  let pagedCount = 0;
  for (let index = 1; index <= first.pageCount; index += 1) {
    pagedCount += getEarthquakeHistoryPage(result.items, index, result.filters).items.length;
  }
  assert.equal(pagedCount, result.items.length);
  const busyWeek = Array.from({ length: 1001 }, (_, index) => ({ id: String(index), originTime: "2026-09-28T12:00:00+09:00" }));
  const busyFilters = { startDate: "2026-09-22", endDate: "2026-09-28", sort: "newest" };
  assert.equal(getEarthquakeHistoryPage(busyWeek, 1, busyFilters).items.length, 1000);
  assert.equal(getEarthquakeHistoryPage(busyWeek, 2, busyFilters).items.length, 1);
  assert.equal(getEarthquakeHistoryPage(busyWeek, 2, busyFilters).pageCount, 2);
  assert.equal(apiCalls, 0, "saved searches must not query JMA");
  assert.equal(archiveCalls, 52);
  assert.ok(peakArchiveReads <= 6, "静的ファイルの同時取得数を制限する");
  assert.ok(progress.some(partial => partial.count > 0 && !partial.finished), "完了前に検索結果を公開する");
  const filtered = await searchEarthquakeHistory({
    startDate: "2011-01-01", endDate: "2011-12-31", minIntensity: "5-", sort: "oldest"
  }, { preferArchive: true });
  assert.ok(filtered.items.length > 0);
  assert.ok(filtered.items.every(item => item.originTime.startsWith("2011")));
  assert.ok(filtered.items[0].originTime <= filtered.items.at(-1).originTime);
  assert.equal(apiCalls, 0);
  assert.equal(archiveCalls, 52, "repeat searches reuse downloaded files");
} finally {
  globalThis.fetch = originalFetch;
}

let remoteCalls = 0;
globalThis.fetch = async input => {
  const url = new URL(String(input), "https://test.invalid");
  remoteCalls += 1;
  const start = url.searchParams.get("start"), end = url.searchParams.get("end");
  const day = start.replaceAll("-", "");
  return Response.json({ ok: true, candidateCount: 1, limited: start !== end, limitExceeded: start !== end,
    records: [{ id: `${day}120000`, ot: `${start.replaceAll("-", "/")} 12:00:00`,
      name: "宮城県沖", lat: 38, lon: 142, mag: 4, dep: 20, maxI: "3" }] });
};
try {
  let result = {
    archivePaged: true, complete: false, items: [], invalidRecordCount: 0, queryCount: 0, scannedRecordCount: 0,
    unavailableRanges: [], unsearchedRanges: [{ startDate: "2019-01-01", endDate: "2019-01-20" }],
    filters: { startDate: "2019-01-01", endDate: "2019-01-20", minIntensity: "1",
      minMagnitude: "0", maxDepth: "all", sort: "newest", keyword: "", areaPolygon: [], nearby: null }
  };
  assert.equal(result.complete, false);
  assert.equal(canContinueEarthquakeHistory(result), true);
  for (let pass = 0; pass < 20 && canContinueEarthquakeHistory(result); pass += 1) {
    const before = remoteCalls;
    result = await continueEarthquakeHistorySearch(result);
    assert.ok(remoteCalls - before <= 12);
  }
  assert.equal(result.complete, true);
  assert.equal(result.items.length, 20);
  assert.equal(canContinueEarthquakeHistory(result), false);
} finally {
  globalThis.fetch = originalFetch;
}
console.log("Earthquake history archive search tests passed");
