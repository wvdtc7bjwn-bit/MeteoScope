export const MAX_JMA_DAILY_PAYLOAD_BYTES = 1_500_000;
export const JMA_DAILY_GZIP_PREFIX = "gzip:v1:";
export const JMA_DAILY_PAYLOAD_FORMATS_HEADER = "x-meteoscope-daily-payload-formats";
export const JMA_DAILY_PAYLOAD_FORMATS = "json,gzip-v1";

export async function compressJmaDailyPayload(json) {
  const stream = new Response(json).body.pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return JMA_DAILY_GZIP_PREFIX + encodeBase64(bytes);
}

export async function readJmaDailyPayload(stored, expectedBytes) {
  if (typeof stored !== "string" || !stored.startsWith(JMA_DAILY_GZIP_PREFIX)) return stored;

  if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0
      || expectedBytes > MAX_JMA_DAILY_PAYLOAD_BYTES) {
    throw new Error("jma_daily_payload_invalid_size");
  }
  const base64 = stored.slice(JMA_DAILY_GZIP_PREFIX.length);
  const bytes = typeof Uint8Array.fromBase64 === "function"
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const stream = new Response(bytes).body.pipeThrough(new DecompressionStream("gzip"));
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let json = "";
  for await (const chunk of stream) {
    size += chunk.byteLength;
    if (size > expectedBytes) throw new Error("jma_daily_payload_size_mismatch");
    json += decoder.decode(chunk, { stream: true });
  }
  if (size !== expectedBytes) throw new Error("jma_daily_payload_size_mismatch");
  return json + decoder.decode();
}

function encodeBase64(bytes) {
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  // Older runtimes support btoa but limit how many function arguments can be spread at once.
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}
