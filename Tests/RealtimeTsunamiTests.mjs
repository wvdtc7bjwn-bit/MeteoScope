import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createTsunamiSourceStore,normalizeP2pTsunami,normalizeWolfxObservations} from '../src/tsunami/sourceStore.js';
import {createRealtimeEarthquakeClient} from '../src/earthquake/realtimeEarthquake.js';
import {createWolfxTsunamiObservationClient} from '../src/tsunami/wolfxObservations.js';
import {mergeRefreshedData} from '../src/app/refreshedData.js';
import {attachTsunamiMapData,buildTsunamiAreaLookup,buildTsunamiStationLookup} from '../src/jma/earthquakeXml.js';
const base=Date.parse('2026-11-18T01:00:00Z'), t=n=>new Date(base+n*60000).toISOString();let now=base+120*60000;
const p2p=(n,grade='Warning')=>({code:552,id:`p${n}`,time:t(n),issue:{time:t(n),type:'Focus'},cancelled:grade==='cleared',areas:grade==='cleared'?[]:[{name:'青森県太平洋沿岸',grade,maxHeight:{description:'３ｍ',value:3}}]});
const xml=(n,level='warning')=>({id:`x${n}`,xmlCode:'VTSE41',eventId:'E1',reportTimeRaw:t(n),status:'発表',areas:[{code:'201',name:'青森県太平洋沿岸',level,grade:level==='none'?'津波警報解除':'津波警報'}]});
const obs=(n,height='1m',extra={})=>({id:`o${n}`,source:'xml',xmlCode:'VTSE51',eventId:'E1',reportTimeRaw:t(n),status:'発表',areas:[],observations:[{id:'021001',stationCode:'021001',stationName:'八戸',maxHeight:height,maxHeightTime:t(n),offshore:false}],offshoreObservations:[],...extra});
const wolf=(n,height=1,extra={})=>({trusted:true,status:'active',validUntil:t(200),areas:[],report:{product:'VTSE41',eventIds:['E1']},observations:[{id:`w${n}`,product:'VTSE51',time:t(n),status:'issued',observed:[{code:'201',name:'青森県太平洋沿岸',stations:[{code:'021001',name:'八戸',maxWave:{height,time:t(n)}}]}]}],...extra});
const risingWolf=wolf(2);risingWolf.observations[0].observed[0].stations[0].maxWave.heightCondition='上昇中';
assert.equal(normalizeWolfxObservations(risingWolf,{now})[0].observations[0].maxHeightTrend,'上昇中');
const observingWolf=wolf(2);observingWolf.observations[0].observed[0].stations[0].maxWave={condition:'観測中'};
assert.equal(normalizeWolfxObservations(observingWolf,{now})[0].observations[0].maxHeightCondition,'観測中');
const store=createTsunamiSourceStore({now:()=>now});store.setConnection('connected');
const wolfxReconnectNotice=createTsunamiSourceStore({now:()=>now});
wolfxReconnectNotice.acceptXml([xml(1)]);
wolfxReconnectNotice.setWolfxConnection('error');
assert.equal(wolfxReconnectNotice.snapshot().tsunami.updateNotice,'','Wolfx reconnect status is not displayed for an available XML warning');
assert(store.acceptP2p(p2p(1)));
assert.equal(store.snapshot().tsunami.highestLevel,'warning');
assert.equal(store.acceptP2p(p2p(0,'Watch')),false);
assert.equal(store.acceptXml([xml(0,'none')]),false,'an older XML all-clear cannot replace a live warning');
assert(store.acceptWolfx(wolf(2)));
assert.equal(store.snapshot().tsunami.observations[0].maxHeight,'1m');
assert.equal(store.snapshot().tsunami.reportTimeRaw,t(1),'observation issue time must not advance the warning watermark');
store.acceptXml([obs(1,'0.2m')]);
assert.equal(store.snapshot().tsunami.observations[0].maxHeight,'1m','late XML cannot replace newer Wolfx observation');
store.acceptXml([obs(3,'0.6m')]);
assert.equal(store.snapshot().tsunami.observations[0].maxHeight,'0.6m','a newer correction can legitimately reduce a measured value');
store.acceptWolfx(wolf(3,9));
assert.equal(store.snapshot().tsunami.observations[0].source,'xml','XML wins observation ties');
assert(store.acceptP2p(p2p(4,'cleared')));
const clear=store.snapshot();
store.acceptWolfx(wolf(5,1.2));store.acceptXml([xml(1),obs(2,'9m')]);store.acceptP2p(p2p(3),{history:true});
assert.equal(store.snapshot().tsunami.isCancellation,true,'observations, old XML and reconnected history never reactivate warnings');
store.setConnection('disconnected');assert.match(store.snapshot().tsunami.updateNotice,/最後に受信/);
assert.equal(store.snapshot().tsunami.isCancellation,true);
assert(store.acceptP2p(p2p(7,'Watch')));assert.equal(store.snapshot().tsunami.observations.length,0,'a new cycle cannot inherit old observations without matching event IDs');
store.acceptWolfx(wolf(8,0));assert.equal(store.snapshot().tsunami.observations[0].maxHeight,'0m');
assert.equal(store.snapshot().tsunami.highestLevel,'advisory','observation-only Wolfx updates preserve the warning');
for(const patch of [{trusted:false},{status:'unknown'},{status:'uninitialized'},{validUntil:t(100)},{validUntil:null}]) {
  assert.equal(normalizeWolfxObservations(wolf(9,9,patch),{now}),null);
  store.acceptWolfx(wolf(9,9,patch));
  assert.notEqual(store.snapshot().tsunami.observations[0]?.maxHeight,'9m','invalid observations are never adopted');
}
store.acceptWolfx(wolf(10,1,{status:'cleared'}));assert.equal(store.snapshot().tsunami.highestLevel,'advisory','Wolfx cleared status cannot erase P2P warnings');
const cancel=wolf(11);cancel.observations[0].status='cancelled';store.acceptWolfx(cancel);
assert.equal(store.snapshot().tsunami.observations.length,0,'product cancellation tombstone prevents old alternate-source values from resurfacing');
store.acceptXml([obs(9,'99m')]);assert.equal(store.snapshot().tsunami.observations.length,0);
store.acceptXml([obs(12,'1.5m')]);assert.equal(store.snapshot().tsunami.observations[0].maxHeight,'1.5m');
assert.equal(normalizeP2pTsunami(p2p(-2000),{now,history:true}),null);
assert.equal(normalizeP2pTsunami({...p2p(20),cancelled:false,areas:[]},{now}),null);
assert.equal(normalizeP2pTsunami({...p2p(20),training:true},{now}),null);
assert.equal(normalizeP2pTsunami(p2p(1000),{now}),null);
const restricted=wolf(13);restricted.observations[0].estimated=restricted.observations[0].observed;restricted.observations[0].observed=[];
assert.equal(normalizeWolfxObservations(restricted,{now})[0].observations.length,0,'coastal estimates are not labeled as observations');
const detailed=wolf(14,1,{areas:[{code:'201',name:'青森県太平洋沿岸',level:'advisory',kind:'62',previousKind:'71',
  firstWave:{condition:'第１波の到達を確認'},maxWave:{text:'１ｍ'}}]});
detailed.report={product:'VTSE41',id:'forecast-14',time:t(14),issuedAt:t(14),status:'issued',eventIds:['E1']};
detailed.observations=[{id:'coast-14',product:'VTSE51',time:t(14),status:'issued',eventIds:['E1'],
  areas:[{code:'201',name:'青森県太平洋沿岸',stations:[{code:'20101',name:'八戸',highTide:t(30),firstWave:{time:t(20)}}]}],
  observed:[{code:'201',name:'青森県太平洋沿岸',stations:[{code:'20101',name:'八戸',firstWave:{time:t(16),initial:'押し'},maxWave:{text:'０．４ｍ',heightCondition:'上昇中'}}]}]},
  {id:'offshore-14',product:'VTSE52',time:t(15),status:'issued',eventIds:['E1'],
   observed:[{code:'',name:'',stations:[{code:'20190',name:'青森八戸沖',sensor:'ＧＰＳ波浪計',firstWave:{initial:'引き'},maxWave:{text:'１ｍ'}}]}],
   estimated:[{code:'201',name:'青森県太平洋沿岸',firstWave:{condition:'既に到達と推定'},maxWave:{text:'１０ｍ超',condition:'重要'}}]}];
const detailReports=normalizeWolfxObservations(detailed,{now});
assert.equal(detailReports[0].forecastAreas[0].stations[0].highTideTime.length>0,true);
assert.equal(detailReports[0].observations[0].firstWavePolarity,'押し');
const unidentifiedWolf = structuredClone(detailed);
unidentifiedWolf.observations[0].observed[0].stations[0].firstWave = {condition:'第１波識別不能'};
const unidentifiedRow = normalizeWolfxObservations(unidentifiedWolf,{now})[0].observations[0];
assert.equal(unidentifiedRow.arrivalCondition,'第１波識別不能');
assert.equal(unidentifiedRow.arrivalTime,'');
assert.equal(unidentifiedRow.maxHeight,'０．４ｍ');
assert.equal(detailReports[1].offshoreObservations[0].sensor,'ＧＰＳ波浪計');
assert.equal(detailReports[1].estimatedAreas[0].maxHeight,'１０ｍ超');
assert.equal(detailReports[1].estimatedAreas[0].maxWaveData.text,'１０ｍ超');
const detailStore=createTsunamiSourceStore({now:()=>now});detailStore.acceptWolfx(detailed);
const detailSnapshot=detailStore.snapshot().tsunami;
assert.equal(detailSnapshot.areas[0].gradeCode,'62');
assert.equal(detailSnapshot.forecastAreas[0].stations[0].name,'八戸');
assert.equal(detailSnapshot.offshoreObservations[0].stationName,'青森八戸沖');
assert.equal(detailSnapshot.estimatedAreas[0].maxHeight,'１０ｍ超');
const mixedClearance=createTsunamiSourceStore({now:()=>now});
mixedClearance.acceptWolfx({...detailed,areas:[...detailed.areas,{code:'202',name:'岩手県',level:'cleared',kind:'60'}]});
assert.equal(mixedClearance.snapshot().tsunami.highestLevel,'advisory');
assert.equal(mixedClearance.snapshot().tsunami.areas.find(area=>area.code==='202')?.level,'none','Wolfx partial clearances remain visible');
const partialStore=createTsunamiSourceStore({now:()=>now});
partialStore.acceptXml([xml(10),{...obs(11,'0.4m'),forecastAreas:[{areaCode:'201',areaName:'青森県太平洋沿岸',stations:[{code:'20101',name:'八戸'}]}]}]);
partialStore.acceptXml([{...obs(12,'0.8m'),observations:[],forecastAreas:[{areaCode:'201',areaName:'青森県太平洋沿岸',stations:[{code:'20102',name:'むつ'}]}]}]);
assert.equal(partialStore.snapshot().tsunami.observations[0].maxHeight,'0.4m','a station forecast update must not discard the prior measured wave');
assert.equal(partialStore.snapshot().tsunami.forecastAreas[0].stations[0].name,'むつ');
partialStore.acceptXml([{...obs(13,'0m'),status:'取消',observations:[],forecastAreas:[]}]);
assert.equal(partialStore.snapshot().tsunami.observations.length,0,'a cancelled VTSE51 clears its earlier observation');
assert.equal(partialStore.snapshot().tsunami.forecastAreas.length,0,'a cancelled VTSE51 clears its earlier station forecast');
const unrelated=createTsunamiSourceStore({now:()=>now});unrelated.acceptXml([xml(1),obs(2)]);unrelated.acceptXml([{...xml(4),eventId:'E2'}]);assert.equal(unrelated.snapshot().tsunami.observations.length,0);
const withdrawn={...xml(5),eventId:'E2',status:'取消'};unrelated.acceptXml([withdrawn]);assert.equal(unrelated.snapshot().tsunami.highestLevel,'unknown');assert.equal(unrelated.snapshot().tsunami.isCancellation,false,'report withdrawal differs from an all-clear');
const tsunamiEarthquake = { hypocenterName: '三陸沖', coordinates: [143.3, 39] };
const identifiedForecast = { ...xml(2), earthquakes: [tsunamiEarthquake] };
const causeStore = createTsunamiSourceStore({ now: () => now });
causeStore.acceptP2p(p2p(2));
assert.deepEqual(causeStore.snapshot().tsunami.earthquakes, []);
causeStore.acceptXml([identifiedForecast]);
assert.equal(causeStore.snapshot().tsunami.source, 'p2p');
assert.deepEqual(causeStore.snapshot().tsunami.earthquakes, [tsunamiEarthquake]);
causeStore.acceptP2p(p2p(4));
causeStore.acceptXml([{ ...obs(5), earthquakes: [tsunamiEarthquake] }]);
assert.deepEqual(causeStore.snapshot().tsunami.earthquakes, [], 'unmatched coast observations cannot identify the current alert');
causeStore.acceptXml([{ ...identifiedForecast, reportTimeRaw: t(4) }]);
assert.deepEqual(causeStore.snapshot().tsunami.earthquakes, [tsunamiEarthquake]);
causeStore.acceptXml([{ ...xml(6), status: '取消', areas: [] }]);
assert.deepEqual(causeStore.snapshot().tsunami.earthquakes, []);

const observationCauseStore = createTsunamiSourceStore({ now: () => now });
observationCauseStore.acceptXml([{ ...obs(6), earthquakes: [tsunamiEarthquake] }]);
assert.deepEqual(observationCauseStore.snapshot().tsunami.earthquakes, [tsunamiEarthquake]);
const invalid=createTsunamiSourceStore({now:()=>now});invalid.acceptP2p(p2p(10));invalid.acceptXml([{...xml(11),areas:[]}]);assert.equal(invalid.snapshot().tsunami.reportTimeRaw,t(10));
const stale=createTsunamiSourceStore({now:()=>now});stale.acceptXml([xml(1)]);stale.acceptWolfx(wolf(2));now=base+201*60000;assert.equal(stale.snapshot().tsunami.observations[0].stale,true);stale.acceptWolfx(wolf(2,1,{validUntil:t(250)}));assert.equal(stale.snapshot().tsunami.observations[0].stale,false,'trust renewal refreshes freshness without changing old values');now=base+120*60000;
const older={earthquakes:[],...clear};const newer={earthquakes:[],...store.snapshot()};assert.equal(mergeRefreshedData('earthquake',newer,older).tsunami.highestLevel,'advisory','a completed older app refresh cannot replace a newer tsunami state');
const geo=JSON.parse(readFileSync(new URL('../public/data/jma-tsunami-forecast-areas.geojson',import.meta.url)));
const mapped=attachTsunamiMapData({...store.snapshot().tsunami,areas:normalizeP2pTsunami(p2p(7,'Watch'),{now}).areas},buildTsunamiAreaLookup(geo),buildTsunamiStationLookup({stations:[]}));
assert.equal(mapped.areas[0].code,'201');assert(mapped.mapFeatures.length>0,'name-only P2P areas must map to official coastal geometry');
const tsunamiStations=JSON.parse(readFileSync(new URL('../public/data/jma-tsunami-observation-stations.json',import.meta.url)));
const tsunamiStationLookup=buildTsunamiStationLookup(tsunamiStations);
const wolfRisingMap=attachTsunamiMapData({areas:[],observations:normalizeWolfxObservations(risingWolf,{now})[0].observations,offshoreObservations:[]},new Map(),tsunamiStationLookup);
assert.equal(wolfRisingMap.mapFeatures[0].properties.tsunamiObservationRising,true);
assert.equal(wolfRisingMap.mapFeatures[0].properties.label,'1m 上昇中');
const wolfObservingMap=attachTsunamiMapData({areas:[],observations:normalizeWolfxObservations(observingWolf,{now})[0].observations,offshoreObservations:[]},new Map(),tsunamiStationLookup);
assert.equal(wolfObservingMap.mapFeatures[0].properties.color,'#ff2b12');
assert.equal(wolfObservingMap.mapFeatures[0].properties.label,'観測中');
const wolfMissing=wolf(2);wolfMissing.observations[0].observed[0].stations[0].maxWave={condition:'欠測'};
const wolfMissingMap=attachTsunamiMapData({areas:[],observations:normalizeWolfxObservations(wolfMissing,{now})[0].observations,offshoreObservations:[]},new Map(),tsunamiStationLookup);
assert.equal(wolfMissingMap.mapFeatures[0].properties.tsunamiObservationMissing,true);
assert.equal(wolfMissingMap.mapFeatures[0].properties.tsunamiObservationBarHeight,0);

// One existing socket receives 551 and 552. Delay initial tsunami history until
// after a new warning and all-clear; stale history must remain inert.
class Socket {static all=[];constructor(url){this.url=url;this.readyState=1;Socket.all.push(this);}close(){this.closed=true;}}
let releaseHistory;const received=createTsunamiSourceStore({now:()=>now});
const client=createRealtimeEarthquakeClient({now:()=>now,WebSocketImpl:Socket,fetchImpl:async url=>({ok:true,json:()=>url.includes('552')?new Promise(r=>{releaseHistory=r;}):Promise.resolve([])}),onTsunami:(data,meta)=>received.acceptP2p(data,meta)});
client.start();await Promise.resolve();const socket=Socket.all[0];socket.onopen();
socket.onmessage({data:JSON.stringify(p2p(10))});socket.onmessage({data:JSON.stringify(p2p(12,'cleared'))});releaseHistory([p2p(9)]);await new Promise(r=>setImmediate(r));
assert.equal(received.snapshot().tsunami.isCancellation,true);assert.equal(Socket.all.length,1);client.stop();assert(socket.closed);

class TsunamiSocket {
  static all=[];
  constructor(url){this.url=url;this.readyState=0;this.sent=[];TsunamiSocket.all.push(this);}
  send(value){this.sent.push(value);}
  open(){this.readyState=1;this.onopen?.();}
  emit(value){this.onmessage?.({data:typeof value==='string'?value:JSON.stringify(value)});}
  close(){this.readyState=3;this.closed=true;this.onclose?.();}
}
const timers=new Map();let timerId=0,updates=0;
const streaming=createWolfxTsunamiObservationClient({WebSocketImpl:TsunamiSocket,now:()=>now,
 setTimer:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;},clearTimer:id=>timers.delete(id),onUpdate:()=>updates++});
streaming.start();const tsunamiSocket=TsunamiSocket.all.at(-1);tsunamiSocket.open();
assert.deepEqual(tsunamiSocket.sent,['query_jmatsunami']);
tsunamiSocket.emit('ping');assert.equal(tsunamiSocket.sent.at(-1),'pong');
tsunamiSocket.emit('{bad json');tsunamiSocket.emit({type:'heartbeat'});assert.equal(updates,0);
tsunamiSocket.emit({...wolf(2),type:'jma_tsunami'});assert.equal(updates,1);
streaming.refresh();assert.equal(tsunamiSocket.sent.at(-1),'query_jmatsunami');
streaming.stop();assert(tsunamiSocket.closed);assert.equal(timers.size,0);
tsunamiSocket.emit({...wolf(3),type:'jma_tsunami'});assert.equal(updates,1);
console.log('Realtime tsunami: source ordering, observation revisions, freshness, map and Wolfx WebSocket passed');


// The actual app merge waits for geometry; a later source revision must win.
const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const raceStore=createTsunamiSourceStore({now:()=>now});raceStore.acceptP2p(p2p(1));let releaseMap;
const geometry=new Promise(resolve=>releaseMap=resolve);
const app=vm.createContext({tsunamiSourceStore:raceStore,wolfxTsunamiClient:null,
 syncTsunamiSourceTiming:()=>raceStore.snapshot(),
 loadTsunamiAreaLookup:()=>geometry,loadTsunamiStationLookup:async()=>new Map(),
 attachTsunamiMapData:tsunami=>({...tsunami,mapped:true})});
vm.runInContext(source.slice(source.indexOf('  async function mergeTsunamiSourceData('),source.indexOf('  async function mergeEarthquakeRealtimeData(')),app);
const pending=app.mergeTsunamiSourceData({});raceStore.acceptP2p(p2p(4,'cleared'));releaseMap(new Map());
assert.equal((await pending).tsunami.isCancellation,true,'delayed geometry cannot publish a pre-clear warning');
assert.equal((await pending).tsunamiRevision,raceStore.revision);
// A stalled connection reconnects without declaring an all-clear.
const recoveryTimers=new Map();let recoveryId=0;const states=[];
const recovery=createWolfxTsunamiObservationClient({setTimer:(fn,ms)=>{const id=++recoveryId;recoveryTimers.set(id,{fn:()=>{recoveryTimers.delete(id);fn();},ms});return id;},clearTimer:id=>recoveryTimers.delete(id),onStatus:s=>states.push(s),
 WebSocketImpl:TsunamiSocket,fetchImpl:null,random:()=>0.5});
recovery.start();[...recoveryTimers.values()].find(t=>t.ms===15000).fn();await new Promise(r=>setImmediate(r));assert.deepEqual(states,['error']);
[...recoveryTimers.values()].find(t=>t.ms===11250).fn();assert.equal(TsunamiSocket.all.at(-1).readyState,0);recovery.stop();await new Promise(r=>setImmediate(r));
assert.equal(recoveryTimers.size,0);
console.log('Tsunami app race and timeout recovery passed');

const availability=createTsunamiSourceStore({now:()=>now});assert.equal(availability.snapshot().tsunamiStatus,'loading');
availability.acceptXml([],{status:'none'});assert.equal(availability.snapshot().tsunamiStatus,'not-reported');assert.equal(availability.snapshot().tsunami,null);
availability.acceptWolfx(wolf(2,1,{observations:[]}));assert.equal(availability.snapshot().tsunamiStatus,'checking','known Wolfx activity cannot be reported as no bulletin while primary sources are still catching up');
availability.acceptWolfx(wolf(2,1,{status:'expired',observations:[]}));assert.equal(availability.snapshot().tsunamiStatus,'not-reported');assert.equal(availability.snapshot().tsunami,null,'expired metadata never fabricates a warning cancellation');
const expiredOnly=createTsunamiSourceStore({now:()=>now});
expiredOnly.acceptXml([],{status:'unavailable'});
expiredOnly.acceptWolfx(wolf(2,1,{status:'expired',observations:[]}));
assert.equal(expiredOnly.snapshot().tsunamiStatus,'unavailable','expired Wolfx data alone cannot establish no current bulletin');
expiredOnly.acceptWolfx(wolf(2,1,{status:'none_reported',observations:[]}));
assert.equal(expiredOnly.snapshot().tsunamiStatus,'not-reported');
assert.equal(expiredOnly.acceptWolfx(wolf(2,1,{trusted:false,status:'unknown',observations:[]})),true);
assert.equal(expiredOnly.snapshot().tsunamiStatus,'unavailable','explicit trust loss overrides the previous unexpired deadline');
const trustLoss=createTsunamiSourceStore({now:()=>now});trustLoss.acceptWolfx(wolf(2));
trustLoss.acceptWolfx(wolf(2,1,{trusted:false,status:'unknown'}));
assert.equal(trustLoss.snapshot().tsunami.observations[0].stale,true,'retained observations immediately become stale after trust loss');
trustLoss.acceptWolfx(wolf(2));
assert.equal(trustLoss.snapshot().tsunami.observations[0].stale,false,'trust can be renewed without inventing a newer official observation');
let deadlineNow=now,deadlineId=0;
const deadlineTimers=new Map(),deadlineStates=[];
const deadlineStore=createTsunamiSourceStore({now:()=>deadlineNow});
let deadlinePayload=wolf(2,1,{validUntil:t(121)});
const deadlineClient=createWolfxTsunamiObservationClient({now:()=>deadlineNow,
 setTimer:(fn,ms)=>{const id=++deadlineId;deadlineTimers.set(id,{fn:()=>{deadlineTimers.delete(id);fn();},ms});return id;},clearTimer:id=>deadlineTimers.delete(id),
 WebSocketImpl:TsunamiSocket,onUpdate:payload=>deadlineStore.acceptWolfx(payload),onStatus:s=>deadlineStates.push(s)});
deadlineClient.start();const deadlineSocket=TsunamiSocket.all.at(-1);deadlineSocket.open();deadlineSocket.emit(deadlinePayload);
assert.equal(deadlineStore.snapshot().tsunami.observations[0].stale,false);
const expiredTimer=[...deadlineTimers.values()].find(timer=>timer.ms===60001);
assert(expiredTimer,'the trust deadline is checked even without another WebSocket message');
deadlinePayload={};deadlineSocket.emit(deadlinePayload);
assert([...deadlineTimers.values()].includes(expiredTimer),'malformed later JSON must preserve the last valid response expiry timer');
deadlineNow+=60001;expiredTimer.fn();
assert.equal(deadlineStore.snapshot().tsunami.observations[0].stale,true);
assert.equal(deadlineStates.at(-1),'expired');
deadlinePayload=wolf(2,1,{validUntil:t(130)});deadlineSocket.emit(deadlinePayload);
assert.equal(deadlineStore.snapshot().tsunami.observations[0].stale,false);
expiredTimer.fn();
assert.equal(deadlineStore.snapshot().tsunami.observations[0].stale,false,'a canceled old deadline cannot revoke renewed trust');
deadlineClient.stop();assert.equal(deadlineTimers.size,0,'stop releases socket and trust-deadline timers');
const panel=readFileSync(new URL('../src/ui/leftPanel.js',import.meta.url),'utf8');
const presentation=vm.createContext({getEarthquakeTsunamiState:()=>{throw new Error('current reception must not use an unrelated earthquake comment');}});
vm.runInContext(panel.slice(panel.indexOf('function getCurrentTsunamiState('),panel.indexOf('function buildTsunamiDedicatedDetailMarkup(')),presentation);
for(const status of ['loading','checking']){
 const state=presentation.getCurrentTsunamiState({tsunamiComment:'津波の心配はありません'},null,status);
 assert.equal(state.waiting,true);assert.equal(state.level,'unknown');assert.doesNotMatch(state.label,/確認できません|解除|心配なし/);
}
const notIssued=presentation.getCurrentTsunamiState(null,null,'not-reported');
assert.equal(notIssued.label,'現在、津波情報は発表されていません');assert.equal(notIssued.level,'none');assert.equal(notIssued.noBulletin,true);assert.equal(notIssued.tsunami,null);
assert.equal(presentation.getCurrentTsunamiState({ tsunamiComment: '津波の心配はありません' }, null, 'unavailable').level, 'unavailable');
console.log('Tsunami reception: loading, no bulletin, cross-check and transport error remain distinct');

// Drive the real app callbacks with controlled time, HTTP and XML responses.
const rolloverTimers = new Map();
const xmlRequests = [];
const flush = () => new Promise(resolve => setImmediate(resolve));
let rolloverTime = base + 120 * 60000;
let rolloverTimerId = 0;
const at = minute => base + minute * 60000;
const setRolloverTimer = (fn, ms) => {
  const id = ++rolloverTimerId;
  rolloverTimers.set(id, { fn, at: rolloverTime + ms });
  return id;
};
const advanceTo = minute => {
  rolloverTime = at(minute);
  for (const [id, timer] of rolloverTimers) {
    if (timer.at <= rolloverTime) {
      rolloverTimers.delete(id);
      timer.fn();
    }
  }
};
const rolloverStore = createTsunamiSourceStore({ now: () => rolloverTime });
const datedWolfx = (minute, eventId, trustedUntil, { areas = [], expiresAt, status = 'active' } = {}) => ({
  status, trusted: true, validUntil: t(trustedUntil), observations: [], areas,
  report: { product: 'VTSE41', id: `wolfx-${eventId}`, time: t(minute), issuedAt: t(minute), status: 'issued',
    eventIds: [eventId], validUntil: expiresAt ? t(expiresAt) : null }
});
const advisory = { code: '201', name: '青森県太平洋沿岸', level: 'advisory', maxWave: { text: '1m' } };
const pastForecast = { ...xml(115, 'forecast'), eventId: 'OLD', validDateTimeRaw: t(121) };
rolloverStore.acceptXml([pastForecast]);
const rolloverApp = vm.createContext({
  Date: { now: () => rolloverTime }, setTimeout: setRolloverTimer, clearTimeout: id => rolloverTimers.delete(id),
  latestDataByTab: {}, activeTab: 'earthquake', refreshActivePanel() {}, realtimeEarthquakeState: {},
  tsunamiSourceStore: rolloverStore, tsunamiDeadlineTimer: null, tsunamiDeadline: null, tsunamiXmlRequest: null,
  wolfxTsunamiClient: null, recordDiagnostic() {}, handleRealtimeEarthquakeUpdate() {},
  loadTsunamiAreaLookup: async () => buildTsunamiAreaLookup(geo),
  loadTsunamiStationLookup: async () => buildTsunamiStationLookup({ stations: [] }),
  attachTsunamiMapData,
  fetchTsunamiXmlReports: () => new Promise(resolve => xmlRequests.push(resolve))
});
vm.runInContext(source.slice(source.indexOf('  function handleTsunamiSourceChange('), source.indexOf('  async function mergeEarthquakeRealtimeData(')), rolloverApp);
const displayed = () => rolloverApp.latestDataByTab.earthquake;
rolloverApp.handleTsunamiSourceChange();
assert.equal(displayed().tsunami.highestLevel, 'forecast');
assert.equal(displayed().tsunami.expired, false);
assert.equal(displayed().tsunamiNextDeadline, at(121));
advanceTo(121);
assert.equal(displayed().tsunamiStatus, 'not-reported', 'the app clears the XML forecast at its own deadline while idle');
assert.equal(displayed().tsunami, null, 'an expired forecast has no current areas, origin or issuance time');
assert.equal(presentation.getCurrentTsunamiState({ tsunamiReport: pastForecast }, displayed().tsunami, displayed().tsunamiStatus).label, notIssued.label);
assert.equal(rolloverStore.acceptXml([pastForecast]), false, 'old XML cannot restore the forecast after expiry');

const openedAfterExpiry = createTsunamiSourceStore({ now: () => rolloverTime });
openedAfterExpiry.acceptXml([pastForecast]);
assert.equal(openedAfterExpiry.snapshot().tsunamiStatus, 'not-reported');
openedAfterExpiry.acceptXml([], { status: 'unavailable' });
assert.equal(openedAfterExpiry.snapshot().tsunamiStatus, 'unavailable');
assert.equal(openedAfterExpiry.snapshot().tsunami, null);

let incoming = datedWolfx(121, 'NEXT', 123);
const rolloverClient = createWolfxTsunamiObservationClient({
  now: () => rolloverTime, setTimer: setRolloverTimer, clearTimer: id => rolloverTimers.delete(id),
  WebSocketImpl: TsunamiSocket,
  onUpdate: rolloverApp.handleWolfxTsunamiUpdate
});
rolloverApp.wolfxTsunamiClient = rolloverClient;
rolloverClient.start();const rolloverSocket=TsunamiSocket.all.at(-1);rolloverSocket.open();rolloverSocket.emit(incoming);
await flush();
assert.equal(displayed().tsunamiStatus, 'checking', 'the new signal is visible immediately after the old forecast expires');
assert.equal(xmlRequests.length, 1, 'the signal requests a fresh XML feed');
incoming = datedWolfx(121, 'NEXT', 123, { areas: [advisory] });
rolloverSocket.emit(incoming);
assert.equal(xmlRequests.length, 1, 'an in-flight XML cross-check is shared with the next poll');
assert.equal(displayed().tsunami.source, 'wolfx');
assert.equal(displayed().tsunami.highestLevel, 'advisory');
assert.match(displayed().tsunami.updateNotice, /照合中/u);
assert((await rolloverApp.mergeTsunamiSourceData({})).tsunami.mapFeatures.length > 0, 'the Wolfx advisory maps to the local coastline');
xmlRequests[0]({ reports: [pastForecast], status: 'available' });
await flush();
assert.equal(displayed().tsunami.eventId, 'NEXT', 'late expired XML cannot restore the old bulletin');

// The next response fails to extend Wolfx trust. Keep the old XML from implying safety.
advanceTo(123);
assert.equal(displayed().tsunamiStatus, 'unavailable');
assert.equal(displayed().tsunami, null);
await flush();

incoming = datedWolfx(123, 'RECOVERY', 128, { status: 'forecast_only', expiresAt: 126,
  areas: [{ ...advisory, level: 'forecast', maxWave: { text: '0.2m未満' } }] });
rolloverSocket.emit(incoming);
assert.equal(displayed().tsunami.eventId, 'RECOVERY', 'a different bulletin can be received immediately after loss of trust');
assert.equal(displayed().tsunami.highestLevel, 'forecast');
assert.equal(xmlRequests.length, 2);
rolloverApp.handleWolfxTsunamiUpdate(datedWolfx(121, 'NEXT', 123, { areas: [advisory] }));
assert.equal(displayed().tsunami.eventId, 'RECOVERY', 'an expired response for an older bulletin cannot revoke the new bulletin');

const matchingReport = {
  ...xml(123, 'forecast'), eventId: 'RECOVERY', reportTimeRaw: '2026-11-18T12:03:00+09:00',
  validDateTimeRaw: t(126), earthquakes: [tsunamiEarthquake]
};
xmlRequests[1]({ reports: [{ ...matchingReport, eventId: 'OTHER' }], status: 'available' });
await flush();
assert.equal(displayed().tsunami.source, 'wolfx', 'a coincident publication time with a different event ID does not confirm the report');
rolloverSocket.emit(incoming);
assert.equal(xmlRequests.length, 3);
xmlRequests[2]({ reports: [matchingReport], status: 'available' });
await flush();
assert.equal(displayed().tsunami.source, 'xml');
assert.equal(displayed().tsunami.awaitingXml, false);
assert.deepEqual(displayed().tsunami.earthquakes, [tsunamiEarthquake]);
assert.equal(displayed().tsunami.eventId, 'RECOVERY');

advanceTo(126);
assert.equal(displayed().tsunamiStatus, 'not-reported', 'the official forecast expires even while Wolfx trust stays valid');
assert.equal((await rolloverApp.mergeTsunamiSourceData({})).tsunami, null);
await flush();
rolloverClient.stop();

rolloverStore.acceptXml([{ ...xml(126, 'forecast'), validDateTimeRaw: t(128) }]);
rolloverApp.handleTsunamiSourceChange();
const supersededTimer = [...rolloverTimers.values()].find(timer => timer.at === at(128));
assert(supersededTimer);
rolloverStore.acceptXml([xml(127, 'warning')]);
rolloverApp.handleTsunamiSourceChange();
assert.equal(rolloverTimers.size, 0);
const warningRevision = displayed().tsunamiRevision;
advanceTo(128);
supersededTimer.fn();
assert.equal(displayed().tsunamiRevision, warningRevision, 'a canceled timer cannot publish after an official replacement warning');
assert.equal(displayed().tsunami.highestLevel, 'warning');

let overlapTime = at(120);
const overlap = createTsunamiSourceStore({ now: () => overlapTime });
overlap.acceptXml([pastForecast]);
overlap.acceptWolfx(datedWolfx(120, 'EARLY', 130));
assert.equal(overlap.snapshot().tsunami.highestLevel, 'forecast');
overlapTime = at(121);
assert.equal(overlap.snapshot().tsunamiStatus, 'checking', 'a pending Wolfx bulletin takes precedence at the old forecast deadline');

const clearance = createTsunamiSourceStore({ now: () => at(130) });
clearance.acceptXml([{ ...xml(124, 'advisory'), headline: '一部地域の津波注意報を解除しました。' }]);
assert.equal(clearance.snapshot().tsunami.isCancellation, false);
clearance.acceptWolfx(datedWolfx(125, 'NEXT', 131, { areas: [advisory] }));
clearance.acceptXml([xml(124, 'none')]);
assert.equal(clearance.snapshot().tsunami.eventId, 'NEXT');
clearance.acceptXml([{ ...xml(126, 'none'), eventId: 'NEXT' }]);
assert.equal(clearance.snapshot().tsunami.isCancellation, true, 'a newer official all-clear supersedes the Wolfx bulletin');
console.log('Tsunami rollover: forecast expiry, post-expiry reception, XML cross-check, trust expiry and official all-clear passed');

// Cancellation notice rolls over only with a current, explicit confirmation.
let noticeNow=at(130);
const notices=createTsunamiSourceStore({now:()=>noticeNow});
const clearedWolf=(minute,extra={})=>wolf(minute,1,{status:'cleared',validUntil:t(190),observations:[],
  report:{id:`clear-${minute}`,product:'VTSE41',time:t(minute),status:'issued',eventIds:['E1']},areas:[{level:'cleared'}],...extra});
notices.acceptP2p(p2p(120));
notices.acceptWolfx(clearedWolf(125));
assert.equal(notices.snapshot().tsunami.isCancellation,true,'a newer official Wolfx clearance replaces an older warning');
assert.equal(notices.snapshot().tsunamiNextDeadline,at(155));
noticeNow=at(155);notices.invalidateTime();
assert.equal(notices.snapshot().tsunamiStatus,'not-reported','confirmed clearance becomes current status after the notice');
notices.acceptWolfx(clearedWolf(125,{trusted:false,status:'unknown'}));
assert.equal(notices.snapshot().tsunamiStatus,'unavailable','loss of trust cannot establish no current bulletin');
notices.acceptWolfx(clearedWolf(125,{areas:[{level:'warning'}]}));
assert.equal(notices.snapshot().tsunamiStatus,'unavailable','contradictory areas cannot confirm clearance');
notices.acceptP2p(p2p(156));noticeNow=at(157);
assert.equal(notices.snapshot().tsunami.highestLevel,'warning','a new warning immediately supersedes clearance');
const onlyXml=createTsunamiSourceStore({now:()=>at(170)});
onlyXml.acceptXml([xml(120,'none')]);onlyXml.acceptXml([],{status:'none'});
assert.equal(onlyXml.snapshot().tsunami.isCancellation,true,'an empty XML feed alone cannot confirm nationwide current status');
onlyXml.acceptWolfx(wolf(125,1,{status:'none_reported',report:null,observations:[]}));
assert.equal(onlyXml.snapshot().tsunamiStatus,'not-reported','explicit trusted none_reported confirms the current state');
const observedAfterClear=createTsunamiSourceStore({now:()=>at(170)});
observedAfterClear.acceptXml([xml(120,'none'),obs(125)]);
observedAfterClear.acceptWolfx(clearedWolf(120));
assert.equal(observedAfterClear.snapshot().tsunami.isCancellation,false);
assert.equal(observedAfterClear.snapshot().tsunami.observations.length,1,'post-clearance observations remain available');
console.log('Tsunami clearance notice, confirmation and observation retention passed');
