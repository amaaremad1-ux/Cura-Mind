/**
 * Hematology engine — lineage map, CBC analysis, morphology hints, differentials.
 *
 * Deterministic teaching logic over entered (or demo-default) CBC values.
 * Reference bands below are DISPLAY bands for this prototype, not clinical
 * decision limits. Nothing here is a diagnosis; morphology views are schematic
 * cell illustrations, not microscopy.
 */

export const CBC_DEMO_BANDS = {
  wbc: { label: 'WBC', unit: '10³/µL', lo: 4.0, hi: 11.0 },
  hb: { label: 'Hemoglobin', unit: 'g/dL', lo: 12.0, hi: 16.0 },
  plt: { label: 'Platelets', unit: '10³/µL', lo: 150, hi: 400 },
  mcv: { label: 'MCV', unit: 'fL', lo: 80, hi: 100 },
  neutPct: { label: 'Neutrophils', unit: '%', lo: 40, hi: 70 },
  lymphPct: { label: 'Lymphocytes', unit: '%', lo: 20, hi: 40 },
};

export const HEMAT_LINEAGE = {
  nodes: [
    { id: 'hsc', label: 'HSC', sub: 'Pluripotent stem cell', x: 50, y: 6, parent: null },
    { id: 'mye', label: 'Myeloid progenitor', sub: 'CFU-GEMM', x: 26, y: 26, parent: 'hsc' },
    { id: 'lym', label: 'Lymphoid progenitor', sub: 'CLP', x: 74, y: 26, parent: 'hsc' },
    { id: 'ery', label: 'Erythroid', sub: '→ RBC', x: 8, y: 52, parent: 'mye' },
    { id: 'meg', label: 'Megakaryocyte', sub: '→ Platelets', x: 27, y: 52, parent: 'mye' },
    { id: 'gra', label: 'Granulocyte', sub: '→ Neut/Eos/Baso', x: 46, y: 52, parent: 'mye' },
    { id: 'mon', label: 'Monocyte', sub: '→ Macrophage', x: 62, y: 52, parent: 'mye' },
    { id: 'bly', label: 'B cell', sub: '→ Plasma cell', x: 74, y: 52, parent: 'lym' },
    { id: 'tly', label: 'T / NK cell', sub: 'Cellular immunity', x: 90, y: 52, parent: 'lym' },
    { id: 'rbc', label: 'RBC', sub: 'O₂ carriage', x: 8, y: 78, parent: 'ery' },
    { id: 'plt', label: 'Platelets', sub: 'Hemostasis', x: 27, y: 78, parent: 'meg' },
    { id: 'neu', label: 'Neutrophil', sub: 'Acute response', x: 46, y: 78, parent: 'gra' },
    { id: 'mac', label: 'Macrophage', sub: 'Phagocytosis', x: 62, y: 78, parent: 'mon' },
    { id: 'pla', label: 'Plasma cell', sub: 'Antibodies', x: 74, y: 78, parent: 'bly' },
    { id: 'nk', label: 'NK cell', sub: 'Surveillance', x: 90, y: 78, parent: 'tly' },
  ],
};

export const WBC_DIFF_KEYS = ['Neutrophils', 'Lymphocytes', 'Monocytes', 'Eosinophils', 'Basophils'];

function bandOf(value, { lo, hi }) {
  if (!Number.isFinite(value)) return 'missing';
  if (value < lo) return 'low';
  if (value > hi) return 'high';
  return 'normal';
}

/** Classic teaching flags: leukocytosis, anemia pattern, thrombocytopenia, etc. */
export function analyzeCbc({ wbc, hb, plt, mcv, neutPct, lymphPct } = {}) {
  const v = { wbc, hb, plt, mcv, neutPct, lymphPct };
  const flags = Object.entries(CBC_DEMO_BANDS).map(([key, band]) => ({
    key, ...band, value: v[key] ?? null, band: bandOf(v[key], band),
  }));
  const notes = [];
  const get = (k) => flags.find((f) => f.key === k)?.band;
  if (get('wbc') === 'high') notes.push('Leukocytosis-pattern: WBC above the demo display band — often re-checked with a differential.');
  if (get('wbc') === 'low') notes.push('Leukopenia-pattern: WBC below the demo display band.');
  if (get('hb') === 'low') {
    if (get('mcv') === 'low') notes.push('Microcytic anemia pattern (low Hb + low MCV) — teaching correlate: iron studies in a real workup.');
    else if (get('mcv') === 'high') notes.push('Macrocytic anemia pattern (low Hb + high MCV) — teaching correlate: B12 / folate in a real workup.');
    else notes.push('Normocytic anemia pattern (low Hb, MCV in band) — teaching correlate: chronic-disease / renal review.');
  }
  if (get('plt') === 'low') notes.push('Thrombocytopenia-pattern: platelets below the demo display band.');
  if (get('plt') === 'high') notes.push('Thrombocytosis-pattern: platelets above the demo display band.');
  if (get('neutPct') === 'high' && get('lymphPct') === 'low') notes.push('Neutrophil-predominant differential — teaching correlate: acute bacterial-response pattern.');
  if (get('lymphPct') === 'high' && get('neutPct') === 'low') notes.push('Lymphocyte-predominant differential — teaching correlate: viral-response pattern.');
  if (!notes.length) notes.push('All entered values sit inside the demo display bands.');
  const abnormal = flags.filter((f) => f.band === 'low' || f.band === 'high').length;
  return {
    flags,
    notes,
    summaryTone: abnormal === 0 ? 'good' : abnormal <= 2 ? 'warn' : 'bad',
    abnormalCount: abnormal,
    method: 'Rule-based teaching flags against prototype display bands (not clinical cutoffs). Schematic only — requires laboratory confirmation.',
  };
}

/** Schematic morphology hints consumed by the canvas cell painter. */
export function morphologyFor(kind, band) {
  const base = {
    rbc: { size: 1.0, pallor: 0.35, shape: 'biconcave disc', note: 'Discoid RBC with central pallor (schematic).' },
    wbc: { size: 1.0, granules: 'neutral', shape: 'round, lobed nucleus', note: 'Leukocyte with lobed nucleus (schematic).' },
    plt: { size: 1.0, shape: 'small discoid fragment', note: 'Platelet fragment (schematic).' },
  }[kind] ?? { size: 1, shape: 'round', note: 'Schematic cell.' };
  if (kind === 'rbc' && band === 'low') return { ...base, size: 0.82, pallor: 0.55, note: 'Microcytic-hypochromic hint: smaller, paler discs (schematic).' };
  if (kind === 'rbc' && band === 'high') return { ...base, size: 1.22, pallor: 0.2, note: 'Macrocytic hint: larger discs (schematic).' };
  if (kind === 'wbc' && band !== 'normal') return { ...base, size: 1.12, note: 'Reactive hint: slightly enlarged leukocyte (schematic).' };
  if (kind === 'plt' && band === 'low') return { ...base, size: 0.9, note: 'Sparse fragments on the smear view (schematic).' };
  return base;
}
