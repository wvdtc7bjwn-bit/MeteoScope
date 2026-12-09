import { requireD1 } from "./d1Store.js";
import { KYOSHIN_GRANTED } from "./accountEarlyAccess.js";

const ACCOUNT_PAGE_SIZE = 100;
const MAX_ACCOUNT_OFFSET = 100_000;
const ACCOUNT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export async function listMeteoScopeAccounts(db, options = {}) {
  requireD1(db);
  const limit = Math.min(ACCOUNT_PAGE_SIZE, Math.max(1, Number.parseInt(options.limit, 10) || ACCOUNT_PAGE_SIZE));
  const offset = Math.min(MAX_ACCOUNT_OFFSET, Math.max(0, Number.parseInt(options.offset, 10) || 0));
  const [accountsResult, totalRow] = await Promise.all([
    db.prepare(
      `SELECT accounts.id, accounts.username_normalized, accounts.display_name, accounts.created_at, accounts.updated_at,
              CASE WHEN json_valid(grants.value) AND json_extract(grants.value, '$.allowed') = 1 THEN 1 ELSE 0 END AS early_access_allowed,
              CASE WHEN (${KYOSHIN_GRANTED}) THEN 1 ELSE 0 END AS kyoshin_allowed,
              CASE WHEN json_valid(grants.value) AND json_extract(grants.value, '$.allowed') = 1
                     AND json_extract(grants.value, '$.activeFaultSource') = 'gsj' THEN 'gsj' ELSE 'jshis' END AS active_fault_source
       FROM quiz_accounts accounts
       LEFT JOIN app_records grants ON grants.key = 'early-access-account:' || accounts.id
       ORDER BY datetime(accounts.created_at) DESC, accounts.id ASC
       LIMIT ?1 OFFSET ?2`
    ).bind(limit, offset).all(),
    db.prepare("SELECT COUNT(*) AS total FROM quiz_accounts").first()
  ]);
  const accounts = (accountsResult?.results || []).map(publicAccount);
  const total = Math.max(0, Number(totalRow?.total || 0));
  return {
    accounts,
    total,
    limit,
    offset,
    nextOffset: offset + accounts.length < total ? offset + accounts.length : null
  };
}

export async function deleteMeteoScopeAccount(db, accountID) {
  requireD1(db);
  const id = normalizeAccountID(accountID);
  const account = await db.prepare(
    `SELECT id, username_normalized, display_name, created_at
     FROM quiz_accounts WHERE id = ?1`
  ).bind(id).first();
  if (!account) return null;

  const optionalTablesResult = await db.prepare(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name IN ('quiz_best_scores')`
  ).all();
  const optionalTables = new Set((optionalTablesResult?.results || []).map((row) => String(row.name || "")));
  const statements = [
    db.prepare(
      `DELETE FROM community_report_flags
       WHERE reporter_account_id = ?1
          OR report_id IN (SELECT id FROM community_reports WHERE account_id = ?1)`
    ).bind(id),
    db.prepare("DELETE FROM community_reports WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM community_post_daily WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM quiz_daily_scores WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM quiz_daily_active WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM quiz_challenges WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM quiz_attempts WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM quiz_sessions WHERE account_id = ?1").bind(id),
    db.prepare("DELETE FROM app_records WHERE key = 'early-access-account:' || ?1").bind(id),
    db.prepare("DELETE FROM app_records WHERE key = 'account-profile:' || ?1").bind(id),
    db.prepare(
      `DELETE FROM app_records
       WHERE key LIKE 'early-access-activation:%'
         AND json_extract(value, '$.accountId') = ?1`
    ).bind(id),
    db.prepare("DELETE FROM quiz_accounts WHERE id = ?1").bind(id)
  ];
  if (optionalTables.has("quiz_best_scores")) {
    statements.splice(3, 0, db.prepare("DELETE FROM quiz_best_scores WHERE account_id = ?1").bind(id));
  }
  const results = await db.batch(statements);
  return {
    account: publicAccount(account),
    deletedRows: results.reduce((sum, result) => sum + d1Changes(result), 0)
  };
}

export function normalizeAccountID(value) {
  const id = String(value || "").trim().toLowerCase();
  if (!ACCOUNT_ID_PATTERN.test(id)) throw new TypeError("Invalid account ID.");
  return id;
}

function publicAccount(account) {
  return {
    id: String(account?.id || ""),
    username: String(account?.username_normalized || ""),
    displayName: String(account?.display_name || ""),
    createdAt: account?.created_at || null,
    updatedAt: account?.updated_at || null,
    earlyAccessAllowed: Number(account?.early_access_allowed) === 1,
    kyoshinAllowed: Number(account?.kyoshin_allowed) === 1,
    activeFaultSource: Number(account?.early_access_allowed) === 1 && account?.active_fault_source === "gsj" ? "gsj" : "jshis"
  };
}

function d1Changes(result) {
  return Math.max(0, Number(result?.meta?.changes ?? result?.changes ?? 0));
}
