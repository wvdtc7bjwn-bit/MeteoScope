export function createMapStartupRecovery({ setTimer, clearTimer, retryMap, canAutoRetry }) {
  let timer = null;
  let attempted = false;

  function cancel() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  function retry() {
    cancel();
    attempted = true;
    retryMap();
  }

  function schedule({ reset = false } = {}) {
    if (timer !== null) return true;
    if (!canAutoRetry() || (attempted && !reset)) return false;
    timer = setTimer(() => {
      timer = null;
      if (canAutoRetry()) retry();
    }, 750);
    return true;
  }

  return { cancel, retry, schedule };
}

export function getStartupPhotoDelay(mode, shownAt, now) {
  if (mode !== "minimum3s") return 0;
  return Math.max(0, Math.ceil(3000 - Math.max(0, now - shownAt)));
}
