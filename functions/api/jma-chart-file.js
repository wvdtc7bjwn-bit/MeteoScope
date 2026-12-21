const MAX_BYTES = 20 * 1024 * 1024;
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff"
};

// Accept only the published JMA chart paths used by the chart lists and archive.
export function getJmaChartFileType(value) {
  if (typeof value !== "string") return null;
  if (/^https:\/\/www\.jma\.go\.jp\/bosai\/numericmap\/data\/nwpmap\/[a-z0-9]+(?:_(?:00|12))?\.(?:pdf|png)$/u.test(value)) return value.endsWith(".pdf") ? "application/pdf" : "image/png";
  if (/^https:\/\/www\.data\.jma\.go\.jp\/cpd\/data\/longfcst\/fax\/[a-z0-9]+_12\.png$/u.test(value)) return "image/png";
  if (/^https:\/\/www\.data\.jma\.go\.jp\/yoho\/data\/wxchart\/archive\/20\d{2}_(?:0[1-9]|1[0-2])\/PDFDATA\/AUMAP\/Au(?:850|700|500|300)_20\d{6}(?:00|12)\.pdf$/u.test(value)) return "application/pdf";
  return null;
}

export async function onRequest({ request }) {
  const respond = (status, error) => new Response(JSON.stringify({ error }), {
    status, headers: { ...HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
  if (request.method !== "GET" && request.method !== "HEAD") return respond(405, "method_not_allowed");
  const url = new URL(request.url).searchParams.get("url");
  const type = getJmaChartFileType(url);
  if (!type) return respond(400, "invalid_chart_url");
  try {
    // Workers supports manual redirects. Never follow a redirect from the allowlisted host.
    const upstream = await fetch(url, { redirect: "manual", cf: { cacheTtl: 900, cacheEverything: true } });
    if (!upstream.ok) return respond(upstream.status === 404 ? 404 : 502, "chart_unavailable");
    const declaredType = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (declaredType !== type || Number(upstream.headers.get("content-length")) > MAX_BYTES) return respond(502, "invalid_chart_file");
    const reader = upstream.body?.getReader();
    if (!reader) return respond(502, "empty_chart_file");
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return respond(502, "chart_too_large");
      }
      chunks.push(value);
    }
    if (!size) return respond(502, "empty_chart_file");
    return new Response(request.method === "HEAD" ? null : new Blob(chunks), {
      headers: { ...HEADERS, "Content-Type": type, "Cache-Control": "public, max-age=900, s-maxage=900" }
    });
  } catch {
    return respond(502, "chart_unavailable");
  }
}
