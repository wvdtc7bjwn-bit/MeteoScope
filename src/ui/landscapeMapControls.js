export function setupLandscapeMapControls() {
  const area = document.getElementById("map-area");
  const toggle = document.getElementById("landscape-map-controls-toggle");
  if (!area || !toggle) return;

  const landscape = window.matchMedia("(orientation: landscape)");
  const controls = [...area.querySelectorAll(".map-community-report-button, .map-locate-button, .map-weather-distribution-toggle, .map-left-controls")];
  const setOpen = (open) => {
    area.classList.toggle("is-landscape-controls-open", open);
    for (const control of controls) control.inert = landscape.matches && !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "地図の操作ボタンを閉じる" : "地図の操作ボタンを表示");
  };

  setOpen(false);
  toggle.addEventListener("click", () => setOpen(!area.classList.contains("is-landscape-controls-open")));
  landscape.addEventListener("change", () => setOpen(false));
  document.addEventListener("pointerdown", (event) => {
    if (!landscape.matches || !area.classList.contains("is-landscape-controls-open")) return;
    if (!event.target.closest(".landscape-map-controls-toggle, .map-left-controls, .map-community-report-button, .map-locate-button, .map-weather-distribution-toggle, .weather-layer-picker")) {
      setOpen(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !landscape.matches || !area.classList.contains("is-landscape-controls-open") || document.body.classList.contains("modal-open")) return;
    const restoreFocus = area.contains(document.activeElement) && document.activeElement?.closest(".map-left-controls, .map-community-report-button, .map-locate-button, .map-weather-distribution-toggle");
    setOpen(false);
    if (restoreFocus) toggle.focus();
  });
}
