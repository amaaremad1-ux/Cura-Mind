/**
 * Non-invasive liver fibrosis scores — published formulae only.
 *
 * Implemented here, verbatim from the originating papers:
 *   FIB-4   Sterling et al., Hepatology 2006;43:436-445
 *   APRI    Wai et al., Hepatology 2003;38:518-526 (cutoffs also per WHO 2015
 *           hepatitis guidance, which uses AST ULN = 40 U/L)
 *   NAFLD Fibrosis Score (NFS)  Angulo et al., Gastroenterology 2007;132:1129-1136
 *
 * HONESTY RULES
 * - These are arithmetic reproductions of published formulae, not fitted
 *   models. Nothing here was trained on any cohort.
 * - Every score carries its own `caveat`: these indices were derived in
 *   specific populations (FIB-4 largely HIV/HCV, APRI in HCV, NFS in biopsy-
 *   proven NAFLD) and their cutoffs lose accuracy when applied outside them.
 * - Values are returned as numbers plus an interpretation band so the UI can
 *   never silently drop the uncertainty.
 *
 * UNIT CONVENTIONS (the place this file would go wrong if it were sloppy)
 * - AST/ALT: U/L
 * - Platelets: x10^9/L (a.k.a. K/uL). Absolute counts per uL are auto-detected
 *   and divided by 1000.
 * - Albumin: g/dL. g/L values are auto-detected and divided by 10.
 * - Bilirubin: mg/dL. umol/L values are auto-detected and divided by 17.1.
 */

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Platelets supplied either as x10^9/L (20-1000) or absolute /uL (20000-1000000). */
export function normalisePlatelets(v) {
  const p = num(v);
  if (p == null || p <= 0) return null;
  return p > 1500 ? p / 1000 : p;
}

/** Albumin supplied either as g/dL (1-6) or g/L (10-60). */
export function normaliseAlbumin(v) {
  const a = num(v);
  if (a == null || a <= 0) return null;
  return a > 6 ? a / 10 : a;
}

/** Bilirubin supplied either as mg/dL (0.1-40) or umol/L (2-700). */
export function normaliseBilirubin(v) {
  const b = num(v);
  if (b == null || b < 0) return null;
  return b > 40 ? b / 17.1 : b;
}

const round = (v, dp = 2) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(dp)));

/**
 * FIB-4 = (Age x AST) / (Platelets x sqrt(ALT))
 * Platelets in x10^9/L. A zero or missing denominator yields null, not Infinity.
 */
export function calculateFib4({ age, ast, alt, platelets } = {}) {
  const a = num(age);
  const sAst = num(ast);
  const sAlt = num(alt);
  const plt = normalisePlatelets(platelets);

  const missing = [];
  if (a == null) missing.push('age');
  if (sAst == null) missing.push('ast');
  if (sAlt == null) missing.push('alt');
  if (plt == null) missing.push('platelets');

  let value = null;
  let band = 'Cannot compute';
  let tone = 'neutral';

  if (missing.length === 0) {
    if (sAlt <= 0 || plt <= 0) {
      band = 'Invalid — ALT and platelets must be greater than zero';
    } else {
      value = round((a * sAst) / (plt * Math.sqrt(sAlt)), 2);
      // Age >= 65 shifts the low-risk cutoff: 1.30 has poor specificity in
      // older adults, where 2.0 is the accepted lower bound (McPherson 2017).
      const lowCut = a >= 65 ? 2.0 : 1.3;
      if (value < lowCut) {
        band = a >= 65
          ? 'Low risk of advanced fibrosis (age-adjusted cutoff 2.0)'
          : 'Low risk of advanced fibrosis';
        tone = 'good';
      } else if (value <= 2.67) {
        band = 'Indeterminate — second-line testing indicated (elastography or ELF)';
        tone = 'warn';
      } else {
        band = 'High risk of advanced fibrosis (F3-F4)';
        tone = 'bad';
      }
    }
  }

  return {
    score: 'FIB-4',
    value,
    band,
    tone,
    missing,
    formula: 'FIB-4 = (Age × AST) / (Platelets × √ALT)',
    inputs: { age: a, ast: sAst, alt: sAlt, platelets: plt },
    lowCutoff: a != null && a >= 65 ? 2.0 : 1.3,
    highCutoff: 2.67,
    reference: 'Sterling et al., Hepatology 2006;43:436-445',
    caveat:
      'Derived mainly in HIV/HCV cohorts. Negative predictive value for advanced fibrosis is high (~90%) but positive predictive value is modest (~33-66%); a high FIB-4 confirms nothing on its own. In age ≥ 65 the 1.30 cutoff over-calls fibrosis, so 2.0 is used here.',
  };
}

/**
 * APRI = ((AST / AST_ULN) / Platelets[x10^9/L]) x 100
 * AST_ULN defaults to 40 U/L, the WHO 2015 convention. Supplying a
 * sex-specific or local ULN is allowed and is reported back.
 */
export function calculateApri({ ast, platelets, astUln = 40 } = {}) {
  const sAst = num(ast);
  const plt = normalisePlatelets(platelets);
  const uln = num(astUln);

  const missing = [];
  if (sAst == null) missing.push('ast');
  if (plt == null) missing.push('platelets');
  if (uln == null || uln <= 0) missing.push('astUln');

  let value = null;
  let band = 'Cannot compute';
  let tone = 'neutral';

  if (missing.length === 0) {
    if (plt <= 0) {
      band = 'Invalid — platelets must be greater than zero';
    } else {
      value = round(((sAst / uln) / plt) * 100, 2);
      if (value < 0.5) {
        band = 'Significant fibrosis unlikely';
        tone = 'good';
      } else if (value <= 1.5) {
        band = 'Indeterminate — no confident exclusion or confirmation';
        tone = 'warn';
      } else if (value <= 2.0) {
        band = 'Consistent with significant fibrosis / possible cirrhosis';
        tone = 'warn';
      } else {
        band = 'Highly suggestive of cirrhosis';
        tone = 'bad';
      }
    }
  }

  return {
    score: 'APRI',
    value,
    band,
    tone,
    missing,
    formula: 'APRI = ((AST / AST ULN) / Platelets) × 100',
    inputs: { ast: sAst, platelets: plt, astUln: uln },
    cutoffs: { excludeSignificant: 0.5, significant: 1.5, cirrhosis: 2.0 },
    reference: 'Wai et al., Hepatology 2003;38:518-526 · WHO 2015 (ULN 40 U/L)',
    caveat:
      'Performance is population-dependent: AUROC for cirrhosis ~0.87 in HCV but materially lower in NAFLD and in acute hepatitis, where AST spikes decouple the ratio from fibrosis. WHO recommends APRI > 2 for cirrhosis and > 1.5 for significant fibrosis in resource-limited settings.',
  };
}

/**
 * NAFLD Fibrosis Score (Angulo 2007):
 *   NFS = -1.675 + 0.037*Age + 0.094*BMI + 1.13*IFG_or_diabetes
 *         + 0.99*(AST/ALT) - 0.013*Platelets - 0.66*Albumin
 * IFG_or_diabetes is 1 when fasting glucose is impaired or diabetes is present.
 */
export function calculateNafldFibrosisScore({
  age,
  bmi,
  impairedGlucoseOrDiabetes,
  ast,
  alt,
  platelets,
  albumin,
} = {}) {
  const a = num(age);
  const b = num(bmi);
  const flag = impairedGlucoseOrDiabetes == null ? null : impairedGlucoseOrDiabetes ? 1 : 0;
  const sAst = num(ast);
  const sAlt = num(alt);
  const plt = normalisePlatelets(platelets);
  const alb = normaliseAlbumin(albumin);

  const missing = [];
  if (a == null) missing.push('age');
  if (b == null) missing.push('bmi');
  if (flag == null) missing.push('impairedGlucoseOrDiabetes');
  if (sAst == null) missing.push('ast');
  if (sAlt == null) missing.push('alt');
  if (plt == null) missing.push('platelets');
  if (alb == null) missing.push('albumin');

  let value = null;
  let band = 'Cannot compute';
  let tone = 'neutral';
  let ratio = null;

  if (missing.length === 0) {
    if (sAlt <= 0) {
      band = 'Invalid — ALT must be greater than zero';
    } else {
      ratio = round(sAst / sAlt, 3);
      value = round(
        -1.675 + 0.037 * a + 0.094 * b + 1.13 * flag + 0.99 * ratio - 0.013 * plt - 0.66 * alb,
        3,
      );
      if (value < -1.455) {
        band = 'Advanced fibrosis unlikely (NPV ~88-94%)';
        tone = 'good';
      } else if (value <= 0.675) {
        band = 'Indeterminate — elastography or biopsy required';
        tone = 'warn';
      } else {
        band = 'Advanced fibrosis (F3-F4) likely (PPV ~82-90%)';
        tone = 'bad';
      }
    }
  }

  return {
    score: 'NAFLD Fibrosis Score',
    value,
    band,
    tone,
    missing,
    astAltRatio: ratio,
    formula:
      'NFS = −1.675 + 0.037·Age + 0.094·BMI + 1.13·(IFG/diabetes) + 0.99·(AST/ALT) − 0.013·Platelets − 0.66·Albumin',
    inputs: { age: a, bmi: b, impairedGlucoseOrDiabetes: flag, ast: sAst, alt: sAlt, platelets: plt, albumin: alb },
    cutoffs: { low: -1.455, high: 0.675 },
    reference: 'Angulo et al., Gastroenterology 2007;132:1129-1136',
    caveat:
      'Validated only in biopsy-proven NAFLD. Accuracy falls sharply with age (over-calls fibrosis above 65), and the AST/ALT ratio inverts in advanced disease, so the score can rise as the liver fails. Under the 2023 Delphi nomenclature the same construct applies to MASLD.',
  };
}

/**
 * Runs all three scores and returns a concordance read-out. Discordance is
 * reported explicitly rather than averaged away — the three indices disagree
 * often, and a mean of them is not a published instrument.
 */
export function assessLiverFibrosis(input = {}) {
  const fib4 = calculateFib4(input);
  const apri = calculateApri(input);
  const nfs = calculateNafldFibrosisScore(input);
  const results = [fib4, apri, nfs];
  const computable = results.filter((r) => r.value != null);

  let concordance = 'Insufficient inputs';
  let concordanceTone = 'neutral';
  if (computable.length === results.length && computable.length > 0) {
    const highCount = computable.filter((r) => r.tone === 'bad').length;
    const lowCount = computable.filter((r) => r.tone === 'good').length;
    if (highCount === computable.length) {
      concordance = 'All three scores indicate advanced fibrosis';
      concordanceTone = 'bad';
    } else if (lowCount === computable.length) {
      concordance = 'All three scores argue against advanced fibrosis';
      concordanceTone = 'good';
    } else {
      concordance = 'Scores disagree — do not average them; proceed to elastography';
      concordanceTone = 'warn';
    }
  } else if (computable.length > 0) {
    concordance = `Only ${computable.length} of 3 scores computable with the supplied inputs`;
    concordanceTone = 'warn';
  }

  return {
    fib4,
    apri,
    nfs,
    results,
    concordance,
    concordanceTone,
    nextStep:
      'Any indeterminate or discordant result should be resolved with vibration-controlled transient elastography (FibroScan) or a serum ELF/FibroTest panel; biopsy remains the reference standard.',
  };
}
