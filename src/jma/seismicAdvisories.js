import { JMA_ENDPOINTS } from "../config.js";
import { fetchText } from "./jmaClient.js";

const TYPES = new Set(["VYSE50", "VYSE60"]);
const DAY = 86400000;
const NANKAI = "南海トラフ地震臨時情報";
const HOKKAIDO = "北海道・三陸沖後発地震注意情報";
const NANKAI_NAMES = new Map([["111", "調査中"], ["112", "調査中"], ["113", "調査中"],
  ["120", "巨大地震警戒"], ["130", "巨大地震注意"], ["190", "調査終了"]]);

function child(node, name) {
  return Array.from(node?.childNodes ?? []).find(item => item.nodeType === 1 && item.localName === name) ?? null;
}
function text(node, name) { return child(node, name)?.textContent?.trim() ?? ""; }
function xmlDocument(xml) { return new DOMParser().parseFromString(xml, "application/xml"); }

// Normalize numerical typography for display without changing the source bulletin.
export function formatSeismicAdvisoryText(value) {
  return String(value ?? "")
    .replace(/[０-９]/gu, digit => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
    .replace(/(?<=\d)[．：／](?=\d)/gu, mark => ({ "．": ".", "：": ":", "／": "/" })[mark]);
}

export function seismicAdvisoryParagraphs(value) {
  return formatSeismicAdvisoryText(value)
    .split(/\r?\n[ \t　]*\r?\n(?:[ \t　]*\r?\n)*/u)
    .map(paragraph => paragraph.trim())
    .filter(Boolean);
}

// JMA's advisory text may give the originating earthquake time in Japanese
// without a year or month. Only accept a nearby date in the opening paragraph.
export function seismicAdvisoryOriginTime(body, published) {
  if (!Number.isFinite(published)) return null;
  const opening = seismicAdvisoryParagraphs(body)[0] ?? "";
  if (!opening.includes("地震")) return null;
  const match = opening.match(/[（(]?(\d{1,2})日[）)]?[\s　]*(\d{1,2})時(\d{1,2})分/u);
  if (!match) return null;
  const [, dayText, hourText, minuteText] = match;
  const [day, hour, minute] = [dayText, hourText, minuteText].map(Number);
  if (day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const jst = new Date(published + 9 * 3600000);
  let year = jst.getUTCFullYear(), month = jst.getUTCMonth();
  const makeTime = () => Date.UTC(year, month, day, hour - 9, minute);
  if (makeTime() > published + 300000) {
    if (--month < 0) { month = 11; year--; }
  }
  const time = makeTime();
  const local = new Date(time + 9 * 3600000);
  if (local.getUTCDate() !== day || published - time < -300000 || published - time > 2 * DAY) return null;
  return time;
}

export function parseSeismicAdvisoryFeed(xml) {
  const doc = xmlDocument(xml);
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Invalid JMA feed");
  return Array.from(doc.getElementsByTagName("*")).filter(node => node.localName === "entry").flatMap(entry => {
    const link = Array.from(entry.childNodes).find(node => node.nodeType === 1 && node.localName === "link");
    const url = link?.getAttribute("href") || text(entry, "id");
    let parsed;
    try { parsed = new URL(url); } catch { return []; }
    if (parsed.origin !== "https://www.data.jma.go.jp" || !/^\/developer\/xml\/data\/[\w.-]+\.xml$/.test(parsed.pathname)) return [];
    const code = parsed.pathname.match(/_(VYSE\d{2})_/)?.[1];
    const updated = Date.parse(text(entry, "updated"));
    return TYPES.has(code) && Number.isFinite(updated) ? [{ code, url: parsed.href, updated }] : [];
  });
}

export function parseSeismicAdvisory(xml, entry) {
  if (!TYPES.has(entry?.code)) return null;
  const report = child(xmlDocument(xml), "Report");
  const control = child(report, "Control"), head = child(report, "Head");
  if (!report || text(control, "Status") !== "通常") return null;
  const expected = entry.code === "VYSE50" ? NANKAI : HOKKAIDO;
  if (text(control, "Title") !== expected) return null;
  const published = Date.parse(text(head, "ReportDateTime"));
  if (!Number.isFinite(published)) return null;
  const info = child(child(report, "Body"), "EarthquakeInfo");
  const serial = text(child(info, "InfoSerial"), "Code");
  const keyword = entry.code === "VYSE50" ? NANKAI_NAMES.get(serial) : "";
  const cancelled = text(head, "InfoType") === "取消";
  if (!cancelled && entry.code === "VYSE50" && !keyword) return null;
  const title = keyword ? `${NANKAI}（${keyword}）` : expected;
  const body = text(info, "Text") || text(child(report, "Head"), "Headline");
  return { code: entry.code, title, keyword, published, cancelled, url: entry.url, body,
    originTime: seismicAdvisoryOriginTime(body, published),
    appendix: text(info, "Appendix"), nextAdvisory: text(child(report, "Body"), "NextAdvisory") };
}

// Display windows follow the JMA response periods. When the origin time is
// unavailable, use publication time as a conservative display fallback.
export function isRecentSeismicAdvisory(item, now = Date.now()) {
  if (!item || item.cancelled || !Number.isFinite(item.published) || item.published > now + 300000) return false;
  // Keep the final bulletin visible for 12 hours from publication.
  if (item.keyword === "調査終了") return now < item.published + 12 * 3600000;
  const days = item.keyword === "巨大地震警戒" ? 14
    : item.code === "VYSE60" || item.keyword === "巨大地震注意" ? 7 : 1;
  const origin = Number.isFinite(item.originTime) ? item.originTime : item.published;
  // Origin time is reported to the minute. Retain through that minute.
  const precision = Number.isFinite(item.originTime) ? 60000 : 0;
  return now < origin + days * DAY + precision;
}

export function isNankaiCautionPeriod(item, now = Date.now()) {
  if (item?.keyword !== "巨大地震警戒" || !isRecentSeismicAdvisory(item, now)) return false;
  const origin = Number.isFinite(item.originTime) ? item.originTime : item.published;
  return now >= origin + 7 * DAY + (Number.isFinite(item.originTime) ? 60000 : 0);
}

export function mergeSeismicAdvisories(previous, incoming) {
  const latest = new Map((previous ?? []).map(item => [item.code, item]));
  for (const item of incoming ?? []) {
    if (!item) continue;
    const previousItem = latest.get(item.code);
    if (!previousItem || item.published > previousItem.published ||
        (item.published === previousItem.published && (!previousItem.cancelled || item.cancelled))) latest.set(item.code, item);
  }
  return [...latest.values()];
}

export function createSeismicLongRefreshSchedule() {
  let nextCheck = -Infinity, failures = 0;
  return {
    due: (now = Date.now()) => now >= nextCheck,
    complete(success, now = Date.now()) {
      failures = success ? 0 : Math.min(failures + 1, 5);
      const minutes = success ? 15 : Math.min(15, 2 ** (failures - 1));
      nextCheck = now + minutes * 60000;
    }
  };
}

export async function fetchSeismicAdvisories({ includeLong = false, withStatus = false } = {}) {
  const feeds = [JMA_ENDPOINTS.earthquakeXmlFeed, ...(includeLong ? [JMA_ENDPOINTS.earthquakeXmlLongFeed] : [])];
  const results = await Promise.allSettled(feeds.map(async url => parseSeismicAdvisoryFeed(await fetchText(url, {
    ttlMs: 30000, staleIfError: false
  }))));
  const entries = results.flatMap(result => result.status === "fulfilled" ? result.value : []);
  const newest = new Map();
  for (const entry of entries.sort((a, b) => b.updated - a.updated)) if (!newest.has(entry.code)) newest.set(entry.code, entry);
  const details = await Promise.allSettled([...newest.values()].map(async entry => parseSeismicAdvisory(
    await fetchText(entry.url, { ttlMs: 15 * 60000, staleIfError: false }), entry
  )));
  const items = details.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
  const longSucceeded = includeLong && results[1]?.status === "fulfilled"
    && details.every(result => result.status === "fulfilled");
  return withStatus ? { items, longSucceeded,
    failed: results.every(result => result.status === "rejected"),
    partial: results.some(result => result.status === "rejected") || details.some(result => result.status === "rejected")
  } : items;
}
