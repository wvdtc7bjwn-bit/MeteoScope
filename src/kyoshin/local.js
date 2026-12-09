export function createLocalKyoshinConnection() {
  const connection = new EventTarget();
  const controller = new AbortController();
  let timer;

  async function poll() {
    const started = performance.now();
    try {
      const response = await fetch("/api/local-kyoshin", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("kyoshin_source_unavailable");
      const data = await response.text();
      if (!controller.signal.aborted) connection.dispatchEvent(new MessageEvent("message", { data }));
    } catch {
      if (!controller.signal.aborted) connection.dispatchEvent(new Event("error"));
    } finally {
      if (!controller.signal.aborted) timer = setTimeout(poll, Math.max(0, 1_000 - (performance.now() - started)));
    }
  }

  connection.close = () => {
    controller.abort();
    clearTimeout(timer);
  };
  timer = setTimeout(poll, 0);
  return connection;
}
