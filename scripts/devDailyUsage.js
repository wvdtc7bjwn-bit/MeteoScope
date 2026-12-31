import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { recordDailyUsage } from "../functions/_shared/dailyUsage.js";

// Keep development usage separate from the production D1 database.
export function localDailyUsageApi({ isLoopbackRequest }) {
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
        // Admin reads use the authenticated Pages API proxy, just like other
        // admin resources. Only local app events are written to SQLite.
        if (path !== "/api/daily-usage") return next();
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        const finish = (status, body) => {
          response.statusCode = status;
          response.end(JSON.stringify(body));
        };
        if (!isLoopbackRequest(request)) return finish(403, {});
        try {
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
