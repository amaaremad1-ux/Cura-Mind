/**
 * Reproductive / carrier genetics — deterministic Mendelian and Bayesian
 * arithmetic for couple counselling.
 *
 * WHAT THIS IS
 * A transparent calculator. Every number it returns is either (a) a published
 * population carrier frequency, (b) a Mendelian transmission probability, or
 * (c) a Bayes update that combines the two with a stated panel detection rate.
 * The full arithmetic is returned alongside each result so the UI can show the
 * working rather than a verdict.
 *
 * WHAT THIS IS NOT
 * Not genetic counselling and not a substitute for it. Carrier frequencies vary
 * by ancestry, by region and by study; panel detection rates vary by laboratory
 * and by which mutations the panel actually covers. A negative panel result
 * reduces risk, it never removes it, and the residual figure depends entirely on
 * the sensitivity of the specific assay used — which is why sensitivity is an
 * explicit input everywhere in this file.
 */

export const INHERITANCE = {
  ar: 'Autosomal recessive',
  ad: 'Autosomal dominant',
  xlr: 'X-linked recessive',
  xld: 'X-linked dominant (premutation, anticipation)',
};

/**
 * Carrier frequencies are per-population priors, expressed as 1-in-N.
 * `panelDetection` is the approximate detection rate of a standard targeted
 * panel for that condition in that population — the single most important
 * number for residual-risk work, and the one most often quoted wrongly.
 */
export const CONDITIONS = [
  {
    id: 'cf',
    name: 'Cystic fibrosis (CFTR)',
    inheritance: 'ar',
    gene: 'CFTR',
    panelDetection: 0.90,
    detectionNote:
      '~90% for a 23-mutation ACMG panel in Northern European populations; materially LOWER (60-80%) in African, Hispanic and East Asian populations because the mutation spectrum differs. Full gene sequencing raises this.',
    populations: [
      { id: 'n-european', label: 'Northern European', carrierOneIn: 25 },
      { id: 'hispanic', label: 'Hispanic / Latino', carrierOneIn: 46 },
      { id: 'african', label: 'African / African-American', carrierOneIn: 65 },
      { id: 'asian', label: 'East Asian', carrierOneIn: 90 },
    ],
    severity:
      'Life-limiting multisystem disease. Median predicted survival now exceeds 40 years in high-income settings with CFTR modulator access, but modulator eligibility depends on genotype.',
  },
  {
    id: 'sma',
    name: 'Spinal muscular atrophy (SMN1)',
    inheritance: 'ar',
    gene: 'SMN1',
    panelDetection: 0.92,
    detectionNote:
      '~90-95%: dosage assays detect SMN1 exon 7 deletion but miss the ~5% of carriers with a 1+1 genotype (one deletion plus one point mutation on the same allele). Silent carriers with 2 copies on one allele are not detected at all.',
    populations: [{ id: 'panethnic', label: 'All ancestries (pan-ethnic)', carrierOneIn: 50 }],
    severity:
      'Type 1 is fatal or ventilation-dependent before age 2 without treatment. Disease-modifying therapies exist but must be given pre-symptomatically to change the trajectory.',
  },
  {
    id: 'taysachs',
    name: 'Tay-Sachs disease (HEXA)',
    inheritance: 'ar',
    gene: 'HEXA',
    panelDetection: 0.98,
    detectionNote:
      '~98% in Ashkenazi Jewish populations using combined enzyme assay plus targeted DNA testing. Enzyme testing alone is preferable in non-Ashkenazi populations, where the DNA mutation spectrum is heterogeneous and panel detection falls.',
    populations: [
      { id: 'ashkenazi', label: 'Ashkenazi Jewish', carrierOneIn: 27 },
      { id: 'frenchcanadian', label: 'French Canadian / Cajun', carrierOneIn: 150 },
      { id: 'general', label: 'General population', carrierOneIn: 250 },
    ],
    severity: 'Infantile-onset neurodegeneration, fatal usually before age 4. No disease-modifying treatment.',
  },
  {
    id: 'sickle',
    name: 'Sickle cell disease (HBB)',
    inheritance: 'ar',
    gene: 'HBB',
    panelDetection: 0.95,
    detectionNote:
      'Haemoglobin electrophoresis / HPLC detects the HbS and HbC traits reliably; the residual 5% reflects rare variants and the HbS/beta-thalassaemia compound states that a simple trait screen can misclassify.',
    populations: [
      { id: 'african', label: 'African / African-American', carrierOneIn: 12 },
      { id: 'mediterranean', label: 'Mediterranean / Middle Eastern', carrierOneIn: 50 },
      { id: 'indian', label: 'Indian subcontinent', carrierOneIn: 50 },
    ],
    severity:
      'Chronic pain, acute chest syndrome, stroke risk and progressive organ damage. Curative by allogeneic transplant or approved gene therapy in selected patients.',
  },
  {
    id: 'betathal',
    name: 'Beta-thalassaemia (HBB)',
    inheritance: 'ar',
    gene: 'HBB',
    panelDetection: 0.90,
    detectionNote:
      'HPLC plus targeted DNA; detection falls for silent/mild beta+ alleles that present with normal or near-normal MCV and HbA2.',
    populations: [
      { id: 'mediterranean', label: 'Mediterranean', carrierOneIn: 7 },
      { id: 'seasian', label: 'South-East Asian', carrierOneIn: 12 },
      { id: 'indian', label: 'Indian subcontinent', carrierOneIn: 25 },
    ],
    severity: 'Transfusion-dependent anaemia with iron overload; curable by transplant in selected patients.',
  },
  {
    id: 'fragilex',
    name: 'Fragile X syndrome (FMR1 premutation)',
    inheritance: 'xld',
    gene: 'FMR1',
    panelDetection: 0.99,
    detectionNote:
      'Triplet-repeat sizing detects premutation (55-200 CGG) and full mutation (>200) alleles directly; the residual reflects mosaicism and rare point mutations that do not expand the repeat.',
    populations: [{ id: 'general', label: 'Female carriers, general population', carrierOneIn: 200 }],
    severity:
      'Premutation carriers are unaffected or mildly affected but at risk of FXTAS and primary ovarian insufficiency; expansion to a full mutation during maternal transmission causes Fragile X syndrome, the commonest inherited cause of intellectual disability.',
  },
  {
    id: 'g6pd',
    name: 'G6PD deficiency',
    inheritance: 'xlr',
    gene: 'G6PD',
    panelDetection: 0.85,
    detectionNote:
      'Enzyme assay detects hemizygous males and severely affected females well; heterozygous females with skewed lyonisation are frequently missed because total enzyme activity falls inside the reference range.',
    populations: [
      { id: 'african', label: 'African (male hemizygote frequency)', carrierOneIn: 10 },
      { id: 'mediterranean', label: 'Mediterranean / Middle Eastern (male)', carrierOneIn: 25 },
    ],
    severity:
      'Episodic haemolysis triggered by fava beans, infection and oxidant drugs. Usually manageable once triggers are known, but the drug list is long and non-obvious.',
  },
  {
    id: 'fh',
    name: 'Familial hypercholesterolaemia (LDLR/APOB/PCSK9)',
    inheritance: 'ad',
    gene: 'LDLR, APOB, PCSK9',
    panelDetection: 0.80,
    detectionNote:
      '~60-80% of clinical FH has an identifiable pathogenic variant; a negative panel therefore does NOT exclude FH, which remains a clinical and biochemical diagnosis (Dutch Lipid Clinic Network score).',
    populations: [{ id: 'general', label: 'All ancestries (heterozygous)', carrierOneIn: 250 }],
    severity:
      'Untreated LDL-C exposure from birth; first coronary event commonly in the 4th-5th decade in men and 5th-6th in women. Highly treatable if identified.',
  },
];

export function conditionById(id) {
  return CONDITIONS.find((c) => c.id === id) ?? null;
}

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : null);
const pct = (v, dp = 2) => (Number.isFinite(v) ? Number((v * 100).toFixed(dp)) : null);
const oneIn = (p) => (p > 0 ? Math.round(1 / p) : null);

/**
 * Prior carrier probability for one person.
 *
 * `familyStatus` adjusts the population prior:
 *   none           -> population prior
 *   affected-sib   -> 2/3 for AR (the classic unaffected-sibling calculation:
 *                     of the three equally likely unaffected genotypes AA, Aa, aA
 *                     two are carrier)
 *   affected-child -> 1 (an unaffected parent of an affected child with an AR
 *                     condition is an obligate carrier, barring non-paternity,
 *                     de novo events or uniparental disomy)
 *   affected-parent (AD) -> 1/2 before testing
 */
export function priorCarrierProbability({ condition, familyStatus = 'none' }) {
  const populationCarrier = 1 / condition.populationOneIn;
  let prior = populationCarrier;
  let basis = `Population prior 1 in ${condition.populationOneIn}`;

  if (condition.inheritance === 'ar') {
    if (familyStatus === 'affected-sib') { prior = 2 / 3; basis = 'Unaffected sibling of an affected individual — Mendelian 2/3'; }
    else if (familyStatus === 'affected-child') { prior = 1; basis = 'Unaffected parent of an affected child — obligate carrier'; }
  } else if (condition.inheritance === 'ad') {
    if (familyStatus === 'affected-parent') { prior = 1 / 2; basis = 'Offspring of an affected individual — Mendelian 1/2'; }
    else if (familyStatus === 'affected-sib') { prior = 1 / 2; basis = 'Sibling of an affected individual in a dominant pedigree — 1/2 (assumes an affected parent)'; }
  } else if (condition.inheritance === 'xlr') {
    if (familyStatus === 'affected-son') { prior = 2 / 3; basis = 'Mother of one affected son, no other family history — classic 2/3 prior'; }
    else if (familyStatus === 'affected-brother') { prior = 1 / 4; basis = 'Sister of an affected male with no other family history: P(mother is a carrier) ≈ 1/2, and a carrier mother transmits to a daughter with P = 1/2, so 1/2 × 1/2 = 1/4. If the mother is an obligate carrier (two affected sons, or an affected maternal uncle) this rises to 1/2 — record which pedigree applies.'; }
  } else if (condition.inheritance === 'xld') {
    if (familyStatus === 'affected-child') { prior = 1; basis = 'Mother of a child with a full mutation — obligate premutation or full-mutation carrier'; }
  }

  return { prior: round(prior, 5), basis, populationCarrier: round(populationCarrier, 5) };
}

/**
 * Bayes update after a panel result.
 *   posterior = prior × (1 − detection)  /  [ prior × (1 − detection) + (1 − prior) ]
 * for a NEGATIVE result. A POSITIVE result yields posterior = 1 (carrier),
 * because a positive on a validated assay is not discounted here — the
 * residual-risk conversation only applies to negatives.
 */
export function residualRiskAfterNegativePanel({ prior, detection }) {
  const fn = prior * (1 - detection);
  const tn = (1 - prior) * 1;
  const posterior = fn + tn === 0 ? 0 : fn / (fn + tn);
  return {
    posterior: round(posterior, 6),
    posteriorPct: pct(posterior, 4),
    posteriorOneIn: oneIn(posterior),
    detection,
    arithmetic: `posterior = (prior × (1 − detection)) / (prior × (1 − detection) + (1 − prior)) = (${round(prior, 5)} × ${round(1 - detection, 3)}) / (${round(prior, 5)} × ${round(1 - detection, 3)} + ${round(1 - prior, 5)}) = ${round(posterior, 6)}`,
    reduction: prior > 0 ? pct(1 - posterior / prior, 2) : null,
  };
}

/**
 * Couple risk for one pregnancy.
 *
 * AR:  P(both carriers) × 1/4
 * AD:  P(affected partner transmits) = P(partner carries) × 1/2
 * XLR: only maternal carrier status matters for affected sons:
 *      P(mother carrier) × 1/2 for an affected son, × 1/2 for a carrier daughter
 * XLD (FMR1): P(mother premutation) × expansion risk, which is repeat-length
 *      dependent and therefore NOT computed here — flagged for counselling.
 */
export function coupleRiskPerPregnancy({ condition, partnerA, partnerB }) {
  const inh = condition.inheritance;
  const a = partnerA.posterior ?? partnerA.prior;
  const b = partnerB.posterior ?? partnerB.prior;

  if (inh === 'ar') {
    const bothCarriers = a * b;
    const affected = bothCarriers * 0.25;
    return {
      inheritance: INHERITANCE.ar,
      affectedPerPregnancy: round(affected, 6),
      affectedPct: pct(affected, 4),
      affectedOneIn: oneIn(affected),
      carrierOffspringPct: pct(bothCarriers * 0.5, 4),
      unaffectedNonCarrierPct: pct(bothCarriers * 0.25, 4),
      arithmetic: `P(both carriers) = ${round(a, 5)} × ${round(b, 5)} = ${round(bothCarriers, 5)}; P(affected) = ${round(bothCarriers, 5)} × 1/4 = ${round(affected, 6)}`,
      note: 'Each pregnancy is an independent event. Having one affected child does not change the risk for the next.',
    };
  }

  if (inh === 'ad') {
    const atRisk = Math.max(a, b);
    const affected = atRisk * 0.5;
    return {
      inheritance: INHERITANCE.ad,
      affectedPerPregnancy: round(affected, 6),
      affectedPct: pct(affected, 4),
      affectedOneIn: oneIn(affected),
      arithmetic: `P(at-risk partner carries) = ${round(atRisk, 5)}; P(transmission) = 1/2; P(affected child) = ${round(affected, 6)}`,
      note: 'Dominant transmission does not depend on the other partner\'s status, so the couple figure is driven by whichever partner carries the variant. Reduced penetrance and variable expressivity mean an inheriting child is not guaranteed to be affected.',
    };
  }

  if (inh === 'xlr') {
    // Maternal carrier status drives X-linked recessive risk. partnerA is the
    // person who can transmit an X to a son; the caller decides who that is.
    const maternal = a;
    const affectedSon = maternal * 0.5;
    return {
      inheritance: INHERITANCE.xlr,
      affectedPerPregnancy: round(affectedSon, 6),
      affectedPct: pct(affectedSon, 4),
      affectedOneIn: oneIn(affectedSon),
      affectedSonGivenMale: pct(0.5 * maternal, 4),
      carrierDaughterGivenFemale: pct(0.5 * maternal, 4),
      arithmetic: `P(mother carrier) = ${round(maternal, 5)}; P(affected son) = ${round(maternal, 5)} × 1/2 = ${round(affectedSon, 6)}; P(carrier daughter) = same`,
      note: 'Risk is sex-specific: sons of a carrier mother have a 1-in-2 chance of being affected, daughters a 1-in-2 chance of being carriers. Daughters are rarely affected unless the father is also affected or lyonisation is extremely skewed.',
    };
  }

  return {
    inheritance: INHERITANCE.xld,
    affectedPerPregnancy: null,
    affectedPct: null,
    affectedOneIn: null,
    arithmetic: 'Not computed — expansion risk depends on the maternal CGG repeat length, which is a measured value, not a population prior.',
    note: 'FMR1 premutation expansion to a full mutation during maternal transmission is repeat-length dependent: roughly 0% expansion below 60 repeats, rising steeply above 90. The couple figure cannot be produced without the actual repeat size, so this calculator refuses to invent one. Refer for repeat sizing and counselling.',
  };
}

/**
 * Reproductive options with their real limitations. Ordered from least to most
 * intervention; none is presented as the recommendation.
 */
export const REPRODUCTIVE_OPTIONS = [
  {
    id: 'natural',
    label: 'Natural conception, no testing',
    detail: 'No intervention. Appropriate for many couples once the risk is quantified and understood.',
    limitation: 'Risk is accepted, not reduced.',
  },
  {
    id: 'prenatal',
    label: 'Natural conception with prenatal diagnosis',
    detail: 'Chorionic villus sampling at 10-13 weeks or amniocentesis from 15 weeks, with the option to continue or terminate an affected pregnancy.',
    limitation: 'Procedure-related miscarriage risk is roughly 1 in 300 to 1 in 500 with modern technique. Results arrive after the first trimester, and the couple must have decided in advance what result would change their management.',
  },
  {
    id: 'pgtm',
    label: 'IVF with preimplantation genetic testing for monogenic disease (PGT-M)',
    detail: 'Embryos are biopsied at blastocyst stage and only unaffected embryos are transferred.',
    limitation: 'Requires IVF: cost, ovarian stimulation, and a live-birth rate per cycle well below 100%. Allele dropout and recombination mean PGT-M is not error-free — confirmatory prenatal testing is still recommended. Requires a known familial variant, so it is not available to couples whose only information is a positive screening panel without a defined mutation.',
  },
  {
    id: 'donor',
    label: 'Donor gametes or embryo adoption',
    detail: 'Removes the transmitting partner\'s genetic contribution.',
    limitation: 'Donors are themselves screened, and screening panels have the same detection-rate limits described above.',
  },
  {
    id: 'none',
    label: 'Adoption or no children',
    detail: 'Equally valid choices that a risk calculator should never rank below the others.',
    limitation: 'Not a medical option and not a failure of medicine.',
  },
];

/** Full work-up for one couple across selected conditions. */
export function assessCouple({ conditionIds, partnerA, partnerB }) {
  // A partner may supply either a fixed `ancestryId` or an `ancestryResolver`
  // function, because the population list differs per condition and the UI
  // stores one choice per condition per partner.
  const ancestryIdFor = (partner, condition) => {
    if (typeof partner.ancestryResolver === 'function') return partner.ancestryResolver(condition) ?? null;
    return partner.ancestryId ?? null;
  };

  const rows = conditionIds
    .map((id) => conditionById(id))
    .filter(Boolean)
    .map((condition) => {
      const a = evaluatePartner({ condition, ...partnerA, ancestryId: ancestryIdFor(partnerA, condition) });
      const b = evaluatePartner({ condition, ...partnerB, ancestryId: ancestryIdFor(partnerB, condition) });
      const couple = coupleRiskPerPregnancy({ condition, partnerA: a, partnerB: b });
      return { condition, partnerA: a, partnerB: b, couple };
    });

  const jointAr = rows
    .filter((r) => r.condition.inheritance === 'ar' && r.couple.affectedPerPregnancy != null)
    .reduce((acc, r) => acc * (1 - r.couple.affectedPerPregnancy), 1);

  return {
    rows,
    jointAr: {
      atLeastOneAffectedPct: pct(1 - jointAr, 4),
      arithmetic: rows
        .filter((r) => r.condition.inheritance === 'ar' && r.couple.affectedPerPregnancy != null)
        .map((r) => `${r.condition.id} ${(r.couple.affectedPct ?? 0)}%`)
        .join(', ') || 'no autosomal-recessive conditions selected',
      note: 'Computed as 1 − Π(1 − risk) across the selected autosomal-recessive conditions, which assumes independence. Conditions in linkage disequilibrium or sharing a gene (HbS and beta-thalassaemia both sit in HBB) are NOT independent and must not be combined this way.',
    },
  };
}

/** One partner: prior → optional panel update → posterior. */
export function evaluatePartner({ condition, ancestryId = null, familyStatus = 'none', tested = 'untested', detectionOverride = null }) {
  const population = ancestryId
    ? (condition.populations.find((p) => p.id === ancestryId) ?? condition.populations[0])
    : condition.populations[0];

  const base = { ...condition, populationOneIn: population.carrierOneIn, populationLabel: population.label };
  const { prior, basis } = priorCarrierProbability({ condition: base, familyStatus });
  const detection = detectionOverride == null ? condition.panelDetection : detectionOverride;

  if (tested === 'positive') {
    return {
      prior,
      priorBasis: basis,
      posterior: 1,
      detection,
      detectionNote: condition.detectionNote,
      populationLabel: population.label,
      result: 'Carrier / affected genotype identified',
      arithmetic: 'Positive on a validated assay — treated as carrier. Detection rate is irrelevant to a positive result.',
    };
  }
  if (tested === 'negative') {
    const r = residualRiskAfterNegativePanel({ prior, detection });
    return {
      prior,
      priorBasis: basis,
      posterior: r.posterior,
      detection,
      detectionNote: condition.detectionNote,
      populationLabel: population.label,
      result: `Residual carrier risk 1 in ${r.posteriorOneIn} (${r.posteriorPct}%)`,
      arithmetic: r.arithmetic,
      reductionPct: r.reduction,
    };
  }
  return {
    prior,
    priorBasis: basis,
    posterior: prior,
    detection,
    detectionNote: condition.detectionNote,
    populationLabel: population.label,
    result: `Untested — prior risk 1 in ${oneIn(prior)} (${pct(prior, 3)}%)`,
    arithmetic: 'No test performed, so the prior stands unchanged.',
  };
}
