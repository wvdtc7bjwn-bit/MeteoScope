import { authenticateAccount } from "./accountAuth.js";
import { readJson, deleteJson } from "./d1Store.js";

const PREFIX = "early-access-account:";
const EARLY_ACCESS_GRANTED = "json_type(grants.value, '$.allowed') = 'true'";
export const KYOSHIN_GRANTED = `CASE WHEN json_valid(grants.value) THEN
  ${EARLY_ACCESS_GRANTED} AND json_type(grants.value, '$.kyoshinAllowed') = 'true' END`;

export async function getAccountEarlyAccess(request, db) {
  const auth = await authenticateAccount(request, db);
  if (!auth) return { active: false, authenticated: false, error: "MeteoScopeアカウントにログインしてください。" };
  const grant = await readJson(db, `${PREFIX}${auth.account.id}`, null);
  return grant?.allowed === true
    ? { active: true, authenticated: true, label: "許可済み", activeFaultSource: grant.activeFaultSource === "gsj" ? "gsj" : "jshis",
      ...(grant.kyoshinAllowed === true ? { kyoshinAllowed: true } : {}) }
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

export async function setAccountKyoshin(db, accountId, allowed) {
  if (typeof allowed !== "boolean") throw new TypeError("Invalid Kyoshin grant.");
  await updateAccountGrant(db, accountId, "$.kyoshinAllowed", allowed);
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

export async function getAuthorizedKyoshinSessions(db, hashes, now = Date.now()) {
  const result = await db.prepare(`SELECT sessions.token_hash
    FROM json_each(?1) tokens
    JOIN quiz_sessions sessions ON sessions.token_hash = tokens.value
    JOIN quiz_accounts accounts ON accounts.id = sessions.account_id
    JOIN app_records grants ON grants.key = ?2 || accounts.id
    WHERE sessions.expires_at > ?3 AND (${KYOSHIN_GRANTED})`
  ).bind(JSON.stringify(hashes), PREFIX, new Date(now).toISOString()).all();
  return new Set(result.results.map(row => row.token_hash));
}
