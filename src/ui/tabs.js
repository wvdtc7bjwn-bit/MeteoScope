import { loadTabOrder, normalizeTabOrder, saveTabOrder } from "./tabOrder.js";
import { createSegmentDrag, shouldCommitCanceledSegmentDrag } from "./segmentedPress.js";

const EARTHQUAKE_TAP_MAX_HOLD_MS = 300;
const EARTHQUAKE_DOUBLE_TAP_MS = 450;

export function setupTabs({ onChange, onEarthquakeModeChange, tabs = [] }) {
  const root = document.getElementById("main-tabs");
  let buttons = [...document.querySelectorAll(".tab-button")];
  let dragPointerId = null;
  let dragPointerType = null;
  let dragAxis = "x";
  let dragStartCoord = 0;
  let dragStartIndicatorOffset = 0;
  let dragMoved = false;
  let dragGeometry = null;
  let pendingIndicatorFrame = 0;
  let pendingIndicatorOffset = 0;
  let suppressNextClick = false;
  let resizeFrame = 0;
  let committedTabId = null;
  let pointerStartTabId = null;
  let pointerPreviewTabId = null;
  let pointerPreviewChanged = false;
  let dragTargetTabId = null;
  let pointerStart = null;
  let lastEarthquakeTapAt = null;

  function refreshButtons() {
    buttons = root ? [...root.querySelectorAll(".tab-button")] : [];
    return buttons;
  }

  function getSliderAxis() {
    if (!root) return "x";
    const rect = root.getBoundingClientRect();
    return rect.height > rect.width ? "y" : "x";
  }

  function getAxisCoordinate(event, axis) {
    return axis === "y" ? event.clientY : event.clientX;
  }

  function getRenderedTabId() {
    return buttons.find((button) => button.classList.contains("active"))?.dataset.tab
      ?? root?.dataset.activeTab
      ?? buttons[0]?.dataset.tab
      ?? null;
  }

  function getActiveTabId() {
    return committedTabId ?? getRenderedTabId();
  }

  function syncIndicatorToActive() {
    if (!root || root.classList.contains("is-dragging")) return;
    refreshButtons();
    const axis = getSliderAxis();
    const offset = getActiveIndicatorOffset(axis);
    root.style.setProperty(axis === "y" ? "--tab-indicator-y" : "--tab-indicator-x", `${offset}px`);
  }

  function renderActiveButton(tabId) {
    refreshButtons();
    const activeIndex = buttons.findIndex((item) => item.dataset.tab === tabId);
    if (activeIndex < 0) return false;
    buttons.forEach((item) => item.classList.toggle("active", item.dataset.tab === tabId));
    if (root) {
      root.dataset.activeTab = tabId;
      syncIndicatorToActive();
    }
    return true;
  }

  function setActiveButton(tabId) {
    refreshButtons();
    if (!buttons.some((item) => item.dataset.tab === tabId)) return false;
    if (tabId !== "earthquake") lastEarthquakeTapAt = null;
    const previousTab = committedTabId ?? getRenderedTabId();
    committedTabId = tabId;
    renderActiveButton(tabId);
    return previousTab !== tabId;
  }

  function activateTab(tabId, { force = false } = {}) {
    if (!tabId) return;
    const changed = setActiveButton(tabId);
    if (!changed && !force) return;
    // Commit navigation immediately; selectTab defers expensive map work until
    // the selected control paints and discards superseded navigation requests.
    const result = onChange?.(tabId);
    if (result && typeof result.catch === "function") {
      result.catch((error) => console.error("[MeteoScope] tab change failed", error));
    }
  }

  function getTabFromPoint(event, axis) {
    return dragGeometry?.buttonAt(getAxisCoordinate(event, axis))?.dataset.tab ?? null;
  }

  function getIndicatorLimits(axis) {
    refreshButtons();
    if (!root || buttons.length === 0) return null;
    const rootRect = root.getBoundingClientRect();
    const firstRect = buttons[0].getBoundingClientRect();
    const indicatorSize = Math.max(1, axis === "y" ? firstRect.height : firstRect.width);
    const shellPadding = Math.max(0, axis === "y" ? firstRect.top - rootRect.top : firstRect.left - rootRect.left);
    const rootSize = axis === "y" ? rootRect.height : rootRect.width;
    const maxOffset = Math.max(0, rootSize - shellPadding * 2 - indicatorSize);
    return { maxOffset, shellPadding };
  }

  function getActiveIndicatorOffset(axis) {
    refreshButtons();
    if (!root || buttons.length === 0) return 0;
    const limits = getIndicatorLimits(axis);
    if (!limits) return 0;
    const activeButton = buttons.find((button) => button.classList.contains("active")) ?? buttons[0];
    const rootRect = root.getBoundingClientRect();
    const activeRect = activeButton.getBoundingClientRect();
    const offset = axis === "y" ? activeRect.top - rootRect.top : activeRect.left - rootRect.left;
    return Math.min(limits.maxOffset, Math.max(0, offset - limits.shellPadding));
  }

  function setIndicatorOffset(axis, offset) {
    if (!root) return;
    pendingIndicatorOffset = offset;
    if (pendingIndicatorFrame) return;
    pendingIndicatorFrame = window.requestAnimationFrame(() => {
      root.style.setProperty(axis === "y" ? "--tab-indicator-y" : "--tab-indicator-x", `${pendingIndicatorOffset}px`);
      pendingIndicatorFrame = 0;
    });
  }

  function stopIndicatorDrag() {
    if (!root) return;
    root.classList.remove("is-dragging");
    if (pendingIndicatorFrame) {
      window.cancelAnimationFrame(pendingIndicatorFrame);
      pendingIndicatorFrame = 0;
    }
    window.requestAnimationFrame(syncIndicatorToActive);
  }

  function cancelIndicatorDrag() {
    lastEarthquakeTapAt = null;
    if (dragPointerId === null) return;
    if (committedTabId) renderActiveButton(committedTabId);
    stopIndicatorDrag();
    dragPointerId = null;
    dragPointerType = null;
    dragMoved = false;
    dragGeometry = null;
    dragTargetTabId = null;
    clearPointerPreview();
  }

  function applyTabOrder(order) {
    if (!root) return [];
    const normalized = normalizeTabOrder(order, tabs);
    const byId = new Map([...root.querySelectorAll(".tab-button")].map((button) => [button.dataset.tab, button]));
    normalized.forEach((id) => {
      const button = byId.get(id);
      if (button) root.appendChild(button);
    });
    refreshButtons();
    syncIndicatorToActive();
    return normalized;
  }

  function setOrder(order) {
    const activeTab = getActiveTabId();
    const normalized = saveTabOrder(applyTabOrder(order), tabs);
    if (activeTab) setActiveButton(activeTab);
    return normalized;
  }

  function getOrder() {
    refreshButtons();
    return normalizeTabOrder(buttons.map((button) => button.dataset.tab), tabs);
  }

  root?.addEventListener("click", (event) => {
    if (suppressNextClick && event.isTrusted !== false && event.detail !== 0) {
      suppressNextClick = false;
      clearPointerPreview();
      event.preventDefault();
      return;
    }
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest(".tab-button");
    if (!button || !root.contains(button)) return;
    const tabId = button.dataset.tab;
    const force = pointerPreviewChanged && pointerPreviewTabId === tabId;
    activateTab(tabId, { force });
    clearPointerPreview();
  });

  root?.addEventListener("keydown", (event) => {
    if (!onEarthquakeModeChange || !event.shiftKey || !["Enter", " "].includes(event.key)
      || !event.target.closest?.('.tab-button[data-tab="earthquake"]')) return;
    event.preventDefault();
    lastEarthquakeTapAt = null;
    if (!event.repeat) onEarthquakeModeChange();
  });

  function beginIndicatorDrag({ pointerId, pointerType, point, target }) {
    if (dragPointerId !== null) cancelIndicatorDrag();
    // A new pointer gesture must not inherit click suppression from a previous drag.
    suppressNextClick = false;
    dragPointerId = pointerId;
    dragPointerType = pointerType;
    dragAxis = getSliderAxis();
    dragStartCoord = getAxisCoordinate(point, dragAxis);
    pointerStart = point;
    dragMoved = false;
    pointerStartTabId = getActiveTabId();
    const button = target instanceof Element ? target.closest(".tab-button") : null;
    pointerPreviewTabId = button && root.contains(button) ? button.dataset.tab : null;
    if (pointerPreviewTabId !== "earthquake") lastEarthquakeTapAt = null;
    pointerPreviewChanged = Boolean(pointerPreviewTabId && pointerPreviewTabId !== pointerStartTabId);
    dragTargetTabId = pointerPreviewTabId ?? pointerStartTabId;
    if (pointerPreviewChanged) renderActiveButton(pointerPreviewTabId);
    // Start the sliding indicator from the tab under the pointer. Measuring
    // before the preview is applied makes it jump back to the previously
    // active tab as soon as the gesture crosses the drag threshold.
    dragStartIndicatorOffset = getActiveIndicatorOffset(dragAxis);
    const originButton = buttons.find((item) => item.dataset.tab === dragTargetTabId) ?? buttons[0];
    dragGeometry = createSegmentDrag(buttons, originButton, dragStartCoord, dragAxis);
  }

  function moveIndicatorDrag({ pointerId, point, pointerType, preventDefault }) {
    if (dragPointerId !== pointerId) return;
    const delta = getAxisCoordinate(point, dragAxis) - dragStartCoord;
    if (!dragMoved && Math.abs(delta) > 6) {
      dragMoved = true;
      root?.classList.add("is-dragging");
      setIndicatorOffset(dragAxis, dragStartIndicatorOffset);
      // Touch pointers already receive implicit capture. Calling explicit
      // capture on iOS Safari can dispatch lostpointercapture mid-gesture.
      if (pointerType !== "touch" && typeof pointerId === "number") root?.setPointerCapture?.(pointerId);
    }
    if (!dragMoved) return;
    preventDefault?.();
    dragTargetTabId = getTabFromPoint(point, dragAxis) ?? dragTargetTabId;
    setIndicatorOffset(dragAxis, dragStartIndicatorOffset + dragGeometry.offsetAt(getAxisCoordinate(point, dragAxis)));
  }

  function finishIndicatorDrag({ pointerId, type, point = null }) {
    if (dragPointerId !== pointerId) return;
    const completedPointerId = dragPointerId;
    let switchEarthquakeMode = false;
    const canceledDragCommits = shouldCommitCanceledSegmentDrag(type, {
      pointerType: dragPointerType,
      moved: dragMoved,
      startX: pointerStart?.clientX,
      startY: pointerStart?.clientY
    }, dragAxis, point?.clientX, point?.clientY);
    const isCommit = type === "pointerup" || canceledDragCommits;
    const completedTabId = isCommit && point
      ? getTabFromPoint(point, dragAxis) ?? dragTargetTabId
      : dragTargetTabId;
    if (isCommit && dragMoved && completedTabId) {
      lastEarthquakeTapAt = null;
      // Ignore only the compatibility click generated by this completed drag.
      // A blanket time window can swallow the user's next, separate tab tap.
      suppressNextClick = true;
      // Use the release position when available, otherwise the last valid tab
      // seen during pointermove. iOS cancellation events may lose coordinates.
      activateTab(completedTabId, { force: true });
      clearPointerPreview();
    } else if (type === "pointerup" && !dragMoved && pointerPreviewTabId) {
      // Commit ordinary pointer taps on release. Depending on the browser,
      // the following compatibility click may be delayed or omitted after a
      // touch gesture, so leaving the preview uncommitted can desynchronise
      // the highlighted button from the application tab.
      suppressNextClick = true;
      if (onEarthquakeModeChange && pointerPreviewTabId === "earthquake"
        && point.timeStamp - pointerStart.timeStamp <= EARTHQUAKE_TAP_MAX_HOLD_MS
        && Math.hypot(point.clientX - pointerStart.clientX, point.clientY - pointerStart.clientY) <= 10) {
        // The second press can begin on time even if its release is delayed by rendering.
        switchEarthquakeMode = lastEarthquakeTapAt !== null
          && pointerStart.timeStamp - lastEarthquakeTapAt <= EARTHQUAKE_DOUBLE_TAP_MS;
        lastEarthquakeTapAt = switchEarthquakeMode ? null : point.timeStamp;
      } else {
        lastEarthquakeTapAt = null;
      }
      if (!switchEarthquakeMode) activateTab(pointerPreviewTabId, { force: pointerPreviewChanged });
      clearPointerPreview();
    } else {
      // Vertical pointercancel and lost capture must not commit the last hover
      // target. Restore the latest application-owned tab instead of the tab
      // that happened to be active when this gesture started.
      lastEarthquakeTapAt = null;
      if (committedTabId) renderActiveButton(committedTabId);
      clearPointerPreview();
    }
    stopIndicatorDrag();
    dragPointerId = null;
    dragPointerType = null;
    dragMoved = false;
    dragGeometry = null;
    dragTargetTabId = null;
    // Clear our gesture state before releasing capture. Browsers dispatch
    // lostpointercapture synchronously in some mobile implementations; if it
    // runs while dragPointerId is still set, it cancels this completed slide.
    if (typeof completedPointerId === "number" && root?.hasPointerCapture?.(completedPointerId)) {
      root.releasePointerCapture(completedPointerId);
    }
    if (switchEarthquakeMode) onEarthquakeModeChange();
  }

  function clearPointerPreview() {
    pointerStart = null;
    pointerStartTabId = null;
    pointerPreviewTabId = null;
    pointerPreviewChanged = false;
  }

  root?.addEventListener("pointerdown", (event) => {
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    beginIndicatorDrag({ pointerId: event.pointerId, pointerType: event.pointerType, point: event, target: event.target });
  });
  root?.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
      if (dragPointerId === event.pointerId) cancelIndicatorDrag();
      return;
    }
    moveIndicatorDrag({
      pointerId: event.pointerId,
      point: event,
      pointerType: event.pointerType,
      preventDefault: () => event.preventDefault()
    });
  });
  window.addEventListener("pointerup", (event) => {
    // The rail may lose the pointer before a drag crosses its threshold.
    const releasedOnRail = event.composedPath().includes(root);
    const type = dragMoved || releasedOnRail ? event.type : "pointercancel";
    finishIndicatorDrag({ pointerId: event.pointerId, type, point: event });
  });
  window.addEventListener("pointercancel", (event) => {
    finishIndicatorDrag({ pointerId: event.pointerId, type: event.type, point: event });
  });
  root?.addEventListener("lostpointercapture", (event) => {
    finishIndicatorDrag({ pointerId: event.pointerId, type: event.type });
  });

  window.addEventListener("blur", cancelIndicatorDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelIndicatorDrag();
  });
  function scheduleIndicatorSync() {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      syncIndicatorToActive();
    });
  }

  window.addEventListener("resize", scheduleIndicatorSync);
  if (root && typeof ResizeObserver === "function") {
    // The touch layout can resize the tab bar without resizing the viewport.
    new ResizeObserver(scheduleIndicatorSync).observe(root);
  }

  applyTabOrder(loadTabOrder(tabs));
  const initialTab = getActiveTabId();
  if (initialTab) setActiveButton(initialTab);

  return { setActiveButton, setOrder, getOrder };
}
