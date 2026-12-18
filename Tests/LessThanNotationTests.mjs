import assert from "node:assert/strict";
import { formatComparisonNotation } from "../src/utils/comparisonNotation.js";
import { localizeText } from "../src/ui/locale.js";
import { formatTsunamiForecastHeight, formatTsunamiObservationHeight } from "../src/tsunami.js";

for (const [input, expected] of [
  ["0.2m未満", "＜0.2m"], ["-25℃未満", "＜-25℃"],
  ["30%未満", "＜30%"], ["5m/s未満", "＜5m/s"],
  ["階級1未満", "階級＜1"], ["０．２ｍ未満", "＜０．２ｍ"],
  ["10m以上〜20m未満", "≥10m〜＜20m"], ["未満の値", "未満の値"],
  ["8.5m以上", "≥8.5m"], ["5m以下", "≤5m"], ["震度5弱以上", "震度≥5弱"],
  ["15分以上", "≥15分"], ["１０℃以下", "≤１０℃"]
]) {
  assert.equal(formatComparisonNotation(input), expected);
  assert.equal(localizeText(input, "ja"), expected);
}
assert.equal(localizeText("30%未満", "en"), "Below 30%");
assert.equal(formatTsunamiForecastHeight({ height: "0.2m未満" }), "＜0.2m");
assert.equal(formatTsunamiObservationHeight({ maxHeight: "0.2m未満" }), "＜0.2m");
console.log("Less-than display tests passed");
