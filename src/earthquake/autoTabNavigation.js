const STORAGE_KEY = "meteoscope.earthquakeAutoTab.v1";
const MAX_EVENT_AGE_MS = 15 * 60 * 1000;

// Remember events even while disabled so enabling the setting never replays them.
export function createEarthquakeAutoTab({ storage, isSameEvent, now = Date.now } = {}) {
  if (!storage) { try { storage = globalThis.localStorage; } catch {} }
  let enabled = true;
  try { enabled = storage?.getItem(STORAGE_KEY) !== "false"; } catch {}
  const seen = [];
  return {
    get enabled() { return enabled; },
    setEnabled(value) {
      enabled = Boolean(value);
      try { storage?.setItem(STORAGE_KEY, String(enabled)); } catch {}
    },
    accept(event, { isEew = false } = {}) {
      if (!event || event.isCancel || event.isTraining || event.isAssumption || event.isTest) return false;
      const time = Date.parse(isEew ? event.announcedTime : event.eventTimeRaw || event.reportTimeRaw);
      const age = now() - time;
      if (!Number.isFinite(age) || age < -60_000 || age > MAX_EVENT_AGE_MS) return false;
      const id = String(event.jmaEventId || event.eventId || event.id || "");
      const same = seen.some((entry) => (id && entry.id === id)
        || (!isEew && !entry.isEew && isSameEvent?.(entry.event, event)));
      if (same) return false;
      seen.push({ id, event, isEew });
      if (seen.length > 100) seen.shift();
      return enabled;
    }
  };
}
