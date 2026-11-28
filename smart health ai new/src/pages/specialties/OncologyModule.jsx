/**
 * Oncology module (`/modules/oncology`) — module 02 of the specialty expansion
 * of the 13-module clinical suite, modelled on CardiologyModule.
 *
 * WHAT IS ACTUALLY COMPUTED HERE, AND FROM WHERE
 * ----------------------------------------------
 * 1. Performance status: ECOG 0-5 (Oken et al., Am J Clin Oncol 1982;5:649-55,
 *    the ECOG-ACRIN wording) with the published ECOG↔Karnofsky crosswalk
 *    (KPS anchors from Karnofsky & Burchenal 1948). The crosswalk is presented
 *    as an approximation because the scales were never designed to be
 *    interchangeable and boundary cells (KPS 70, KPS 50) straddle ECOG levels.
 * 2. Carboplatin dose by the Calvert formula: dose (mg) = AUC × (GFR + 25)
 *    (Calvert et al., J Clin Oncol 1989;7:1748-56 — derived against MEASURED
 *    51Cr-EDTA clearance). GFR is estimated here with the race-free CKD-EPI
 *    2021 creatinine equation (Inker et al., NEJM 2021;385:1737-49:
 *    eGFR = 142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1.200 × 0.9938^Age × 1.012[female],
 *    κ = 0.7 F / 0.9 M, α = −0.241 F / −0.302 M). Because estimated GFR
 *    overestimates true GFR at the high end, regulatory and consensus guidance
 *    (FDA 2010 carboplatin dosing communication; subsequent expert consensus)
 *    caps the GFR term at 125 mL/min. BOTH the uncapped and the capped dose are
 *    computed and the milligram difference is displayed.
 * 3. Body-surface-area dosing: Mosteller BSA = √(cm × kg / 3600) (Mosteller,
 *    NEJM 1987;317:1098) and Du Bois BSA = 0.007184 × cm^0.725 × kg^0.425
 *    (Du Bois & Du Bois, Arch Intern Med 1916;17:863-71), with the percentage
 *    divergence and the mg difference it produces on a 150 mg/m² drug.
 * 4. Febrile-neutropenia risk by the MASCC index with the original item weights
 *    (max 26; score ≥ 21 = low risk). Outcome rates are cohort averages from
 *    the Klastersky derivation series (n = 756 febrile-neutropenia episodes):
 *    serious complications ≈ 5 % in low-risk vs ≈ 24 % in high-risk patients —
 *    the basis of the rule that only low-risk patients are candidates for oral
 *    outpatient therapy.
 * 5. CTCAE v5.0 toxicity grading (NCI-CTEP, published 27 Nov 2017) implemented
 *    as functions with the real thresholds for neutropenia (with the automatic
 *    grade-3 febrile-neutropenia event), thrombocytopenia, anaemia, diarrhoea,
 *    oral mucositis and ALT/AST rise as multiples of ULN — each grade paired
 *    with the conventional dose-modification consequence.
 * 6. RECIST 1.1 response classification (Eisenhauer et al., Eur J Cancer
 *    2009;45:228-47) computed from the sum of longest diameters: CR / PR
 *    (≥ 30 % decrease) / PD (≥ 20 % increase AND ≥ 5 mm absolute increase, or
 *    unequivocal non-target progression) / SD, shown side by side with what
 *    iRECIST (Seymour et al., Lancet Oncol 2017;18:e143-e152) calls the same
 *    scan — the page's two-classifications-disagree moment.
 * 7. Tumour lysis syndrome by Cairo-Bishop (Cairo & Bishop, Br J Haematol
 *    2004;127:3-11): laboratory TLS = ≥ 2 of urate ≥ 476 µmol/L (8 mg/dL),
 *    K⁺ ≥ 6.0 mmol/L, phosphate ≥ 1.45 mmol/L (adults), Ca²⁺ ≤ 1.75 mmol/L, or
 *    a ≥ 25 % change in any of those from baseline, within 3 days before to
 *    7 days after starting therapy; clinical TLS = laboratory TLS plus raised
 *    creatinine (≥ 1.5 × ULN), arrhythmia/sudden death, or seizure. Risk
 *    stratification and prophylaxis follow Coiffier et al., J Clin Oncol
 *    2008;26:2767-78.
 * 8. Antiemetic prophylaxis by emetogenic-risk tier with the FONO incidence
 *    bands (≥ 90 % / 30-90 % / 10-30 % / < 10 %) and guideline regimens
 *    (Hesketh et al., JCO 2011 ASCO update; Roila et al., Ann Oncol 2016
 *    MASCC/ESMO update — which reclassified carboplatin AUC ≥ 4 as HIGH risk;
 *    four-drug regimen evidence Navari et al., NEJM 2016;374:135-42;
 *    breakthrough olanzapine Navari et al., J Support Oncol 2013;11:59-64).
 *
 * WHAT IS DELIBERATELY NOT COMPUTED
 * ---------------------------------
 *  - CISNE (Carbone et al., J Clin Oncol 2010), the solid-tumour-specific
 *    febrile-neutropenia alternative, is NOT implemented: its item weights
 *    cannot be transcribed here from the primary paper with confidence, and a
 *    mis-weighted score is worse than an absent one. It is described instead.
 *  - No AJCC TNM staging: staging requires pathology and imaging that do not
 *    exist on this platform.
 *  - No molecular tumour board: EGFR/ALK/PD-L1/TMB/HRD-driven therapy choice
 *    is out of scope (see the Onco-Immune Matchmaker page elsewhere).
 *  - No pharmacokinetic simulation beyond the Calvert formula; no cystatin-C
 *    GFR, no dosing on dialysis/CRRT; no agent-specific hepatic dose rules.
 *  - No survival curves, nomograms or lifetime predictions of any kind.
 *  - Paediatric thresholds are excluded (TLS phosphate cut-off here is the
 *    adult one; CTCAE paediatric conventions differ).
 *
 * HONESTY CONSTRAINTS: every rate below is a cohort average transcribed from a
 * published table and applied to a synthetic patient. "ULN" and "LLN" are
 * assay-specific; assumed reference limits are stated on the page where they
 * are used. Nothing here is validated on this platform's data and nothing here
 * replaces a clinician.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);
const f0 = (n) => Math.round(Number(n));

/* -------------------------------------------------- assumed reference limits
 * LLN/ULN are assay-specific. These page-level assumptions are displayed
 * wherever a grade depends on them:
 *  - ANC LLN 1.8 ×10⁹/L, platelet LLN 150 ×10⁹/L
 *  - Hb LLN 12.0 g/dL (female) / 13.5 g/dL (male)
 *  - ALT ULN taken as 1.0 × because the input is already "× ULN"
 */
const ANC_LLN = 1.8;
const PLT_LLN = 150;
const HB_LLN_F = 12.0;
const HB_LLN_M = 13.5;
const GFR_CAP = 125; // mL/min — FDA/consensus cap when eGFR feeds Calvert
const FLAT_DOSE_EXAMPLE = 150; // mg/m² reference drug for the BSA divergence

/* -------------------------------------------------- performance status */

/** ECOG 0-5 descriptors (Oken 1982 / ECOG-ACRIN wording). Index = ECOG level. */
const ECOG_DESCRIPTORS = [
  'Fully active, able to carry on all pre-disease performance without restriction',
  'Restricted in physically strenuous activity but ambulatory and able to carry out work of a light or sedentary nature, e.g. light house work, office work',
  'Ambulatory and capable of all self-care but unable to carry out any work activities; up and about more than 50 % of waking hours',
  'Capable of only limited self-care; confined to bed or chair more than 50 % of waking hours',
  'Completely disabled; cannot carry on any self-care; totally confined to bed or chair',
  'Dead',
];

/** Published ECOG↔Karnofsky crosswalk. Approximate by construction: the
 *  boundary cells (KPS 70, KPS 50) are scored inconsistently between scales. */
const ECOG_KPS_CROSSWALK = [
  { ecog: 0, kps: '100-90', kpsAnchor: '100 normal, no complaints · 90 normal activity with mild symptoms' },
  { ecog: 1, kps: '80-70', kpsAnchor: '80 normal activity with effort · 70 cares for self, unable to do normal activity or active work' },
  { ecog: 2, kps: '60-50', kpsAnchor: '60 occasional assistance, most personal needs met · 50 considerable assistance and frequent medical care' },
  { ecog: 3, kps: '40-30', kpsAnchor: '40 disabled, requires special care and assistance · 30 severely disabled, hospitalisation indicated but death not imminent' },
  { ecog: 4, kps: '20-10', kpsAnchor: '20 very sick, active supportive treatment necessary · 10 moribund, fatal processes progressing rapidly' },
  { ecog: 5, kps: '0', kpsAnchor: '0 dead' },
];

/* -------------------------------------------------- MASCC burden-of-illness */

/** Burden-of-febrile-neutropenia-illness item: slider value → {short, points}. */
const MASCC_BURDEN = [
  { short: 'no or mild symptoms', points: 5 },
  { short: 'moderate symptoms', points: 3 },
  { short: 'severe symptoms', points: 0 },
];

/**
 * MASCC outcomes — cohort averages from the Klastersky derivation series
 * (n = 756 febrile-neutropenia episodes). Serious-complication rate ≈ 5 % in
 * low-risk (score ≥ 21) vs ≈ 24 % in high-risk patients. The cells just
 * either side of the 21 cut-off are sparse in the derivation, so a score of
 * 20-21 should not be read as a precise probability boundary.
 */
const MASCC_OUTCOMES = [
  { key: 'low', band: 'Score ≥ 21 — low risk', complications: '≈ 5 %', management: 'Candidate for oral outpatient therapy (e.g. ciprofloxacin + amoxicillin-clavulanate) with 24-h review access, IF institutional pathway and home support exist' },
  { key: 'high', band: 'Score < 21 — high risk', complications: '≈ 24 %', management: 'Admit; IV anti-pseudomonal β-lactam monotherapy (piperacillin-tazobactam, cefepime or meropenem); escalate for MD risk, organ dysfunction or persistent fever' },
];

/* -------------------------------------------------- CTCAE v5.0 graders
 * Functions, not tables: each returns {grade, shown, consequence}. Thresholds
 * transcribed from CTCAE v5.0 (NCI-CTEP, 27 Nov 2017). Grade-3/4
 * thrombocytopenia carries clinical qualifiers (bleeding, transfusion) in the
 * original; count-only grading is an approximation and is labelled as one.
 */

function neutropeniaGrade(anc, fever) {
  if (fever && anc < 1.0) {
    return {
      key: 'fn', term: 'Febrile neutropenia', grade: 3, tone: 'crit',
      shown: `ANC ${f1(anc)} ×10⁹/L + fever ≥ 38.3 °C once (or ≥ 38.0 °C sustained 1 h)`,
      consequence: 'Medical emergency: blood cultures, first broad-spectrum antibiotic dose within 60 min of triage, risk-score only AFTERWARDS to decide where care is given. Hold antineoplastic therapy; G-CSF is adjunctive, never a substitute for antibiotics; dose-reduce the next cycle.',
    };
  }
  if (anc < 0.5) {
    return { key: 'neut', term: 'Neutropenia', grade: 4, tone: 'crit', shown: `ANC ${f1(anc)} ×10⁹/L (< 0.5)`, consequence: 'Hold until ANC ≥ 1.0-1.5; resume one dose level lower (commonly 75 %); G-CSF secondary prophylaxis per ASCO/ESMO; protective precautions, low threshold for admission on any fever.' };
  }
  if (anc < 1.0) {
    return { key: 'neut', term: 'Neutropenia', grade: 3, tone: 'crit', shown: `ANC ${f1(anc)} ×10⁹/L (< 1.0-0.5)`, consequence: 'Day-of-treatment ANC threshold is usually 1.0-1.5 ×10⁹/L — hold or delay the cycle; consider G-CSF prophylaxis if the regimen FN risk is ≥ 20 % or a prior FN event occurred.' };
  }
  if (anc < 1.5) {
    return { key: 'neut', term: 'Neutropenia', grade: 2, tone: 'warn', shown: `ANC ${f1(anc)} ×10⁹/L (< 1.5-1.0)`, consequence: 'Most protocols proceed with full dose and recheck before the next cycle; some protocols delay at ANC < 1.0-1.5 on treatment days.' };
  }
  if (anc < ANC_LLN) {
    return { key: 'neut', term: 'Neutropenia', grade: 1, tone: 'info', shown: `ANC ${f1(anc)} ×10⁹/L (< LLN ${f1(ANC_LLN)}-1.5)`, consequence: 'Continue full dose; routine monitoring.' };
  }
  return { key: 'neut', term: 'Neutropenia', grade: 0, tone: 'ok', shown: `ANC ${f1(anc)} ×10⁹/L (≥ LLN)`, consequence: 'No dose modification on counts.' };
}

function thrombocytopeniaGrade(plt) {
  if (plt < 25) {
    return { key: 'plt', term: 'Thrombocytopenia', grade: 4, tone: 'crit', shown: `Platelets ${f0(plt)} ×10⁹/L (< 25)`, consequence: 'v5.0 grade 4 requires life-threatening bleeding; on count alone: hold therapy, prophylactic platelet transfusion threshold 10 ×10⁹/L (higher with fever or bleeding), resume one dose level lower.' };
  }
  if (plt < 50) {
    return { key: 'plt', term: 'Thrombocytopenia', grade: 3, tone: 'warn', shown: `Platelets ${f0(plt)} ×10⁹/L (< 50-25)`, consequence: 'v5.0 grade 3 = transfusion indicated or clinically significant bleeding. Hold most cytotoxics until ≥ 50-75; invasive procedures usually need ≥ 50.' };
  }
  if (plt < 75) {
    return { key: 'plt', term: 'Thrombocytopenia', grade: 2, tone: 'info', shown: `Platelets ${f0(plt)} ×10⁹/L (< 75-50)`, consequence: 'Usually continue with monitoring; many protocols delay at treatment-day platelets < 75-100; avoid antiplatelet drugs and IM injections.' };
  }
  if (plt < PLT_LLN) {
    return { key: 'plt', term: 'Thrombocytopenia', grade: 1, tone: 'ok', shown: `Platelets ${f0(plt)} ×10⁹/L (< LLN ${PLT_LLN}-75)`, consequence: 'Continue full dose; routine monitoring.' };
  }
  return { key: 'plt', term: 'Thrombocytopenia', grade: 0, tone: 'ok', shown: `Platelets ${f0(plt)} ×10⁹/L (≥ LLN)`, consequence: 'No dose modification on counts.' };
}

function anaemiaGrade(hb, female) {
  const lln = female ? HB_LLN_F : HB_LLN_M;
  if (hb < 8.0) {
    return { key: 'hb', term: 'Anaemia', grade: 3, tone: 'crit', shown: `Hb ${f1(hb)} g/dL (< 8.0)`, consequence: 'v5.0 grade 3 = transfusion indicated. Transfuse per institutional threshold and symptoms; hold cycle; investigate bleeding, haemolysis, iron/B12/folate status. ESAs only within licensed indications (non-curative intent).' };
  }
  if (hb < 10.0) {
    return { key: 'hb', term: 'Anaemia', grade: 2, tone: 'warn', shown: `Hb ${f1(hb)} g/dL (< 10.0-8.0)`, consequence: 'Continue in most protocols; transfuse if symptomatic; iron studies; ESA decision per restricted licensed indications and thrombosis risk counselling.' };
  }
  if (hb < lln) {
    return { key: 'hb', term: 'Anaemia', grade: 1, tone: 'info', shown: `Hb ${f1(hb)} g/dL (< LLN ${f1(lln)}-10.0)`, consequence: 'Continue full dose; monitor.' };
  }
  return { key: 'hb', term: 'Anaemia', grade: 0, tone: 'ok', shown: `Hb ${f1(hb)} g/dL (≥ LLN ${f1(lln)})`, consequence: 'No dose modification.' };
}

function diarrhoeaGrade(stools) {
  if (stools >= 7) {
    return { key: 'diar', term: 'Diarrhoea', grade: 3, tone: 'crit', shown: `+${stools} stools/day over baseline (≥ 7)`, consequence: 'Hold therapy; IV fluids and electrolytes; octreotide 100-150 µg SC tds if loperamide-refractory; exclude C. difficile and neutropenic colitis; resume one dose level lower when ≤ grade 1.' };
  }
  if (stools >= 4) {
    return { key: 'diar', term: 'Diarrhoea', grade: 2, tone: 'warn', shown: `+${stools} stools/day over baseline (4-6)`, consequence: 'Loperamide 4 mg then 2 mg after each loose stool (max 16 mg/day); hold cytotoxics if unresolved after 48 h of loperamide; oral rehydration.' };
  }
  if (stools >= 1) {
    return { key: 'diar', term: 'Diarrhoea', grade: 1, tone: 'info', shown: `+${stools} stools/day over baseline (< 4)`, consequence: 'Continue therapy; symptomatic management; maintain hydration.' };
  }
  return { key: 'diar', term: 'Diarrhoea', grade: 0, tone: 'ok', shown: 'No increase over baseline', consequence: 'No dose modification.' };
}

function altGrade(xUln) {
  if (xUln > 20) {
    return { key: 'alt', term: 'ALT/AST increased', grade: 4, tone: 'crit', shown: `${f1(xUln)} × ULN (> 20)`, consequence: 'Permanent discontinuation of most agents; hepatology referral; exclude viral, autoimmune, ischaemic and biliary causes.' };
  }
  if (xUln > 5) {
    return { key: 'alt', term: 'ALT/AST increased', grade: 3, tone: 'crit', shown: `${f1(xUln)} × ULN (> 5-20)`, consequence: 'Hold until ≤ grade 1, then resume at reduced dose per protocol; check bilirubin — if ALT ≥ 3 × ULN WITH total bilirubin ≥ 2 × ULN and no alternative explanation this is Hy\'s law (FDA DILI guidance 2009): suspected drug-induced liver injury with ≈ 10 % case fatality, and the offending agent is usually stopped permanently.' };
  }
  if (xUln > 3) {
    return { key: 'alt', term: 'ALT/AST increased', grade: 2, tone: 'warn', shown: `${f1(xUln)} × ULN (> 3-5)`, consequence: 'Most protocols either hold briefly or continue with twice-weekly LFTs until recovery to ≤ grade 1; review concomitant hepatotoxins. Bilirubin check mandatory — the ALT/bilirubin combination, not ALT alone, defines Hy\'s law.' };
  }
  if (xUln > 1) {
    return { key: 'alt', term: 'ALT/AST increased', grade: 1, tone: 'info', shown: `${f1(xUln)} × ULN (> 1-3)`, consequence: 'Continue full dose; monitor LFTs per protocol before each cycle.' };
  }
  return { key: 'alt', term: 'ALT/AST increased', grade: 0, tone: 'ok', shown: `${f1(xUln)} × ULN (≤ ULN)`, consequence: 'No dose modification.' };
}

/** CTCAE v5.0 oral mucositis is graded on clinical findings (pain, oral
 *  intake, intervention), not on a lab value — the ordinal slider maps to the
 *  published descriptor for that grade. */
const MUCOSITIS_DESCRIPTORS = [
  { grade: 0, text: 'No mucositis', consequence: 'No dose modification.' },
  { grade: 1, text: 'Asymptomatic or mild symptoms; intervention not indicated', consequence: 'Continue full dose; bland mouth care, saline/bicarbonate rinses.' },
  { grade: 2, text: 'Moderate pain or ulcer that does not interfere with oral intake; modified diet', consequence: 'Continue in most protocols; topical analgesia, consider dose delay at treatment-day thresholds per protocol; nutritional review.' },
  { grade: 3, text: 'Severe pain; interfering with oral intake', consequence: 'Hold until ≤ grade 1; opioid analgesia; enteral (PEG/NG) or parenteral support if intake inadequate; resume one dose level lower. Exclude herpetic/candidal superinfection.' },
  { grade: 4, text: 'Life-threatening consequences; urgent intervention indicated', consequence: 'Emergency: airway/hemorrhage/sepsis management; permanent discontinuation considered for the implicated agent.' },
];

function mucositisGrade(level) {
  const d = MUCOSITIS_DESCRIPTORS[Math.min(Math.max(level, 0), 4)];
  const tone = d.grade >= 3 ? 'crit' : d.grade === 2 ? 'warn' : d.grade === 1 ? 'info' : 'ok';
  return { key: 'muc', term: 'Oral mucositis', grade: d.grade, tone, shown: d.text, consequence: d.consequence };
}

/* -------------------------------------------------- RECIST 1.1 */

/**
 * RECIST 1.1 classification (Eisenhauer 2009). PD requires BOTH the relative
 * (≥ 20 %) and the absolute (≥ 5 mm) criterion — or unequivocal progression of
 * non-target lesions, or a new lesion (not modelled on this page). PR requires
 * ≥ 30 % decrease. Everything else that is not CR is SD.
 * `ref` should be the BASELINE sum for PR and the NADIR sum for PD; this page
 * collects one reference value and says so — the simplification is flagged.
 */
function recistClassify(ref, followup, crDisappeared, crNodes, nontargetPd) {
  const pct = ((followup - ref) / ref) * 100;
  const absChange = followup - ref;
  if (crDisappeared && crNodes) {
    return { cat: 'CR', tone: 'ok', pct, absChange, reason: 'All target lesions disappeared and all pathological lymph nodes < 10 mm short axis' };
  }
  if (nontargetPd) {
    return { cat: 'PD', tone: 'crit', pct, absChange, reason: 'Unequivocal progression of non-target lesions — PD regardless of the target-lesion arithmetic' };
  }
  if (pct >= 20 && absChange >= 5) {
    return { cat: 'PD', tone: 'crit', pct, absChange, reason: `Both PD criteria met: +${f1(pct)} % (≥ 20 %) AND +${f0(absChange)} mm (≥ 5 mm)` };
  }
  if (pct >= 20) {
    return { cat: 'SD', tone: 'warn', pct, absChange, reason: `+${f1(pct)} % meets the 20 % rule but the absolute increase is only ${f0(absChange)} mm (< 5 mm) — deliberately NOT progression; a tiny lesion cannot manufacture PD` };
  }
  if (pct <= -30) {
    return { cat: 'PR', tone: 'ok', pct, absChange, reason: `${f1(pct)} % — at least a 30 % decrease in the sum of diameters` };
  }
  return { cat: 'SD', tone: 'info', pct, absChange, reason: 'Neither a ≥ 30 % decrease nor a qualifying ≥ 20 %/5 mm increase' };
}

/** iRECIST (Seymour 2017) relabels a first RECIST 1.1 PD as iUPD —
 *  unconfirmed progression — because immunotherapy produces pseudoprogression
 *  and delayed responses. Confirmation requires a repeat scan 4-8 weeks later. */
function irecistLabel(cat) {
  if (cat === 'PD') return { cat: 'iUPD — unconfirmed progression', tone: 'warn', meaning: 'If the patient is clinically stable, treatment CONTINUES and the scan is repeated in 4-8 weeks. Only if the increase is confirmed (iCPD) is it progression; if the next scan shows response, it was pseudoprogression (iDCP).' };
  if (cat === 'CR') return { cat: 'iCR', tone: 'ok', meaning: 'Unconfirmed complete response — confirmed at the next assessment.' };
  if (cat === 'PR') return { cat: 'iPR', tone: 'ok', meaning: 'Unconfirmed partial response — confirmed at the next assessment.' };
  return { cat: 'iSD', tone: 'info', meaning: 'Stable disease under iRECIST as under RECIST 1.1.' };
}

/* -------------------------------------------------- TLS (Cairo-Bishop) */

/** Disease-based TLS risk tiers (Coiffier et al., JCO 2008). */
const TLS_RISK_TIERS = [
  { key: 'high', tier: 'High risk', diseases: 'Burkitt lymphoma/leukaemia, lymphoblastic lymphoma, AML with WBC > 100 ×10⁹/L; also B-ALL with high WBC, and any bulky highly-proliferative disease with baseline hyperuricaemia or renal impairment', prophylaxis: 'Rasburicase + IV hydration 2-3 L/m²/day, started BEFORE the first cytotoxic dose; urate/K⁺/PO₄²⁻/Ca²⁺/creatinine q6-12 h initially' },
  { key: 'inter', tier: 'Intermediate risk', diseases: 'DLBCL and other aggressive non-Hodgkin lymphomas, AML with WBC ≤ 100 ×10⁹/L, CLL treated with fludarabine/venetoclax-type regimens, bulky chemosensitive disease', prophylaxis: 'IV hydration + allopurinol 100 mg/m² q8h (max 800 mg/day); escalate to rasburicase if hyperuricaemia develops' },
  { key: 'low', tier: 'Low risk', diseases: 'Most solid tumours, indolent lymphomas (follicular, marginal zone), myeloma without high turnover, non-bulky CLL', prophylaxis: 'Hydration with lab monitoring per protocol; routine urate-lowering drugs usually unnecessary' },
];

function tlsProphylaxis(riskKey, labTls, urateHigh, g6pd) {
  if (g6pd) {
    return {
      tone: 'crit',
      headline: 'Rasburicase CONTRAINDICATED — known G6PD deficiency',
      text: 'Rasburicase generates hydrogen peroxide while oxidising urate to allantoin; in G6PD deficiency this causes severe haemolysis and methaemoglobinaemia. Use allopurinol plus aggressive IV hydration and very frequent lab monitoring instead, with renal-replacement therapy available. Screen at-risk ancestries for G6PD deficiency BEFORE any rasburicase order.',
    };
  }
  if (labTls || urateHigh) {
    return {
      tone: 'crit',
      headline: 'Escalate to rasburicase — established hyperuricaemia / laboratory TLS',
      text: 'Allopurinol only prevents NEW urate formation (xanthine-oxidase blockade); it does nothing to urate already present. With established hyperuricaemia or laboratory TLS, rasburicase (0.15-0.2 mg/kg/day IV, commonly a single fixed 3 mg dose in practice; up to 5 days) enzymatically degrades existing urate to allantoin, which is 5-10 × more soluble. The disease risk tier no longer justifies allopurinol alone.',
    };
  }
  const tier = TLS_RISK_TIERS.find((t) => t.key === riskKey) ?? TLS_RISK_TIERS[2];
  return {
    tone: riskKey === 'high' ? 'warn' : riskKey === 'inter' ? 'info' : 'ok',
    headline: `${tier.tier} — prophylaxis: ${riskKey === 'high' ? 'rasburicase + hydration' : riskKey === 'inter' ? 'hydration + allopurinol' : 'hydration, monitor'}`,
    text: tier.prophylaxis,
  };
}

/* -------------------------------------------------- emetogenicity tiers */

/**
 * Emetogenic-risk tiers without prophylaxis (frequency of acute emesis) and
 * guideline-directed regimens: ASCO (Hesketh, JCO 2011, updated 2017/2020) and
 * MASCC/ESMO (Roila, Ann Oncol 2016). The 2016 update moved carboplatin
 * AUC ≥ 4 from moderate to HIGH risk — which matters on this page because the
 * synthetic patient's carboplatin target AUC is an input above.
 */
const EMETIC_TIERS = [
  { key: 'high', tier: 'High (≥ 90 %)', examples: 'Cisplatin ≥ 50 mg/m², dacarbazine, mechlorethamine, doxorubicin/cyclophosphamide (AC/EC), carboplatin AUC ≥ 4 (since the 2016 MASCC/ESMO update)', regimen: 'FOUR drugs: NK1 antagonist + 5-HT3 antagonist (palonosetron preferred) + dexamethasone + olanzapine (Navari, NEJM 2016)', delayed: 'Aprepitant d1-3 (or netupitant d1) + dexamethasone d2-4 + olanzapine d1-4' },
  { key: 'mod', tier: 'Moderate (30-90 %)', examples: 'Oxaliplatin, irinotecan, carboplatin AUC < 4, epirubicin, ifosfamide < 2 g/m², azacitidine, bendamustine', regimen: '5-HT3 antagonist + dexamethasone ± NK1 antagonist (add NK1 ± olanzapine at the high end, e.g. oxaliplatin)', delayed: 'Dexamethasone d2-3 for agents with a known delayed pattern' },
  { key: 'low', tier: 'Low (10-30 %)', examples: 'Paclitaxel, docetaxel, gemcitabine, pemetrexed, topotecan, 5-FU, methotrexate, etoposide', regimen: 'Single agent: dexamethasone OR a 5-HT3 antagonist OR an NK1 antagonist', delayed: 'Usually none required' },
  { key: 'min', tier: 'Minimal (< 10 %)', examples: 'Vincristine, vinblastine, bleomycin, fludarabine, cladribine, most monoclonal antibodies (rituximab, trastuzumab, bevacizumab)', regimen: 'No routine prophylaxis; rescue antiemetic available', delayed: 'None' },
];

/* -------------------------------------------------- local UI atoms (copied verbatim from the exemplar) */

function Toggle({ label, value, onChange, hint }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`flex w-full items-start gap-2 rounded-lg border p-2 text-left transition ${value ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
    >
      <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${value ? 'bg-cyan-300' : 'bg-slate-600'}`} aria-hidden="true" />
      <span>
        <span className="block text-[11px] text-slate-200">{label}</span>
        {hint ? <span className="block text-[10px] text-slate-500">{hint}</span> : null}
      </span>
    </button>
  );
}

function Slider({ label, unit, value, min, max, step, onChange }) {
  return (
    <label className="block text-[11px] text-slate-400">
      {label} {value}{unit ? ` ${unit}` : ''}
      <input
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full"
      />
    </label>
  );
}

/* -------------------------------------------------- component */

export default function OncologyModule() {
  const { isDoctor } = useRole();

  /* shared patient inputs */
  const [age, setAge] = useState(58);
  const [sex, setSex] = useState('female');
  const [weight, setWeight] = useState(74);
  const [height, setHeight] = useState(163);
  const [creatinine, setCreatinine] = useState(88); // µmol/L
  const [targetAuc, setTargetAuc] = useState(5);
  const [ecog, setEcog] = useState(1);

  /* counts, chemistry, toxicity inputs */
  const [anc, setAnc] = useState(0.8); // ×10⁹/L
  const [platelets, setPlatelets] = useState(62); // ×10⁹/L
  const [hb, setHb] = useState(9.4); // g/dL
  const [stools, setStools] = useState(4); // per day above baseline
  const [altUln, setAltUln] = useState(2.8); // × ULN
  const [mucositis, setMucositis] = useState(2); // 0-4 clinical ordinal
  const [fever, setFever] = useState(true);

  /* febrile-neutropenia presentation (MASCC items) */
  const [burden, setBurden] = useState(1); // 0 mild / 1 moderate / 2 severe
  const [sbp, setSbp] = useState(96);
  const [copd, setCopd] = useState(true);
  const [tumourTypeNoFungal, setTumourTypeNoFungal] = useState(true);
  const [dehydration, setDehydration] = useState(true);
  const [outpatientOnset, setOutpatientOnset] = useState(true);

  /* TLS inputs */
  const [tlsRisk, setTlsRisk] = useState('inter');
  const [urate, setUrate] = useState(495); // µmol/L
  const [potassium, setPotassium] = useState(5.4); // mmol/L
  const [phosphate, setPhosphate] = useState(1.3); // mmol/L
  const [calcium, setCalcium] = useState(2.15); // mmol/L
  const [urateDelta, setUrateDelta] = useState(false);
  const [potassiumDelta, setPotassiumDelta] = useState(true);
  const [phosphateDelta, setPhosphateDelta] = useState(false);
  const [calciumDelta, setCalciumDelta] = useState(false);
  const [tlsCreatinine, setTlsCreatinine] = useState(false);
  const [tlsArrhythmia, setTlsArrhythmia] = useState(false);
  const [tlsSeizure, setTlsSeizure] = useState(false);
  const [g6pd, setG6pd] = useState(false);

  /* RECIST inputs */
  const [sumBaseline, setSumBaseline] = useState(62); // mm
  const [sumFollowup, setSumFollowup] = useState(78); // mm
  const [crDisappeared, setCrDisappeared] = useState(false);
  const [crNodes, setCrNodes] = useState(false);
  const [nontargetPd, setNontargetPd] = useState(false);

  const female = sex === 'female';

  /* ------------------------------------------------------- renal function */

  const egfr = useMemo(() => {
    const scr = creatinine / 88.4; // µmol/L → mg/dL
    const k = female ? 0.7 : 0.9;
    const a = female ? -0.241 : -0.302;
    const sexFactor = female ? 1.012 : 1;
    return 142 * (Math.min(scr / k, 1) ** a) * (Math.max(scr / k, 1) ** -1.2) * (0.9938 ** age) * sexFactor;
  }, [creatinine, female, age]);

  /* ------------------------------------------------- Calvert carboplatin */

  const calvert = useMemo(() => {
    const gfrUncapped = egfr;
    const gfrCapped = Math.min(egfr, GFR_CAP);
    const doseUncapped = targetAuc * (gfrUncapped + 25);
    const doseCapped = targetAuc * (gfrCapped + 25);
    const diff = doseUncapped - doseCapped;
    const aucTable = [1.5, 4, 5, 6].map((auc) => ({
      key: `auc${auc}`,
      auc: auc === 1.5 ? '1.5 (weekly schedules)' : String(auc),
      mg: `${f0(auc * (gfrCapped + 25))} mg`,
      note: auc >= 5 ? 'Standard 3-weekly palliative doublets' : auc === 4 ? 'Common in combination and adjuvant protocols' : 'Weekly low-AUC metronomic schedules',
    }));
    /* what the same milligram dose would deliver if GFR fell to 30 */
    const aucIfGfr30 = doseCapped / (30 + 25);
    return { gfrUncapped, gfrCapped, doseUncapped, doseCapped, diff, aucTable, aucIfGfr30 };
  }, [egfr, targetAuc]);

  /* ---------------------------------------------------------- BSA dosing */

  const bsa = useMemo(() => {
    const mosteller = Math.sqrt((height * weight) / 3600);
    const dubois = 0.007184 * (height ** 0.725) * (weight ** 0.425);
    const pctDiff = dubois > 0 ? ((mosteller - dubois) / dubois) * 100 : 0;
    const doseMosteller = FLAT_DOSE_EXAMPLE * mosteller;
    const doseDubois = FLAT_DOSE_EXAMPLE * dubois;
    return { mosteller, dubois, pctDiff, doseMosteller, doseDubois, mgDiff: doseMosteller - doseDubois };
  }, [height, weight]);

  /* ------------------------------------------------------------- MASCC */

  const mascc = useMemo(() => {
    const rows = [
      { key: 'burden', item: 'Burden of febrile-neutropenia illness', weights: 'no/mild 5 · moderate 3 · severe 0', shown: MASCC_BURDEN[burden].short, points: MASCC_BURDEN[burden].points },
      { key: 'bp', item: 'No hypotension (SBP > 90 mmHg)', weights: '5', shown: `SBP ${sbp} mmHg`, points: sbp > 90 ? 5 : 0 },
      { key: 'copd', item: 'No COPD', weights: '4', shown: copd ? 'COPD present' : 'no COPD', points: copd ? 0 : 4 },
      { key: 'tumour', item: 'Solid tumour OR haematological malignancy with no previous fungal infection', weights: '4', shown: tumourTypeNoFungal ? 'qualifies' : 'previous fungal infection / does not qualify', points: tumourTypeNoFungal ? 4 : 0 },
      { key: 'dehydr', item: 'No dehydration requiring parenteral fluids', weights: '3', shown: dehydration ? 'IV fluids required' : 'no IV fluids required', points: dehydration ? 0 : 3 },
      { key: 'outpt', item: 'Outpatient status at fever onset', weights: '3', shown: outpatientOnset ? 'fever began as an outpatient' : 'already inpatient', points: outpatientOnset ? 3 : 0 },
      { key: 'age', item: 'Age < 60 years', weights: '2', shown: `age ${age}`, points: age < 60 ? 2 : 0 },
    ];
    const score = rows.reduce((a, r) => a + r.points, 0);
    const lowRisk = score >= 21;
    return { rows, score, lowRisk };
  }, [burden, sbp, copd, tumourTypeNoFungal, dehydration, outpatientOnset, age]);

  /* ------------------------------------------------------------- CTCAE */

  const ctcae = useMemo(() => {
    const grades = [
      neutropeniaGrade(anc, fever),
      thrombocytopeniaGrade(platelets),
      anaemiaGrade(hb, female),
      diarrhoeaGrade(stools),
      altGrade(altUln),
      mucositisGrade(mucositis),
    ].map((g, i) => ({ ...g, lln: i === 0 ? `assumed ANC LLN ${f1(ANC_LLN)} ×10⁹/L` : i === 1 ? `assumed platelet LLN ${PLT_LLN} ×10⁹/L` : i === 2 ? `assumed Hb LLN ${f1(female ? HB_LLN_F : HB_LLN_M)} g/dL` : i === 4 ? '× ULN (assay-specific)' : 'clinical grading, not a lab value' }));
    const worst = grades.reduce((m, g) => (g.grade > m.grade ? g : m), grades[0]);
    return { grades, worst };
  }, [anc, fever, platelets, hb, stools, altUln, mucositis, female]);

  /* ------------------------------------------------------------- RECIST */

  const recist = useMemo(() => {
    const r = recistClassify(sumBaseline, sumFollowup, crDisappeared, crNodes, nontargetPd);
    const i = irecistLabel(r.cat);
    const examples = [
      { key: 'ex1', pair: [6, 8] },
      { key: 'ex2', pair: [62, 78] },
      { key: 'ex3', pair: [100, 69] },
      { key: 'ex4', pair: [100, 105] },
    ].map((e) => {
      const c = recistClassify(e.pair[0], e.pair[1], false, false, false);
      return {
        key: e.key,
        sums: `${e.pair[0]} → ${e.pair[1]} mm`,
        pct: `${c.pct >= 0 ? '+' : ''}${f1(c.pct)} %`,
        abs: `${c.absChange >= 0 ? '+' : ''}${f0(c.absChange)} mm`,
        cat: c.cat,
        why: c.reason,
      };
    });
    return { ...r, irecist: i, examples };
  }, [sumBaseline, sumFollowup, crDisappeared, crNodes, nontargetPd]);

  /* ---------------------------------------------------------------- TLS */

  const tls = useMemo(() => {
    const criteria = [
      { key: 'urate', analyte: 'Uric acid', threshold: '≥ 476 µmol/L (8 mg/dL)', value: `${f0(urate)} µmol/L`, delta: urateDelta, met: urate >= 476 || urateDelta },
      { key: 'k', analyte: 'Potassium', threshold: '≥ 6.0 mmol/L', value: `${f1(potassium)} mmol/L`, delta: potassiumDelta, met: potassium >= 6.0 || potassiumDelta },
      { key: 'po4', analyte: 'Phosphate (adults)', threshold: '≥ 1.45 mmol/L', value: `${f2(phosphate)} mmol/L`, delta: phosphateDelta, met: phosphate >= 1.45 || phosphateDelta },
      { key: 'ca', analyte: 'Calcium', threshold: '≤ 1.75 mmol/L', value: `${f2(calcium)} mmol/L`, delta: calciumDelta, met: calcium <= 1.75 || calciumDelta },
    ];
    const metCount = criteria.reduce((a, c) => (c.met ? a + 1 : a), 0);
    const labTls = metCount >= 2;
    const clinicalFeatures = [
      { key: 'cr', label: 'Creatinine ≥ 1.5 × ULN', met: tlsCreatinine },
      { key: 'arr', label: 'Arrhythmia / sudden death', met: tlsArrhythmia },
      { key: 'seiz', label: 'Seizure', met: tlsSeizure },
    ];
    const clinicalTls = labTls && clinicalFeatures.some((c) => c.met);
    const prophylaxis = tlsProphylaxis(tlsRisk, labTls, urate >= 476, g6pd);
    return { criteria, metCount, labTls, clinicalFeatures, clinicalTls, prophylaxis };
  }, [urate, urateDelta, potassium, potassiumDelta, phosphate, phosphateDelta, calcium, calciumDelta, tlsCreatinine, tlsArrhythmia, tlsSeizure, tlsRisk, g6pd]);

  const emeticTier = targetAuc >= 4 ? 'high' : 'mod';
  const psRow = ECOG_KPS_CROSSWALK[Math.min(ecog, 5)];

  return (
    <PageShell
      kicker="Module 02 · Oncology"
      title="Medical oncology — fitness, dose, toxicity, response and emergencies"
      doctorLead="Seven decision problems worked end to end on one synthetic record: performance-status crosswalking, carboplatin dosing by Calvert against a CKD-EPI 2021 eGFR with the 125 mL/min cap shown live, Mosteller-versus-Du Bois BSA divergence, MASCC risk stratification after the antibiotic clock has already started, CTCAE v5.0 grading with conventional dose consequences, RECIST 1.1 against iRECIST on the same scan, Cairo-Bishop TLS with prophylaxis logic, and tiered antiemetic prophylaxis."
      patientLead="This page works out the things a cancer team thinks about around each treatment cycle: how fit you are for chemotherapy, exactly how your chemotherapy dose is calculated from your kidney function and body size, how severe your side-effect blood results are, whether a scan shows the cancer shrinking or growing, and how quickly problems like fever or salt imbalances need acting on. Every number is shown with the working."
      guidance="Move the sliders to see how each decision changes. A fever during chemotherapy is always an emergency — contact the cancer team immediately and expect antibiotics within an hour, before any scoring happens. Nothing on this page starts, stops or doses a medicine."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ECOG ↔ KPS</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Calvert · AUC dosing</span>
          <span className="rounded-full border border-slate-600/60 px-3 py-1 bg-slate-800/60">MASCC</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">CTCAE v5.0</span>
          <span className="rounded-full border border-slate-600/60 px-3 py-1 bg-slate-800/60">RECIST 1.1 · iRECIST</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Cairo-Bishop TLS</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="ECOG performance status"
          value={ecog}
          ci={`≈ KPS ${psRow.kps} on the published crosswalk`}
          doctorNote={ECOG_DESCRIPTORS[Math.min(ecog, 5)]}
          patientNote={ecog <= 1 ? 'You are up and about, able to look after yourself' : ecog === 2 ? 'You can care for yourself but full-day activity is hard' : 'Day-to-day activity is significantly limited right now'}
          tone={ecog <= 1 ? 'ok' : ecog === 2 ? 'warn' : 'crit'}
        />
        <StatCard
          label={`Carboplatin · AUC ${targetAuc}`}
          value={f0(calvert.doseCapped)}
          unit="mg"
          ci={`GFR term min(${f1(egfr)}, 125) = ${f1(calvert.gfrCapped)} mL/min`}
          doctorNote={calvert.diff > 0 ? `Uncapped dose would be ${f0(calvert.doseUncapped)} mg — ${f0(calvert.diff)} mg of potential overdose avoided by the cap` : 'eGFR below the 125 mL/min cap, so capped = uncapped here'}
          patientNote="Your carboplatin dose is calculated from how well your kidneys clear the drug — it is not one-size-fits-all"
          tone="info"
        />
        <StatCard
          label="MASCC risk index"
          value={`${mascc.score}/26`}
          ci={mascc.lowRisk ? '≥ 21 → low risk · serious complications ≈ 5 % (cohort average)' : '< 21 → high risk · serious complications ≈ 24 % (cohort average)'}
          doctorNote={mascc.lowRisk ? 'Candidate for oral outpatient therapy if an institutional pathway exists' : 'Admit for IV anti-pseudomonal β-lactam'}
          patientNote={mascc.lowRisk ? 'This fever may be manageable at home with tablets and close follow-up' : 'This fever needs hospital treatment with antibiotics through a drip'}
          tone={mascc.lowRisk ? 'ok' : 'warn'}
        />
        <StatCard
          label="Worst CTCAE v5.0 grade"
          value={`G${ctcae.worst.grade}`}
          unit={ctcae.worst.term.toLowerCase()}
          ci={ctcae.worst.shown}
          doctorNote={ctcae.worst.consequence}
          patientNote={ctcae.worst.grade >= 3 ? 'One of your side effects is severe and changes what the team does next — they will explain it' : ctcae.worst.grade === 2 ? 'Your most significant side effect is moderate and is being watched' : 'Your side-effect results are mild right now'}
          tone={ctcae.worst.grade >= 3 ? 'crit' : ctcae.worst.grade === 2 ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic patient, every decision below"
        subtitle="Day 8 after carboplatin-based chemotherapy for a high-turnover malignancy; change one value and the dosing, grading, risk and response sections all update"
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics, kidney, dosing target</div>
            <Slider label="Age" unit="y" value={age} min={18} max={95} onChange={setAge} />
            <div className="flex gap-2">
              {['male', 'female'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSex(s)}
                  className={`flex-1 rounded-lg border px-2 py-1 text-[11px] capitalize transition ${sex === s ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <Slider label="Weight" unit="kg" value={weight} min={40} max={160} onChange={setWeight} />
            <Slider label="Height" unit="cm" value={height} min={140} max={205} onChange={setHeight} />
            <Slider label="Serum creatinine" unit="µmol/L" value={creatinine} min={40} max={400} onChange={setCreatinine} />
            <Slider label="Target carboplatin AUC" unit="mg/mL·min" value={targetAuc} min={1.5} max={6} step={0.5} onChange={setTargetAuc} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>eGFR (CKD-EPI 2021, race-free) = {f1(egfr)} mL/min/1.73 m²</div>
              <div>BSA (Mosteller) = √({height} × {weight} / 3600) = {f2(bsa.mosteller)} m²</div>
              <div>BMI = {f1(weight / ((height / 100) ** 2))} kg/m²</div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Counts, chemistry, toxicity</div>
            <Slider label="ANC" unit="×10⁹/L" value={anc} min={0} max={8} step={0.1} onChange={setAnc} />
            <Slider label="Platelets" unit="×10⁹/L" value={platelets} min={5} max={400} step={1} onChange={setPlatelets} />
            <Slider label="Haemoglobin" unit="g/dL" value={hb} min={4} max={17} step={0.1} onChange={setHb} />
            <Slider label="Stools per day above baseline" unit="" value={stools} min={0} max={12} onChange={setStools} />
            <Slider label="ALT" unit="× ULN" value={altUln} min={0.5} max={30} step={0.1} onChange={setAltUln} />
            <Slider label="Oral mucositis severity (0 none → 4 life-threatening)" unit="" value={mucositis} min={0} max={4} onChange={setMucositis} />
            <Toggle label="Fever ≥ 38.3 °C once, or ≥ 38.0 °C sustained 1 h" value={fever} onChange={setFever} hint="With ANC below 1.0 this is febrile neutropenia — automatically ≥ grade 3" />
            <div className="text-[10px] text-slate-500">
              Mucositis level {mucositis}: {MUCOSITIS_DESCRIPTORS[Math.min(mucositis, 4)].text}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Febrile-neutropenia presentation (MASCC items)</div>
            <Slider label={`Burden of illness — ${MASCC_BURDEN[burden].short}`} unit="" value={burden} min={0} max={2} onChange={setBurden} />
            <Slider label="Systolic BP at triage" unit="mmHg" value={sbp} min={60} max={200} onChange={setSbp} />
            <Toggle label="COPD" value={copd} onChange={setCopd} hint="Presence of COPD removes the 4-point item" />
            <Toggle label="Solid tumour / haem malignancy, no previous fungal infection" value={tumourTypeNoFungal} onChange={setTumourTypeNoFungal} />
            <Toggle label="Dehydration requiring IV fluids" value={dehydration} onChange={setDehydration} />
            <Toggle label="Outpatient status at fever onset" value={outpatientOnset} onChange={setOutpatientOnset} />
            <div className="pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Pharmacogenomic safety flag</div>
            <Toggle label="Known G6PD deficiency" value={g6pd} onChange={setG6pd} hint="Hard contraindication to rasburicase — see the TLS section" />
            <div className="pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Performance status</div>
            <Slider label="ECOG performance status" unit="" value={ecog} min={0} max={5} onChange={setEcog} />
            <div className="text-[10px] leading-relaxed text-slate-500">{ECOG_DESCRIPTORS[Math.min(ecog, 5)]}</div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Performance status — ECOG, Karnofsky and the crosswalk that is not an equivalence"
        subtitle={`ECOG ${ecog} — ${ECOG_DESCRIPTORS[Math.min(ecog, 5)]}`}
        right={<StatusBadge level={ecog <= 1 ? 'ok' : ecog === 2 ? 'warn' : 'crit'} doctor={`ECOG ${ecog} ≈ KPS ${psRow.kps} (approximate)`} patient={ecog <= 1 ? 'Your day-to-day activity is normal or near-normal' : ecog === 2 ? 'You can care for yourself but cannot work' : 'Your activity is significantly limited'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="ECOG ↔ Karnofsky crosswalk — approximate by construction"
              columns={[
                { key: 'ecog', label: 'ECOG', align: 'right' },
                { key: 'descriptor', label: 'Descriptor (Oken 1982)' },
                { key: 'kps', label: '≈ KPS' },
                { key: 'anchor', label: 'KPS anchors (Karnofsky 1948)' },
              ]}
              rows={ECOG_KPS_CROSSWALK.map((r) => ({
                key: `ps${r.ecog}`,
                ecog: r.ecog === ecog ? `→ ${r.ecog}` : r.ecog,
                descriptor: ECOG_DESCRIPTORS[r.ecog],
                kps: r.kps,
                anchor: r.kpsAnchor,
              }))}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              The two scales are <span className="font-medium text-slate-300">not interchangeable</span>. KPS has eleven
              levels and anchors on the ability to work and to self-care simultaneously; ECOG has six and anchors on
              ambulation and self-care alone. The boundary cells are the problem: a patient at KPS 70 may be scored ECOG 1
              or ECOG 2 depending on the assessor, and KPS 50 sits on the ECOG 2/3 boundary. Trials specify one scale in
              the eligibility line — converting mid-trial, or pooling "PS 0-1 (KPS ≥ 70)" across studies, silently mixes
              populations.
            </p>
          </div>
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <div className="grid grid-cols-6 gap-1">
                {ECOG_KPS_CROSSWALK.map((r) => (
                  <button
                    key={`step${r.ecog}`}
                    type="button"
                    onClick={() => setEcog(r.ecog)}
                    className={`rounded-md border px-1 py-2 text-center text-[11px] transition ${r.ecog === ecog ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400 hover:border-slate-500/60'}`}
                  >
                    ECOG {r.ecog}
                    <span className="mt-0.5 block text-[9px] text-slate-500">KPS {r.kps}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Performance status is the <span className="font-medium text-slate-200">single most reproducible predictor</span> of
              both chemotherapy tolerance and survival in advanced solid tumours. Across series, PS 2 patients on the same
              regimen carry substantially more grade ≥ 3 toxicity and shorter survival than PS 0-1 patients — which is why
              most phase-3 trials enrol only PS 0-1, and why the trial evidence itself is thinnest exactly where the
              treatment decision is hardest (PS 2-3). Cisplatin doublets and dose-dense schedules are generally considered
              too toxic at PS ≥ 2 without modification; single-agent or reduced-dose strategies, or best supportive care
              alone at PS 3-4, are the usual conversation.
            </p>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Inter-observer agreement on ECOG is only moderate (weighted κ typically ≈ 0.5-0.6 against a trained
                assessor), so serial PS by the same clinician beats cross-sectional PS by different ones. PS drifts:
                re-score at every cycle, not at diagnosis. Geriatric assessment (GA) adds information PS misses —
                falls, cognition, polypharmacy, nutrition — and ASCO-endorsed GA tools (e.g. G8 screen, CARG toxicity
                score) outperform PS alone for predicting chemotherapy toxicity in patients over 65; neither is
                implemented here because both need instruments this page does not collect.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                How active and independent you are day to day is one of the strongest guides your team has to how well
                chemotherapy will suit you. If your ability to get around has changed recently — in either direction —
                tell the team before the next cycle; treatment plans are adjusted to it.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Chemotherapy dosing — Calvert AUC dosing versus BSA nomograms"
        subtitle="Two dosing philosophies on the same patient: exposure-targeted carboplatin and surface-area-scaled mg/m²"
        right={<StatusBadge level="info" doctor={`Calvert AUC ${targetAuc}: ${f0(calvert.doseCapped)} mg (capped) vs ${f0(calvert.doseUncapped)} mg (uncapped)`} patient={`Your carboplatin dose today would be about ${f0(calvert.doseCapped)} mg`} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>Scr {creatinine} µmol/L ÷ 88.4 = {f3(creatinine / 88.4)} mg/dL</div>
              <div>CKD-EPI 2021 ({sex}) = 142 × ({f3(creatinine / 88.4)}/{female ? '0.7' : '0.9'})^{female ? '(−0.241 then −1.200)' : '(−0.302 then −1.200)'} × 0.9938^{age}{female ? ' × 1.012' : ''} = {f1(egfr)} mL/min/1.73 m²</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">GFR term = min({f1(egfr)}, {GFR_CAP}) = {f1(calvert.gfrCapped)} mL/min</div>
              <div>Carboplatin (mg) = AUC × (GFR + 25) = {targetAuc} × ({f1(calvert.gfrCapped)} + 25) = {f1(calvert.doseCapped)} mg ≈ {f0(calvert.doseCapped)} mg</div>
              <div>Uncapped (if the 125 cap were ignored): {targetAuc} × ({f1(calvert.gfrUncapped)} + 25) = {f1(calvert.doseUncapped)} mg</div>
              <div className={calvert.diff > 0 ? 'text-red-300' : 'text-slate-400'}>Difference: {f1(calvert.diff)} mg {calvert.diff > 0 ? '— the uncapped figure is a potential overdose' : '— eGFR is below the cap, so they coincide here'}</div>
            </div>
            <DataTable
              caption="Same patient, other AUC targets (capped GFR term)"
              columns={[
                { key: 'auc', label: 'Target AUC', align: 'right' },
                { key: 'mg', label: 'Dose', align: 'right' },
                { key: 'note', label: 'Typical use' },
              ]}
              rows={calvert.aucTable}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              <span className="font-medium text-slate-300">Why the cap exists.</span> Calvert derived the formula against
              <span className="font-medium text-slate-300"> measured</span> ⁵¹Cr-EDTA GFR. CKD-EPI systematically
              overestimates true GFR at the high end (young, muscular, low-creatinine patients), so feeding an uncapped
              estimate into AUC × (GFR + 25) overshoots the true exposure. Worked example: at an eGFR reading of 150,
              the uncapped AUC-5 dose is 5 × 175 = 875 mg versus 5 × 150 = 750 mg capped — 125 mg of difference, i.e. a
              real overdose. Regulatory and consensus guidance therefore caps the GFR term at 125 mL/min whenever an
              estimate is used.
            </p>
          </div>
          <div className="space-y-3">
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-[11px] leading-relaxed text-red-100">
              <span className="font-medium text-red-300">Low GFR means accumulation, not just a smaller number.</span>{' '}
              Carboplatin is ≈ 70 % renally excreted unchanged and its plasma clearance IS approximately (GFR + 25). If
              this patient&apos;s GFR fell to 30 mL/min between cycles, the {f0(calvert.doseCapped)} mg dose just computed
              would deliver AUC = {f0(calvert.doseCapped)} ÷ (30 + 25) ≈ {f1(calvert.aucIfGfr30)} instead of AUC {targetAuc} —{' '}
              {f0(((calvert.aucIfGfr30 / targetAuc) - 1) * 100)} % more exposure from an unchanged order. AUC targeting
              assumes steady renal function; in AKI, drifting creatinine or new nephrotoxics, recompute every cycle and
              consider measured clearance.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>BSA (Mosteller) = √({height} × {weight} / 3600) = {f2(bsa.mosteller)} m²</div>
              <div>BSA (Du Bois) = 0.007184 × {height}^0.725 × {weight}^0.425 = {f2(bsa.dubois)} m²</div>
              <div>divergence = ({f2(bsa.mosteller)} − {f2(bsa.dubois)}) ÷ {f2(bsa.dubois)} = {bsa.pctDiff >= 0 ? '+' : ''}{f1(bsa.pctDiff)} %</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">On a {FLAT_DOSE_EXAMPLE} mg/m² drug:</div>
              <div>Mosteller → {f1(bsa.doseMosteller)} mg · Du Bois → {f1(bsa.doseDubois)} mg · difference {f1(Math.abs(bsa.mgDiff))} mg</div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              A {f1(Math.abs(bsa.pctDiff))} % formula-to-formula spread is roughly {f1(Math.abs(bsa.mgDiff))} mg of a
              {' '}{FLAT_DOSE_EXAMPLE} mg/m² drug on this body habitus — small at the middle of the range, but BSA scaling
              was never validated at the extremes (BMI under 18 or over 40, amputees, massive ascites, paediatrics),
              where the two formulas diverge by much more and both diverge from true drug clearance. That is one reason
              flat dosing is now standard for most monoclonal antibodies (pembrolizumab 200 mg q3w or 400 mg q6w,
              nivolumab flat regimens): for wide-therapeutic-index antibodies, mg/kg or mg/m² precision buys nothing
              measurable. For narrow-index cytotoxics the opposite holds — the BSA debate there is about measurement
              error in height and weight, not about the concept.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Febrile neutropenia — antibiotics first, MASCC afterwards"
        subtitle={`ANC ${f1(anc)} ×10⁹/L · temperature criterion ${fever ? 'met' : 'not met'} · MASCC ${mascc.score}/26`}
        right={<StatusBadge level={mascc.lowRisk ? 'ok' : 'warn'} doctor={`MASCC ${mascc.score} → ${mascc.lowRisk ? 'low risk (≥ 21)' : 'high risk (< 21)'}`} patient={mascc.lowRisk ? 'This fever may be treatable at home with close follow-up' : 'This fever needs treatment in hospital'} />}
      >
        <div className="rounded-lg border border-red-500/50 bg-red-500/10 p-4 text-[12px] leading-relaxed text-red-100">
          <span className="font-semibold text-red-300">The overriding rule:</span> in febrile neutropenia the first dose
          of broad-spectrum antibiotics goes in <span className="font-semibold">within 60 minutes of triage</span>. The
          risk score below is used AFTERWARDS, to decide <span className="font-semibold">where</span> the patient is
          treated (inpatient IV versus oral outpatient) — never <span className="font-semibold">whether</span> antibiotics
          are given, and never after a delay to compute it. Blood cultures before the first dose where this does not
          delay it. No score on this page outranks that clock.
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="MASCC risk index — original item weights, maximum 26"
              columns={[
                { key: 'item', label: 'Item' },
                { key: 'weights', label: 'Weight(s)', align: 'right' },
                { key: 'shown', label: 'This patient' },
                { key: 'points', label: 'Points', align: 'right' },
              ]}
              rows={mascc.rows.map((r) => ({ key: r.key, item: r.item, weights: r.weights, shown: r.shown, points: r.points }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>MASCC = {mascc.rows.map((r) => r.points).join(' + ')} = {mascc.score} / 26</div>
              <div>{mascc.score} {mascc.lowRisk ? '≥ 21 → LOW risk' : '< 21 → HIGH risk'}</div>
            </div>
            <Bar value={Math.min(mascc.score / 26, 1)} tone={mascc.lowRisk ? 'ok' : 'warn'} label={`MASCC ${mascc.score} of 26 — low-risk threshold 21`} />
          </div>
          <div className="space-y-3">
            <DataTable
              caption="Published outcomes by risk band — cohort averages, Klastersky derivation series, n = 756 episodes"
              columns={[
                { key: 'band', label: 'Risk band' },
                { key: 'complications', label: 'Serious complications', align: 'right' },
                { key: 'management', label: 'Consequence' },
              ]}
              rows={MASCC_OUTCOMES}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              These are cohort averages, not individual predictions: ≈ 5 % of low-risk and ≈ 24 % of high-risk episodes
              in the derivation series suffered serious complications, and the derived rule is that{' '}
              <span className="font-medium text-slate-300">only low-risk patients are candidates for oral outpatient
              therapy</span> — and only where an institutional pathway with 24-hour review access and reliable home
              support actually exists. Patients close to the 21 cut-off come from sparse cells of the derivation cohort;
              treat 20-21 as a grey zone, not a bright line.
            </p>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                <span className="font-medium text-slate-300">CISNE</span> (Clinical Index of Stable Febrile Neutropenia,
                Carbone et al., JCO 2010) is the solid-tumour-specific alternative and discriminates better than MASCC
                in that population — but it is deliberately NOT implemented on this page: its item weights cannot be
                transcribed here from the primary paper with confidence, and a mis-weighted score is worse than an absent
                one. Also note MASCC was derived largely in solid-tumour and lymphoma patients and performs worse in
                acute leukaemia and allogeneic HSCT, where inpatient management is the default regardless of score.
                Empiric choice: anti-pseudomonal β-lactam monotherapy (piperacillin-tazobactam, cefepime, meropenem);
                add vancomycin only for specific indications (catheter-related infection, skin/soft-tissue focus,
                haemodynamic instability, known MRSA colonisation), not routinely; antifungal cover is a day 4-7
                persistent-fever decision, not a day-1 one.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                A fever during chemotherapy can become dangerous within hours, so the team gives antibiotics first and
                works out the rest afterwards. If some patients score as low-risk they can often continue with antibiotic
                tablets at home — but only with daily check-ins and a 24-hour number to call. Ask your team which plan
                applies to you and what to do if you feel worse overnight.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="CTCAE v5.0 — grading toxicity, and what each grade conventionally changes"
        subtitle={`Worst grade today: G${ctcae.worst.grade} (${ctcae.worst.term}) · assumed reference limits: ANC LLN ${f1(ANC_LLN)}, platelet LLN ${PLT_LLN}, Hb LLN ${female ? f1(HB_LLN_F) : f1(HB_LLN_M)} g/dL`}
        right={<StatusBadge level={ctcae.worst.tone} doctor={`G${ctcae.worst.grade} ${ctcae.worst.term}`} patient={ctcae.worst.grade >= 3 ? 'Your most severe side effect needs a treatment-plan change' : ctcae.worst.grade === 2 ? 'Your most severe side effect is moderate and being monitored' : 'No severe side effects on today’s numbers'} />}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <DataTable
              caption="Grades computed from the input sliders — thresholds transcribed from CTCAE v5.0 (NCI-CTEP, 27 Nov 2017)"
              columns={[
                { key: 'term', label: 'Toxicity' },
                { key: 'shown', label: 'This patient' },
                { key: 'lln', label: 'Reference basis' },
                { key: 'grade', label: 'Grade', align: 'right' },
                { key: 'consequence', label: 'Conventional dose consequence' },
              ]}
              rows={ctcae.grades.map((g) => ({ key: g.key, term: g.term, shown: g.shown, lln: g.lln, grade: `G${g.grade}`, consequence: g.consequence }))}
            />
          </div>
          <div className="space-y-3">
            <Bar value={Math.min(ctcae.worst.grade / 4, 1)} tone={ctcae.worst.tone} label={`Worst grade G${ctcae.worst.grade} of G4`} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">CTCAE is a toxicity instrument, not a response
              instrument.</span> A shrinking tumour and a rising ALT can coexist; grading toxicity says nothing about
              whether the treatment is working (that is the RECIST card below), and tumour response says nothing about
              whether the toxicity is dose-limiting. Both are recorded, neither substitutes for the other.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">"ULN" and "LLN" are assay-specific.</span> A 2.8 × ULN ALT is
              a different absolute number in a lab whose ULN is 35 U/L than in one whose ULN is 55 U/L, and CTCAE grades
              the multiple, not the enzyme value. Thresholds here also assume a normal baseline; v5.0 uses different
              multiples when the baseline is already abnormal.
            </div>
            {isDoctor ? (
              <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[10px] leading-relaxed text-slate-500">
                <div>neutropenia: G1 {'<LLN'}-1.5 · G2 {'<'}1.5-1.0 · G3 {'<'}1.0-0.5 · G4 {'<'}0.5 ×10⁹/L</div>
                <div>febrile neutropenia: ANC {'<'}1.0 + fever → G3 event by definition</div>
                <div>thrombocytopenia: G1 {'<LLN'}-75 · G2 {'<'}75-50 · G3 {'<'}50-25 (bleeding/transfusion) · G4 {'<'}25 (life-threatening)</div>
                <div>anaemia: G1 {'<LLN'}-10.0 · G2 {'<'}10.0-8.0 · G3 {'<'}8.0 (transfusion indicated) · G4 life-threatening</div>
                <div>diarrhoea: G1 +{'<'}4 · G2 +4-6 · G3 +≥7 stools/day over baseline</div>
                <div>ALT/AST: G1 {'>'}1-3 · G2 {'>'}3-5 · G3 {'>'}5-20 · G4 {'>'}20 × ULN</div>
                <div className="mt-1 text-slate-600">Grade 3/4 thrombocytopenia and grade 4 anaemia carry clinical qualifiers in v5.0 that a count alone cannot supply — count-only grading is labelled as an approximation.</div>
              </div>
            ) : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="RECIST 1.1 — and the scan iRECIST refuses to call progression yet"
        subtitle={`Sum of longest diameters ${sumBaseline} mm → ${sumFollowup} mm · change ${recist.pct >= 0 ? '+' : ''}${f1(recist.pct)} % and ${recist.absChange >= 0 ? '+' : ''}${f0(recist.absChange)} mm`}
        right={<StatusBadge level={recist.tone} doctor={`RECIST 1.1: ${recist.cat} · iRECIST: ${recist.irecist.cat}`} patient={recist.cat === 'PD' ? 'This scan looks like growth, but on immunotherapy the team may confirm with a second scan before changing anything' : recist.cat === 'PR' ? 'The measured cancer has shrunk' : recist.cat === 'CR' ? 'No measurable cancer remains on this scan' : 'The measured cancer is roughly stable'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Baseline (reference) sum of target-lesion longest diameters" unit="mm" value={sumBaseline} min={5} max={200} onChange={setSumBaseline} />
            <Slider label="Follow-up scan sum" unit="mm" value={sumFollowup} min={0} max={300} onChange={setSumFollowup} />
            <div className="grid gap-2">
              <Toggle label="All target lesions disappeared" value={crDisappeared} onChange={setCrDisappeared} />
              <Toggle label="All pathological lymph nodes reduced to < 10 mm short axis" value={crNodes} onChange={setCrNodes} hint="Both CR conditions must hold; nodal short axis is what nodes contribute to the sum" />
              <Toggle label="Unequivocal progression of non-target lesions" value={nontargetPd} onChange={setNontargetPd} hint="PD regardless of the target-lesion arithmetic" />
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>% change = ({sumFollowup} − {sumBaseline}) ÷ {sumBaseline} × 100 = {recist.pct >= 0 ? '+' : ''}{f1(recist.pct)} %</div>
              <div>absolute change = {sumFollowup} − {sumBaseline} = {recist.absChange >= 0 ? '+' : ''}{f0(recist.absChange)} mm</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">RECIST 1.1 → {recist.cat}: {recist.reason}</div>
            </div>
            <DataTable
              caption="Why PD needs BOTH criteria — worked examples computed with the same function"
              columns={[
                { key: 'sums', label: 'Sum (mm)' },
                { key: 'pct', label: '% change', align: 'right' },
                { key: 'abs', label: 'Δ mm', align: 'right' },
                { key: 'cat', label: 'Call' },
              ]}
              rows={recist.examples}
            />
            <p className="text-[10px] leading-relaxed text-slate-500">
              A 6 mm lesion growing to 8 mm is a 33 % increase but only 2 mm — RECIST 1.1 deliberately refuses to call
              that progression, because a millimetre or two of measurement noise on a tiny lesion would otherwise flip
              the answer. PD requires ≥ 20 % AND ≥ 5 mm (referenced to the nadir — the smallest sum recorded — while PR
              is referenced to baseline; this page collects one reference value, flagged as a simplification). A new
              lesion is also PD and is not modelled here.
            </p>
          </div>
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className={`rounded-lg border p-4 ${recist.cat === 'PD' ? 'border-red-500/40 bg-red-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
                <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">RECIST 1.1 (Eisenhauer 2009)</div>
                <div className="mt-1 text-lg font-semibold text-slate-100">{recist.cat}</div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  Purely anatomical: CR / PR (≥ 30 % decrease) / PD (≥ 20 % + ≥ 5 mm, or unequivocal non-target
                  progression, or a new lesion) / SD. Under RECIST 1.1 this scan {recist.cat === 'PD' ? 'ends the treatment — progression is progression' : 'is read at face value'}.
                </p>
              </div>
              <div className={`rounded-lg border p-4 ${recist.cat === 'PD' ? 'border-amber-500/40 bg-amber-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
                <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">iRECIST (Seymour 2017)</div>
                <div className="mt-1 text-lg font-semibold text-slate-100">{recist.irecist.cat}</div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{recist.irecist.meaning}</p>
              </div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The two classifications disagree, and that is the point.</span>{' '}
              RECIST 1.1 was built for cytotoxic drugs, where a growing tumour means a failing drug. Immunotherapy
              breaks the assumption: T-cell infiltration can make lesions transiently larger before they shrink
              (pseudoprogression), and responses can arrive months later. Applying RECIST 1.1 naively would stop an
              effective checkpoint inhibitor at exactly the wrong moment. iRECIST does not average the disagreement away
              — it relabels the first PD as <span className="font-medium text-slate-200">iUPD (unconfirmed)</span>,
              continues treatment in clinically stable patients, and demands a repeat scan 4-8 weeks later: confirmation
              makes it iCPD (stop), regression makes it iDCP (it was pseudoprogression). The consequence of choosing
              wrong is asymmetric — stopping a working drug early versus treating through true progression for 4-8
              weeks — so iRECIST also requires explicit clinical-stability criteria before treatment continues.
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Also out of scope here: measurable-disease rules (≥ 10 mm long axis, nodes ≥ 15 mm short axis; max 5
                target lesions, ≤ 2 per organ), the treatment of equivocal non-target progression, and the fact that
                RECIST sums are one-dimensional while tumour burden is three-dimensional — which is why volumetric and
                functional reads (PET, DWI-MRI) increasingly arbitrate cases RECIST classifies as SD.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Scans measure size, not activity. On immunotherapy a scan can look worse before it looks better, which
                is why your team may repeat a concerning scan a few weeks later before changing treatment. Ask them
                which rule (RECIST or iRECIST) applies to your regimen — it changes what &quot;progression&quot; means.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Tumour lysis syndrome — Cairo-Bishop criteria and the prophylaxis decision"
        subtitle={`Criteria met: ${tls.metCount} of 4 · laboratory TLS ${tls.labTls ? 'PRESENT' : 'absent'} · clinical TLS ${tls.clinicalTls ? 'PRESENT' : 'absent'}`}
        right={<StatusBadge level={tls.clinicalTls ? 'crit' : tls.labTls ? 'warn' : 'ok'} doctor={`${tls.labTls ? 'Lab TLS' : 'No lab TLS'}${tls.clinicalTls ? ' + clinical TLS' : ''} · risk tier ${tlsRisk}`} patient={tls.clinicalTls ? 'There are signs the tumour breakdown is affecting organs — this needs urgent treatment' : tls.labTls ? 'Blood tests show tumour breakdown that needs treatment now' : 'No tumour lysis on today’s tests'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex gap-2">
              {TLS_RISK_TIERS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTlsRisk(t.key)}
                  className={`flex-1 rounded-lg border px-2 py-1 text-[11px] transition ${tlsRisk === t.key ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400 hover:border-slate-500/60'}`}
                >
                  {t.tier}
                </button>
              ))}
            </div>
            <DataTable
              caption="Cairo-Bishop laboratory criteria — ≥ 2 required, within 3 days before to 7 days after starting therapy (timing assumed, not modelled)"
              columns={[
                { key: 'analyte', label: 'Analyte' },
                { key: 'threshold', label: 'Absolute threshold' },
                { key: 'value', label: 'This patient', align: 'right' },
                { key: 'delta', label: 'Δ ≥ 25 % from baseline' },
                { key: 'met', label: 'Criterion met' },
              ]}
              rows={tls.criteria.map((c) => ({ key: c.key, analyte: c.analyte, threshold: c.threshold, value: c.value, delta: c.delta ? 'yes' : 'no', met: c.met ? 'YES' : 'no' }))}
            />
            <div className="space-y-2">
              <Slider label="Uric acid" unit="µmol/L" value={urate} min={100} max={900} step={5} onChange={setUrate} />
              <Slider label="Potassium" unit="mmol/L" value={potassium} min={3} max={8} step={0.1} onChange={setPotassium} />
              <Slider label="Phosphate" unit="mmol/L" value={phosphate} min={0.5} max={3.5} step={0.05} onChange={setPhosphate} />
              <Slider label="Calcium" unit="mmol/L" value={calcium} min={1.4} max={3} step={0.05} onChange={setCalcium} />
              <div className="grid gap-2 sm:grid-cols-2">
                <Toggle label="Urate ≥ 25 % change from baseline" value={urateDelta} onChange={setUrateDelta} />
                <Toggle label="Potassium ≥ 25 % change from baseline" value={potassiumDelta} onChange={setPotassiumDelta} />
                <Toggle label="Phosphate ≥ 25 % change from baseline" value={phosphateDelta} onChange={setPhosphateDelta} />
                <Toggle label="Calcium ≥ 25 % change from baseline" value={calciumDelta} onChange={setCalciumDelta} />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Toggle label="Creatinine ≥ 1.5 × ULN" value={tlsCreatinine} onChange={setTlsCreatinine} hint="Clinical-TLS criterion" />
                <Toggle label="Arrhythmia / sudden death" value={tlsArrhythmia} onChange={setTlsArrhythmia} hint="Clinical-TLS criterion" />
                <Toggle label="Seizure" value={tlsSeizure} onChange={setTlsSeizure} hint="Clinical-TLS criterion" />
              </div>
            </div>
            <Bar value={Math.min(tls.metCount / 4, 1)} tone={tls.metCount >= 2 ? 'crit' : tls.metCount === 1 ? 'warn' : 'ok'} label={`${tls.metCount} of 4 Cairo-Bishop laboratory criteria met (≥ 2 = laboratory TLS)`} />
          </div>
          <div className="space-y-3">
            <DataTable
              caption="Risk stratification by disease (Coiffier et al., JCO 2008) and baseline prophylaxis"
              columns={[
                { key: 'tier', label: 'Risk' },
                { key: 'diseases', label: 'Typical diseases' },
                { key: 'prophylaxis', label: 'Baseline prophylaxis' },
              ]}
              rows={TLS_RISK_TIERS.map((t) => ({ key: `t${t.key}`, tier: tlsRisk === t.key ? `→ ${t.tier}` : t.tier, diseases: t.diseases, prophylaxis: t.prophylaxis }))}
            />
            <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${tls.prophylaxis.tone === 'crit' ? 'border-red-500/40 bg-red-500/10 text-red-100' : 'border-slate-700/60 bg-slate-900/60 text-slate-300'}`}>
              <span className="font-medium">{tls.prophylaxis.headline}.</span> {tls.prophylaxis.text}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Clinical TLS</span> = laboratory TLS plus at least one of:
              creatinine ≥ 1.5 × ULN, arrhythmia/sudden death, or seizure. {tls.labTls ? (tls.clinicalTls ? 'This patient meets organ-damage criteria — ICU-level monitoring, treat the driving electrolyte (usually K⁺ or Ca²⁺/PO₄³⁻ product), and consider renal-replacement therapy for refractory hyperkalaemia.' : 'Laboratory TLS without organ damage — it becomes clinical TLS the moment creatinine, rhythm or neurological criteria appear; monitoring interval matters more than any single value.') : 'Not applicable without laboratory TLS.'}
            </div>
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-[11px] leading-relaxed text-red-100">
              <span className="font-medium text-red-300">Two hard facts about rasburicase.</span> (1){' '}
              <span className="font-medium">G6PD deficiency is an absolute contraindication</span> — the enzyme produces
              hydrogen peroxide while degrading urate, causing severe haemolysis and methaemoglobinaemia in G6PD-deficient
              patients ({g6pd ? 'FLAGGED ON THIS PATIENT' : 'not flagged on this patient — screen at-risk ancestries before ordering'}).
              (2) After rasburicase, <span className="font-medium">blood samples must be drawn into pre-chilled heparin
              tubes, transported on ice and analysed within ~4 hours</span> — otherwise the drug keeps destroying urate
              in the tube and the reported level is falsely low, exactly when the number is being used to decide whether
              to redose.
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Supportive details with real numbers: hydration 2-3 L/m²/day WITHOUT potassium in the fluid once TLS is
                established; alkalinisation is no longer recommended (it lowers urate solubility benefit but precipitates
                calcium-phosphate in the tubules); treat hyperphosphataemia with binders, not by chasing the calcium —
                asymptomatic hypocalcaemia during TLS should NOT be corrected unless symptomatic or severe, because
                added calcium fuels calcium-phosphate deposition. Incidence figures by disease vary too widely between
                series (prophylaxis era, definition used) to quote honestly on one line here, which is why the table
                above drives prophylaxis from the risk tier rather than from a percentage.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                When chemotherapy breaks cancer cells open quickly, they release their contents into the blood. At best
                the kidneys flush this away with extra fluid; when the risk is higher you may get a medicine
                (allopurinol or rasburicase) that deals with uric acid specifically. Muscle cramps, a racing or irregular
                heartbeat, confusion or seizures after starting treatment need same-hour medical attention.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Chemotherapy-induced nausea and vomiting — tiers, prophylaxis and the delayed phase"
        subtitle={`This patient's carboplatin at AUC ${targetAuc} is ${emeticTier === 'high' ? 'HIGH' : 'MODERATE'} emetogenic risk — carboplatin AUC ≥ 4 was reclassified from moderate to high by the 2016 MASCC/ESMO update`}
        right={<StatusBadge level={emeticTier === 'high' ? 'warn' : 'info'} doctor={`${emeticTier === 'high' ? 'High risk (≥ 90 % FONO without prophylaxis): four-drug regimen' : 'Moderate risk (30-90 %): 5-HT3 + dexamethasone ± NK1'}`} patient="You should receive anti-sickness medicine BEFORE each chemotherapy dose — prevention works far better than rescue" />}
      >
        <div className="space-y-3">
          <DataTable
            caption="Emetogenic risk tiers (frequency of acute emesis WITHOUT prophylaxis) and guideline-directed regimens — ASCO/MASCC-ESMO/NCCN"
            columns={[
              { key: 'tier', label: 'Tier' },
              { key: 'examples', label: 'Representative agents' },
              { key: 'regimen', label: 'Acute-phase prophylaxis (day 1)' },
              { key: 'delayed', label: 'Delayed-phase cover (day 2-4)' },
            ]}
            rows={EMETIC_TIERS.map((t) => ({ key: t.key, tier: t.key === emeticTier && t.key !== 'low' && t.key !== 'min' ? `→ ${t.tier}` : t.tier, examples: t.examples, regimen: t.regimen, delayed: t.delayed }))}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The delayed-phase problem.</span> Cisplatin and
              doxorubicin/cyclophosphamide produce delayed emesis beginning after 24 h and peaking at 48-72 h, mediated
              largely by substance P at NK1 receptors rather than serotonin at 5-HT3 receptors. A day-1-only
              &quot;5-HT3 + dexamethasone&quot; regimen covers the acute phase and then simply misses this — the patient
              vomits at home on days 2-4 and concludes the drugs failed. That is what the day 2-4 column above is for:
              aprepitant days 1-3 or netupitant day 1, dexamethasone days 2-4, olanzapine days 1-4 in high-risk
              regimens.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Breakthrough is not rescue.</span>{' '}
              <span className="font-medium text-slate-300">Breakthrough</span> = emesis despite prophylaxis in the
              current cycle: treat by adding an agent from a different pharmacological class — olanzapine 5-10 mg is the
              best-evidenced single addition (Navari 2013) — and give it scheduled, not &quot;as needed&quot;.{' '}
              <span className="font-medium text-slate-300">Rescue (rechallenge)</span> = the next cycle: escalate the
              prophylactic regimen itself — move up a tier, add the missing NK1 antagonist or olanzapine, switch to
              palonosetron, or split cisplatin over two days. Failing to escalate after a breakthrough episode is the
              most common preventable cause of cycle-after-cycle vomiting.
            </div>
          </div>
          {isDoctor ? (
            <p className="text-[11px] leading-relaxed text-slate-500">
              Patient-level risk modifiers sit on top of the agent tier and are not computed here because they are
              descriptive, not scored: younger age, female sex, low alcohol intake, prior morning sickness, anxiety and
              a history of poor emesis control all push risk upward; the guidelines recommend treating to the higher of
              agent-tier or patient-factor risk. Anticipatory nausea/vomiting is a conditioned response and is treated
              with behavioural therapy ± a benzodiazepine, not by escalating antiemetics.
            </p>
          ) : (
            <p className="text-[11px] leading-relaxed text-slate-500">
              Anti-sickness tablets work best taken on schedule BEFORE sickness starts, including on the days after
              chemotherapy. If you are still queasy despite them, tell the team which day it happens — vomiting mainly on
              day 1 and vomiting mainly on days 2-4 need different medicines, and there is always another option to try.
            </p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="What this module is not"
        subtitle="Scope and failure modes, stated plainly"
      >
        <div className="grid gap-2 text-[11px] leading-relaxed text-slate-400 md:grid-cols-3">
          <div>
            <span className="font-medium text-slate-200">Every patient here is synthetic.</span> One invented record
            drives all seven sections so the arithmetic can be followed; no real chart, no real lab feed, and nothing on
            this page is validated on this platform&apos;s data. The event rates shown (MASCC complications, emesis
            frequencies) are cohort averages from published series — applied to one person they are context, not
            prediction, and the cells nearest decision cut-offs are the sparsest.
          </div>
          <div>
            <span className="font-medium text-slate-200">No staging, no molecular board.</span> Diagnosis and stage
            require pathology and imaging that do not exist here: no AJCC TNM, no grade, no receptor or genomic status
            (ER/PR/HER2, EGFR/ALK, PD-L1, TMB, HRD), and no tumour-board simulation of treatment selection. RECIST needs
            real scans read by a radiologist; this page only classifies sums of diameters that someone typed in.
          </div>
          <div>
            <span className="font-medium text-slate-200">Nothing replaces a clinician.</span> Doses shown are formula
            outputs, not prescriptions: institutions round to vial sizes, cap total doses, adjust for hepatic function,
            third-space fluids, prior toxicity and trial protocols — none of which is modelled. CTCAE grades 3-4 for
            several toxicities require clinical context a number cannot carry. CISNE, geriatric assessment and
            paediatric thresholds are deliberately absent. In febrile neutropenia the antibiotic clock (60 minutes)
            outranks every score on this page.
          </div>
        </div>
      </SectionCard>
    </PageShell>
  );
}
