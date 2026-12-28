import { escapeHtmlStringPadded as escapeHtml } from "../utils/html.js";

const LEVELS = [
  ["emergency", "特別警報"],
  ["danger", "危険警報"],
  ["warning", "警報"],
  ["advisory", "注意報"]
];

export function summarizeWarningStatus(snapshot) {
  const areas = Array.isArray(snapshot?.activeAreas) ? snapshot.activeAreas : [];
  const counts = Object.fromEntries(LEVELS.map(([level]) => [level, 0]));
  for (const area of areas) {
    const highest = LEVELS.find(([level]) => area.warnings?.some(warning => warning.level === level));
    if (highest) counts[highest[0]] += 1;
  }
  const groups = (snapshot?.groups ?? []).map(group => ({
    prefecture: group.prefecture,
    areas: group.areas,
    kinds: [...new Set(group.areas.flatMap(area => area.warnings?.map(warning => warning.rawLabel) ?? []))]
  }));
  return { counts, total: areas.length, groups };
}

export function renderWarningStatus(snapshot, { counts, regions }) {
  const summary = summarizeWarningStatus(snapshot);
  counts.innerHTML = [
    ["発表中の市区町村", `${summary.total}件`],
    ...LEVELS.map(([level, label]) => [label, `${summary.counts[level]}件`])
  ].map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  regions.innerHTML = summary.groups.map((group, index) => `
    <details class="admin-warning-region" data-warning-region="${index}">
      <summary><strong>${escapeHtml(group.prefecture)}</strong><span>${group.areas.length}市区町村</span></summary>
      <p>${escapeHtml(group.kinds.join("・"))}</p>
      <div class="admin-warning-region-areas"></div>
    </details>
  `).join("");
  return summary;
}

export function renderWarningRegionAreas(region, group) {
  const container = region.querySelector(".admin-warning-region-areas");
  if (!container || container.childElementCount) return;
  container.innerHTML = group.areas.map(area => `
    <div><strong>${escapeHtml(area.areaName)}</strong><span>${escapeHtml((area.warnings ?? []).map(warning => warning.rawLabel).join("・"))}</span></div>
  `).join("");
}
