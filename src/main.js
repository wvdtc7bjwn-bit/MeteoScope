import { createWeatherApp } from "./app.js";
import { setupRuntimeDiagnostics } from "./runtimeDiagnostics.js";
import { setupSegmentedPressFeedback } from "./ui/segmentedPress.js";
import { setupGlassControlInteractions } from "./ui/glassControlInteractions.js";
import { setupGlisseModals } from "./ui/glisseModals.js";

setupRuntimeDiagnostics();
setupSegmentedPressFeedback();
setupGlassControlInteractions();
setupGlisseModals();
registerAppServiceWorker(import.meta.env.BASE_URL);
setupConnectionStatus();
const app = createWeatherApp();
app.start();

function registerAppServiceWorker(baseUrl) {
  if (baseUrl !== "/") return;
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  // Keep the current document alive when a worker activates (including resume).
  // New navigations load the latest HTML; hashed assets keep this session valid.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update().catch((error) => {
        console.warn("[MeteoScope] service worker update failed", error);
      }))
      .catch((error) => {
        console.warn("[MeteoScope] service worker registration failed", error);
      });
  }, { once: true });
}

function setupConnectionStatus() {
  const element = document.getElementById("connection-status");
  if (!element) return;
  let staleSource = "";
  const update = () => {
    const offline = navigator.onLine === false;
    element.hidden = !offline && !staleSource;
    if (offline) {
      element.textContent = "オフライン · 情報が最新でない場合があります";
    } else if (staleSource) {
      element.textContent = "更新が遅れています · 前回のデータを表示中";
    } else {
      element.textContent = "";
    }
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  window.addEventListener("meteoscope-data-stale", (event) => {
    staleSource = String(event.detail?.source || "配信元");
    update();
  });
  window.addEventListener("meteoscope-data-recovered", (event) => {
    if (!staleSource || staleSource === String(event.detail?.source || "")) staleSource = "";
    update();
  });
  update();
}
