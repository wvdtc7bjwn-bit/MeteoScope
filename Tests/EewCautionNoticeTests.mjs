import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as format from "../src/earthquakeFormat.js";
import { escapeHtml } from "../src/utils/html.js";
import { createLocalEewTestEvent } from "../src/eew/localEewTest.js";
import { summarizeEewAreaNames } from "../src/eew/eewSummaryAreas.js";
import { classifyEarthquakeTsunamiComment, getTsunamiLevelLabel } from "../src/tsunami.js";

const source = readFileSync(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8");
const dockStyles = readFileSync(new URL("../src/styles/06-dock-and-responsive.css", import.meta.url), "utf8");
const lightStyles = readFileSync(new URL("../src/styles/08-dashboard-and-views.css", import.meta.url), "utf8");
const summarySource = source.slice(source.indexOf("function buildEarthquakeMobileContextMarkup("), source.indexOf("function getTyphoonClassificationItems("));
let language = "ja";
const context = vm.createContext({ ...format, summarizeEewAreaNames, escapeHtml, Number,
  localizeText: value => value, getCurrentLanguage: () => language,
  getEarthquakeIntensityColor: () => "#ffff00", getEarthquakeIntensityTextClass: () => "intensity-dark",
  formatMobileEarthquakeTime: value => value, buildEarthquakeMobileViewSwitch: () => "", buildRecentEarthquakeScopeToggle: () => "",
  classifyEarthquakeTsunamiComment, getTsunamiLevelLabel,
  buildMobileEarthquakeSummaryCarousel: data => data.primaryMarkup });
vm.runInContext(summarySource, context);
const render = (event, events = []) => context.buildEarthquakeMobileContextMarkup(null, null, "none", null, "ok", event, events);

const normal = render(createLocalEewTestEvent("forecast"));
assert.doesNotMatch(normal, /mobile-dock-eew-supporting/, "通常報に注意文の行を追加しない");
assert.match(dockStyles, /\.mobile-dock-eew-supporting\s*\{[^}]*white-space:\s*nowrap/s,
  "注意文は既存の一行表示の種別欄を使う");
assert.match(dockStyles, /\.mobile-dock-eew-supporting\.is-notice\s*\{[^}]*#ffd166/s,
  "暗色テーマの注意文は黄色にする");
assert.match(lightStyles, /html\[data-theme="light"\] \.mobile-dock-eew-supporting\.is-notice\s*\{[^}]*#805700/s,
  "明色テーマでも注意文を読める黄色にする");
assert.doesNotMatch(dockStyles, /mobile-context-dock\[data-tab="earthquake"\]:has\(\.mobile-dock-eew-notice\)/,
  "注意文で要約パネルの寸法を変えない");

const level = render(createLocalEewTestEvent("level"));
assert.match(level, /大きな加速度を検出したため、震度5弱と仮定して表示しています/);
assert.match(level, /mobile-dock-eew-supporting is-note is-notice/);
assert.equal((level.match(/mobile-dock-eew-supporting/g) ?? []).length, 1, "既存の種別行を置き換えて1行だけにする");
assert.doesNotMatch(level, /<br\s*\/?\s*>/i, "注意文を折り返し要素で増段しない");
assert.doesNotMatch(render({ ...createLocalEewTestEvent("level"), maxIntensity: "4" }), /大きな加速度/,
  "レベル報の5弱注意は既存表示が5弱の場合だけ");

const onePoint = render(createLocalEewTestEvent("one-point"));
assert.match(onePoint, /1地点の観測データによる速報のため、震源推定精度が低い可能性があります/);
assert.match(onePoint, /mobile-dock-eew-supporting is-note" role="note"/,
  "単独観測点の注意は通常色");

const plum = render(createLocalEewTestEvent("plum"));
assert.match(plum, /観測されたリアルタイム震度に基づき、周辺地域の震度が予測されています/);
assert.match(plum, /mobile-dock-eew-supporting is-note is-notice/);

const plumOne = createLocalEewTestEvent("plum-one-point");
assert.equal(plumOne.plumObservationPointCount, 1);
const plumOneMarkup = render(plumOne);
assert.match(plumOneMarkup, /1地点のリアルタイム震度に基づく速報です/);
assert.doesNotMatch(plumOneMarkup, /PLUM法による情報/,
  "PLUMの1点注意を一般PLUMの注意と重複させない");

assert.match(render(createLocalEewTestEvent("assumption")), /震源の推定精度が低いため震源や予想震度が大きく変化する場合があります/);
assert.match(render({ ...createLocalEewTestEvent("forecast"), depth: 150, maxIntensity: "", warnAreas: [] }),
  /震源が深いため予想震度は発表されません/);
assert.doesNotMatch(render({ ...createLocalEewTestEvent("forecast"), depth: 200, maxIntensity: "1" }),
  /震源が深いため予想震度は発表されません/,
  "深さだけで予想なしとせず震度データも確認する");
assert.doesNotMatch(render({ ...createLocalEewTestEvent("forecast"), depth: 149, maxIntensity: "", warnAreas: [] }),
  /震源が深いため予想震度は発表されません/, "150km未満は深発注意にしない");

const cancelled = render(createLocalEewTestEvent("cancel"));
assert.match(cancelled, /この緊急地震速報は気象庁により取り消されました/);
assert.doesNotMatch(cancelled, /震源の推定精度が低いため|観測されたリアルタイム震度に基づき/);

assert.match(render(createLocalEewTestEvent("transition-assumption", { step: 0 })), /震源の推定精度が低いため/);
assert.doesNotMatch(render(createLocalEewTestEvent("transition-assumption", { step: 1 })), /mobile-dock-eew-supporting/,
  "続報が通常方式に変われば注意文を消す");
assert.match(render(createLocalEewTestEvent("transition-one", { step: 0 })), /1地点の観測データによる速報/);
assert.doesNotMatch(render(createLocalEewTestEvent("transition-one", { step: 1 })), /mobile-dock-eew-supporting/,
  "単独観測点の続報が複数点に変われば注意文を消す");
const onePointEvent = createLocalEewTestEvent("one-point");
const plumEvent = createLocalEewTestEvent("plum");
const simultaneousMarkup = render(onePointEvent, [onePointEvent, plumEvent]);
assert.match(simultaneousMarkup, /1地点の観測データによる速報/);
assert.doesNotMatch(simultaneousMarkup, /観測されたリアルタイム震度に基づき/,
  "同時発表では選択中の地震に対応する注意文だけ表示する");

language = "en";
assert.match(render(createLocalEewTestEvent("plum")), /Nearby intensities are predicted from observed real-time intensity/);
console.log("EEW caution notices passed: normal, level 5-lower, single station, PLUM, PLUM one-point, low confidence, deep, cancellation, update and language");
