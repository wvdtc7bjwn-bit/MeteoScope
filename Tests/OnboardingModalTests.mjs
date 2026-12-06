import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildOnboardingTopicMarkup, ONBOARDING_TOPICS } from "../src/ui/onboardingModal.js";
import { localizeText } from "../src/ui/locale.js";
import { SETTINGS_CATEGORIES } from "../src/ui/settingsNavigation.js";

const topics = ONBOARDING_TOPICS;
assert.deepEqual(topics.map(topic => topic.id), ["map", "details", "account", "notifications", "areas"]);
assert.match(buildOnboardingTopicMarkup(topics[0]), /地震・火山ボタンを素早く2回タップ/);
for (const topic of topics) {
  const markup = buildOnboardingTopicMarkup(topic);
  assert.match(markup, new RegExp(`/guide/${topic.id}\\.ja\\.webp`));
  assert.match(markup, /<ol>.*<li>.*<\/li>.*<\/ol>/s);
  assert.equal(markup.includes("data-onboarding-open-settings"), Boolean(topic.settings));
  for (const text of [topic.label, topic.title, topic.imageAlt, topic.path, ...topic.steps, topic.note, topic.settings?.label].filter(Boolean)) {
    assert.doesNotMatch(localizeText(text, "en"), /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, `Missing English guide copy: ${text}`);
  }
  for (const language of ["ja", "en"]) {
    const asset = await readFile(new URL(`../public/guide/${topic.id}.${language}.webp`, import.meta.url));
    assert.equal(asset.toString("ascii", 8, 12), "WEBP");
    assert.ok(asset.byteLength < 100_000, "Keep first-run guide screenshots lightweight");
  }
}
for (const topic of topics.filter(topic => topic.settings)) {
  assert.ok(SETTINGS_CATEGORIES.some(category => category.selector.split(", ").includes(topic.settings.group)));
}

const escaped = buildOnboardingTopicMarkup({
  ...topics[0],
  imageAlt: '" unsafe',
  title: "<strong>",
  steps: ["& example"]
});
assert.match(escaped, /alt="&quot; unsafe"/);
assert.match(escaped, />&lt;strong&gt;<\/h3>/);
assert.match(escaped, /<li>&amp; example<\/li>/);

const [style, index, controller] = await Promise.all([
  readStylesheet(new URL("../src/style.css", import.meta.url)),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/onboardingModal.js", import.meta.url), "utf8")
]);
assert.match(index, /<label for="onboarding-topics">[^<]+<\/label>\s*<select id="onboarding-topics">/u);
assert.match(index, /class="warning-modal-panel onboarding-panel"/);
assert.match(style, /\.onboarding-viewport\s*\{[^}]*flex:\s*1 1 auto;[^}]*overflow-y:\s*auto;/s);
assert.match(style, /\.onboarding-footer\s*\{[^}]*flex:\s*none;/s);
assert.match(controller, /\.\$\{language === "en" \? "en" : "ja"\}\.webp/);
assert.match(controller, /onOpenSettings\?\.\(destination\.group\)/);
console.log("OnboardingModalTests: OK");
