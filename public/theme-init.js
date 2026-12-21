(() => {
  const root = document.documentElement;
  let stored;
  try {
    stored = localStorage.getItem("meteoscope-theme");
  } catch {
    // Storage may be unavailable. In that case use the system preference.
  }
  const preference = stored === "dark" || stored === "light" ? stored : "system";
  const resolved = preference === "system"
    ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : preference;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const color = themeColor?.dataset[`${resolved}Color`];
  if (color) themeColor.content = color;

  try {
    const appearance = JSON.parse(localStorage.getItem("meteoscope.customization.v1") || "null")?.appearance;
    const surfaceAppearance = appearance?.surfaces;
    root.dataset.surfaceAppearance = ["translucent", "opaque"].includes(surfaceAppearance) ? surfaceAppearance : "default";
    root.dataset.glassEffects = appearance?.glassEffects === false ? "off" : "on";
    if (typeof appearance?.opacity === "number" && Number.isFinite(appearance.opacity)) {
      root.style.setProperty("--ui-custom-surface-alpha", String(Math.round(Math.max(40, Math.min(100, appearance.opacity))) / 100));
    }
    const blur = typeof appearance?.blur === "number" && Number.isFinite(appearance.blur) ? Math.round(Math.max(0, Math.min(24, appearance.blur))) : 12;
    root.style.setProperty("--ui-custom-surface-filter", blur === 0 ? "none" : `blur(${blur}px) saturate(115%)`);
  } catch {
    root.dataset.surfaceAppearance = "default";
    root.dataset.glassEffects = "on";
  }
})();
