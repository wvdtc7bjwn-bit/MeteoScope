(() => {
  // Match each photo to the screen shape so the subject survives cover cropping.
  const photos = Object.fromEntries(Array.from({ length: 65 }, (_, index) =>
    [index + 1, `startup-photos/photo-${String(index + 1).padStart(3, "0")}.webp`]).filter(([id]) => id !== 43));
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
    spring: new Set([4, 20, 23, 24, 27, 30, 37, 39, 41, 44, 47, 49, 53, 54, 57, 62, 63, 64]),
    summer: new Set([34, 38, 40]),
    autumn: new Set([5, 8, 14, 18, 25, 45, 50, 55]),
    winter: new Set([2, 22, 60])
  };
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
  const photoCrops = {
    "1": {"landscape": {"x": 49.228231672621966,"y": 91.65319721035465,"zoom": 1},"portrait": {"x": 37.40739610460069,"y": 49.259253607855904,"zoom": 1}},
    "2": {"portrait": {"x": 0,"y": 41.111111111111114,"zoom": 1}},
    "4": {"portrait": {"x": 100,"y": 30.555555555555557,"zoom": 1.15}},
    "6": {"landscape": {"x": 39.63616015934011,"y": 43.63162454635244,"zoom": 1},"portrait": {"x": 20,"y": 45.37037319607205,"zoom": 1}},
    "8": {"landscape": {"x": 51.43329989858542,"y": 0,"zoom": 1}},
    "9": {"landscape": {"x": 48.56671019543127,"y": 92.43721072790333,"zoom": 1},"portrait": {"x": 93.33333333333333,"y": 53.14815097384983,"zoom": 1}},
    "10": {"landscape": {"x": 47,"y": 100,"zoom": 1},"portrait": {"x": 27.777743869357636,"y": 87.22222222222223,"zoom": 1}},
    "11": {"landscape": {"x": 54.5203933961309,"y": 48.13978302439361,"zoom": 1},"portrait": {"x": 52.22222222222222,"y": 49.62963528103299,"zoom": 1}},
    "14": {"landscape": {"x": 44.92834207088241,"y": 65.97635972241363,"zoom": 1}},
    "18": {"landscape": {"x": 39.52591330915278,"y": 65.78034737056689,"zoom": 1},"portrait": {"x": 33.333333333333336,"y": 61.48148430718316,"zoom": 1}},
    "19": {"landscape": {"x": 54.079385807348224,"y": 79.89280602547316,"zoom": 1}},
    "20": {"portrait": {"x": 61.851840549045136,"y": 5.370373196072045,"zoom": 1.25},"landscape": {"x": 59.040796886278486,"y": 34.81133788703601,"zoom": 1}},
    "21": {"landscape": {"x": 52.094821375776114,"y": 79.89280602547316,"zoom": 1}},
    "22": {"portrait": {"x": 46.666666666666664,"y": 48.70370652940538,"zoom": 1}},
    "26": {"landscape": {"x": 50.55127462700337,"y": 67.15238897119625,"zoom": 1},"portrait": {"x": 50,"y": 49.62962680392795,"zoom": 1.25}},
    "27": {"landscape": {"x": 25.19294460534868,"y": 33.6353086382534,"zoom": 1}},
    "28": {"portrait": {"x": 15.555555555555562,"y": 44.814809163411454,"zoom": 1}},
    "29": {"portrait": {"x": 45.18517388237847,"y": 45.37037319607205,"zoom": 1}},
    "31": {"landscape": {"x": 49.88975314981267,"y": 100,"zoom": 1}},
    "32": {"landscape": {"x": 49.117974728417956,"y": 63.82028665931642,"zoom": 1}},
    "35": {"landscape": {"x": 24.862183866753327,"y": 49.903840356256886,"zoom": 1},"portrait": {"x": 30,"y": 51.666666666666664,"zoom": 1}},
    "36": {"landscape": {"x": 46.03087113685579,"y": 0,"zoom": 1},"portrait": {"x": 39.25927056206597,"y": 26.296293470594616,"zoom": 1}},
    "37": {"landscape": {"x": 48.897470934026614,"y": 69.50448335859978,"zoom": 1}},
    "38": {"portrait": {"x": 86.29628499348959,"y": 43.70370652940538,"zoom": 1.1}},
    "39": {"landscape": {"x": 57.16647930489371,"y": 42.455586325110254,"zoom": 1},"portrait": {"x": 80,"y": 17.59258694118924,"zoom": 1}},
    "40": {"landscape": {"x": 48.23592926880256,"y": 85.29952223447262,"zoom": 1}},
    "41": {"landscape": {"x": 46.69239261404649,"y": 58.13609893249265,"zoom": 1}},
    "42": {"landscape": {"x": 45.14884586527375,"y": 43.43562116696526,"zoom": 1}},
    "45": {"landscape": {"x": 74.03528202026496,"y": 53.82396177875781,"zoom": 1},"portrait": {"x": 100,"y": 48.333333333333336,"zoom": 1}},
    "46": {"landscape": {"x": 48.897460840009934,"y": 94.59329276346013,"zoom": 1}},
    "47": {"landscape": {"x": 97.24365714703318,"y": 64.7188533627343,"zoom": 1},"portrait": {"x": 82.59256998697916,"y": 77.22222222222223,"zoom": 1.1}},
    "48": {"landscape": {"x": 45.03858892106973,"y": 81.06884424671536,"zoom": 1}},
    "49": {"landscape": {"x": 28.059534308502823,"y": 60.09616861620268,"zoom": 1},"portrait": {"x": 37.03704833984375,"y": 82.40741305881076,"zoom": 1.05}},
    "50": {"portrait": {"x": 35.55555555555556,"y": 47.037039862738716,"zoom": 1}},
    "51": {"landscape": {"x": 100,"y": 20.617411093692574,"zoom": 1}},
    "52": {"landscape": {"x": 44.70782818247438,"y": 92.82923543159683,"zoom": 1},"portrait": {"x": 0,"y": 50.185182359483505,"zoom": 1}},
    "53": {"landscape": {"x": 33.1312023316371,"y": 51.86390106750735,"zoom": 1},"portrait": {"x": 44.44444444444444,"y": 42.22222222222222,"zoom": 1}},
    "54": {"landscape": {"x": 58.59977920347912,"y": 21.286898342750824,"zoom": 1},"portrait": {"x": 0,"y": 21.85185750325521,"zoom": 1.15}},
    "55": {"landscape": {"x": 83.07607385953509,"y": 100,"zoom": 1},"portrait": {"x": 66.29628499348959,"y": 56.296301947699654,"zoom": 1}},
    "57": {"portrait": {"x": 18.888888888888886,"y": 3.518515692816841,"zoom": 1}},
    "59": {"landscape": {"x": 54.189632657535554,"y": 36.57540419135887,"zoom": 1},"portrait": {"x": 100,"y": 32.77777777777778,"zoom": 1}},
    "60": {"portrait": {"x": 94.44444444444444,"y": 40,"zoom": 1}},
    "61": {"landscape": {"x": 54.410146545943576,"y": 44.02364027758637,"zoom": 1},"portrait": {"x": 50,"y": 50,"zoom": 1.3}},
    "63": {"landscape": {"x": 72.16096948588851,"y": 45.00367511944138,"zoom": 1}},
    "64": {"landscape": {"x": 49.228221578605286,"y": 20.89489158397648,"zoom": 1},"portrait": {"x": 38.888888888888886,"y": 37.962960137261284,"zoom": 1.1}},
    "65": {"landscape": {"x": 38.64387794355406,"y": 57.35207644248438,"zoom": 1},"portrait": {"x": 39.62965223524306,"y": 49.814817640516495,"zoom": 1}},
  };
  const getCrop = (orientation, id) => photoCrops[id]?.[orientation] || null;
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
  let resizePhoto = () => {};
  window.addEventListener?.("resize", () => resizePhoto());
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
    const crop = getCrop(orientation, selected);
    document.documentElement.style.setProperty("--startup-photo-position", crop ? `${crop.x}% ${crop.y}%` :
      focalPositions[orientation][selected] || (orientation === "landscape" ? "center 55%" : "center center"));
    const applySize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const ratio = preloadRatio;
      if (!crop || !ratio || !w || !h) {
        document.documentElement.style.setProperty("--startup-photo-size", "cover");
        return;
      }
      const width = Math.max(w, h * ratio) * crop.zoom;
      document.documentElement.style.setProperty("--startup-photo-size", `${width}px auto`);
    };
    let preloadRatio = 0;
    if (crop && typeof Image !== "undefined") {
      const image = new Image();
      image.onload = () => { preloadRatio = image.naturalWidth / image.naturalHeight; applySize(); };
      image.src = url;
    }
    resizePhoto = applySize;
    applySize();
    setCredit();
    preload.href = url;
    if (!preload.isConnected) document.head.append(preload);
  };
  show();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show, { once: true });
  media.addEventListener("change", show);
})();
