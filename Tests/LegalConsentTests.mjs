import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, app, consentModule, settingsModule, styles, terms, privacy] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/legalConsentModal.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/settingsModal.js", import.meta.url), "utf8"),
  readStylesheet(new URL("../src/style.css", import.meta.url)),
  readFile(new URL("../public/terms.html", import.meta.url), "utf8"),
  readFile(new URL("../public/privacy.html", import.meta.url), "utf8")
]);

assert.match(html, /id="legal-consent-modal"[^>]*hidden/);
assert.match(html, /data-legal-consent-document="terms"/);
assert.match(html, /data-legal-consent-document="privacy"/);
assert.match(html, /data-legal-consent-document-view hidden/);
assert.match(html, /data-legal-consent-document-back hidden/);
assert.doesNotMatch(html, /legal-consent-modal[\s\S]{0,2200}target="_blank"/);
assert.match(html, /id="legal-consent-terms" type="checkbox"/);
assert.match(html, /id="legal-consent-privacy" type="checkbox"/);
assert.match(html, /data-legal-consent-accept disabled/);
assert.doesNotMatch(html, /legal-consent-modal[\s\S]{0,500}data-legal-consent-close/);

assert.match(consentModule, /LEGAL_CONSENT_VERSION = "2026-11-13"/);
assert.match(consentModule, /termsConsent\.checked && privacyConsent\.checked/);
assert.match(consentModule, /localStorage\.setItem\(STORAGE_KEY, LEGAL_CONSENT_VERSION\)/);
assert.match(consentModule, /#app > :not\(#legal-consent-modal\)/);
assert.match(consentModule, /const documentUrl = new URL\(documentDefinition\.path, window\.location\.href\);[\s\S]*fetch\(documentUrl\)/);
assert.match(consentModule, /new DOMParser\(\)\.parseFromString/);
assert.match(consentModule, /export async function loadLegalDocumentMarkup\(kind/);
assert.match(consentModule, /loadLegalDocumentMarkup\(kind, \{ consentLinks: true \}\)/);
assert.match(settingsModule, /import \{ loadLegalDocumentMarkup \} from "\.\/legalConsentModal\.js"/);
assert.match(settingsModule, /await loadLegalDocumentMarkup\(kind\)/);
assert.match(html, /data-settings-legal-document="terms"/);
assert.match(html, /data-settings-legal-document="privacy"/);
assert.match(terms, /最終更新日：2026年12月4日/);
assert.match(privacy, /最終更新日：2026年12月4日/);
assert.match(privacy, /アイコン画像.*Cloudflare D1へ保存/u);
assert.match(privacy, /投稿時に公開を選択した場合は、その時点の登録画像を投稿の有効期間中に表示/u);
assert.match(privacy, /アカウント削除時にはアイコン画像/u);
assert.match(terms, /AIを使う回答は1アカウントにつき1日10回まで/);
assert.match(terms, /AIを呼び出さない回答は回数に含まず/);
assert.match(privacy, /気象庁の値や解説から直接回答できる一部の質問ではAIを呼び出しません/);
assert.doesNotMatch(terms, /GEFS平均/);
assert.match(consentModule, /function openDocument\(kind, trigger\)/);
assert.match(consentModule, /function closeDocument/);
assert.match(consentModule, /content\.replaceChildren\(\);/);
assert.match(styles, /\.legal-consent-document-view\[hidden\],[\s\S]*display: none !important;/);
assert.match(styles, /\.legal-consent-document-content\s*\{[\s\S]*scrollbar-width: none;/);
assert.match(app, /setupLegalConsentModal\(\{ onAccepted: startUserServices \}\)/);
assert.match(app, /if \(!legalConsent\.showIfRequired\(\)\) startUserServices\(\)/);
assert.match(app, /startAutoRefresh\(\);[\s\S]+void startLocationWatchOnLaunch\(\);[\s\S]+onboarding\.showFirstRun\(\);/);
assert.doesNotMatch(app, /startDmdataEarthquakeUpdates/u);

console.log("Legal consent gates: OK");
