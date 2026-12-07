import { parseJmaTime } from "./jmaClient.js";

const HOUR_MS = 60 * 60 * 1000;
const WEATHER_CHART_CODE_PATTERN = /_VZS[AF]\d{2}_/;
const WEATHER_CHART_TITLE_PATTERN = /地上(?:実況|予想)図|天気図/;

export function findWeatherChartEntries(doc, extendedHistory) {
  const entries = [];
  for (const node of Array.from(doc.getElementsByTagNameNS("*", "entry"))) {
    const fields = {};
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.nodeType !== 1) continue;
      if (child.localName === "link") fields.url ||= child.getAttribute("href");
      if (["id", "title", "updated"].includes(child.localName)) {
        fields[child.localName] ??= child.textContent.trim();
      }
    }
    const { id = "", title = "", updated = "", url } = fields;
    if (!url) continue;
    const key = `${id} ${url}`;
    const dataCode = key.match(/_?(VZS[AF]\d{2})_?/)?.[1];
    const isChart = extendedHistory
      ? ["VZSA50", "VZSF50", "VZSF51"].includes(dataCode)
      : WEATHER_CHART_TITLE_PATTERN.test(title) || WEATHER_CHART_CODE_PATTERN.test(`${id} ${title} ${url}`);
    if (!isChart) continue;
    const updatedAt = parseJmaTime(updated);
    const updatedTime = new Date(updated).getTime();
    entries.push({ id, title, url, updatedAt, updatedTime, dataCode });
  }

  entries.sort((a, b) => (b.updatedTime || 0) - (a.updatedTime || 0));
  const latestUpdatedTime = entries.find((entry) => Number.isFinite(entry.updatedTime))?.updatedTime ?? Date.now();
  const cutoffTime = latestUpdatedTime - (extendedHistory ? 7 * 24 : 48) * HOUR_MS;
  const latestForecastCodes = new Set();
  return entries.filter(({ updatedTime, dataCode }) => {
    if (Number.isFinite(updatedTime) && updatedTime < cutoffTime) return false;
    if (!extendedHistory || dataCode === "VZSA50") return true;
    if (latestForecastCodes.has(dataCode)) return false;
    latestForecastCodes.add(dataCode);
    return true;
  }).slice(0, extendedHistory ? 90 : 80).map(({ dataCode, ...entry }) => entry);
}
