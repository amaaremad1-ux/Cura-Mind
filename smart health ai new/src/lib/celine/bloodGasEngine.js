/**
 * Blood-gas engine — ABG/VBG interpretation arithmetic.
 *
 * Everything here is computed from first principles, with the published rule
 * quoted in the comment above it:
 *
 *  1. Primary disorder, and whether the picture is mixed rather than simple.
 *  2. Expected compensation for all four primary disorders. Winter's formula
 *     for metabolic acidosis; the acute and chronic rules for the respiratory
 *     disorders (acute respiratory acidosis: HCO3 rises 1 mmol/L per 10 mmHg
 *     of PaCO2; chronic: 3.5; acute respiratory alkalosis: falls 2; chronic:
 *     falls 4-5). Without this step a partially compensated disorder and a
 *     second hidden primary disorder look identical.
 *  3. Albumin-corrected anion gap (Figge: +2.5 per g/dL of albumin below 4.0),
 *     because the uncorrected gap is falsely low in hypoalbuminaemia — the
 *     single commonest reason a high-anion-gap acidosis is missed.
 *  4. The delta-delta ratio, which separates a pure high-anion-gap acidosis
 *     from a mixed gap-plus-normal-gap picture or a superimposed alkalosis.
 *  5. The alveolar-arterial oxygen gradient with the age-predicted normal.
 *     This is the step that separates hypoventilation (normal A-a, raised
 *     PaCO2) from a gas-exchange defect (raised A-a) — a distinction no
 *     PaO2 value alone can make.
 *  6. The P/F ratio used by the Berlin ARDS definition, and the optional
 *     osmolal gap used to screen for an unmeasured osmole such as methanol,
 *     ethylene glycol or propylene glycol.
 *
 * Research prototype only — teaching arithmetic on synthetic inputs, not a
 * diagnosis, and never a substitute for a clinician reading the whole patient.
 */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 1) => { const f = 10 ** d; return Math.round(v * f) / f; };

/* Alveolar gas equation constants: barometric pressure at sea level, saturated
   water vapour pressure at 37 C, respiratory quotient and the CO2 solubility
   coefficient used in Henderson-Hasselbalch. */
const P_ATM = 760;
const P_H2O = 47;
const RQ = 0.8;
const PKA = 6.1;
const CO2_SOLUBILITY = 0.03;

/** Winter's formula range is +/- 2 mmHg in the original derivation. */
function winterExpected(hco3) { return { expected: round(1.5 * hco3 + 8), low: round(1.5 * hco3 + 6), high: round(1.5 * hco3 + 10) }; }

/**
 * Expected HCO3 for a primary respiratory disorder, acute and chronic.
 * Anchors: normal PaCO2 40 mmHg, normal HCO3 24 mmol/L.
 */
function respiratoryExpected(pco2) {
  const delta = (pco2 - 40) / 10;
  if (pco2 > 45) {
    // Respiratory acidosis: +1 per 10 mmHg acute, +3.5 per 10 mmHg chronic.
    return { acute: round(24 + delta), chronic: round(24 + 3.5 * delta) };
  }
  if (pco2 < 35) {
    // Respiratory alkalosis: -2 per 10 mmHg acute, -4.5 per 10 mmHg chronic.
    return { acute: round(24 + 2 * delta), chronic: round(24 + 4.5 * delta) };
  }
  return { acute: 24, chronic: 24 };
}

/**
 * Delta-delta ratio: (corrected anion gap - 12) / (24 - measured HCO3).
 * Only meaningful when there IS a raised gap and a low bicarbonate; otherwise
 * the denominator is zero or negative and the ratio is undefined.
 */
function deltaRatio(correctedGap, hco3) {
  const deltaGap = correctedGap - 12;
  const deltaBicarb = 24 - hco3;
  if (deltaGap <= 0 || deltaBicarb <= 0) return { ratio: null, verdict: 'Not applicable — needs a raised corrected gap AND a low bicarbonate.', band: 'na' };
  const ratio = deltaGap / deltaBicarb;
  if (ratio < 0.4) return { ratio: round(ratio, 2), verdict: 'Below 0.4 — hyperchloraemic normal-anion-gap metabolic acidosis dominates.', band: 'nAGMA' };
  if (ratio <= 0.8) return { ratio: round(ratio, 2), verdict: '0.4 to 0.8 — mixed high-anion-gap and normal-anion-gap acidosis.', band: 'mixed' };
  if (ratio <= 2.0) return { ratio: round(ratio, 2), verdict: '1.0 to 2.0 — pure high-anion-gap metabolic acidosis, as in lactic acidosis or ketoacidosis.', band: 'pure' };
  return { ratio: round(ratio, 2), verdict: 'Above 2.0 — a concurrent metabolic alkalosis, or a pre-existing compensated respiratory acidosis, is raising the bicarbonate.', band: 'alkalosis' };
}

/**
 * Alveolar gas equation: PAO2 = (Patm - PH2O) x FiO2 - PaCO2 / RQ.
 * A-a gradient = PAO2 - PaO2. Age-predicted upper limit is age/4 + 4.
 * Note the gradient is FiO2-dependent and widens on oxygen even in health,
 * which is why the age-predicted normal is a guide and not a threshold.
 */
function aaGradient(po2, pco2, fio2, age) {
  const pao2 = (P_ATM - P_H2O) * (fio2 / 100) - pco2 / RQ;
  const gradient = pao2 - po2;
  const predicted = age / 4 + 4;
  return {
    alveolarPo2: round(pao2),
    gradient: round(gradient),
    predictedNormal: round(predicted),
    elevated: gradient > predicted,
    verdict: gradient > predicted
      ? 'Raised — a gas-exchange defect (V/Q mismatch, shunt or diffusion limitation), not hypoventilation alone.'
      : 'Within the age-predicted limit — if hypoxaemia is present with a normal gradient and a raised pCO2, the mechanism is hypoventilation.',
    note: 'PAO2 = (760 - 47) x FiO2 - PaCO2/0.8. The gradient widens with rising FiO2 in health, so it is interpreted alongside the FiO2 that produced it.',
  };
}

/**
 * Osmolal gap = measured osmolality - calculated osmolality.
 * Calculated osmolality (mOsm/kg) = 2 x Na + glucose/18 + BUN/2.8, with ethanol
 * contributing /4.6 when present. A gap above 10 suggests an unmeasured
 * osmole — classically methanol, ethylene glycol, propylene glycol, isopropanol
 * or acetone. Computed only when a measured osmolality is supplied, and it must
 * be interpreted WITH the anion gap: ethylene glycol and methanol raise both,
 * isopropanol raises the osmolal gap without an acidosis.
 */
function osmolalGap(measuredOsm, sodium, glucose, bun, ethanol) {
  if (!Number.isFinite(measuredOsm)) return null;
  const calc = 2 * sodium
    + (Number.isFinite(glucose) ? glucose / 18 : 0)
    + (Number.isFinite(bun) ? bun / 2.8 : 0)
    + (Number.isFinite(ethanol) ? ethanol / 4.6 : 0);
  const gap = measuredOsm - calc;
  return {
    calculated: round(calc),
    gap: round(gap),
    elevated: gap > 10,
    verdict: gap > 10
      ? 'Above 10 — an unmeasured osmole is present. Consider a toxic alcohol, and note that the gap falls as the parent alcohol is metabolised, so a normal gap late does not exclude exposure.'
      : 'Within 10 — no significant unmeasured osmole on this sample.',
  };
}

export function analyzeBloodGas(o = {}) {
  const venous = Boolean(o.venous);
  // Venous-to-arterial offsets: venous pH runs about 0.03 lower and venous
  // pCO2 about 5 mmHg higher than arterial, so arterialisation ADDS to pH and
  // SUBTRACTS from pCO2. The offsets are averages — they do not hold in shock
  // or low-output states, where the veno-arterial pCO2 difference widens.
  const pH = venous && Number.isFinite(o.ph) ? round(o.ph + 0.03, 2) : o.ph;
  const pCO2 = venous && Number.isFinite(o.pco2) ? o.pco2 - 5 : o.pco2;
  const hco3 = o.hco3; const po2 = o.po2;
  const sodium = o.sodium ?? 140; const chloride = o.chloride ?? 104;
  const albumin = o.albumin ?? 4.0; const fio2 = o.fio2 ?? 21;
  const age = Number.isFinite(o.age) ? o.age : 60;
  const notes = []; let primary = 'Insufficient data'; let tone = 'neutral';
  if ([pH, pCO2, hco3].every(Number.isFinite)) {
    const acid = pH < 7.35; const alk = pH > 7.45;
    const cH = pCO2 > 45; const cL = pCO2 < 35; const hL = hco3 < 22; const hH = hco3 > 28;
    if (!acid && !alk && !cH && !cL && !hL && !hH) { primary = 'No primary disorder in teaching bands'; tone = 'good'; }
    else if (acid && hL && !cH) { primary = 'Metabolic acidosis pattern'; tone = 'bad'; }
    else if (acid && cH && !hL) { primary = 'Respiratory acidosis pattern'; tone = 'bad'; }
    else if (alk && hH && !cL) { primary = 'Metabolic alkalosis pattern'; tone = 'warn'; }
    else if (alk && cL && !hH) { primary = 'Respiratory alkalosis pattern'; tone = 'warn'; }
    else if (acid) { primary = 'Acidemia with mixed contribution'; tone = 'bad'; }
    else { primary = 'Alkalemia with mixed contribution'; tone = 'warn'; }
  }
  let compensation = { statement: 'Needs pH, pCO2 and HCO3 together.', verdict: 'missing' };
  let respiratory = null;
  if ([pH, pCO2, hco3].every(Number.isFinite)) {
    if (primary.indexOf('Metabolic acidosis') === 0) {
      const w = winterExpected(hco3);
      const ok = pCO2 >= w.low && pCO2 <= w.high;
      // The measured pCO2 tells you about the SECOND disorder when Winter's is
      // not satisfied — that is the clinically useful part of the calculation.
      const second = pCO2 > w.high
        ? 'A concomitant respiratory acidosis — the lungs are not compensating enough.'
        : pCO2 < w.low
          ? 'A concomitant respiratory alkalosis — the pCO2 is lower than compensation alone explains.'
          : 'Respiratory compensation is appropriate for a simple metabolic acidosis.';
      compensation = {
        statement: "Winter's expected pCO2 " + w.expected + ' mmHg (range ' + w.low + '-' + w.high + ') vs measured ' + round(pCO2) + (ok ? ' — appropriate' : ' — outside the range'),
        verdict: ok ? 'adequate' : 'inadequate',
        expected: w.expected,
        range: [w.low, w.high],
        secondDisorder: second,
      };
      notes.push(compensation.statement + '. ' + second);
    } else if (primary.indexOf('Respiratory') === 0) {
      const exp = respiratoryExpected(pCO2);
      const acidosis = pCO2 > 45;
      const nearer = Math.abs(hco3 - exp.chronic) <= Math.abs(hco3 - exp.acute) ? 'chronic' : 'acute';
      respiratory = { ...exp, nearer, acidosis };
      compensation = {
        statement: 'Expected HCO3 — acute ' + exp.acute + ', chronic ' + exp.chronic + ' mmol/L; measured ' + round(hco3) + ' sits nearer the ' + nearer + ' rule.',
        verdict: 'see-note',
        expected: exp,
        secondDisorder: hco3 > exp.chronic + 2
          ? 'Bicarbonate above the chronic expectation suggests an additional metabolic alkalosis.'
          : hco3 < (acidosis ? exp.acute - 2 : exp.chronic - 2)
            ? 'Bicarbonate below the acute expectation suggests an additional metabolic acidosis.'
            : 'No second primary disorder is detectable from the bicarbonate alone.',
      };
      notes.push(compensation.statement + ' ' + compensation.secondDisorder);
      notes.push('Acute versus chronic cannot be dated from a single sample — it is judged against a previous gas, the clinical history and the presence of a chronic hypercapnic condition.');
    } else { compensation = { statement: 'No isolated primary disorder.', verdict: 'none' }; }
  }
  const anionGap = Number.isFinite(sodium) && Number.isFinite(chloride) && Number.isFinite(hco3) ? round(sodium - (chloride + hco3)) : null;
  const correctedGap = anionGap != null ? round(anionGap + 2.5 * (4.0 - albumin)) : null;
  if (anionGap != null) {
    notes.push('Anion gap ' + anionGap + ' (albumin-corrected ' + correctedGap + '), reference band 8-12 and assay-dependent.');
    if (albumin < 4.0) notes.push('Albumin ' + albumin + ' g/dL is below the 4.0 g/dL reference, so the corrected gap is ' + round(correctedGap - anionGap) + ' higher than the measured one — hypoalbuminaemia hides a high-anion-gap acidosis.');
  }
  const delta = correctedGap != null && Number.isFinite(hco3) ? deltaRatio(correctedGap, hco3) : null;
  if (delta && delta.ratio != null) notes.push('Delta ratio ' + delta.ratio + ' — ' + delta.verdict);

  let oxygen = { statement: 'pO2 not entered.', band: 'missing', pfRatio: null };
  let aa = null;
  if (Number.isFinite(po2)) {
    const pf = Math.round(po2 / (fio2 / 100));
    oxygen = {
      statement: 'pO2 ' + po2 + ' mmHg on ' + fio2 + '% FiO2, P/F ratio ' + pf,
      band: po2 < 60 ? 'bad' : po2 < 80 ? 'warn' : 'good',
      pfRatio: pf,
      ardsBand: pf <= 100 ? 'Severe ARDS (Berlin)' : pf <= 200 ? 'Moderate ARDS (Berlin)' : pf <= 300 ? 'Mild ARDS (Berlin)' : 'Above the ARDS threshold',
      note: 'The P/F ratio is meaningless without the PEEP and the FiO2 that produced it; raising FiO2 lowers the ratio even when the lung is unchanged.',
    };
    if (Number.isFinite(pCO2)) {
      aa = aaGradient(po2, pCO2, fio2, age);
      notes.push('A-a gradient ' + aa.gradient + ' mmHg (age-predicted limit ' + aa.predictedNormal + ' at age ' + age + ') — ' + aa.verdict);
    }
  }
  const osmolal = Number.isFinite(sodium) ? osmolalGap(o.measuredOsm, sodium, o.glucose, o.bun, o.ethanol) : null;
  if (venous) notes.push('VBG-derived offsets applied (pH +0.03, pCO2 -5 mmHg). These are population averages and do not hold in shock or low cardiac output, where the veno-arterial pCO2 difference widens.');
  return {
    mode: venous ? 'VBG-derived' : 'ABG',
    arterialized: { ph: pH, pco2: pCO2, hco3 },
    primary, tone, compensation, respiratory,
    anionGap, correctedGap, deltaRatio: delta,
    oxygen, aaGradient: aa, osmolal,
    notes,
    davenport: Number.isFinite(pH) && Number.isFinite(hco3) ? { ph: pH, hco3 } : null,
    method: 'Teaching arithmetic on synthetic inputs — Winter, Figge, the delta ratio and the alveolar gas equation, each computed rather than looked up. Not a diagnosis.',
  };
}
export function davenportXY(ph, hco3) { return { x: clamp(((ph - 7.0) / 0.7) * 100, 0, 100), y: clamp(100 - (hco3 / 60) * 100, 0, 100) }; }
export function davenportIsobar(pco2) {
  const pts = [];
  for (let h = 4; h <= 56; h += 2) {
    const ph = PKA + Math.log10(h / (CO2_SOLUBILITY * pco2));
    if (ph >= 7.0 && ph <= 7.7) pts.push({ hco3: h, ph });
  }
  return pts;
}
/** Henderson-Hasselbalch solved for bicarbonate — useful for teaching and for
 *  checking that a reported pH/pCO2/HCO3 triple is internally consistent. */
export function hco3FromGas(ph, pco2) {
  if (!Number.isFinite(ph) || !Number.isFinite(pco2) || pco2 <= 0) return null;
  return round(0.03 * pco2 * (10 ** (ph - 6.1)), 1);
}
