(() => {
  // Match each photo to the screen shape so the subject survives cover cropping.
  const photos = Object.fromEntries(Array.from({ length: 65 }, (_, index) =>
    [index + 1, `startup-photos/photo-${String(index + 1).padStart(3, "0")}.webp`]));
  // Set the name shown for every startup photo.
  const defaultPhotoCredit = "Sakura Matsumoto";
  const landscapeIds = new Set([2, 3, 9, 10, 11, 12, 13, 15, 22, 23, 28, 29, 33, 36, 38, 40, 44, 46, 50, 55, 56, 57, 58, 60, 62, 65]);
  const allIds = Object.keys(photos).map(Number);
  const pools = {
    portrait: allIds.filter((index) => !landscapeIds.has(index)),
    landscape: [...landscapeIds]
  };
  // Classify only subjects with a clear seasonal cue. Untagged skies and views work year-round.
  const seasonalIds = {
    spring: new Set([4, 20, 23, 24, 27, 30, 37, 39, 41, 43, 44, 47, 49, 53, 54, 57, 62, 63, 64]),
    summer: new Set([34, 38, 40]),
    autumn: new Set([5, 8, 14, 18, 25, 45, 50, 55]),
    winter: new Set([2, 22, 60])
  };
  if (document.documentElement.dataset?.startupPhotoCatalog === "true") {
    window.MeteoScopeStartupPhotoSeasons = seasonalIds;
    window.MeteoScopeStartupPhotoCredit = defaultPhotoCredit;
    return;
  }
  const taggedIds = new Set(Object.values(seasonalIds).flatMap((ids) => [...ids]));
  const seasonByMonth = ["winter", "winter", "spring", "spring", "spring", "summer",
    "summer", "summer", "autumn", "autumn", "autumn", "winter"];
  const currentSeason = () => {
    let month = new Date().getMonth() + 1;
    try {
      month = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", month: "numeric" }).format(new Date()));
    } catch { /* Use the device month if Japanese time is unavailable. */ }
    return seasonByMonth[month - 1];
  };
  const focalPositions = {
    portrait: { 5: "72% center", 25: "62% center", 53: "68% center", 61: "35% center" },
    landscape: { 2: "center 42%", 9: "center 60%", 10: "center 40%", 12: "center 65%",
      13: "center 40%", 23: "center 38%", 29: "center 60%", 33: "center 62%",
      38: "center 62%", 56: "center 60%", 58: "center 60%", 60: "center 62%", 62: "center 40%" }
  };
  const photoMode = (() => {
    try {
      return JSON.parse(localStorage.getItem("meteoscope.customization.v1"))?.startup?.photoMode === "seasonal"
        ? "seasonal" : "random";
    } catch { return "random"; }
  })();

  const choose = (orientation, season) => {
    const storageKey = `meteoscope-startup-photo-order-v4-${orientation}-${photoMode}-${photoMode === "seasonal" ? season : "all"}`;
    const seasonal = seasonalIds[season];
    const eligible = photoMode === "seasonal"
      ? allIds.filter((id) => !taggedIds.has(id) || seasonal.has(id)) : allIds;
    const available = new Set(eligible);
    let order;
    try {
      order = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (!Array.isArray(order) || order.length > available.size || order.some((index) => !available.has(index))
        || new Set(order).size !== order.length) order = [];
    } catch {
      order = [];
    }
    if (!order.length) {
      const remaining = [...eligible];
      const selectionOrder = [];
      while (remaining.length) {
        const weights = remaining.map((id) => (pools[orientation].includes(id) ? 2 : 1)
          * (photoMode === "seasonal" && seasonal.has(id) ? 2 : 1));
        let ticket = Math.random() * weights.reduce((total, weight) => total + weight, 0);
        let index = 0;
        while (index < weights.length - 1 && (ticket -= weights[index]) >= 0) index += 1;
        selectionOrder.push(remaining.splice(index, 1)[0]);
      }
      order = selectionOrder.reverse();
    }
    const selected = order.pop();
    try { localStorage.setItem(storageKey, JSON.stringify(order)); } catch { /* Storage may be unavailable. */ }
    return selected;
  };
  const base = document.currentScript?.src || new URL("startup-photos.js", location.href).href;
  const media = window.matchMedia("(orientation: landscape)");
  const selectedByOrientation = {};
  const preload = document.createElement("link");
  preload.rel = "preload";
  preload.as = "image";
  preload.fetchPriority = "high";
  const setCredit = () => {
    const credit = document.getElementById?.("app-startup-photo-credit");
    if (!credit) return;
    const name = defaultPhotoCredit.trim();
    credit.textContent = name;
    credit.hidden = !name;
  };
  const show = () => {
    const loader = document.getElementById?.("app-startup-loader");
    if (loader?.hidden) {
      media.removeEventListener("change", show);
      return;
    }
    if (loader && !Number.isFinite(window.MeteoScopeStartupPhotoShownAt)) {
      window.MeteoScopeStartupPhotoShownAt = performance.now();
    }
    const orientation = media.matches ? "landscape" : "portrait";
    const selected = selectedByOrientation[orientation] ??= choose(orientation, currentSeason());
    const url = new URL(photos[selected], base).href;
    document.documentElement.style.setProperty("--startup-photo", `url("${url}")`);
    document.documentElement.style.setProperty("--startup-photo-position",
      focalPositions[orientation][selected] || (orientation === "landscape" ? "center 55%" : "center center"));
    setCredit();
    preload.href = url;
    if (!preload.isConnected) document.head.append(preload);
  };
  show();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show, { once: true });
  media.addEventListener("change", show);
})();
