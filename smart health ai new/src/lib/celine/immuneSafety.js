/**
 * Immune profile + drug safety guard.
 * Deterministic teaching checks over entered markers, allergies and meds.
 */
const ALLERGY_MAP = { penicillin: ['amoxicillin', 'penicillin', 'amox'], sulfa: ['sulfamethoxazole', 'sulfa', 'trimethoprim'], aspirin: ['aspirin', 'salicylate'], statin: ['simvastatin', 'atorvastatin', 'rosuvastatin', 'statin'] };
const DDI_PAIRS = [
  { a: 'warfarin', b: 'aspirin', level: 'Critical', text: 'Warfarin + aspirin: major bleeding risk without co-management.' },
  { a: 'warfarin', b: 'nsaid', level: 'Critical', text: 'Warfarin + NSAID: bleeding risk, GI ulceration.' },
  { a: 'simvastatin', b: 'clarithromycin', level: 'Critical', text: 'CYP3A4 inhibition raises statin exposure: rhabdomyolysis risk.' },
  { a: 'lisinopril', b: 'potassium', level: 'Caution', text: 'ACE inhibitor + potassium: hyperkalemia watch.' },
  { a: 'metformin', b: 'contrast', level: 'Caution', text: 'Metformin + iodinated contrast: lactic acidosis precaution.' },
];
const norm = (s) => String(s ?? '').toLowerCase();
export function checkImmuneSafety({ crp = null, il6 = null, allergies = [], meds = [] } = {}) {
  const markers = [];
  if (Number.isFinite(crp)) markers.push({ name: 'CRP', value: crp, unit: 'mg/L', band: crp > 50 ? 'bad' : crp > 10 ? 'warn' : 'good', note: crp > 10 ? 'Above teaching band' : 'In teaching band' });
  if (Number.isFinite(il6)) markers.push({ name: 'IL-6', value: il6, unit: 'pg/mL', band: il6 > 40 ? 'bad' : il6 > 7 ? 'warn' : 'good', note: il6 > 7 ? 'Above teaching band' : 'In teaching band' });
  const allergyHits = [];
  allergies.forEach((al) => {
    const keys = ALLERGY_MAP[norm(al).replace(/\s+/g, '')] ?? [norm(al)];
    meds.forEach((m) => { if (keys.some((k) => norm(m).includes(k))) allergyHits.push({ allergy: al, drug: m, level: 'Critical', text: 'Declared allergy ' + al + ' may cross-react with ' + m + '.' }); });
  });
  const ddi = [];
  DDI_PAIRS.forEach((p) => {
    const hasA = meds.some((m) => norm(m).includes(p.a)); const hasB = meds.some((m) => norm(m).includes(p.b));
    if (hasA && hasB) ddi.push(p);
  });
  return { markers, allergyHits, ddi, count: allergyHits.length + ddi.length, method: 'Teaching cross-checks over entered lists. Not decision support.' };
}
export const ALLERGY_OPTIONS = ['Penicillin', 'Sulfa', 'Aspirin', 'Statin', 'Latex'];
