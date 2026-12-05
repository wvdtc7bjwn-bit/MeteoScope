import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const main = read('../src/main.js');
const listeners = new Map();
let reloads = 0;
let registrations = 0;
const workerListeners = new Map();
const context = vm.createContext({
  navigator: { serviceWorker: {
    addEventListener: (name, callback) => workerListeners.set(name, callback),
    register: async () => { registrations++; return { update: async () => {} }; }
  } },
  window: { isSecureContext: true, location: { reload: () => reloads++ },
    addEventListener: (name, callback) => listeners.set(name, callback) }, console
});
vm.runInContext(main.slice(main.indexOf('function registerAppServiceWorker('), main.indexOf('function setupConnectionStatus()')), context);
context.registerAppServiceWorker('/MeteoScope/');
assert.equal(listeners.has('load'), false, 'subpath hosting cannot register the root service worker');
context.registerAppServiceWorker('/');
listeners.get('load')();
await Promise.resolve();
workerListeners.get('controllerchange')?.();
workerListeners.get('controllerchange')?.();
assert.equal(registrations, 1);
assert.equal(reloads, 0, 'worker activation must not replace a running or resumed document');
const mapSource = read('../src/map/weatherMap.js');
const start = mapSource.indexOf('  function resize() {');
const end = mapSource.indexOf('\n  }', start) + 4;
const calls = [];
const mapContext = vm.createContext({
  document: { documentElement: { classList: { contains: () => false } } },
  activeEews: [],
  showJapanOverview: false,
  satelliteGlobePreviousView: null,
  fitSatelliteGlobeViewport: () => calls.push('fit globe'),
  viewportFocus: { refresh: () => calls.push('refresh focus') },
  map: { resize: () => calls.push('resize'), triggerRepaint: () => calls.push('paint') }
});
vm.runInContext(mapSource.slice(start, end), mapContext);
mapContext.resize();
assert.deepEqual(calls, ['resize', 'refresh focus', 'paint']);
calls.length = 0;
mapContext.satelliteGlobePreviousView = { center: [135, 35], zoom: 5 };
mapContext.resize();
assert.deepEqual(calls, ['resize', 'fit globe', 'paint']);
const html = read('../index.html');
assert.ok(html.indexOf('html { background:') < html.indexOf('https://fonts.googleapis.com'));
const app = read('../src/app.js');
const scheduledPaints = [];
const events = new Map();
const callsOnResume = [];
let now = 5000;
const document = { hidden: true, addEventListener: (name, fn) => events.set(name, fn) };
const resumeContext = vm.createContext({
  document, performance: { now: () => now },
  window: {
    addEventListener: (name, fn) => events.set(name, fn),
    setInterval: () => 1
  },
  yieldAfterPaint: () => new Promise(resolve => scheduledPaints.push(resolve)),
  autoRefreshTimer: null, lightningRefreshTimer: null,
  AUTO_REFRESH_INTERVAL_MS: 300000, LIGHTNING_REFRESH_INTERVAL_MS: 60000,
  syncEarlyWarningRefreshTimer() {}, syncEewWaveAnimation() {}, scheduleEarthquakeRefresh() {},
  weatherMap: { resize: () => callsOnResume.push('paint') },
  realtimeEarthquakeClient: { start: () => callsOnResume.push('earthquakes') },
  refreshEarlyAccess: () => callsOnResume.push('access'),
  currentLocationInfo: { status: 'idle' },
  activeTab: 'warnings', activeWarningView: 'early',
  refreshWarningDetails: () => callsOnResume.push('warning details'),
  refreshActiveTab: () => callsOnResume.push('active tab')
});
vm.runInContext(app.slice(app.indexOf('  function startAutoRefresh()'), app.indexOf('  function scheduleEarthquakeRefresh()')), resumeContext);
resumeContext.startAutoRefresh();
events.get('focus')();
assert.equal(scheduledPaints.length, 0, 'hidden tabs do not resume');
document.hidden = false;
events.get('visibilitychange')();
events.get('focus')();
events.get('pageshow')({ persisted: true });
assert.deepEqual(callsOnResume, ['paint']);
assert.equal(scheduledPaints.length, 1);
scheduledPaints.shift()();
await Promise.resolve();
assert.deepEqual(callsOnResume, ['paint', 'earthquakes', 'access', 'warning details', 'active tab']);
events.get('focus')();
assert.equal(scheduledPaints.length, 0, 'a late focus signal does not refresh again');
now += 2000;
events.get('focus')();
document.hidden = true;
events.get('visibilitychange')();
scheduledPaints.shift()();
await Promise.resolve();
assert.equal(callsOnResume.at(-1), 'paint', 'an intervening hide cancels the deferred refresh');

const sw = read('../public/sw.js');
let completeRequest;
let timeoutNavigation;
let cacheWrite;
let backgroundUpdate;
const serviceWorker = vm.createContext({
  self: { addEventListener() {} }, Response,
  fetch: () => new Promise(resolve => { completeRequest = resolve; }),
  caches: { open: async () => ({
    match: async () => new Response('cached shell'),
    put: async (_url, response) => { cacheWrite = await response.text(); }
  }) },
  setTimeout: (fn, delay) => { assert.equal(delay, 2000); timeoutNavigation = fn; return 3; },
  clearTimeout() {}
});
vm.runInContext(sw, serviceWorker);
const navigation = serviceWorker.networkFirstNavigation({}, { waitUntil: promise => { backgroundUpdate = promise; } });
await new Promise(resolve => setImmediate(resolve));
timeoutNavigation();
assert.equal(await (await navigation).text(), 'cached shell');
completeRequest(new Response('updated shell'));
await backgroundUpdate;
assert.equal(cacheWrite, 'updated shell');
console.log('App resume tests passed');
