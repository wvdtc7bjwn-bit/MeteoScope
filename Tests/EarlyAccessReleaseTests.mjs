import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { hashQuizToken } from "../functions/_shared/quizSecurity.js";
import { setAccountEarlyAccess, getAccountEarlyAccess } from "../functions/_shared/accountEarlyAccess.js";
import { onRequest } from "../functions/api/public/early-access.js";
import { onRequest as upperAir } from "../functions/api/upper-air.js";
import { onRequest as gfs } from "../functions/api/gfs-profile.js";
import { onRequest as admin } from "../functions/api/admin/[[path]].js";
import { isSkiResortSeason } from "../src/map/skiResortLayer.js";
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const userA = "11111111-1111-4111-8111-111111111111";
const userB = "22222222-2222-4222-8222-222222222222";
const hashA = await hashQuizToken("session-a");
const hashB = await hashQuizToken("session-b");
class FakeD1 {
  records = new Map();
  sessions = new Map([[hashA, userA], [hashB, userB]]);
  prepare(sql) {
    const db = this;
    return { values: [], bind(...values) { this.values = values; return this; },
      async first() {
        if (sql.startsWith("INSERT INTO quiz_rate_limits")) return { request_count: 1 };
        if (sql.includes("FROM quiz_sessions")) {
          const id = db.sessions.get(this.values[0]);
          return id ? { id, display_name: "test" } : null;
        }
        if (sql.includes("SELECT id FROM quiz_accounts")) return [userA, userB].includes(this.values[0]) ? { id: this.values[0] } : null;
        if (sql.startsWith("SELECT value")) {
          const value = db.records.get(this.values[0]);
          return value === undefined ? null : { value };
        }
        throw new Error(`unexpected SQL ${sql}`);
      },
      async run() {
        if (sql.startsWith("INSERT INTO app_records")) {
          if (JSON.parse(db.records.get(this.values[0]) ?? "null")?.allowed !== true) db.records.set(this.values[0], this.values[1]);
          return {};
        }
        if (sql.startsWith("DELETE FROM app_records")) { db.records.delete(this.values[0]); return {}; }
        if (sql.startsWith("UPDATE app_records")) {
          const [path, value, , key] = this.values;
          const grant = JSON.parse(db.records.get(key) ?? "null");
          if (grant?.allowed !== true) return { meta: { changes: 0 } };
          db.records.set(key, JSON.stringify({ ...grant, [path.slice(2)]: JSON.parse(value) }));
          return { meta: { changes: 1 } };
        }
        throw new Error(`unexpected SQL ${sql}`);
      }
    };
  }
}
const db = new FakeD1();
const request = (token, payload = { action: "status" }) => new Request("https://meteoscope.pages.dev/api/public/early-access", {
  method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(payload)
});
assert.equal((await onRequest({ request: request(""), env: { NOTIFICATIONS_DB: db } })).status, 401);
assert.equal((await onRequest({ request: request("session-a"), env: { NOTIFICATIONS_DB: db } })).status, 403);
await setAccountEarlyAccess(db, userA, true);
const defaultAccess = await onRequest({ request: request("session-a"), env: { NOTIFICATIONS_DB: db } });
assert.equal(defaultAccess.status, 200);
assert.equal((await defaultAccess.json()).activeFaultSource, "jshis");
assert.equal((await onRequest({ request: request("session-a", { action: "active-fault" }), env: { NOTIFICATIONS_DB: db } })).status, 403);
assert.equal((await onRequest({ request: request("session-b"), env: { NOTIFICATIONS_DB: db } })).status, 403);
assert.equal((await onRequest({ request: request("", { code: "MS-OLD-CODE" }), env: { NOTIFICATIONS_DB: db } })).status, 401);
const cookie = new Request("https://meteoscope.pages.dev/api/public/early-access", { headers: { Cookie: "meteoscope_session=session-a" } });
assert.equal((await getAccountEarlyAccess(cookie, db)).active, true);
await setAccountEarlyAccess(db, userA, false);
assert.equal((await onRequest({ request: request("session-a"), env: { NOTIFICATIONS_DB: db } })).status, 403);
for (const handler of [upperAir, gfs]) {
  assert.equal((await handler({ request: new Request("https://meteoscope.pages.dev/api/test", { headers: { "X-MeteoScope-Early-Access": "legacy" } }), env: { NOTIFICATIONS_DB: db } })).status, 401);
  assert.equal((await handler({ request: new Request("https://meteoscope.pages.dev/api/test", { headers: { Authorization: "Bearer session-a" } }), env: { NOTIFICATIONS_DB: db } })).status, 403);
}
const env = { NOTIFICATIONS_DB: db, ADMIN_PASSWORD: "test-password", ADMIN_SESSION_SECRET: "local-test-only-admin-session-secret" };
const adminRequest = (cookie, body, accountId = userA, action = "early-access") => new Request(`https://meteoscope.pages.dev/api/admin/accounts/${accountId}/${action}`, {
  method: "PUT", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body)
});
assert.equal((await admin({ request: adminRequest("", { allowed: true }), env })).status, 401);
const login = await admin({ request: new Request("https://meteoscope.pages.dev/api/admin/login", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: "test-password" })
}), env });
assert.equal(login.status, 200);
const adminCookie = login.headers.get("set-cookie").split(";")[0];
assert.equal((await admin({ request: adminRequest(adminCookie, { allowed: "true" }), env })).status, 400);
assert.equal((await admin({ request: adminRequest(adminCookie, { allowed: true }), env })).status, 200);
assert.equal((await onRequest({ request: request("session-a"), env })).status, 200);
const kyoshinGrant = (cookie, allowed, accountId = userA) => admin({ request: adminRequest(cookie, { allowed }, accountId, "kyoshin"), env });
assert.equal((await getAccountEarlyAccess(cookie, db)).kyoshinAllowed, undefined);
assert.equal((await kyoshinGrant("", true)).status, 401);
assert.equal((await kyoshinGrant(adminCookie, true, userB)).status, 409);
assert.equal((await kyoshinGrant(adminCookie, true)).status, 200);
assert.equal((await getAccountEarlyAccess(cookie, db)).kyoshinAllowed, true);
assert.equal((await admin({ request: adminRequest("", { source: "gsj" }, userA, "active-fault-source"), env })).status, 401);
assert.equal((await admin({ request: adminRequest(adminCookie, { source: "unknown" }, userA, "active-fault-source"), env })).status, 400);
assert.equal((await admin({ request: adminRequest(adminCookie, { source: "gsj" }, userB, "active-fault-source"), env })).status, 409);
assert.equal((await admin({ request: adminRequest(adminCookie, { source: "gsj" }, userA, "active-fault-source"), env })).status, 200);
assert.equal((await getAccountEarlyAccess(cookie, db)).activeFaultSource, "gsj");
assert.equal((await getAccountEarlyAccess(cookie, db)).kyoshinAllowed, true);
await setAccountEarlyAccess(db, userA, true);
assert.equal((await getAccountEarlyAccess(cookie, db)).activeFaultSource, "gsj");
assert.equal((await admin({ request: adminRequest(adminCookie, { source: "jshis" }, userA, "active-fault-source"), env })).status, 200);
assert.equal((await getAccountEarlyAccess(cookie, db)).activeFaultSource, "jshis");
assert.equal((await onRequest({ request: request("session-a", { action: "active-fault" }), env })).status, 403);
assert.equal((await admin({ request: adminRequest(adminCookie, { allowed: false }), env })).status, 200);
assert.equal((await admin({ request: adminRequest(adminCookie, { source: "gsj" }, userA, "active-fault-source"), env })).status, 409);
assert.equal((await onRequest({ request: request("session-a"), env })).status, 403);
await setAccountEarlyAccess(db, userA, true);
assert.equal((await getAccountEarlyAccess(cookie, db)).kyoshinAllowed, undefined, "regranting early access cannot restore Kyoshin access");

const lastDayOfSeason = new Date("2026-05-31T14:59:59Z");
const firstDayOfSummer = new Date("2026-05-31T15:00:00Z");
assert.equal(isSkiResortSeason(lastDayOfSeason), true);
assert.equal(isSkiResortSeason(firstDayOfSummer), false);
assert.equal(isSkiResortSeason(new Date("2026-10-31T14:59:59Z")), false);
assert.equal(isSkiResortSeason(new Date("2026-10-31T15:00:00Z")), true);
assert.equal(isSkiResortSeason(new Date("2027-01-01T00:00:00Z")), true);

const appSource = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
const toggle = { hidden: true, classList: { toggle() {} }, setAttribute() {} };
const credits = { hidden: true };
const visibility = [];
let closed = 0;
let now = lastDayOfSeason;
const app = vm.createContext({
  earlyAccessEnabled: false, activeTab: "amedas", skiResortsVisible: true,
  isSkiResortSeason: () => isSkiResortSeason(now),
  weatherMap: { setSkiResortsVisible: (visible) => visibility.push(visible) },
  closeSkiResortForecastModal: () => { closed += 1; },
  document: { getElementById: (id) => ({ "map-ski-resort-toggle": toggle, "ski-resort-attribution": credits })[id] }
});
vm.runInContext(appSource.slice(
  appSource.indexOf("  function hasSkiResortAccess()"),
  appSource.indexOf("  function setupCommunityReportLayerToggle()")
), app);
app.syncSkiResortUi();
assert.equal(toggle.hidden, true, "a stored preference cannot grant early access");
assert.equal(visibility.at(-1), false);
app.earlyAccessEnabled = true;
app.syncSkiResortUi();
assert.equal(toggle.hidden, false);
assert.equal(credits.hidden, false);
assert.equal(visibility.at(-1), true, "grant restores the stored preference in season");
now = firstDayOfSummer;
app.syncSkiResortUi();
assert.equal(toggle.hidden, true);
assert.equal(credits.hidden, true);
assert.equal(visibility.at(-1), false);
now = lastDayOfSeason;
app.syncSkiResortUi();
app.earlyAccessEnabled = false;
app.syncSkiResortUi();
assert.equal(visibility.at(-1), false);
assert.equal(closed, 3, "loss of permission or the season closes the model modal");
app.earlyAccessEnabled = true;
app.skiResortsVisible = false;
app.syncSkiResortUi();
assert.equal(toggle.hidden, false);
assert.equal(credits.hidden, true, "the credits are hidden with the layer off");
assert.equal(visibility.at(-1), false);
app.skiResortsVisible = true;
app.activeTab = "radar";
app.syncSkiResortUi();
assert.equal(credits.hidden, true, "the credits are hidden outside the AMeDAS tab");
console.log("Account-based early access tests passed.");
