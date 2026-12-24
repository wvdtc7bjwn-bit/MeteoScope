import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createEarthquakeBulletinDisplay, formatEarthquakeBulletin } from "../src/earthquake/bulletinDisplay.js";
import { applyHypocenterUpdates, createRealtimeEarthquakeClient, normalizeP2pEarthquake, mergeRealtimeEarthquakes, reconcileEarthquakeSources, isConfirmedEarthquakeReport, isNewEarthquakeReport } from "../src/earthquake/realtimeEarthquake.js";
import * as format from "../src/earthquakeFormat.js";
import { escapeHtml } from "../src/utils/html.js";
import { createLocalEewTestEvent } from "../src/eew/localEewTest.js";
import { createEewWaveEventSelector } from "../src/eew/waveEvents.js";
import { prepareEarthquakeSimulation } from "../src/simulation/earthquakeSimulation.js";
import { summarizeEewAreaNames } from "../src/eew/eewSummaryAreas.js";
import { EEW_SUMMARY_AREA_GROUPS } from "../src/eew/eewSummaryAreaGroups.js";
import { renderLongPeriodSummary } from "../src/ui/longPeriodGroundMotion.js";
import { classifyEarthquakeTsunamiComment, getTsunamiLevelLabel } from "../src/tsunami.js";

const issued = Date.parse("2026-11-13T10:54:00+09:00");
const prompt = normalizeP2pEarthquake({ code: 551, id: "prompt", issue: { type: "ScalePrompt", time: "2026/11/13 10:54:00" }, earthquake: { time: "2026/11/13 10:52:00", maxScale: 30 } });
const destination = normalizeP2pEarthquake({ code: 551, id: "destination", issue: { type: "Destination", time: "2026/11/13 10:55:00" }, earthquake: { time: "2026/11/13 10:52:00", hypocenter: { name: "熊本県熊本地方", latitude: 32.8, longitude: 130.7, depth: 10, magnitude: 4 } } });
const xmlPrompt = { ...prompt, source: "xml", issueType: "", xmlCode: "VXSE51", reportPriority: 10 };
const xmlDestination = { ...destination, source: "xml", issueType: "", xmlCode: "VXSE52", reportPriority: 20 };
const detail = { ...destination, issueType: "ScaleAndDestination", maxIntensity: "3", reportTimeRaw: "2026-11-13T10:56:00+09:00" };
const xmlDetail = { ...detail, source: "xml", issueType: "", xmlCode: "VXSE53", reportPriority: 30 };

for (const reports of [[xmlDetail, detail], [detail, xmlDetail]]) {
  assert.equal(mergeRealtimeEarthquakes([reports[0]], [reports[1]])[0].source, "p2p",
    "同段階・同発表時刻ではP2Pを優先する");
}

for (const pair of [[xmlPrompt, destination], [destination, xmlPrompt]]) {
  const [result] = mergeRealtimeEarthquakes([pair[0]], [pair[1]]);
  assert.equal(result.hypocenterName, "熊本県熊本地方", "XML優先度10でP2P震源情報を巻き戻さない");
  assert.equal(result.issueType, "Destination");
  assert.equal(result.xmlCode, "", "旧XMLの種別をP2P新報へ混入しない");
  assert.equal(result.maxIntensity, "3", "震度速報の区域震度を維持");
  assert.equal(result.depth, 10);
}
const updated = { ...destination, hypocenterName: "熊本県阿蘇地方", reportTimeRaw: "2026-11-13T10:55:10+09:00" };
assert.equal(mergeRealtimeEarthquakes([xmlDestination], [updated])[0].hypocenterName, updated.hypocenterName, "同種別では新しい発表時刻を優先");
assert.equal(mergeRealtimeEarthquakes([destination], [{ ...xmlDetail, hypocenterName: "震源調査中" }])[0].hypocenterName, destination.hypocenterName, "欠損した震源名で既知値を失わない");
assert.equal(isConfirmedEarthquakeReport(prompt), false);
assert.equal(isConfirmedEarthquakeReport(destination), false);
assert.equal(isConfirmedEarthquakeReport(detail), true);
assert.equal(isConfirmedEarthquakeReport(xmlDetail), true);

const waveEvent = {
  eventId: "eew-1", coordinates: destination.coordinates, originTime: detail.eventTimeRaw,
  announcedTime: new Date(issued - 110_000).toISOString(), canRenderWaves: true, isFinal: true
};
for (const report of [detail, { ...xmlDetail, eventId: waveEvent.eventId }]) {
  const selectWaves = createEewWaveEventSelector();
  assert.equal(selectWaves([], [waveEvent], [prompt, destination], issued)[0].waveOnly, true, "速報の表示期限後も波面を継続");
  assert.deepEqual(selectWaves([], [waveEvent], [report], issued), [], "確定震度で同じ地震の波面を終了");
  const revised = { ...waveEvent, serial: 7 };
  assert.equal(selectWaves([revised], [revised], [], issued)[0].canRenderWaves, false, "後続のEEWで再開しない");
}
const selectWaves = createEewWaveEventSelector();
const otherEvent = { ...waveEvent, eventId: "eew-2", coordinates: [141, 39] };
const unaffected = selectWaves([], [waveEvent, otherEvent], [detail], issued);
assert.deepEqual(unaffected.map(event => event.eventId), [otherEvent.eventId], "別地震の波面は継続");
assert.equal(selectWaves([], [otherEvent], [{ ...detail, eventId: otherEvent.eventId, maxIntensity: "不明" }], issued).length, 1);
assert.equal(selectWaves([], [{ ...otherEvent, isCancel: true }], [], issued).length, 0);
assert.equal(selectWaves([], [otherEvent], [], issued + 10 * 60_000).length, 0, "起動時に古い速報を再描画しない");
const ambiguous = createEewWaveEventSelector();
const nearbyEvent = { ...waveEvent, eventId: "eew-3", coordinates: [130.71, 32.8] };
assert.equal(ambiguous([], [waveEvent, nearbyEvent], [detail], issued).length, 2, "識別できない近接地震の波面を誤って止めない");
const roundedEvent = {
  eventId: "20261205012544", originTime: "2026-12-05T01:25:35+09:00",
  announcedTime: "2026-12-05T01:26:26+09:00", coordinates: [140.6, 36.5],
  hypocenter: "茨城県北部", canRenderWaves: true, isFinal: true
};
const roundedReport = normalizeP2pEarthquake({
  code: 551, id: "confirmed", issue: { type: "DetailScale", time: "2026/12/05 01:28:50" },
  earthquake: { time: "2026/12/05 01:25:00", maxScale: 20,
    hypocenter: { name: "茨城県北部", latitude: 36.5, longitude: 140.6, depth: 60, magnitude: 3.7 } }
});
const confirmedAt = Date.parse(roundedReport.reportTimeRaw);
assert.equal(createEewWaveEventSelector()([], [roundedEvent], [roundedReport], confirmedAt).length, 0,
  "分単位の確定震度で秒付きEEWの波面を終了");
assert.equal(createEewWaveEventSelector()([], [roundedEvent], [{ ...roundedReport, coordinates: [140, 36.5], hypocenterName: "栃木県南部" }], confirmedAt).length, 1,
  "同じ分でも震源が離れた別地震は終了させない");
assert.equal(isNewEarthquakeReport(xmlPrompt, [destination]), false);
assert.equal(isNewEarthquakeReport(destination, [destination]), false);
assert.equal(isNewEarthquakeReport(updated, [destination]), true);

const connected = { status: "connected" };
const xmlOnly = reconcileEarthquakeSources([xmlPrompt, xmlDestination], [], [], connected);
assert.equal(xmlOnly.length, 1, "P2P接続中もXMLのみの速報と震源情報を取り込む");
assert.equal(xmlOnly[0].xmlCode, "VXSE52", "XMLの続報を優先する");
assert.equal(reconcileEarthquakeSources([xmlPrompt], [destination], [], connected)[0].hypocenterName,
  destination.hypocenterName, "XML速報で受信済みの震源情報を巻き戻さない");
assert.equal(reconcileEarthquakeSources([xmlDetail], [], [destination], connected)[0].xmlCode, "VXSE53");
for (const status of ["error", "disconnected", "connecting", "stopped"]) {
  assert.equal(reconcileEarthquakeSources([xmlPrompt], [], [], { status })[0].xmlCode, "VXSE51");
  assert.equal(reconcileEarthquakeSources([xmlDestination], [prompt], [], { status })[0].hypocenterName, destination.hypocenterName);
  assert.equal(reconcileEarthquakeSources([xmlPrompt], [destination], [], { status })[0].hypocenterName, destination.hypocenterName, "障害中も旧報に巻き戻さない");
}
const previousEvent = { ...xmlDetail, eventKey: "older", eventTimeRaw: "2026-11-12T01:00:00+09:00" };
assert.equal(reconcileEarthquakeSources([previousEvent, xmlPrompt], [destination], [destination], connected).length, 2, "既往地震の一覧を維持");

let now = issued;
let nextTimer = 0;
const changes = [];
const timers = new Map();
const controller = createEarthquakeBulletinDisplay({ now: () => now,
  setTimer: (callback, delay) => { const id = ++nextTimer; timers.set(id, { callback, at: now + delay }); return id; },
  clearTimer: id => timers.delete(id), onChange: (report, visible, tickerVisible) => changes.push({ report, visible, tickerVisible }) });
function advance(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.callback(); } }
assert.equal(controller.accept(prompt), false, "No active EEW");
assert.equal(controller.accept(prompt, [], { activeEew: true }), true);
const first = controller.get();
assert.equal(controller.isMapVisible(first), true);
advance(9999);
assert.equal(controller.accept(prompt, [prompt], { activeEew: true }), false);
advance(1);
assert.equal(controller.isMapVisible(first), false);
assert.equal(controller.get(), first, "Ticker remains after map expiry");
assert.equal(changes.at(-1).visible, false);
assert.equal(changes.at(-1).tickerVisible, true, "速報のテロップは続報まで表示");
now = issued + 60_000;
assert.equal(controller.accept(destination, [prompt]), true, "Same event updates after EEW ends");
assert.equal(controller.get().maxIntensity, "3");
now = issued + 120000;
assert.equal(controller.accept(detail, [destination], { activeEew: true }), true);
const second = controller.get();
assert.equal(controller.isMapVisible(second), true);
assert.equal(changes.at(-1).tickerVisible, false, "確定震度でテロップを消す");
advance(10000);
assert.equal(controller.isMapVisible(second), false);
assert.equal(controller.get(), second);
assert.equal(changes.at(-1).tickerVisible, false, "地図の表示終了後もテロップを再表示しない");
assert.equal(controller.accept(prompt, [detail], { activeEew: true }), false);
now = issued + 300000;
assert.equal(controller.accept(prompt, [], { activeEew: true }), false);
now = issued - 31000;
assert.equal(controller.accept(prompt, [], { activeEew: true }), false);
now = issued;
assert.equal(controller.accept({ ...prompt, reportTimeRaw: "invalid" }, [], { activeEew: true }), false);
controller.clear();
assert.equal(controller.get(), null);
assert.equal(timers.size, 0);
now = issued;
assert.equal(controller.accept(prompt, [], { activeEew: true }), true);
const pendingBulletin = controller.get();
now = issued + 300_000;
assert.equal(controller.accept(xmlDetail, [pendingBulletin]), true, "遅れて届いた同一地震の確定震度でもテロップを終了");
assert.equal(changes.at(-1).tickerVisible, false);
controller.clear();
const bulletinText = formatEarthquakeBulletin({ ...detail, intensityAreas: [
  { areaName: "Area A", intensity: "5-" }, { areaName: "Area B", intensity: "4" },
  { areaName: "Area C", intensity: "4" }, { areaName: "Area B", intensity: "4" }
] });
assert.match(bulletinText.message, /Area A/);
assert.match(bulletinText.message, /Area B、Area C/);
assert.match(bulletinText.message, /M4.0/);

assert.equal(format.getEarthquakeUnknownText(prompt), "調査中");
assert.equal(format.getEarthquakeUnknownText(detail), "調査中");
assert.equal(format.formatEarthquakeHypocenterText({ hypocenterName: "不明" }), "調査中");
assert.equal(format.formatEarthquakeDepthText(0), "ごく浅い");

// 実際の要約テンプレートを実行して文字と値を検査する。
const panelSource = readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const summarySource = panelSource.slice(panelSource.indexOf("function buildEarthquakeMobileContextMarkup("), panelSource.indexOf("function getTyphoonClassificationItems("));
const metricSource = panelSource.slice(panelSource.indexOf("function renderExpandedEarthquakeSummary("), panelSource.indexOf("function getCurrentTsunamiState("));
const tsunamiSource = panelSource.slice(panelSource.indexOf("function buildMobileTsunamiStatusMarkup("), panelSource.indexOf("function formatEarthquakeEventTime("));
const loadingSource = panelSource.slice(panelSource.indexOf("function buildMobileDockLoadingStatus("), panelSource.indexOf("function getActiveTyphoonSelection("));
let displayLanguage = "ja";
const ctx = vm.createContext({ ...format, summarizeEewAreaNames, renderLongPeriodSummary, escapeHtml, Number, localizeText: (s) => s, getCurrentLanguage: () => displayLanguage,
  getEarthquakeIntensityColor: () => "#ffff00", getEarthquakeIntensityTextClass: () => "intensity-dark",
  formatMobileEarthquakeTime: (s) => s, buildEarthquakeMobileViewSwitch: () => "", buildRecentEarthquakeScopeToggle: () => "",
  classifyEarthquakeTsunamiComment, getTsunamiLevelLabel, buildMobileEarthquakeSummaryCarousel: (data) => data.primaryMarkup });
vm.runInContext(metricSource + tsunamiSource + summarySource + loadingSource, ctx);
const renderEmptyRecent = (status) => ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, status);
assert.match(renderEmptyRecent(undefined), /role="status"[^]*地震情報を読み込み中/);
assert.doesNotMatch(renderEmptyRecent("loading"), /直近の地震情報はありません|取得できませんでした/);
assert.match(renderEmptyRecent("ok"), /role="status">直近の地震情報はありません。/);
assert.match(renderEmptyRecent("error"), /role="alert">地震情報を取得できませんでした。/);
assert.doesNotMatch(renderEmptyRecent("loading"), /EEW受信を再接続中/);
const markup = ctx.buildEarthquakeMobileContextMarkup(prompt, null, "none", null, "ok", null, []);
assert.equal(formatEarthquakeBulletin(prompt).title, "震度速報");
assert.match(markup, /調査中/);
assert.doesNotMatch(markup, /不明|M0\.0/);
const incomplete = {
  ...detail, maxIntensityShort: null, maxIntensityLabel: null, magnitude: 7.5, depth: null,
  tsunamiComment: "震源の近傍で津波発生の可能性があります。\n日本への津波の有無については現在調査中です。"
};
const incompleteMarkup = ctx.buildEarthquakeMobileContextMarkup(incomplete);
assert.match(incompleteMarkup, /is-under-investigation">\s*<small>最大震度<\/small>\s*<span>調査中<\/span>/u);
assert.match(incompleteMarkup, /mobile-dock-earthquake-fact-value">7\.5<[^]*?title="深さ調査中">[^]*?調査中<[^]*?level-unknown">調査中</u);
const noTsunamiComment = { ...incomplete, tsunamiComment: "" };
const missingFacts = { ...incomplete, hypocenterName: null, magnitude: null, depth: null, tsunamiComment: "" };
const missingFactsMarkup = ctx.buildEarthquakeMobileContextMarkup(missingFacts);
assert.match(missingFactsMarkup, /<strong title="調査中">調査中<\/strong>/u);
assert.match(missingFactsMarkup, /mobile-dock-earthquake-fact-label">規模<\/span>\s*<strong class="mobile-dock-earthquake-fact-value">調査中<\/strong>/u);
assert.match(missingFactsMarkup, /mobile-dock-earthquake-depth-label">深さ<\/span>\s*<strong class="mobile-dock-earthquake-depth-value">調査中<\/strong>/u);
assert.match(missingFactsMarkup, /level-unknown">調査中</u);
assert.match(ctx.buildEarthquakeMobileContextMarkup(noTsunamiComment), /level-unknown">調査中</u);
assert.match(ctx.buildEarthquakeMobileContextMarkup(noTsunamiComment, null, "unavailable"), /level-unavailable">津波情報を確認できません</u);
assert.match(ctx.buildEarthquakeMobileContextMarkup(incomplete, null, "unavailable"), /level-unknown">調査中</u);
assert.match(ctx.buildEarthquakeMobileContextMarkup({ ...incomplete, tsunamiComment: "津波の心配はありません" }), /level-none">津波の心配なし</u);
assert.match(ctx.buildEarthquakeMobileContextMarkup({ ...incomplete, tsunamiComment: "津波警報等発表中" }), /is-summary-badge level-warning">津波警報</u);
const renderDetailBadge = earthquake => ctx.renderExpandedEarthquakeSummary({
  earthquake, intensityColor: "#4b5563", intensityTextClass: "is-bright-text",
  magnitude: "M7.5", depthText: "調査中", displayTime: "2026/11/13 10:52頃",
  tsunamiState: ctx.getEarthquakeTsunamiState(earthquake)
});
assert.match(renderDetailBadge(incomplete), /class="is-under-investigation"[^>]*>\s*<small>最大震度<\/small>\s*<span>調査中<\/span>/u);
assert.match(renderDetailBadge(incomplete), /<strong title="深さ調査中">\s*<small>深さ<\/small>\s*<span>調査中<\/span>\s*<\/strong>/u);
assert.match(renderDetailBadge(incomplete), /earthquake-detail-tsunami level-unknown">\s*<small>津波<\/small>\s*<span>調査中<\/span>/u);
assert.doesNotMatch(renderDetailBadge({ ...incomplete, maxIntensityShort: "3" }), /is-under-investigation/u);
const distant = {
  ...incomplete, title: "遠地地震に関する情報", reportTitle: "震源・震度に関する情報", source: "xml", xmlCode: "VXSE53",
  hypocenterName: "アリューシャン列島", maxIntensity: null, issueType: ""
};
assert.equal(format.isDistantEarthquakeReport(distant), true);
assert.equal(format.isDistantEarthquakeReport({ issueType: "Foreign" }), true);
assert.equal(format.isDistantEarthquakeReport({ ...distant, title: "震源・震度に関する情報" }), false);
for (const distantMarkup of [ctx.buildEarthquakeMobileContextMarkup(distant), renderDetailBadge(distant)]) {
  assert.match(distantMarkup, /is-distant-earthquake"[^>]*>\s*<span>遠地<\/span>/u);
  assert.match(distantMarkup, /title="深さ調査中">[^]*?調査中/u);
  assert.doesNotMatch(distantMarkup, /最大震度/u);
}
assert.match(renderDetailBadge({ ...distant, maxIntensity: "1", maxIntensityShort: "1" }), /<small>最大震度<\/small>\s*<span>1<\/span>/u);
const distantFollowup = { ...distant, title: "震源・震度に関する情報", reportTimeRaw: "2026-11-13T10:57:00+09:00" };
assert.equal(format.isDistantEarthquakeReport(mergeRealtimeEarthquakes([distant], [distantFollowup])[0]), true);
displayLanguage = "en";
assert.match(ctx.buildEarthquakeMobileContextMarkup(incomplete), />Pending</);
assert.match(renderDetailBadge(incomplete), />Pending</);
displayLanguage = "ja";
const knownMarkup = ctx.buildEarthquakeMobileContextMarkup(destination);
assert.match(knownMarkup, /熊本県熊本地方/);
assert.match(knownMarkup, /mobile-dock-earthquake-fact-value">4\.0<[^]*?mobile-dock-earthquake-depth-value">10[^]*?mobile-dock-earthquake-depth-unit">km/u);
assert.doesNotMatch(knownMarkup, /EEW受信を再接続中/);
const activeEewMarkup = ctx.buildEarthquakeMobileContextMarkup(destination, null, "none", null, "ok", {
  hypocenter: "茨城県北部", magnitude: 4.6, depth: 30, maxIntensity: "3"
});
assert.match(activeEewMarkup, /緊急地震速報[^]*茨城県北部/);
assert.doesNotMatch(activeEewMarkup, /熊本県熊本地方/, "An active EEW continues to use its own summary");
const longPeriodMarkup = ctx.buildEarthquakeMobileContextMarkup({ ...destination, longPeriod: { maxClass: 3, status: "issued" } });
assert.match(longPeriodMarkup, /mobile-dock-earthquake-depth-value">10[^]*?mobile-dock-earthquake-depth-unit">km[^]*?>最大階級3</);
assert.doesNotMatch(ctx.buildEarthquakeMobileContextMarkup({ ...destination, longPeriod: { maxClass: 0 } }), /最大階級/);
const waitingMarkup = ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", { isSimulation: true, simulationMagnitudeBasis: "Mw", waitingForDetection: true, hypocenter: "東京都２３区", magnitude: null, depth: null, maxIntensity: null });
assert.match(waitingMarkup, /mobile-dock-earthquake-intensity[^]*?<span>—<\/span>/u, "the simulation intensity is pending before the first bulletin");
assert.match(waitingMarkup, /mobile-dock-eew-headline[^]*?<strong>—<\/strong>/u, "the simulation hypocenter is pending before the first bulletin");
assert.match(waitingMarkup, /mobile-dock-eew-fact-label">M<\/small>\s*<strong class="mobile-dock-eew-fact-value">—<\/strong>/u);
assert.match(waitingMarkup, /mobile-dock-eew-fact-label">深さ<\/small>\s*<strong class="mobile-dock-eew-fact-value">—<\/strong>/u);
assert.doesNotMatch(waitingMarkup, /M調査中|深さ調査中|東京都２３区|>\?</);
const firstReportMarkup = ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", { isSimulation: true, simulationMagnitudeBasis: "Mw", serial: 1, hypocenter: "東京都２３区", magnitude: 4.6, depth: 30, maxIntensity: "3" });
assert.match(firstReportMarkup, /mobile-dock-eew-fact-label">M<\/small>\s*<strong class="mobile-dock-eew-fact-value">4\.6<\/strong>/u);
assert.match(firstReportMarkup, /mobile-dock-eew-fact-label">深さ<\/small>\s*<strong class="mobile-dock-eew-fact-value">30<\/strong>/u);
assert.match(firstReportMarkup, /東京都２３区/);
const onePointMarkup = ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", createLocalEewTestEvent("one-point"));
assert.match(onePointMarkup, /1地点の観測データによる速報/);
assert.match(onePointMarkup, /mobile-dock-eew-fact-value">5\.8<\/strong>/u);
assert.match(onePointMarkup, /深さ40km/);
assert.doesNotMatch(onePointMarkup, /M仮定値|深さ仮定値/);
const assumedMarkup = ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", createLocalEewTestEvent("assumption"));
assert.match(assumedMarkup, /M<\/small>\s*<strong class="mobile-dock-eew-fact-value">—<\/strong>/u);

const levelMarkup = ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", createLocalEewTestEvent("level"));
assert.match(levelMarkup, /mobile-dock-eew-fact-label">M<\/small>\s*<strong class="mobile-dock-eew-fact-value">—<\/strong>/u);
assert.match(levelMarkup, /mobile-dock-eew-fact-label">深さ<\/small>\s*<strong class="mobile-dock-eew-fact-value">10<\/strong>/u);
assert.doesNotMatch(levelMarkup, /M0\.0|M仮定値|深さ仮定値/, "CodeType level-method compatibility values are not measured source parameters");

const renderEew = event => ctx.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", event);
const fullShikokuAreas = EEW_SUMMARY_AREA_GROUPS.find(group => group.name === "四国地方").areas.map(([code,name]) => ({code,name,from:"4"}));
for (const isSimulation of [false, true]) {
  assert.doesNotMatch(renderEew({isSimulation,warnAreas:fullShikokuAreas}), /対象 四国地方/, "the compact summary omits the target-area list");
  assert.doesNotMatch(renderEew({isSimulation,warnAreas:fullShikokuAreas.slice(1)}), /対象 四国地方/);
  const allAreas = EEW_SUMMARY_AREA_GROUPS.flatMap(group => group.areas.map(([code,name]) => ({code,name})));
  const nationwide = renderEew({isSimulation,warnAreas:allAreas});
  assert.doesNotMatch(nationwide, /対象 北海道・東北地方/, "the compact summary omits the target-area list");
}
const simulation = await prepareEarthquakeSimulation({ magnitude: 6.9, groundCorrection: "none" }, {
  "0001": { longitude: 139.77, latitude: 35.69 }, "0002": { longitude: 139.8, latitude: 35.7 }
}, { yieldTask: async () => {} });
for (const time of [0, 5, 40, simulation.duration, 5]) {
  const event = simulation.frame(time).event, summary = renderEew(event);
  if (event.waitingForDetection) assert.doesNotMatch(summary, /Mw\d|M\d/);
  else if (Number.isFinite(event.magnitude)) {
    assert.match(summary, new RegExp(`mobile-dock-eew-fact-value">${event.magnitude.toFixed(1).replace(".", "\\.")}<`));
    assert.doesNotMatch(summary, />Mw\d/);
  }
}
assert.match(renderEew(simulation.frame(simulation.duration).event), /mobile-dock-eew-fact-value">6\.9</);
const convertedSummary = renderEew({isSimulation:true,simulationMagnitudeBasis:"Mw",magnitude:7,depth:10,
  simulationMagnitudeDisplay:{value:7.6,scale:"M",converted:true}});
assert.match(convertedSummary, /mobile-dock-eew-fact-value">7\.6</);
assert.match(convertedSummary, /換算参考値/);
assert.match(convertedSummary, /Mw7\.0/);
assert.doesNotMatch(convertedSummary,/mobile-dock-eew-supporting/,"magnitude explanations are not an extra visible summary row");
displayLanguage = "en";
assert.match(renderEew({isSimulation:true,simulationMagnitudeBasis:"Mw",magnitude:7,simulationMagnitudeDisplay:{value:7.6,scale:"M",converted:true}}),/converted reference; source Mw7\.0/);
displayLanguage = "ja";
const feedWithSimulationMetadata = renderEew({...createLocalEewTestEvent("one-point"),
  simulationMagnitudeDisplay:{value:7.6,scale:"M",converted:true}});
assert.match(feedWithSimulationMetadata,/mobile-dock-eew-fact-value">5\.8</);assert.doesNotMatch(feedWithSimulationMetadata,/M7\.6|換算参考値/);
const missingSimulationMagnitude = renderEew({ isSimulation: true, simulationMagnitudeBasis: "Mw", magnitude: null });
assert.match(missingSimulationMagnitude, /mobile-dock-eew-fact-label">M<\/small>\s*<strong class="mobile-dock-eew-fact-value">—<\/strong>/u);
assert.match(renderEew({isSimulation:true,simulationMagnitudeBasis:"Mw",magnitude:9,
  simulationMagnitudeDisplay:{value:9,scale:"Mw",converted:false}}), /mobile-dock-eew-fact-value">9\.0</);
const compactSimulationSummary=renderEew({isSimulation:true,simulationMagnitudeBasis:"Mw",hypocenter:"四国沖",magnitude:6.8,depth:30,
  simulationMagnitudeDisplay:{value:6.8,scale:"Mw",converted:false}});
assert.match(compactSimulationSummary,/四国沖/);
assert.match(compactSimulationSummary,/title="M6\.8（Mw6\.8の値・Mjへの換算なし）"/,"magnitude provenance remains available in the tooltip");
assert.doesNotMatch(compactSimulationSummary,/M表記の数値はMw|Mは換算参考値|mobile-dock-eew-supporting/,"remove only the visible magnitude explanation");
assert.doesNotMatch(renderEew({isSimulation:true,uncertaintyLabel:"深発近似（学習用）",warnAreas:[{name:"試験地域"}]}),/対象 試験地域/,"the compact summary omits the target-area list");
for (const event of [createLocalEewTestEvent("one-point"), createLocalEewTestEvent("assumption"), createLocalEewTestEvent("level")]) {
  assert.doesNotMatch(renderEew(event), /Mw/ , "live/test feed labels must not be inferred to use Mw");
}

// 実アプリの受信ハンドラーも、速報ではXMLを追加取得せず、EEW地図を維持する。
const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
const waveAppSource = app.slice(app.indexOf("  function syncEewWaveAnimation("), app.indexOf("  async function handleRealtimeEarthquakeUpdate("));
let waveInRange = true;
let pendingWaveFrame;
let wavePanelUpdates = 0;
const waveCtx = vm.createContext({
  eewWaveAnimationGeneration: 0, eewWaveTimer: 0, eewWavesInRange: false, eewWaveEventIds: new Set(), selectedEewEventId: "previous", continuedEewWaves: [],
  stopEewWaveAnimation() {}, requestEewWaveFrame(frame) { pendingWaveFrame = frame; return 1; },
  getDisplayedEewEvents: () => [], weatherMap: { setEmergencyEarthquakeWarnings(events, onWaveInRange) {
    if (waveInRange) events.forEach(onWaveInRange);
    return waveInRange && events.length > 0;
  } },
  eewXmlReports: [], realtimeEarthquakeState: { earthquakes: [] }, eewState: { recentEvents: [roundedEvent] },
  selectEewWaveEvents: (...args) => waveSelector(...args, confirmedAt),
  simulationEewEvent: null, localEewTestEvent: null,
  activeTab: "earthquake", earthquakeContentMode: "earthquake", earthquakeView: "history", earthquakeSummaryPage: "tsunami",
  TABS: [{ id: "earthquake" }], latestDataByTab: {}, document: {}, window: {},
  showMobileEarthquakeSummaryPage() {}, updateCurrentView() { wavePanelUpdates++; }
});
const waveSelector = createEewWaveEventSelector();
vm.runInContext(waveAppSource, waveCtx);
waveCtx.syncEewWaveAnimation();
assert.equal(waveCtx.getEewSummaryEvents()[0]?.eventId, roundedEvent.eventId, "最終報の表示期限後も描画中の波に対応する要約を表示");
assert.equal(waveCtx.selectedEewEventId, roundedEvent.eventId, "旧地震の選択から描画中の波の震源へ切り替える");
assert.equal(waveCtx.earthquakeSummaryPage, "earthquake");
assert.equal(wavePanelUpdates, 1);
waveInRange = false;
pendingWaveFrame(100);
assert.equal(waveCtx.getEewSummaryEvents().length, 0, "波が範囲外になれば要約も終了");
assert.equal(wavePanelUpdates, 2);
waveInRange = true;
waveCtx.syncEewWaveAnimation(roundedReport);
assert.equal(waveCtx.getEewSummaryEvents().length, 0, "確定震度で要約と波の継続を終了");

// 走時表の初回読み込み中に波がまだ描けなくても、読み込み後に再開する。
let tablePending = true;
waveCtx.weatherMap.isEewWaveCalculationPending = () => tablePending;
waveCtx.selectEewWaveEvents = () => [{ ...roundedEvent, waveOnly: true }];
waveInRange = false;
waveCtx.syncEewWaveAnimation();
assert.equal(waveCtx.eewWavesInRange, false);
tablePending = false;
waveInRange = true;
pendingWaveFrame(200);
assert.equal(waveCtx.eewWavesInRange, true, "走時表の準備後に描画を再開");

const handler = app.slice(app.indexOf("  async function handleRealtimeEarthquakeUpdate("), app.indexOf("  function followLatestEarthquakeUpdate("));
let xmlRequests = 0;
let waveUpdates = 0;
let panelUpdates = 0;
const eewEvents = [{ eventId: "eew-A", canRenderWaves: true }];
const calls = [];
const appCtx = vm.createContext({ realtimeEarthquakeUpdateId: 0, realtimeEarthquakeState: { connection: connected },
  simulationEewEvent: null,
  earthquakeAutoTab: { accept: () => false },
  latestDataByTab: { earthquake: { earthquakes: [] } }, activeEarthquakeId: "", activeTab: "earthquake", earthquakeContentMode: "earthquake",
  TABS: [{ id: "earthquake" }], recordDiagnostic() {}, getDisplayedEewEvents: () => eewEvents,
  earthquakeBulletin: { accept: (report) => { calls.push(report.issueType); return true; } }, refreshActivePanel() { panelUpdates++; },
  isNewEarthquakeReport, isConfirmedEarthquakeReport, refreshEarthquakeTabData() { xmlRequests++; return Promise.resolve(); },
  mergeEarthquakeRealtimeData: async (data, items) => ({ ...data, earthquakes: mergeRealtimeEarthquakes(data.earthquakes, items) }),
  followLatestEarthquakeUpdate() {}, syncEewWaveAnimation() { waveUpdates++; }, updateCurrentView() { panelUpdates++; } });
vm.runInContext(handler, appCtx);
for (const item of [prompt, destination, detail]) await appCtx.handleRealtimeEarthquakeUpdate({ earthquakes: [item], incoming: item, connection: connected });
assert.deepEqual(calls, ["ScalePrompt", "Destination", "ScaleAndDestination"]);
assert.equal(xmlRequests, 1, "確定震度だけXML照合を要求");
assert.equal(waveUpdates, 3);
assert.equal(eewEvents.length, 1, "要約切替でEEW状態を消さない");
await appCtx.handleRealtimeEarthquakeUpdate({ earthquakes: [detail], connection: { status: "disconnected" } });
assert.equal(xmlRequests, 2, "P2P切断時にXMLへ即時フォールバック");
assert.ok(panelUpdates > 0);

// XMLの地図準備中に続報を受けた競合も実際の統合関数で再現する。
const mergeSource = app.slice(app.indexOf("  async function mergeEarthquakeRealtimeData("), app.indexOf("  function syncEewConnectionIndicator("));
let releaseMap;
let mapCalls = 0;
const mergeCtx = vm.createContext({ latestDataByTab: { earthquake: { earthquakes: [prompt] } },
  applyHypocenterUpdates,
  wolfxEarthquakeClient: null,
  mergeTsunamiSourceData: async () => ({}),
  simulationEewEvent: null,
  realtimeEarthquakeUpdateId: 1, realtimeEarthquakeState: { earthquakes: [prompt], connection: connected },
  mergeRealtimeEarthquakes, reconcileEarthquakeSources, isNewEarthquakeReport,
  eewXmlReports: [], syncEewWaveAnimation() {},
  getDisplayedEewEvents: () => [], earthquakeBulletin: { get: () => null },
  attachEarthquakeMapDataList: async (items) => { if (mapCalls++ === 0) await new Promise((resolve) => { releaseMap = resolve; }); return items; } });
vm.runInContext(mergeSource, mergeCtx);
const pendingXml = mergeCtx.mergeEarthquakeRealtimeData({ earthquakes: [xmlPrompt] }, undefined, { fromXml: true });
mergeCtx.realtimeEarthquakeState.earthquakes = [destination];
mergeCtx.realtimeEarthquakeUpdateId++;
mergeCtx.latestDataByTab.earthquake = { earthquakes: [destination] };
releaseMap();
const raceResult = await pendingXml;
assert.equal(raceResult.earthquakes[0].hypocenterName, destination.hypocenterName, "非同期XML結果でP2P続報を上書きしない");
assert.equal(raceResult.earthquakes[0].magnitude, "4.0");
assert.equal(mapCalls, 2, "変更があった場合だけ再統合する");

mapCalls = 0;
mergeCtx.realtimeEarthquakeState.earthquakes = [];
mergeCtx.latestDataByTab.earthquake = { earthquakes: [], tsunamiStatus: "none" };
const pendingRealtime = mergeCtx.mergeEarthquakeRealtimeData(mergeCtx.latestDataByTab.earthquake, []);
mergeCtx.latestDataByTab.earthquake = { earthquakes: [], tsunamiStatus: "none", earthquakeFeedStatus: "ok" };
releaseMap();
assert.equal((await pendingRealtime).earthquakeFeedStatus, "ok", "リアルタイム更新がXMLの取得完了を巻き戻さない");

await appCtx.handleRealtimeEarthquakeUpdate({ earthquakes: [detail], connection: connected });
await appCtx.handleRealtimeEarthquakeUpdate({ earthquakes: [detail], connection: { status: "stopped" } });
assert.equal(xmlRequests, 2, "ページ非表示で意図的に停止したときはXMLを追加取得しない");
assert.match(app, /function getDisplayedEewEvents\(\) \{[^}]*return localEewTestEvents\.length \? localEewTestEvents : localEewTestEvent \? \[localEewTestEvent\] : eewState\.activeEvents;/, "同時EEWテストの全速報を地図へ渡す");

// onerrorを伴わない正常closeでもconnectedのまま残さない。
class Socket { static sockets = []; constructor() { Socket.sockets.push(this); } close() {} }
const statuses = [];
const client = createRealtimeEarthquakeClient({ WebSocketImpl: Socket, fetchImpl: async () => ({ ok: true, json: async () => [] }), onStatus: (s) => statuses.push(s.status) });
client.start();
const socket = Socket.sockets[0];
socket.onopen();
socket.onclose();
assert.equal(client.getSnapshot().connection.status, "disconnected");
client.stop();
assert.ok(statuses.includes("disconnected"));
console.log("Earthquake realtime pipeline: source order, fallback, 10-second summary, UI labels and connection tests passed.");
