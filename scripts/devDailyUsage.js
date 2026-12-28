import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { recordDailyUsage, readDailyUsage } from "../functions/_shared/dailyUsage.js";

// Keep development usage separate from the production D1 database.
export function localDailyUsageApi({ isLoopbackRequest, apiTarget }) {
  let database;
  function getDatabase() {
    if (database) return database;
    mkdirSync(resolve(".cache/dev-usage"), { recursive: true });
    const sqlite = new DatabaseSync(resolve(".cache/dev-usage/usage.sqlite"));
    sqlite.exec(readFileSync(resolve("migrations/0014_daily_usage.sql"), "utf8"));
    database = {
      prepare(sql) {
        const statement = sqlite.prepare(sql);
        let values = [];
        return {
          bind(...args) { values = args; return this; },
          async run() { return statement.run(...values); },
          async all() { return { results: statement.all(...values) }; }
        };
      }
    };
    return database;
  }
  return {
    name: "meteoscope-local-daily-usage",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;
        if (path !== "/api/daily-usage" && path !== "/api/admin/daily-usage") return next();
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        const finish = (status, body) => {
          response.statusCode = status;
          response.end(JSON.stringify(body));
        };
        if (!isLoopbackRequest(request)) return finish(403, {});
        try {
          if (path === "/api/admin/daily-usage" && request.method === "GET") {
            const cookie = String(request.headers.cookie ?? "").split(";")
              .map(part => part.trim()).find(part => part.startsWith("weather_viewer_admin=")) ?? "";
            if (!cookie) return finish(401, { error: "認証が必要です。" });
            const session = await fetch(new URL("/api/admin/session", apiTarget), {
              headers: { Cookie: cookie },
              signal: AbortSignal.timeout(10000)
            });
            if (!session.ok) return finish(503, { error: "管理者認証を確認できませんでした。" });
            if (!(await session.json()).authenticated) return finish(401, { error: "認証が必要です。" });
            return finish(200, await readDailyUsage(getDatabase()));
          }
          if (path !== "/api/daily-usage" || request.method !== "POST") return finish(405, {});
          if (request.headers.origin !== `http://${request.headers.host}`) return finish(403, {});
          let body = "";
          for await (const chunk of request) {
            body += chunk;
            if (Buffer.byteLength(body) > 1024) return finish(413, {});
          }
          let payload;
          try { payload = JSON.parse(body); } catch { return finish(400, {}); }
          if (!payload || typeof payload.visitor !== "string") return finish(400, {});
          const valid = await recordDailyUsage(getDatabase(), payload.visitor, payload.tab);
          return finish(valid ? 200 : 400, {});
        } catch {
          return finish(503, { error: "利用状況を取得できませんでした。" });
        }
      });
    }
  };
}
