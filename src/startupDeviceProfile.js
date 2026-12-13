/**
 * Detect devices where non-visible startup work is more likely to compete
 * with the initial map render. Unknown browser capabilities keep the default
 * startup behavior.
 */
export function isConstrainedStartupDevice(capabilities = globalThis.navigator) {
  const memoryGb = Number(capabilities?.deviceMemory);
  const logicalProcessors = Number(capabilities?.hardwareConcurrency);
  const connection = capabilities?.connection;

  if (connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType)) return true;
  if (Number.isFinite(memoryGb) && memoryGb > 0 && memoryGb <= 4) return true;
  if (Number.isFinite(logicalProcessors) && logicalProcessors > 0 && logicalProcessors <= 2) return true;
  return false;
}
