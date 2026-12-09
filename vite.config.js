import { onRequest as handleFocalMechanismRequest } from "./functions/api/jma-focal-mechanism.js";
import { defineConfig } from "vite";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { onRequest as handleWeeklyWeatherRequest } from "./functions/api/weekly-weather.js";
import { loadWarningChatContext } from "./functions/_shared/warningChatContext.js";
import { normalizeWarningChatSelection } from "./src/ai/warningChatPolicy.js";
import { onRequestGet as handleEarthquakeHistoryRequest } from "./functions/api/earthquake-history.js";
import { onRequestGet as handleEarthquakeHistoryEventRequest } from "./functions/api/earthquake-history-event.js";
import { onRequestGet as handleEarthquakeRecentRequest } from "./functions/api/earthquake-recent.js";
import { onRequest as handleJmaDisasterCasesRequest } from "./functions/api/jma-disaster-cases.js";
import { onRequest as handleJmaUpperAirArchiveRequest } from "./functions/api/jma-upper-air-archive.js";
import { findLatestUpperAirObservation } from "./functions/api/upper-air.js";
import { buildGfsSubsetUrl, getLatestGfsCycle, parseGfsPointProfile, normalizeGfsCoordinates } from "./functions/api/gfs-profile.js";
import { baseMapTileManifest } from "./src/map/data/baseMapTileManifest.js";
import { fetchStationFrame } from "./workers/kyoshin/src/feed.js";

const cloudflareApiTarget = process.env.METEOSCOPE_API_TARGET || "https://meteoscope.pages.dev";

function isLoopbackRequest(request) {
  const host = String(request.headers.host ?? "").toLowerCase().replace(/:\d+$/u, "");
  const address = String(request.socket?.remoteAddress ?? "");
  return ["localhost", "127.0.0.1", "[::1]"].includes(host)
    && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address);
}

export default defineConfig({
  plugins: [inlineStartupTheme(), githubPagesContentSecurityPolicy(), baseMapPreloadHints(), localWarningChatApi(), localReadOnlyPagesApi("jma-focal-mechanism", "/api/jma-focal-mechanism", handleFocalMechanismRequest), localReadOnlyPagesApi("earthquake-recent", "/api/earthquake-recent", handleEarthquakeRecentRequest), localActiveFaultApi(), localWeeklyWeatherApi(), localEarthquakeHistoryApi(), localEarthquakeHistoryEventApi(), localJmaDisasterCasesApi(), localJmaUpperAirArchiveApi(), localUpperAirApi(), localGfsProfileApi(), localKyoshinApi()],
  base: process.env.GITHUB_PAGES === "true" ? "/MeteoScope/" : "/",
  server: {
    fs: { deny: [".env", ".env.*", ".dev.vars", ".dev.vars.*", ".npmrc", "*.{crt,pem,key,p12,pfx}", "**/.git/**", "**/.cache/early-access/**", "**/.private-data/**"] },
    watch: { ignored: ["**/.cache", "**/.cache/**"] },
    proxy: {
      "/api": {
        target: cloudflareApiTarget,
        changeOrigin: true,
        secure: true,
        ws: true
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        main: "index.html",
        admin: "admin.html"
      },
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll("\\", "/");
          if (normalizedId.endsWith("?raw")) return undefined;
          if (normalizedId.includes("/node_modules/maplibre-gl/")) {
            return "map-engine";
          }
          if (normalizedId.includes("/node_modules/pdfjs-dist/")) {
            return "document-viewer";
          }
          if (/\/src\/map\/data\/world(?:Land|Countries)GeoJson\.js$/u.test(normalizedId)) {
            return "world-geometry";
          }
          return undefined;
        }
      }
    }
  }
});

function inlineStartupTheme() {
  const themeTag = '<script src="/theme-init.js"></script>';
  return {
    name: "meteoscope-startup-theme",
    transformIndexHtml: {
      order: "pre",
      async handler(html) {
        if (!html.includes(themeTag)) return html;
        const script = await readFile(new URL("./public/theme-init.js", import.meta.url), "utf8");
        // Match the CSP hash on both LF and CRLF checkouts.
        return html.replace(themeTag, () => `<script>${script.replace(/\r\n?/gu, "\n").trim()}</script>`);
      }
    }
  };
}

function githubPagesContentSecurityPolicy() {
  return {
    name: "meteoscope-github-pages-csp",
    apply: "build",
    async transformIndexHtml() {
      if (process.env.GITHUB_PAGES !== "true") return [];
      const headers = await readFile(new URL("./public/_headers", import.meta.url), "utf8");
      const policy = headers.match(/^\s*Content-Security-Policy: ([^\r\n]+)$/mu)?.[1];
      if (!policy) throw new Error("Content-Security-Policy is missing from public/_headers");
      // The meta delivery method does not support frame-ancestors.
      const content = policy.split(/;\s*/u).filter((directive) => !directive.startsWith("frame-ancestors ")).join("; ");
      return [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content }, injectTo: "head-prepend" }];
    }
  };
}

// Local development can inspect official sources, but never bypasses the server
// account/budget checks to invoke AI or silently proxies chat into production.
function localWarningChatApi() {
  return {
    name: "meteoscope-local-warning-chat-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        if (url.pathname !== "/api/warning-chat") return next();
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        if (!isLoopbackRequest(request)) { response.statusCode = 403; return response.end(JSON.stringify({ error: "localhostからのみ利用できます。" })); }
        if (request.method !== "GET") { response.statusCode = 503; return response.end(JSON.stringify({ error: "ローカルではAIを呼び出しません。Workers AIの設定後に、認証と利用上限を備えたAPIで検証してください。" })); }
        try {
          const areaCode = url.searchParams.get("areaCode");
          const result = areaCode ? { context: await loadWarningChatContext(areaCode, normalizeWarningChatSelection(Object.fromEntries(url.searchParams))) } : { configured: false };
          response.end(JSON.stringify(result));
        } catch {
          response.statusCode = 503;
          response.end(JSON.stringify({ error: "気象庁の最新情報を確認できませんでした。" }));
        }
      });
    }
  };
}

function localActiveFaultApi() {
  return {
    name: "meteoscope-local-active-fault-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
        const jshisOverview = pathname === "/api/local-jshis-fault-overview";
        if (!jshisOverview && pathname !== "/api/local-active-fault") return next();
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        if (!isLoopbackRequest(request)) {
          response.statusCode = 403;
          return response.end(JSON.stringify({ error: "localhost からのみ利用できます。" }));
        }
        if (request.method !== "GET") {
          response.statusCode = 405;
          return response.end(JSON.stringify({ error: "Method not allowed" }));
        }
        try {
          if (jshisOverview) return response.end(JSON.stringify(await readLocalJshisFaultOverview()));
          const path = process.env.METEOSCOPE_LOCAL_GSJ_PATH || ".cache/early-access/active-fault.geojson";
          const text = await readFile(resolve(path), "utf8");
          const data = JSON.parse(text);
          if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) throw new Error("Invalid GeoJSON");
          return response.end(text);
        } catch {
          response.statusCode = 503;
          return response.end(JSON.stringify({ error: jshisOverview
            ? "ローカルのJ-SHISタイルが揃っていません。"
            : "ローカルの産総研活断層データを読み込めません。METEOSCOPE_LOCAL_GSJ_PATH を設定してください。" }));
        }
      });
    }
  };
}

async function readLocalJshisFaultOverview() {
  const archive = resolve(".private-data/jshis");
  const manifest = JSON.parse(await readFile(resolve(archive, "latest.json"), "utf8"));
  const { loadActiveFaultOverview } = await import("./src/simulation/activeFaultCatalog.js");
  return loadActiveFaultOverview({ fetcher: async (url) => {
    const hash = manifest.index?.find(entry => entry.source === url)?.sha256;
    if (!/^[a-f0-9]{64}$/u.test(hash ?? "")) throw new Error("Missing archived official tile");
    return new Response(await readFile(resolve(archive, "index", `${hash}.mvt`)));
  } });
}

function localJmaDisasterCasesApi() {
  return localReadOnlyPagesApi("jma-disaster-cases", "/api/jma-disaster-cases", handleJmaDisasterCasesRequest);
}

function localJmaUpperAirArchiveApi() {
  return localReadOnlyPagesApi("jma-upper-air-archive", "/api/jma-upper-air-archive", handleJmaUpperAirArchiveRequest);
}

function localReadOnlyPagesApi(name, pathname, handler) {
  return {
    name: `meteoscope-local-${name}-api`,
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== pathname) {
          next();
          return;
        }

        try {
          const result = await handler({
            request: new Request(requestUrl, { method: request.method, headers: request.headers })
          });
          response.statusCode = result.status;
          result.headers.forEach((value, name) => response.setHeader(name, value));
          response.end(request.method === "HEAD" ? undefined : Buffer.from(await result.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`[${name}] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: `${name.replaceAll("-", "_")}_unavailable` }));
        }
      });
    }
  };
}

function localKyoshinApi() {
  let stations;
  let sampleSecond = -1;
  let sample;
  return {
    name: "meteoscope-local-kyoshin-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (new URL(request.url ?? "/", "http://localhost").pathname !== "/api/local-kyoshin") return next();
        response.setHeader("Cache-Control", "no-store");
        if (!isLoopbackRequest(request) || request.headers["sec-fetch-site"] === "cross-site") {
          response.statusCode = 403;
          return response.end();
        }
        if (request.method !== "GET") {
          response.statusCode = 405;
          return response.end();
        }
        const second = Math.floor(Date.now() / 1000);
        if (!sample || second !== sampleSecond) {
          sampleSecond = second;
          sample = (async () => {
            stations ??= JSON.parse(await readFile(new URL("./src/kyoshin/stations.json", import.meta.url), "utf8"));
            // The provider's official personal-viewing endpoint uses HTTP.
            const feed = { mode: "gif", url: "http://www.kmoni.bosai.go.jp" };
            const data = await fetchStationFrame(feed, stations);
            return JSON.stringify({ type: "kyoshin", source: "kyoshin", data });
          })();
        }
        try {
          const body = await sample;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(body);
        } catch {
          response.statusCode = 503;
          response.end();
        }
      });
    }
  };
}

function localWeeklyWeatherApi() {
  return {
    name: "meteoscope-local-weekly-weather-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== "/api/weekly-weather") {
          next();
          return;
        }

        try {
          const result = await handleWeeklyWeatherRequest({
            request: new Request(requestUrl, {
              method: request.method,
              headers: request.headers
            })
          });
          response.statusCode = result.status;
          result.headers.forEach((value, name) => response.setHeader(name, value));
          response.end(request.method === "HEAD" ? undefined : Buffer.from(await result.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`[weekly-weather] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/xml; charset=utf-8");
          response.end('<?xml version="1.0" encoding="UTF-8"?><error>weekly_forecast_unavailable</error>');
        }
      });
    }
  };
}

function localEarthquakeHistoryApi() {
  return {
    name: "meteoscope-local-earthquake-history-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== "/api/earthquake-history") {
          next();
          return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.statusCode = 405;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ ok: false, error: "method_not_allowed" }));
          return;
        }
        try {
          const result = await handleEarthquakeHistoryRequest({
            request: new Request(requestUrl, { method: request.method, headers: request.headers }),
            waitUntil: () => {}
          });
          response.statusCode = result.status;
          result.headers.forEach((value, name) => response.setHeader(name, value));
          response.end(request.method === "HEAD" ? undefined : Buffer.from(await result.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`[earthquake-history] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ ok: false, error: "jma_query_failed" }));
        }
      });
    }
  };
}

function localEarthquakeHistoryEventApi() {
  return {
    name: "meteoscope-local-earthquake-history-event-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== "/api/earthquake-history-event") {
          next();
          return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.statusCode = 405;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ ok: false, error: "method_not_allowed" }));
          return;
        }
        try {
          const result = await handleEarthquakeHistoryEventRequest({
            request: new Request(requestUrl, { method: request.method, headers: request.headers }),
            waitUntil: () => {}
          });
          response.statusCode = result.status;
          result.headers.forEach((value, name) => response.setHeader(name, value));
          response.end(request.method === "HEAD" ? undefined : Buffer.from(await result.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`[earthquake-history-event] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ ok: false, error: "jma_event_query_failed" }));
        }
      });
    }
  };
}

function localUpperAirApi() {
  return {
    name: "meteoscope-local-upper-air-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== "/api/upper-air") {
          next();
          return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.statusCode = 405;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "method_not_allowed" }));
          return;
        }
        if (!isLoopbackRequest(request)) {
          response.statusCode = 403;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "early_access_required" }));
          return;
        }
        try {
          const station = requestUrl.searchParams.get("station")?.trim() || "47646";
          const observation = await findLatestUpperAirObservation(station);
          if (!observation) {
            response.statusCode = 404;
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(JSON.stringify({ error: "upper_air_observation_not_found" }));
            return;
          }
          response.statusCode = 200;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.setHeader("Cache-Control", "no-store");
          response.end(request.method === "HEAD" ? undefined : JSON.stringify(observation));
        } catch (error) {
          server.config.logger.error(`[upper-air] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "jma_upper_air_unavailable" }));
        }
      });
    }
  };
}

function localGfsProfileApi() {
  return {
    name: "meteoscope-local-gfs-profile-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url ?? "/", "http://localhost");
        if (requestUrl.pathname !== "/api/gfs-profile") {
          next();
          return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.statusCode = 405;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "method_not_allowed" }));
          return;
        }
        if (!isLoopbackRequest(request)) {
          response.statusCode = 403;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "early_access_required" }));
          return;
        }
        const coordinates = normalizeGfsCoordinates(requestUrl.searchParams.get("lat"), requestUrl.searchParams.get("lon"));
        if (!coordinates) {
          response.statusCode = 400;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "coordinates_required" }));
          return;
        }
        try {
          const sourceUrl = buildGfsSubsetUrl(coordinates);
          const result = await fetch(sourceUrl, { headers: { Accept: "application/octet-stream", "User-Agent": "MeteoScope/1.0 (+http://localhost)" } });
          if (!result.ok) throw new Error(`GFS request failed: ${result.status}`);
          const rows = parseGfsPointProfile(await result.arrayBuffer());
          if (rows.length < 8) throw new Error("GFS profile has insufficient pressure levels");
          const cycle = getLatestGfsCycle();
          const payload = {
            source: "NOAA GFS 0.25°",
            forecastHour: 0,
            coordinates,
            cycle: { date: cycle.date, hour: cycle.hour },
            rows,
            sourceUrl
          };
          response.statusCode = 200;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.setHeader("Cache-Control", "no-store");
          response.end(request.method === "HEAD" ? undefined : JSON.stringify(payload));
        } catch (error) {
          server.config.logger.error(`[gfs-profile] local API failed: ${error?.message ?? error}`);
          response.statusCode = 502;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "noaa_gfs_unavailable" }));
        }
      });
    }
  };
}

// GeoJSON preloads would waste bandwidth when testing the pre-tiled map.
function baseMapPreloadHints() {
  let vectorEnabled = false;
  return {
    name: "meteoscope-base-map-preload-hints",
    configResolved(config) { vectorEnabled = config.env.VITE_MAP_GEOMETRY === "vector"; },
    configureServer(server) {
      if (!vectorEnabled) return;
      const { version, tiles } = baseMapTileManifest;
      const tilePaths = new Set(tiles.map(key => `/data/base-map-tiles/${version}/${key}.pbf`));
      server.middlewares.use((request, response, next) => {
        if (tilePaths.has((request.url ?? "").split("?", 1)[0])) {
          // Use the same cache policy as Pages for versioned tiles.
          response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
        next();
      });
    },
    transformIndexHtml(html) {
      if (!vectorEnabled) return html;
      return html.replace(/<link rel="preload" as="fetch" href="[^"<>]*data\/(?:jma-weather-warning-municipalities-map|japan-prefectures-map|jma-weather-warning-municipality-fixes)\.geojson" crossorigin\s*\/>/g, "");
    }
  };
}
