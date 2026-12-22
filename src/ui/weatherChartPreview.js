let activePreview;

const ZOOM_LEVELS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
const MAX_ZOOM = ZOOM_LEVELS.at(-1);

export function stepWeatherChartZoom(zoom, direction) {
  return direction > 0
    ? ZOOM_LEVELS.find((level) => level > zoom + 0.001) ?? MAX_ZOOM
    : [...ZOOM_LEVELS].reverse().find((level) => level < zoom - 0.001) ?? 1;
}

const icons = {
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  external: '<path d="M13 5h6v6m0-6L9 15M10 5H5v14h14v-5"/>',
  previous: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>'
};

export function getChartFileEndpoint(location = globalThis.location) {
  const remote = location?.hostname?.endsWith(".github.io")
    || location?.protocol === "capacitor:"
    || (location?.hostname === "localhost" && !location.port && location.protocol !== "http:");
  return `${remote ? "https://meteoscope.pages.dev" : ""}/api/jma-chart-file`;
}

export function getWeatherChartFitSize(width, height, viewportWidth, viewportHeight, zoom = 1) {
  const scale = Math.min(Math.max(1, viewportWidth - 24) / width, Math.max(1, viewportHeight - 24) / height) * zoom;
  return { width: width * scale, height: height * scale, scale };
}

// Bound both canvas allocation and PDF.js's effective scale on memory-limited devices.
export function getWeatherChartCanvasRatio(width, height, deviceRatio, pdfScale, maxPixels = 2_000_000) {
  if (![width, height, deviceRatio, pdfScale, maxPixels].every(value => Number.isFinite(value) && value > 0)) return 0;
  return Math.min(deviceRatio, 2, Math.sqrt(maxPixels / (width * height)), 4096 / width, 4096 / height, 4 / pdfScale);
}

function releaseCanvas(canvas) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

export function bindChartPreview(link, getChart) {
  link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const chart = getChart();
    if (!chart?.url) return;
    event.preventDefault();
    openWeatherChartPreview(chart, link);
  });
}

function setIcon(element, name) {
  element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

function iconButton(name, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "weather-chart-icon-button";
  button.setAttribute("aria-label", label);
  button.title = label;
  setIcon(button, name);
  return button;
}

function openWeatherChartPreview({ url, title }, trigger) {
  activePreview?.close();
  const dialog = document.createElement("dialog");
  dialog.className = "weather-chart-preview";
  dialog.setAttribute("aria-label", title || "天気図");
  const header = document.createElement("header");
  const heading = document.createElement("div");
  heading.className = "weather-chart-preview-heading";
  const source = document.createElement("span");
  source.textContent = "気象庁 · 天気図";
  const name = document.createElement("strong");
  name.textContent = title || "天気図";
  heading.append(source, name);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "warning-modal-close weather-chart-preview-close";
  close.setAttribute("aria-label", "天気図を閉じる");
  header.append(heading, close);

  const viewport = document.createElement("div");
  viewport.className = "weather-chart-preview-viewport";
  viewport.tabIndex = 0;
  viewport.setAttribute("aria-label", "天気図の表示領域");
  const stage = document.createElement("div");
  stage.className = "weather-chart-preview-stage";
  const status = document.createElement("div");
  status.className = "weather-chart-preview-status";
  status.setAttribute("role", "status");
  stage.append(status);
  viewport.append(stage);

  const footer = document.createElement("footer");
  const tools = document.createElement("div");
  tools.className = "weather-chart-preview-tools";
  const pages = document.createElement("div");
  pages.className = "weather-chart-preview-pages";
  const previous = iconButton("previous", "前のページ");
  const next = iconButton("next", "次のページ");
  const pageLabel = document.createElement("span");
  pageLabel.setAttribute("aria-live", "polite");
  pages.append(previous, pageLabel, next);
  const zoomTools = document.createElement("div");
  zoomTools.className = "weather-chart-preview-zoom";
  const zoomOut = iconButton("minus", "縮小");
  const fit = document.createElement("button");
  fit.type = "button";
  fit.className = "weather-chart-fit-button";
  fit.title = "画面に合わせる";
  fit.setAttribute("aria-label", "画面に合わせる");
  const zoomIn = iconButton("plus", "拡大");
  zoomTools.append(zoomOut, fit, zoomIn);
  const original = document.createElement("a");
  original.className = "weather-chart-preview-original";
  original.href = url;
  original.target = "_blank";
  original.rel = "noopener noreferrer";
  setIcon(original, "external");
  original.append(document.createTextNode("原本"));
  original.setAttribute("aria-label", "気象庁の原本を開く");
  tools.append(pages, zoomTools, original);
  footer.append(tools);
  dialog.append(header, viewport, footer);
  document.body.append(dialog);

  const controller = new AbortController();
  let disposed = false;
  let objectUrl;
  let loadingTask;
  let renderTask;
  let baseTask;
  let basePromise;
  let baseLoadingPage;
  let basePage;
  let baseCanvas;
  let pdf;
  let image;
  let surface;
  let page = 1;
  let zoom = 1;
  let generation = 0;
  let resizeTimer;
  let renderTimer;
  let scrollTimer;
  let scrollPending = false;
  let wheelFrame;
  let wheelZoom;

  function updateControls() {
    pages.hidden = !pdf || pdf.numPages < 2;
    previous.disabled = page <= 1;
    next.disabled = !pdf || page >= pdf.numPages;
    pageLabel.textContent = pdf ? `${page} / ${pdf.numPages}` : "";
    zoomOut.disabled = !surface || zoom <= 1;
    zoomIn.disabled = !surface || zoom >= MAX_ZOOM;
    fit.disabled = !surface || zoom === 1;
    fit.textContent = `${Math.round(zoom * 100)}%`;
  }

  function fittedSize(width, height) {
    return getWeatherChartFitSize(width, height, viewport.clientWidth, viewport.clientHeight, zoom);
  }

  function setSize(element, size) {
    element.style.width = `${size.width}px`;
    element.style.height = `${size.height}px`;
  }

  async function ensureBasePage(pdfPage, pageNumber) {
    if (basePage === pageNumber) return;
    if (baseLoadingPage === pageNumber && basePromise) return basePromise;
    baseTask?.cancel();
    baseLoadingPage = pageNumber;
    const base = pdfPage.getViewport({ scale: 1 });
    // Keep a sharp, bounded full-page backing while the detail view moves.
    const baseScale = Math.min(4, Math.sqrt(2_000_000 / (base.width * base.height)), 4096 / Math.max(base.width, base.height));
    const canvas = document.createElement("canvas");
    canvas.className = "weather-chart-pdf-base";
    canvas.draggable = false;
    const view = pdfPage.getViewport({ scale: baseScale });
    canvas.width = Math.max(1, Math.ceil(view.width));
    canvas.height = Math.max(1, Math.ceil(view.height));
    canvas.style.left = canvas.style.top = "0px";
    baseTask = pdfPage.render({ canvas, viewport: view });
    const task = baseTask;
    basePromise = task.promise.then(() => {
      if (disposed || task !== baseTask || page !== pageNumber) { releaseCanvas(canvas); return; }
      const previousBase = baseCanvas;
      basePage = pageNumber;
      baseCanvas = canvas;
      if (surface) {
        const oldDetails = [...surface.querySelectorAll(".weather-chart-pdf-detail")];
        setSize(canvas, { width: surface.clientWidth, height: surface.clientHeight });
        surface.replaceChildren(canvas);
        oldDetails.forEach(releaseCanvas);
      }
      if (previousBase !== canvas) releaseCanvas(previousBase);
    }).catch(error => { releaseCanvas(canvas); throw error; }).finally(() => {
      if (task === baseTask) { baseLoadingPage = undefined; basePromise = undefined; }
    });
    return basePromise;
  }

  async function renderPage() {
    clearTimeout(renderTimer);
    renderTimer = undefined;
    scrollPending = false;
    const current = ++generation;
    const previousTask = renderTask;
    previousTask?.cancel();
    try {
      if (image) {
        setSize(image, fittedSize(image.naturalWidth, image.naturalHeight));
        surface = image;
        stage.replaceChildren(image);
      } else if (pdf) {
        const pdfPage = await pdf.getPage(page);
        if (disposed || current !== generation) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const size = fittedSize(base.width, base.height);
        if (!surface) {
          surface = document.createElement("div");
          surface.className = "weather-chart-pdf-surface";
          surface.setAttribute("role", "img");
          stage.replaceChildren(surface);
        }
        setSize(surface, size);
        surface.setAttribute("aria-label", `天気図 ${page}ページ`);
        // Keep a full-page image underneath the sharp tile, including while panning.
        await ensureBasePage(pdfPage, page);
        if (disposed || current !== generation) return;
        if (baseCanvas) setSize(baseCanvas, size);
        if (zoom <= 1.001) {
          if (baseCanvas && surface.firstChild !== baseCanvas) surface.replaceChildren(baseCanvas);
          updateControls();
          return;
        }
        const bounds = surface.getBoundingClientRect();
        const visible = viewport.getBoundingClientRect();
        // Render the visible area with a margin so high zoom stays sharp without a huge canvas.
        const margin = 160;
        const left = Math.min(Math.max(0, size.width - 1), Math.max(0, visible.left - bounds.left - margin));
        const top = Math.min(Math.max(0, size.height - 1), Math.max(0, visible.top - bounds.top - margin));
        const width = Math.max(1, Math.min(size.width - left, visible.right - bounds.left + margin - left));
        const height = Math.max(1, Math.min(size.height - top, visible.bottom - bounds.top + margin - top));
        // Wait for cancellation before allocating another detail canvas.
        if (previousTask) await previousTask.promise.catch(() => {});
        if (disposed || current !== generation) return;
        const ratio = getWeatherChartCanvasRatio(width, height, window.devicePixelRatio || 1, size.scale);
        const view = pdfPage.getViewport({ scale: size.scale * ratio });
        const canvas = document.createElement("canvas");
        canvas.className = "weather-chart-pdf-detail";
        canvas.draggable = false;
        canvas.width = Math.max(1, Math.ceil(width * ratio));
        canvas.height = Math.max(1, Math.ceil(height * ratio));
        setSize(canvas, { width, height });
        canvas.style.left = `${left}px`;
        canvas.style.top = `${top}px`;
        const task = pdfPage.render({ canvas, viewport: view, transform: [1, 0, 0, 1, -left * ratio, -top * ratio] });
        renderTask = task;
        let displayed = false;
        try {
          await task.promise;
          if (disposed || current !== generation) return;
          const oldDetails = [...surface.querySelectorAll(".weather-chart-pdf-detail")];
          if (baseCanvas) surface.replaceChildren(baseCanvas, canvas);
          else surface.replaceChildren(canvas);
          displayed = true;
          oldDetails.forEach(releaseCanvas);
        } finally {
          if (!displayed) releaseCanvas(canvas);
          if (renderTask === task) {
            renderTask = undefined;
            scheduleScrollRender();
          }
        }
      }
      updateControls();
    } catch (error) {
      if (!disposed && current === generation && error?.name !== "RenderingCancelledException") showError();
    }
  }

  function changeZoom(value, focus) {
    const oldZoom = zoom;
    zoom = Math.max(1, Math.min(MAX_ZOOM, value));
    if (oldZoom === zoom || !surface) return;
    const viewportRect = viewport.getBoundingClientRect();
    const point = focus ?? { x: viewportRect.left + viewportRect.width / 2, y: viewportRect.top + viewportRect.height / 2 };
    const before = surface.getBoundingClientRect();
    const anchorX = (point.x - before.left) / Math.max(before.width, 1);
    const anchorY = (point.y - before.top) / Math.max(before.height, 1);
    // Resize the current surface immediately while the PDF is rendered at its new resolution.
    const factor = zoom / oldZoom;
    const tiles = pdf ? surface.querySelectorAll("canvas") : [];
    for (const tile of tiles) {
      tile.style.left = `${parseFloat(tile.style.left) * factor}px`;
      tile.style.top = `${parseFloat(tile.style.top) * factor}px`;
      setSize(tile, { width: parseFloat(tile.style.width) * factor, height: parseFloat(tile.style.height) * factor });
    }
    setSize(surface, { width: before.width * factor, height: before.height * factor });
    const after = surface.getBoundingClientRect();
    viewport.scrollLeft += after.left + anchorX * after.width - point.x;
    viewport.scrollTop += after.top + anchorY * after.height - point.y;
    if (zoom === 1) { viewport.scrollLeft = 0; viewport.scrollTop = 0; }
    updateControls();
    if (pdf) {
      generation++;
      renderTask?.cancel();
      clearTimeout(scrollTimer);
      scrollTimer = undefined;
      scrollPending = false;
      clearTimeout(renderTimer);
      renderTimer = setTimeout(() => void renderPage(), 250);
    }
  }

  function showError() {
    status.replaceChildren(document.createTextNode("天気図を表示できませんでした。"));
    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.textContent = "再試行";
    retryButton.addEventListener("click", () => void load());
    status.append(retryButton);
    stage.replaceChildren(status);
  }

  async function load() {
    generation++;
    renderTask?.cancel();
    baseTask?.cancel();
    surface?.querySelectorAll?.("canvas").forEach(releaseCanvas);
    releaseCanvas(baseCanvas);
    if (loadingTask) void loadingTask.destroy().catch(() => {});
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    loadingTask = objectUrl = pdf = image = surface = undefined;
    baseTask = basePromise = baseLoadingPage = basePage = baseCanvas = undefined;
    page = zoom = 1;
    updateControls();
    status.classList.add("is-loading");
    status.textContent = "天気図を読み込んでいます…";
    stage.replaceChildren(status);
    try {
      const response = await fetch(`${getChartFileEndpoint()}?url=${encodeURIComponent(url)}`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Chart request failed: ${response.status}`);
      const blob = await response.blob();
      if (disposed) return;
      if (blob.type === "application/pdf") {
        const { loadPdfJs } = await import("./pdfLibrary.js");
        const library = await loadPdfJs();
        const data = await blob.arrayBuffer();
        if (disposed) return;
        loadingTask = library.getDocument({ data, canvasMaxAreaInBytes: 16 * 1024 * 1024 });
        pdf = await loadingTask.promise;
      } else if (blob.type === "image/png") {
        objectUrl = URL.createObjectURL(blob);
        image = document.createElement("img");
        image.draggable = false;
        image.alt = title || "天気図";
        image.src = objectUrl;
        await image.decode();
      } else throw new Error("Unexpected chart type");
      if (!disposed) await renderPage();
    } catch {
      if (!disposed) showError();
    } finally {
      status.classList.remove("is-loading");
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    controller.abort();
    observer.disconnect();
    clearTimeout(resizeTimer);
    clearTimeout(renderTimer);
    clearTimeout(scrollTimer);
    cancelAnimationFrame(wheelFrame);
    renderTask?.cancel();
    baseTask?.cancel();
    surface?.querySelectorAll?.("canvas").forEach(releaseCanvas);
    releaseCanvas(baseCanvas);
    if (loadingTask) void loadingTask.destroy().catch(() => {});
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    dialog.remove();
    if (activePreview === dialog) activePreview = undefined;
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }

  const observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!disposed && (pdf || image?.naturalWidth)) void renderPage(); }, 120);
  });
  activePreview = dialog;
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", dispose, { once: true });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "+" || event.key === "=") changeZoom(stepWeatherChartZoom(zoom, 1));
    else if (event.key === "-") changeZoom(stepWeatherChartZoom(zoom, -1));
    else if (event.key === "0") changeZoom(1);
    else return;
    event.preventDefault();
  });
  function changePage(offset) {
    if (!pdf || page + offset < 1 || page + offset > pdf.numPages) return;
    page += offset;
    viewport.scrollLeft = viewport.scrollTop = 0;
    void renderPage();
  }
  previous.addEventListener("click", () => changePage(-1));
  next.addEventListener("click", () => changePage(1));
  zoomOut.addEventListener("click", () => changeZoom(stepWeatherChartZoom(zoom, -1)));
  zoomIn.addEventListener("click", () => changeZoom(stepWeatherChartZoom(zoom, 1)));
  fit.addEventListener("click", () => changeZoom(1));
  viewport.addEventListener("wheel", (event) => {
    if (!surface || !event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientHeight : 1;
    const delta = Math.max(-100, Math.min(100, event.deltaY * unit));
    wheelZoom = {
      value: Math.max(1, Math.min(MAX_ZOOM, (wheelZoom?.value ?? zoom) * Math.exp(-delta * 0.003))),
      focus: { x: event.clientX, y: event.clientY }
    };
    if (!wheelFrame) wheelFrame = requestAnimationFrame(() => {
      const pending = wheelZoom;
      wheelFrame = undefined;
      wheelZoom = undefined;
      if (pending) changeZoom(pending.value, pending.focus);
    });
  }, { passive: false });
  function scheduleScrollRender() {
    if (!scrollPending || disposed || !pdf || zoom <= 1 || renderTimer || scrollTimer || renderTask) return;
    scrollTimer = setTimeout(() => {
      scrollTimer = undefined;
      if (!disposed && !renderTimer && !renderTask && scrollPending) void renderPage();
    }, 80);
  }
  viewport.addEventListener("scroll", () => {
    if (!pdf || zoom <= 1) return;
    scrollPending = true;
    scheduleScrollRender();
  }, { passive: true });
  let lastTouchTime = 0;
  viewport.addEventListener("dblclick", (event) => {
    if (Date.now() - lastTouchTime < 700) return;
    changeZoom(zoom === 1 ? 2 : 1, { x: event.clientX, y: event.clientY });
  });
  let mousePan;
  const touches = new Map();
  let touchStart;
  let lastTap;
  const touchPair = () => {
    const [a, b] = touches.values();
    return b && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && surface) {
      lastTouchTime = Date.now();
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      touchStart = touches.size === 1 ? { x: event.clientX, y: event.clientY, time: lastTouchTime } : undefined;
      if (touches.size > 1) lastTap = undefined;
      viewport.setPointerCapture(event.pointerId);
      return;
    }
    if (event.pointerType !== "mouse" || event.button !== 0 || zoom <= 1 || !surface) return;
    mousePan = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add("is-panning");
  });
  viewport.addEventListener("pointermove", (event) => {
    const touch = touches.get(event.pointerId);
    if (touch) {
      const pair = touchPair();
      const dx = event.clientX - touch.x;
      const dy = event.clientY - touch.y;
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pair) {
        const next = touchPair();
        if (pair.distance > 0) changeZoom(zoom * next.distance / pair.distance, pair);
        if (zoom > 1) {
          viewport.scrollLeft -= next.x - pair.x;
          viewport.scrollTop -= next.y - pair.y;
        }
      } else {
        if (touchStart && Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) > 12) touchStart = undefined;
        if (zoom > 1) { viewport.scrollLeft -= dx; viewport.scrollTop -= dy; }
      }
      return;
    }
    if (!mousePan || event.pointerId !== mousePan.id) return;
    viewport.scrollLeft = mousePan.left - (event.clientX - mousePan.x);
    viewport.scrollTop = mousePan.top - (event.clientY - mousePan.y);
  });
  const endPointer = (event) => {
    if (touches.has(event.pointerId)) {
      touches.delete(event.pointerId);
      lastTouchTime = Date.now();
      if (event.type === "pointerup" && !touches.size && touchStart && lastTouchTime - touchStart.time < 300) {
        const tap = { x: event.clientX, y: event.clientY, time: lastTouchTime };
        if (lastTap && tap.time - lastTap.time < 320 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 30) {
          changeZoom(zoom === 1 ? 2 : 1, tap);
          lastTap = undefined;
        } else lastTap = tap;
      }
      touchStart = undefined;
      return;
    }
    if (event.pointerId === mousePan?.id) { mousePan = undefined; viewport.classList.remove("is-panning"); }
  };
  viewport.addEventListener("lostpointercapture", endPointer);
  viewport.addEventListener("pointerup", endPointer);
  viewport.addEventListener("pointercancel", endPointer);
  updateControls();
  dialog.showModal();
  observer.observe(viewport);
  close.focus();
  void load();
}
