export class RequestBodyError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function readBoundedBody(request, limit) {
  const tooLarge = () => new RequestBodyError("リクエストが大きすぎます。", 413);
  if (Number(request.headers.get("Content-Length")) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readBoundedJson(request, limit) {
  const text = new TextDecoder().decode(await readBoundedBody(request, limit));
  try {
    const value = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch {
    // Return a fixed error without exposing the input.
  }
  throw new RequestBodyError("JSON形式が不正です。", 400);
}
