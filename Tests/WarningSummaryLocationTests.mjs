import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { KIKIKURU_LAYER_OPTIONS, KIKIKURU_LEVELS } from "../src/config.js";
import { escapeHtml } from "../src/utils/html.js";

const source = readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const detailRoot = { hidden: true, innerHTML: "", className: "" };
const context = vm.createContext({
  escapeHtml, localizeWarningDisplayText: value => value,
  localizeWarningDataText: value => value, localizeText: value => value, formatWarningTime: value => value,
  document: { getElementById: () => detailRoot },
  getCurrentLanguage: () => "ja", KIKIKURU_LAYER_OPTIONS,
  buildMobileDockLoadingStatus: text => `<div class="mobile-dock-loading-status">${text}</div>`,
  normalizeCoordinatePair: value => value,
  animateWarningDetailContent: () => {},
  activeRiverFloodReportsById: null, activeWarningAreasByCode: null, activeWarningDetailsLoaded: false
});
vm.runInContext(source.slice(source.indexOf("function buildWarningMobileContextMarkup("), source.indexOf("function getDistanceToRiverGeometryKm(")), context);
vm.runInContext(source.slice(source.indexOf("function getRiverForecastDisplayName("), source.indexOf("function buildRadarMobileContextMarkup(")), context);
vm.runInContext(source.slice(source.indexOf("function buildCurrentKikikuruBadgeMarkup("), source.indexOf("function buildWarningBadgesMarkup(")), context);
vm.runInContext(source.slice(source.indexOf("function renderCurrentLocationCard("), source.indexOf("function setWarningSocialSharePayload(")), context);
vm.runInContext(source.slice(source.indexOf("function renderRiverFloodDetails("), source.indexOf("function renderEarlyWarningDetails(")), context);
vm.runInContext(source.slice(source.indexOf("function buildDescription("), source.indexOf("\nfunction ", source.indexOf("function buildDescription("))), context);
const ready = { status: "found", areaCode: "12345", areaName: "テスト地域", geographyStatus: "ready" };
function render(currentLocation, { warningView = "status", activeKikikuruLayer = "inund", warnings = [], dataStatus = "ok", data = {} } = {}) {
  const state = {
    currentLocation: currentLocation && { warnings, earlyWarnings: warnings, ...currentLocation },
    status: dataStatus,
    data: { activeAreas: [], earlyDetailsLoaded: true, ...data }
  };
  const status = context.buildWarningStatusPresentation(state, warningView, activeKikikuruLayer);
  const summary = context.buildWarningMobileContextMarkup(warningView, activeKikikuruLayer, status);
  context.renderCurrentLocationCard(status);
  assert.equal(detailRoot.hidden, false);
  assert.ok(summary.includes(status.markup) && detailRoot.innerHTML.includes(status.markup));
  return summary;
}
for (const info of [undefined, { status: "idle" }, { status: "error" }, { status: "denied" }]) {
  for (const warningView of ["status", "early"]) {
    const html = render(info, { warningView, warnings: [{ label: "古い警報" }] });
    assert.match(html, /現在地未取得/);
    assert.doesNotMatch(html, /発表なし|古い警報/);
  }
}
assert.match(render({ status: "loading" }), /mobile-dock-loading-status[^]*現在地取得中/);
assert.match(render({ status: "loading" }), /aria-busy="true"/);
assert.match(render({ status: "found", geographyStatus: "loading" }), /mobile-dock-loading-status[^]*地域情報を取得中/);
assert.match(render({ status: "found", geographyStatus: "unavailable" }), /地域情報を取得できません/);
assert.match(render({ status: "found", geographyStatus: "ready" }), /地域情報を取得できません/);
assert.match(render(ready), /発表なし/);
assert.match(render(ready, { warnings: [{ label: "大雨警報", level: "warning" }] }), /大雨警報/);
assert.doesNotMatch(render(ready, { warnings: [{ label: "大雨警報", level: "warning" }] }), /発表なし/);
for (const options of [{ dataStatus: "error" }, { data: { activeAreas: undefined } }]) {
  const html = render(ready, options);
  assert.match(html, /取得失敗/);
  assert.doesNotMatch(html, /発表なし/);
}
assert.match(render(ready, { dataStatus: "loading" }), /警報・注意報を読み込み中/);
assert.doesNotMatch(render(undefined, { dataStatus: "loading" }), /警報・注意報を読み込み中/);
assert.match(render(ready, { warningView: "early" }), /発表なし/u);
assert.match(render(ready, { warningView: "early", data: { earlyDetailsLoaded: false } }), /早期注意情報を読み込み中/u);
assert.match(render(ready, { warningView: "early", data: { earlyDetailsLoaded: false, earlyDetailsFailed: true } }), /取得失敗/u);
const earlyWarnings = [{ level: "middle", label: "大雨 中" }, { level: "high", label: "暴風 高" }];
assert.match(render(ready, { warningView: "early", warnings: earlyWarnings }), /early-warning-badge-high">暴風 高/u);
assert.match(detailRoot.innerHTML, /early-warning-badge-middle">大雨 中/u);
assert.match(detailRoot.innerHTML, /data-current-location-area-code="12345"/u);
function renderRisk(location, status, { activeKikikuruLayer = "inund", loading = false } = {}) {
  return render(location, { warningView: "kikikuru", activeKikikuruLayer, data: { currentKikikuruStatus: status, kikikuru: { deferred: loading } } });
}
const inundationRisk = { status: "ready", elementId: "inund", label: "注意", color: "#fff000", rank: 2 };
const riskMarkup = renderRisk(ready, inundationRisk);
assert.match(riskMarkup, /mobile-dock-warning-head[^]*mobile-dock-warning-actions[^]*mobile-dock-kikikuru-slot[^]*warning-status-row/u);
assert.match(riskMarkup, /data-kikikuru-layer="inund" aria-pressed="true"/u);
assert.match(riskMarkup, /現在地の危険度[^]*--current-kikikuru-color:#fff000">注意/u);
const landslideRisk = { status: "ready", elementId: "land", label: "危険", color: "#a000ff", rank: 4 };
assert.match(renderRisk(ready, landslideRisk, { activeKikikuruLayer: "land" }), />危険<\/span>/u);
assert.doesNotMatch(renderRisk(ready, landslideRisk, { loading: true }), />危険<\/span>/u);
assert.match(renderRisk(ready, { ...inundationRisk, rank: 0, label: "危険度なし" }), /危険度表示なし/u);
assert.match(renderRisk(ready, { status: "unavailable", elementId: "inund" }), /取得できません/u);
assert.match(renderRisk(ready, { status: "loading", elementId: "inund" }), /aria-busy="true"[^]*現在地の危険度[^]*キキクルを読み込み中/u);
assert.match(renderRisk({ status: "loading" }, undefined), /aria-busy="true"[^]*現在地取得中/u);
const noLocationRisk = renderRisk({ status: "error", message: "位置情報の利用が許可されていません。" }, inundationRisk, { loading: true });
assert.match(noLocationRisk, /aria-busy="false"[^]*現在地未取得/u);
assert.doesNotMatch(noLocationRisk, />注意<\/span>|危険度表示なし|キキクルを読み込み中/u);
assert.match(detailRoot.innerHTML, /位置情報の利用が許可されていません/u);
assert.match(renderRisk({ status: "idle" }), /現在地未取得/u);
for (const activeKikikuruLayer of ["land", "inund"]) {
  KIKIKURU_LEVELS.forEach((level, index) => {
    const latestTime = "2026/11/30 12:00";
    const risk = { ...level, status: "ready", elementId: activeKikikuruLayer, rank: KIKIKURU_LEVELS.length - index, latestTime };
    assert.ok(renderRisk(ready, risk, { activeKikikuruLayer }).includes(`--current-kikikuru-color:${level.color}\">${level.label}</span>`));
    assert.ok(detailRoot.innerHTML.includes(latestTime));
  });
}
for (const warningView of ["status", "early", "river"]) {
  assert.doesNotMatch(context.buildWarningMobileActionRow(warningView), /mobile-dock-kikikuru-slot/u);
}
const renderRiver = (riverFlood, location) => render(location, { warningView: "river", data: { riverFlood } });
assert.match(renderRiver({ status: "ok", reports: [] }), /指定河川洪水予報[^]*river-flood-level-0 is-neutral">発表なし/u);
assert.match(renderRiver({ status: "loading" }), /指定河川洪水予報を読み込み中/u);
assert.match(renderRiver({ status: "error" }), /river-flood-level-0 is-neutral">取得失敗/u);
const riverReport = { id: "river-1", forecastAreaName: "テスト川", updatedAt: "2026/12/01 13:00", levelLabel: "氾濫危険情報", level: 4 };
const riverFlood = { status: "ok", reports: [riverReport] };
assert.match(renderRiver(riverFlood, { status: "loading" }), /テスト川[^]*river-flood-level-4">氾濫危険情報/u);
assert.match(detailRoot.innerHTML, /2026\/12\/01 13:00/u);
const riverList = {};
context.renderRiverFloodDetails(riverList, riverFlood);
assert.match(riverList.innerHTML, /data-river-flood-id="river-1"[^]*river-flood-level-4">氾濫危険情報/u);
context.renderRiverFloodDetails(riverList, { status: "ok", reports: [] });
assert.equal(riverList.innerHTML, "");
for (const [level, levelLabel] of [[2, "氾濫注意情報"], [3, "氾濫警戒情報"], [4, "氾濫危険情報"], [5, "氾濫発生情報"]]) {
  assert.ok(renderRiver({ status: "ok", reports: [{ ...riverReport, level, levelLabel }] }).includes(`river-flood-level-${level}">${levelLabel}</span>`));
}
assert.equal(context.buildDescription({ id: "warnings" }, { warningView: "river", data: { riverFlood: { status: "ok", reports: [] } } }), "");
console.log("Warning summary and detail: shared status and badges for all four views passed");
