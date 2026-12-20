// Manage keyboard focus for the application's modal dialogs, including nested
// dialogs. Individual dialogs retain their own close and Escape behavior.
export function setupDialogFocus(documentRef = document) {
  const stack = [];
  let previousFocus = null;
  const onFocus = event => {
    if (event.relatedTarget) previousFocus = event.relatedTarget;
  };
  const selector = ".warning-modal";
  const panelFor = modal => modal.querySelector('[role="dialog"]');
  const focusable = panel => [...panel.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
  )].filter(element => element.getClientRects().length && !element.matches(":disabled") && !element.closest("[hidden], [inert]"));
  const visible = element => element?.isConnected && element.getClientRects().length
    && !element.closest("[hidden], [inert]");
  const returnTarget = opener => {
    if (visible(opener) && opener !== documentRef.body) return opener;
    for (let parent = opener?.parentElement; parent; parent = parent.parentElement) {
      if (!parent.id) continue;
      const trigger = [...documentRef.querySelectorAll("[aria-controls]")].find(element =>
        element.getAttribute("aria-controls").split(/\s+/u).includes(parent.id) && visible(element));
      if (trigger) return trigger;
    }
    return null;
  };
  const open = modal => {
    const panel = panelFor(modal);
    if (!panel || stack.some(entry => entry.modal === modal)) return;
    const active = documentRef.activeElement;
    const entry = { modal, panel, opener: panel.contains(active) ? previousFocus : active };
    stack.push(entry);
    requestAnimationFrame(() => {
      if (stack.at(-1) !== entry || modal.hidden || panel.contains(documentRef.activeElement)) return;
      const first = focusable(panel)[0];
      if (first) first.focus({ preventScroll: true });
      else { panel.tabIndex = -1; panel.focus({ preventScroll: true }); }
    });
  };
  const close = modal => {
    const index = stack.findIndex(entry => entry.modal === modal);
    if (index < 0) return;
    const [entry] = stack.splice(index, 1);
    if (index !== stack.length) return;
    const top = stack.at(-1);
    const active = documentRef.activeElement;
    if (active && active !== documentRef.body && !entry.panel.contains(active)) return;
    const target = returnTarget(entry.opener);
    if (target && (!top || top.panel.contains(target))) target.focus({ preventScroll: true });
    else if (top) focusable(top.panel)[0]?.focus({ preventScroll: true });
  };
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "attributes" && record.target.matches(selector)) {
        if (record.target.hidden) close(record.target); else open(record.target);
      }
      if (record.type === "childList") for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.matches(selector) && !node.hidden) open(node);
      }
      if (record.type === "childList") for (const node of record.removedNodes) {
        if (node.nodeType === 1 && node.matches(selector)) close(node);
      }
    }
  });
  documentRef.querySelectorAll(`${selector}:not([hidden])`).forEach(open);
  observer.observe(documentRef.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  observer.observe(documentRef.body, { childList: true });
  const onKey = event => {
    if (event.key !== "Tab") return;
    const top = stack.at(-1);
    if (!top || top.modal.hidden) return;
    const elements = focusable(top.panel);
    const first = elements[0], last = elements.at(-1);
    if (!first) { event.preventDefault(); top.panel.focus(); return; }
    const active = documentRef.activeElement;
    if (!top.panel.contains(active) || (event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
      event.preventDefault();
      event.stopPropagation();
      (event.shiftKey ? last : first).focus();
    }
  };
  documentRef.addEventListener("keydown", onKey, true);
  documentRef.addEventListener("focusin", onFocus, true);
  return () => {
    observer.disconnect();
    documentRef.removeEventListener("keydown", onKey, true);
    documentRef.removeEventListener("focusin", onFocus, true);
  };
}
