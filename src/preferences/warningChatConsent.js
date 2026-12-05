export const WARNING_CHAT_CONSENT_STORAGE_KEY = "meteoscope-warning-chat-consent-v1";

export function loadWarningChatConsent(storage) {
  try {
    return (storage ?? globalThis.localStorage)?.getItem(WARNING_CHAT_CONSENT_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function saveWarningChatConsent(accepted, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (accepted) target?.setItem(WARNING_CHAT_CONSENT_STORAGE_KEY, "true");
    else target?.removeItem(WARNING_CHAT_CONSENT_STORAGE_KEY);
  } catch {
    // Keep the current choice in the form when browser storage is unavailable.
  }
}
