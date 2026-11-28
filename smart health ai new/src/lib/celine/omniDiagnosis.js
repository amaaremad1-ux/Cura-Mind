/**
 * Celine OS Omni-Diagnostic engine (teaching classifier).
 * Rule-based etiology buckets with attributed drivers. Prototype only.
 */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Coerce a lab/field value to a finite number, or null when absent. */
const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
export function omniTone(risk) {
  if (!Number.isFinite(risk)) return 'neutral';
  if (risk >= 50) return 'bad';
  if (risk >= 25) return 'warn';
  return 'good';
}
export const OMNI_CATEGORIES = [
  { id: 'genetic', label: 'Genetic / Hereditary', hint: 'Variant expressivity - SNP markers' },
  { id: 'onco', label: 'Oncological / Cancer', hint: 'Somatic patterns - staging signals' },
  { id: 'infectious', label: 'Infectious / Viral / Bacterial', hint: 'Viral proxies - CRP / IL-6 cascades' },
  { id: 'metabolic', label: 'Metabolic / Chronic Degenerative', hint: 'Glycemic - hemodynamic - renal axes' },
];
const RULES = [
  { keys: ['fever', 'chills', 'rigor'], cat: 'infectious', delta: 12, label: 'Febrile keyword in dictation' },
  { keys: ['cough', 'sputum', 'sore throat'], cat: 'infectious', delta: 8, label: 'Respiratory-infection keyword' },
  { keys: ['weight loss', 'night sweat', 'lump', 'bleeding'], cat: 'onco', delta: 12, label: 'Red-flag keyword (mass/loss/bleed)' },
  { keys: ['fatigue', 'tired'], cat: 'metabolic', delta: 6, label: 'Fatigue keyword (chronic-load correlate)' },
  { keys: ['chest pain', 'chest discomfort', 'shortness of breath', 'breathless'], cat: 'metabolic', delta: 8, label: 'Cardiopulmonary keyword' },
  { keys: ['family history', 'inherited', 'runs in family'], cat: 'genetic', delta: 10, label: 'Hereditary keyword in history' },
  { keys: ['thirst', 'polyuria', 'frequent urination'], cat: 'metabolic', delta: 9, label: 'Glycemic keyword (thirst/polyuria)' },
  { keys: ['rash', 'diarrhea', 'vomit'], cat: 'infectious', delta: 6, label: 'Systemic-infection keyword' },
];
export function classifyOmniDiagnosis(input = {}) {
  const buckets = { genetic: 6, onco: 5, infectious: 5, metabolic: 6 };
  const drivers = { genetic: [], infectious: [], onco: [], metabolic: [] };
  const push = (cat, label, delta, why) => {
    buckets[cat] = clamp(buckets[cat] + delta, 0, 98);
    drivers[cat].push({ label, delta: '+' + delta, why });
  };
  const text = String(input.symptoms ?? '').toLowerCase();
  if (text.trim()) {
    let hits = 0;
    RULES.forEach((r) => {
      if (r.keys.some((k) => text.includes(k))) {
        push(r.cat, r.label, r.delta, 'Matched keyword in dictation/symptom text. Teaching weight, not a finding.');
        hits += 1;
      }
    });
    if (!hits) push('metabolic', 'Non-specific symptom narrative', 3, 'No teaching keyword - small prior only.');
  }
  const crp = num(input.crp); const il6 = num(input.il6); const wbc = num(input.wbc);
  if (crp != null) {
    if (crp > 50) push('infectious', 'CRP ' + crp + ' mg/L - high cascade band', 25, 'CRP > 50 teaching band: strong inflammatory correlate.');
    else if (crp > 10) push('infectious', 'CRP ' + crp + ' mg/L - raised band', 12, 'CRP > 10 teaching band: active response correlate.');
  }
  if (il6 != null) {
    if (il6 > 40) push('infectious', 'IL-6 ' + il6 + ' pg/mL - cytokine band', 20, 'IL-6 > 40 teaching band: amplification correlate.');
    else if (il6 > 7) push('infectious', 'IL-6 ' + il6 + ' pg/mL - raised band', 10, 'IL-6 > 7 teaching band: early cascade correlate.');
  }
  if (wbc != null) {
    if (wbc > 11) push('infectious', 'WBC ' + wbc + ' - leukocytosis pattern', 12, 'Matches hematology teaching flag for acute response.');
    else if (wbc < 4) push('infectious', 'WBC ' + wbc + ' - leukopenia pattern', 8, 'Low-WBC teaching band: depleted-reserve correlate.');
  }
  const variants = Array.isArray(input.variants) ? input.variants : [];
  variants.forEach((v) => {
    const tag = ((v.gene ?? '?') + ' ' + (v.rs ?? '')).trim();
    push('genetic', tag + ' - SNP teaching link', 9, (v.note ?? 'Illustrative position - not a sequenced call.') + ' Expressivity simulated.');
    if (String(v.link).toLowerCase() === 'renal') push('metabolic', tag + ' - renal-axis cross-talk', 5, 'Renal-linked variant also loads the metabolic axis (teaching cross-talk).');
  });
  if (input.familyHistory) push('genetic', 'Declared family history', 15, 'Self-declared hereditary burden - teaching prior, not pedigree analysis.');
  const hb = num(input.hb); const age = num(input.age);
  if (age != null && age >= 60) push('onco', 'Age ' + age + ' - demographic prior', 8, 'Age-band teaching prior for somatic-mutation load.');
  else if (age != null && age >= 45) push('onco', 'Age ' + age + ' - demographic prior', 4, 'Mild age-band teaching prior.');
  if (input.smoker) push('onco', 'Smoking exposure flag', 14, 'Tobacco exposure is the strongest teaching driver in this bucket.');
  if (hb != null && hb < 12) push('onco', 'Hb ' + hb + ' g/dL - anemia pattern', 8, 'Unexplained-anemia teaching correlate; needs lab confirmation.');
  if (wbc != null && wbc > 15) push('onco', 'WBC ' + wbc + ' - marked leukocytosis', 8, 'Marked leukocytosis teaching correlate for marrow review.');
  if (/weight loss|night sweat|lump/.test(text)) push('onco', 'Constitutional red-flag cluster', 6, 'Second red-flag keyword compounds the teaching prior.');
  const hba1c = num(input.hba1c); const sbp = num(input.sbp); const egfr = num(input.egfr);
  if (hba1c != null) {
    if (hba1c >= 8.5) push('metabolic', 'HbA1c ' + hba1c + '% - severe hyperglycemia', 26, 'Mirrors the XAI glycemic band (>=8.5%).');
    else if (hba1c >= 6.5) push('metabolic', 'HbA1c ' + hba1c + '% - diabetes range', 16, 'Mirrors the XAI glycemic band (6.5%+).');
    else if (hba1c >= 5.7) push('metabolic', 'HbA1c ' + hba1c + '% - prediabetes range', 7, 'Mirrors the XAI glycemic band (5.7-6.4%).');
  }
  if (sbp != null) {
    if (sbp >= 160) push('metabolic', 'SBP ' + sbp + ' mmHg - stage-2 band', 18, 'Mirrors the XAI hemodynamic band (>=160).');
    else if (sbp >= 140) push('metabolic', 'SBP ' + sbp + ' mmHg - stage-1 band', 10, 'Mirrors the XAI hemodynamic band (140-159).');
  }
  if (egfr != null) {
    if (egfr < 45) push('metabolic', 'eGFR ' + egfr + ' - stage 3b/4 CKD band', 15, 'Mirrors the XAI renal band (<45).');
    else if (egfr < 60) push('metabolic', 'eGFR ' + egfr + ' - declining band', 7, 'Mirrors the XAI renal band (45-59).');
  }
  const categories = OMNI_CATEGORIES.map((c) => {
    const risk = clamp(Math.round(buckets[c.id]), 1, 97);
    return { ...c, risk, tone: omniTone(risk), drivers: drivers[c.id] };
  });
  const sorted = [...categories].sort((a, b) => b.risk - a.risk);
  const mean = categories.reduce((s, c) => s + c.risk, 0) / categories.length;
  const score = clamp(Math.round(sorted[0].risk * 0.55 + mean * 0.45), 1, 98);
  const explanations = sorted.flatMap((c) => c.drivers.map((d) => ({ category: c.label, ...d })))
    .sort((a, b) => parseInt(b.delta, 10) - parseInt(a.delta, 10)).slice(0, 8);
  return {
    categories, top: sorted[0],
    composite: { score, tone: omniTone(score), label: score >= 50 ? 'High severity - senior review' : score >= 25 ? 'Moderate severity - workup advised' : 'Low severity - routine tracking' },
    explanations,
    method: 'Deterministic teaching arithmetic over symptoms, labs and markers. Display bands only - prototype, not a diagnosis.',
  };
}
export const OMNI_METHOD = 'Omni-Diagnostic teaching classifier: rule-based etiology buckets with attributed drivers (prototype).';

