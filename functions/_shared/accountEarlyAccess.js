import { authenticateAccount } from "./accountAuth.js";
import { readJson, deleteJson } from "./d1Store.js";

const PREFIX = "early-access-account:";
const EARLY_ACCESS_GRANTED = "json_type(grants.value, '$.allowed') = 'true'";

export async function getAccountEarlyAccess(request, db) {
  const auth = await authenticateAccount(request, db);
  if (!auth) return { active: false, authenticated: false, error: "MeteoScopeアカウントにログインしてください。" };
  const grant = await readJson(db, `${PREFIX}${auth.account.id}`, null);
  return grant?.allowed === true
    ? { active: true, authenticated: true, label: "許可済み", activeFaultSource: grant.activeFaultSource === "gsj" ? "gsj" : "jshis" }
    : { active: false, authenticated: true, error: "このアカウントにはアーリーアクセスが許可されていません。" };
}

export async function setAccountEarlyAccess(db, accountId, allowed) {
  if (allowed) {
    await db.prepare(`INSERT INTO app_records AS grants (key, value, updated_at) VALUES (?1, ?2, ?3)
      ON CONFLICT(key) DO UPDATE SET value = CASE WHEN json_valid(grants.value) THEN
        CASE WHEN ${EARLY_ACCESS_GRANTED} THEN grants.value ELSE excluded.value END
        ELSE excluded.value END, updated_at = excluded.updated_at`
    ).bind(`${PREFIX}${accountId}`, JSON.stringify({ allowed: true, activeFaultSource: "jshis" }), new Date().toISOString()).run();
  }
  else await deleteJson(db, `${PREFIX}${accountId}`);
}

export async function setAccountActiveFaultSource(db, accountId, source) {
  if (source !== "jshis" && source !== "gsj") throw new TypeError("Invalid active-fault source.");
  await updateAccountGrant(db, accountId, "$.activeFaultSource", source);
}

async function updateAccountGrant(db, accountId, path, value) {
  const result = await db.prepare(
    `UPDATE app_records
     SET value = json_set(value, ?, json(?)), updated_at = ?
     WHERE key = ? AND CASE WHEN json_valid(value) THEN json_type(value, '$.allowed') END = 'true'`
  ).bind(path, JSON.stringify(value), new Date().toISOString(), `${PREFIX}${accountId}`).run();
  if (!Number(result.meta?.changes ?? result.changes)) {
    throw new TypeError("Early access is not allowed for this account.");
  }
}
