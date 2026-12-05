export function hasReadyMapGeometry(map, sourceIds, layerIds) {
  try {
    return sourceIds.every(id => map.getSource(id) && map.isSourceLoaded(id))
      && layerIds.every(id => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
  } catch {
    // Style/source metadata may not yet have been installed.
    return false;
  }
}

// A render event is emitted after MapLibre paints. Only the required basemap
// sources gate startup; optional imagery and world geometry must not gate it.
export function waitForInitialMapGeometry(map, {
  sourceIds,
  layerIds,
  timeoutMs = 8000,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  visibilityTarget = globalThis.document,
  signal,
  onState = () => {}
}) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const required = new Set(sourceIds);
    let settled = false;
    let sourcesReady = false;
    let contextLost = false;
    let timer;
    const finish = (ready, reason) => {
      if (settled) return;
      settled = true;
      clearTimer(timer);
      for (const [event, handler] of listeners) map.off(event, handler);
      visibilityTarget?.removeEventListener("visibilitychange", onVisibilityChange);
      signal?.removeEventListener("abort", onAbort);
      onState(ready ? "paint-ready" : reason);
      resolve(ready);
    };
    const ready = () => !visibilityTarget?.hidden && !contextLost && hasReadyMapGeometry(map, sourceIds, layerIds);
    const requestPaint = () => {
      if (settled || !ready()) return;
      if (!sourcesReady) {
        sourcesReady = true;
        onState("sources-ready");
      }
      map.triggerRepaint();
    };
    const onRender = () => {
      if (!ready()) return;
      if (!sourcesReady) { sourcesReady = true; onState("sources-ready"); }
      finish(true);
    };
    const onError = (event) => {
      // MapLibre regards errored tiles as settled too. A source-loaded check
      // alone must therefore never turn a failed required tile into success.
      if (required.has(event.sourceId)) finish(false, "source-error");
    };
    const onRemove = () => finish(false, "removed");
    const onAbort = () => finish(false, "aborted");
    const onContextLost = () => {
      contextLost = true;
      sourcesReady = false;
      onState("context-lost");
    };
    const onContextRestored = () => {
      contextLost = false;
      requestPaint();
    };
    const onVisibilityChange = () => {
      clearTimer(timer);
      if (visibilityTarget?.hidden) return;
      timer = setTimer(() => finish(false, "timeout"), timeoutMs);
      requestPaint();
    };
    const listeners = [
      ["sourcedata", requestPaint], ["styledata", requestPaint],
      ["load", requestPaint], ["render", onRender], ["error", onError],
      ["remove", onRemove], ["webglcontextlost", onContextLost], ["webglcontextrestored", onContextRestored]
    ];
    for (const [event, handler] of listeners) map.on(event, handler);
    visibilityTarget?.addEventListener("visibilitychange", onVisibilityChange);
    signal?.addEventListener("abort", onAbort, { once: true });
    onState("waiting");
    onVisibilityChange();
  });
}
