/**
 * Céline OS — Smart Clinical Trial & Precision Therapy Matcher.
 *
 * Deterministic teaching matcher: the omni-diagnosis top category + the
 * subject's gene list score a small demo trial/therapy catalogue. Scores are
 * transparent (category hit + gene hit + risk-band nudges) and every match
 * lists its reasons. Demo catalogue — not medical advice, not enrollment.
 */

export const TRIAL_DB = [
  { id: 'NCT-ONC-041', title: 'KRAS-G12C targeted adjuvant study', phase: 'Phase II', targets: ['onco'], genes: ['KRAS'], therapy: 'Sotorasib-class inhibitor', modality: 'Targeted therapy', location: 'Multi-center (demo)', status: 'Recruiting' },
  { id: 'NCT-ONC-118', title: 'BRCA-PARP maintenance cohort', phase: 'Phase III', targets: ['onco', 'genetic'], genes: ['BRCA1', 'BRCA2'], therapy: 'Olaparib-class PARP inhibitor', modality: 'Precision therapy', location: 'Multi-center (demo)', status: 'Recruiting' },
  { id: 'NCT-INF-207', title: 'IL-6 blockade in hyperinflammation', phase: 'Phase II', targets: ['infectious'], genes: ['IL6'], therapy: 'Tocilizumab-class IL-6R blocker', modality: 'Immunomodulator', location: 'ICU network (demo)', status: 'Recruiting' },
  { id: 'NCT-INF-312', title: 'Host-response sepsis stratification', phase: 'Observational', targets: ['infectious'], genes: ['TLR4', 'TNF', 'MYD88'], therapy: 'Biomarker-guided bundle', modality: 'Stratification', location: 'Registry (demo)', status: 'Recruiting' },
  { id: 'NCT-GEN-055', title: 'APOL1 renal-risk natural history', phase: 'Observational', targets: ['genetic', 'metabolic'], genes: ['APOL1', 'UMOD'], therapy: 'Surveillance + APOL1 inhibitor track', modality: 'Natural history', location: 'Registry (demo)', status: 'Recruiting' },
  { id: 'NCT-MET-089', title: 'SGLT2i renal-preservation arm', phase: 'Phase III', targets: ['metabolic'], genes: ['ACE', 'UMOD'], therapy: 'Dapagliflozin-class SGLT2i', modality: 'Targeted therapy', location: 'Multi-center (demo)', status: 'Recruiting' },
  { id: 'NCT-MET-134', title: 'Intensive glycemic tele-management', phase: 'Phase IV', targets: ['metabolic'], genes: [], therapy: 'CGM + tele-titration protocol', modality: 'Digital therapeutic', location: 'Remote (demo)', status: 'Recruiting' },
  { id: 'NCT-GEN-201', title: 'NOD2 Crohn’s precision dosing', phase: 'Phase II', targets: ['genetic', 'infectious'], genes: ['NOD2'], therapy: 'Anti-TNF dose-by-genotype', modality: 'Pharmacogenomic', location: 'Multi-center (demo)', status: 'Active, not recruiting' },
];

export const PRECISION_THERAPIES = [
  { id: 'RX-EGFR', label: 'EGFR-TKI track', for: ['onco'], genes: ['EGFR'], note: 'Teaching option for EGFR-flagged profiles.' },
  { id: 'RX-CYP', label: 'CYP450-guided dosing', for: ['genetic', 'metabolic'], genes: ['CYP2C19', 'CYP2D6'], note: 'Links to the Pharmacogenomics matrix module.' },
  { id: 'RX-ACE', label: 'ACE-pathway optimization', for: ['metabolic'], genes: ['ACE'], note: 'Hemodynamic teaching correlate.' },
  { id: 'RX-IL6', label: 'Cytokine-pathway review', for: ['infectious'], genes: ['IL6', 'TNF'], note: 'Pairs with the Immune Guard panel.' },
];

const norm = (s) => String(s ?? '').toUpperCase();

/**
 * @param {object} args { categoryId, risk, genes: [{gene}], symptomText }
 */
export function matchTrials({ categoryId = null, risk = 0, genes = [] } = {}) {
  const have = new Set((genes ?? []).map((g) => norm(g.gene ?? g)));
  return TRIAL_DB.map((t) => {
    let score = 8;
    const reasons = [`Base teaching prior +8`];
    if (categoryId && t.targets.includes(categoryId)) {
      score += 45;
      reasons.push(`Etiology hit (+45): trial targets “${categoryId}”.`);
    } else if (categoryId) {
      score -= 4;
      reasons.push('Different primary etiology (−4).');
    }
    const geneHits = t.genes.filter((g) => have.has(norm(g)));
    if (geneHits.length) {
      score += 20 * geneHits.length;
      reasons.push(`Gene overlap (+${20 * geneHits.length}): ${geneHits.join(', ')}.`);
    }
    if (risk >= 50 && t.phase.startsWith('Phase')) {
      score += 8;
      reasons.push('Higher severity nudges interventional arms (+8).');
    }
    if (t.status !== 'Recruiting') {
      score -= 12;
      reasons.push('Not currently recruiting (−12).');
    }
    return { ...t, score: Math.max(1, Math.min(99, score)), reasons, geneHits };
  }).sort((a, b) => b.score - a.score);
}

export function matchPrecisionTherapies({ categoryId = null, genes = [] } = {}) {
  const have = new Set((genes ?? []).map((g) => norm(g.gene ?? g)));
  return PRECISION_THERAPIES.map((t) => {
    const cat = categoryId && t.for.includes(categoryId);
    const gh = t.genes.filter((g) => have.has(norm(g)));
    return { ...t, score: (cat ? 50 : 10) + gh.length * 20, geneHits: gh, matched: Boolean(cat || gh.length) };
  }).sort((a, b) => b.score - a.score);
}

export const TRIAL_METHOD = 'Deterministic teaching scores (category + gene overlap). Demo catalogue — not enrollment advice.';
