import index from "./jshisActiveFaultIndex.json" with { type: "json" };

export const JSHIS_ACTIVE_FAULT_MODELS = Object.entries(index.models).map(([id, name]) => ({ id, name }));
const modelsById = new Map(JSHIS_ACTIVE_FAULT_MODELS.map(model => [model.id, model]));

export function getJshisFaultModelSelection(id) {
  const model = modelsById.get(id);
  return model ? { models: [model], reference: false } : null;
}

export function getJmaFaultModelSelection(featureId) {
  const cases = index.mapCases[featureId];
  const reference = index.referenceCases[featureId];
  const ids = cases ?? reference;
  if (!Array.isArray(ids)) return null;
  return { models: ids.map(id => modelsById.get(id)), reference: Boolean(reference) };
}
