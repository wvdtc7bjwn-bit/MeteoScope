import { readStylesheet } from "./helpers/readStylesheet.mjs";
import assert from "node:assert/strict";
import vm from "node:vm";
import { escapeHtmlString } from "../src/utils/html.js";
import { readFile } from "node:fs/promises";
import { formatTsunamiHeight, formatTsunamiObservationHeight, getTsunamiForecastHeight, getTsunamiLevelColor, getTsunamiLevelLabel, getTsunamiLevelRank } from "../src/tsunami.js";
import { formatTsunamiForecastHeight } from "../src/tsunami.js";

const [styles, index, panel, app, weatherMap, panelToggle, tabs, time, mapUtilityMenu, legendToggle, remoteConfig, settingsModal] = await Promise.all([
  readStylesheet(new URL("../src/style.css", import.meta.url)),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/leftPanel.js", import.meta.url), "utf8"),
  readFile(new URL("../src/app.js", import.meta.url), "utf8"),
  readFile(new URL("../src/map/weatherMap.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/panelToggle.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/tabs.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/time.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/mapUtilityMenu.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/legendToggle.js", import.meta.url), "utf8"),
  readFile(new URL("../src/remoteConfig.js", import.meta.url), "utf8"),
  readFile(new URL("../src/ui/settingsModal.js", import.meta.url), "utf8")
]);

const tsunamiForecastAreas = [
  { name: "宮城県", level: "warning" },
  { name: "北海道太平洋沿岸東部", level: "forecast" },
  { name: "岩手県", level: "warning" },
  { name: "伊豆諸島", level: "advisory" },
  { name: "青森県太平洋沿岸", level: "forecast" },
  { name: "北海道太平洋沿岸中部", level: "forecast" },
  { name: "千葉県九十九里・外房", level: "advisory" },
  { name: "北海道太平洋沿岸西部", level: "forecast" },
  { name: "発表対象外地域", level: "none" }
];

assert.match(styles, /--sidebar-width:\s*clamp\(300px,\s*24vw,\s*380px\)/);
assert.match(styles, /\.map-locate-button,\s*\.map-community-report-button\s*\{\s*bottom:\s*var\(--map-control-lower-bottom, 82px\)/);
assert.match(
  styles,
  /\.remote-notice-ticker\s*\{[\s\S]*?grid-template-rows:\s*auto minmax\(28px, auto\);[\s\S]*?min-height:\s*58px;[\s\S]*?border-radius:\s*14px;/
);
assert.match(styles, /\.remote-notice-ticker-header\s*\{[\s\S]*?display:\s*flex;[\s\S]*?border-bottom:/);
assert.match(
  styles,
  /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.remote-notice-ticker-track\s*\{[\s\S]*?animation:\s*none;/
);
assert.match(
  remoteConfig,
  /header\.className = "remote-notice-ticker-header";[\s\S]*?header\.append\(label, close\);[\s\S]*?ticker\.append\(header, viewport\);/
);
assert.match(remoteConfig, /viewport\.addEventListener\("click", toggleTickerPause\)/);
assert.match(remoteConfig, /track\.addEventListener\("animationend", \(event\) => \{/);
assert.match(remoteConfig, /index = \(index \+ 1\) % notices\.length;[\s\S]*?showNotice\(\);/);
assert.match(remoteConfig, /startTickerNoticeSequence\(\{ ticker, track, label, message, notices: tickerNotices, sequenceVersion \}\)/);
assert.doesNotMatch(remoteConfig, /window\.setInterval\(/);
assert.doesNotMatch(remoteConfig, /ticker\.append\(label, viewport, close\)/);
assert.match(remoteConfig, /const MAX_DISMISSED_NOTICES = 200;/);
assert.match(remoteConfig, /localStorage\.getItem\(noticeDismissKey\(notice\)\) !== null/);
assert.match(remoteConfig, /localStorage\.setItem\(noticeDismissKey\(notice\), String\(Date\.now\(\)\)\)/);
assert.match(remoteConfig, /\.slice\(0, dismissed\.length - MAX_DISMISSED_NOTICES\)/);
assert.match(remoteConfig, /localStorage\.removeItem\(key\)/);
assert.doesNotMatch(remoteConfig, /sessionStorage\.(?:getItem|setItem)\(/);
assert.match(styles, /grid-template-columns:\s*var\(--sidebar-width\)\s+minmax\(0,\s*1fr\)/);
assert.match(
  styles,
  /@media \(orientation: landscape\) and \(max-width: 1024px\) and \(max-height: 600px\)/
);
assert.match(styles, /#main-tabs\s*\{[\s\S]*?bottom:\s*max\(8px,\s*env\(safe-area-inset-bottom\)\)/);
assert.match(
  styles,
  /#main-tabs\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;[\s\S]*?-webkit-user-select:\s*none;/
);
assert.match(
  styles,
  /\.tab-button\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;[\s\S]*?-webkit-user-drag:\s*none;/
);
assert.match(
  styles,
  /@media \(max-width: 800px\) and \(orientation: portrait\)\s*\{[\s\S]*?#main-tabs,\s*#main-tabs \.tab-button\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;/
);
assert.match(
  styles,
  /@media \(max-width: 800px\) and \(orientation: portrait\),\s*\(orientation: landscape\) and \(max-height: 800px\),\s*\(min-width: 801px\) and \(max-width: 1366px\)\s*\{[\s\S]*?\.map-utility-actions,[\s\S]*?filter:\s*none !important;[\s\S]*?backdrop-filter:\s*none;/
);
assert.match(
  styles,
  /@media \(max-width: 800px\) and \(orientation: portrait\),\s*\(orientation: landscape\) and \(max-height: 800px\),\s*\(min-width: 801px\) and \(max-width: 1366px\)\s*\{[\s\S]*?\.warning-modal-panel,[\s\S]*?\.warning-modal-backdrop[\s\S]*?backdrop-filter:\s*none !important;/
);
assert.match(
  styles,
  /@media \(max-width: 800px\) and \(orientation: portrait\),\s*\(orientation: landscape\) and \(max-height: 800px\),\s*\(min-width: 801px\) and \(max-width: 1366px\)\s*\{[\s\S]*?\.mobile-dock-segmented::before[\s\S]*?backdrop-filter:\s*none;/
);
assert.match(
  styles,
  /@media screen\s*\{[\s\S]*?#main-tabs::after\s*\{[\s\S]*?background:\s*var\(--segmented-indicator-background\);[\s\S]*?box-shadow:\s*var\(--segmented-indicator-shadow\);[\s\S]*?#main-tabs\.is-dragging::after\s*\{[\s\S]*?background:\s*var\(--segmented-drag-background\);/
);
assert.match(
  styles,
  /html\[data-theme="light"\] #main-tabs\.is-dragging::after\s*\{[\s\S]*?background:\s*var\(--segmented-drag-background\);[\s\S]*?box-shadow:\s*var\(--segmented-drag-shadow\);/
);
assert.match(tabs, /root\?\.addEventListener\("lostpointercapture", \(event\) => \{[\s\S]*?finishIndicatorDrag/);
assert.match(tabs, /window\.addEventListener\("blur", cancelIndicatorDrag\)/);
assert.match(
  tabs,
  /function finishIndicatorDrag[\s\S]*?const completedPointerId = dragPointerId;[\s\S]*?activateTab\(completedTabId[\s\S]*?dragPointerId = null;[\s\S]*?hasPointerCapture\?\.\(completedPointerId\)[\s\S]*?releasePointerCapture\(completedPointerId\)/
);
assert.match(tabs, /dragTargetTabId = getTabFromPoint\(point, dragAxis\) \?\? dragTargetTabId/);
assert.match(tabs, /const isCommit = type === "pointerup" \|\| canceledDragCommits;[\s\S]*?const completedTabId = isCommit && point[\s\S]*?getTabFromPoint\(point, dragAxis\) \?\? dragTargetTabId/);
assert.match(
  tabs,
  /if \(pointerPreviewChanged\) renderActiveButton\(pointerPreviewTabId\);[\s\S]*?dragStartIndicatorOffset = getActiveIndicatorOffset\(dragAxis\);/,
  "tab dragging must measure its origin after previewing the tab under the pointer"
);
assert.match(
  panel,
  /function setupSegmentedControls\(root\)[\s\S]*?let pendingFrame = 0;[\s\S]*?let suppressedCompatibilitySource = null;[\s\S]*?buttonPresentation: captureButtonPresentation\(segment\),[\s\S]*?gesture: createSegmentDrag\(buttons, previewButton, event\.clientX\),[\s\S]*?if \(previewButton !== activeButton\) renderPreview\(segment, previewButton\);/,
  "all segmented controls must preview the released selection from the button under the pointer"
);
assert.match(
  panel,
  /pendingOffset = dragState\.gesture\.offsetAt\(event\.clientX\);[\s\S]*?state\.gesture\.buttonAt\(releaseX\)/,
  "segmented controls must commit the final crossed segment instead of the segment where a drag began"
);
assert.match(
  panel,
  /event\.isTrusted === false[\s\S]*?sourceButton !== suppressedCompatibilitySource[\s\S]*?suppressedCompatibilitySource = null;[\s\S]*?event\.stopImmediatePropagation\(\);/,
  "segmented controls must suppress only their own browser compatibility click"
);
assert.match(
  panel,
  /suppressedCompatibilitySource = null;[\s\S]*?sourceButton: pointerButton && segment\.contains\(pointerButton\) \? pointerButton : null,[\s\S]*?suppressedCompatibilitySource = state\.sourceButton;[\s\S]*?if \(!targetButton\.disabled\) targetButton\.click\(\);/,
  "segmented controls must clear stale suppression at gesture start and scope it to the pressed source button"
);
assert.match(
  panel,
  /if \(targetButton !== state\.previewButton\) renderPreview\(segment, targetButton, \{ sync: false \}\);[\s\S]*?if \(!targetButton\.disabled\) targetButton\.click\(\);[\s\S]*?clearDragPresentation\(segment, \{ resetOffset: false \}\);[\s\S]*?window\.requestAnimationFrame\(\(\) => syncMobileDockSegmentIndicators\(root\)\);/,
  "segmented controls must preserve the glass indicator through release before settling it"
);
assert.match(
  panel,
  /function getMobileDockSegmentedControls\(root\)[\s\S]*?return root\.matches\("\.mobile-dock-segmented"\) \? \[root, \.\.\.controls\] : controls;/,
  "a standalone segmented control must initialize and synchronize its own indicator"
);
assert.match(
  styles,
  /\.mobile-dock-mode-switch\s*\{[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*none;[\s\S]*?align-self:\s*start;[\s\S]*?height:\s*34px;[\s\S]*?margin:\s*0;/,
  "mobile forecast switches must share a fixed full-width track"
);
assert.match(
  styles,
  /\.mobile-dock-radar,[\s\S]*?\.mobile-dock-typhoon,[\s\S]*?\.mobile-dock-earthquake,[\s\S]*?\.mobile-dock-earthquake-distribution\s*\{[\s\S]*?align-content:\s*start;/,
  "the radar, typhoon, and earthquake summaries must share one vertical alignment baseline"
);
assert.match(
  panel,
  /function consumeCompatibilityClick\(event, isSuppressed, clearSuppression, selector\)[\s\S]*?event\.stopImmediatePropagation\(\);/,
  "segmented controls must share one compatibility-click guard instead of time-based dead zones"
);
assert.match(
  panel,
  /function setupAmedasDailyChartToggle[\s\S]*?let suppressCompatibilityClick = false;[\s\S]*?targetButton\.click\(\);[\s\S]*?suppressCompatibilityClick = true;/,
  "the AMeDAS chart day slider must use the same compatibility-click behavior as the bottom dock"
);
assert.match(
  panel,
  /function setupAmedasDailyChartToggle[\s\S]*?if \(targetButton !== state\.previewButton\) renderSliderButton\(slider, targetButton, \{ sync: false \}\);[\s\S]*?targetButton\.click\(\);[\s\S]*?slider\.classList\.remove\("is-dragging"\);[\s\S]*?window\.requestAnimationFrame\(\(\) => \{[\s\S]*?renderSliderButton\(slider, targetButton\);[\s\S]*?resetSlider\(slider\);/,
  "the AMeDAS chart day slider must preserve its indicator through release"
);
assert.match(
  panel,
  /function setupAmedasRankingToggle[\s\S]*?let suppressCompatibilityClick = false;[\s\S]*?targetButton\.click\(\);[\s\S]*?suppressCompatibilityClick = true;/,
  "the AMeDAS ranking sliders must use the same compatibility-click behavior as the bottom dock"
);
assert.match(
  panel,
  /function setupAmedasRankingToggle[\s\S]*?if \(targetButton !== state\.previewButton\) renderRankingSliderButton\(slider, targetButton, \{ sync: false \}\);[\s\S]*?targetButton\.click\(\);[\s\S]*?slider\.classList\.remove\("is-dragging"\);[\s\S]*?window\.requestAnimationFrame\(\(\) => \{[\s\S]*?renderRankingSliderButton\(slider, targetButton\);[\s\S]*?resetRankingSlider\(slider\);/,
  "the AMeDAS ranking sliders must preserve their indicator through release"
);
assert.match(
  tabs,
  /let committedTabId = null;[\s\S]*?function getActiveTabId\(\) \{[\s\S]*?return committedTabId \?\? getRenderedTabId\(\);/,
  "tab navigation must keep the application-owned tab separate from pointer preview state"
);
assert.match(
  tabs,
  /function activateTab\(tabId,[\s\S]*?const changed = setActiveButton\(tabId\);[\s\S]*?const result = onChange\?\.\(tabId\);/,
  "a committed visual tab and the application tab must switch in the same input event"
);
assert.match(
  tabs,
  /if \(isCommit && dragMoved && completedTabId\)[\s\S]*?else if \(type === "pointerup" && !dragMoved && pointerPreviewTabId\)[\s\S]*?else \{[\s\S]*?renderActiveButton\(committedTabId\);/,
  "uncommitted tab gestures must restore the application-owned selection"
);
assert.match(
  app,
  /const shouldFocus = tabChanged \|\| focusInitialEarthquake \|\| focusInitialTyphoon;[\s\S]*?if \(cachedViewUpdated\) \{\s*(?:if \(isTabDataFresh\(tab\.id\)\) restoreTyphoonRadarOverlay\(tab\);\s*)?if \(shouldFocus\) scheduleTabAutoFocus\(tab\.id, autoFocusGeneration\);/,
  "cached tabs auto-focus on a committed change or direct earthquake startup"
);
assert.match(
  app,
  /updateCurrentView\(tab, data, \{ deferPanel: true \}\);\s*(?:restoreTyphoonRadarOverlay\(tab\);\s*)?if \(shouldFocus\) scheduleTabAutoFocus\(tab\.id, autoFocusGeneration\);/,
  "newly loaded typhoon and earthquake tabs must auto-focus after their first render"
);
assert.match(
  app,
  /function scheduleTabAutoFocus\(tabId, generation\)[\s\S]*?generation !== tabAutoFocusGeneration \|\| activeTab !== tabId[\s\S]*?focusSelectedTyphoon\(\)[\s\S]*?earthquakeContentMode === "earthquake"[\s\S]*?earthquakeView === "recent"[\s\S]*?focusEewOnce\(\);\s*else if \(recentEarthquakeScope !== "world"\) focusSelectedEarthquake\(\);/,
  "stale tab focus callbacks must not move the map after another tab is selected"
);
assert.match(
  styles,
  /@media screen\s*\{[\s\S]*?#sidebar\s*\{[\s\S]*?html:not\(\.mobile-drawer-open\) #sidebar\s*\{[\s\S]*?opacity:\s*0;[\s\S]*?\.mobile-context-dock\s*\{[\s\S]*?display:\s*block;/
);
assert.match(
  styles,
  /@media \(orientation: landscape\), \(min-width: 801px\)\s*\{[\s\S]*?--shared-dock-left:\s*12px;[\s\S]*?--shared-nav-height:\s*64px;[\s\S]*?--shared-summary-height:\s*118px;[\s\S]*?#app\s*\{[\s\S]*?display:\s*block;[\s\S]*?#main-tabs\s*\{[\s\S]*?inset:\s*auto auto var\(--shared-dock-bottom\) var\(--shared-dock-left\);[\s\S]*?\.mobile-context-dock\s*\{[\s\S]*?left:\s*var\(--shared-dock-left\);/
);
assert.match(
  styles,
  /@media screen\s*\{[\s\S]*?#sidebar-drawer-handle\s*\{[\s\S]*?height:\s*34px;[\s\S]*?touch-action:\s*none;[\s\S]*?#sidebar-drawer-handle::before\s*\{[\s\S]*?content:\s*"";[\s\S]*?width:\s*48px;[\s\S]*?height:\s*5px;[\s\S]*?border-radius:\s*999px;/
);
assert.match(
  styles,
  /@media \(orientation: landscape\), \(min-width: 801px\)\s*\{[\s\S]*?#sidebar,[\s\S]*?width:\s*var\(--shared-dock-width\);/
);
assert.match(
  styles,
  /@media \(min-width: 801px\)\s*\{[\s\S]*?--shared-dock-left:\s*20px;[\s\S]*?--shared-dock-width:\s*390px;/
);
assert.match(
  styles,
  /@media \(min-width: 801px\)\s*\{[\s\S]*?--shared-nav-height:\s*68px;[\s\S]*?--shared-summary-height:\s*126px;/
);
assert.match(
  styles,
  /@media \(orientation: landscape\) and \(max-width: 1024px\) and \(max-height: 600px\) and \(hover: none\) and \(pointer: coarse\)\s*\{[\s\S]*?--shared-dock-width:\s*min\(360px, calc\(100vw - 24px\)\);[\s\S]*?--shared-nav-height:\s*62px;[\s\S]*?--shared-summary-height:\s*120px;[\s\S]*?#sidebar,[\s\S]*?max-height:\s*min\(82dvh, 480px\);/
);
assert.match(
  styles,
  /iPad and comparable touch tablets in landscape retain the shared dock's[\s\S]*?@media \(min-width: 768px\) and \(max-width: 1366px\) and \(orientation: landscape\) and \(hover: none\) and \(pointer: coarse\)\s*\{[\s\S]*?\.earthquake-distribution-date-navigation\.compact\s*\{[\s\S]*?grid-template-columns:\s*52px\s+minmax\(0,\s*1fr\)\s+52px;[\s\S]*?\.earthquake-distribution-range-controls input\s*\{[\s\S]*?--earthquake-search-date-height:\s*36px;/
);
assert.match(
  styles,
  /@supports \(-webkit-touch-callout: none\)\s*\{[\s\S]*?\(min-width: 768px\) and \(max-width: 1366px\) and \(orientation: landscape\) and \(hover: none\) and \(pointer: coarse\)[\s\S]*?\.earthquake-distribution-date-input\[type="date"\][\s\S]*?-webkit-appearance:\s*none;/
);
assert.match(
  styles,
  /:root\s*\{[\s\S]*?--glass-shell-background:[\s\S]*?rgba\(7, 16, 34, 0\.46\);[\s\S]*?--glass-filter:\s*blur\(24px\) saturate\(1\.42\) contrast\(1\.03\);[\s\S]*?--shared-shell-glass-background:\s*var\(--glass-shell-background\);[\s\S]*?--shared-shell-glass-filter:\s*var\(--glass-filter\);/
);
assert.match(
  styles,
  /html\[data-theme="light"\]\s*\{[\s\S]*?--glass-shell-background:[\s\S]*?rgba\(242, 248, 253, 0\.5\);[\s\S]*?--shared-shell-glass-background:\s*var\(--glass-shell-background\);/
);
assert.match(
  styles,
  /The sheet, summary bar, and bottom tab slider share the same glass density\.[\s\S]*?:is\(#sidebar, #sidebar\.drawer-open, \.mobile-context-dock, #main-tabs\)[\s\S]*?background:\s*var\(--shared-shell-glass-background\);[\s\S]*?backdrop-filter:\s*var\(--shared-shell-glass-filter\);[\s\S]*?#sidebar \.current-panel,[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;/
);
assert.match(
  styles,
  /Unified translucent glass system\.[\s\S]*?:is\([\s\S]*?#sidebar,[\s\S]*?#main-tabs,[\s\S]*?\.warning-modal-panel,[\s\S]*?\.map-legend,[\s\S]*?\.remote-notice-ticker[\s\S]*?\)\s*\{[\s\S]*?border-color:\s*var\(--glass-border\);[\s\S]*?backdrop-filter:\s*var\(--glass-filter\);/
);
assert.match(
  styles,
  /Repeated cards deliberately avoid per-card backdrop filters[\s\S]*?background:\s*var\(--glass-card-background\);[\s\S]*?box-shadow:\s*var\(--glass-shadow-soft\);/
);
assert.match(
  panelToggle,
  /function isCompactLandscape\(\)[\s\S]*?max-width: 1024px[\s\S]*?pointer: coarse[\s\S]*?if \(isCompactLandscape\(\)\)[\s\S]*?viewportHeight \* 0\.82, 480/
);
assert.match(
  styles,
  /@media \(orientation: landscape\), \(min-width: 801px\)\s*\{[\s\S]*?\.map-utility-menu-toggle\s*\{[\s\S]*?left:\s*var\(--shared-dock-left\);[\s\S]*?\.map-community-report-button\s*\{[\s\S]*?bottom:\s*var\(--shared-map-controls-bottom\);/
);
assert.match(
  styles,
  /@media \(orientation: landscape\), \(min-width: 801px\)\s*\{[\s\S]*?#map-attribution\s*\{[\s\S]*?left:\s*auto;[\s\S]*?display:\s*block;[\s\S]*?max-width:\s*calc\(100vw - var\(--shared-dock-left\) - var\(--shared-dock-width\) - 32px\);[\s\S]*?text-overflow:\s*ellipsis;/
);
assert.doesNotMatch(
  styles,
  /#sidebar-drawer-handle,\s*\.mobile-context-dock\s*\{\s*display:\s*none\s*!important;/
);
assert.doesNotMatch(panelToggle, /isMobileSheet/);
assert.doesNotMatch(panelToggle, /isPortraitSheet/);
assert.doesNotMatch(panelToggle, /sidebar\.style\.transform[\s\S]*?translateY/);
assert.match(
  panelToggle,
  /function setDrawerTransition\(offset, offsets = getSnapOffsets\(\)\)[\s\S]*?detailRevealProgress[\s\S]*?easedDetailProgress[\s\S]*?sidebar\.style\.opacity[\s\S]*?scaleY[\s\S]*?--mobile-detail-reveal-progress[\s\S]*?tabBarHeight[\s\S]*?summaryHeight[\s\S]*?retreatDistance[\s\S]*?absorptionProgress[\s\S]*?--mobile-summary-retreat-y[\s\S]*?--mobile-summary-absorb-opacity[\s\S]*?--mobile-summary-absorb-scale/
);
assert.match(panelToggle, /setDrawerTransition\(nextOffset, offsets\);/);
assert.match(panelToggle, /classList\.toggle\("is-vertical-dragging", initialAxis === "y"\)/);
assert.match(panelToggle, /classList\.remove\("is-vertical-dragging"\)/);
assert.match(
  panelToggle,
  /function isSidebarGrabEvent\(event\)[\s\S]*?sidebarRect\.top \+ 64[\s\S]*?button, a, input, select, textarea, label, form[\s\S]*?sidebar\.addEventListener\("pointerdown"[\s\S]*?beginDrag\(event, sidebar, "y"\)/
);
assert.match(
  panel,
  /class="earthquake-archive-date-grid earthquake-distribution-range-controls"/
);
assert.doesNotMatch(
  styles,
  /\.earthquake-archive-date-grid\s*\{[\s\S]{0,180}?grid-template-columns:\s*minmax\(0, 1fr\);/
);
assert.match(panelToggle, /classList\.toggle\("is-drawer-grab-active", absorptionProgress < 0\.86\)/);
assert.match(panelToggle, /setDrawerState\(drawerState === "peek" \? "full" : "peek"\);/);
assert.match(
  panelToggle,
  /mobileContextDock\?\.addEventListener\("pointerdown", \(event\) => \{[\s\S]*?if \(isDockControlEvent\(event\)\) return;[\s\S]*?beginDrag\(event, mobileContextDock, null\);/
);
assert.match(
  panelToggle,
  /window\.addEventListener\("pointermove", moveDrag, \{ capture: true \}\);[\s\S]*?window\.addEventListener\("pointerup", finishDrag, \{ capture: true \}\);[\s\S]*?window\.addEventListener\("pointercancel", finishDrag, \{ capture: true \}\);/
);
assert.match(panelToggle, /let dragPointerId = null;/);
assert.match(panelToggle, /dragPointerId = event\.pointerId;[\s\S]*?function moveDrag\(event\) \{\s*if \(!dragging \|\| event\.pointerId !== dragPointerId\) return;/);
assert.match(panelToggle, /function finishDrag\(event\) \{\s*if \(!dragging \|\| event\.pointerId !== dragPointerId\) return;/);
assert.ok(
  (panelToggle.match(/dragPointerId = null;/g) ?? []).length >= 3,
  "drawer gestures must clear their pointer identity on every completion path"
);
assert.match(
  panelToggle,
  /mobileContextDock\?\.addEventListener\("click", \(event\) => \{[\s\S]*?event\.stopImmediatePropagation\(\);[\s\S]*?\}, \{ capture: true \}\);/
);
assert.match(
  styles,
  /\.mobile-context-dock\s*\{[^}]*right:\s*0;[^}]*left:\s*0;[^}]*margin-inline:\s*auto;[^}]*opacity:\s*var\(--mobile-summary-absorb-opacity, 1\);[^}]*transform:\s*translateY\(var\(--mobile-summary-retreat-y, 0px\)\) scale\(var\(--mobile-summary-absorb-scale, 1\)\);[^}]*transform-origin:\s*50% 100%;[^}]*transition:\s*opacity 180ms cubic-bezier\(0\.16, 1, 0\.3, 1\), transform 210ms cubic-bezier\(0\.16, 1, 0\.3, 1\);[\s\S]*?\.mobile-drawer-open \.mobile-context-dock:not\(\.is-vertical-dragging\):not\(\.is-drawer-grab-active\)\s*\{[\s\S]*?pointer-events:\s*none;[\s\S]*?\.mobile-context-dock\.is-drawer-grab-active\s*\{[\s\S]*?pointer-events:\s*auto;[\s\S]*?\.mobile-context-dock\.is-vertical-dragging\s*\{[\s\S]*?transition:\s*none;/
);
assert.match(
  styles,
  /#sidebar-drawer-handle\s*\{[\s\S]*?height:\s*34px;[\s\S]*?min-height:\s*34px;[\s\S]*?flex:\s*0 0 34px;[\s\S]*?margin:\s*0 0 -10px;/
);
assert.doesNotMatch(styles, /\.mobile-drawer-open \.mobile-context-dock\s*\{[\s\S]{0,160}?opacity:\s*0;/);
assert.match(
  styles,
  /\.weather-time-timeline,\s*\.weather-time-timeline \*\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;/
);
assert.match(
  styles,
  /\.weather-time-range\s*\{[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;[\s\S]*?-webkit-tap-highlight-color:\s*transparent;/
);
assert.match(
  styles,
  /\.weather-time-range::-webkit-slider-runnable-track\s*\{[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;/
);
assert.match(
  styles,
  /\.weather-time-range::-webkit-slider-thumb\s*\{[\s\S]*?-webkit-appearance:\s*none;[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;[\s\S]*?opacity:\s*0;/
);
assert.match(
  styles,
  /\.volcano-ash-timeline,\s*\.volcano-ash-timeline \*\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;/
);
assert.match(
  styles,
  /\.mobile-context-dock\s*\{[\s\S]*?bottom:\s*calc\(max\(0px,\s*env\(safe-area-inset-bottom\)\)\s*\+\s*76px\);[\s\S]*?width:\s*min\(390px,\s*calc\(100vw\s*-\s*22px\)\);[\s\S]*?height:\s*126px;[\s\S]*?min-height:\s*126px;[\s\S]*?max-height:\s*126px;/
);
assert.match(
  styles,
  /\.mobile-context-dock\[data-tab="earthquake"\]\s*\{[^}]*bottom:\s*calc\(max\(0px,\s*env\(safe-area-inset-bottom\)\)\s*\+\s*76px\);[^}]*padding-bottom:\s*9px;/
);
assert.match(
  styles,
  /\.mobile-context-dock\[data-tab="earthquake"\]:not\(:has\(>\s*\.mobile-dock-earthquake-carousel\)\)\s*\{[^}]*padding-top:\s*10px;/,
  "the earthquake carousel must use the same top padding as the radar dock"
);
assert.match(
  styles,
  /\.mobile-context-dock\s+\.mobile-dock-content:not\(\.mobile-dock-warning\):has\(\.mobile-dock-mode-switch\)\s*\{[\s\S]*?top:\s*-4px;/
);
assert.match(styles, /\.mobile-context-dock\[data-tab="typhoon"\]\s*\{[^}]*padding-top:\s*15px;[^}]*padding-bottom:\s*9px;/);
assert.match(styles, /#map-attribution\s*\{[\s\S]*?max-height:\s*24px;[\s\S]*?white-space:\s*nowrap;/);
assert.match(
  styles,
  /body,\s*body \*\s*\{[\s\S]*?-webkit-user-select:\s*none;[\s\S]*?user-select:\s*none;/
);
assert.match(
  styles,
  /input,\s*textarea,\s*select,\s*option,\s*\[contenteditable="true"\],\s*\[data-user-select="text"\]\s*\{[\s\S]*?-webkit-user-select:\s*text;[\s\S]*?user-select:\s*text;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.settings-modal-header\s*\{[\s\S]*?background:\s*transparent;/
);
assert.match(styles, /\.warning-modal-head\s*\{[\s\S]*?border-bottom:\s*1px solid/);
assert.match(styles, /--modal-shell-radius:\s*22px/);
assert.match(styles, /--modal-header-height:\s*62px/);
assert.match(
  styles,
  /\.warning-modal-panel\s*\{[\s\S]*?border:\s*1px solid var\(--modal-shell-border\);[\s\S]*?border-radius:\s*var\(--modal-shell-radius\);[\s\S]*?background:\s*var\(--modal-shell-bg\);/
);
assert.match(
  styles,
  /\.disaster-dashboard-modal\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;[\s\S]*?box-sizing:\s*border-box;/
);
assert.match(
  styles,
  /\.disaster-dashboard-panel\s*\{[\s\S]*?width:\s*min\(900px,\s*100%\);[\s\S]*?max-width:\s*100%;[\s\S]*?margin-inline:\s*auto;/
);
assert.match(
  styles,
  /\.settings-modal-header\s*\{[\s\S]*?min-height:\s*var\(--modal-header-height\);[\s\S]*?padding:\s*var\(--modal-header-padding\);[\s\S]*?border-bottom:\s*1px solid var\(--modal-shell-divider\);/
);
assert.match(
  styles,
  /\.hypocenter-date-wheel-sheet\s*\{[\s\S]*?border:\s*1px solid var\(--modal-shell-border\);[\s\S]*?background:\s*var\(--modal-shell-bg\);/
);
assert.match(
  styles,
  /@media \(max-width: 600px\)\s*\{[\s\S]*?\.social-share-panel\s*\{[\s\S]*?border-radius:\s*var\(--modal-shell-radius\);/
);
assert.match(
  styles,
  /@media \(max-width: 520px\)\s*\{[\s\S]*?\.community-report-panel\s*\{[\s\S]*?border-radius:\s*var\(--modal-shell-radius\);/
);
assert.doesNotMatch(
  styles,
  /\.community-report-panel\s*\{[^}]*border-radius:\s*var\(--modal-shell-radius\)\s+var\(--modal-shell-radius\)\s+0\s+0;/
);
assert.match(
  styles,
  /:is\(\.earthquake-archive-search, \.earthquake-distribution-controls\) label\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*min-width:\s*0;/
);
assert.match(
  styles,
  /\.earthquake-distribution-range-controls label\s*\{[^}]*max-width:\s*100%;[^}]*overflow:\s*hidden;/
);
assert.match(
  styles,
  /:is\(\.earthquake-archive-search, \.earthquake-distribution-controls\) input:not\(\[type="hidden"\]\)\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*max-width:\s*100%;[^}]*box-sizing:\s*border-box;/
);
assert.match(
  styles,
  /@supports \(-webkit-touch-callout:\s*none\)\s*\{[\s\S]*?@media \(max-width:\s*600px\),[\s\S]*?\(orientation:\s*landscape\) and \(max-height:\s*600px\) and \(hover:\s*none\) and \(pointer:\s*coarse\),[\s\S]*?\(min-width:\s*768px\) and \(max-width:\s*1366px\) and \(orientation:\s*landscape\) and \(hover:\s*none\) and \(pointer:\s*coarse\)\s*\{[\s\S]*?earthquake-distribution-date-input\[type="date"\][\s\S]*?-webkit-appearance:\s*none;[\s\S]*?appearance:\s*none;[\s\S]*?inline-size:\s*100%;[\s\S]*?min-inline-size:\s*0;[\s\S]*?max-inline-size:\s*100%;[\s\S]*?overflow:\s*hidden;/
);
assert.match(
  styles,
  /earthquake-distribution-date-input\[type="date"\][\s\S]*?block-size:\s*var\(--earthquake-search-date-height, 34px\);[\s\S]*?min-block-size:\s*var\(--earthquake-search-date-height, 34px\);[\s\S]*?padding-block:\s*0;[\s\S]*?line-height:\s*calc\(var\(--earthquake-search-date-height, 34px\) - 2px\);[\s\S]*?text-align:\s*center;/
);
assert.match(
  styles,
  /\.earthquake-distribution-date-input\s*\{[\s\S]*?text-align:\s*center;/
);
assert.match(
  styles,
  /earthquake-distribution-date-input\[type="date"\]\)::-webkit-datetime-edit\s*\{[\s\S]*?justify-content:\s*center;/
);
assert.match(
  styles,
  /earthquake-distribution-date-input\[type="date"\]\)::-webkit-datetime-edit,[\s\S]*?::-webkit-datetime-edit-fields-wrapper\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;[\s\S]*?block-size:\s*100%;/
);
assert.match(
  styles,
  /earthquake-distribution-date-input\[type="date"\]\)::-webkit-date-and-time-value\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;[\s\S]*?block-size:\s*100%;/
);
assert.match(
  styles,
  /::-webkit-datetime-edit-year-field,[\s\S]*?::-webkit-datetime-edit-month-field,[\s\S]*?::-webkit-datetime-edit-day-field\s*\{[\s\S]*?line-height:\s*calc\(var\(--earthquake-search-date-height, 34px\) - 2px\);/
);

assert.match(index, /width=device-width/);
assert.match(index, /viewport-fit=cover/);
assert.match(index, /maximum-scale=1/);
assert.match(index, /user-scalable=no/);
assert.match(styles, /html,\s*body\s*\{\s*touch-action:\s*pan-x pan-y;/);
assert.match(index, /id="map-utility-menu-toggle"[\s\S]*?aria-controls="map-utility-actions"/u);
assert.match(index, /id="map-utility-actions"[\s\S]*?id="disaster-quiz-button"[\s\S]*?id="weekly-weather-button"[\s\S]*?id="disaster-map-button"[\s\S]*?id="settings-button"/u);
assert.equal((index.match(/id="settings-button"/gu) ?? []).length, 1, "設定ボタンを機能メニュー内だけに置く");
assert.match(index, /data-settings-filter[^>]*>[\s\S]*?data-settings-filter-clear/u);
assert.match(index, /data-settings-navigation-back/u);
assert.match(index, /data-settings-navigation-list/u);
for (const section of ["account", "area", "display", "support"]) {
  assert.match(index, new RegExp(`data-settings-section="${section}"`, "u"));
}
assert.match(settingsModal, /createSettingsNavigator\(modal/u);
assert.match(styles, /\.settings-filter input\s*\{[\s\S]*?height:\s*44px;/u);
assert.match(styles, /\.settings-navigation-row\s*\{[\s\S]*?min-height:\s*64px;/u);
assert.match(styles, /\.map-settings-open-button::before\s*\{[\s\S]*?mask:/u);
assert.match(styles, /\.map-utility-actions\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/u);
assert.match(styles, /\.map-utility-actions\[hidden\]\s*\{[\s\S]*?display:\s*none;/u);
assert.match(styles, /\.map-utility-menu-toggle\[aria-expanded="true"\]::before\s*\{[\s\S]*?opacity:\s*0;/u);
assert.match(styles, /\.map-utility-menu-toggle\[aria-expanded="true"\]::after\s*\{[\s\S]*?opacity:\s*1;/u);
assert.match(styles, /\.map-utility-actions\.is-open\s*\{[\s\S]*?opacity:\s*1;[\s\S]*?pointer-events:\s*auto;/u);
assert.match(styles, /\.map-utility-actions\.is-open \.disaster-map-open-button\s*\{[\s\S]*?transition-delay:\s*calc\(/u);
assert.match(mapUtilityMenu, /toggle\.addEventListener\("click"/u);
assert.match(mapUtilityMenu, /event\.key !== "Escape"/u);
assert.match(mapUtilityMenu, /actions\.setAttribute\("aria-hidden", String\(!open\)\)/u);
assert.match(mapUtilityMenu, /actions\.inert = !open/u);
assert.match(mapUtilityMenu, /window\.setTimeout\(finishClose, closeDurationMs\)/u);
assert.match(styles, /\.map-legend\.collapsed \.legend-list\s*\{[\s\S]*?opacity:\s*0;[\s\S]*?transform:\s*translate3d\(/u);
assert.match(styles, /\.map-legend\.is-open\s*\{[\s\S]*?backdrop-filter:\s*blur\(22px\) saturate\(1\.24\)/u);
assert.match(legendToggle, /createMapMenuDisclosure\(legend, toggle, list,/u);
assert.match(styles, /section\[data-map-glass-control\]\[data-map-menu-morph\]\s*\{[\s\S]*?width:\s*var\(--map-menu-width\)/u);
assert.match(app, /setupMapUtilityMenu\(\)/u);
assert.match(time, /hour:\s*"2-digit"[\s\S]*?minute:\s*"2-digit"[\s\S]*?second:\s*"2-digit"/u);
assert.doesNotMatch(time, /month:\s*"2-digit"|day:\s*"2-digit"/u);
for (const removedModalSubtitle of ["MeteoScope", "MeteoScope Guide", "自治体公開資料", "防災学習", "雨雲レーダー"]) {
  assert.doesNotMatch(index, new RegExp(`<span>${removedModalSubtitle}<\\/span>`, "u"));
}
for (const modalId of ["settings", "feedback", "weekly-weather", "disaster-map", "disaster-quiz", "community-report", "social-share"]) {
  assert.match(
    index,
    new RegExp(`id="${modalId}-modal"[\\s\\S]*?<header class="settings-modal-header(?: [^"]+)?">[\\s\\S]*?<h2 id="${modalId}-(?:modal-)?title"`, "u")
  );
}
assert.match(index, /<header class="settings-modal-header legal-consent-header">\s*<h2 id="legal-consent-title">/u);
assert.match(index, /<header class="settings-modal-header onboarding-header">\s*<h2 id="onboarding-title">/u);
assert.match(index, /プライバシーポリシー[\s\S]*?<\/section>\s*<section class="settings-group settings-legal-group" data-settings-section="support">[\s\S]*?<strong>謝辞<\/strong>/u);
assert.match(index, /id="radar-time-timeline"\s+class="weather-time-timeline"/);
assert.match(index, /id="radar-time-timeline"[\s\S]*?id="radar-location-insight-panel"[\s\S]*?class="weather-time-labels"/);
assert.match(panel, /timeline\.points\.map\(\(point,\s*pointIndex\)[\s\S]*?--weather-time-index:\s*\$\{pointIndex\}/);
assert.match(styles, /\.radar-time-controls \.location-insight-radar\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?inset:\s*0;/);
assert.match(styles, /\.radar-time-controls \.location-insight-radar\s*\{[\s\S]*?background:\s*transparent !important;[\s\S]*?box-shadow:\s*none !important;/);
assert.match(styles, /\.radar-time-controls \.location-insight-radar \.location-radar-timeline\s*\{[\s\S]*?translateX\(var\(--weather-time-shift\)\)/);
assert.match(styles, /html\[data-theme="light"\] \.weather-chart-controls\s*\{[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;/);
assert.doesNotMatch(styles, /#sidebar:has\(#radar-time-controls[^{}]*\{[^}]*\b(?:max-|min-)?height\s*:/,
  "Radar uses the same drawer height as the other tabs");
assert.match(index, /id="community-report-map-open"\s+class="map-community-report-button"/);
assert.match(index, /id="community-report-open"[^>]*aria-label="投稿"[^>]*><\/button>/);
for (const [id, label] of [["radar-prev", "5分前"], ["radar-play", "再生"], ["radar-now", "現在"], ["radar-next", "5分後"]]) {
  assert.match(index, new RegExp(`id="${id}"[^>]*aria-label="${label}"[^>]*><span>[^<]+<\\/span><\\/button>`, "u"));
}
assert.match(panel, /function buildWeatherTimeTimelineMarkup/);
assert.match(panel, /class="weather-time-active-marker"/);
assert.match(panel, /--weather-time-shift:/);
assert.match(panel, /const step = compact \? 30 : 40/);
assert.match(panel, /data-mobile-weather-chart-slider/);
assert.match(panel, /data-mobile-radar-slider/);
assert.match(panel, /renderMobileWeatherTimelineToolbar/);
assert.doesNotMatch(panel, /重ねた雨雲レーダー時刻/);
assert.doesNotMatch(panel, /mobile-dock-satellite-radar-timeline/);
assert.match(panel, /export function setupTideObservationControls/);
assert.match(panel, /data-tide-range-hours="\$\{nextRangeHours\}"/);
assert.match(panel, /class="mobile-dock-earthquake-summary-page mobile-dock-tide"/);
assert.match(styles, /\.mobile-dock-earthquake-summary-track\s*\{[^}]*width:\s*100%;/);
assert.match(panel, /--mobile-earthquake-summary-position", `\$\{pageIndex \* -100\}%`/);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-viewport\s*\{[^}]*width:\s*calc\(100% \+ 36px\);[^}]*margin-inline:\s*-18px;/
);
assert.match(styles, /\.mobile-context-dock > \.mobile-dock-summary-dots\s*\{[^}]*bottom:\s*\d+px;/);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-page\s*\{[\s\S]*?padding-inline:\s*24px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-headline strong\s*\{[\s\S]*?font-size:\s*18px;[\s\S]*?line-height:\s*1\.18;/
);
assert.match(
  panel,
  /function buildRecentEarthquakeStatusContent\(status\)[^]*?buildMobileDockLoadingStatus\(label\)/
);
assert.match(
  panel,
  /mobile-dock-earthquake-empty-state/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-empty-state\s*\{[\s\S]*?place-items:\s*center;[\s\S]*?overflow-wrap:\s*anywhere;/
);
assert.doesNotMatch(
  styles,
  /\.mobile-dock-earthquake-distribution\s*\{[^}]*transform:\s*translateY/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-distribution-summary\s*\{[\s\S]*?gap:\s*4px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-distribution-head\s*\{[\s\S]*?align-items:\s*center;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake,\s*\.mobile-dock-earthquake-distribution\s*\{[\s\S]*?grid-template-rows:\s*34px\s+50px;[\s\S]*?gap:\s*7px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-viewport\s*\{[\s\S]*?height:\s*99px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-track\s*\{[\s\S]*?height:\s*99px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-page\s*\{[\s\S]*?grid-template-rows:\s*34px\s+58px;[\s\S]*?height:\s*99px;/
);
assert.match(
  styles,
  /\.mobile-dock-typhoon-summary,\s*\.mobile-dock-earthquake-summary-page:is\(\[data-mobile-earthquake-summary="tsunami"\], \.mobile-dock-tide\)\s*\{[^}]*grid-template-rows:\s*var\(--mobile-dock-info-heading-height\) minmax\(0, 1fr\);/
);
assert.match(styles, /\.mobile-context-dock\s*\{[^}]*--mobile-dock-summary-heading-height:\s*22px;/);
assert.match(
  styles,
  /\.mobile-dock-earthquake-distribution-summary\s*\{[\s\S]*?height:\s*50px;[\s\S]*?align-content:\s*center;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-main\s*\{[\s\S]*?grid-template-columns:\s*50px\s+minmax\(0,\s*1fr\);/
);
assert.match(panel, /mobile-dock-earthquake-status-line[\s\S]*?mobile-dock-earthquake-headline[\s\S]*?mobile-dock-earthquake-fact-values/);
assert.match(
  panel,
  /mobile-dock-eew-header[\s\S]*?mobile-dock-eew-meta[\s\S]*?mobile-dock-eew-title[\s\S]*?mobile-dock-eew-kind[\s\S]*?mobile-dock-eew-report[\s\S]*?mobile-dock-eew-time/
);
assert.match(panel, /mobile-dock-eew-headline[\s\S]*?mobile-dock-eew-facts/);
assert.match(panel, /mobile-dock-eew-supporting/);
assert.match(panel, /return formatWarningTime\(text, includeYear\);/);
assert.match(panel, /function formatWarningTime\(value, includeYear = false\)[\s\S]*?timeZone:\s*"Asia\/Tokyo"/);
assert.match(
  app,
  /function syncEewWaveAnimation\(incomingReport\)[\s\S]*?frameInterval[\s\S]*?100[\s\S]*?requestEewWaveFrame\(animate\)/
);
assert.match(app, /activeTab !== "earthquake"[\s\S]*?document\.visibilityState === "hidden"/);
assert.doesNotMatch(app, /scheduleEarthquakeInfoOverride|earthquakeInfoOverrideUntil/);
assert.match(app, /\.tab-button\[data-tab="earthquake"\]/);
assert.match(app, /has-eew-alert/);
assert.doesNotMatch(panel, /eewSummaryOverride/, "EEW要約は受信情報で置き換えない");
assert.doesNotMatch(
  app,
  /eewWaveTimer\s*=\s*window\.setInterval\([\s\S]{0,180}?1_000/
);
assert.match(weatherMap, /const EEW_P_WAVE_COLOR = "#1769c2";/);
assert.match(weatherMap, /"line-color": \["match", \["get", "waveType"\], "P", EEW_P_WAVE_COLOR, EEW_S_WAVE_COLOR\]/);
assert.match(weatherMap, /id: "eew-hypocenter-cross"[\s\S]{0,700}?"icon-image": \["case",[\s\S]{0,500}?"icon-opacity-transition": \{ duration: 1400, delay: 0 \}/);
assert.match(weatherMap, /function syncEewHypocenterBlink\(visible\)[\s\S]*?EEW_HYPOCENTER_BLINK_INTERVAL_MS/);
assert.doesNotMatch(weatherMap, /id: "eew-hypocenter",\s*\n\s*type: "circle"/);
assert.match(styles, /\.mobile-dock-eew-content\s*\{[\s\S]*?display:\s*grid;/);
assert.match(styles, /\.mobile-dock-eew-meta\s*\{[\s\S]*?display:\s*flex;/);
assert.match(
  styles,
  /\.mobile-dock-earthquake-text\s*\{[\s\S]*?grid-template-rows:\s*11px\s+minmax\(0,\s*1fr\);/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-headline\s*\{[\s\S]*?align-items:\s*center;[\s\S]*?gap:\s*7px;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-facts\s*\{[\s\S]*?flex:\s*0 0 auto;[\s\S]*?gap:\s*5px;/
);
const eventSummaryContext = vm.createContext({ escapeHtml: escapeHtmlString });
assert.match(styles, /html\[data-theme="light"\] \.is-event-summary :is\([^)]*\.mobile-dock-earthquake-depth-unit\)\s*\{\s*color: #405a74;/u);
assert.match(styles, /\.is-event-summary \.mobile-dock-earthquake-depth-unit\s*\{\s*flex: 0 0 auto;/u);
vm.runInContext(panel.slice(panel.indexOf("function getEarthquakeDepthMetric("), panel.indexOf("function getTyphoonClassificationItems(")), eventSummaryContext);
const renderEventSummary = (magnitude, depth) => eventSummaryContext.buildMobileEarthquakeEventText({ statusLabel:"最新",time:"11/20 10:46",place:"日向灘",magnitude,depth });
assert.match(renderEventSummary("M2.6", "10km"), /mobile-dock-earthquake-fact-value">2\.6<[^]*?mobile-dock-earthquake-depth-value">10<[^]*?mobile-dock-earthquake-depth-unit">km</);
assert.match(renderEventSummary("--", "10km"), />調査中<[^]*?mobile-dock-earthquake-depth-value">10<[^]*?mobile-dock-earthquake-depth-unit">km</);
assert.match(renderEventSummary("M2.7", "ごく浅い"), />ごく浅い</);
assert.doesNotMatch(renderEventSummary("M2.7", "ごく浅い"), /深さごく浅い/);
const summaryWithPendingMetrics = renderEventSummary("調査中", "調査中");
assert.match(summaryWithPendingMetrics, /title="規模調査中"><span class="mobile-dock-earthquake-fact-label">規模<\/span><strong class="mobile-dock-earthquake-fact-value">調査中<\/strong>/);
assert.match(summaryWithPendingMetrics, /title="深さ調査中">[^]*?mobile-dock-earthquake-depth-value">調査中</);
const eventSummaryMarkup = eventSummaryContext.buildMobileEarthquakeEventText({
  statusLabel: "発生時刻：", time: "2026/11/20 10:46", place: '<img src=x onerror="bad()">',
  magnitude: "M2.6", depth: "10km", actionMarkup: '<button data-mobile-dock-control>近傍検索</button>'
});
assert.doesNotMatch(eventSummaryMarkup, /<img/);
assert.match(eventSummaryMarkup, /2026\/11\/20 10:46頃/);
assert.doesNotMatch(eventSummaryContext.buildMobileEarthquakeEventText({time:"--"}), /--頃/);
const summaryWithLongPeriod = eventSummaryContext.buildMobileEarthquakeEventText({
  magnitude: "M7.6", depth: "16km", longPeriodMarkup: '<span class="mobile-dock-earthquake-long-period">最大階級4</span>',
  tsunamiMarkup: '<span class="earthquake-tsunami-status">津波情報</span>'
});
assert.match(summaryWithLongPeriod, /mobile-dock-earthquake-depth[^]*?mobile-dock-earthquake-depth-value">16[^]*?最大階級4[^]*?津波情報/);
assert(eventSummaryMarkup.indexOf("mobile-dock-earthquake-fact-values") < eventSummaryMarkup.indexOf("data-mobile-dock-control"));
assert.match(index, /data-layer-picker-title="天気分布予報"/);
assert.match(index, /data-layer-picker-kind="single"/);
assert.doesNotMatch(index, /id="satellite-layer-toggle/);
assert.match(index, /data-layer-picker-title="地震レイヤー"/);
assert.match(styles, /\.weather-distribution-toggle-choices::before\s*\{[\s\S]*?content:\s*attr\(data-layer-picker-title\);/);
assert.match(styles, /\.weather-distribution-toggle-choices\s*\{[^}]*overflow-x:\s*hidden;[^}]*overflow-y:\s*auto;/);
assert.match(styles, /\.weather-distribution-toggle-choices\[data-layer-picker-kind="single"\] button\.active:not\(\[role="switch"\]\)::after\s*\{[^}]*content:\s*"✓";/);
assert.doesNotMatch(panel, /mobile-dock-earthquake-layer-list/);
assert.doesNotMatch(panel, /buildMobileEarthquakeLayerButton/);
const mobileEarthquakeIntensityStyle = styles.match(
  /\.mobile-dock-earthquake-intensity\s*\{([^}]*)\}/
)?.[1] ?? "";
assert.match(mobileEarthquakeIntensityStyle, /box-shadow:\s*none/);
assert.doesNotMatch(mobileEarthquakeIntensityStyle, /box-shadow:\s*inset/);
assert.match(styles, /\.is-event-summary > \.mobile-dock-earthquake-intensity:is\(\.is-dark-text, \.is-bright-text\)\s*\{[^}]*border-color:\s*color-mix\(in srgb, var\(--mobile-earthquake-intensity-bg,/u);
const lightMobileEarthquakeIntensityStyle = styles.match(
  /html\[data-theme="light"\] \.mobile-dock-earthquake-intensity\s*\{([^}]*)\}/
)?.[1] ?? "";
assert.match(lightMobileEarthquakeIntensityStyle, /box-shadow:\s*none/);
assert.doesNotMatch(lightMobileEarthquakeIntensityStyle, /box-shadow:\s*inset/);
const tideSummaryContext = vm.createContext({
  escapeHtml: escapeHtmlString,
  localizeText: (text) => text,
  TIDE_RANGE_OPTIONS: [[1, "1時間"], [6, "6時間"], [12, "12時間"], [24, "1日"]],
  formatTideObservationTime: () => "20:00",
  formatTideAxisTime: String,
  formatTideValue: String,
  stationGraphLabel: (station) => station.name,
  createTideGraphGeometry: (_data, _hours, layout) => ({
    ...layout, points: [{ time: "14:00" }, { time: "20:00" }], references: []
  })
});
vm.runInContext(panel.slice(panel.indexOf("function buildTideObservationMobileContextMarkup("), panel.indexOf("function createTideGraphGeometry(")), tideSummaryContext);
const tideHeading = '<div class="mobile-tide-heading">潮位観測</div>';
const unselectedTide = tideSummaryContext.buildTideObservationMobileContextMarkup();
assert(unselectedTide.includes(tideHeading));
assert.match(unselectedTide, /mobile-dock-empty-message">地図上の潮位観測点をタップしてください/);
const selectedTide = tideSummaryContext.buildTideObservationMobileContextMarkup({
  station: { name: "大洗", agency: "気象庁" }, rangeHours: 6, status: "ok", latest: { observed: 109, deviation: 7 }
});
assert(selectedTide.includes(tideHeading));
assert.match(selectedTide, /data-tide-range-hours="12"/);
assert.match(selectedTide, /class="mobile-dock-chart-close"[^>]*data-tide-observation-close/);
assert.match(selectedTide, /大洗[\s\S]*?109cm[\s\S]*?偏差 \+7cm[\s\S]*?<svg[^>]+role="img"/);
assert.match(selectedTide, /viewBox="0 0 320 72"/);
assert.doesNotMatch(selectedTide, /--mobile-tide-plot-inset/);
assert.doesNotMatch(styles, /\.mobile-context-dock\.is-tide-observation/);
assert.match(panel, /data-mobile-earthquake-summary="tide"/);
assert.match(panel, /data-mobile-earthquake-summary-target="\$\{page\}"/);
assert.match(panel, /const pages = \["earthquake", "tsunami", "tide"\]/);
assert.match(panel, /function buildMobileEarthquakeSummaryCarousel\(\{/);
assert.equal(panel.match(/class="mobile-dock-earthquake-summary-track"/g)?.length, 1);
assert.match(
  panel,
  /function buildEarthquakeDistributionMobileContextMarkup[\s\S]*?return buildMobileEarthquakeSummaryCarousel\(\{[\s\S]*?primaryAriaLabel: isEnglish \? "Epicenter distribution summary" : "震央分布要約"[\s\S]*?primaryDotLabel: isEnglish \? "Epicenter distribution" : "地震・震央分布"/
);
assert.match(panel, /export function setupMobileEarthquakeSummarySwipe\(\{ onChange, onEewSelect \} = \{\}\)/);
assert.match(panel, /data-eew-summary-next-id/);
assert.doesNotMatch(panel, /data-eew-summary-swipe/);
assert.doesNotMatch(panelToggle, /eewSummarySwipeGesture/);
assert.doesNotMatch(panel, /class="mobile-dock-eew-switch"/);
assert.match(panel, /mobileEarthquakeSummaryCommitTimer = window\.setTimeout/);
assert.match(panel, /if \(mobileEarthquakeSummaryPage === page\) onChange\?\.\(page\)/);
assert.match(panel, /Math\.abs\(velocityX\) < 0\.35/);
assert.match(panel, /const direction = directionSource < 0 \? 1 : -1/);
assert.match(panelToggle, /function applyHorizontalDragSoon\(offset\)/);
assert.match(panelToggle, /horizontalVelocityX = horizontalVelocityX \* 0\.65/);
assert.match(panelToggle, /velocityX: event\.type === "pointercancel" \? 0 : horizontalVelocityX/);
assert.match(tabs, /let suppressNextClick = false;/);
assert.match(
  tabs,
  /if \(suppressNextClick && event\.isTrusted !== false && event\.detail !== 0\) \{[\s\S]*?suppressNextClick = false;[\s\S]*?clearPointerPreview\(\);[\s\S]*?event\.preventDefault\(\);[\s\S]*?return;/
);
assert.match(
  tabs,
  /function beginIndicatorDrag\([\s\S]*?suppressNextClick = false;/
);
assert.match(
  tabs,
  /if \(isCommit && dragMoved && completedTabId\) \{[\s\S]*?suppressNextClick = true;[\s\S]*?activateTab\(completedTabId, \{ force: true \}\);/
);
assert.doesNotMatch(tabs, /suppressClickUntil/);
assert.match(
  styles,
  /\.mobile-dock-earthquake-summary-track\s*\{[^}]*transition:\s*left 360ms cubic-bezier\(0\.22, 1, 0\.36, 1\);/
);
assert.match(app, /tideStationsVisible:\s*earthquakeSummaryPage === "tide"/);
assert.match(
  app,
  /const earthquakeMapView = isTsunamiSummaryActive\("earthquake"\) \? "tsunami"\s*:\s*earthquakeSummaryPage === "earthquake" \? earthquakeView : "recent"/
);
assert.match(app, /earthquakeView,\s*earthquakeMapView: showWorld \? "world" : earthquakeMapView,/);
assert.match(app, /setupMobileEarthquakeSummarySwipe\(\{[\s\S]*?onChange:\s*\(page\)[\s\S]*?onEewSelect:\s*selectEewEvent/);
assert.match(weatherMap, /function getEarthquakeMapView\(data\)/);
assert.match(weatherMap, /getEarthquakeMapView\(data\) === "distribution"/);
assert.equal(weatherMap.match(/getEarthquakeMapView\(data\) === "distribution"/g)?.length, 2);
assert.match(weatherMap, /function createTideStationFeatures\(data\)\s*\{\s*if \(data\?\.tideStationsVisible !== true\) return \[\];/);
assert.match(weatherMap, /data\?\.tideStationsVisible !== true\s*\|\|\s*feature\?\.properties\?\.tsunamiPoint !== true/);
assert.match(panel, /const tideStationLegend = data\?\.tideStationsVisible === true/);
assert.match(panel, /const tsunamiObservationLegend = data\?\.tideStationsVisible === true \? \[\] : \[/);
assert.match(panel, /data-mobile-earthquake-detail="tide"/);
assert.match(panel, /レベル4危険警報基準/);
assert.match(panel, /レベル5特別警報基準/);
assert.match(panel, /includeReferencesInScale:\s*true/);
assert.match(panel, /function createTideDeviationGraphGeometry/);
assert.match(panel, /実測潮位 − 天文潮位/);
assert.match(panel, /class="tide-deviation-zero"/);
assert.match(panel, /state\.level === "none" \? "警報・注意報なし"/);
assert.equal(styles.match(/@keyframes remoteTickerLeft/g)?.length, 1);
assert.doesNotMatch(styles, /mobileTsunamiTickerLeft/);
assert.match(styles, /\.mobile-dock-tsunami-area-entry\[hidden\]\s*\{\s*display:\s*none/);
assert.match(styles, /\.mobile-dock-tsunami-pager button svg\s*\{[\s\S]*?width:\s*16px;\s*height:\s*16px;/);
assert.match(styles, /\.mobile-dock-tsunami-position\s*\{\s*display:\s*grid;\s*place-items:\s*center;/);
assert.match(panel, /event\.target\.closest\("\[data-mobile-tsunami-area-step\]"\)/);
const tsunamiMobileSummaryStart = panel.indexOf("function buildMobileTsunamiSummaryMarkup");
const tsunamiMobileSummaryEnd = panel.indexOf("\nfunction applyMobileEarthquakeSummaryPage", tsunamiMobileSummaryStart);
const tsunamiMobileSummary = panel.slice(tsunamiMobileSummaryStart, tsunamiMobileSummaryEnd);
const tsunamiContext = vm.createContext({
  getEarthquakeTsunamiState: (_earthquake, tsunami) => ({ level: tsunami.highestLevel, tsunami }),
  buildMobileDockLoadingStatus: escapeHtmlString,
  formatTsunamiHeight,
  getTsunamiForecastHeight,
  formatTsunamiForecastHeight,
  formatTsunamiObservationHeight,
  getTsunamiLevelColor,
  getTsunamiLevelLabel,
  getTsunamiLevelRank,
  escapeHtml: escapeHtmlString,
  localizeText: (text) => text,
  formatMobileEarthquakeTime: (time) => time ?? "--",
  mobileTsunamiAreaSelection: null
});
vm.runInContext(panel.slice(panel.indexOf("function getCurrentTsunamiState("), panel.indexOf("function buildTsunamiDedicatedDetailMarkup(")), tsunamiContext);
vm.runInContext(panel.slice(panel.indexOf("function formatTsunamiObservationHeightForDisplay("), panel.indexOf("function buildTsunamiForecastStationSection(")), tsunamiContext);
vm.runInContext(tsunamiMobileSummary, tsunamiContext);
const noBulletin = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, null, "not-reported");
assert.match(noBulletin, /class="mobile-dock-empty-message is-no-bulletin" role="status">現在、津波情報は発表されていません<\/div>/);
assert.doesNotMatch(noBulletin, /mobile-dock-tsunami-text|mobile-dock-tsunami-level|data-mobile-tsunami-area-step/);
assert.match(panel, /class="mobile-dock-empty-message is-no-bulletin" role="status">\$\{escapeHtml\(localizeText\(NO_TYPHOON_MESSAGE\)\)\}/);
assert.match(styles, /\.mobile-dock-empty-message\s*\{[^}]*text-align:\s*center/);
assert.match(styles, /\.mobile-dock-empty-message\.is-no-bulletin\s*\{[^}]*white-space:\s*nowrap/);
const checkingBulletin = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, null, "checking");
assert.match(checkingBulletin, /津波情報を照合中/);
assert.doesNotMatch(checkingBulletin, /is-no-bulletin|発表されていません/);
const forecast = { highestLevel: "warning", reportTime: "11/30 13:00", areas: tsunamiForecastAreas };
const wolfxBulletin = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, { ...forecast, source: "wolfx", awaitingXml: true }, "available");
assert.match(wolfxBulletin, /Wolfx速報 11\/30 13:00/);
assert.doesNotMatch(wolfxBulletin, /is-no-bulletin/);
const forecastSummary = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, forecast);
assert.deepEqual([...forecastSummary.matchAll(/data-mobile-tsunami-area="[^"]+" data-level="[^"]+"(?: hidden)?>\s*<strong>([^<]+)<\/strong>/g)].map((match) => match[1]), [
  "宮城県",
  "岩手県",
  "伊豆諸島",
  "千葉県九十九里・外房",
  "北海道太平洋沿岸東部",
  "青森県太平洋沿岸",
  "北海道太平洋沿岸中部",
  "北海道太平洋沿岸西部"
]);
assert.match(forecastSummary, /data-mobile-tsunami-area="宮城県" data-level="warning">\s*<strong>宮城県/);
assert.match(forecastSummary, /data-mobile-tsunami-area-position>1\/8/);
assert.equal(forecastSummary.match(/data-mobile-tsunami-area-step=/g)?.length, 2);
assert.doesNotMatch(forecastSummary, /観測 −|発表対象外地域|ticker/);
tsunamiContext.mobileTsunamiAreaSelection = {
  bulletinKey: JSON.stringify([null, forecast.reportTime, forecast.highestLevel]),
  areaKey: "北海道太平洋沿岸東部"
};
const selectedForecast = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, forecast);
assert.match(selectedForecast, /data-mobile-tsunami-area="北海道太平洋沿岸東部" data-level="forecast"(?: hidden)?>\s*<strong>北海道太平洋沿岸東部/);
assert.match(selectedForecast, /data-mobile-tsunami-area-position>5\/8/);
const renewedForecast = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, { ...forecast, reportTime: "11/30 14:00" });
assert.match(renewedForecast, /data-mobile-tsunami-area-position>1\/8/);
const observationSummary = tsunamiContext.buildMobileTsunamiSummaryMarkup(null, {
  highestLevel: "none",
  observations: [{ stationName: "大洗", maxHeight: "０．８ｍ", maxHeightTime: "14:14" }]
});
assert.match(observationSummary, /<strong>大洗<\/strong>/);
assert.match(observationSummary, /0\.8m · 14:14/);
assert.doesNotMatch(observationSummary, /data-mobile-tsunami-area-step/);
const mobileTimelineControlsStart = panel.indexOf("export function setupMobileWeatherTimelineControls");
const mobileTimelineControlsEnd = panel.indexOf("\nexport function ", mobileTimelineControlsStart + 1);
const mobileTimelineControls = panel.slice(mobileTimelineControlsStart, mobileTimelineControlsEnd);
assert.ok(mobileTimelineControlsStart >= 0);
assert.match(mobileTimelineControls, /data-mobile-weather-action/);
assert.doesNotMatch(mobileTimelineControls, /tapCount|setTimeout/);
assert.match(app, /onStep: stepActiveRadarTimeline/);
assert.match(app, /onTogglePlay: toggleActiveRadarPlayback/);
assert.match(app, /onGoLatest: goLatestActiveRadarTimeline/);
assert.match(panel, /function updateSliderFromTimelineDrag/);
assert.match(panel, /function getWeatherTimelineDragIndex/);
assert.match(panel, /\(startX - clientX\) \/ frameWidth/);
assert.match(panel, /function updateWeatherTimelineFractionalPosition/);
assert.equal(panel.match(/function updateSliderFromTimelineDrag/g)?.length, 1);
assert.match(
  panel,
  /function setupRadarControls[\s\S]*?slider\?\.id === "radar-time-slider"[\s\S]*?slider\?\.matches\?\.\("\[data-mobile-radar-slider\]"\)/
);
assert.match(
  panel,
  /function setupRadarControls[\s\S]*?sliderRoots\.forEach\(\(root\) => \{[\s\S]*?root\.addEventListener\("pointerdown", handlePointerDown\)[\s\S]*?root\.addEventListener\("pointermove", handlePointerMove\)[\s\S]*?root\.addEventListener\("pointerup", finishSlider\)/
);
assert.match(
  panel,
  /function setupRadarControls[\s\S]*?previewSlider[\s\S]*?updateSliderFromTimelineDrag\([\s\S]*?onSeek\?\.\(value\)[\s\S]*?updateWeatherTimelineDragPosition\(/
);
const weatherChartControlsStart = panel.indexOf("export function setupWeatherChartControls");
const weatherChartControlsEnd = panel.indexOf("\nexport function ", weatherChartControlsStart + 1);
const weatherChartControls = panel.slice(weatherChartControlsStart, weatherChartControlsEnd);
assert.ok(weatherChartControlsStart >= 0);
assert.match(weatherChartControls, /let draggingSliderMoved = false;/);
assert.match(weatherChartControls, /if \(!draggingSliderMoved\) \{[\s\S]*?selectWeatherTimelineFrameAtPointer\(/);
assert.match(weatherChartControls, /draggingSliderMoved = false;[\s\S]*?commitSlider\(finishedSlider\);/);
assert.doesNotMatch(weatherChartControls, /addEventListener\("change", handleChange\)/);
assert.match(
  styles,
  /\.weather-time-range:focus-visible,\s*\.weather-time-timeline:focus-within\s*\{\s*outline:\s*none;/
);
assert.match(panel, /function updateWeatherTimelineDragPosition/);
assert.match(panel, /startValue \+ \(\(startX - clientX\) \/ frameWidth\)/);
assert.match(panel, /if \(value !== previousValue\) onSeek\?\.\(value\)/);
assert.match(panel, /import \{ findLatestRadarObservationIndex \} from "\.\.\/jma\/radar\.js"/);
assert.doesNotMatch(panel, /function findLatestRadarObservationIndex/);
assert.match(panel, /const currentChartIndex = findLatestWeatherChartAnalysisIndex\(chartFrames\)/);
assert.match(panel, /frameIndex === currentRadarIndex/);
assert.match(panel, /frameIndex === currentChartIndex/);
assert.match(panel, /const currentIndex = frames\.findIndex\(\(frame\) => frame\?\.isCurrent === true\)/);
assert.match(panel, /class="\$\{frame\?\.isCurrent \? "is-current" : ""\}"/);
assert.match(
  styles,
  /\.weather-time-labels span\.is-current\s*\{[^}]*border:\s*1px solid var\(--weather-time-marker-color\);[^}]*border-radius:\s*999px;[^}]*background:\s*transparent;/
);
assert.doesNotMatch(styles, /\.weather-time-ticks span\.active\s*\{[^}]*opacity:\s*0;/);
assert.match(styles, /\.weather-time-active-marker\s*\{[\s\S]*?top:\s*27px;[\s\S]*?bottom:\s*5px;[\s\S]*?background:\s*var\(--weather-time-marker-color\);/);
assert.doesNotMatch(panel, /function updateSliderFromPointer/);
assert.match(
  panel,
  /function setupWeatherChartControls[\s\S]*?beginWeatherTimelineDrag\(event\.target\)[\s\S]*?updateSliderFromTimelineDrag\([\s\S]*?updateWeatherTimelineDragPosition\(/
);
assert.match(
  panel,
  /const handlePointerUp = \(event\) => \{[\s\S]*?if \(!draggingSliderMoved\) \{[\s\S]*?selectWeatherTimelineFrameAtPointer\([\s\S]*?commitSlider\(finishedSlider\)/
);
assert.match(panel, /data-mobile-weather-date/);
assert.match(panel, /data-mobile-weather-frames=/);
assert.match(panel, /class="mobile-dock-weather-timeline mobile-weather-timeline-axis\$\{loadingLabel \? " is-loading" : ""\}"/);
assert.match(panel, /const loadingLabel = weatherChartLoading[\s\S]*?"天気図を読み込み中"[\s\S]*?"雷情報を読み込み中"[\s\S]*?"雨雲レーダーを読み込み中"/);
assert.match(panel, /function buildMobileDockLoadingStatus\(label\)[\s\S]*?class="mobile-dock-loading-status" role="status" aria-live="polite"/);
for (const loadingLabel of [
  "AMeDAS観測値を読み込み中",
  "警報・注意報を読み込み中",
  "早期注意情報を読み込み中",
  "キキクルを読み込み中",
  "指定河川洪水予報を読み込み中",
  "台風情報を読み込み中",
  "地震情報を読み込み中",
  "火山情報を読み込み中"
]) {
  assert.match(panel, new RegExp(`"${loadingLabel}"`));
}
assert.match(panel, /const nearestMarkup = estimatedMarkup \|\| \(amedasLoadingLabel[\s\S]*?buildMobileDockLoadingStatus\(amedasLoadingLabel\)/);
assert.match(panel, /buildWarningStatusRow\(title, buildMobileDockLoadingStatus\(loadingLabel\)\)/);
assert.match(panel, /status === "loading"[\s\S]*?buildMobileDockLoadingStatus\("台風情報を読み込み中"\)/);
assert.match(panel, /mobile-dock-earthquake-empty-state\$\{isLoading[\s\S]*?buildRecentEarthquakeStatusContent\(status\)/);
assert.match(panel, /earthquake-empty">\$\{buildRecentEarthquakeStatusContent\(state.recentEarthquakeStatus\)\}/);
assert.doesNotMatch(panel, /weatherChartLoading \? "取得中" : "天気図"/);
assert.doesNotMatch(panel, /lightningLoading \? "取得中" : "雷"/);
assert.doesNotMatch(panel, /mobile-dock-empty-message[^>]*>台風情報を取得中/);
assert.match(panel, /function compactWeatherDateLabel/);
assert.match(panel, /updateMobileWeatherDate\(slider/);
assert.match(
  styles,
  /\.mobile-dock-date\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?top:\s*0;[\s\S]*?left:\s*2px;/
);
assert.match(
  styles,
  /\.mobile-weather-readout\s*\{[^}]*white-space:\s*nowrap;/
);
assert.match(styles, /\.mobile-dock-radar\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
assert.match(styles, /\.mobile-dock-weather-timeline\s*\{[\s\S]*?height:\s*52px;/);
assert.match(styles, /\.mobile-dock-loading-status\s*\{[\s\S]*?display:\s*inline-flex;[\s\S]*?border-radius:\s*999px;/);
assert.match(styles, /\.mobile-dock-weather-timeline\s*>\s*\.mobile-dock-loading-status\s*\{[\s\S]*?position:\s*absolute;/);
assert.match(styles, /\.warning-status-row > :last-child,[\s\S]*?margin-inline-start:\s*auto;/);
assert.match(styles, /\.mobile-dock-weather-timeline\.is-loading \.weather-time-timeline\s*\{[\s\S]*?opacity:\s*0\.42;/);
assert.match(styles, /\.mobile-dock-radar \.weather-time-timeline\s*\{[\s\S]*?height:\s*42px;[\s\S]*?margin:\s*10px 0 0;/);
assert.match(
  panel,
  /function updateMobileRadarSliderProgress[\s\S]*?syncWeatherTimelineActiveTick\(timeline,\s*value\)/
);
assert.match(panel, /root\.addEventListener\("selectstart", preventTimelineSelection\)/);
assert.match(panel, /root\.addEventListener\("dragstart", preventTimelineSelection\)/);
assert.doesNotMatch(panel, /mobile-dock-radar-summary/);
assert.doesNotMatch(styles, /\.mobile-context-dock\[data-tab="radar"\]\s*\{/);
assert.match(styles, /\.map-locate-button\s*\{[^}]*right:\s*17px;/);
assert.match(styles, /\.map-community-report-button\s*\{[^}]*display:\s*grid;/);
assert.match(styles, /#community-report-open::before\s*\{[\s\S]*?--community-report-icon/);
assert.match(styles, /\.radar-action-button::before\s*\{[\s\S]*?--radar-action-icon/);
assert.match(panel, /playButton\.setAttribute\("aria-label", label\)/);
assert.match(styles, /\[data-weather-chart-action="prev"\][\s\S]*?--radar-action-icon/);
assert.match(styles, /\[data-weather-chart-action="latest"\][\s\S]*?--radar-action-icon/);
assert.match(styles, /\[data-weather-chart-action="next"\][\s\S]*?--radar-action-icon/);
assert.match(
  styles,
  /\.weather-time-timeline,\s*\.weather-time-timeline \*\s*\{[\s\S]*?-webkit-user-select:\s*none;[\s\S]*?user-select:\s*none;/
);
assert.match(styles, /\.weather-time-timeline\s*\{[\s\S]*?-webkit-touch-callout:\s*none;/);
assert.match(styles, /\.weather-time-timeline\.is-dragging :is\(\.weather-time-labels, \.weather-time-ticks\)\s*\{[\s\S]*?transition:\s*none;/);
assert.doesNotMatch(styles, /\.weather-time-ticks span\.active\s*\{[^}]*opacity:\s*0;/);
assert.match(styles, /\.weather-time-active-marker\s*\{[\s\S]*?left:\s*50%/);
assert.match(styles, /\.weather-time-(?:labels|ticks)[\s\S]*?translateX\(var\(--weather-time-shift\)\)/);
assert.match(
  styles,
  /html\[data-theme="light"\] :is\(#main-tabs, \.mobile-context-dock\)\s*\{[\s\S]*?background:\s*var\(--shared-shell-glass-background\);[\s\S]*?backdrop-filter:\s*var\(--shared-shell-glass-filter\);/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.weather-time-labels span\s*\{[\s\S]*?color:\s*#405a73;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.weather-time-timeline\s*\{[\s\S]*?--weather-time-marker-color:\s*#168bd1;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.volcano-ash-timeline\s*\{\s*--volcano-ash-thumb-tint:\s*#167997;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.volcano-selected-header h2\s*\{[\s\S]*?color:\s*#0c2b47;/
);
assert.doesNotMatch(styles, /html\[data-theme="light"\] #sidebar\s*\{[\s\S]{0,320}?background:\s*rgba\(246, 250, 254, 0\.94\)/);
assert.match(
  panel,
  /class="mobile-dock-tsunami-heading">\$\{isEnglish \? "Tsunami information" : "津波情報"\}<\/div>/
);
assert.match(panel, /\["Epicenters", periodLabel, rangeEnabled \? "Selected" : "Provisional"\]\.filter\(Boolean\)\.join\(" · "\)/);
assert.match(panel, /\$\{isEnglish \? "Prev" : "前日"\}/);
assert.match(panel, /\$\{isEnglish \? "Next" : "翌日"\}/);
assert.match(
  styles,
  /\.earthquake-distribution-date-navigation\.compact \.earthquake-distribution-date-step\s*\{[\s\S]*?white-space:\s*nowrap;/
);
assert.match(
  styles,
  /\.earthquake-distribution-date-navigation\.compact\s*\{[\s\S]*?grid-template-columns:\s*46px\s+minmax\(0,\s*1fr\)\s+46px;[\s\S]*?gap:\s*4px;/
);
assert.match(
  styles,
  /\.earthquake-distribution-date-control\.compact input\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?max-width:\s*100%;[\s\S]*?overflow:\s*hidden;/
);
assert.match(
  styles,
  /\.mobile-dock-typhoon-heading > span,\s*\.mobile-dock-tsunami-heading,\s*\.mobile-tide-heading\s*\{[^}]*width:\s*max-content;[^}]*min-width:\s*88px;[^}]*height:\s*var\(--mobile-dock-summary-heading-height, 26px\);[^}]*white-space:\s*nowrap;/
);
assert.match(panel, /function applyMobileEarthquakeDetailPage\(page\)/);
assert.match(
  panel,
  /data-mobile-earthquake-detail="earthquake"[\s\S]*?data-mobile-earthquake-detail="tsunami"/
);
assert.match(
  panel,
  /const renderDetailPages = \(earthquakeMarkup\) => \{[\s\S]*?data-mobile-earthquake-detail="earthquake"[\s\S]*?data-mobile-earthquake-detail="tsunami"[\s\S]*?data-mobile-earthquake-detail="tide"/
);
assert.match(
  panel,
  /if \(view === "distribution"\) \{\s*renderDetailPages\([\s\S]*?buildEarthquakeDistributionMarkup/
);
assert.match(panel, /function buildTsunamiDedicatedDetailMarkup\(earthquake, tsunami, status\)/);
assert.doesNotMatch(panel, /class="tsunami-dedicated-header"/);
assert.doesNotMatch(panel, /class="tsunami-dedicated-level"/);
assert.doesNotMatch(styles, /\.tsunami-dedicated-header\s*\{/);
assert.match(panel, /沿岸の津波観測/);
assert.match(panel, /沖合の津波観測/);
assert.equal(panel.match(/function getCurrentTsunamiState/g)?.length, 1);
assert.match(styles, /\.earthquake-detail-mode\[hidden\]\s*\{\s*display:\s*none;/);
assert.match(styles, /\.tsunami-dedicated-panel\s*\{[^}]*gap:\s*10px;[^}]*padding:\s*2px 2px 0;/);
assert.match(styles, /\.tsunami-dedicated-section,\s*\.tsunami-dedicated-panel > \.tsunami-official-link\s*\{[^}]*border:\s*1px solid var\(--line\)/);
assert.doesNotMatch(panel, /class="tsunami-dedicated-counts"/);
assert.match(
  styles,
  /html\[data-theme="light"\] \.tsunami-observation-station\s*\{[\s\S]*?color:\s*#102a43 !important;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.tsunami-observation-station small\s*\{[\s\S]*?color:\s*#526980;[\s\S]*?font-weight:\s*800;/
);
assert.match(
  styles,
  /\.social-share-segmented\s*\{[\s\S]*?backdrop-filter:\s*blur\(16px\) saturate\(1\.2\);/
);
assert.match(
  styles,
  /\.social-share-segmented button\.active\s*\{[\s\S]*?background:\s*rgba\(37, 135, 190, 0\.42\);[\s\S]*?box-shadow:\s*none;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.social-share-segmented\s*\{[\s\S]*?background:\s*rgba\(232, 243, 251, 0\.56\);/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.social-share-segmented button\.active\s*\{[\s\S]*?background:\s*rgba\(116, 198, 236, 0\.42\);[\s\S]*?box-shadow:\s*none;/
);
for (const metric of ["temperature", "precipitation", "wind", "humidity", "pressure", "snow"]) {
  assert.match(
    styles,
    new RegExp(`data-mobile-amedas-metric="${metric}"[^}]*::after`)
  );
  assert.match(
    styles,
    new RegExp(`data-amedas-ranking-title="${metric}"[^}]*::after`)
  );
}
assert.match(
  styles,
  /html\[data-theme="light"\] \.amedas-ranking-toggle button\s*\{[\s\S]*?color:\s*#415d78;[\s\S]*?text-shadow:\s*none;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.amedas-ranking-toggle button\.active\s*\{[\s\S]*?color:\s*var\(--segmented-active-label\);/
);
assert.match(
  styles,
  /html\[data-language="en"\] \.mobile-dock-amedas-grid \.mobile-dock-chip\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;[\s\S]*?height:\s*30px;[\s\S]*?padding:\s*0;/
);
assert.match(
  styles,
  /\.mobile-dock-segmented\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;[\s\S]*?-webkit-user-select:\s*none;[\s\S]*?user-select:\s*none;/
);
assert.match(
  styles,
  /\.mobile-dock-segmented button\s*\{[\s\S]*?-webkit-tap-highlight-color:\s*transparent;[\s\S]*?-webkit-touch-callout:\s*none;[\s\S]*?-webkit-user-select:\s*none;[\s\S]*?user-select:\s*none;/
);
assert.match(
  styles,
  /\.mobile-dock-segmented button:is\(\.active, \[aria-selected="true"\], \[aria-pressed="true"\]\)\s*\{[\s\S]*?color:\s*var\(--segmented-active-label\);/
);
assert.match(
  styles,
  /Segmented controls sit directly on the map[\s\S]*?\.mobile-dock-action-row,[\s\S]*?\.mobile-dock-chip-grid,[\s\S]*?\.amedas-ranking-toggle[\s\S]*?backdrop-filter:\s*none;[\s\S]*?\.mobile-dock-segmented::before,[^{}]*\{\s*backdrop-filter:\s*none;/
);
assert.match(
  styles,
  /:is\(#mobile-context-dock, #sidebar\) :is\(\.mobile-dock-segmented,[^{}]*\)\s*\{[^}]*--glisse-selection-well:\s*var\(--panel-segmented-selection\);[^}]*background:\s*var\(--panel-segmented-track\);[^}]*box-shadow:\s*none;/
);
assert.match(
  styles,
  /html\[data-theme="light"\] :is\(\.radar-action-button, \.mobile-dock-action, \.mobile-dock-chip\):disabled:not\(\.active\):not\(\[aria-selected="true"\]\):not\(\[aria-pressed="true"\]\)\s*\{/
);
assert.match(
  styles,
  /html\[data-theme="light"\] \.mobile-dock-segmented button:is\(\.active, \[aria-selected="true"\], \[aria-pressed="true"\]\):disabled\s*\{[\s\S]*?color:\s*var\(--segmented-active-label\);[\s\S]*?opacity:\s*1;/
);
assert.match(
  await readFile(new URL("../src/ui/segmentedPress.js", import.meta.url), "utf8"),
  /function isSegmentButtonActive\(button\)[\s\S]*?classList\.contains\("active"\)[\s\S]*?aria-selected[\s\S]*?aria-pressed/
);
assert.match(
  styles,
  /\.mobile-dock-amedas-head\s*>\s*\.mobile-dock-kicker\s*\{[\s\S]*?min-width:\s*max-content;[\s\S]*?white-space:\s*nowrap;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-layer\s*\{[\s\S]*?white-space:\s*nowrap;/
);
assert.match(
  styles,
  /\.mobile-dock-earthquake-facts \.earthquake-tsunami-status\s*\{[\s\S]*?flex:\s*0 0 auto;[\s\S]*?white-space:\s*nowrap;/
);
assert.match(
  styles,
  /html\[data-language="en"\] \.tab-button-label\s*\{[\s\S]*?font-size:\s*9px;/
);
assert.doesNotMatch(
  styles,
  /\.mobile-dock-amedas-grid \[data-amedas-metric=/
);
assert.match(panel, /data-amedas-ranking-title="\$\{escapeHtml\(metric\.id\)\}"/);
assert.match(
  styles,
  /html\[data-language="en"\] \.warning-area-row > strong\s*\{[\s\S]*?white-space:\s*nowrap;/
);
assert.match(
  styles,
  /\.warning-modal\[hidden\]\s*\{[\s\S]*?display:\s*grid !important;[\s\S]*?visibility:\s*hidden;[\s\S]*?pointer-events:\s*none;/
);
assert.match(
  styles,
  /\.warning-modal-panel\s*\{[^}]*transform:\s*scale\(1\);[^}]*transition:\s*transform 300ms var\(--modal-open-curve\)/
);
assert.match(
  styles,
  /\.warning-modal\[hidden\] \.warning-modal-panel\s*\{[^}]*opacity:\s*0;[^}]*transform:\s*scale\(\.92\);[^}]*transition:\s*transform 220ms var\(--modal-close-curve\)/
);
assert.match(
  styles,
  /--segmented-track-border:\s*rgba\(207, 232, 255, 0\.2\);[\s\S]*?--segmented-indicator-background:\s*rgba\(151, 174, 199, 0\.14\);[\s\S]*?--segmented-indicator-shadow:\s*none;[\s\S]*?--segmented-indicator-filter:\s*none;[\s\S]*?--segmented-drag-background:\s*rgba\(151, 174, 199, 0\.1\);[\s\S]*?--segmented-drag-shadow:\s*none;[\s\S]*?--segmented-drag-filter:\s*blur\(10px\) saturate\(1\.16\);/
);
assert.match(
  styles,
  /\.mobile-dock-segmented::before\s*\{[\s\S]*?border:\s*1px solid var\(--segmented-indicator-border\);[\s\S]*?background:\s*var\(--segmented-indicator-background\);[\s\S]*?box-shadow:\s*var\(--segmented-indicator-shadow\);/
);
assert.match(
  panel,
  /function setupSegmentedControls[\s\S]*?previewButton[\s\S]*?Math\.abs\(delta\) > 6[\s\S]*?pointerType !== "touch"[\s\S]*?event\.type === "pointerup"[\s\S]*?restoreCommittedButton/,
  "all dock segmented controls must preview, drag and restore like the bottom tab slider"
);
assert.match(
  panel,
  /setupAmedasDailyChartToggle[\s\S]*?renderSliderButton[\s\S]*?committedButton[\s\S]*?previewButton[\s\S]*?Math\.abs\(delta\) > 6[\s\S]*?event\.type === "pointerup"/,
  "AMeDAS chart period control must share the bottom slider gesture semantics"
);
assert.match(
  panel,
  /setupAmedasRankingToggle[\s\S]*?renderRankingSliderButton[\s\S]*?committedButton[\s\S]*?previewButton[\s\S]*?Math\.abs\(delta\) > 6[\s\S]*?event\.type === "pointerup"/,
  "AMeDAS ranking controls must share the bottom slider gesture semantics"
);
assert.match(panel, /root\.addEventListener\("pointercancel", finishDrag\);[\s\S]*?root\.addEventListener\("lostpointercapture", finishDrag\);/);
assert.match(panel, /root\.addEventListener\("pointercancel", finishRankingSliderDrag\);[\s\S]*?root\.addEventListener\("lostpointercapture", finishRankingSliderDrag\);/);
assert.match(
  styles,
  /#main-tabs::after\s*\{[\s\S]*?border:\s*1px solid var\(--tab-lens-border\);[\s\S]*?background:\s*var\(--tab-lens-bg\);[\s\S]*?box-shadow:\s*var\(--tab-lens-shadow\);/
);
assert.match(
  styles,
  /#main-tabs\.is-dragging::after\s*\{[\s\S]*?transition:\s*none;[\s\S]*?background:\s*var\(--segmented-drag-background\);/
);
assert.doesNotMatch(
  styles,
  /#main-tabs\.is-dragging::after\s*\{[^}]*radial-gradient/
);

assert.match(styles, /@media \(min-width: 768px\) and \(max-width: 1366px\)\s*\{\s*:root,\s*html\[data-theme="light"\]\s*\{[^}]*--glass-shell-shadow:\s*none;[^}]*--glass-shadow:\s*none;[^}]*--glass-shadow-soft:\s*none;/);
assert.match(styles, /iPad-sized viewports[\s\S]*?html\[data-theme="light"\]\s*\{[^}]*--glass-shell-shadow:\s*none;/);
assert.match(styles, /\.map-weather-distribution-toggle,\s*\.map-weather-distribution-toggle\.map-earthquake-layer-toggle\s*\{[^}]*align-items:\s*stretch;/);
assert.match(styles, /iPad-sized viewports[\s\S]*?\.map-weather-distribution-toggle\s*\{[^}]*align-items:\s*stretch;[^}]*transform-origin:\s*right bottom;/);
assert.match(styles, /iPad-sized viewports[\s\S]*?\.map-weather-distribution-toggle\.collapsed \.weather-distribution-toggle-choices\s*\{\s*filter:\s*none;/);
assert.doesNotMatch(styles, /bottom:\s*calc\(var\(--shared-map-controls-bottom\) \+ 54px\);\s*\}\s*\.mobile-drawer-open \.map-weather-distribution-toggle/);
assert.match(styles, /Keep the location button below the picker[\s\S]*?\.map-locate-button\s*\{[^}]*right:\s*max\(12px, env\(safe-area-inset-right\)\);[^}]*bottom:\s*var\(--map-control-lower-bottom\);/);
assert.match(styles, /iPad-sized viewports[\s\S]*?#map-area\s*\{[^}]*--mobile-sidebar-visible-height, 48dvh\) \+ 16px\)[^}]*166px/);
assert.match(styles, /html\[data-theme="light"\] #map-utility-actions\s*\{[^}]*background:\s*#edf4fa !important;[^}]*box-shadow:\s*none !important;[^}]*backdrop-filter:\s*none !important;/);

console.log("Responsive layouts: OK");
