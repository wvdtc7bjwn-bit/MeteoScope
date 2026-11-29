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
