export const VOLCANO_LEVEL_COLORS = Object.freeze({
  1: "#f0f0f8",
  2: "#faf700",
  3: "#ffad00",
  4: "#ff2900",
  5: "#ca01f9"
});

export const VOLCANO_UNKNOWN_LEVEL_COLOR = "#6f879b";

// JMA uses these keywords for volcanoes without an eruption alert level.
const WARNING_CATEGORIES = new Map([
  ["火口周辺危険", "火口周辺警報"],
  ["入山危険", "火口周辺警報"],
  ["居住地域厳重警戒", "噴火警報（居住地域）"],
  ["周辺海域警戒", "噴火警報（周辺海域）"],
  ["活火山であることに留意", "噴火予報"]
]);

export function getVolcanoWarningCategory(keyword) {
  return WARNING_CATEGORIES.get(String(keyword ?? "").trim());
}

export function getVolcanoLevelColor(level) {
  return VOLCANO_LEVEL_COLORS[Number(level)] ?? VOLCANO_UNKNOWN_LEVEL_COLOR;
}

export function getVolcanoLevelTextColor(level) {
  return Number(level) >= 4 ? "#ffffff" : "#13233a";
}
