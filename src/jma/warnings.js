import { JMA_ENDPOINTS, JMA_WARNING_OFFICE_CODES, STATIC_DATA_CACHE_TTL_MS } from "../config.js";
import { fetchJson, parseJmaTime } from "./jmaClient.js";
import { chunkItems, yieldToMainThread } from "../scheduling.js";
import {
  PREFECTURE_NAMES,
  applyWarningKinds,
  getPrefectureNameByCode,
  highestSeverityLevel,
  severityRank,
  shouldShowWarningLevel,
  severityValue
} from "./warningCore.js";

const EARLY_WARNING_WIND_ONLY_CLASS10_CODES = new Set([
  "130020", "130030", "130040",
  "460040",
  "471010", "471020", "471030", "472000", "473000", "474010", "474020"
]);
const WARNING_OFFICE_BATCH_SIZE = 8;
const WARNING_MAP_TIME_TTL_MS = 20 * 1000;
const WARNING_AREA_WORK_BUDGET_MS = 8;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
let warningMapSnapshot = null;

export { getPrefectureNameByCode } from "./warningCore.js";

export async function fetchWarningMap(options = {}) {
  const includeDetails = Boolean(options.includeDetails);
  const detailAreaCode = String(options.areaCode ?? "").trim();
  const includeEarlyWarnings = includeDetails && Boolean(options.includeEarlyWarnings);
  const signal = options.signal;
  const [warningReports, municipalityIndexData, earlyData] = await Promise.all([
    fetchWarningReports({ signal, requireComplete: Boolean(options.requireComplete) }),
    fetchWarningMunicipalityIndex(signal),
    includeEarlyWarnings ? fetchEarlyWarningData({ signal }) : null
  ]);
  await yieldToMainThread();
  const municipalityIndex = buildMunicipalityIndex(municipalityIndexData);
  let outlookByAreaCode = new Map();
  let statusDetailsLoaded = false;

  if (includeDetails && detailAreaCode) {
    const areaConst = await fetchWarningMetadata(JMA_ENDPOINTS.areaConst, signal);
    const areaHierarchy = buildAreaHierarchy(areaConst, municipalityIndex);
    const officeCode = areaHierarchy.getOfficeCode(detailAreaCode);
    if (officeCode) {
      const warningTimelineReports = await fetchWarningTimelineReports({ officeCode, signal });
      outlookByAreaCode = buildWarningOutlookMap(
        warningTimelineReports,
        municipalityIndex,
        areaHierarchy
      );
      statusDetailsLoaded = true;
      await yieldToMainThread();
    }
  }

  const areaMap = await buildWarningAreaMap(warningReports, municipalityIndex, outlookByAreaCode);
  const activeAreas = [...areaMap.values()];
  const outlookAreas = buildWarningOutlookAreas(outlookByAreaCode, municipalityIndex, areaMap);
  const groups = buildWarningGroups(activeAreas);
  const latestReportTime = getLatestReportTime(warningReports);

  return {
    raw: warningReports,
    groups,
    activeAreas,
    outlookAreas,
    ...(earlyData ?? buildEarlyWarningFields()),
    summary: `発表中 ${activeAreas.length} 市区町村`,
    latestTime: parseJmaTime(latestReportTime) ?? latestReportTime,
    updatedAt: parseJmaTime(latestReportTime) ?? "取得済み",
    detailsLoaded: statusDetailsLoaded || Boolean(earlyData),
    statusDetailsLoaded,
    statusDetailAreaCodes: statusDetailsLoaded ? [detailAreaCode] : []
  };
}

export async function fetchWarningDetails(options = {}) {
  const normalizedOptions = typeof options === "string" ? { areaCode: options } : options;
  return fetchWarningMap({ ...normalizedOptions, includeDetails: true });
}

export async function fetchEarlyWarningData({ signal } = {}) {
  const [reports, index, areaConst, weeklyAreas, noWaveTide] = await Promise.all([
    fetchJson(JMA_ENDPOINTS.probabilityMap, {
      ttlMs: 0,
      cache: "no-cache",
      signal,
      validate: Array.isArray
    }),
    fetchWarningMunicipalityIndex(signal),
    fetchWarningMetadata(JMA_ENDPOINTS.areaConst, signal),
    fetchWarningMetadata(JMA_ENDPOINTS.weeklyForecastAreaMapping, signal),
    fetchWarningMetadata(JMA_ENDPOINTS.noWaveTide, signal)
  ]);
  const municipalityIndex = buildMunicipalityIndex(index);
  const hierarchy = buildAreaHierarchy(areaConst, municipalityIndex, weeklyAreas);
  const earlyWarnings = buildEarlyWarningData(reports, municipalityIndex, hierarchy, buildNoWaveTideIndex(noWaveTide));
  return buildEarlyWarningFields(earlyWarnings, true);
}

function fetchWarningMunicipalityIndex(signal) {
  return fetchJson(JMA_ENDPOINTS.warningMunicipalityIndex, {
    ttlMs: STATIC_DATA_CACHE_TTL_MS,
    cache: "no-cache",
    signal
  });
}

function fetchWarningMetadata(url, signal) {
  return fetchJson(url, { ttlMs: STATIC_DATA_CACHE_TTL_MS, cache: "force-cache", signal });
}

export async function fetchWarningReports(options = {}) {
  const signal = options.signal;
  const requireComplete = Boolean(options.requireComplete);
  try {
    const timestampPayload = await fetchJson(JMA_ENDPOINTS.warningsMapTime, {
      ttlMs: WARNING_MAP_TIME_TTL_MS,
      cache: "no-cache",
      signal,
      validate: isWarningMapTimePayload
    });
    const timestamp = getWarningMapTimestamp(timestampPayload);
    if (warningMapSnapshot?.timestamp === timestamp) return warningMapSnapshot.reports;

    const reports = await fetchJson(JMA_ENDPOINTS.warningsMap, {
      ttlMs: 0,
      cache: "no-cache",
      signal,
      validate: isWarningMapPayload
    });
    warningMapSnapshot = { timestamp, reports };
    return reports;
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    console.warn("[MeteoScope] aggregated warning JSON unavailable; using office fallback", error);
  }

  const reportsByOffice = await fetchWarningOfficePayloads({
    baseUrl: JMA_ENDPOINTS.warningsBase,
    unavailableLabel: "warning JSON",
    fallbackValue: [],
    requireComplete,
    signal
  });
  return reportsByOffice.flat();
}

export function isWarningMapTimePayload(payload) {
  return Boolean(getWarningMapTimestamp(payload));
}

export function getWarningMapTimestamp(payload) {
  return typeof payload?.latestControlDatetime === "string"
    ? payload.latestControlDatetime.trim()
    : "";
}

export function isWarningMapPayload(payload) {
  return Array.isArray(payload) && payload.every((report) =>
    report && typeof report === "object"
    && typeof report.reportDatetime === "string"
    && Array.isArray(report.warning?.class20Items)
  );
}

async function fetchWarningTimelineReports({ officeCode, signal } = {}) {
  if (officeCode) {
    try {
      const report = await fetchJson(`${JMA_ENDPOINTS.warningTimelineBase}/${officeCode}.json`, { signal });
      return report ? [report] : [];
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      console.warn(`[MeteoScope] warning timeline JSON unavailable: ${officeCode}`, error);
      return [];
    }
  }
  const reportsByOffice = await fetchWarningOfficePayloads({
    baseUrl: JMA_ENDPOINTS.warningTimelineBase,
    unavailableLabel: "warning timeline JSON",
    fallbackValue: null
  });
  return reportsByOffice.filter(Boolean);
}

async function fetchWarningOfficePayloads({ baseUrl, unavailableLabel, fallbackValue, requireComplete = false, signal }) {
  const payloads = [];
  const officeCodeBatches = chunkItems(JMA_WARNING_OFFICE_CODES, WARNING_OFFICE_BATCH_SIZE);
  for (let batchIndex = 0; batchIndex < officeCodeBatches.length; batchIndex += 1) {
    const officeCodes = officeCodeBatches[batchIndex];
    const batch = await Promise.all(officeCodes.map(async (officeCode) => {
      try {
        return await fetchJson(`${baseUrl}/${officeCode}.json`, { signal });
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        if (requireComplete) throw error;
        console.warn(`[MeteoScope] ${unavailableLabel} unavailable: ${officeCode}`, error);
        return fallbackValue;
      }
    }));
    payloads.push(...batch);
    if (batchIndex + 1 < officeCodeBatches.length) {
      await yieldToMainThread();
    }
  }
  return payloads;
}

function buildEarlyWarningFields(earlyWarnings = { raw: [], groups: [], areas: [], municipalityAreas: [], latestTime: "", updatedAt: "未取得" }, earlyDetailsLoaded = false) {
  return {
    earlyWarnings,
    earlyAreas: earlyWarnings.areas,
    earlyMunicipalityAreas: earlyWarnings.municipalityAreas,
    earlyDetailsLoaded
  };
}

async function buildWarningAreaMap(warningReports, municipalityIndex, outlookByAreaCode = new Map()) {
  const reports = Array.isArray(warningReports)
    ? [...warningReports].sort((a, b) => new Date(a.reportDatetime).getTime() - new Date(b.reportDatetime).getTime())
    : [];
  const areasByCode = new Map();
  let workStartedAt = performance.now();

  for (let reportIndex = 0; reportIndex < reports.length; reportIndex += 1) {
    const report = reports[reportIndex];
    const areas = getMunicipalityAreas(report);
    areas.forEach((area) => {
      const areaCode = String(area.code ?? area.areaCode ?? "");
      if (!areaCode) return;
      expandToMunicipalityCodes(areaCode, municipalityIndex).forEach((resolvedArea) => {
        const resolvedCode = resolvedArea.code;
        const current = areasByCode.get(resolvedCode) ?? {
          areaCode: resolvedCode,
          areaName: resolvedArea.name ?? area.name ?? `エリア ${resolvedCode}`,
          prefectureCode: resolvedCode.slice(0, 2),
          prefecture: getPrefectureNameByCode(resolvedCode),
          updatedAt: report.reportDatetime,
          warnings: [],
          outlook: outlookByAreaCode.get(resolvedCode) ?? []
        };

        current.warnings = applyWarningKinds(current.warnings, area.warnings ?? area.kinds, report.reportDatetime);
        current.updatedAt = chooseLatestTime(current.updatedAt, report.reportDatetime);
        current.level = highestSeverityLevel(current.warnings);
        if (current.warnings.length > 0) {
          areasByCode.set(resolvedCode, current);
        } else {
          areasByCode.delete(resolvedCode);
        }
      });
    });
    // Yield for actual work, rather than adding a timer wait every few reports.
    if (reportIndex + 1 < reports.length && performance.now() - workStartedAt >= WARNING_AREA_WORK_BUDGET_MS) {
      await yieldToMainThread();
      workStartedAt = performance.now();
    }
  }

  return areasByCode;
}

function buildWarningOutlookAreas(outlookByAreaCode, municipalityIndex, activeAreaMap = new Map()) {
  return [...outlookByAreaCode.entries()]
    .filter(([areaCode, outlook]) => !activeAreaMap.has(String(areaCode)) && Array.isArray(outlook) && outlook.length > 0)
    .map(([areaCode, outlook]) => {
      const code = String(areaCode);
      const municipality = municipalityIndex.byCode.get(code);
      return {
        areaCode: code,
        areaName: municipality?.name || `エリア ${code}`,
        prefectureCode: code.slice(0, 2),
        prefecture: getPrefectureNameByCode(code),
        updatedAt: "",
        warnings: [],
        outlook
      };
    });
}

export function buildWarningOutlookMap(timelineReports, municipalityIndex, areaHierarchy = null) {
  const outlookByAreaCode = new Map();
  const detailedTypesByArea = new Map();

  // Class 10 forecasts cover multiple municipalities. Use them only where
  // the corresponding class 20 forecast is absent.
  for (const bucketName of ["class20Items", "class10Items"]) {
    for (const report of timelineReports ?? []) {
      for (const series of report.timeSeries ?? []) {
        const timeDefines = series.timeDefines ?? [];
        (series[bucketName] ?? []).forEach((item) => {
          const rows = buildWarningOutlookRows(item.kinds ?? [], timeDefines);
          const detailedTypes = bucketName === "class20Items"
            ? new Set((item.kinds ?? []).flatMap((kind) => (kind.significancyParts ?? [])
              .filter((part) => String(part?.type ?? "").includes("危険度"))
              .map((part) => normalizeOutlookType(part.type))))
            : null;
          if (rows.length === 0 && !detailedTypes?.size) return;

          resolveWarningOutlookMunicipalities(
            String(item.areaCode ?? ""),
            municipalityIndex,
            areaHierarchy
          ).forEach((resolvedArea) => {
            const areaCode = resolvedArea.code;
            if (detailedTypes) {
              const types = detailedTypesByArea.get(areaCode) ?? new Set();
              detailedTypes.forEach((type) => types.add(type));
              detailedTypesByArea.set(areaCode, types);
            }
            const applicableRows = bucketName === "class10Items"
              ? rows.filter((row) => !detailedTypesByArea.get(areaCode)?.has(row.type))
              : rows;
            if (!applicableRows.length) return;
            const currentRows = outlookByAreaCode.get(areaCode) ?? [];
            outlookByAreaCode.set(areaCode, mergeOutlookRows(currentRows, applicableRows));
          });
        });
      }
    }
  }

  return outlookByAreaCode;
}

function resolveWarningOutlookMunicipalities(areaCode, municipalityIndex, areaHierarchy) {
  const municipalityCodes = areaHierarchy?.collectMunicipalityCodes?.(areaCode) ?? [];
  if (municipalityCodes.length > 0) {
    return municipalityCodes.map((code) => municipalityIndex.byCode.get(code) ?? {
      code,
      name: ""
    });
  }
  return expandToMunicipalityCodes(areaCode, municipalityIndex);
}

function buildWarningOutlookRows(kinds = [], timeDefines = []) {
  const rows = [];

  kinds.forEach((kind) => {
    (kind.significancyParts ?? []).forEach((part) => {
      const partType = String(part?.type ?? "");
      if (!partType.includes("危険度")) return;
      rows.push(...buildOutlookPartRows(part, timeDefines, "code", shouldShowWarningLevel(partType)));
    });
  });

  return rows.filter((row) => row.slots.some((slot) => slot.level >= 2));
}

function buildOutlookPartRows(part, timeDefines, valueType, showLevelLabel = false) {
  if (!Array.isArray(part?.locals)) return [];

  return part.locals.flatMap((local) => {
    const values = valueType === "code" ? local.codes : local.values;
    if (!Array.isArray(values)) return [];
    const slots = timeDefines.map((timeDefine, index) => buildOutlookSlot(timeDefine, values[index], valueType, showLevelLabel));
    if (!slots.some((slot) => slot.level >= 2 || slot.label)) return [];

    return [{
      type: normalizeOutlookType(part.type),
      localName: local.areaName ?? "",
      slots
    }];
  });
}

function buildOutlookSlot(timeDefine, value, valueType, showLevelLabel = false) {
  if (valueType !== "code") {
    const text = value?.value ?? value ?? "";
    return {
      time: timeDefine?.dateTime ?? "",
      duration: timeDefine?.duration ?? "",
      label: text ? String(text) : "",
      level: 0
    };
  }

  const code = String(value ?? "");
  const level = warningOutlookLevel(code);
  return {
    time: timeDefine?.dateTime ?? "",
    duration: timeDefine?.duration ?? "",
    code,
    label: showLevelLabel ? warningOutlookLabel(code) : "",
    level
  };
}

function normalizeOutlookType(type) {
  return normalizeWeatherHazardType(type);
}

function warningOutlookLevel(code) {
  if (code === "51" || code === "50") return 5;
  if (code === "41") return 4;
  if (code === "31" || code === "30") return 3;
  if (code === "22" || code === "21" || code === "20") return 2;
  return 0;
}

function warningOutlookLabel(code) {
  const level = warningOutlookLevel(code);
  return level > 0 ? `レベル${level}` : "";
}

function mergeOutlookRows(currentRows, nextRows) {
  const rowsByKey = new Map(currentRows.map((row) => [outlookRowKey(row), row]));
  nextRows.forEach((row) => {
    const key = outlookRowKey(row);
    const current = rowsByKey.get(key);
    if (!current) {
      rowsByKey.set(key, row);
      return;
    }
    const slots = new Map(current.slots.map((slot) => [`${slot.time}|${slot.duration}`, slot]));
    row.slots.forEach((slot) => {
      const slotKey = `${slot.time}|${slot.duration}`;
      if (!slots.has(slotKey)) slots.set(slotKey, slot);
    });
    rowsByKey.set(key, { ...current, slots: [...slots.values()].sort((a, b) => a.time.localeCompare(b.time)) });
  });
  return [...rowsByKey.values()].slice(0, 10);
}

function outlookRowKey(row) {
  return `${row.type}|${row.localName}`;
}

function buildMunicipalityIndex(data) {
  const areas = Array.isArray(data?.areas)
    ? data.areas
    : (Array.isArray(data?.features) ? data.features.map((feature) => feature?.properties ?? {}) : []);
  const byCode = new Map();
  const byParentCode = new Map();

  areas.forEach((entry) => {
    const code = String(entry?.code ?? "");
    if (!code) return;

    const area = {
      code,
      name: entry?.name ?? entry?.regionName ?? ""
    };
    byCode.set(code, area);

    const parentCode = `${code.slice(0, 5)}00`;
    if (parentCode !== code) {
      if (!byParentCode.has(parentCode)) byParentCode.set(parentCode, []);
      byParentCode.get(parentCode).push(area);
    }
  });

  return { byCode, byParentCode };
}

export function buildAreaHierarchy(areaConst, municipalityIndex, weeklyAreaMapping = {}) {
  const nodes = new Map();
  ["offices", "class10s", "class15s", "class20s"].forEach((bucketName) => {
    const bucket = areaConst?.[bucketName] ?? {};
    Object.entries(bucket).forEach(([code, value]) => {
      const normalizedCode = String(code);
      const current = nodes.get(normalizedCode) ?? {
        code: normalizedCode,
        name: "",
        parent: "",
        children: new Set(),
        buckets: new Set()
      };
      current.name = current.name || value?.name || "";
      current.parent = current.parent || String(value?.parent ?? "");
      current.buckets.add(bucketName);
      (value?.children ?? []).forEach((childCode) => current.children.add(String(childCode)));
      nodes.set(normalizedCode, current);
    });
  });

  // Weekly forecast areas can cover several class10 areas and are not in area.json.
  const weeklyToClass10 = new Map();
  Object.entries(weeklyAreaMapping ?? {}).forEach(([class10Code, weeklyCodes]) => {
    if (!nodes.get(class10Code)?.buckets?.has("class10s") || !Array.isArray(weeklyCodes)) return;
    weeklyCodes.forEach((weeklyCode) => {
      const code = String(weeklyCode ?? "");
      if (!code) return;
      const areas = weeklyToClass10.get(code) ?? new Set();
      areas.add(class10Code);
      weeklyToClass10.set(code, areas);
    });
  });

  function collectMunicipalityCodes(areaCode) {
    const result = new Set();
    const visited = new Set();

    function walk(code) {
      const normalizedCode = String(code ?? "");
      if (!normalizedCode || visited.has(normalizedCode)) return;
      visited.add(normalizedCode);

      if (municipalityIndex.byCode.has(normalizedCode)) {
        result.add(normalizedCode);
        return;
      }

      const children = nodes.get(normalizedCode)?.children ?? [];
      [...children].forEach(walk);
    }

    walk(areaCode);
    return [...result];
  }

  function getAreaName(areaCode) {
    const code = String(areaCode ?? "");
    return nodes.get(code)?.name
      ?? municipalityIndex.byCode.get(code)?.name
      ?? "";
  }

  function getDisplayAreaCodes(areaCode) {
    const normalizedCode = String(areaCode ?? "");
    const class10Children = [...(nodes.get(normalizedCode)?.children ?? [])]
      .map((code) => String(code))
      .filter((code) => code !== normalizedCode && nodes.get(code)?.buckets?.has("class10s"))
      .filter((code) => collectMunicipalityCodes(code).length > 0);
    if (class10Children.length > 0) return class10Children;
    const weeklyAreas = [...(weeklyToClass10.get(normalizedCode) ?? [])]
      .filter((code) => collectMunicipalityCodes(code).length > 0);
    return weeklyAreas.length > 0 ? weeklyAreas : [normalizedCode];
  }

  function getOfficeCode(areaCode) {
    const normalizedCode = String(areaCode ?? "");
    let currentCode = normalizedCode;
    if (!nodes.has(currentCode)) {
      currentCode = [...nodes.keys()].find((code) =>
        nodes.get(code)?.buckets?.has("class20s")
        && code.slice(0, 5) === normalizedCode.slice(0, 5)
      ) ?? "";
    }
    const visited = new Set();
    while (currentCode && !visited.has(currentCode)) {
      visited.add(currentCode);
      const node = nodes.get(currentCode);
      if (node?.buckets?.has("offices")) return currentCode;
      currentCode = String(node?.parent ?? "");
    }
    return "";
  }

  return { collectMunicipalityCodes, getAreaName, getDisplayAreaCodes, getOfficeCode };
}

export function buildNoWaveTideIndex(noWaveTideConst = {}) {
  return {
    wave: buildNoWaveTideCodeSet(noWaveTideConst.wave),
    tide: buildNoWaveTideCodeSet(noWaveTideConst.tide)
  };
}

function buildNoWaveTideCodeSet(entry = {}) {
  const codes = new Set();
  (entry.class10s ?? []).forEach((code) => codes.add(String(code)));
  (entry.class15s ?? []).forEach((code) => codes.add(String(code)));
  Object.values(entry.class20s ?? {}).flat().forEach((code) => codes.add(String(code)));
  return codes;
}

function expandToMunicipalityCodes(areaCode, municipalityIndex) {
  const direct = municipalityIndex.byCode.get(areaCode);
  if (direct) return [direct];
  return municipalityIndex.byParentCode.get(areaCode) ?? [{ code: areaCode, name: "" }];
}

export function buildEarlyWarningData(probabilityReports, municipalityIndex, areaHierarchy, noWaveTideIndex = {}) {
  const areasByCode = new Map();
  const reports = flattenProbabilityReports(probabilityReports)
    .sort((a, b) => new Date(a.reportDatetime).getTime() - new Date(b.reportDatetime).getTime());

  reports.forEach((report) => {
    (report.timeSeries ?? []).forEach((series) => {
      const slots = buildEarlyWarningSlots(series.timeDefines ?? []);
      (series.areas ?? []).forEach((area) => {
        const areaCode = String(area.code ?? "");
        if (!areaCode) return;

        const rows = buildEarlyWarningRows(area.properties ?? [], slots);
        if (rows.length === 0) return;

        areaHierarchy.getDisplayAreaCodes(areaCode).forEach((displayAreaCode) => {
          const municipalityCodes = areaHierarchy.collectMunicipalityCodes(displayAreaCode);
          if (municipalityCodes.length === 0) return;
          const rowsForArea = filterEarlyWarningRowsForArea(rows, displayAreaCode, noWaveTideIndex);
          if (rowsForArea.length === 0) return;

          const current = areasByCode.get(displayAreaCode) ?? {
            kind: "early",
            areaCode: displayAreaCode,
            sourceAreaCodes: [],
            areaName: areaHierarchy.getAreaName(displayAreaCode) || `エリア ${displayAreaCode}`,
            prefectureCode: displayAreaCode.slice(0, 2),
            prefecture: getPrefectureNameByCode(displayAreaCode),
            updatedAt: report.reportDatetime,
            level: "none",
            probabilities: [],
            rows: [],
            municipalityCodes: []
          };

          current.sourceAreaCodes = [...new Set([...current.sourceAreaCodes, areaCode])];
          current.updatedAt = chooseLatestTime(current.updatedAt, report.reportDatetime);
          current.rows = mergeEarlyWarningRows(current.rows, rowsForArea);
          current.probabilities = buildEarlyWarningSummary(current.rows);
          current.level = highestEarlyWarningLevel(current.probabilities);
          current.municipalityCodes = [...new Set([...current.municipalityCodes, ...municipalityCodes])];
          areasByCode.set(displayAreaCode, current);
        });
      });
    });
  });

  const areas = [...areasByCode.values()]
    .sort((a, b) =>
      earlySeverityValue(b.level) - earlySeverityValue(a.level) ||
      String(a.areaCode).localeCompare(String(b.areaCode), "ja")
    );
  const municipalityAreas = buildEarlyMunicipalityAreas(areas, municipalityIndex);
  const groups = buildEarlyWarningGroups(areas);
  const latestRawTime = reports.reduce((latest, report) => chooseLatestTime(latest, report.reportDatetime), "");
  const latestTime = parseJmaTime(latestRawTime) ?? latestRawTime;

  return {
    raw: probabilityReports,
    groups,
    areas,
    municipalityAreas,
    latestTime,
    updatedAt: latestTime || "未取得"
  };
}

function filterEarlyWarningRowsForArea(rows, areaCode, noWaveTideIndex = {}) {
  const code = String(areaCode ?? "");
  return rows.flatMap((row) => {
    if (row.type === "波浪" && noWaveTideIndex.wave?.has(code)) return [];
    if (row.type === "高潮" && noWaveTideIndex.tide?.has(code)) return [];
    if (!hasApplicableEarlyWarningSlots(row)) return [];

    if (row.type === "暴風(雪)" && EARLY_WARNING_WIND_ONLY_CLASS10_CODES.has(code)) {
      return [{ ...row, type: "暴風" }];
    }
    return [row];
  });
}

function hasApplicableEarlyWarningSlots(row) {
  return (row.slots ?? []).some((slot) => slot.available !== false);
}

function flattenProbabilityReports(probabilityReports) {
  return (probabilityReports ?? [])
    .flatMap((entry) => Array.isArray(entry) ? entry : [entry])
    .filter((report) => report?.reportDatetime && Array.isArray(report?.timeSeries));
}

function buildEarlyWarningRows(properties = [], slots = []) {
  return properties.flatMap((property) => {
    const type = normalizeEarlyWarningType(property?.type);
    if (!type) return [];

    const values = Array.isArray(property?.probabilities) ? property.probabilities : [];
    const rowSlots = slots.map((slot, index) => {
      const rawLabel = String(values[index] ?? "").trim();
      const label = normalizeEarlyProbability(rawLabel);
      return {
        ...slot,
        rawLabel,
        available: rawLabel !== "なし",
        label,
        level: earlyProbabilityLevel(label)
      };
    });

    return [{
      type,
      localName: "",
      slots: rowSlots
    }];
  });
}

function buildEarlyWarningSlots(timeDefines = []) {
  const times = timeDefines.map((value) => new Date(value).getTime());
  return timeDefines.map((value, index) => {
    const start = times[index];
    const next = times[index + 1];
    const valid = Number.isFinite(start);
    // Compute the JST day and hour once; each slot is reused across area rows.
    const jst = new Date(start + JST_OFFSET_MS);
    const startHour = valid ? jst.getUTCHours() : 0;
    const durationHours = Number.isFinite(next)
      ? Math.max(1, Math.round((next - start) / (60 * 60 * 1000)))
      : 24 - startHour;
    const endHour = Math.min(24, startHour + durationHours);
    const day = jst.getUTCDate();
    const displayLabel = durationHours >= 23 ? `${day}日`
      : `${day}日 ${String(startHour).padStart(2, "0")}-${String(endHour).padStart(2, "0")}`;
    return {
      time: value,
      duration: `PT${durationHours}H`,
      displayLabel: valid ? displayLabel : "--",
      isDaily: valid && startHour === 0 && durationHours >= 23,
      dateKey: valid ? jst.toISOString().slice(0, 10) : String(value ?? "")
    };
  });
}

export function normalizeEarlyWarningType(type) {
  return normalizeWeatherHazardType(type);
}

function normalizeWeatherHazardType(type) {
  const text = String(type ?? "");
  if (!text) return "";
  if (text.includes("土砂災害")) return "土砂災害";
  if (text.includes("河川氾濫")) return "河川氾濫";
  if (text.includes("洪水")) return "洪水";
  if (text.includes("大雨") || text.includes("雨の")) return "大雨";
  if (text.includes("風（風雪）") || text.includes("風(風雪)")) return "暴風(雪)";
  if (text.includes("暴風雪") || text.includes("風雪")) return "暴風雪";
  if (text.includes("暴風") || text.includes("強風") || text.includes("風")) return "暴風";
  if (text.includes("着雪")) return "着雪";
  if (text.includes("大雪") || text.includes("雪")) return "大雪";
  if (text.includes("波浪") || text.includes("波")) return "波浪";
  if (text.includes("高潮") || text.includes("潮")) return "高潮";
  return text
    .replace("危険度", "")
    .replace("の警報級の可能性", "")
    .trim();
}

function normalizeEarlyProbability(value) {
  const text = String(value ?? "").trim();
  if (text === "高" || text === "中") return text;
  return "";
}

function earlyProbabilityLevel(label) {
  if (label === "高") return "high";
  if (label === "中") return "middle";
  return "none";
}

function mergeEarlyWarningRows(currentRows, nextRows) {
  const rowsByType = new Map(currentRows.map((row) => [row.type, { ...row, slots: [...row.slots] }]));

  nextRows.forEach((row) => {
    const current = rowsByType.get(row.type);
    if (!current) {
      rowsByType.set(row.type, { ...row, slots: [...row.slots] });
      return;
    }

    const slotsByKey = new Map(current.slots.map((slot) => [earlySlotKey(slot), slot]));
    row.slots.forEach((slot) => {
      const key = earlySlotKey(slot);
      const previous = slotsByKey.get(key);
      slotsByKey.set(key, chooseEarlyWarningSlot(previous, slot));
    });
    current.slots = [...slotsByKey.values()].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  });

  return normalizeEarlyWarningRows([...rowsByType.values()])
    .sort((a, b) => earlyWarningTypeOrder(a.type) - earlyWarningTypeOrder(b.type));
}

function earlySlotKey(slot) {
  return `${slot.time}|${slot.duration}`;
}

function chooseEarlyWarningSlot(previous, next) {
  if (!previous) return next;
  if (previous.available === false && next.available !== false) return next;
  if (earlySeverityValue(next.level) > earlySeverityValue(previous.level)) return next;
  return previous;
}

function normalizeEarlyWarningRows(rows) {
  const normalizedRows = rows.map((row) => ({ ...row, slots: [...(row.slots ?? [])] }));
  const coveredPartialDays = new Set();

  normalizedRows.forEach((row) => {
    row.slots.forEach((slot) => {
      if (!slot.isDaily) coveredPartialDays.add(slot.dateKey);
    });
  });

  normalizedRows.forEach((row) => {
    row.slots = row.slots.filter((slot) => !slot.isDaily || !coveredPartialDays.has(slot.dateKey));
  });

  syncDailyRainAndLandslideRows(normalizedRows);

  return normalizedRows.filter(hasApplicableEarlyWarningSlots);
}

function syncDailyRainAndLandslideRows(rows) {
  const rainRow = rows.find((row) => row.type === "大雨");
  const landslideRow = rows.find((row) => row.type === "土砂災害");
  if (!rainRow || !landslideRow) return;
  if (!hasApplicableEarlyWarningSlots(rainRow) || !hasApplicableEarlyWarningSlots(landslideRow)) return;

  const dailySlotsByKey = new Map();
  [rainRow, landslideRow].forEach((row) => {
    row.slots.forEach((slot) => {
      if (!slot.isDaily || slot.available === false) return;
      const key = earlySlotKey(slot);
      dailySlotsByKey.set(key, chooseEarlyWarningSlot(dailySlotsByKey.get(key), slot));
    });
  });

  if (dailySlotsByKey.size === 0) return;

  [rainRow, landslideRow].forEach((row) => {
    const slotsByKey = new Map(row.slots.map((slot) => [earlySlotKey(slot), slot]));
    dailySlotsByKey.forEach((slot, key) => {
      slotsByKey.set(key, chooseEarlyWarningSlot(slotsByKey.get(key), { ...slot }));
    });
    row.slots = [...slotsByKey.values()].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  });
}

function buildEarlyWarningSummary(rows) {
  const activeSummaries = rows
    .map((row) => {
      const level = highestEarlyWarningLevel(row.slots);
      if (level === "none") return null;
      return {
        type: row.type,
        label: row.slots.some((slot) => slot.level === "high") ? "高" : "中",
        level
      };
    })
    .filter(Boolean)
    .sort((a, b) =>
      earlySeverityValue(b.level) - earlySeverityValue(a.level) ||
      earlyWarningTypeOrder(a.type) - earlyWarningTypeOrder(b.type)
    );
  return activeSummaries.length > 0
    ? activeSummaries
    : [{ type: "今後の情報等に留意", label: "", level: "none" }];
}

function highestEarlyWarningLevel(items = []) {
  return items.reduce((current, item) =>
    earlySeverityValue(item.level) > earlySeverityValue(current) ? item.level : current
  , "none");
}

function earlySeverityValue(level) {
  if (level === "high") return 2;
  if (level === "middle") return 1;
  return 0;
}

function earlyWarningTypeOrder(type) {
  return ["大雨", "土砂災害", "大雪", "暴風(雪)", "暴風雪", "暴風", "波浪", "高潮"].indexOf(type) + 1 || 99;
}

function buildEarlyMunicipalityAreas(areas, municipalityIndex) {
  const municipalityAreasByCode = new Map();

  areas.forEach((area) => {
    area.municipalityCodes.forEach((municipalityCode) => {
      const previous = municipalityAreasByCode.get(municipalityCode);
      if (previous && earlySeverityValue(previous.level) >= earlySeverityValue(area.level)) return;
      municipalityAreasByCode.set(municipalityCode, {
        ...area,
        areaCode: municipalityCode,
        areaName: municipalityIndex.byCode.get(municipalityCode)?.name ?? area.areaName,
        displayAreaCode: area.areaCode,
        displayAreaName: area.areaName
      });
    });
  });

  return [...municipalityAreasByCode.values()];
}

function buildEarlyWarningGroups(areas) {
  const grouped = new Map();

  areas.forEach((area) => {
    if (!grouped.has(area.prefecture)) grouped.set(area.prefecture, []);
    grouped.get(area.prefecture).push(area);
  });

  return [...grouped.entries()]
    .map(([prefecture, areasInGroup]) => ({
      prefecture,
      level: highestEarlyWarningLevel(areasInGroup),
      count: areasInGroup.length,
      areas: areasInGroup
    }))
    .sort((a, b) =>
      earlySeverityValue(b.level) - earlySeverityValue(a.level) ||
      prefectureOrder(a.prefecture) - prefectureOrder(b.prefecture)
    );
}

function buildWarningGroups(activeAreas) {
  const grouped = new Map();

  activeAreas.forEach((area) => {
    if (!grouped.has(area.prefecture)) grouped.set(area.prefecture, []);
    grouped.get(area.prefecture).push(area);
  });

  return [...grouped.entries()]
    .map(([prefecture, areas]) => ({
      prefecture,
      level: highestSeverityLevel(areas.flatMap((area) => area.warnings)),
      count: areas.length,
      areas: areas
        .sort((a, b) =>
          severityRank(b.warnings) - severityRank(a.warnings) ||
          String(a.areaCode).localeCompare(String(b.areaCode), "ja")
        )
    }))
    .sort((a, b) =>
      severityValue(b.level) - severityValue(a.level) ||
      prefectureOrder(a.prefecture) - prefectureOrder(b.prefecture)
    );
}

function getMunicipalityAreas(report) {
  if (Array.isArray(report.items)) {
    return report.items.map((item) => ({
      code: item.code,
      name: item.name,
      warnings: item.warnings ?? []
    }));
  }

  if (Array.isArray(report.warning?.class20Items)) {
    return report.warning.class20Items.map((item) => ({
      code: item.areaCode,
      warnings: item.kinds ?? []
    }));
  }

  return report.areaTypes?.[1]?.areas ?? [];
}

function getLatestReportTime(warningReports) {
  const reports = Array.isArray(warningReports) ? warningReports : [];
  return reports.reduce((latest, report) => chooseLatestTime(latest, report.reportDatetime), "");
}

function chooseLatestTime(current, next) {
  if (!current) return next ?? "";
  if (!next) return current;
  return new Date(next).getTime() > new Date(current).getTime() ? next : current;
}

function prefectureOrder(prefecture) {
  const entry = Object.entries(PREFECTURE_NAMES).find(([, name]) => name === prefecture);
  return entry ? Number(entry[0]) : 99;
}

