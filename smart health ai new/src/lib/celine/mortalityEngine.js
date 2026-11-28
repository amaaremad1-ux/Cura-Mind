/**
 * Module 10: SOFA, qSOFA, APACHE II & mortality multi-score engine.
 *
 * Two things this file used to get wrong, now fixed:
 *
 *  1. SOFA was accepted as a bare number that the caller derived from SpO2
 *     alone. SOFA is a six-domain organ-failure score (Vincent et al., Intensive
 *     Care Med 1996;22:707-10, revised 1998). `calculateSofa` below implements
 *     the published 0-4 point definitions domain by domain, and
 *     `calculateCompositeMortality` still accepts a pre-computed `sofaScore`
 *     for callers that only have a number.
 *
 *  2. The "composite mortality" was an arithmetic blend of two published
 *     estimates plus two unscaled add-ons. No such validated composite exists.
 *     The blend is retained for continuity but is now labelled as a local
 *     heuristic with an explicit `compositeIsValidated: false` flag, and the
 *     two source estimates are reported separately so the reader can see them.
 *
 * Teaching / research prototype only. Not a prognosis, not a triage signal.
 */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ SOFA */

/**
 * Sequential Organ Failure Assessment. Each of six domains scores 0-4, so the
 * total runs 0-24. Vasopressor dose bands are the ones printed in the original
 * table; the "with respiratory support" qualifier on PaO2/FiO2 < 200 and < 100
 * is the single most commonly dropped rule in software implementations.
 */
export function calculateSofa(o = {}) {
  const domains = [];

  /* -- Respiration: PaO2/FiO2 in mmHg. 3 and 4 require respiratory support. */
  const pao2 = Number.isFinite(o.pao2) ? o.pao2 : null;
  const fio2Pct = Number.isFinite(o.fio2) ? o.fio2 : 21;
  const fio2 = fio2Pct > 1 ? fio2Pct / 100 : fio2Pct;
  const supported = Boolean(o.vent || o.respiratorySupport);
  let respPoints = 0;
  let respBand = 'No PaO2 supplied';
  if (pao2 != null && fio2 > 0) {
    const ratio = pao2 / fio2;
    if (ratio >= 400) { respPoints = 0; respBand = 'PaO2/FiO2 >= 400'; }
    else if (ratio >= 300) { respPoints = 1; respBand = 'PaO2/FiO2 < 400'; }
    else if (ratio >= 200) { respPoints = 2; respBand = 'PaO2/FiO2 < 300'; }
    else if (ratio >= 100) { respPoints = supported ? 3 : 2; respBand = 'PaO2/FiO2 < 200' + (supported ? ' with respiratory support' : ' — scores 2 without support'); }
    else { respPoints = supported ? 4 : 2; respBand = 'PaO2/FiO2 < 100' + (supported ? ' with respiratory support' : ' — scores 2 without support'); }
    if (!supported && pao2 / fio2 < 200) respBand += ' (points 3-4 require ventilation or CPAP)';
  }
  domains.push({ key: 'resp', label: 'Respiration', points: respPoints, band: respBand, value: pao2 != null && fio2 > 0 ? 'PaO2/FiO2 ' + Math.round(pao2 / fio2) : null });

  /* -- Coagulation: platelets in x10^9/L (= x10^3/uL). */
  const plt = Number.isFinite(o.platelets) ? o.platelets : null;
  let coagPoints = 0;
  let coagBand = 'No platelet count supplied';
  if (plt != null) {
    if (plt >= 150) { coagPoints = 0; coagBand = 'Platelets >= 150'; }
    else if (plt >= 100) { coagPoints = 1; coagBand = 'Platelets < 150'; }
    else if (plt >= 50) { coagPoints = 2; coagBand = 'Platelets < 100'; }
    else if (plt >= 20) { coagPoints = 3; coagBand = 'Platelets < 50'; }
    else { coagPoints = 4; coagBand = 'Platelets < 20'; }
  }
  domains.push({ key: 'coag', label: 'Coagulation', points: coagPoints, band: coagBand, value: plt != null ? plt + ' x10^9/L' : null });

  /* -- Liver: bilirubin in mg/dL (or umol/L, converted at 17.1). */
  let bili = Number.isFinite(o.bilirubin) ? o.bilirubin : null;
  if (bili != null && o.bilirubinUnit === 'umol/L') bili = bili / 17.1;
  let liverPoints = 0;
  let liverBand = 'No bilirubin supplied';
  if (bili != null) {
    if (bili < 1.2) { liverPoints = 0; liverBand = 'Bilirubin < 1.2 mg/dL'; }
    else if (bili < 2.0) { liverPoints = 1; liverBand = 'Bilirubin 1.2-1.9 mg/dL'; }
    else if (bili < 6.0) { liverPoints = 2; liverBand = 'Bilirubin 2.0-5.9 mg/dL'; }
    else if (bili < 12.0) { liverPoints = 3; liverBand = 'Bilirubin 6.0-11.9 mg/dL'; }
    else { liverPoints = 4; liverBand = 'Bilirubin >= 12.0 mg/dL'; }
  }
  domains.push({ key: 'liver', label: 'Liver', points: liverPoints, band: liverBand, value: bili != null ? bili.toFixed(1) + ' mg/dL' : null });

  /* -- Cardiovascular: MAP, then vasopressor dose bands. A pressor outranks MAP. */
  const map = Number.isFinite(o.map) ? o.map : null;
  const dopa = Number.isFinite(o.dopamine) ? o.dopamine : 0;
  const dobu = Number.isFinite(o.dobutamine) ? o.dobutamine : 0;
  const epi = Number.isFinite(o.epinephrine) ? o.epinephrine : 0;
  const nor = Number.isFinite(o.norepinephrine) ? o.norepinephrine : 0;
  let cvPoints = 0;
  let cvBand = 'No MAP or vasopressor supplied';
  if (dopa > 15 || epi > 0.1 || nor > 0.1) {
    cvPoints = 4;
    cvBand = 'Dopamine > 15, or epinephrine / norepinephrine > 0.1 ug/kg/min';
  } else if (dopa > 5 || epi > 0 || nor > 0) {
    cvPoints = 3;
    cvBand = 'Dopamine > 5, or epinephrine / norepinephrine <= 0.1 ug/kg/min';
  } else if (dopa > 0 || dobu > 0) {
    cvPoints = 2;
    cvBand = 'Dopamine <= 5 or dobutamine at any dose';
  } else if (map != null) {
    if (map >= 70) { cvPoints = 0; cvBand = 'MAP >= 70 mmHg'; }
    else { cvPoints = 1; cvBand = 'MAP < 70 mmHg'; }
  }
  domains.push({ key: 'cv', label: 'Cardiovascular', points: cvPoints, band: cvBand, value: map != null ? 'MAP ' + Math.round(map) + ' mmHg' : null });

  /* -- Central nervous system: Glasgow Coma Scale. */
  const gcs = Number.isFinite(o.gcs) ? o.gcs : null;
  let cnsPoints = 0;
  let cnsBand = 'No GCS supplied';
  if (gcs != null) {
    if (gcs >= 15) { cnsPoints = 0; cnsBand = 'GCS 15'; }
    else if (gcs >= 13) { cnsPoints = 1; cnsBand = 'GCS 13-14'; }
    else if (gcs >= 10) { cnsPoints = 2; cnsBand = 'GCS 10-12'; }
    else if (gcs >= 6) { cnsPoints = 3; cnsBand = 'GCS 6-9'; }
    else { cnsPoints = 4; cnsBand = 'GCS < 6'; }
  }
  domains.push({ key: 'cns', label: 'CNS', points: cnsPoints, band: cnsBand, value: gcs != null ? 'GCS ' + gcs : null });

  /* -- Renal: creatinine in mg/dL (or umol/L at 88.4), with the urine-output
        overrides that score 3 and 4 regardless of creatinine. */
  let creat = Number.isFinite(o.creatinine) ? o.creatinine : null;
  if (creat != null && o.creatinineUnit === 'umol/L') creat = creat / 88.4;
  const uop = Number.isFinite(o.urineOutput) ? o.urineOutput : null; /* mL/day */
  let renalPoints = 0;
  let renalBand = 'No creatinine or urine output supplied';
  if (creat != null) {
    if (creat < 1.2) { renalPoints = 0; renalBand = 'Creatinine < 1.2 mg/dL'; }
    else if (creat < 2.0) { renalPoints = 1; renalBand = 'Creatinine 1.2-1.9 mg/dL'; }
    else if (creat < 3.5) { renalPoints = 2; renalBand = 'Creatinine 2.0-3.4 mg/dL'; }
    else if (creat < 5.0) { renalPoints = 3; renalBand = 'Creatinine 3.5-4.9 mg/dL'; }
    else { renalPoints = 4; renalBand = 'Creatinine >= 5.0 mg/dL'; }
  }
  if (uop != null) {
    if (uop < 200) { renalPoints = Math.max(renalPoints, 4); renalBand = 'Urine output < 200 mL/day'; }
    else if (uop < 500) { renalPoints = Math.max(renalPoints, 3); renalBand = 'Urine output < 500 mL/day'; }
  }
  domains.push({ key: 'renal', label: 'Renal', points: renalPoints, band: renalBand, value: creat != null ? creat.toFixed(2) + ' mg/dL' : null });

  const total = domains.reduce((a, d) => a + d.points, 0);
  const worst = domains.reduce((a, d) => (d.points > a.points ? d : a), domains[0]);
  const missing = domains.filter((d) => /supplied$/.test(d.band)).map((d) => d.label);

  return {
    total,
    domains,
    worst: worst.label + ' (' + worst.points + '/4)',
    missing,
    complete: missing.length === 0,
    note: missing.length === 0
      ? 'All six organ systems scored.'
      : 'Unsured domains scored 0: ' + missing.join(', ') + '. A SOFA built on missing domains understates organ failure — supply them before acting on the total.',
    method: 'SOFA, Vincent et al., Intensive Care Med 1996;22:707-10 (revised 1998). Six domains, 0-4 each, range 0-24.',
  };
}

/* -------------------------------------------------------------- APACHE II */

/** Score one APACHE II variable against a [lowBound, highBound] -> points map. */
function bandPoints(v, bands, label, unit) {
  if (!Number.isFinite(v)) return { label, unit, points: 0, value: null, band: 'Not supplied' };
  for (const b of bands) {
    const okLow = b.lo === null || v >= b.lo;
    const okHigh = b.hi === null || v <= b.hi;
    if (okLow && okHigh) return { label, unit, points: b.p, value: v, band: b.text };
  }
  return { label, unit, points: 0, value: v, band: 'Unbanded' };
}

/**
 * APACHE II (Knaus et al., Crit Care Med 1985;13:818-29). Twelve acute
 * physiology variables scored 0-4 each, plus age points and chronic-health
 * points, giving 0-71. Worst value in the first 24 h of ICU admission.
 */
export function calculateApache2(o = {}) {
  const components = [];

  components.push(bandPoints(o.temp, [
    { lo: 41, hi: null, p: 4, text: '>= 41.0 C' },
    { lo: 39, hi: 40.9, p: 3, text: '39.0-40.9 C' },
    { lo: 38.5, hi: 38.9, p: 1, text: '38.5-38.9 C' },
    { lo: 36, hi: 38.4, p: 0, text: '36.0-38.4 C' },
    { lo: 34, hi: 35.9, p: 1, text: '34.0-35.9 C' },
    { lo: 32, hi: 33.9, p: 2, text: '32.0-33.9 C' },
    { lo: 30, hi: 31.9, p: 3, text: '30.0-31.9 C' },
    { lo: null, hi: 29.9, p: 4, text: '<= 29.9 C' },
  ], 'Temperature', 'C'));

  components.push(bandPoints(o.map, [
    { lo: 160, hi: null, p: 4, text: '>= 160 mmHg' },
    { lo: 130, hi: 159, p: 3, text: '130-159 mmHg' },
    { lo: 110, hi: 129, p: 2, text: '110-129 mmHg' },
    { lo: 70, hi: 109, p: 0, text: '70-109 mmHg' },
    { lo: 50, hi: 69, p: 2, text: '50-69 mmHg' },
    { lo: null, hi: 49, p: 4, text: '<= 49 mmHg' },
  ], 'Mean arterial pressure', 'mmHg'));

  components.push(bandPoints(o.hr, [
    { lo: 180, hi: null, p: 4, text: '>= 180 bpm' },
    { lo: 140, hi: 179, p: 3, text: '140-179 bpm' },
    { lo: 110, hi: 139, p: 2, text: '110-139 bpm' },
    { lo: 70, hi: 109, p: 0, text: '70-109 bpm' },
    { lo: 55, hi: 69, p: 2, text: '55-69 bpm' },
    { lo: 40, hi: 54, p: 3, text: '40-54 bpm' },
    { lo: null, hi: 39, p: 4, text: '<= 39 bpm' },
  ], 'Heart rate', 'bpm'));

  components.push(bandPoints(o.rr, [
    { lo: 50, hi: null, p: 4, text: '>= 50 /min' },
    { lo: 35, hi: 49, p: 3, text: '35-49 /min' },
    { lo: 25, hi: 34, p: 1, text: '25-34 /min' },
    { lo: 12, hi: 24, p: 0, text: '12-24 /min' },
    { lo: 10, hi: 11, p: 1, text: '10-11 /min' },
    { lo: 6, hi: 9, p: 2, text: '6-9 /min' },
    { lo: null, hi: 5, p: 4, text: '<= 5 /min' },
  ], 'Respiratory rate', '/min'));

  /* Oxygenation: use the A-a gradient when FiO2 >= 0.50, otherwise PaO2 alone. */
  const fio2Frac = Number.isFinite(o.fio2) ? (o.fio2 > 1 ? o.fio2 / 100 : o.fio2) : null;
  let oxy;
  if (fio2Frac != null && fio2Frac >= 0.5 && Number.isFinite(o.aado2)) {
    oxy = bandPoints(o.aado2, [
      { lo: 500, hi: null, p: 4, text: 'A-aDO2 >= 500' },
      { lo: 350, hi: 499, p: 3, text: 'A-aDO2 350-499' },
      { lo: 200, hi: 349, p: 2, text: 'A-aDO2 200-349' },
      { lo: null, hi: 199, p: 0, text: 'A-aDO2 < 200' },
    ], 'Oxygenation (A-a gradient, FiO2 >= 0.50)', 'mmHg');
  } else if (fio2Frac != null && fio2Frac >= 0.5 && Number.isFinite(o.pao2) && Number.isFinite(o.paco2)) {
    const aado2 = (713 * fio2Frac) - (o.paco2 / 0.8) - o.pao2;
    oxy = bandPoints(aado2, [
      { lo: 500, hi: null, p: 4, text: 'A-aDO2 >= 500' },
      { lo: 350, hi: 499, p: 3, text: 'A-aDO2 350-499' },
      { lo: 200, hi: 349, p: 2, text: 'A-aDO2 200-349' },
      { lo: null, hi: 199, p: 0, text: 'A-aDO2 < 200' },
    ], 'Oxygenation (A-a gradient, FiO2 >= 0.50)', 'mmHg');
  } else {
    oxy = bandPoints(o.pao2, [
      { lo: 70, hi: null, p: 0, text: 'PaO2 > 70 (FiO2 < 0.50)' },
      { lo: 61, hi: 70, p: 1, text: 'PaO2 61-70 (FiO2 < 0.50)' },
      { lo: 55, hi: 60, p: 3, text: 'PaO2 55-60 (FiO2 < 0.50)' },
      { lo: null, hi: 55, p: 4, text: 'PaO2 < 55 (FiO2 < 0.50)' },
    ], 'Oxygenation (PaO2, FiO2 < 0.50)', 'mmHg');
  }
  components.push(oxy);

  /* Arterial pH: the published table scores the venous HCO3 alternative too. */
  let acid;
  if (Number.isFinite(o.ph)) {
    acid = bandPoints(o.ph, [
      { lo: 7.7, hi: null, p: 4, text: 'pH >= 7.70' },
      { lo: 7.6, hi: 7.69, p: 3, text: 'pH 7.60-7.69' },
      { lo: 7.5, hi: 7.59, p: 1, text: 'pH 7.50-7.59' },
      { lo: 7.33, hi: 7.49, p: 0, text: 'pH 7.33-7.49' },
      { lo: 7.25, hi: 7.32, p: 2, text: 'pH 7.25-7.32' },
      { lo: 7.15, hi: 7.24, p: 3, text: 'pH 7.15-7.24' },
      { lo: null, hi: 7.149, p: 4, text: 'pH < 7.15' },
    ], 'Arterial pH', '');
  } else {
    acid = bandPoints(o.hco3, [
      { lo: 52, hi: null, p: 4, text: 'HCO3 >= 52 mmol/L' },
      { lo: 41, hi: 51.9, p: 3, text: 'HCO3 41.0-51.9 mmol/L' },
      { lo: 32, hi: 40.9, p: 1, text: 'HCO3 32.0-40.9 mmol/L' },
      { lo: 22, hi: 31.9, p: 0, text: 'HCO3 22.0-31.9 mmol/L' },
      { lo: 18, hi: 21.9, p: 2, text: 'HCO3 18.0-21.9 mmol/L' },
      { lo: 15, hi: 17.9, p: 3, text: 'HCO3 15.0-17.9 mmol/L' },
      { lo: null, hi: 14.9, p: 4, text: 'HCO3 < 15 mmol/L' },
    ], 'Arterial pH (venous HCO3 substitute)', 'mmol/L');
  }
  components.push(acid);

  components.push(bandPoints(o.sodium, [
    { lo: 180, hi: null, p: 4, text: '>= 180 mmol/L' },
    { lo: 160, hi: 179, p: 3, text: '160-179 mmol/L' },
    { lo: 155, hi: 159, p: 2, text: '155-159 mmol/L' },
    { lo: 150, hi: 154, p: 1, text: '150-154 mmol/L' },
    { lo: 130, hi: 149, p: 0, text: '130-149 mmol/L' },
    { lo: 120, hi: 129, p: 2, text: '120-129 mmol/L' },
    { lo: 111, hi: 119, p: 3, text: '111-119 mmol/L' },
    { lo: null, hi: 110, p: 4, text: '<= 110 mmol/L' },
  ], 'Serum sodium', 'mmol/L'));

  components.push(bandPoints(o.potassium, [
    { lo: 7, hi: null, p: 4, text: '>= 7.0 mmol/L' },
    { lo: 6, hi: 6.9, p: 3, text: '6.0-6.9 mmol/L' },
    { lo: 5.5, hi: 5.9, p: 1, text: '5.5-5.9 mmol/L' },
    { lo: 3.5, hi: 5.4, p: 0, text: '3.5-5.4 mmol/L' },
    { lo: 3, hi: 3.4, p: 2, text: '3.0-3.4 mmol/L' },
    { lo: 2.5, hi: 2.9, p: 3, text: '2.5-2.9 mmol/L' },
    { lo: null, hi: 2.4, p: 4, text: '< 2.5 mmol/L' },
  ], 'Serum potassium', 'mmol/L'));

  /* Creatinine points are DOUBLED in acute renal failure. */
  const creatRaw = bandPoints(o.creatinine, [
    { lo: 3.5, hi: null, p: 4, text: '>= 3.5 mg/dL' },
    { lo: 2, hi: 3.4, p: 3, text: '2.0-3.4 mg/dL' },
    { lo: 1.5, hi: 1.9, p: 2, text: '1.5-1.9 mg/dL' },
    { lo: 0.6, hi: 1.4, p: 0, text: '0.6-1.4 mg/dL' },
    { lo: null, hi: 0.5, p: 2, text: '< 0.6 mg/dL' },
  ], 'Serum creatinine', 'mg/dL');
  const arf = Boolean(o.acuteRenalFailure);
  components.push({
    ...creatRaw,
    points: arf ? creatRaw.points * 2 : creatRaw.points,
    band: creatRaw.band + (arf ? ' (doubled for acute renal failure)' : ''),
  });

  components.push(bandPoints(o.hematocrit, [
    { lo: 60, hi: null, p: 4, text: '>= 60 %' },
    { lo: 50, hi: 59.9, p: 2, text: '50.0-59.9 %' },
    { lo: 46, hi: 49.9, p: 1, text: '46.0-49.9 %' },
    { lo: 30, hi: 45.9, p: 0, text: '30.0-45.9 %' },
    { lo: 20, hi: 29.9, p: 2, text: '20.0-29.9 %' },
    { lo: null, hi: 19.9, p: 4, text: '< 20 %' },
  ], 'Haematocrit', '%'));

  components.push(bandPoints(o.wbc, [
    { lo: 40, hi: null, p: 4, text: '>= 40 x10^9/L' },
    { lo: 20, hi: 39.9, p: 2, text: '20.0-39.9 x10^9/L' },
    { lo: 15, hi: 19.9, p: 1, text: '15.0-19.9 x10^9/L' },
    { lo: 3, hi: 14.9, p: 0, text: '3.0-14.9 x10^9/L' },
    { lo: 1, hi: 2.9, p: 2, text: '1.0-2.9 x10^9/L' },
    { lo: null, hi: 0.9, p: 4, text: '< 1.0 x10^9/L' },
  ], 'White cell count', 'x10^9/L'));

  const physiologic = components.reduce((a, c) => a + c.points, 0);

  /* GCS points are 15 minus the score. */
  const gcs = Number.isFinite(o.gcs) ? clamp(Math.round(o.gcs), 3, 15) : null;
  const gcsPoints = gcs == null ? 0 : 15 - gcs;
  components.push({
    label: 'Glasgow Coma Scale',
    unit: '',
    points: gcsPoints,
    value: gcs,
    band: gcs == null ? 'Not supplied' : '15 - GCS ' + gcs + ' = ' + gcsPoints,
  });

  /* Age points. */
  const age = Number.isFinite(o.age) ? o.age : null;
  let agePoints = 0;
  let ageBand = 'Not supplied';
  if (age != null) {
    if (age >= 75) { agePoints = 6; ageBand = '>= 75 years'; }
    else if (age >= 65) { agePoints = 5; ageBand = '65-74 years'; }
    else if (age >= 55) { agePoints = 3; ageBand = '55-64 years'; }
    else if (age >= 45) { agePoints = 2; ageBand = '45-54 years'; }
    else { agePoints = 0; ageBand = '<= 44 years'; }
  }

  /* Chronic health points: 5 for non-operative or emergency post-operative,
     2 for elective post-operative, 0 if no qualifying comorbidity. */
  const chronic = Boolean(o.chronicHealth);
  const electivePostOp = o.operativeStatus === 'elective-postop';
  const chronicPoints = chronic ? (electivePostOp ? 2 : 5) : 0;
  const chronicBand = !chronic
    ? 'No severe chronic organ insufficiency or immunocompromise'
    : electivePostOp
      ? 'Severe chronic disease, elective post-operative (+2)'
      : 'Severe chronic disease, non-operative or emergency post-operative (+5)';

  const total = physiologic + gcsPoints + agePoints + chronicPoints;
  /* The published Acute Physiology Score is twelve items and GCS is the twelfth,
     so report it that way rather than as an add-on. */
  const aps = physiologic + gcsPoints;
  components.push(
    { label: 'Age', unit: 'years', points: agePoints, value: age, band: ageBand },
    { label: 'Chronic health', unit: '', points: chronicPoints, value: null, band: chronicBand },
  );
  const missing = components.filter((c) => /Not supplied/.test(c.band)).map((c) => c.label);

  return {
    total: clamp(total, 0, 71),
    aps,
    physiologic,
    gcsPoints,
    agePoints,
    chronicPoints,
    ageBand,
    chronicBand,
    components,
    missing,
    complete: missing.length === 0,
    band: apacheMortalityBand(total),
    note: missing.length === 0
      ? 'All twelve physiology variables, GCS, age and chronic-health status scored.'
      : 'Not supplied (scored 0): ' + missing.join(', ') + '. APACHE II requires the WORST value in the first 24 h, not the current value — a missing variable biases the total downward.',
    method: 'APACHE II, Knaus et al., Crit Care Med 1985;13:818-29. Range 0-71.',
  };
}

/** Published APACHE II hospital-mortality bands, ICU cohort of the original paper. */
export function apacheMortalityBand(score) {
  if (!Number.isFinite(score)) return { pct: null, band: 'No score', caveat: '' };
  if (score >= 35) return { pct: 85, band: '>= 35 points', caveat: APACHE_CAVEAT };
  if (score >= 30) return { pct: 75, band: '30-34 points', caveat: APACHE_CAVEAT };
  if (score >= 25) return { pct: 55, band: '25-29 points', caveat: APACHE_CAVEAT };
  if (score >= 20) return { pct: 40, band: '20-24 points', caveat: APACHE_CAVEAT };
  if (score >= 15) return { pct: 25, band: '15-19 points', caveat: APACHE_CAVEAT };
  if (score >= 10) return { pct: 15, band: '10-14 points', caveat: APACHE_CAVEAT };
  if (score >= 5) return { pct: 8, band: '5-9 points', caveat: APACHE_CAVEAT };
  return { pct: 4, band: '0-4 points', caveat: APACHE_CAVEAT };
}

const APACHE_CAVEAT = 'From the 1985 APACHE II ICU cohort. Modern ICU mortality at every score is materially lower than these bands, so treat them as an upper bound rather than a prediction.';

/** Published SOFA-vs-mortality bands from the ICU cohorts behind Sepsis-3. */
export function sofaMortalityBand(score) {
  if (!Number.isFinite(score)) return { pct: null, band: 'No score', caveat: '' };
  if (score >= 15) return { pct: 71, band: 'SOFA >= 15', caveat: SOFA_CAVEAT };
  if (score >= 13) return { pct: 57, band: 'SOFA 13-14', caveat: SOFA_CAVEAT };
  if (score >= 10) return { pct: 46, band: 'SOFA 10-12', caveat: SOFA_CAVEAT };
  if (score >= 7) return { pct: 22, band: 'SOFA 7-9', caveat: SOFA_CAVEAT };
  return { pct: 10, band: 'SOFA <= 6', caveat: SOFA_CAVEAT };
}

const SOFA_CAVEAT = 'From Ferreira et al., Crit Care 2001;5:R51-R56 — the HIGHEST SOFA during an ICU stay, not a single point-in-time score. A current SOFA will usually read lower than the peak, so this band overestimates risk when applied to today\'s numbers.';

/** Second published view, for readers who want the point-in-time ICU table. */
export function sofaMortalityBandIcu(score) {
  if (!Number.isFinite(score)) return { pct: null, band: 'No score' };
  if (score >= 12) return { pct: 82, band: 'SOFA >= 12' };
  if (score >= 10) return { pct: 54, band: 'SOFA 10-11' };
  if (score >= 8) return { pct: 36, band: 'SOFA 8-9' };
  if (score >= 6) return { pct: 25, band: 'SOFA 6-7' };
  if (score >= 4) return { pct: 16, band: 'SOFA 4-5' };
  if (score >= 2) return { pct: 7, band: 'SOFA 2-3' };
  return { pct: 3, band: 'SOFA 0-1' };
}

/* ------------------------------------------------------- composite engine */

export function calculateCompositeMortality({
  sofaScore = 6,
  qSofaScore = 1,
  apacheScore = 14,
  mnews2Score = 5,
  sofa = null,
  apache = null,
} = {}) {
  /* If the caller supplied organ-system components, derive the score from them
     instead of trusting a hand-typed number. */
  const sofaDerived = sofa ? calculateSofa(sofa) : null;
  const apacheDerived = apache ? calculateApache2(apache) : null;
  const effectiveSofa = sofaDerived ? sofaDerived.total : sofaScore;
  const effectiveApache = apacheDerived ? apacheDerived.total : apacheScore;

  const sofaMortality = sofaMortalityBandIcu(effectiveSofa).pct;
  const apacheMortality = apacheMortalityBand(effectiveApache).pct;

  /* LOCAL HEURISTIC, NOT A VALIDATED MODEL. There is no published composite of
     SOFA + APACHE II + NEWS2 + qSOFA, and these four instruments were derived
     in different populations for different endpoints, so blending them has no
     statistical meaning. Retained for continuity with the previous build and
     flagged as such. */
  const compositeMortality = Math.round((sofaMortality * 0.4) + (apacheMortality * 0.4) + (mnews2Score * 2.5) + (qSofaScore * 5));
  const boundedMortality = clamp(compositeMortality, 2, 96);

  const septicShock6hTrajectory = [0, 1, 2, 3, 4, 5, 6].map((h) => ({
    hour: h === 0 ? '0h (Now)' : '+' + h + 'h',
    probability: Math.min(99, Math.round(boundedMortality * [0.7, 0.76, 0.83, 0.91, 0.97, 1.04, 1.12][h])),
  }));

  return {
    sofaScore: effectiveSofa,
    qSofaScore,
    apacheScore: effectiveApache,
    mnews2Score,
    sofaMortality: sofaMortality + '%',
    apacheMortality: apacheMortality + '%',
    compositeMortality: boundedMortality + '%',
    mortalityTone: boundedMortality >= 50 ? 'bad' : boundedMortality >= 25 ? 'warn' : 'good',
    septicShock6hTrajectory,
    /* --- additive detail, absent in the previous build --- */
    sofaBreakdown: sofaDerived,
    apacheBreakdown: apacheDerived,
    sofaPeakBand: sofaMortalityBand(effectiveSofa),
    apacheBand: apacheMortalityBand(effectiveApache),
    compositeIsValidated: false,
    compositeCaveat: 'The composite figure is a local heuristic, not a validated model. No published instrument combines SOFA, APACHE II, NEWS2 and qSOFA, and each was derived in a different population for a different endpoint. Read the two source estimates separately.',
    trajectoryCaveat: 'The 6-hour curve is a monotone illustrative ramp on the same heuristic. It carries no calibration and must not be used to time an intervention.',
    provenance: {
      sofa: 'Vincent et al., Intensive Care Med 1996;22:707-10 (revised 1998).',
      sofaMortalityPeak: "Ferreira et al., Crit Care 2001;5:R51-R56 (highest SOFA during ICU stay).",
      apache: 'Knaus et al., Crit Care Med 1985;13:818-29.',
      qsofa: 'Singer et al., JAMA 2016;315:801-10. Withdrawn as a standalone sepsis screen by the Surviving Sepsis Campaign in 2021.',
    },
    method: 'SOFA and APACHE II are computed from published component definitions when organ data is supplied; otherwise the caller\'s totals are used directly.',
  };
}
