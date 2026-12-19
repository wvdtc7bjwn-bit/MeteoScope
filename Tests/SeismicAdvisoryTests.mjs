import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { readFile } from "node:fs/promises";
import { parseSeismicAdvisoryFeed, parseSeismicAdvisory, formatSeismicAdvisoryText, seismicAdvisoryParagraphs, seismicAdvisoryOriginTime, isNankaiCautionPeriod, isRecentSeismicAdvisory, mergeSeismicAdvisories } from "../src/jma/seismicAdvisories.js";

globalThis.DOMParser = DOMParser;
assert.deepEqual(seismicAdvisoryParagraphs("　昨日はＭ７．４。\n\n　次の段落。\n\n\n結び。"), ["昨日はＭ7.4。", "次の段落。", "結び。"]);
assert.equal(formatSeismicAdvisoryText("昨日（１８日）２１時５４分、Ｍ７．４、Ｍｗ７．１。"), "昨日（18日）21時54分、Ｍ7.4、Ｍｗ7.1。");
assert.equal(formatSeismicAdvisoryText("次回 ２０２６／１２／１９ ００：１５。"), "次回 2026/12/19 00:15。");
const url = "https://www.data.jma.go.jp/developer/xml/data/20261218151518_0_VYSE60_010000.xml";
const published = Date.parse("2026-12-18T15:15:00Z");
const feed = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>${url}</id><link href="${url}"/><updated>2026-12-18T15:15:17Z</updated></entry>
  <entry><id>https://example.com/20261218151518_0_VYSE60_010000.xml</id><updated>2026-12-18T15:15:17Z</updated></entry></feed>`;
assert.equal(parseSeismicAdvisoryFeed(feed).length, 1);
const report = (title, serial, type = "発表", status = "通常") => `<Report xmlns="urn:test"><Control><Title>${title}</Title><Status>${status}</Status></Control>
  <Head><ReportDateTime>2026-12-19T00:15:00+09:00</ReportDateTime><InfoType>${type}</InfoType></Head>
  <Body><EarthquakeInfo><InfoSerial><Code>${serial}</Code></InfoSerial><Text>本文</Text><Appendix>参考</Appendix></EarthquakeInfo></Body></Report>`;
const nankai = parseSeismicAdvisory(report("南海トラフ地震臨時情報", "120"), { code: "VYSE50", url });
assert.equal(nankai.title, "南海トラフ地震臨時情報（巨大地震警戒）");
assert.equal(nankai.body, "本文");
assert.equal(nankai.appendix, "参考");
assert.equal(nankai.published, published);
assert.equal(seismicAdvisoryOriginTime("昨日（１８日）２１時５４分に地震が発生しました。", published), Date.parse("2026-12-18T21:54:00+09:00"));
assert.equal(seismicAdvisoryOriginTime("３１日２３時５９分に地震が発生しました。", Date.parse("2027-01-01T00:15:00+09:00")), Date.parse("2026-12-31T23:59:00+09:00"));
assert.equal(seismicAdvisoryOriginTime("次回の発表は２１日１２時００分です。", published), null);
const originTime = Date.parse("2026-12-18T21:54:00+09:00");
const warning = { ...nankai, originTime };
const day = 86400000;
assert.equal(isNankaiCautionPeriod(warning, originTime + 7 * day), false);
assert.equal(isNankaiCautionPeriod(warning, originTime + 7 * day + 60000), true);
assert.equal(isRecentSeismicAdvisory(warning, originTime + 14 * day + 60000), false);
const ended = parseSeismicAdvisory(report("南海トラフ地震臨時情報", "190"), { code: "VYSE50", url });
assert.equal(isRecentSeismicAdvisory(ended, published), true);
assert.equal(isRecentSeismicAdvisory(ended, published + 12 * 3600000 - 1), true);
assert.equal(isRecentSeismicAdvisory(ended, published + 12 * 3600000), false);
assert.equal(isRecentSeismicAdvisory({ ...ended, cancelled: true }, published), false);
assert.equal(isRecentSeismicAdvisory({ code: "VYSE60", published, originTime }, originTime + 7 * day + 60000), false);
for (const [code, name] of [["111","調査中"],["112","調査中"],["113","調査中"],["130","巨大地震注意"],["190","調査終了"]]) {
  assert.equal(parseSeismicAdvisory(report("南海トラフ地震臨時情報", code), { code: "VYSE50", url }).keyword, name);
}
assert.equal(parseSeismicAdvisory(report("南海トラフ地震関連解説情報", "200"), { code: "VYSE50", url }), null);
assert.equal(parseSeismicAdvisory(report("南海トラフ地震臨時情報", "120", "発表", "訓練"), { code: "VYSE50", url }), null);
const hokkaido = parseSeismicAdvisory(report("北海道・三陸沖後発地震注意情報", ""), { code: "VYSE60", url });
assert.equal(hokkaido.title, "北海道・三陸沖後発地震注意情報");
assert.equal(isRecentSeismicAdvisory(hokkaido, published + 6 * 86400000), true);
assert.equal(isRecentSeismicAdvisory(hokkaido, published + 7 * 86400000), false);
const cancelled = parseSeismicAdvisory(report("北海道・三陸沖後発地震注意情報", "", "取消"), { code: "VYSE60", url });
assert.equal(isRecentSeismicAdvisory(cancelled, published), false);
assert.equal(mergeSeismicAdvisories([cancelled], [{ ...hokkaido, published: published - 1 }])[0].cancelled, true);
assert.equal(mergeSeismicAdvisories([cancelled], [hokkaido])[0].cancelled, true);
assert.equal(isRecentSeismicAdvisory(mergeSeismicAdvisories([warning], [{ ...ended, published: published + 1 }])[0], published + 1), true);
const advisoryStyles = await readFile(new URL("../src/styles/21-seismic-advisories.css", import.meta.url), "utf8");
for (const level of ["warning", "ended"]) {
  assert.ok(advisoryStyles.includes(`html[data-theme="light"] .seismic-advisory-labels button[data-level="${level}"]`));
}
assert.match(advisoryStyles, /html\[data-theme="light"\] \.seismic-advisory-labels button\s*\{[^}]*background:[^}]*color:/u);
assert.match(advisoryStyles, /html\[data-theme="light"\] \.seismic-advisory-labels button\s*\{[^}]*background: #fff;[^}]*color: #000;/u);
console.log("Seismic advisory XML, publication windows, cancellation and light theme tests passed.");
