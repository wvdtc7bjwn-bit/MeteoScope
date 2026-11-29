import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { KIKIKURU_LAYER_OPTIONS } from "../src/config.js";
import { escapeHtml } from "../src/utils/html.js";

const source = readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const context = vm.createContext({
  escapeHtml, localizeWarningDisplayText: value => value,
  getPrimaryMobileWarning: warnings => warnings[0],
  getMobileWarningBadgeColorClass: () => "neutral",
  buildWarningBadgesMarkup: warnings => warnings.map(item => item.label).join(" "),
  getCurrentLanguage: () => "ja", KIKIKURU_LAYER_OPTIONS,
  buildMobileDockLoadingStatus: text => `<div class="mobile-dock-loading-status">${text}</div>`,
  buildRiverFloodMobileContextMarkup: () => "全国の河川情報"
});
vm.runInContext(source.slice(source.indexOf("function buildWarningMobileContextMarkup("), source.indexOf("function buildRiverFloodMobileContextMarkup(")), context);
vm.runInContext(source.slice(source.indexOf("function getWarningViewOptions("), source.indexOf("function buildRadarMobileContextMarkup(")), context);
vm.runInContext(source.slice(source.indexOf("function buildCurrentKikikuruBadgeMarkup("), source.indexOf("function buildWarningBadgesMarkup(")), context);
const ready = { status: "found", areaCode: "0000000", geographyStatus: "ready" };
const render = (currentLocation, options = {}) => context.buildWarningMobileContextMarkup({
  area: "テスト地域", warningView: "status", warnings: [], dataStatus: "ok", warningsAvailable: true,
  currentLocation, ...options
});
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
for (const options of [{ dataStatus: "error" }, { warningsAvailable: false }]) {
  const html = render(ready, options);
  assert.match(html, /取得失敗/);
  assert.doesNotMatch(html, /発表なし/);
}
assert.match(render(ready, { loadingLabel: "警報取得中" }), /警報取得中/);
assert.doesNotMatch(render(undefined, { loadingLabel: "警報取得中" }), /警報取得中/);
const renderRisk = (location, status, options = {}) => render(location, {
  warningView: "kikikuru", activeKikikuruLayer: "inund", currentKikikuruStatus: status, ...options
});
const inundationRisk = { status: "ready", elementId: "inund", label: "注意", color: "#fff000", rank: 2 };
const riskMarkup = renderRisk(ready, inundationRisk);
assert.match(riskMarkup, /mobile-dock-warning-head[^]*mobile-dock-warning-actions[^]*mobile-dock-kikikuru-slot[^]*mobile-dock-kikikuru-main/u);
assert.match(riskMarkup, /data-kikikuru-layer="inund" aria-pressed="true"/u);
assert.match(riskMarkup, /現在地の危険度[^]*--current-kikikuru-color:#fff000">注意/u);
const landslideRisk = { status: "ready", elementId: "land", label: "危険", color: "#a000ff", rank: 4 };
assert.match(renderRisk(ready, landslideRisk, { activeKikikuruLayer: "land" }), />危険<\/span>/u);
assert.doesNotMatch(renderRisk(ready, landslideRisk, { loadingLabel: "キキクルを読み込み中" }), />危険<\/span>/u);
assert.match(renderRisk(ready, { ...inundationRisk, rank: 0, label: "危険度なし" }), /危険度表示なし/u);
assert.match(renderRisk(ready, { status: "unavailable", elementId: "inund" }), /取得できません/u);
assert.match(renderRisk(ready, { status: "loading", elementId: "inund" }, { loadingLabel: "キキクルを読み込み中" }), /aria-busy="true"[^]*現在地の危険度[^]*キキクルを読み込み中/u);
assert.match(renderRisk({ status: "loading" }, undefined), /aria-busy="true"[^]*現在地取得中/u);
const noLocationRisk = renderRisk({ status: "error" }, inundationRisk, { loadingLabel: "キキクルを読み込み中" });
assert.match(noLocationRisk, /aria-busy="false"[^]*現在地未取得/u);
assert.doesNotMatch(noLocationRisk, />注意<\/span>|危険度表示なし|キキクルを読み込み中/u);
for (const warningView of ["status", "early", "river"]) {
  assert.doesNotMatch(context.buildWarningMobileActionRow(warningView), /mobile-dock-kikikuru-slot/u);
}
assert.match(render(undefined, { warningView: "river" }), /全国の河川情報/);
console.log("Warning summary: location and source states and Kikikuru layer-specific risk passed");
