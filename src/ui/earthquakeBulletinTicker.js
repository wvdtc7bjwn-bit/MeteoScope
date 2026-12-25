import { formatEarthquakeBulletin } from "../earthquake/bulletinDisplay.js";

export function getEarthquakeTickerMotion(textWidth, viewportWidth) {
  if (viewportWidth <= 0 || textWidth <= viewportWidth) return null;
  return { distance: textWidth, duration: Math.max(6, textWidth / 42) };
}

export function createEarthquakeBulletinTicker() {
  let element = null, observer = null;
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function syncMotion() {
    const viewport = element?.querySelector(".earthquake-bulletin-message");
    const track = viewport?.firstElementChild;
    if (!viewport || !track) return;
    const motion = motionPreference?.matches ? null : getEarthquakeTickerMotion(track.offsetWidth, viewport.clientWidth);
    viewport.classList.toggle("is-scrolling", Boolean(motion));
    viewport.tabIndex = motion ? 0 : -1;
    if (motion) {
      track.dataset.repeatText = track.textContent;
      viewport.style.setProperty("--bulletin-scroll-distance", `${motion.distance}px`);
      viewport.style.setProperty("--bulletin-scroll-duration", `${motion.duration}s`);
      viewport.setAttribute("role", "button");
      const action = viewport.classList.contains("is-paused") ? "スクロールを再開" : "スクロールを一時停止";
      viewport.setAttribute("aria-label", `${action}。 ${track.textContent}`);
    } else {
      delete track.dataset.repeatText;
      viewport.removeAttribute("role");
      viewport.removeAttribute("aria-label");
    }
  }
  function toggleMotion() {
    const viewport = element?.querySelector(".earthquake-bulletin-message");
    if (!viewport?.classList.contains("is-scrolling") || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    const paused = viewport.classList.toggle("is-paused");
    const action = paused ? "スクロールを再開" : "スクロールを一時停止";
    viewport.setAttribute("aria-label", `${action}。 ${viewport.firstElementChild.textContent}`);
  }
  function position() {
    if (!element) return;
    const bottom = Math.max(0, ...["#clock", ".seismic-advisory-labels"].map(selector => {
      const node = document.querySelector(selector);
      return node?.getBoundingClientRect().bottom ?? 0;
    }));
    document.body.style.setProperty("--earthquake-bulletin-top", `${Math.ceil(bottom + 8)}px`);
  }
  function remove() {
    observer?.disconnect(); observer = null;
    window.removeEventListener("resize", position);
    motionPreference?.removeEventListener?.("change", syncMotion);
    element?.remove(); element = null;
    document.body.classList.remove("has-earthquake-bulletin");
    document.body.style.removeProperty("--earthquake-bulletin-top");
  }
  return {
    update(report) {
      if (!report) { remove(); return; }
      const { title, message } = formatEarthquakeBulletin(report);
      if (!element) {
        element = document.createElement("section");
        element.className = "remote-notice-ticker earthquake-bulletin-ticker";
        element.setAttribute("aria-label", "地震情報テロップ");
        element.setAttribute("aria-live", "polite");
        element.innerHTML = '<div class="remote-notice-ticker-header"><span class="remote-notice-ticker-label remote-notice-ticker-label-warning"></span></div><div class="earthquake-bulletin-message"><span></span></div>';
        const viewport = element.querySelector(".earthquake-bulletin-message");
        viewport.addEventListener("click", toggleMotion);
        viewport.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleMotion(); }
        });
        document.body.append(element);
        document.body.classList.add("has-earthquake-bulletin");
        window.addEventListener("resize", position);
        motionPreference?.addEventListener?.("change", syncMotion);
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(() => { position(); syncMotion(); });
          for (const selector of ["#clock", ".seismic-advisory-labels"]) {
            const node = document.querySelector(selector);
            if (node) observer.observe(node);
          }
          observer.observe(viewport);
          observer.observe(viewport.firstElementChild);
        }
      }
      element.querySelector(".remote-notice-ticker-label").textContent = title;
      const track = element.querySelector(".earthquake-bulletin-message > span");
      if (track.textContent !== message) {
        track.textContent = message;
        const viewport = track.parentElement;
        viewport.classList.remove("is-scrolling", "is-paused");
        void track.offsetWidth;
      }
      syncMotion();
      position();
    },
    clear: remove
  };
}
