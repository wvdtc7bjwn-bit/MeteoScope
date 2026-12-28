import assert from "node:assert/strict";
import { summarizeWarningStatus } from "../src/ui/adminWarningStatus.js";

const advisory = { rawLabel: "雷注意報", level: "advisory" };
const warning = { rawLabel: "大雨警報", level: "warning" };
const emergency = { rawLabel: "大雨特別警報", level: "emergency" };
const areas = [
  { areaName: "甲市", warnings: [advisory, warning] },
  { areaName: "乙市", warnings: [emergency] },
  { areaName: "丙市", warnings: [advisory] }
];
const result = summarizeWarningStatus({
  activeAreas: areas,
  groups: [{ prefecture: "試験県", areas }]
});
assert.equal(result.total, 3);
assert.deepEqual(result.counts, { emergency: 1, danger: 0, warning: 1, advisory: 1 });
assert.deepEqual(result.groups[0].kinds, ["雷注意報", "大雨警報", "大雨特別警報"]);
assert.deepEqual(summarizeWarningStatus({ activeAreas: [], groups: [] }).counts,
  { emergency: 0, danger: 0, warning: 0, advisory: 0 });
console.log("Admin warning status summary tests passed");
