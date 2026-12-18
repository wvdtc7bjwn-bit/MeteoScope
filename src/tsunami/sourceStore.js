import { parseJstDateTime } from "../utils/jstDateTime.js";
import { getHighestTsunamiLevel, getTsunamiForecastDeadline, getTsunamiLevelLabel } from "../tsunami.js";

export const tsunamiTime = value => parseJstDateTime(value);
export const tsunamiTimestamp = value => Date.parse(tsunamiTime(value) ?? "");
export const tsunamiDisplayTime = value => {
  const date = tsunamiTime(value);
  return date ? new Intl.DateTimeFormat("ja-JP", { timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false }).format(new Date(date)) : "";
};
const text = value => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
const waveHeight = wave => text(wave?.text) || (wave?.height != null && Number.isFinite(Number(wave.height)) && Number(wave.height) >= 0 ? `${Number(wave.height)}m` : "");
const waveData = wave => ({
  reportedValueMeters: wave?.height != null && Number.isFinite(Number(wave.height)) && Number(wave.height) >= 0 ? Number(wave.height) : null,
  text: text(wave?.text), condition: text(wave?.condition), heightCondition: text(wave?.heightCondition)
});
const eventIds = value => (Array.isArray(value) ? value : [value]).map(text).filter(Boolean);
const levels = {MajorWarning:"major-warning",Warning:"warning",Watch:"advisory"};
const wolfxLevels = { major_warning: "major-warning", warning: "warning", advisory: "advisory", forecast: "forecast", cleared: "none", none: "none" };
const activeWolfxStatus = status => status === "active" || status === "forecast_only";
// Display the official cancellation briefly; this never expires an active warning.
const CANCELLATION_NOTICE_MS = 30 * 60 * 1000;
export function isWolfxTsunamiPayload(payload) {
  return Array.isArray(payload?.observations)&&typeof payload.trusted==="boolean"
    && ["uninitialized","unknown","active","forecast_only","cleared","expired","none_reported"].includes(payload.status);
}
export function normalizeP2pTsunami(payload, {now=Date.now(), history=false}={}) {
  if (Number(payload?.code)!==552 || typeof payload.cancelled!=="boolean" || payload.test || payload.training) return null;
  const time = tsunamiTime(payload.issue?.time), stamp=tsunamiTimestamp(time);
  // A historic packet is not proof that an old warning is still in effect.
  if (!Number.isFinite(stamp) || stamp>now+120000 || history && now-stamp>86400000) return null;
  if (!payload.cancelled && !Array.isArray(payload.areas)) return null;
  const areas = payload.cancelled ? [] : payload.areas.filter(area=>area&&typeof area==="object").map(area=>({
    code:"",name:text(area.name),level:levels[area.grade]??"unknown",
    grade:({MajorWarning:"大津波警報",Warning:"津波警報",Watch:"津波注意報"})[area.grade]??"発表内容不明",
    height:text(area.maxHeight?.description) || (area.maxHeight?.value!=null && Number.isFinite(Number(area.maxHeight.value))&&Number(area.maxHeight.value)>=0?`${Number(area.maxHeight.value)}m`:""),
    arrivalTime:tsunamiDisplayTime(area.firstHeight?.arrivalTime),
    arrivalCondition:text(area.firstHeight?.condition)||(area.immediate?"ただちに津波来襲と予測":""),heightCondition:""
  })).filter(area=>area.name||area.code);
  if (!payload.cancelled && !areas.length) return null;
  return {id:text(payload.id),source:"p2p",reportTimeRaw:time,issuedAtRaw:tsunamiTime(payload.time),eventIds:[],areas,
    corrected:payload.issue?.correct==="Correct",status:payload.cancelled?"cleared":"issued",isCancellation:payload.cancelled,
    title:"津波警報・注意報",headline:payload.cancelled?"津波警報・注意報は解除されました。":"",sourceUrls:["https://www.p2pquake.net/"]};
}
export function normalizeXmlTsunami(report) {
  if (!report || report.training || !tsunamiTime(report.reportTimeRaw)) return null;
  return {...report,source:"xml",eventIds:eventIds(report.eventIds ?? report.eventId),corrected:report.status==="訂正",
    status:report.status==="取消"?"withdrawn":"issued",sourceUrls:report.url?[report.url]:[]};
}
export function normalizeWolfxObservations(payload,{now=Date.now()}={}) {
  if(!isWolfxTsunamiPayload(payload) || payload.trusted!==true || !Number.isFinite(Date.parse(payload.validUntil)) || Date.parse(payload.validUntil)<=now
      || !["active","forecast_only","cleared","expired","none_reported"].includes(payload.status))return null;
  const contextIds=eventIds(payload.report?.eventIds);
  return payload.observations.flatMap(report=>{
    if(!report||!["VTSE51","VTSE52"].includes(report.product)||!tsunamiTime(report.time)||!["issued","corrected","cancelled"].includes(report.status))return [];
    const offshore=report.product==="VTSE52";
    const normalizeArea = area =>
      (Array.isArray(area?.stations)?area.stations:offshore?[area]:[]).filter(station=>station&&(station.code||station.name)).map(station=>({
        id:text(station.code)||`${text(area.code)}:${text(station.name)}`,stationCode:text(station.code),stationName:text(station.name)||text(station.code),
        areaCode:offshore?"":text(area.code),areaName:offshore?"":text(area.name),offshore,
        arrivalTime:tsunamiDisplayTime(station.firstWave?.time),arrivalCondition:text(station.firstWave?.condition||station.firstWave?.text),
        maxHeightTime:tsunamiDisplayTime(station.maxWave?.time),maxHeight:waveHeight(station.maxWave),
        maxHeightCondition:text(station.maxWave?.condition)==="重要"?"":text(station.maxWave?.condition),
        maxHeightTrend:text(station.maxWave?.heightCondition)==="上昇中"?"上昇中":"",
        firstWaveHeight:waveHeight(station.firstWave),firstWaveData:waveData(station.firstWave),firstWavePolarity:text(station.firstWave?.initial),
        maxWaveData:waveData(station.maxWave),
        highTideTime:tsunamiDisplayTime(station.highTide),sensor:text(station.sensor),agency:text(station.agency)
      }));
    const observations=(Array.isArray(report.observed)?report.observed:[]).flatMap(area=>normalizeArea(area));
    const estimated=(Array.isArray(report.estimated)?report.estimated:[]).map(area=>({
      areaCode:text(area.code),areaName:text(area.name),arrivalTime:tsunamiDisplayTime(area.firstWave?.time),
      arrivalCondition:text(area.firstWave?.condition||area.firstWave?.text),maxHeightTime:tsunamiDisplayTime(area.maxWave?.time),
      maxHeight:waveHeight(area.maxWave),maxHeightCondition:text(area.maxWave?.condition),maxWaveData:waveData(area.maxWave),estimated:true
    }));
    return [{id:text(report.id),source:"wolfx",xmlCode:report.product,reportTimeRaw:tsunamiTime(report.time),issuedAtRaw:tsunamiTime(report.issuedAt),
      eventIds:report.eventIds?eventIds(report.eventIds):contextIds,corrected:report.status==="corrected",cancelled:report.status==="cancelled",
      observations:offshore?[]:observations,offshoreObservations:offshore?observations:[],estimatedAreas:estimated,
      forecastAreas:(Array.isArray(report.areas)?report.areas:[]).map(area=>({areaCode:text(area.code),areaName:text(area.name),
        stations:(Array.isArray(area.stations)?area.stations:[]).map(station=>({code:text(station.code),name:text(station.name),
          highTideTime:tsunamiDisplayTime(station.highTide),arrivalTime:tsunamiDisplayTime(station.firstWave?.time),
          arrivalCondition:text(station.firstWave?.condition||station.firstWave?.text)}))})),validUntil:payload.validUntil}];
  });
}

function normalizeWolfxForecast(payload, now) {
  const report = payload.report;
  const reportTimeRaw = tsunamiTime(report?.time);
  if (report?.product !== "VTSE41" || !["issued", "corrected"].includes(report.status)
    || !reportTimeRaw || Date.parse(reportTimeRaw) > now + 120000) return null;

  const areas = (Array.isArray(payload.areas) ? payload.areas : []).flatMap(area => {
    const level = Object.hasOwn(wolfxLevels, area?.level) ? wolfxLevels[area.level] : "";
    const code = text(area?.code);
    const name = text(area?.name);
    if (!level || (!code && !name)) return [];
    return [{ code, name, level, grade:getTsunamiLevelLabel(level), gradeCode:text(area.kind),
      lastGradeCode:text(area.previousKind),height: waveHeight(area.maxWave),maxWaveData:waveData(area.maxWave),
      arrivalTime: tsunamiDisplayTime(area.firstWave?.time), arrivalCondition: text(area.firstWave?.condition || area.firstWave?.text), heightCondition: "",
      stations:(Array.isArray(area.stations)?area.stations:[]).map(station=>({
        code:text(station.code),name:text(station.name),highTideTime:tsunamiDisplayTime(station.highTide),
        arrivalTime:tsunamiDisplayTime(station.firstWave?.time),arrivalCondition:text(station.firstWave?.condition || station.firstWave?.text)
      })).filter(station=>station.code||station.name) }];
  });
  const level = getHighestTsunamiLevel(areas);
  const consistent = payload.status === "forecast_only" ? level === "forecast"
    : ["major-warning", "warning", "advisory"].includes(level);
  return {
    id: text(report.id), source: "wolfx", xmlCode: "VTSE41", reportTimeRaw, issuedAtRaw: tsunamiTime(report.issuedAt),
    validDateTimeRaw: payload.status === "forecast_only" ? tsunamiTime(report.validUntil) : null,
    eventIds: eventIds(report.eventIds),
    corrected: report.status === "corrected", status: "issued", title: text(report.title),
    areas: consistent ? areas : [], sourceUrls: ["https://wolfx.jp/docs/open-api/"],
    headline: text(payload.comments?.warning)
  };
}

function normalizeWolfxClearance(payload, now) {
  const report = payload.report;
  const reportTimeRaw = tsunamiTime(report?.time);
  if (payload.status !== "cleared" || report?.product !== "VTSE41"
    || !["issued", "corrected"].includes(report.status) || !reportTimeRaw
    || Date.parse(reportTimeRaw) > now + 120000 || !Array.isArray(payload.areas)
    || payload.areas.some(area => !["cleared", "none"].includes(area?.level))) return null;
  return {id:text(report.id),source:"wolfx",xmlCode:"VTSE41",reportTimeRaw,
    issuedAtRaw:tsunamiTime(report.issuedAt),eventIds:eventIds(report.eventIds),
    corrected:report.status==="corrected",status:"issued",isCancellation:true,areas:[],
    title:"津波警報・注意報",headline:"津波警報・注意報を解除",sourceUrls:["https://wolfx.jp/docs/open-api/"]};
}

// Compare official publication times, never arrival order, observed wave time,
// severity, or the transport hash. At the same time, compare corrections and issue times.
function comparePublication(next, previous) {
  const delta=tsunamiTimestamp(next.reportTimeRaw)-tsunamiTimestamp(previous.reportTimeRaw);
  if(delta)return delta;
  const correction = Number(Boolean(next.corrected)) - Number(Boolean(previous.corrected));
  if(correction)return correction;
  const issued=tsunamiTimestamp(next.issuedAtRaw)-tsunamiTimestamp(previous.issuedAtRaw);
  return Number.isFinite(issued) ? issued : 0;
}

function newer(next,previous,{alert=false}={}) {
  if(!previous)return true;
  const delta = comparePublication(next, previous);
  if(delta)return delta>0;
  const priority=source=>alert?(source==="p2p"?2:1):(source==="xml"?2:1);
  return priority(next.source)>priority(previous.source);
}

function matchesForecast(forecast, report) {
  return Boolean(forecast && report && comparePublication(forecast, report) === 0
    && (!forecast.eventIds.length || !report.eventIds.length || forecast.eventIds.some(id => report.eventIds.includes(id))));
}

export function createTsunamiSourceStore({now=()=>Date.now()}={}) {
  let alert=null,cycleStart=-Infinity,connection="stopped",wolfxConnection="loading",xmlStatus="loading",revision=0,wolfxVerifiedUntil=0,wolfxState="";
  let xmlForecast = null;
  let wolfxForecast = null;
  let wolfxClearance = null;
  let wolfxNoneConfirmed = false;
  let wolfxNoneReportTime = NaN;
  let rolledOverClearanceTime = NaN;
  let wolfxHasCurrentReport = false;
  const observationReports=new Map();
  function acceptAlert(next) {
    if(!next||!Number.isFinite(tsunamiTimestamp(next.reportTimeRaw))||tsunamiTimestamp(next.reportTimeRaw)>now()+120000||!newer(next,alert,{alert:true}))return false;
    const unrelated=next.eventIds?.length&&alert?.eventIds?.length&&!next.eventIds.some(id=>alert.eventIds.includes(id));
    if(!alert || alert.isCancellation && !next.isCancellation || unrelated)cycleStart=tsunamiTimestamp(next.reportTimeRaw);
    alert=next; revision++; return true;
  }
  function acceptObservation(report) {
    if(!report||!["VTSE51","VTSE52"].includes(report.xmlCode)||!Number.isFinite(tsunamiTimestamp(report.reportTimeRaw))||tsunamiTimestamp(report.reportTimeRaw)>now()+120000)return false;
    const channels=["observations","offshoreObservations","estimatedAreas","forecastAreas"];
    let changed=false;
    for(const channel of channels){
      if(!report.cancelled && !report[channel]?.length)continue;
      const key=`${report.xmlCode}:${[...(report.eventIds??[])].sort().join(",")}:${channel}`;
      const previous=observationReports.get(key);
      if(!newer(report,previous)){
        if(report.source==="wolfx"&&previous?.source==="wolfx"&&report.id===previous.id&&report.reportTimeRaw===previous.reportTimeRaw&&report.cancelled===previous.cancelled&&report.corrected===previous.corrected&&Date.parse(report.validUntil)>Date.parse(previous.validUntil)){
          const wasStale=Date.parse(previous.validUntil)<=now();
          previous.validUntil=report.validUntil;
          if(wasStale){revision++;changed=true;}
        }
        continue;
      }
      observationReports.set(key,{...report,channel,
        observations:channel==="observations"?report.observations:[],
        offshoreObservations:channel==="offshoreObservations"?report.offshoreObservations:[],
        estimatedAreas:channel==="estimatedAreas"?report.estimatedAreas:[],
        forecastAreas:channel==="forecastAreas"?report.forecastAreas:[]});
      revision++;changed=true;
    }
    while(observationReports.size>128)observationReports.delete(observationReports.keys().next().value);
    return changed;
  }
  return {
    get revision(){return revision;},
    acceptP2p(payload,options) {return acceptAlert(normalizeP2pTsunami(payload,{now:now(),...options}));},
    acceptXml(reports,{status="available"}={}) {
      if(xmlStatus!==status){xmlStatus=status;revision++;}let changed=false;
      if(status==="unavailable")return false;
      for(const raw of reports??[]){
        const report=normalizeXmlTsunami(raw);if(!report)continue;
        if(report.xmlCode==="VTSE41"){
          if(!report.areas?.length&&report.status!=="withdrawn"&&!/解除/u.test(report.headline??""))continue;
          const areas = report.areas ?? [];
          const isCancellation = report.status !== "withdrawn"
            && (areas.length ? areas.every(area => area.level === "none") : /解除/u.test(report.headline ?? ""));
          const forecast = {...report, isCancellation};
          const accepted = acceptAlert(forecast);
          // P2P 552 omits the event ID and hypocenter. Only the XML for the
          // same publication can identify the earthquake behind that alert.
          const confirmsWolfx = matchesForecast(forecast, wolfxForecast) && !matchesForecast(xmlForecast, wolfxForecast)
            && (!alert || comparePublication(forecast, alert) >= 0);
          if (tsunamiTimestamp(forecast.reportTimeRaw) <= now() + 120000 && (accepted || confirmsWolfx
            || matchesForecast(forecast, alert) && newer(forecast, xmlForecast, {alert:true}))) {
            xmlForecast = forecast;
            if (!accepted) revision++;
            changed = true;
          }
        }
        else changed=acceptObservation({...report,cancelled:report.status==="withdrawn"})||changed;
      }
      return changed;
    },
    acceptWolfx(payload) {
      const receivedAt = now();
      if (!isWolfxTsunamiPayload(payload)) return false;
      const clearance = normalizeWolfxClearance(payload, receivedAt);
      const report = clearance || normalizeWolfxForecast(payload, receivedAt);
      if (report && wolfxForecast && comparePublication(report, wolfxForecast) < 0) return false;
      const reports=normalizeWolfxObservations(payload,{now:receivedAt});
      if(!reports){
        // An explicit loss of trust revokes the old response immediately,
        // even if its previously supplied validity deadline is still ahead.
        if(wolfxVerifiedUntil!==0){
          wolfxVerifiedUntil=0;wolfxState="";revision++;return true;
        }
        return false;
      }
      const noneConfirmed = payload.status === "none_reported" && Array.isArray(payload.areas)
        && payload.areas.every(area => ["none", "cleared"].includes(area?.level));
      const clearanceChanged = JSON.stringify(wolfxClearance) !== JSON.stringify(clearance)
        || wolfxNoneConfirmed !== noneConfirmed || !Object.is(wolfxNoneReportTime, tsunamiTimestamp(payload.report?.time));
      wolfxClearance = clearance;
      wolfxNoneConfirmed = noneConfirmed;
      wolfxNoneReportTime = tsunamiTimestamp(payload.report?.time);
      const acceptedClearance = clearance ? acceptAlert(clearance) : false;
      const forecast = activeWolfxStatus(payload.status) ? report : null;
      let changed=acceptedClearance||clearanceChanged||wolfxVerifiedUntil<=receivedAt||wolfxState!==payload.status||wolfxHasCurrentReport!==Boolean(forecast);
      if (forecast && JSON.stringify(forecast) !== JSON.stringify(wolfxForecast)) {
        wolfxForecast = forecast;
        changed = true;
      }
      wolfxHasCurrentReport = Boolean(forecast);
      if (changed) revision++;
      wolfxState=payload.status;
      const validUntil = Date.parse(payload.validUntil);
      if (wolfxVerifiedUntil !== validUntil) {
        wolfxVerifiedUntil = validUntil;
        revision++;
      }
      for(const report of reports)changed=acceptObservation(report)||changed;return changed;
    },
    setConnection(status){if(connection!==status){connection=status;revision++;}},
    setWolfxConnection(status){if(wolfxConnection!==status){wolfxConnection=status;revision++;return true;}return false;},
    invalidateTime() {revision++;},
    snapshot() {
      const timestamp = now();
      const wolfxCurrent = wolfxVerifiedUntil > timestamp;
      const matchingXml = matchesForecast(xmlForecast, wolfxForecast) ? xmlForecast : null;
      const publicationOrder = wolfxForecast && alert ? comparePublication(wolfxForecast, alert) : 1;
      const unresolved = Boolean(wolfxForecast && !matchingXml
        && (publicationOrder > 0 || publicationOrder === 0 && !alert?.isCancellation && alert?.status !== "withdrawn"));
      const confirmed = matchingXml && (publicationOrder > 0 || publicationOrder === 0 && alert?.source === "xml") ? matchingXml : alert;
      const confirmedDeadline = getTsunamiForecastDeadline(confirmed);
      const confirmedExpired = confirmedDeadline <= timestamp;
      const confirmedAlertActive = confirmed && !["none", "unknown"].includes(getHighestTsunamiLevel(confirmed.areas))
        && confirmed.status !== "withdrawn" && !confirmedExpired;
      const wolfxHasSignal = wolfxCurrent && activeWolfxStatus(wolfxState);
      const wolfxReportExpiresAt = tsunamiTimestamp(wolfxForecast?.validDateTimeRaw);
      const wolfxReportExpired = wolfxReportExpiresAt <= timestamp;
      const awaitingXml = wolfxHasSignal && (wolfxHasCurrentReport
        ? unresolved && !wolfxReportExpired
        : !alert?.isCancellation && !confirmedAlertActive);
      const useWolfx = awaitingXml && wolfxHasCurrentReport && wolfxForecast.areas.length > 0;
      const showExpiredWolfx = unresolved && wolfxReportExpired && wolfxForecast.areas.length > 0 && !confirmedAlertActive;
      const currentAlert = useWolfx || showExpiredWolfx ? wolfxForecast : confirmed;
      const cancellationDeadline = currentAlert?.isCancellation
        ? tsunamiTimestamp(currentAlert.reportTimeRaw) + CANCELLATION_NOTICE_MS : NaN;
      const clearanceTime = tsunamiTimestamp(wolfxClearance?.reportTimeRaw);
      const confirmsCurrentClearance = wolfxCurrent && currentAlert?.isCancellation && !unresolved
        && (wolfxState === "none_reported" && wolfxNoneConfirmed
          && (!Number.isFinite(wolfxNoneReportTime) || wolfxNoneReportTime >= tsunamiTimestamp(currentAlert.reportTimeRaw)) || wolfxState === "cleared"
          && clearanceTime >= tsunamiTimestamp(currentAlert.reportTimeRaw));
      if (confirmsCurrentClearance && cancellationDeadline <= timestamp)
        rolledOverClearanceTime = tsunamiTimestamp(currentAlert.reportTimeRaw);
      const previouslyRolledOver = Boolean(currentAlert?.isCancellation
        && rolledOverClearanceTime === tsunamiTimestamp(currentAlert.reportTimeRaw));
      const deadlines = [
        // Include cached official data while waiting on a newer report.
        confirmedDeadline,
        awaitingXml && wolfxHasCurrentReport ? wolfxReportExpiresAt : NaN,
        awaitingXml ? wolfxVerifiedUntil : NaN,
        confirmsCurrentClearance ? cancellationDeadline : NaN,
        confirmsCurrentClearance ? wolfxVerifiedUntil : NaN
      ].filter(deadline => deadline > timestamp);
      const state = {tsunamiRevision:revision,tsunamiAwaitingXml:awaitingXml,tsunamiNextDeadline:deadlines.length ? Math.min(...deadlines) : null};
      if (awaitingXml && !useWolfx && !confirmedAlertActive && (wolfxHasCurrentReport || alert)) {
        return {...state,tsunami:null,tsunamiStatus:"checking"};
      }
      if (unresolved && !awaitingXml && !showExpiredWolfx && !confirmedAlertActive) {
        return {...state,tsunami:null,tsunamiStatus:"unavailable"};
      }
      // Keep the expired report for publication ordering. Assess newer Wolfx
      // signals first so an older forecast cannot mask a pending bulletin.
      if (currentAlert === confirmed && confirmedExpired) {
        const status = ["available", "none"].includes(xmlStatus) ? "not-reported" : "unavailable";
        return {...state,tsunami:null,tsunamiStatus:status};
      }
      const forecast = currentAlert?.source === "xml" ? currentAlert
        : matchesForecast(xmlForecast, currentAlert) ? xmlForecast : null;
      const alertEventIds = forecast?.eventIds ?? currentAlert?.eventIds ?? [];
      const observationCycleStart = currentAlert?.source === "wolfx" ? tsunamiTimestamp(currentAlert.reportTimeRaw) : cycleStart;
      let originReport = forecast;
      const rows=new Map();
      const estimatedRows=new Map();
      const forecastRows=new Map();
      for(const report of observationReports.values()){
        if(report.cancelled)continue;
        const superseded=[...observationReports.values()].some(other=>other!==report&&other.xmlCode===report.xmlCode&&other.channel===report.channel&&newer(other,report)
          && (!(other.eventIds?.length&&report.eventIds?.length)||other.eventIds.some(id=>report.eventIds.includes(id))));
        if(superseded)continue;
        const known = alertEventIds.length && report.eventIds?.length;
        if(known ? !report.eventIds.some(id=>alertEventIds.includes(id)) : tsunamiTimestamp(report.reportTimeRaw)<observationCycleStart)continue;
        if (report.source === "xml" && (!currentAlert || known) && report.earthquakes?.length
          && (!originReport?.earthquakes?.length || newer(report, originReport))) {
          originReport = report;
        }
        for(const row of [...(report.observations??[]),...(report.offshoreObservations??[])]){
          const key=`${row.offshore?"offshore":"coastal"}:${row.stationCode||row.id||row.stationName}`;
          const previous=rows.get(key);
          if(!previous||newer(report,previous.report))rows.set(key,{row,report});
        }
        for(const row of report.estimatedAreas??[]){
          const key=row.areaCode||row.code||row.areaName||row.name;
          const previous=estimatedRows.get(key);
          if(key&&(!previous||newer(report,previous.report)))estimatedRows.set(key,{row,report});
        }
        for(const row of report.forecastAreas??[]){
          const key=row.areaCode||row.areaName;
          const previous=forecastRows.get(key);
          if(key&&(!previous||newer(report,previous.report)))forecastRows.set(key,{row,report});
        }
      }
      const observations=[...rows.values()].map(({row,report})=>({...row,reportTimeRaw:report.reportTimeRaw,reportTime:tsunamiDisplayTime(report.reportTimeRaw),source:report.source,
        stale:report.source==="wolfx"&&(!wolfxCurrent||Date.parse(report.validUntil)<=timestamp) || report.source==="xml"&&xmlStatus==="unavailable"}));
      // An official cancellation is history after the notice period only when
      // Wolfx still confirms the current state. Observation products stay visible.
      if (confirmsCurrentClearance && cancellationDeadline <= timestamp) {
        if (!observations.length && !estimatedRows.size && !forecastRows.size)
          return {...state,tsunami:null,tsunamiStatus:"not-reported"};
      }
      if (previouslyRolledOver && !confirmsCurrentClearance && !observations.length && !estimatedRows.size && !forecastRows.size)
        return {...state,tsunami:null,tsunamiStatus:"unavailable"};
      if(!currentAlert && !observations.length && !estimatedRows.size && !forecastRows.size){
        const status=awaitingXml ? "checking"
          : xmlStatus==="none"||wolfxCurrent&&(wolfxState==="none_reported"&&wolfxNoneConfirmed||wolfxState==="cleared"&&wolfxClearance)?"not-reported":xmlStatus==="loading"?"loading":"unavailable";
        return {...state,tsunami:null,tsunamiStatus:status};
      }
      const withdrawn=currentAlert?.status==="withdrawn";
      const areas=withdrawn?[]:(currentAlert?.areas??[]);
      const level=withdrawn||!currentAlert?"unknown":getHighestTsunamiLevel(areas);
      const cancellationIsHistorical = previouslyRolledOver;
      const expired=showExpiredWolfx;
      const coastal=observations.filter(o=>!o.offshore),offshore=observations.filter(o=>o.offshore);
      const updateNotice = previouslyRolledOver && !confirmsCurrentClearance ? "現在の発表状況を確認できません。観測情報は最終受信分です。"
        : useWolfx ? "Wolfxの速報を表示しています。気象庁XMLで照合中です。"
        : awaitingXml ? "新しい津波情報を気象庁XMLで照合中です。"
        : wolfxConnection==="error" ? "Wolfxのリアルタイム受信を再接続中です。気象庁XMLの取得は継続しています。"
        : connection!=="connected"&&currentAlert?.source==="p2p"?"リアルタイム受信を確認中です。最後に受信した発表を表示しています。":"";
      return {...state,tsunamiStatus:"available",tsunami:{...currentAlert,id:currentAlert?.id||"observations",eventId:alertEventIds[0]||"",title:currentAlert?.title||"津波観測情報",
        reportTime:tsunamiDisplayTime(currentAlert?.reportTimeRaw),reportTimeRaw:currentAlert?.reportTimeRaw||"",areas:expired?[]:areas,awaitingXml,
        earthquakes: withdrawn || expired || forecast?.status === "withdrawn" ? [] : originReport?.earthquakes ?? [],
        highestLevel:expired?"unknown":level,expired,isActive:!expired&&["major-warning","warning","advisory"].includes(level),isCancellation:!expired&&!cancellationIsHistorical&&Boolean(currentAlert?.isCancellation),
        headline:withdrawn?"津波情報が取り消されています。最新の発表を確認してください。":expired?"津波予報の有効期限を過ぎています。解除を意味しません。":currentAlert?.headline||"",
        updateNotice,
        observations:coastal,offshoreObservations:offshore,
        estimatedAreas:[...estimatedRows.values()].map(({row,report})=>({...row,reportTime:tsunamiDisplayTime(report.reportTimeRaw)})),
        forecastAreas:[...forecastRows.values()].map(({row,report})=>({...row,reportTime:tsunamiDisplayTime(report.reportTimeRaw)})),
        mapFeatures:[]}};
    }
  };
}
