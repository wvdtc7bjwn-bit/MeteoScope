import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSettingsNavigationState, SETTINGS_CATEGORIES } from "../src/ui/settingsNavigation.js";
import { UI_EN_TRANSLATIONS } from "../src/ui/localeUiEn.js";

assert.deepEqual(SETTINGS_CATEGORIES.filter(item => item.section === "display").map(item => item.id),
  ["general", "navigation", "map", "camera", "earthquake", "amedas"]);
assert.deepEqual(SETTINGS_CATEGORIES.filter(item => item.section === "personal").map(item => item.id), ["area", "account"]);
assert.deepEqual(SETTINGS_CATEGORIES.filter(item => item.section === "about").map(item => item.id), ["support", "legal"]);
for (const item of SETTINGS_CATEGORIES) {
  for (const text of [item.title, item.description, item.summary]) {
    assert.ok(UI_EN_TRANSLATIONS.has(text), `English settings copy: ${text}`);
  }
}

const navigation = createSettingsNavigationState();
assert.equal(navigation.back(), null);
navigation.open({ kind: "category", categoryId: "general" }, { scrollTop: 180, focusKey: "category:general" });
navigation.open({ kind: "detail", categoryId: "general", itemId: "theme" }, { scrollTop: 75, focusKey: "item:theme" });
assert.deepEqual(navigation.back(), { kind: "category", categoryId: "general", scrollTop: 75, focusKey: "item:theme" });
assert.deepEqual(navigation.back(), { kind: "root", query: "", scrollTop: 180, focusKey: "category:general" });

navigation.search("地形");
navigation.open({ kind: "detail", categoryId: "map", itemId: "terrain", query: "地形" }, { scrollTop: 22, focusKey: "item:terrain" });
assert.deepEqual(navigation.back(), { kind: "root", query: "地形", scrollTop: 22, focusKey: "item:terrain" });
navigation.reset();
navigation.open({ kind: "detail", categoryId: "earthquake", itemId: "earthquake" }, { focusKey: "category:earthquake" });
assert.equal(navigation.back().focusKey, "category:earthquake", "a single-settings category returns directly to the root");
navigation.open({ kind: "detail", categoryId: "account", itemId: "account" });
assert.equal(navigation.reset().kind, "root");
assert.equal(navigation.current().query, "");
const snapshot = navigation.current();
snapshot.query = "external mutation";
assert.equal(navigation.current().query, "");

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const groups = [...page.matchAll(/<section\s+class="(settings-group(?: [^"]+)?)"([^>]*)>/g)];
assert.equal(groups.length, 22, "existing settings and the connection status page remain available");
assert.match(page, /data-settings-section="support">\s*<button[^>]*><span[^>]*><strong>ライセンス<\/strong>[\s\S]*?data-settings-legal-document="licenses"/);
for (const [, classes, attributes] of groups) {
  const matches = SETTINGS_CATEGORIES.filter(category => category.selector.split(", ").some(selector =>
    selector.startsWith(".") ? classes.split(" ").includes(selector.slice(1)) : attributes.includes('data-settings-section="support"')));
  assert.equal(matches.length, 1, `${classes} belongs to exactly one category`);
}
console.log("Settings navigation state and category coverage tests passed");
