import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { setupMunicipalHazardMaps } from "./municipalHazardMaps.js";
import { setupSegmentedControls, syncMobileDockSegmentIndicators } from "./leftPanel.js";

const MAX_RENDER_OUTPUT_SCALE = 2;
const MAX_CANVAS_PIXELS = 7_000_000;
const VISIBLE_PAGE_MARGIN_PX = 900;
const ZOOM_LEVELS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5];
const FIT_ZOOM = 1;
const MIN_ZOOM = ZOOM_LEVELS[0];
const MAX_ZOOM = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
const STORED_PDF_DB_NAME = "weather-viewer-disaster-map";
const STORED_PDF_DB_VERSION = 1;
const STORED_PDF_STORE_NAME = "files";
const STORED_PDF_KEY = "selected-pdf";
const STORED_ANNOTATION_KEY_PREFIX = "annotations:";
const ANNOTATION_CATEGORIES = {
  home: { label: "自宅", symbol: "⌂" },
  shelter: { label: "避難所", symbol: "避" },
  meeting: { label: "集合場所", symbol: "集" },
  danger: { label: "危険箇所", symbol: "!" },
  supplies: { label: "備蓄場所", symbol: "備" },
  note: { label: "その他", symbol: "•" }
};

let disasterMapInitialized = false;
let localPdfUrl = "";
let pdfjsModulePromise;
let clearActivePdfViewer = null;

export async function getStoredDisasterMapPdfInfo() {
  const record = await loadStoredPdf();
  if (!record?.blob) return null;
  return {
    name: record.name || "防災マップ",
    size: record.size || record.blob.size || 0,
    updatedAt: record.updatedAt || record.lastModified || 0
  };
}

export async function clearStoredDisasterMapPdf() {
  await deleteStoredPdf();
  clearActivePdfViewer?.();
}

export function setupDisasterMapModal() {
  if (disasterMapInitialized) return;
  disasterMapInitialized = true;
  try {
    window.localStorage.removeItem("meteoscope-disaster-map-overlay-v1");
  } catch {
    // Storage may be unavailable in private browsing modes.
  }

  const openButton = document.getElementById("disaster-map-button");
  const modal = document.getElementById("disaster-map-modal");
  const fileInput = document.getElementById("disaster-map-file");
  const pages = document.getElementById("disaster-map-pages");
  const pageContent = document.getElementById("disaster-map-page-content");
  const placeholder = document.getElementById("disaster-map-placeholder");
  const status = document.getElementById("disaster-map-status");
  const openLink = document.getElementById("disaster-map-open");
  const clearButton = document.getElementById("disaster-map-clear");
  const toolbar = document.getElementById("disaster-map-toolbar");
  const fileType = document.getElementById("disaster-map-file-type");
  const viewerTools = document.getElementById("disaster-map-viewer-tools");
  const zoomOutButton = document.getElementById("disaster-map-zoom-out");
  const zoomFitButton = document.getElementById("disaster-map-zoom-fit");
  const zoomInButton = document.getElementById("disaster-map-zoom-in");
  const annotationToolbar = document.getElementById("disaster-map-annotation-toolbar");
  const markerAddButton = document.getElementById("disaster-map-marker-add");
  const markerListToggle = document.getElementById("disaster-map-marker-list-toggle");
  const markerAddLabel = markerAddButton?.querySelector("span");
  const markerListLabel = markerListToggle?.querySelector("span");
  const annotationPanel = document.getElementById("disaster-map-annotation-panel");
  const annotationPanelTitle = document.getElementById("disaster-map-annotation-panel-title");
  const annotationPanelClose = document.getElementById("disaster-map-annotation-panel-close");
  const annotationForm = document.getElementById("disaster-map-annotation-form");
  const annotationFields = annotationForm?.querySelector(".disaster-map-annotation-fields");
  const annotationCategory = document.getElementById("disaster-map-annotation-category");
  const annotationTitle = document.getElementById("disaster-map-annotation-title");
  const annotationMemo = document.getElementById("disaster-map-annotation-memo");
  const annotationDelete = document.getElementById("disaster-map-annotation-delete");
  const annotationCancel = document.getElementById("disaster-map-annotation-cancel");
  const annotationList = document.getElementById("disaster-map-annotation-list");

  if (
    !openButton ||
    !modal ||
    !fileInput ||
    !pages ||
    !pageContent ||
    !placeholder ||
    !status ||
    !openLink ||
    !viewerTools ||
    !zoomOutButton ||
    !zoomFitButton ||
    !zoomInButton ||
    !annotationToolbar ||
    !markerAddLabel ||
    !markerListLabel ||
    !annotationPanel ||
    !annotationPanelTitle ||
    !annotationPanelClose ||
    !annotationForm ||
    !annotationCategory ||
    !annotationTitle ||
    !annotationMemo ||
    !annotationDelete ||
    !annotationCancel ||
    !annotationList
  ) {
    return;
  }

  clearActivePdfViewer = () => {
    clearPdfViewer({ deleteStored: false });
    fileInput.value = "";
  };

  let resizeTimer = 0;
  let scrollFrame = 0;
  let loadGeneration = 0;
  let renderGeneration = 0;
  let pdfDocument = null;
  let pdfLoadingTask = null;
  let pageObserver = null;
  let pageStates = [];
  let currentZoom = FIT_ZOOM;
  let pinchState = null;
  let storedPdfRestored = false;
  let storedPdfRestorePromise = null;
  let activeFileKind = "";
  let activeFileKey = "";
  let annotations = [];
  let annotationMode = false;
  let editingAnnotationId = "";
  let pendingAnnotation = null;
  const directoryRoot = document.getElementById("disaster-map-directory");
  const localPanel = document.getElementById("disaster-map-local");
  const modeSwitch = modal.querySelector(".disaster-map-modes");
  const mapModes = [...(modeSwitch?.querySelectorAll("[data-disaster-map-mode]") ?? [])];
  const directory = directoryRoot ? setupMunicipalHazardMaps(directoryRoot) : null;
  let mapMode = directory ? "municipal" : "local";

  function setMapMode(mode) {
    mapMode = mode;
    if (directoryRoot) directoryRoot.hidden = mode !== "municipal";
    if (localPanel) localPanel.hidden = mode !== "local";
    for (const button of mapModes) {
      const selected = button.dataset.disasterMapMode === mode;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    if (!modeSwitch?.classList.contains("is-dragging")) syncMobileDockSegmentIndicators(modeSwitch);
    if (mode === "municipal") void directory?.show();
    else {
      if (!storedPdfRestored && !hasActiveDocument()) void restoreStoredPdf();
      window.requestAnimationFrame(() => {
        if (!modal.hidden && mapMode === "local" && hasActiveDocument()) refreshPageShells();
      });
    }
  }
  setupSegmentedControls(modeSwitch);
  for (const button of mapModes) {
    button.addEventListener("click", () => setMapMode(button.dataset.disasterMapMode));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? mapModes[0] : event.key === "End" ? mapModes.at(-1) : mapModes.find((item) => item !== button);
      setMapMode(next.dataset.disasterMapMode);
      next.focus();
    });
  }

  openButton.addEventListener("click", openDisasterMapModal);

  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-disaster-map-close]")) closeDisasterMapModal();
    if (event.target.closest("[data-disaster-map-pick]")) fileInput.click();
  });

  modal.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!annotationPanel.hidden) closeAnnotationPanel();
      else closeDisasterMapModal();
    }
    if (event.key !== "Tab") return;
    const focusable = [...modal.querySelectorAll("button, a[href], input, select, textarea, summary")]
      .filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.getClientRects().length && !element.closest("[hidden]"));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    showLocalFile(file);
  });

  clearButton?.addEventListener("click", () => {
    clearPdfViewer({ deleteStored: true });
    fileInput.value = "";
  });

  zoomOutButton.addEventListener("click", () => changeZoom(-1));
  zoomFitButton.addEventListener("click", () => setZoom(FIT_ZOOM));
  zoomInButton.addEventListener("click", () => changeZoom(1));
  markerAddButton.addEventListener("click", () => setAnnotationMode(!annotationMode));
  markerListToggle.addEventListener("click", toggleAnnotationList);
  annotationPanelClose.addEventListener("click", closeAnnotationPanel);
  annotationCancel.addEventListener("click", closeAnnotationPanel);
  annotationDelete.addEventListener("click", deleteEditingAnnotation);
  annotationForm.addEventListener("submit", saveEditingAnnotation);
  annotationList.addEventListener("click", handleAnnotationListClick);
  pages.addEventListener("click", handlePageAnnotationClick);
  pages.addEventListener("wheel", handleWheelZoom, { passive: false });
  pages.addEventListener("dblclick", handleDoubleClickZoom);
  pages.addEventListener("touchstart", handleTouchStart, { passive: true });
  pages.addEventListener("touchmove", handleTouchMove, { passive: false });
  pages.addEventListener("touchend", handleTouchEnd, { passive: true });
  pages.addEventListener("touchcancel", clearPinchPreview, { passive: true });

  pages.addEventListener(
    "scroll",
    () => {
      if (!hasActiveDocument() || modal.hidden || scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        renderVisiblePages();
      });
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    if (!hasActiveDocument() || modal.hidden || mapMode !== "local") return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (modal.hidden || mapMode !== "local") return;
      refreshPageShells(getDefaultZoomAnchor());
    }, 180);
  });

  updateZoomControls();

  function openDisasterMapModal() {
    modal.hidden = false;
    openButton.setAttribute("aria-expanded", "true");
    document.body.classList.add("modal-open");
    setMapMode(mapMode);
    window.requestAnimationFrame(() => {
      if (modal.hidden) return;
      if (mapMode === "municipal") mapModes[0]?.focus();
      else if (!pageContent.childElementCount) placeholder.querySelector("[data-disaster-map-pick]")?.focus();
      else modal.querySelector("[data-disaster-map-close].warning-modal-close")?.focus();
    });
  }

  function closeDisasterMapModal() {
    if (modal.hidden) return;
    setAnnotationMode(false);
    closeAnnotationPanel();
    modal.hidden = true;
    openButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("modal-open");
    openButton.focus();
  }

  function showFileDetails(file) {
    if (toolbar) toolbar.hidden = false;
    if (clearButton) clearButton.disabled = false;
    if (fileType) fileType.textContent = isPdfFile(file) ? "PDF" : "画像";
    if (!modal.hidden && placeholder.contains(document.activeElement)) {
      toolbar?.querySelector("[data-disaster-map-pick]")?.focus({ preventScroll: true });
    }
  }

  function showLocalFile(file) {
    if (!isSupportedDisasterMapFile(file)) {
      setStatus("PDFまたはPNG・JPEG画像を選択してください。", "error");
      return;
    }

    const previousFileKey = activeFileKey;
    const nextFileKey = getFileKey(file);
    cleanupPdfDocument();
    releaseLocalPdfUrl();
    localPdfUrl = URL.createObjectURL(file);
    activeFileKind = isPdfFile(file) ? "pdf" : "image";
    activeFileKey = nextFileKey;
    showFileDetails(file);
    if (previousFileKey && previousFileKey !== nextFileKey) {
      void deleteStoredAnnotations(previousFileKey);
    }
    openLink.href = localPdfUrl;
    openLink.hidden = false;
    currentZoom = FIT_ZOOM;
    updateZoomControls();
    setStatus("ファイルを読み込み中...", "ok");
    modal.classList.add("disaster-map-modal--pdf-open");
    void saveStoredPdf(file).catch((error) => {
      console.warn("[DisasterMap] Failed to persist PDF", error);
    });
    void loadDisasterMapDocument(file);
  }

  function restoreStoredPdf() {
    if (storedPdfRestorePromise) return storedPdfRestorePromise;

    storedPdfRestorePromise = (async () => {
      storedPdfRestored = true;
      const restoreGeneration = loadGeneration;
      const record = await loadStoredPdf();
      if (!record?.blob || restoreGeneration !== loadGeneration || localPdfUrl || hasActiveDocument()) return;

      const file = createStoredPdfFile(record);
      setStatus("保存したファイルを復元しています...", "ok");
      cleanupPdfDocument();
      releaseLocalPdfUrl();
      localPdfUrl = URL.createObjectURL(file);
      activeFileKind = isPdfFile(file) ? "pdf" : "image";
      activeFileKey = getFileKey(file);
      showFileDetails(file);
      openLink.href = localPdfUrl;
      openLink.hidden = false;
      currentZoom = FIT_ZOOM;
      updateZoomControls();
      modal.classList.add("disaster-map-modal--pdf-open");
      await loadDisasterMapDocument(file);
    })()
      .catch((error) => {
        console.warn("[DisasterMap] Failed to restore stored PDF", error);
      })
      .finally(() => {
        storedPdfRestorePromise = null;
      });

    return storedPdfRestorePromise;
  }

  function loadDisasterMapDocument(file) {
    return isPdfFile(file) ? loadPdfDocument(file) : loadImageDocument(file);
  }

  async function loadPdfDocument(file) {
    const currentLoad = ++loadGeneration;
    renderGeneration += 1;
    pageContent.replaceChildren();
    pages.scrollTop = 0;
    pages.scrollLeft = 0;
    placeholder.hidden = true;
    pages.setAttribute("aria-busy", "true");

    try {
      const bytes = await file.arrayBuffer();
      if (currentLoad !== loadGeneration) return;
      const pdfjsLib = await loadPdfJs();
      if (currentLoad !== loadGeneration) return;
      const loadingTask = pdfjsLib.getDocument({ data: bytes });
      pdfLoadingTask = loadingTask;
      const pdf = await loadingTask.promise;
      if (currentLoad !== loadGeneration) return;

      pdfDocument = pdf;
      await createPageShells(currentLoad);
      if (currentLoad !== loadGeneration) return;

      setupPageObserver();
      updateZoomControls();
      await loadAnnotationsForActiveFile();
      if (currentLoad !== loadGeneration) return;
      renderVisiblePages();
      if (fileType) fileType.textContent = `PDF · ${pdf.numPages}ページ`;
      setStatus(`${pdf.numPages}ページのPDFを表示しています。`, "ready");
    } catch (error) {
      if (currentLoad !== loadGeneration) return;
      console.error("[DisasterMap] PDF render failed", error);
      cleanupPdfDocument();
      pageContent.replaceChildren();
      placeholder.hidden = false;
      modal.classList.remove("disaster-map-modal--pdf-open");
      setStatus("PDFを表示できませんでした。", "error");
    } finally {
      if (currentLoad === loadGeneration) pages.removeAttribute("aria-busy");
    }
  }

  async function loadImageDocument(file) {
    const currentLoad = ++loadGeneration;
    renderGeneration += 1;
    pageContent.replaceChildren();
    pages.scrollTop = 0;
    pages.scrollLeft = 0;
    placeholder.hidden = true;
    pages.setAttribute("aria-busy", "true");

    try {
      const image = await loadImage(localPdfUrl);
      if (currentLoad !== loadGeneration) return;
      const shell = document.createElement("div");
      shell.className = "disaster-map-page-shell";
      shell.dataset.page = "1";
      shell.setAttribute("aria-label", "画像");
      const preview = image.cloneNode();
      preview.className = "disaster-map-page disaster-map-image-page";
      preview.alt = "防災マップ";
      shell.appendChild(preview);
      pageStates = [{
        pageNumber: 1,
        shell,
        baseWidth: image.naturalWidth || image.width,
        baseHeight: image.naturalHeight || image.height,
        renderTask: null,
        renderKey: "image",
        image: true
      }];
      const layout = applyShellSize(pageStates[0]);
      preview.style.width = `${layout.cssWidth}px`;
      preview.style.height = `${layout.cssHeight}px`;
      pageContent.appendChild(shell);
      updateZoomControls();
      await loadAnnotationsForActiveFile();
      if (currentLoad !== loadGeneration) return;
      renderMarkersForPage(pageStates[0]);
      setStatus("画像を表示しています。", "ready");
    } catch (error) {
      if (currentLoad !== loadGeneration) return;
      console.error("[DisasterMap] Image render failed", error);
      cleanupPdfDocument();
      pageContent.replaceChildren();
      placeholder.hidden = false;
      modal.classList.remove("disaster-map-modal--pdf-open");
      setStatus("画像を表示できませんでした。", "error");
    } finally {
      if (currentLoad === loadGeneration) pages.removeAttribute("aria-busy");
    }
  }

  async function createPageShells(currentLoad) {
    if (!pdfDocument) return;

    const fragment = document.createDocumentFragment();
    pageStates = [];

    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      if (currentLoad !== loadGeneration) return;
      const page = await pdfDocument.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      page.cleanup();

      const shell = document.createElement("div");
      shell.className = "disaster-map-page-shell is-loading";
      shell.dataset.page = String(pageNumber);
      shell.setAttribute("aria-label", `${pageNumber}ページ`);

      const state = {
        pageNumber,
        shell,
        baseWidth: baseViewport.width,
        baseHeight: baseViewport.height,
        renderTask: null,
        renderKey: ""
      };
      applyShellSize(state);
      pageStates.push(state);
      fragment.appendChild(shell);
    }

    pageContent.appendChild(fragment);
  }

  function setupPageObserver() {
    disconnectPageObserver();
    if (!("IntersectionObserver" in window)) return;

    pageObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const state = pageStates.find((item) => item.shell === entry.target);
            if (state) void renderPage(state);
          }
        }
      },
      {
        root: pages,
        rootMargin: `${VISIBLE_PAGE_MARGIN_PX}px 0px`,
        threshold: 0
      }
    );

    for (const state of pageStates) pageObserver.observe(state.shell);
  }

  function refreshPageShells(anchor = null) {
    if (!pdfDocument && activeFileKind !== "image") return;
    renderGeneration += 1;
    const availableWidth = getAvailableWidth();
    for (const state of pageStates) {
      if (!state.image) {
        cancelPageRender(state);
        state.renderKey = "";
      }
      const layout = applyShellSize(state, availableWidth);
      const renderedPage = state.shell.querySelector(".disaster-map-page");
      if (renderedPage) {
        renderedPage.style.width = `${layout.cssWidth}px`;
        renderedPage.style.height = `${layout.cssHeight}px`;
      }
    }
    restoreZoomAnchor(anchor);
    updateZoomControls();
    renderVisiblePages();
  }

  function renderVisiblePages() {
    if (!pdfDocument) return;

    const rootRect = pages.getBoundingClientRect();
    const topLimit = rootRect.top - VISIBLE_PAGE_MARGIN_PX;
    const bottomLimit = rootRect.bottom + VISIBLE_PAGE_MARGIN_PX;

    for (const state of pageStates) {
      const rect = state.shell.getBoundingClientRect();
      if (rect.bottom >= topLimit && rect.top <= bottomLimit) {
        void renderPage(state);
      }
    }
  }

  async function renderPage(state) {
    if (!pdfDocument || modal.hidden) return;
    const generation = renderGeneration;
    const layout = getPageLayout(state);
    const renderKey = `${generation}:${layout.cssWidth}:${layout.cssHeight}:${currentZoom}`;
    if (state.renderKey === renderKey) return;

    cancelPageRender(state);
    state.renderKey = renderKey;
    state.shell.classList.remove("is-error");
    if (!state.shell.querySelector(".disaster-map-page")) {
      state.shell.classList.add("is-loading");
    }

    let page;
    let renderTask;
    try {
      page = await pdfDocument.getPage(state.pageNumber);
      if (generation !== renderGeneration) return;

      const canvas = document.createElement("canvas");
      canvas.className = "disaster-map-page";
      canvas.dataset.page = String(state.pageNumber);
      canvas.style.width = `${layout.cssWidth}px`;
      canvas.style.height = `${layout.cssHeight}px`;

      const outputScale = getOutputScale(layout.cssWidth, layout.cssHeight);
      canvas.width = Math.max(1, Math.floor(layout.cssWidth * outputScale));
      canvas.height = Math.max(1, Math.floor(layout.cssHeight * outputScale));

      const context = canvas.getContext("2d", { alpha: false });
      const viewport = page.getViewport({ scale: layout.cssScale });
      renderTask = page.render({
        canvasContext: context,
        viewport,
        transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0]
      });
      state.renderTask = renderTask;
      await renderTask.promise;
      if (generation !== renderGeneration) return;
      state.shell.replaceChildren(canvas);
      state.shell.classList.remove("is-loading");
      renderMarkersForPage(state);
    } catch (error) {
      if (generation === renderGeneration && error?.name !== "RenderingCancelledException") {
        state.renderKey = "";
        console.error("[DisasterMap] PDF page render failed", error);
        state.shell.classList.remove("is-loading");
        state.shell.classList.add("is-error");
      }
    } finally {
      if (state.renderTask === renderTask) state.renderTask = null;
      page?.cleanup();
    }
  }

  function applyShellSize(state, availableWidth) {
    const layout = getPageLayout(state, availableWidth);
    state.shell.style.width = `${layout.cssWidth}px`;
    state.shell.style.height = `${layout.cssHeight}px`;
    return layout;
  }

  function getPageLayout(state, availableWidth = getAvailableWidth()) {
    const fitScale = availableWidth / state.baseWidth;
    const cssScale = fitScale * currentZoom;
    return {
      cssScale,
      cssWidth: Math.max(1, Math.floor(state.baseWidth * cssScale)),
      cssHeight: Math.max(1, Math.floor(state.baseHeight * cssScale))
    };
  }

  function getAvailableWidth() {
    const { paddingLeft, paddingRight } = getComputedStyle(pages);
    return Math.max(1, pages.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
  }

  function getOutputScale(cssWidth, cssHeight) {
    const deviceScale = Math.min(window.devicePixelRatio || 1, MAX_RENDER_OUTPUT_SCALE);
    const pixelCount = cssWidth * cssHeight * deviceScale * deviceScale;
    if (pixelCount <= MAX_CANVAS_PIXELS) return deviceScale;
    return Math.sqrt(MAX_CANVAS_PIXELS / (cssWidth * cssHeight));
  }

  function handleWheelZoom(event) {
    if (!hasActiveDocument() || !event.ctrlKey) return;
    if (event.cancelable) event.preventDefault();
    changeZoom(event.deltaY < 0 ? 1 : -1, getZoomAnchor(event.clientX, event.clientY));
  }

  function handleDoubleClickZoom(event) {
    if (!hasActiveDocument()) return;
    const nextZoom = currentZoom >= 1.5 ? FIT_ZOOM : 1.5;
    setZoom(nextZoom, getZoomAnchor(event.clientX, event.clientY));
  }

  function handleTouchStart(event) {
    if (!hasActiveDocument() || event.touches.length !== 2) return;
    const startDistance = getTouchDistance(event.touches);
    if (!startDistance) return;
    const midpoint = getTouchMidpoint(event.touches);
    const contentRect = pageContent.getBoundingClientRect();
    pinchState = {
      startDistance,
      startZoom: currentZoom,
      zoom: currentZoom,
      midpoint,
      dx: 0,
      dy: 0,
      anchor: getZoomAnchor(midpoint.x, midpoint.y)
    };
    pages.classList.add("is-pinch-zooming");
    pageContent.style.transformOrigin = `${midpoint.x - contentRect.left}px ${midpoint.y - contentRect.top}px`;
  }

  function handleTouchMove(event) {
    if (!hasActiveDocument() || !pinchState || event.touches.length !== 2) return;
    const distance = getTouchDistance(event.touches);
    if (!distance) return;

    if (event.cancelable) event.preventDefault();
    const midpoint = getTouchMidpoint(event.touches);
    pinchState.zoom = clampZoom(pinchState.startZoom * (distance / pinchState.startDistance));
    pinchState.dx = midpoint.x - pinchState.midpoint.x;
    pinchState.dy = midpoint.y - pinchState.midpoint.y;
    const previewScale = pinchState.zoom / pinchState.startZoom;
    pageContent.style.transform = `translate(${pinchState.dx}px, ${pinchState.dy}px) scale(${previewScale})`;
  }

  function handleTouchEnd(event) {
    if (event.touches.length >= 2 || !pinchState) return;
    const { zoom, anchor, dx, dy } = pinchState;
    clearPinchPreview();
    setZoom(zoom, anchor && {
      ...anchor,
      viewportX: anchor.viewportX + dx,
      viewportY: anchor.viewportY + dy
    });
  }

  function getTouchDistance(touches) {
    const first = touches[0];
    const second = touches[1];
    return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
  }

  function getTouchMidpoint(touches) {
    const first = touches[0];
    const second = touches[1];
    return {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2
    };
  }

  function changeZoom(direction, anchor = getDefaultZoomAnchor()) {
    const nextZoom = direction > 0
      ? ZOOM_LEVELS.find((level) => level > currentZoom)
      : ZOOM_LEVELS.findLast((level) => level < currentZoom);
    if (nextZoom != null) setZoom(nextZoom, anchor);
  }

  function setZoom(nextZoom, anchor = getDefaultZoomAnchor()) {
    if (!hasActiveDocument()) return;
    const normalizedZoom = Number(clampZoom(nextZoom).toFixed(2));
    if (normalizedZoom === currentZoom) {
      restoreZoomAnchor(anchor);
      return;
    }
    currentZoom = normalizedZoom;
    refreshPageShells(anchor);
  }

  function clampZoom(zoom) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
  }

  function getDefaultZoomAnchor() {
    const rect = pages.getBoundingClientRect();
    return getZoomAnchor(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function getZoomAnchor(clientX, clientY) {
    let anchorShell;
    let anchorRect;
    let closestDistance = Infinity;
    for (const { shell } of pageStates) {
      const rect = shell.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const distance = Math.max(rect.top - clientY, clientY - rect.bottom, 0);
      if (distance < closestDistance) {
        anchorShell = shell;
        anchorRect = rect;
        closestDistance = distance;
      }
      if (clientY <= rect.bottom) break;
    }
    if (!anchorShell) return null;

    const viewport = pages.getBoundingClientRect();
    const x = clientX - anchorRect.left;
    const y = clientY - anchorRect.top;
    const xRatio = clampRatio(x / anchorRect.width);
    const yRatio = clampRatio(y / anchorRect.height);
    return {
      shell: anchorShell,
      viewportX: clientX - viewport.left,
      viewportY: clientY - viewport.top,
      xRatio,
      yRatio,
      offsetX: x - xRatio * anchorRect.width,
      offsetY: y - yRatio * anchorRect.height
    };
  }

  function restoreZoomAnchor(anchor) {
    if (!anchor?.shell.isConnected) return;
    const viewport = pages.getBoundingClientRect();
    const rect = anchor.shell.getBoundingClientRect();
    pages.scrollLeft += rect.left - viewport.left + anchor.xRatio * rect.width + anchor.offsetX - anchor.viewportX;
    pages.scrollTop += rect.top - viewport.top + anchor.yRatio * rect.height + anchor.offsetY - anchor.viewportY;
  }

  function updateZoomControls() {
    const hasDocument = hasActiveDocument();
    viewerTools.hidden = !hasDocument;
    zoomOutButton.disabled = !hasDocument || currentZoom === MIN_ZOOM;
    zoomFitButton.disabled = !hasDocument || currentZoom === FIT_ZOOM;
    zoomInButton.disabled = !hasDocument || currentZoom === MAX_ZOOM;
    zoomFitButton.textContent = `${Math.round(currentZoom * 100)}%`;
  }

  function hasActiveDocument() {
    return Boolean(pdfDocument || activeFileKind === "image" && pageStates.length);
  }

  async function loadAnnotationsForActiveFile() {
    annotations = [];
    if (!activeFileKey) {
      updateAnnotationUi();
      return;
    }
    const requestedFileKey = activeFileKey;
    try {
      const record = await loadStoredAnnotations(requestedFileKey);
      if (requestedFileKey !== activeFileKey) return;
      annotations = normalizeAnnotations(record?.items);
    } catch (error) {
      if (requestedFileKey !== activeFileKey) return;
      console.warn("[DisasterMap] Failed to load annotations", error);
    }
    updateAnnotationUi();
    renderAllMarkers();
  }

  function handlePageAnnotationClick(event) {
    const marker = event.target.closest("[data-disaster-map-annotation-id]");
    if (marker) {
      event.stopPropagation();
      const item = annotations.find((annotation) => annotation.id === marker.dataset.disasterMapAnnotationId);
      if (item) openAnnotationEditor(item);
      return;
    }
    if (!annotationMode) return;
    const shell = event.target.closest(".disaster-map-page-shell");
    if (!shell || event.target.closest(".disaster-map-annotation-layer")) return;
    const rect = shell.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pageNumber = Math.max(1, Number(shell.dataset.page) || 1);
    pendingAnnotation = {
      id: createAnnotationId(),
      pageNumber,
      x: clampRatio((event.clientX - rect.left) / rect.width),
      y: clampRatio((event.clientY - rect.top) / rect.height),
      category: "danger",
      title: "",
      memo: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setAnnotationMode(false);
    openAnnotationEditor(pendingAnnotation, { isNew: true });
  }

  function setAnnotationMode(enabled) {
    annotationMode = Boolean(enabled && hasActiveDocument());
    markerAddButton.setAttribute("aria-pressed", String(annotationMode));
    markerAddLabel.textContent = annotationMode ? "位置をタップ" : "目印追加";
    pages.classList.toggle("is-annotation-mode", annotationMode);
    if (annotationMode) closeAnnotationPanel();
  }

  function openAnnotationEditor(annotation, { isNew = false } = {}) {
    if (!annotation) return;
    pendingAnnotation = { ...annotation };
    editingAnnotationId = isNew ? "" : annotation.id;
    annotationPanel.hidden = false;
    annotationForm.hidden = false;
    annotationList.hidden = true;
    annotationPanelTitle.textContent = isNew ? "目印を追加" : "防災メモを編集";
    annotationCategory.value = ANNOTATION_CATEGORIES[annotation.category] ? annotation.category : "note";
    annotationTitle.value = annotation.title || "";
    annotationMemo.value = annotation.memo || "";
    annotationDelete.hidden = isNew;
    markerListToggle.setAttribute("aria-expanded", "false");
    if (annotationFields) annotationFields.scrollTop = 0;
    annotationPanelTitle.focus({ preventScroll: true });
  }

  function closeAnnotationPanel() {
    annotationPanel.hidden = true;
    annotationForm.hidden = true;
    annotationList.hidden = true;
    markerListToggle.setAttribute("aria-expanded", "false");
    editingAnnotationId = "";
    pendingAnnotation = null;
  }

  function toggleAnnotationList() {
    if (!annotationPanel.hidden && !annotationList.hidden) {
      closeAnnotationPanel();
      return;
    }
    setAnnotationMode(false);
    annotationPanel.hidden = false;
    annotationForm.hidden = true;
    annotationList.hidden = false;
    annotationPanelTitle.textContent = `目印一覧 ${annotations.length}件`;
    markerListToggle.setAttribute("aria-expanded", "true");
    renderAnnotationList();
    annotationPanelTitle.focus({ preventScroll: true });
  }

  function saveEditingAnnotation(event) {
    event.preventDefault();
    if (!pendingAnnotation || !activeFileKey) return;
    const category = ANNOTATION_CATEGORIES[annotationCategory.value] ? annotationCategory.value : "note";
    const next = {
      ...pendingAnnotation,
      category,
      title: annotationTitle.value.trim() || ANNOTATION_CATEGORIES[category].label,
      memo: annotationMemo.value.trim(),
      updatedAt: Date.now()
    };
    const existingIndex = annotations.findIndex((annotation) => annotation.id === editingAnnotationId);
    if (existingIndex >= 0) annotations.splice(existingIndex, 1, next);
    else annotations.push(next);
    void persistAnnotations();
    renderAllMarkers();
    updateAnnotationUi();
    closeAnnotationPanel();
  }

  function deleteEditingAnnotation() {
    if (!editingAnnotationId) return;
    annotations = annotations.filter((annotation) => annotation.id !== editingAnnotationId);
    void persistAnnotations();
    renderAllMarkers();
    updateAnnotationUi();
    closeAnnotationPanel();
  }

  async function persistAnnotations() {
    if (!activeFileKey) return;
    try {
      await saveStoredAnnotations(activeFileKey, annotations);
    } catch (error) {
      console.warn("[DisasterMap] Failed to save annotations", error);
      setStatus("防災メモを保存できませんでした。", "error");
    }
  }

  function updateAnnotationUi() {
    const hasDocument = hasActiveDocument();
    annotationToolbar.hidden = !hasDocument;
    markerListLabel.textContent = annotations.length ? `一覧 ${annotations.length}` : "一覧";
    markerAddButton.disabled = !hasDocument;
    markerListToggle.disabled = !hasDocument;
    if (!hasDocument) closeAnnotationPanel();
  }

  function renderAllMarkers() {
    for (const state of pageStates) renderMarkersForPage(state);
    if (!annotationList.hidden) renderAnnotationList();
  }

  function renderMarkersForPage(state) {
    if (!state?.shell) return;
    state.shell.querySelector(".disaster-map-annotation-layer")?.remove();
    const pageAnnotations = annotations.filter((annotation) => annotation.pageNumber === state.pageNumber);
    if (!pageAnnotations.length) return;
    const layer = document.createElement("div");
    layer.className = "disaster-map-annotation-layer";
    for (const annotation of pageAnnotations) {
      const category = ANNOTATION_CATEGORIES[annotation.category] ?? ANNOTATION_CATEGORIES.note;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `disaster-map-marker disaster-map-marker-${annotation.category}`;
      button.dataset.disasterMapAnnotationId = annotation.id;
      button.style.left = `${annotation.x * 100}%`;
      button.style.top = `${annotation.y * 100}%`;
      button.textContent = category.symbol;
      button.setAttribute("aria-label", `${category.label}: ${annotation.title}`);
      button.title = annotation.title;
      layer.appendChild(button);
    }
    state.shell.appendChild(layer);
  }

  function renderAnnotationList() {
    annotationList.replaceChildren();
    if (!annotations.length) {
      const empty = document.createElement("p");
      empty.className = "disaster-map-annotation-empty";
      empty.textContent = "目印はまだありません。";
      annotationList.appendChild(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const annotation of annotations.slice().sort((a, b) => a.pageNumber - b.pageNumber || b.updatedAt - a.updatedAt)) {
      const category = ANNOTATION_CATEGORIES[annotation.category] ?? ANNOTATION_CATEGORIES.note;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "disaster-map-annotation-list-item";
      button.dataset.disasterMapAnnotationId = annotation.id;
      const symbol = document.createElement("span");
      symbol.className = `disaster-map-annotation-list-symbol disaster-map-marker-${annotation.category}`;
      symbol.textContent = category.symbol;
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = annotation.title;
      const meta = document.createElement("small");
      meta.textContent = `${annotation.pageNumber}ページ・${category.label}`;
      copy.append(title, meta);
      button.append(symbol, copy);
      fragment.appendChild(button);
    }
    annotationList.appendChild(fragment);
  }

  function handleAnnotationListClick(event) {
    const button = event.target.closest("[data-disaster-map-annotation-id]");
    if (!button) return;
    const annotation = annotations.find((item) => item.id === button.dataset.disasterMapAnnotationId);
    if (!annotation) return;
    const state = pageStates.find((item) => item.pageNumber === annotation.pageNumber);
    state?.shell.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    if (state && pdfDocument) void renderPage(state);
    openAnnotationEditor(annotation);
  }

  function cleanupPdfDocument() {
    loadGeneration += 1;
    pages.removeAttribute("aria-busy");
    renderGeneration += 1;
    clearPinchPreview();
    disconnectPageObserver();
    for (const state of pageStates) cancelPageRender(state);
    // PDF.js 6 releases the document and worker through its loading task.
    // PDFDocumentProxy no longer has destroy(); using it broke file changes.
    disposePdfLoadingTask(pdfLoadingTask);
    pdfLoadingTask = null;
    pdfDocument = null;
    pageStates = [];
    activeFileKind = "";
    activeFileKey = "";
    annotations = [];
    setAnnotationMode(false);
    annotationToolbar.hidden = true;
    closeAnnotationPanel();
    updateZoomControls();
  }

  function disconnectPageObserver() {
    if (!pageObserver) return;
    pageObserver.disconnect();
    pageObserver = null;
  }

  function cancelPageRender(state) {
    if (!state.renderTask) return;
    try {
      state.renderTask.cancel();
    } catch {
      // PDF.js may throw if the task has already completed.
    }
    state.renderTask = null;
  }

  function clearPdfViewer({ deleteStored = true } = {}) {
    cleanupPdfDocument();
    releaseLocalPdfUrl();
    pageContent.replaceChildren();
    openLink.removeAttribute("href");
    openLink.hidden = true;
    placeholder.hidden = false;
    if (toolbar) toolbar.hidden = true;
    if (clearButton) clearButton.disabled = true;
    if (fileType) fileType.textContent = "";
    modal.classList.remove("disaster-map-modal--pdf-open");
    currentZoom = FIT_ZOOM;
    updateZoomControls();
    if (deleteStored) {
      void deleteStoredPdf().catch((error) => {
        console.warn("[DisasterMap] Failed to clear stored PDF", error);
      });
    }
    setStatus("", "");
    if (!modal.hidden) placeholder.querySelector("[data-disaster-map-pick]")?.focus();
  }

  function setStatus(message, type) {
    status.textContent = message;
    status.dataset.status = type;
    status.hidden = !message;
  }

  function clearPinchPreview() {
    pinchState = null;
    pages.classList.remove("is-pinch-zooming");
    pageContent.style.removeProperty("transform");
    pageContent.style.removeProperty("transform-origin");
  }
}

function disposePdfLoadingTask(task) {
  if (!task) return;
  Promise.resolve().then(() => task.destroy()).catch(() => {
    console.warn("[DisasterMap] Failed to release PDF worker");
  });
}

function isPdfFile(file) {
  const nameLooksPdf = file.name.toLowerCase().endsWith(".pdf");
  return file.type === "application/pdf" || (!file.type && nameLooksPdf) || nameLooksPdf;
}

function isImageFile(file) {
  const name = String(file?.name ?? "").toLowerCase();
  return String(file?.type ?? "").startsWith("image/") || /\.(png|jpe?g)$/.test(name);
}

function isSupportedDisasterMapFile(file) {
  return Boolean(file && (isPdfFile(file) || isImageFile(file)));
}

function getFileKey(file) {
  if (!file) return "";
  return [file.name || "防災マップ", file.size || file.blob?.size || 0, file.lastModified || file.updatedAt || 0].join(":");
}

function createAnnotationId() {
  return globalThis.crypto?.randomUUID?.() ?? `memo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function clampRatio(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

function normalizeAnnotations(items) {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const pageNumber = Number(item?.pageNumber);
    const x = Number(item?.x);
    const y = Number(item?.y);
    if (!item?.id || !Number.isInteger(pageNumber) || pageNumber < 1 || !Number.isFinite(x) || !Number.isFinite(y)) return [];
    const category = ANNOTATION_CATEGORIES[item.category] ? item.category : "note";
    return [{
      id: String(item.id),
      pageNumber,
      x: clampRatio(x),
      y: clampRatio(y),
      category,
      title: String(item.title || ANNOTATION_CATEGORIES[category].label).slice(0, 40),
      memo: String(item.memo || "").slice(0, 500),
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Date.now()
    }];
  });
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("画像を読み込めませんでした。"));
    image.src = url;
  });
}

function releaseLocalPdfUrl() {
  if (!localPdfUrl) return;
  URL.revokeObjectURL(localPdfUrl);
  localPdfUrl = "";
}

async function loadPdfJs() {
  if (!pdfjsModulePromise) {
    pdfjsModulePromise = import("pdfjs-dist").then((pdfjsLib) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      return pdfjsLib;
    });
  }
  return pdfjsModulePromise;
}

async function saveStoredPdf(file) {
  const record = {
    blob: file,
    name: file.name || "防災マップ",
    type: file.type || "application/octet-stream",
    size: file.size || 0,
    lastModified: file.lastModified || Date.now(),
    updatedAt: Date.now()
  };
  await runStoredPdfRequest("readwrite", (store) => store.put(record, STORED_PDF_KEY));
  notifyStoredPdfChange();
}

async function loadStoredPdf() {
  return runStoredPdfRequest("readonly", (store) => store.get(STORED_PDF_KEY));
}

async function loadStoredAnnotations(fileKey) {
  if (!fileKey) return null;
  return runStoredPdfRequest("readonly", (store) => store.get(`${STORED_ANNOTATION_KEY_PREFIX}${fileKey}`));
}

async function saveStoredAnnotations(fileKey, items) {
  if (!fileKey) return;
  const key = `${STORED_ANNOTATION_KEY_PREFIX}${fileKey}`;
  if (!items.length) {
    await runStoredPdfRequest("readwrite", (store) => store.delete(key));
    return;
  }
  await runStoredPdfRequest("readwrite", (store) => store.put({ items, updatedAt: Date.now() }, key));
}

async function deleteStoredAnnotations(fileKey) {
  if (!fileKey) return;
  await runStoredPdfRequest("readwrite", (store) => store.delete(`${STORED_ANNOTATION_KEY_PREFIX}${fileKey}`));
}

async function deleteStoredPdf() {
  const record = await loadStoredPdf();
  await runStoredPdfRequest("readwrite", (store) => store.delete(STORED_PDF_KEY));
  await deleteStoredAnnotations(getFileKey(record));
  notifyStoredPdfChange();
}

function createStoredPdfFile(record) {
  const type = record.type || record.blob?.type || "application/octet-stream";
  const name = record.name || "防災マップ";
  const lastModified = record.lastModified || record.updatedAt || Date.now();
  const blob = record.blob instanceof Blob
    ? record.blob
    : new Blob([record.blob], { type });

  try {
    return new File([blob], name, { type, lastModified });
  } catch {
    const fallback = blob.slice(0, blob.size, type);
    Object.defineProperty(fallback, "name", { value: name });
    Object.defineProperty(fallback, "lastModified", { value: lastModified });
    return fallback;
  }
}

function runStoredPdfRequest(mode, operation) {
  return openStoredPdfDb().then((db) => new Promise((resolve, reject) => {
    let request;
    let result;
    const transaction = db.transaction(STORED_PDF_STORE_NAME, mode);
    const store = transaction.objectStore(STORED_PDF_STORE_NAME);

    try {
      request = operation(store);
    } catch (error) {
      transaction.abort();
      db.close();
      reject(error);
      return;
    }

    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () => {
      // The transaction error handler reports the final failure.
    };
    transaction.oncomplete = () => {
      db.close();
      resolve(result);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error || request?.error || new Error("PDF保存領域へアクセスできませんでした。"));
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("PDF保存処理が中断されました。"));
    };
  }));
}

function openStoredPdfDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("このブラウザではPDF保存に対応していません。"));
      return;
    }

    const request = window.indexedDB.open(STORED_PDF_DB_NAME, STORED_PDF_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORED_PDF_STORE_NAME)) {
        db.createObjectStore(STORED_PDF_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("PDF保存領域を開けませんでした。"));
    request.onblocked = () => reject(new Error("PDF保存領域が別のタブで使用中です。"));
  });
}

function notifyStoredPdfChange() {
  window.dispatchEvent(new CustomEvent("disaster-map-pdf-storage-change"));
}
