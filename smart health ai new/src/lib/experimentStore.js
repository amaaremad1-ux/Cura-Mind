/**
 * Research experiment persistence.
 *
 * This store does not generate or estimate model metrics. Metrics must come
 * from the real Model Evaluation Laboratory or a reproducible pipeline artifact.
 */

const KEY = 'sha_experiments_v1';

export function simulateMetrics() {
  return {
    status: 'unavailable',
    simulated: false,
    reason: 'Synthetic experiment metrics are disabled. Use real labeled predictions or a reproducible pipeline artifact.',
  };
}

export function compareModels() {
  return [];
}

// ---------- Saved experiment persistence ----------

export function listExperiments() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveExperiment(entry) {
  const all = listExperiments();
  const record = {
    id: 'exp-' + Date.now(),
    savedAt: new Date().toISOString(),
    ...entry,
  };
  all.unshift(record);
  try { localStorage.setItem(KEY, JSON.stringify(all.slice(0, 25))); } catch { /* storage unavailable */ }
  return record;
}

export function deleteExperiment(id) {
  const all = listExperiments().filter((e) => e.id !== id);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
  return all;
}

export function clearExperiments() {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
