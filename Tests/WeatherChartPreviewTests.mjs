import assert from "node:assert/strict";
import { getJmaChartFileType, onRequest } from "../functions/api/jma-chart-file.js";
import { numericWeatherChartGroups } from "../src/ui/numericWeatherChartModal.js";
import { getChartFileEndpoint, getWeatherChartCanvasRatio, getWeatherChartFitSize, stepWeatherChartZoom } from "../src/ui/weatherChartPreview.js";

const charts = numericWeatherChartGroups.flatMap(({ links }) => links);
for (const chart of charts) {
  assert.equal(getJmaChartFileType(chart.href), chart.href.endsWith(".pdf") ? "application/pdf" : "image/png");
}
const archive = "https://www.data.jma.go.jp/yoho/data/wxchart/archive/2026_12/PDFDATA/AUMAP/Au850_2026122100.pdf";
assert.equal(getJmaChartFileType(archive), "application/pdf");
for (const url of ["https://example.com/file.pdf", `${archive}?redirect=1`, archive.replace("www.data.jma.go.jp", "www.data.jma.go.jp.example.com"), "http://127.0.0.1/file.pdf"]) {
  assert.equal(getJmaChartFileType(url), null);
}
assert.equal(getChartFileEndpoint({ hostname: "example.github.io" }), "https://meteoscope.pages.dev/api/jma-chart-file");
assert.equal(getChartFileEndpoint({ protocol: "capacitor:" }), "https://meteoscope.pages.dev/api/jma-chart-file");
assert.equal(getChartFileEndpoint({ hostname: "localhost", port: "5173" }), "/api/jma-chart-file");
const portraitFit = getWeatherChartFitSize(1200, 800, 430, 700);
assert.equal(portraitFit.width, 406);
assert.ok(portraitFit.height < 676);
const landscapeZoom = getWeatherChartFitSize(1200, 800, 1000, 424, 2);
assert.equal(landscapeZoom.height, 800);
assert.equal(landscapeZoom.width, 1200);
assert.equal(stepWeatherChartZoom(3, 1), 4);
assert.equal(stepWeatherChartZoom(8, 1), 10);
assert.equal(stepWeatherChartZoom(10, 1), 10);
assert.equal(stepWeatherChartZoom(10, -1), 8);
assert.equal(stepWeatherChartZoom(1, -1), 1);
for (const [width, height, scale] of [[430, 900, 0.5], [1920, 1080, 2], [8000, 1200, 20]]) {
  const ratio = getWeatherChartCanvasRatio(width, height, 3, scale);
  assert.ok(width * height * ratio * ratio <= 2_000_001);
  assert.ok(Math.max(width, height) * ratio <= 4096);
  assert.ok(scale * ratio <= 4);
}
assert.equal(getWeatherChartCanvasRatio(0, 100, 2, 1), 0);

const request = (url, method = "GET") => new Request(`https://app.example/api/jma-chart-file?url=${encodeURIComponent(url)}`, { method });
const originalFetch = globalThis.fetch;
try {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, archive);
    assert.equal(options.redirect, "manual");
    return new Response("%PDF-test", { headers: { "Content-Type": "application/pdf" } });
  };
  assert.equal((await onRequest({ request: request("https://example.com/") })).status, 400);
  assert.equal((await onRequest({ request: request(archive, "POST") })).status, 405);
  assert.equal(calls, 0);
  const response = await onRequest({ request: request(archive) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(await response.text(), "%PDF-test");
  globalThis.fetch = async () => new Response("error", { headers: { "Content-Type": "text/html" } });
  assert.equal((await onRequest({ request: request(archive) })).status, 502);
} finally {
  globalThis.fetch = originalFetch;
}
console.log("Weather chart preview tests passed");
