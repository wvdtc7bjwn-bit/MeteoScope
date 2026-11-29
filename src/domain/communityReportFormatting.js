export function formatCommunityReportTemperature(value) {
  if (value == null || value === "") return "";
  const temperature = Number(value);
  return Number.isFinite(temperature) ? `${temperature.toFixed(1)}℃` : "";
}

export function isCommunityReportId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(String(value));
}
