/**
 * Hepatology module (`/modules/hepatology`) — one of the 13-module clinical
 * suite, expanded into a standalone page. Gastroenterology and the acutely ill
 * liver patient: chronic liver severity, acute decompensation, and the four
 * emergencies that kill a cirrhotic patient in a weekend.
 *
 * ---------------------------------------------------------------------------
 * WHAT IS ACTUALLY COMPUTED HERE
 * ---------------------------------------------------------------------------
 *
 * 1. CHILD-PUGH (Child & Turcotte 1964, modified by Pugh 1973; Pugh RNH,
 *    Murray-Lyon IM, Dawson JL, Pietroni MC, Williams R. Br J Surg
 *    1973;60:646-9). Five variables scored 1/2/3, total 5-15.
 *      bilirubin  <34 / 34-50 / >50 µmol/L   (<2 / 2-3 / >3 mg/dL)
 *      albumin    >35 / 28-35 / <28 g/L
 *      INR        <1.7 / 1.7-2.3 / >2.3      OR PT prolongation <4 / 4-6 / >6 s
 *      ascites    none / mild-or-controlled / moderate-severe
 *      enceph.    none / grade 1-2 or controlled / grade 3-4
 *    Class A 5-6, B 7-9, C 10-15. BOTH coagulation conventions are computed
 *    and displayed side by side because they disagree on this patient.
 *
 * 2. MELD 3.0 (Kim WR, Berg T, Assenova M, et al. "Optimal Model for
 *    Allocation of Livers for Transplantation", 2021; implemented into OPTN
 *    allocation policy with effect from 13 July 2023).
 *      MELD 3.0 = 1.33(if female)
 *               + 4.56 × ln(bilirubin mg/dL)
 *               + 0.82 × (130 − Na mmol/L)
 *               − 0.24 × ln(bilirubin) × (130 − Na)
 *               + 9.09 × ln(INR)
 *               + 11.14 × ln(creatinine mg/dL)
 *               + 1.85 × (3.5 − albumin g/dL)
 *               − 1.83 × (3.5 − albumin) × ln(creatinine)
 *               + 6
 *    Bounds, all implemented and all reported on the page: bilirubin, INR and
 *    creatinine floored at 1.0; bilirubin capped at 40 mg/dL; creatinine capped
 *    at 9.0 mg/dL and forced to 4.0 mg/dL if dialysis ≥2× in the prior week;
 *    Na clamped to 125-137 mmol/L; albumin clamped to 2.5-3.5 g/dL; result
 *    rounded, floored at 6 and capped at 40.
 *
 * 3. MELD-Na (OPTN 2016 policy, from Kim WR et al. Hepatology 2008;47:906
 *    re-derived for allocation): MELD(i) = 3.78 × ln(bilirubin mg/dL) +
 *    11.2 × ln(INR) + 9.57 × ln(creatinine mg/dL) + 6.43, labs floored at 1.0,
 *    creatinine capped at 4.0 mg/dL (dialysis ≥2×/week → 4.0), rounded, floored
 *    at 6, capped at 40; then if MELD(i) > 11, MELD-Na = MELD(i) +
 *    1.32 × (137 − Na) − 0.033 × MELD(i) × (137 − Na) with Na clamped to
 *    125-137, rounded and capped at 40.
 *
 * 4. ORIGINAL MELD (Malinchoc M, Kamath PS, Gordon FD, et al. Hepatology
 *    2000;31:1361-7; derivation cohort n = 231 TIPS recipients): identical
 *    coefficients to MELD(i) above, displayed unrounded and without the OPTN
 *    rounding/floor policy, so the reader can see that the difference between
 *    "original MELD" and "MELD(i)" is policy, not mathematics.
 *
 * 5. MELD 90-DAY MORTALITY TABLE. Bands and percentages as conventionally
 *    tabulated from the Malinchoc/Kamath MELD literature and reproduced in
 *    Dharmarajan S, Wideman SM, Ouyang DW. "MELD score in clinical practice."
 *    Cells, Tissues, Organs / J Clin Med review series: >40 = 71.3 %,
 *    30-39 = 52.6 %, 20-29 = 19.6 %, 10-19 = 6.0 %, <10 = 1.9 %. Cohort
 *    averages from waitlisted and referral populations. The >40 cell is sparse
 *    (very few patients) and is labelled as such.
 *
 * 6. CHILD-PUGH HISTORICAL SURVIVAL. One-year ≈100 / 80 / 45 % and two-year
 *    ≈85 / 60 / 35 % for classes A / B / C, from the original surgical cohorts
 *    as tabulated in Durand F, Valla D. J Hepatol 2005;42:13-9. Pre-beta-
 *    blocker, pre-antibiotic-prophylaxis, pre-TIPS figures; labelled historical
 *    everywhere they appear.
 *
 * 7. ACUTE-ON-CHRONIC LIVER FAILURE, EASL-CLIF definition from the CANONIC
 *    study (Moreau R, Jalan R, Gines P, et al. J Hepatol 2013;58:1152-61,
 *    n = 1343). Six organ failures with the published CLIF-C Organ Failure
 *    thresholds:
 *      liver        bilirubin ≥12 mg/dL (≥205 µmol/L)
 *      kidney       creatinine ≥2.0 mg/dL (≥177 µmol/L) or renal replacement
 *      brain        West-Haven hepatic encephalopathy grade ≥2
 *      coagulation  INR ≥1.5
 *      circulation  use of any vasoactive drug
 *      respiration  PaO2/FiO2 ≤200 or SpO2/FiO2 ≤215
 *    Grade 0 = no organ failure (acute decompensation), 1 = single, 2 = two or
 *    three, 3 = four or more. Mortality table transcribed per the page brief:
 *    28-day ≈1.9 / 6.1 / 15.4 / 41.5 % and 90-day ≈3 / 20 / 32 / 79 %. See the
 *    denominator-convention note rendered with the table — grades 1 and 2 are
 *    the contested cells and the page says so rather than presenting one number
 *    as the only number.
 *
 * 8. HEPATIC ENCEPHALOPATHY. West-Haven grades 0-4 with full descriptor text
 *    (Conn HO et al., the original grading; "minimal/covert" terminology after
 *    the 2014 ISHEN working party). Nine-item precipitant checklist, ammonia
 *    caveat, treatment ladder, and the protein-restriction myth. No numeric
 *    score is computed for HE because none is validated — grading is clinical.
 *
 * 9. BAVENO VII / BAVENO VI CSPH RULE (de Franchis R, et al. Baveno VII
 *    consensus, J Hepatol 2022;76:704-39; original rule Baveno VI, 2015).
 *    Liver stiffness measurement <15 kPa AND platelets >150 ×10⁹/L identifies
 *    patients who may avoid screening endoscopy for clinically significant
 *    portal hypertension. Driven by two sliders. Published performance: in the
 *    pooled derivation/validation cohorts roughly 5 % of patients meeting both
 *    criteria nonetheless had varices needing treatment (negative predictive
 *    value ≈95 % for high-risk varices, ≈90 % for any varices).
 *
 * 10. ACUTE VARICEAL HAEMORRHAGE, timed engine:
 *    - Restrictive transfusion to Hb 7-8 g/dL: Villanueva C, et al. NEJM
 *      2013;368:11-21 (n = 92, single centre, stopped early). 45-day survival
 *      95 % restrictive vs 82 % liberal; re-bleeding 10 % vs 33 %. The NNTs on
 *      this page (≈8 for survival, ≈4 for re-bleeding) are computed from those
 *      two differences, not asserted.
 *    - Vasoactive drug for 2-5 days (terlipressin, somatostatin, octreotide).
 *    - Prophylactic antibiotics max 7 days: Chavez-Tapia NC, et al. Cochrane
 *      Database Syst Rev 2010 (12 RCTs). Mortality RR ≈0.79, bacterial
 *      infection RR ≈0.64. The NNT table below is computed across three stated
 *      baseline mortalities because the Cochrane pool mixes eras; the baselines
 *      are labelled as assumed cohort averages.
 *    - Endoscopy within 12 hours (Baveno VII).
 *    - Pre-emptive TIPS within 72 h for Child-Pugh C 10-13, or Child-Pugh B
 *      with active bleeding at endoscopy: García-Pagán JC, et al. NEJM
 *      2010;362:2370-9 (n ≈ 63). One-year re-bleeding fell from ≈15 % to ≈3 %
 *      with a survival advantage at one year; the trial is small and has not
 *      been replicated at scale, which is why this page renders it as
 *      "consider", never "always".
 *    - Terlipressin safety: CONFIRM trial, Wong F, et al. NEJM
 *      2021;385:688-99 (n = 199, hepatorenal syndrome type 1). HRS reversal
 *      ≈32 % vs ≈17 %, but respiratory failure ≈11 % vs ≈2 % including fatal
 *      cases; contraindicated in established ischaemic cardiovascular disease.
 *
 * 11. ACUTE PANCREATITIS — Revised Atlanta Classification 2012 (Banks PA,
 *     Bollen TL, Dervenis C, et al. Gut 2013;62:102-11), driven by toggles plus
 *     a persistent-organ-failure duration input.
 *
 * 12. MODIFIED MARSHALL SCORE (Marshall JC 1995, modified in the Revised
 *     Atlanta 2012 appendix) for three organ systems:
 *     respiratory PaO2/FiO2  ≥400=0, 301-400=1, 201-300=2, 101-200=3, ≤100=4
 *     cardiovascular  SBP >90=0; ≤90 fluid-responsive=1; ≤90 not fluid-
 *       responsive=2; ≤90 with pH <7.3=3; ≤90 with pH <7.2=4
 *     renal  creatinine <1.4 mg/dL (<125 µmol/L)=0, 1.4-1.9=1, >1.9-3.6=2,
 *       >3.6-4.9=3, >4.9=4
 *     A score ≥2 in ANY single system defines organ failure. IMPLEMENTATION
 *     CHOICE NOT IN THE ORIGINAL TABLE: renal is forced to 4 when the patient is
 *     on renal replacement therapy, because a dialysed patient has no
 *     interpretable creatinine. That convention is stated on the page.
 *
 * 13. BISAP (Wu BU, Johannes RS, Sun X, Tabak Y, Conwell DL, Banks PA. Am J
 *     Gastroenterol 2008;103:3140-9; derivation n = 17 922 admissions).
 *     BUN >25 mg/dL (8.9 mmol/L), impaired mental status, SIRS, age >60,
 *     pleural effusion — one point each, 0-5. In-hospital mortality ≈0.1, 0.9,
 *     1.9, 5.3, 12.7 and 22.5 % for scores 0-5. The score-5 cell is sparse.
 *     Urea is taken in mmol/L from the slider and converted at ×2.8 to mg/dL
 *     BUN; the conversion is shown.
 *
 * 14. FLUID RESUSCITATION REVERSAL — WATERFALL trial, Pando N, Boxhoorn L,
 *     van Dijk SM, et al. NEJM 2022;387:2010-8 (n = 156, stopped early on
 *     safety monitoring). Aggressive (20 mL/kg bolus then 3 mL/kg/h) vs
 *     moderate (10 mL/kg bolus only if hypovolaemic, then 1.5 mL/kg/h):
 *     fluid overload ≈5.7 % moderate vs ≈20.5 % aggressive, with no increase in
 *     severe pancreatitis (≈6.6 % vs ≈5.5 %) or death. Lactated Ringer's named
 *     as the preferred crystalloid.
 *
 * 15. MADDREY DISCRIMINANT FUNCTION (Maddrey WC, Boitnott JK, Bedine MS, et al.
 *     Gastroenterology 1978;75:218-23): DF = 4.6 × (patient PT − control PT, in
 *     seconds) + total bilirubin in mg/dL. ≥32 defines severe alcoholic
 *     hepatitis and is the conventional threshold for considering
 *     prednisolone 40 mg daily for 28 days. STOPAH: Thursz MR, et al. NEJM
 *     2015;372:1619-28 (n = 1103) — 28-day mortality lower with prednisolone
 *     (≈17 % vs ≈21 %, significant only after adjustment for baseline
 *     imbalance), no survival benefit at 90 days or one year. Pentoxifylline
 *     showed no benefit and is no longer recommended.
 *
 * 16. MASLD/MASH NOMENCLATURE AND FIBROSIS TRIAGE — Rinella ME, Lazarus JV,
 *     Ratziu V, et al. multisociety Delphi consensus, Hepatology 2023;77:1998-
 *     2002 / J Hepatol 2023;79:1542-56 (236 panellists): NAFLD→MASLD,
 *     NASH→MASH, plus the new MetALD overlap category (weekly alcohol
 *     140-350 g female, 210-420 g male alongside ≥1 cardiometabolic criterion).
 *     FIB-4 = (age × AST U/L) / (platelets ×10⁹/L × √ALT U/L) — Sterling/Imbert-
 *     Bismut, operationalised in current guidance with a low cut-off of 1.3
 *     (raised to 2.0 at age ≥65 because FIB-4 rises with age independently of
 *     fibrosis) and a high cut-off of 2.67. Two-step pathway to liver stiffness
 *     measurement: <8 kPa makes advanced fibrosis unlikely, 8-12 indeterminate,
 *     >12-15 suggests advanced fibrosis or cirrhosis. APRI = (AST / AST ULN ×
 *     100) / platelets ×10⁹/L (Wai CT, Hepatology 2003) with 0.5 to exclude and
 *     1.5 to suggest significant fibrosis, >2 for cirrhosis — rendered as a
 *     third, weaker instrument.
 *
 * ---------------------------------------------------------------------------
 * UNIT CONVERSIONS — where this page's bugs would live
 * ---------------------------------------------------------------------------
 *   bilirubin   µmol/L ÷ 17.1  = mg/dL      (shown long-hand on the page)
 *   creatinine  µmol/L ÷ 88.4  = mg/dL      (shown long-hand on the page)
 *   albumin     g/L    ÷ 10    = g/dL
 *   urea        mmol/L × 2.8   = BUN mg/dL
 * Every logarithm is taken of a value floored at 1.0, exactly as the published
 * equations specify, so no ln(0) or ln(negative) is reachable from a slider.
 * The platelet count appears in two denominators (FIB-4 and APRI) and is
 * floored at 1 ×10⁹/L; ALT is floored at 1 U/L before the square root.
 *
 * ---------------------------------------------------------------------------
 * DELIBERATELY NOT COMPUTED, AND WHY
 * ---------------------------------------------------------------------------
 *   - THE LILLE SCORE IS NOT IMPLEMENTED. It uses the day-7 bilirubin response
 *     to decide whether to stop corticosteroids at day 7 in severe alcoholic
 *     hepatitis. Its published coefficients (Louvet A, et al. Hepatology
 *     2007;45:1348-54) were NOT transcribed into this build because they could
 *     not be verified against the primary source here, and inventing or
 *     approximating coefficients for a score that decides whether to stop a
 *     life-prolonging drug would be worse than naming the gap. The page says
 *     this in its own card.
 *   - MELD-Na exceptions and standard-exception scores, HCC exception points
 *     and the OPTN "MELD cap at 40 for exception tumours" rules are allocation
 *     policy, not physiology, and are out of scope.
 *   - No transplant assessment or organ allocation of any kind. MELD and
 *     Child-Pugh are allocation and prognostic instruments; neither decides who
 *     gets a liver.
 *   - The ALBI grade, the Glasgow Alcoholic Hepatitis Score, the ABIC score and
 *     the FIB-5 index are named where relevant but not implemented — each needs
 *     an input this page does not collect (lymphocyte count, WCC, day-4/7 labs)
 *     or coefficients not verifiable here.
 *   - No imaging is interpreted. Liver stiffness is a number typed in, not a
 *     measured elastography trace; CAP (controlled attenuation parameter) is
 *     not collected, so steatosis is a toggle.
 *   - No ammonia. Venous ammonia is not an input anywhere on this page, on
 *     purpose — see the encephalopathy card.
 *   - Hepatocellular carcinoma surveillance intervals, portal vein thrombosis
 *     anticoagulation decisions, and the BCLC staging system are not modelled.
 *   - Every rate on this page is a cohort average from a published table applied
 *     to a synthetic patient. None of it is validated on this platform's data.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f0 = (n) => Number(n).toFixed(0);
const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);

/* Unit conversion constants. Bilirubin and creatinine are the two places this
   page can silently go wrong, so both are named rather than inlined. */
const BILI_DIV = 17.1;   // µmol/L → mg/dL
const CREAT_DIV = 88.4;  // µmol/L → mg/dL
const UREA_TO_BUN = 2.8; // mmol/L urea → mg/dL blood urea nitrogen

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
/* Every published MELD variant sets a lab value below 1.0 to 1.0 before taking
   the logarithm, which makes ln() of the floored value 0. Same guard, so no
   slider position can produce -Infinity or NaN. */
const ln1 = (v) => Math.log(Math.max(Number(v) || 0, 1));

/* -------------------------------------------------- published rate tables */

/**
 * Child-Pugh survival from the original surgical cohorts, as tabulated in
 * Durand F, Valla D. "Assessment of the prognosis of cirrhosis: Child-Pugh,
 * MELD." J Hepatol 2005;42:13-9, themselves derived from Child & Turcotte 1964
 * and Pugh 1973. HISTORICAL: these patients had no beta-blocker prophylaxis, no
 * antibiotic prophylaxis for variceal bleeding, no TIPS and no transplant
 * pathway. Shown with that label everywhere.
 */
const CHILD_SURVIVAL = [
  { key: 'A', cls: 'A', points: '5 to 6', one: 100, two: 85, note: 'Historical cohort average; operated on for oesophageal varices in the 1960s-70s' },
  { key: 'B', cls: 'B', points: '7 to 9', one: 80, two: 60, note: 'Historical cohort average' },
  { key: 'C', cls: 'C', points: '10 to 15', one: 45, two: 35, note: 'Historical cohort average; the class-C cell is the sparsest in the original series' },
];

/**
 * 90-day mortality by MELD band. Convention after Malinchoc 2000 (TIPS cohort,
 * n = 231) as tabulated by Kamath & Wiesner and reproduced across the MELD
 * review literature. Cohort averages from waitlisted and referral populations —
 * they are NOT individual predictions and they are NOT transplant-outcome
 * figures. The ">40" cell contains very few patients in every cohort that
 * reports it.
 */
const MELD_BANDS = [
  { key: 'm0', band: 'below 10', lo: 0, hi: 9, mort: 1.9, sparse: 'no' },
  { key: 'm1', band: '10 to 19', lo: 10, hi: 19, mort: 6.0, sparse: 'no' },
  { key: 'm2', band: '20 to 29', lo: 20, hi: 29, mort: 19.6, sparse: 'no' },
  { key: 'm3', band: '30 to 39', lo: 30, hi: 39, mort: 52.6, sparse: 'moderately sparse' },
  { key: 'm4', band: 'above 40', lo: 40, hi: 999, mort: 71.3, sparse: 'sparse — few patients reach this band, wide interval' },
];

/**
 * Mortality by ACLF grade, EASL-CLIF / CANONIC (Moreau 2013, n = 1343).
 * Values transcribed per this page's brief. The grade-1 and grade-2 cells vary
 * between published reports of the same cohort and of subsequent validation
 * cohorts depending on whether ACLF present at admission and ACLF developing
 * during the admission are pooled or separated — the alternative column below
 * carries the pooled figures so the reader sees the spread rather than one
 * number pretending to be the only number.
 */
const ACLF_MORT = [
  { key: 'g0', grade: 'No ACLF — acute decompensation only', failures: '0', d28: 1.9, d90: 3.0, pooled: '1.9 % / 2.8 %', note: 'Same-day assessment; a patient can leave this row within 48 hours' },
  { key: 'g1', grade: 'ACLF grade 1 — single organ failure', failures: '1', d28: 6.1, d90: 20, pooled: '≈23 % / ≈30 %', note: 'Least reproducible cell: which organ fails changes the number, and pooling admission-grade with hospital-acquired ACLF roughly quadruples it' },
  { key: 'g2', grade: 'ACLF grade 2 — two or three failures', failures: '2 to 3', d28: 15.4, d90: 32, pooled: '≈32 % / ≈48 %', note: 'Denominator convention matters more here than anywhere else in the table' },
  { key: 'g3', grade: 'ACLF grade 3 — four or more failures', failures: '≥4', d28: 41.5, d90: 79, pooled: '≈77 % / ≈79 %', note: 'The least contested cell. High, but not so high that treatment should be withheld reflexively' },
];

/**
 * BISAP in-hospital mortality. Wu BU, et al. Am J Gastroenterol
 * 2008;103:3140-9, derivation n = 17 922 admissions. Indexed by score 0-5.
 * The score-5 cell comes from very few patients and is flagged as sparse.
 */
const BISAP_MORT = [
  { key: 'b0', s: 0, mort: 0.1, sparse: 'no' },
  { key: 'b1', s: 1, mort: 0.9, sparse: 'no' },
  { key: 'b2', s: 2, mort: 1.9, sparse: 'no' },
  { key: 'b3', s: 3, mort: 5.3, sparse: 'no' },
  { key: 'b4', s: 4, mort: 12.7, sparse: 'moderately sparse' },
  { key: 'b5', s: 5, mort: 22.5, sparse: 'sparse — very few patients score 5' },
];

/**
 * West-Haven grading of hepatic encephalopathy. Original descriptors from
 * Conn HO, Leevy CM, Vlahcevic ZR, et al. Gastroenterology 1977;72:573-83;
 * the "minimal / covert" renaming of grade 0 and grade 1 follows the 2014 ISHEN
 * working party (Bajaj JS, et al.). Five entries, index clamped 0-4.
 */
const WEST_HAVEN = [
  {
    key: 'w0', grade: 0, title: 'Grade 0 — minimal / covert HE',
    doctor: 'Normal clinical examination. Impairment detectable only on psychometric or neuropsychological testing (PHES, Animal Naming, EncephalApp Stroop). No asterixis. Not "no encephalopathy" — it is encephalopathy that needs a test to find.',
    patient: 'Nothing looks wrong on examination, but special tests can show slower thinking. This is real, it is common, and it is worth treating because it affects driving and work.',
    childPoints: 1,
  },
  {
    key: 'w1', grade: 1, title: 'Grade 1 — trivial lack of awareness',
    doctor: 'Trivial lack of awareness, shortened attention span, impaired addition or subtraction, inverted sleep-wake cycle, euphoria or anxiety or depression. Mild confusion. Asterixis can be present but is often absent.',
    patient: 'Mild muddle: the sleep pattern flips so nights are wakeful and days are sleepy, attention slips, and simple arithmetic gets harder.',
    childPoints: 2,
  },
  {
    key: 'w2', grade: 2, title: 'Grade 2 — lethargy and disorientation',
    doctor: 'Lethargy or apathy, disorientation to time, obvious personality change, inappropriate behaviour, slurred speech, asterixis readily elicited. This is the grade at which the EASL-CLIF brain organ failure criterion is met.',
    patient: 'Drowsy and disoriented to time, with a clear personality change and a flapping tremor of the outstretched hands. This grade counts as an organ failure in the scoring systems above.',
    childPoints: 2,
  },
  {
    key: 'w3', grade: 3, title: 'Grade 3 — somnolence to semistupor',
    doctor: 'Somnolent to semistuporous but responsive to stimuli, confused, gross disorientation to time and place, bizarre behaviour. Speech often incomprehensible. Asterixis usually absent because the patient cannot hold the posture.',
    patient: 'Very sleepy and only rousable, badly confused about where they are and what day it is. They can still respond when stimulated.',
    childPoints: 3,
  },
  {
    key: 'w4', grade: 4, title: 'Grade 4 — coma',
    doctor: 'Coma. Unresponsive to verbal or noxious stimuli at the deepest end. Asterixis cannot be assessed. Airway protection and intubation decisions sit here, not in the lactulose pathway.',
    patient: 'Unconscious and unresponsive. This is an emergency needing intensive care and protection of the airway.',
    childPoints: 3,
  },
];

const ASCITES_OPTIONS = [
  { key: 'a0', value: 0, label: 'none' },
  { key: 'a1', value: 1, label: 'mild / controlled' },
  { key: 'a2', value: 2, label: 'moderate–severe' },
];

const SEX_OPTIONS = [
  { key: 's0', value: 'male', label: 'male' },
  { key: 's1', value: 'female', label: 'female' },
];

const WEST_HAVEN_OPTIONS = WEST_HAVEN.map((w) => ({ key: `opt${w.grade}`, value: w.grade, label: `${w.grade}` }));

/**
 * Antibiotic prophylaxis NNT in acute variceal haemorrhage. Relative risk
 * reduction from Chavez-Tapia 2010 Cochrane review (mortality RR ≈0.79). The
 * three baselines are ASSUMED contemporary cohort averages for in-hospital
 * mortality after cirrhotic variceal bleeding — they are not from the Cochrane
 * pool, which mixes eras — and the whole point of showing three is that the NNT
 * is baseline-dependent.
 */
const ABX_BASELINES = [10, 15, 20];
const ABX_MORT_RR = 0.79;
const ABX_INF_RR = 0.64;

/* -------------------------------------------------- local UI atoms */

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

function Choice({ label, value, options, onChange, hint }) {
  return (
    <div className="block text-[11px] text-slate-400">
      {label}
      {hint ? <span className="ml-1 text-[10px] text-slate-500">{hint}</span> : null}
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-md border px-2 py-1 text-[10px] transition ${value === o.value ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400 hover:border-slate-500/60'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------- component */

export default function HepatologyModule() {
  const { isDoctor } = useRole();

  /* ---------------------------------------------- synthetic patient inputs */
  const [age, setAge] = useState(58);
  const [sex, setSex] = useState('female');
  const [bilirubin, setBilirubin] = useState(45);      // µmol/L
  const [albumin, setAlbumin] = useState(30);          // g/L
  const [inr, setInr] = useState(1.6);
  const [ptPatient, setPtPatient] = useState(19.5);    // seconds
  const [ptControl, setPtControl] = useState(12.5);    // seconds
  const [creatinine, setCreatinine] = useState(130);   // µmol/L
  const [sodium, setSodium] = useState(131);           // mmol/L
  const [platelets, setPlatelets] = useState(95);      // ×10⁹/L
  const [ast, setAst] = useState(78);                  // U/L
  const [alt, setAlt] = useState(42);                  // U/L
  const [astUln, setAstUln] = useState(40);            // U/L
  const [lsm, setLsm] = useState(21);                  // kPa
  const [pao2fio2, setPao2fio2] = useState(380);
  const [spo2fio2, setSpo2fio2] = useState(360);
  const [sbp, setSbp] = useState(105);                 // mmHg
  const [artPh, setArtPh] = useState(7.38);
  const [urea, setUrea] = useState(9.5);               // mmol/L
  const [hb, setHb] = useState(8.4);                   // g/dL
  const [weight, setWeight] = useState(74);            // kg
  const [height, setHeight] = useState(163);           // cm
  const [ofHours, setOfHours] = useState(0);           // organ-failure duration
  const [alcoholWeek, setAlcoholWeek] = useState(280); // g/week
  const [ascites, setAscites] = useState(1);           // 0 none, 1 mild, 2 mod-severe
  const [westHaven, setWestHaven] = useState(2);       // 0-4

  /* binary findings */
  const [dialysis, setDialysis] = useState(false);
  const [vasoactive, setVasoactive] = useState(false);
  const [varicealBleedNow, setVaricealBleedNow] = useState(false);
  const [activeBleedEndoscopy, setActiveBleedEndoscopy] = useState(false);
  const [pInf, setPInf] = useState(true);
  const [pGiBleed, setPGiBleed] = useState(false);
  const [pConstip, setPConstip] = useState(true);
  const [pDehydr, setPDehydr] = useState(false);
  const [pLytes, setPLytes] = useState(true);
  const [pSed, setPSed] = useState(false);
  const [pTips, setPTips] = useState(false);
  const [pHccPvt, setPHccPvt] = useState(false);
  const [pLactulose, setPLactulose] = useState(true);
  const [sirs, setSirs] = useState(true);
  const [pleuralEffusion, setPleuralEffusion] = useState(false);
  const [fluidResponsive, setFluidResponsive] = useState(true);
  const [localComplication, setLocalComplication] = useState(false);
  const [comorbidityExac, setComorbidityExac] = useState(false);
  const [pancreatitis, setPancreatitis] = useState(true);
  const [steatosis, setSteatosis] = useState(true);
  const [metGlucose, setMetGlucose] = useState(true);
  const [metBp, setMetBp] = useState(false);
  const [metTrig, setMetTrig] = useState(true);
  const [metHdl, setMetHdl] = useState(true);

  const female = sex === 'female';
  const bmi = weight / ((height / 100) ** 2);

  /* ---------------------------------------------- shared unit conversions */
  const conv = useMemo(() => {
    const biliMgdl = bilirubin / BILI_DIV;
    const crMgdl = creatinine / CREAT_DIV;
    const albGdl = albumin / 10;
    const bunMgdl = urea * UREA_TO_BUN;
    const ptProlong = ptPatient - ptControl;
    return { biliMgdl, crMgdl, albGdl, bunMgdl, ptProlong };
  }, [bilirubin, creatinine, albumin, urea, ptPatient, ptControl]);

  /* ------------------------------------------------------- Child-Pugh */
  const child = useMemo(() => {
    const biliPoints = bilirubin < 34 ? 1 : bilirubin <= 50 ? 2 : 3;
    const albPoints = albumin > 35 ? 1 : albumin >= 28 ? 2 : 3;
    const inrPoints = inr < 1.7 ? 1 : inr <= 2.3 ? 2 : 3;
    const ptPoints = conv.ptProlong < 4 ? 1 : conv.ptProlong <= 6 ? 2 : 3;
    const ascPoints = ascites + 1;
    const hePoints = WEST_HAVEN[Math.min(Math.max(westHaven, 0), 4)].childPoints;

    const totalInr = biliPoints + albPoints + inrPoints + ascPoints + hePoints;
    const totalPt = biliPoints + albPoints + ptPoints + ascPoints + hePoints;

    const classIndex = (t) => Math.min(2, t <= 6 ? 0 : t <= 9 ? 1 : 2);

    const rows = [
      { key: 'bili', variable: 'Total bilirubin', value: `${bilirubin} µmol/L = ${f2(conv.biliMgdl)} mg/dL`, band1: 'below 34 µmol/L (2 mg/dL)', band2: '34 to 50 µmol/L (2-3 mg/dL)', band3: 'above 50 µmol/L (3 mg/dL)', points: biliPoints },
      { key: 'alb', variable: 'Serum albumin', value: `${albumin} g/L = ${f1(conv.albGdl)} g/dL`, band1: 'above 35 g/L', band2: '28 to 35 g/L', band3: 'below 28 g/L', points: albPoints },
      { key: 'inr', variable: 'INR (convention 1)', value: f2(inr), band1: 'below 1.7', band2: '1.7 to 2.3', band3: 'above 2.3', points: inrPoints },
      { key: 'pt', variable: 'PT prolongation (convention 2)', value: `${f1(ptPatient)} − ${f1(ptControl)} = ${f1(conv.ptProlong)} s`, band1: 'below 4 s', band2: '4 to 6 s', band3: 'above 6 s', points: ptPoints },
      { key: 'asc', variable: 'Ascites', value: ASCITES_OPTIONS[Math.min(ascites, 2)].label, band1: 'none', band2: 'mild, or moderate controlled on diuretics', band3: 'moderate to severe despite diuretics', points: ascPoints },
      { key: 'he', variable: 'Hepatic encephalopathy', value: `West-Haven grade ${westHaven}`, band1: 'none', band2: 'grade 1-2, or controlled on treatment', band3: 'grade 3-4, or refractory', points: hePoints },
    ];

    return { rows, totalInr, totalPt, classInr: CHILD_SURVIVAL[classIndex(totalInr)], classPt: CHILD_SURVIVAL[classIndex(totalPt)], points: { biliPoints, albPoints, inrPoints, ptPoints, ascPoints, hePoints } };
  }, [bilirubin, albumin, inr, conv.ptProlong, conv.biliMgdl, conv.albGdl, ascites, westHaven, ptPatient, ptControl]);

  /* ------------------------------------------------------- MELD, three ways */
  const meld = useMemo(() => {
    /* ---- bounds, applied before any logarithm, exactly as published ---- */
    const biliRaw = conv.biliMgdl;
    const bili = clamp(biliRaw, 1.0, 40);
    const biliFloorHit = biliRaw < 1.0;
    const biliCapHit = biliRaw > 40;

    const crRaw = conv.crMgdl;
    const cr30 = dialysis ? 4.0 : clamp(crRaw, 1.0, 9.0);
    const crNa = dialysis ? 4.0 : clamp(crRaw, 1.0, 4.0);
    const crFloorHit = !dialysis && crRaw < 1.0;
    const crCap30Hit = !dialysis && crRaw > 9.0;
    const crCapNaHit = !dialysis && crRaw > 4.0;

    const inrRaw = inr;
    const inrB = clamp(inrRaw, 1.0, 100);
    const inrFloorHit = inrRaw < 1.0;

    const naRaw = sodium;
    const na = clamp(naRaw, 125, 137);
    const naLoHit = naRaw < 125;
    const naHiHit = naRaw > 137;

    const albRaw = conv.albGdl;
    const alb = clamp(albRaw, 2.5, 3.5);
    const albLoHit = albRaw < 2.5;
    const albHiHit = albRaw > 3.5;

    const lnB = ln1(bili);
    const lnI = ln1(inrB);
    const lnC30 = ln1(cr30);
    const lnCNa = ln1(crNa);

    /* ---- MELD 3.0 (Kim 2021) ---- */
    const na30 = 130 - na;
    const albGap = 3.5 - alb;
    const t1 = female ? 1.33 : 0;
    const t2 = 4.56 * lnB;
    const t3 = 0.82 * na30;
    const t4 = -0.24 * lnB * na30;
    const t5 = 9.09 * lnI;
    const t6 = 11.14 * lnC30;
    const t7 = 1.85 * albGap;
    const t8 = -1.83 * albGap * lnC30;
    const t9 = 6;
    const raw30 = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9;
    const meld30 = clamp(Math.round(raw30), 6, 40);

    /* ---- original MELD (Malinchoc 2000) — unrounded, no policy bounds ---- */
    const meldOrigRaw = 3.78 * lnB + 11.2 * lnI + 9.57 * lnCNa + 6.43;

    /* ---- MELD(i) and MELD-Na (OPTN 2016) ---- */
    const meldI = clamp(Math.round(meldOrigRaw), 6, 40);
    const naGap = 137 - na;
    const meldNaRaw = meldI + 1.32 * naGap - 0.033 * meldI * naGap;
    const meldNa = meldI > 11 ? clamp(Math.round(meldNaRaw), 6, 40) : meldI;

    const bandIndex = (m) => Math.min(4, Math.max(0, Math.floor(clamp(m, 0, 999) / 10)));

    return {
      bili, biliRaw, biliFloorHit, biliCapHit,
      cr30, crNa, crRaw, crFloorHit, crCap30Hit, crCapNaHit, dialysis,
      inrB, inrRaw, inrFloorHit,
      na, naRaw, naLoHit, naHiHit,
      alb, albRaw, albLoHit, albHiHit,
      lnB, lnI, lnC30, lnCNa,
      na30, albGap, t1, t2, t3, t4, t5, t6, t7, t8, t9, raw30, meld30,
      meldOrigRaw, meldI, naGap, meldNaRaw, meldNa,
      band30: MELD_BANDS[bandIndex(meld30)],
      bandNa: MELD_BANDS[bandIndex(meldNa)],
      bandOrig: MELD_BANDS[bandIndex(meldI)],
      spread: Math.max(meld30, meldNa, meldI) - Math.min(meld30, meldNa, meldI),
    };
  }, [conv.biliMgdl, conv.crMgdl, conv.albGdl, inr, sodium, female, dialysis]);

  /* ------------------------------------------------------- ACLF (EASL-CLIF) */
  const aclf = useMemo(() => {
    const failures = [
      { key: 'liver', organ: 'Liver', criterion: 'bilirubin ≥12 mg/dL (≥205 µmol/L)', shown: `${bilirubin} µmol/L = ${f2(conv.biliMgdl)} mg/dL`, met: conv.biliMgdl >= 12 },
      { key: 'kidney', organ: 'Kidney', criterion: 'creatinine ≥2.0 mg/dL (≥177 µmol/L) or renal replacement therapy', shown: `${creatinine} µmol/L = ${f2(conv.crMgdl)} mg/dL${dialysis ? ' + on renal replacement' : ''}`, met: conv.crMgdl >= 2.0 || dialysis },
      { key: 'brain', organ: 'Brain', criterion: 'West-Haven hepatic encephalopathy grade ≥2', shown: `West-Haven grade ${westHaven}`, met: westHaven >= 2 },
      { key: 'coag', organ: 'Coagulation', criterion: 'INR ≥1.5', shown: `INR ${f2(inr)}`, met: inr >= 1.5 },
      { key: 'circ', organ: 'Circulation', criterion: 'use of any vasoactive drug', shown: vasoactive ? 'vasoactive drug in use' : 'no vasoactive drug', met: vasoactive },
      { key: 'resp', organ: 'Respiration', criterion: 'PaO₂/FiO₂ ≤200 or SpO₂/FiO₂ ≤215', shown: `PaO₂/FiO₂ ${f0(pao2fio2)} · SpO₂/FiO₂ ${f0(spo2fio2)}`, met: pao2fio2 <= 200 || spo2fio2 <= 215 },
    ];
    const count = failures.reduce((a, f) => (f.met ? a + 1 : a), 0);
    const gradeIndex = Math.min(3, count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3);
    return { failures, count, gradeIndex, row: ACLF_MORT[gradeIndex] };
  }, [bilirubin, creatinine, dialysis, westHaven, inr, vasoactive, pao2fio2, spo2fio2, conv.biliMgdl, conv.crMgdl]);

  /* ------------------------------------------------------- encephalopathy */
  const he = useMemo(() => {
    const precipitants = [
      { key: 'inf', item: 'Infection — especially spontaneous bacterial peritonitis and urinary tract infection', met: pInf, action: 'Diagnostic paracentesis with cell count and culture in every patient with ascites, blood cultures, urine culture, chest radiograph. Do not wait for a fever: cirrhotic patients are often afebrile.' },
      { key: 'gi', item: 'Gastrointestinal bleeding', met: pGiBleed, action: 'Blood in the gut is a protein load that the failing liver cannot handle. Look for melaena and check the haemoglobin.' },
      { key: 'constip', item: 'Constipation', met: pConstip, action: 'The commonest and most easily fixed precipitant. Lactulose is titrated to two or three soft stools per day for exactly this reason.' },
      { key: 'dehydr', item: 'Dehydration and over-diuresis', met: pDehydr, action: 'Review the diuretic dose and the weight trajectory; large-volume paracentesis without albumin replacement also sits here.' },
      { key: 'lytes', item: 'Electrolyte disturbance — hypokalaemia and hyponatraemia', met: pLytes, action: 'Hypokalaemia increases renal ammonia production. Correct potassium before escalating lactulose.' },
      { key: 'sed', item: 'Sedatives and opioids', met: pSed, action: 'A single dose of a benzodiazepine or an opioid can produce a picture indistinguishable from grade 3 encephalopathy. Check the drug chart, including PRN and night medication.' },
      { key: 'tips', item: 'Transjugular intrahepatic portosystemic shunt', met: pTips, action: 'New or worsening encephalopathy after TIPS is expected in the first weeks; shunt diameter reduction is the last resort, not the first.' },
      { key: 'hcc', item: 'Hepatocellular carcinoma and portal vein thrombosis', met: pHccPvt, action: 'Both worsen liver function without any external precipitant. Contrast imaging is needed if no other cause is found.' },
      { key: 'lact', item: 'Non-adherence with lactulose', met: pLactulose, action: 'Ask about stool frequency directly, not about whether the medicine was taken. Fewer than two stools a day means the dose is wrong or the medicine is not being taken.' },
    ];
    const count = precipitants.reduce((a, p) => (p.met ? a + 1 : a), 0);
    return { precipitants, count, wh: WEST_HAVEN[Math.min(Math.max(westHaven, 0), 4)] };
  }, [pInf, pGiBleed, pConstip, pDehydr, pLytes, pSed, pTips, pHccPvt, pLactulose, westHaven]);

  /* ------------------------------------------------------- portal hypertension */
  const portal = useMemo(() => {
    const pltSafe = Math.max(platelets, 1);
    const altSafe = Math.max(alt, 1);
    const astUlnSafe = Math.max(astUln, 1);
    const fib4 = (age * ast) / (pltSafe * Math.sqrt(altSafe));
    const apri = ((ast / astUlnSafe) * 100) / pltSafe;
    const fib4Low = age >= 65 ? 2.0 : 1.3;
    const bavenoAvoid = lsm < 15 && platelets > 150;
    const lsmBand = lsm < 8
      ? { label: 'below 8 kPa — advanced fibrosis unlikely', tone: 'ok' }
      : lsm <= 12
        ? { label: '8 to 12 kPa — indeterminate', tone: 'info' }
        : lsm <= 15
          ? { label: 'above 12 kPa — suggests advanced fibrosis', tone: 'warn' }
          : { label: 'above 15 kPa — suggests cirrhosis and clinically significant portal hypertension', tone: 'crit' };
    const fib4Band = fib4 > 2.67
      ? { label: 'High — advanced fibrosis likely; proceed to liver stiffness measurement', tone: 'crit' }
      : fib4 > fib4Low
        ? { label: 'Indeterminate — proceed to liver stiffness measurement', tone: 'warn' }
        : { label: 'Low — advanced fibrosis unlikely; repeat in 1 to 3 years', tone: 'ok' };
    const apriBand = apri > 2
      ? { label: 'above 2 — suggests cirrhosis', tone: 'crit' }
      : apri >= 1.5
        ? { label: '1.5 to 2 — suggests significant fibrosis', tone: 'warn' }
        : apri >= 0.5
          ? { label: '0.5 to 1.5 — does not exclude significant fibrosis', tone: 'info' }
          : { label: 'below 0.5 — significant fibrosis unlikely', tone: 'ok' };
    return { fib4, apri, fib4Low, bavenoAvoid, lsmBand, fib4Band, apriBand, pltSafe, plateletZero: platelets < 1 };
  }, [age, ast, alt, astUln, platelets, lsm]);

  /* ------------------------------------------------------- variceal bleeding */
  const bleed = useMemo(() => {
    const survDiff = 95 - 82;                    // Villanueva 2013, percentage points
    const rebleedDiff = 33 - 10;                 // Villanueva 2013, percentage points
    const nntSurvival = 100 / survDiff;
    const nntRebleed = 100 / rebleedDiff;
    const abx = ABX_BASELINES.map((base) => {
      const prevented = base * (1 - ABX_MORT_RR);
      return { key: `a${base}`, base: `${base} %`, prevented: `${f2(prevented)} pp`, nnt: prevented > 0 ? f0(100 / prevented) : '—' };
    });
    const inTarget = hb >= 7 && hb <= 8;
    const hbStatus = inTarget
      ? 'already inside the 7 to 8 g/dL restrictive target window — do not transfuse, and do not "top up"'
      : hb > 8
        ? 'ABOVE the 7 to 8 g/dL restrictive target — do not transfuse; pushing towards a normal haemoglobin raises portal pressure, re-bleeding and mortality'
        : 'BELOW the target window — transfuse to 7 to 8 g/dL and stop there, do not aim higher';
    const tipsHighRiskInr = child.totalInr >= 10 && child.totalInr <= 13;
    const tipsHighRiskPt = child.totalPt >= 10 && child.totalPt <= 13;
    const tipsBandInr = child.totalInr >= 7 && child.totalInr <= 9 && activeBleedEndoscopy;
    const tipsBandPt = child.totalPt >= 7 && child.totalPt <= 9 && activeBleedEndoscopy;
    const steps = [
      { key: 's1', n: '0 h', head: 'Resuscitate to a haemoglobin of 7 to 8 g/dL — and not higher', detail: `Current haemoglobin ${f1(hb)} g/dL → ${hbStatus}. Restrictive beats liberal: 45-day survival 95 % vs 82 %, re-bleeding 10 % vs 33 % (Villanueva 2013, NEJM, n = 92, single centre, stopped early).`, evidence: 'NNT computed below' },
      { key: 's2', n: '0 h', head: 'Start a vasoactive drug as soon as variceal bleeding is suspected — before endoscopy', detail: `Terlipressin 2 mg IV every 4 h (halve once bleeding is controlled), or somatostatin 250 µg bolus then 250 µg/h, or octreotide 50 µg bolus then 50 µg/h. Continue 2 to 5 days. Vasoactive drug currently recorded as ${vasoactive ? 'IN USE' : 'NOT in use'}.`, evidence: 'Baveno VII; Cochrane vasoactive-drug review' },
      { key: 's3', n: '0 h', head: 'Give prophylactic antibiotics — maximum 7 days', detail: 'Ceftriaxone 1 g IV daily is preferred in advanced cirrhosis, in centres with high quinolone resistance, and in patients already on quinolone prophylaxis; norfloxacin 400 mg bd orally in low-risk patients. Antibiotics reduce mortality, bacterial infection and re-bleeding. This is the single highest-yield drug in the whole sequence.', evidence: 'Chavez-Tapia 2010 Cochrane review' },
      { key: 's4', n: 'within 12 h', head: 'Endoscopy within 12 hours', detail: `Band ligation is the treatment of choice for oesophageal varices. Active bleeding at endoscopy is currently recorded as ${activeBleedEndoscopy ? 'PRESENT' : 'absent'} — that single finding changes the TIPS decision below.`, evidence: 'Baveno VII' },
      { key: 's5', n: 'within 72 h', head: 'Consider pre-emptive (early) TIPS in the high-risk group', detail: `High-risk group = Child-Pugh C scored 10 to 13, or Child-Pugh B with active bleeding at endoscopy. Child-Pugh C 14-15 were EXCLUDED from the trial as futile, so a higher score is not a stronger indication — it is the opposite. On this patient the INR convention gives ${child.totalInr} points (${tipsHighRiskInr ? 'qualifies' : tipsBandInr ? 'qualifies only via active bleeding at endoscopy' : 'does not qualify'}) and the PT convention gives ${child.totalPt} points (${tipsHighRiskPt ? 'qualifies' : tipsBandPt ? 'qualifies only via active bleeding at endoscopy' : 'does not qualify'}).`, evidence: 'García-Pagán 2010, NEJM, n ≈ 63' },
    ];
    return { nntSurvival, nntRebleed, survDiff, rebleedDiff, abx, steps, inTarget, tipsHighRiskInr, tipsHighRiskPt, tipsBandInr, tipsBandPt };
  }, [hb, vasoactive, activeBleedEndoscopy, child.totalInr, child.totalPt]);

  /* ------------------------------------------------------- acute pancreatitis */
  const panc = useMemo(() => {
    const respScore = pao2fio2 >= 400 ? 0 : pao2fio2 >= 301 ? 1 : pao2fio2 >= 201 ? 2 : pao2fio2 >= 101 ? 3 : 4;
    const cardioScore = sbp >= 90 ? 0 : artPh < 7.2 ? 4 : artPh < 7.3 ? 3 : fluidResponsive ? 1 : 2;
    const renalScore = dialysis ? 4 : conv.crMgdl < 1.4 ? 0 : conv.crMgdl <= 1.9 ? 1 : conv.crMgdl <= 3.6 ? 2 : conv.crMgdl <= 4.9 ? 3 : 4;
    const systems = [
      { key: 'resp', system: 'Respiratory', measure: `PaO₂/FiO₂ ${f0(pao2fio2)}`, bands: '≥400 = 0 · 301-400 = 1 · 201-300 = 2 · 101-200 = 3 · ≤100 = 4', score: respScore, fail: respScore >= 2, note: 'Scored from the arterial PaO₂/FiO₂. The SpO₂/FiO₂ collected above belongs to the EASL-CLIF respiration domain, not to Marshall — the two are deliberately kept apart' },
      { key: 'cardio', system: 'Cardiovascular', measure: `SBP ${sbp} mmHg, arterial pH ${f2(artPh)}, fluid-responsive ${fluidResponsive ? 'yes' : 'no'}`, bands: '≥90 = 0 · below 90 fluid-responsive = 1 · below 90 not fluid-responsive = 2 · below 90 with pH below 7.3 = 3 · below 90 with pH below 7.2 = 4', score: cardioScore, fail: cardioScore >= 2, note: 'Fluid responsiveness and arterial pH only matter once systolic pressure is below 90 mmHg; the original Marshall row scores 0 at 90 and above' },
      { key: 'renal', system: 'Renal', measure: `creatinine ${creatinine} µmol/L = ${f2(conv.crMgdl)} mg/dL${dialysis ? ', on renal replacement therapy' : ''}`, bands: 'below 1.4 mg/dL (125 µmol/L) = 0 · 1.4-1.9 = 1 · 1.9-3.6 = 2 · 3.6-4.9 = 3 · above 4.9 = 4', score: renalScore, fail: renalScore >= 2, note: dialysis ? 'Forced to 4 because a dialysed patient has no interpretable creatinine — an implementation choice, not in the original Marshall table' : 'No caveat. The published bands are in mg/dL, so µmol/L is divided by 88.4 before scoring' },
    ];
    const maxScore = systems.reduce((a, s) => Math.max(a, s.score), 0);
    const organFailure = maxScore >= 2;
    const persistent = organFailure && ofHours >= 48;
    const transient = organFailure && ofHours < 48;

    const atlanta = !pancreatitis
      ? { label: 'Not classified', tone: 'info', why: 'The Revised Atlanta categories only apply once acute pancreatitis is diagnosed (two of three: characteristic abdominal pain, lipase or amylase above three times the upper limit of normal, characteristic imaging). The diagnosis is not recorded for this patient, so no category is assigned. The Marshall and BISAP scores below are still computed from the live physiology.' }
      : persistent
        ? { label: 'Severe acute pancreatitis', tone: 'crit', why: `Organ failure present and persistent — ${ofHours} hours, which is at or beyond the 48-hour boundary. Single-organ persistent failure qualifies; it does not have to be multiple.` }
        : transient || localComplication || comorbidityExac
          ? { label: 'Moderately severe acute pancreatitis', tone: 'warn', why: transient
            ? `Transient organ failure — recorded duration ${ofHours} hours, which is under 48, so it counts as transient.`
            : `No organ failure, but ${[localComplication ? 'a local complication (acute peripancreatic fluid collection, pseudocyst or necrosis)' : null, comorbidityExac ? 'exacerbation of a comorbidity' : null].filter(Boolean).join(' and ')}.` }
          : { label: 'Mild acute pancreatitis', tone: 'ok', why: `No organ failure (highest modified Marshall score is ${maxScore}, and 2 or more in any single system is required), no local complication recorded (${localComplication ? 'present' : 'absent'}), no comorbidity exacerbation recorded (${comorbidityExac ? 'present' : 'absent'}).` };

    const bisapRows = [
      { key: 'B', letter: 'B', item: 'BUN above 25 mg/dL (8.9 mmol/L)', shown: `urea ${f1(urea)} mmol/L × 2.8 = ${f1(conv.bunMgdl)} mg/dL`, met: conv.bunMgdl > 25 },
      { key: 'I', letter: 'I', item: 'Impaired mental status', shown: `West-Haven grade ${westHaven} — disorientation begins at grade 2`, met: westHaven >= 2 },
      { key: 'S', letter: 'S', item: 'SIRS', shown: sirs ? 'two or more SIRS criteria met' : 'not met', met: sirs },
      { key: 'A', letter: 'A', item: 'Age above 60 years', shown: `age ${age}`, met: age > 60 },
      { key: 'P', letter: 'P', item: 'Pleural effusion', shown: pleuralEffusion ? 'present on imaging' : 'absent', met: pleuralEffusion },
    ];
    const bisapScore = Math.min(5, bisapRows.reduce((a, r) => (r.met ? a + 1 : a), 0));

    return { systems, maxScore, organFailure, persistent, transient, atlanta, bisapRows, bisapScore, bisapMort: BISAP_MORT[bisapScore] };
  }, [pao2fio2, sbp, artPh, fluidResponsive, dialysis, conv.crMgdl, creatinine, ofHours, pancreatitis, localComplication, comorbidityExac, urea, conv.bunMgdl, westHaven, sirs, age, pleuralEffusion]);

  /* ------------------------------------------------------- alcoholic hepatitis */
  const ah = useMemo(() => {
    const df = 4.6 * conv.ptProlong + conv.biliMgdl;
    const severe = df >= 32;
    /* A control PT longer than the patient PT (or both at the slider minimum)
       gives a negative prolongation and therefore a negative DF, in which case
       the percentage split between coagulopathy and jaundice is meaningless. */
    const meaningful = df > 0;
    const contras = [
      { key: 'gi', item: 'Active gastrointestinal bleeding', met: pGiBleed, source: 'variceal or peptic bleeding recorded on this page' },
      { key: 'inf', item: 'Untreated or uncontrolled infection', met: pInf, source: 'the encephalopathy precipitant checklist above' },
      { key: 'renal', item: 'Renal failure', met: conv.crMgdl >= 2.0 || dialysis, source: `creatinine ${f2(conv.crMgdl)} mg/dL${dialysis ? ' plus renal replacement therapy' : ''} — threshold 2.0 mg/dL used here` },
      { key: 'panc', item: 'Acute pancreatitis', met: pancreatitis, source: 'the pancreatitis diagnosis toggle above' },
    ];
    const contraCount = contras.reduce((a, c) => (c.met ? a + 1 : a), 0);
    const dailyG = alcoholWeek / 7;
    const ahThreshold = female ? 40 : 60;
    /* guarded shares of the DF, so a DF of exactly 0 (PT prolongation negative and
       bilirubin at the floor) cannot divide by zero */
    const dfAbs = Math.abs(df) < 1e-9 ? 1e-9 : Math.abs(df);
    const coagShare = (4.6 * conv.ptProlong) / dfAbs * 100;
    const biliShare = conv.biliMgdl / dfAbs * 100;
    return { df, severe, meaningful, contras, contraCount, dailyG, ahThreshold, alcoholQualifies: dailyG >= ahThreshold, coagShare, biliShare };
  }, [conv.ptProlong, conv.biliMgdl, conv.crMgdl, pGiBleed, pInf, pancreatitis, dialysis, alcoholWeek, female]);

  /* ------------------------------------------------------- steatotic liver disease */
  const masld = useMemo(() => {
    const criteria = [
      { key: 'bmi', item: 'BMI ≥25 kg/m² (≥23 in Asian populations) or waist above 94 cm male / 80 cm female', met: bmi >= 25, shown: `BMI ${f1(bmi)} kg/m² from ${weight} kg and ${height} cm` },
      { key: 'glu', item: 'Fasting glucose ≥5.6 mmol/L, 2-h post-load ≥7.8 mmol/L, HbA1c ≥5.7 %, or type 2 diabetes / its treatment', met: metGlucose, shown: metGlucose ? 'met' : 'not met' },
      { key: 'bp', item: 'Blood pressure ≥130/85 mmHg or on antihypertensive treatment', met: metBp, shown: metBp ? 'met' : 'not met' },
      { key: 'tg', item: 'Plasma triglycerides ≥1.70 mmol/L (150 mg/dL) or on lipid-lowering treatment', met: metTrig, shown: metTrig ? 'met' : 'not met' },
      { key: 'hdl', item: `Plasma HDL-cholesterol ≤1.0 mmol/L (40 mg/dL) in men, ≤1.3 mmol/L (50 mg/dL) in women, or on treatment`, met: metHdl, shown: metHdl ? 'met' : 'not met' },
    ];
    const metCount = criteria.reduce((a, c) => (c.met ? a + 1 : a), 0);
    const lowAlc = female ? 140 : 210;
    const highAlc = female ? 350 : 420;
    const label = !steatosis
      ? { text: 'No hepatic steatosis recorded — the MASLD / MetALD / ALD nomenclature does not apply', short: 'no steatosis recorded', tone: 'info' }
      : alcoholWeek > highAlc
        ? { text: `ALD — alcohol-associated liver disease. Intake ${alcoholWeek} g/week exceeds the ${highAlc} g/week MetALD ceiling for ${sex}.`, short: 'ALD', tone: 'crit' }
        : metCount >= 1 && alcoholWeek >= lowAlc
          ? { text: `MetALD — the overlap category the 2023 Delphi created on purpose. Steatosis plus ${metCount} cardiometabolic criterion/criteria plus alcohol ${alcoholWeek} g/week, inside the ${lowAlc} to ${highAlc} g/week range for ${sex}.`, short: 'MetALD', tone: 'warn' }
          : metCount >= 1
            ? { text: `MASLD — steatosis plus ${metCount} cardiometabolic criterion/criteria, with alcohol ${alcoholWeek} g/week below the ${lowAlc} g/week threshold for ${sex}.`, short: 'MASLD', tone: 'info' }
            : alcoholWeek >= lowAlc
              ? { text: 'ALD — steatosis with alcohol intake above the threshold and no cardiometabolic criterion met.', short: 'ALD', tone: 'crit' }
              : { text: 'Cryptogenic steatosis — no cardiometabolic criterion met and no excess alcohol. Seek drugs, monogenic causes, hepatitis C and Wilson disease before labelling it metabolic.', short: 'cryptogenic steatosis', tone: 'warn' };
    return { criteria, metCount, lowAlc, highAlc, label };
  }, [steatosis, alcoholWeek, female, sex, bmi, weight, height, metGlucose, metBp, metTrig, metHdl]);

  /* ------------------------------------------------------- stat tiles */
  return (
    <PageShell
      kicker="Module · Hepatology"
      title="Hepatology — the failing liver, chronic and acute"
      doctorLead="Three liver-severity instruments computed on one synthetic patient and deliberately set against each other: Child-Pugh under both of its coagulation conventions, and MELD 3.0, MELD-Na and the original Malinchoc MELD from first principles with every floor and cap shown. Then EASL-CLIF acute-on-chronic liver failure by organ-failure count, West-Haven encephalopathy grading with its precipitant checklist and ammonia caveat, the Baveno VII CSPH rule and the timed acute variceal haemorrhage sequence, Revised Atlanta plus modified Marshall plus BISAP for pancreatitis, Maddrey's discriminant function for alcoholic hepatitis, and the MASLD two-step fibrosis pathway."
      patientLead="This page works out how badly a liver is failing, using three different scoring systems that doctors genuinely disagree about — and it shows you the disagreement rather than hiding it. It also covers confusion caused by a sick liver, bleeding from the food pipe, an inflamed pancreas, liver damage from alcohol, and fatty liver disease. Every number is shown with the sums, and every patient here is made up."
      guidance="Move the sliders to see how each score changes. Nothing here starts or stops a medicine, and the scores that decide whether someone is listed for a transplant are not decided by an app — they are decided by a hepatology and transplant team who can examine the patient, see how they change day to day, and know the local waiting list."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Child-Pugh · MELD 3.0 · MELD-Na</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">EASL-CLIF ACLF</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">West-Haven · Baveno VII</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Atlanta · Marshall · BISAP · Maddrey DF</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Child-Pugh"
          value={child.totalInr}
          unit={`points · class ${child.classInr.cls}`}
          ci={`PT convention: ${child.totalPt} points, class ${child.classPt.cls}`}
          doctorNote={`Two coagulation conventions disagree. Historical 1-yr survival ≈${child.classInr.one} % by INR vs ≈${child.classPt.one} % by PT prolongation.`}
          patientNote={`A points score for how hard the liver is working. Here the two accepted ways of scoring clotting put you in class ${child.classInr.cls} and class ${child.classPt.cls} at the same time — which is why doctors discuss the whole picture, not one letter.`}
          tone={child.totalInr >= 10 || child.totalPt >= 10 ? 'crit' : child.totalInr >= 7 ? 'warn' : 'ok'}
        />
        <StatCard
          label="MELD 3.0"
          value={meld.meld30}
          unit={`· 90-day ≈${f1(meld.band30.mort)} %`}
          ci={`MELD-Na ${meld.meldNa} · original MELD ${f2(meld.meldOrigRaw)}`}
          doctorNote={`Same patient, same bloods, spread of ${meld.spread} points between the three equations in force. 90-day band by MELD-Na: ${f1(meld.bandNa.mort)} %.`}
          patientNote={`Three official versions of this score exist and they give ${meld.meldI}, ${meld.meldNa} and ${meld.meld30} for you today. The version in use changes where you sit on the transplant waiting list.`}
          tone={meld.meld30 >= 30 ? 'crit' : meld.meld30 >= 20 ? 'warn' : meld.meld30 >= 10 ? 'info' : 'ok'}
        />
        <StatCard
          label="ACLF grade (EASL-CLIF)"
          value={aclf.count === 0 ? '0' : aclf.gradeIndex}
          unit={`· ${aclf.count} organ failure${aclf.count === 1 ? '' : 's'}`}
          ci={`28-day ≈${f1(aclf.row.d28)} % · 90-day ≈${f1(aclf.row.d90)} %`}
          doctorNote="CANONIC 2013, n = 1343. Cohort averages. The count of organ failures drives mortality far more than the presence of an acute precipitant."
          patientNote={aclf.count === 0 ? 'No organ is failing outright right now, on today\'s numbers.' : `${aclf.count} organ system${aclf.count === 1 ? ' is' : 's are'} failing right now. This is a same-day snapshot and it can improve or worsen within hours.`}
          tone={aclf.gradeIndex >= 3 ? 'crit' : aclf.gradeIndex === 2 ? 'crit' : aclf.gradeIndex === 1 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Maddrey DF"
          value={f1(ah.df)}
          unit={ah.severe ? '· severe' : '· not severe'}
          ci={`threshold 32 · ${ah.contraCount} steroid contraindication${ah.contraCount === 1 ? '' : 's'} present`}
          doctorNote={`4.6 × ${f1(conv.ptProlong)} s PT prolongation + ${f2(conv.biliMgdl)} mg/dL bilirubin. STOPAH: 28-day benefit only; nothing at 90 days or one year.`}
          patientNote={ah.severe ? 'This score suggests severe inflammation of the liver from alcohol. Steroid treatment may be considered, but only once infection and bleeding have been ruled out.' : 'This score does not suggest severe alcoholic hepatitis today.'}
          tone={ah.severe && ah.contraCount > 0 ? 'crit' : ah.severe ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic patient, seven decisions"
        subtitle="The same record drives every section below. Change one value and all of them move. Nothing here is a real patient."
        right={<StatusBadge level="info" doctor={`58 y default · female · alcohol-related cirrhosis · BMI ${f1(bmi)}`} patient="A made-up patient used to show how the scores behave" />}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics, liver biochemistry, coagulation</div>
            <Slider label="Age" unit="y" value={age} min={18} max={95} onChange={setAge} />
            <Choice label="Sex at birth" value={sex} options={SEX_OPTIONS} onChange={setSex} hint="MELD 3.0 adds 1.33 for female" />
            <Slider label="Total bilirubin" unit="µmol/L" value={bilirubin} min={0} max={800} step={1} onChange={setBilirubin} />
            <Slider label="Serum albumin" unit="g/L" value={albumin} min={10} max={55} onChange={setAlbumin} />
            <Slider label="INR" unit="" value={inr} min={0.5} max={6} step={0.05} onChange={setInr} />
            <Slider label="Patient PT" unit="s" value={ptPatient} min={9} max={60} step={0.5} onChange={setPtPatient} />
            <Slider label="Laboratory control PT" unit="s" value={ptControl} min={9} max={30} step={0.5} onChange={setPtControl} />
            <Slider label="Platelet count" unit="×10⁹/L" value={platelets} min={0} max={600} step={5} onChange={setPlatelets} />
            <Toggle label="Renal replacement therapy / dialysis ≥2× in the prior 7 days" value={dialysis} onChange={setDialysis} hint="Forces creatinine to 4.0 mg/dL in both MELD variants and scores renal Marshall as 4" />
          </div>
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Kidney, electrolytes, circulation, respiration</div>
            <Slider label="Creatinine" unit="µmol/L" value={creatinine} min={0} max={900} step={1} onChange={setCreatinine} />
            <Slider label="Sodium" unit="mmol/L" value={sodium} min={115} max={150} onChange={setSodium} />
            <Slider label="Urea (for BUN in BISAP)" unit="mmol/L" value={urea} min={1} max={40} step={0.5} onChange={setUrea} />
            <Slider label="Haemoglobin" unit="g/dL" value={hb} min={3} max={15} step={0.1} onChange={setHb} />
            <Slider label="Systolic BP" unit="mmHg" value={sbp} min={50} max={200} onChange={setSbp} />
            <Slider label="Arterial pH" unit="" value={artPh} min={6.8} max={7.6} step={0.01} onChange={setArtPh} />
            <Toggle label="Fluid-responsive hypotension" value={fluidResponsive} onChange={setFluidResponsive} hint="Only discriminates once systolic BP is 90 mmHg or below" />
            <Slider label="PaO₂/FiO₂" unit="" value={pao2fio2} min={50} max={500} step={5} onChange={setPao2fio2} />
            <Slider label="SpO₂/FiO₂" unit="" value={spo2fio2} min={50} max={500} step={5} onChange={setSpo2fio2} />
            <Toggle label="Vasoactive drug in use (noradrenaline, terlipressin, dopamine)" value={vasoactive} onChange={setVasoactive} hint="Counts as EASL-CLIF circulatory failure on its own" />
          </div>
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Fibrosis, portal hypertension, body habitus</div>
            <Slider label="AST" unit="U/L" value={ast} min={5} max={2000} step={1} onChange={setAst} />
            <Slider label="ALT" unit="U/L" value={alt} min={5} max={2000} step={1} onChange={setAlt} />
            <Slider label="AST upper limit of normal" unit="U/L" value={astUln} min={20} max={60} onChange={setAstUln} />
            <Slider label="Liver stiffness measurement" unit="kPa" value={lsm} min={2} max={40} step={0.5} onChange={setLsm} />
            <Slider label="Weight" unit="kg" value={weight} min={40} max={180} onChange={setWeight} />
            <Slider label="Height" unit="cm" value={height} min={140} max={205} onChange={setHeight} />
            <Slider label="Alcohol intake" unit="g/week" value={alcoholWeek} min={0} max={700} step={10} onChange={setAlcoholWeek} />
            <Choice label="Ascites" value={ascites} options={ASCITES_OPTIONS} onChange={setAscites} hint="graded subjectively; shifts with diuretic dose" />
            <Choice label="West-Haven encephalopathy grade" value={westHaven} options={WEST_HAVEN_OPTIONS} onChange={setWestHaven} hint="0-4" />
            <Toggle label="Acute variceal haemorrhage in progress" value={varicealBleedNow} onChange={setVaricealBleedNow} hint="Runs the timed sequence in the portal-hypertension section" />
            <Toggle label="Active bleeding seen at endoscopy" value={activeBleedEndoscopy} onChange={setActiveBleedEndoscopy} hint="Promotes Child-Pugh B into the pre-emptive TIPS group" />
          </div>
        </div>

        <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
          <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Unit conversions and bounds — the place this page would go wrong</div>
          <div>bilirubin   {bilirubin} µmol/L ÷ 17.1 = {f3(conv.biliMgdl)} mg/dL   → MELD floor 1.0 {meld.biliFloorHit ? 'APPLIED' : 'not applied'} · cap 40 {meld.biliCapHit ? 'APPLIED' : 'not applied'} · value used {f3(meld.bili)}</div>
          <div>creatinine  {creatinine} µmol/L ÷ 88.4 = {f3(conv.crMgdl)} mg/dL  → MELD 3.0 cap 9.0 {meld.crCap30Hit ? 'APPLIED' : 'not applied'} · MELD-Na cap 4.0 {meld.crCapNaHit ? 'APPLIED' : 'not applied'} · floor 1.0 {meld.crFloorHit ? 'APPLIED' : 'not applied'} · dialysis override {dialysis ? 'APPLIED (4.0)' : 'not applied'}</div>
          <div>            → MELD 3.0 uses {f3(meld.cr30)} mg/dL, MELD-Na and original MELD use {f3(meld.crNa)} mg/dL</div>
          <div>albumin     {albumin} g/L ÷ 10 = {f2(conv.albGdl)} g/dL   → clamp 2.5-3.5 {meld.albLoHit || meld.albHiHit ? 'APPLIED' : 'not applied'} · value used {f2(meld.alb)}</div>
          <div>sodium      {sodium} mmol/L            → clamp 125-137 {meld.naLoHit || meld.naHiHit ? 'APPLIED' : 'not applied'} · value used {f0(meld.na)}</div>
          <div>INR         {f2(inr)}                  → floor 1.0 {meld.inrFloorHit ? 'APPLIED' : 'not applied'} · value used {f2(meld.inrB)}</div>
          <div>urea        {f1(urea)} mmol/L × 2.8 = {f1(conv.bunMgdl)} mg/dL BUN</div>
          <div>PT          {f1(ptPatient)} − {f1(ptControl)} = {f1(conv.ptProlong)} s prolongation</div>
          <div>BMI         {weight} ÷ ({f2(height / 100)})² = {f2(bmi)} kg/m²</div>
          <div>platelets   {platelets} ×10⁹/L → denominator floored at {f0(portal.pltSafe)}{portal.plateletZero ? ' (a count of 0 is not physiological; the floor exists so FIB-4 and APRI cannot divide by zero)' : ''}</div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Encephalopathy precipitants — exclude actively in every episode</div>
            <div className="grid gap-2">
              <Toggle label="Infection (SBP, UTI, chest)" value={pInf} onChange={setPInf} />
              <Toggle label="Gastrointestinal bleeding" value={pGiBleed} onChange={setPGiBleed} />
              <Toggle label="Constipation" value={pConstip} onChange={setPConstip} />
              <Toggle label="Dehydration / over-diuresis" value={pDehydr} onChange={setPDehydr} />
              <Toggle label="Hypokalaemia or hyponatraemia" value={pLytes} onChange={setPLytes} />
              <Toggle label="Sedatives or opioids" value={pSed} onChange={setPSed} />
              <Toggle label="TIPS in situ" value={pTips} onChange={setPTips} />
              <Toggle label="Hepatocellular carcinoma or portal vein thrombosis" value={pHccPvt} onChange={setPHccPvt} />
              <Toggle label="Non-adherence with lactulose" value={pLactulose} onChange={setPLactulose} />
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Acute pancreatitis inputs</div>
            <div className="grid gap-2">
              <Toggle label="Diagnosis of acute pancreatitis made (2 of 3 Atlanta criteria)" value={pancreatitis} onChange={setPancreatitis} hint="Characteristic pain, lipase or amylase above 3× ULN, or characteristic imaging" />
              <Toggle label="SIRS (≥2 criteria)" value={sirs} onChange={setSirs} hint="Temperature above 38 or below 36 °C, heart rate above 90, respiratory rate above 20 or PaCO₂ below 4.3 kPa, white cells above 12 or below 4 ×10⁹/L" />
              <Toggle label="Pleural effusion" value={pleuralEffusion} onChange={setPleuralEffusion} />
              <Toggle label="Local complication (fluid collection, pseudocyst, necrosis)" value={localComplication} onChange={setLocalComplication} />
              <Toggle label="Exacerbation of a comorbidity" value={comorbidityExac} onChange={setComorbidityExac} />
            </div>
            <Slider label="Organ-failure duration" unit="h" value={ofHours} min={0} max={168} step={6} onChange={setOfHours} />
            <p className="text-[10px] leading-relaxed text-slate-500">
              48 hours is the Atlanta boundary between transient and persistent organ failure, and therefore between
              moderately severe and severe pancreatitis.
            </p>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Steatotic liver disease — 2023 Delphi criteria</div>
            <div className="grid gap-2">
              <Toggle label="Hepatic steatosis on imaging or histology" value={steatosis} onChange={setSteatosis} hint="The gateway criterion; without it none of the nomenclature applies" />
              <Toggle label="Impaired fasting glucose, HbA1c ≥5.7 % or type 2 diabetes" value={metGlucose} onChange={setMetGlucose} />
              <Toggle label="Blood pressure ≥130/85 mmHg or on antihypertensive treatment" value={metBp} onChange={setMetBp} />
              <Toggle label="Triglycerides ≥1.70 mmol/L or on lipid-lowering treatment" value={metTrig} onChange={setMetTrig} />
              <Toggle label={`HDL ≤1.0 mmol/L (male) or ≤1.3 mmol/L (female) or on treatment`} value={metHdl} onChange={setMetHdl} />
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              BMI {f1(bmi)} kg/m² is the fifth cardiometabolic criterion and is computed from the weight and height
              sliders rather than toggled. At least one of the five must be met alongside steatosis for MASLD; the
              alcohol slider then decides between MASLD, MetALD and ALD.
            </p>
          </div>
        </div>
      </SectionCard>
      <SectionCard
        title="Liver severity — three instruments, one patient, four answers"
        subtitle="Child-Pugh (Pugh 1973) under both coagulation conventions, and MELD 3.0 (Kim 2021), MELD-Na (OPTN 2016) and the original MELD (Malinchoc 2000) computed from the same five bloods"
        right={<StatusBadge level={meld.meld30 >= 30 || child.totalPt >= 10 ? 'crit' : 'warn'} doctor={`Child-Pugh ${child.classInr.cls}/${child.classPt.cls} · MELD 3.0 ${meld.meld30} · MELD-Na ${meld.meldNa} · MELD(i) ${meld.meldI}`} patient="Four different severity answers for the same blood test" />}
      >
        <div className="grid gap-2 md:grid-cols-4">
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Child-Pugh, INR convention</div>
            <div className="mt-1 text-xl font-semibold text-slate-100">{child.totalInr} · class {child.classInr.cls}</div>
            <div className="mt-1 text-[10px] text-slate-500">historical 1-yr ≈{child.classInr.one} % · 2-yr ≈{child.classInr.two} %</div>
          </div>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-amber-300/80">Child-Pugh, PT-prolongation convention</div>
            <div className="mt-1 text-xl font-semibold text-amber-100">{child.totalPt} · class {child.classPt.cls}</div>
            <div className="mt-1 text-[10px] text-amber-200/70">historical 1-yr ≈{child.classPt.one} % · 2-yr ≈{child.classPt.two} %</div>
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">MELD 3.0 (in force, OPTN 2023)</div>
            <div className="mt-1 text-xl font-semibold text-slate-100">{meld.meld30}</div>
            <div className="mt-1 text-[10px] text-slate-500">90-day cohort average ≈{f1(meld.band30.mort)} %</div>
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">MELD-Na (OPTN 2016) · original MELD</div>
            <div className="mt-1 text-xl font-semibold text-slate-100">{meld.meldNa} · {f2(meld.meldOrigRaw)}</div>
            <div className="mt-1 text-[10px] text-slate-500">90-day cohort average ≈{f1(meld.bandNa.mort)} % by MELD-Na</div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* ---------------------------------------------- Child-Pugh half */}
          <div className="space-y-3">
            <DataTable
              caption="Child-Pugh — five variables, each scored 1 / 2 / 3"
              columns={[
                { key: 'variable', label: 'Variable' },
                { key: 'value', label: 'This patient' },
                { key: 'b1', label: '1 point' },
                { key: 'b2', label: '2 points' },
                { key: 'b3', label: '3 points' },
                { key: 'points', label: 'Pts', align: 'right' },
              ]}
              rows={child.rows.map((r) => ({ key: r.key, variable: r.variable, value: r.value, b1: r.band1, b2: r.band2, b3: r.band3, points: r.points }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Long-hand</div>
              <div>convention 1 (INR):  {child.points.biliPoints} bili + {child.points.albPoints} alb + {child.points.inrPoints} INR + {child.points.ascPoints} ascites + {child.points.hePoints} HE = {child.totalInr}</div>
              <div>                     class A 5-6 · B 7-9 · C 10-15 → class {child.classInr.cls}</div>
              <div className="mt-1">convention 2 (PT):   {child.points.biliPoints} bili + {child.points.albPoints} alb + {child.points.ptPoints} PT + {child.points.ascPoints} ascites + {child.points.hePoints} HE = {child.totalPt}</div>
              <div>                     class A 5-6 · B 7-9 · C 10-15 → class {child.classPt.cls}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">PT prolongation = {f1(ptPatient)} − {f1(ptControl)} = {f1(conv.ptProlong)} s → {f1(conv.ptProlong) > 6 ? 'above 6 s = 3 points' : f1(conv.ptProlong) >= 4 ? '4 to 6 s = 2 points' : 'below 4 s = 1 point'}</div>
              <div>INR {f2(inr)} → {inr > 2.3 ? 'above 2.3 = 3 points' : inr >= 1.7 ? '1.7 to 2.3 = 2 points' : 'below 1.7 = 1 point'}</div>
            </div>
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              <span className="font-medium">The two conventions disagree, and the disagreement changes the class.</span>{' '}
              Pugh's 1973 paper allowed either the INR or the prothrombin-time prolongation, and never fixed which one a
              centre should report. On this patient the INR gives {child.points.inrPoints} point{child.points.inrPoints === 1 ? '' : 's'} and the PT prolongation gives{' '}
              {child.points.ptPoints} points — a {Math.abs(child.totalInr - child.totalPt)}-point difference from the same
              tube of citrated blood, because the INR is standardised against an international reference thromboplastin
              while the PT prolongation depends entirely on the local control. Move from class {child.classInr.cls} to
              class {child.classPt.cls} and the quoted one-year survival moves from ≈{child.classInr.one} % to ≈{child.classPt.one} %.
            </div>
            <DataTable
              caption="Historical survival by class — Durand & Valla 2005, from the Child 1964 / Pugh 1973 surgical cohorts"
              columns={[
                { key: 'cls', label: 'Class' },
                { key: 'points', label: 'Points' },
                { key: 'one', label: '1-year survival', align: 'right' },
                { key: 'two', label: '2-year survival', align: 'right' },
                { key: 'note', label: 'Note' },
              ]}
              rows={CHILD_SURVIVAL.map((c) => ({
                key: c.key,
                cls: `${c.cls}${child.classInr.cls === c.cls || child.classPt.cls === c.cls ? ' ← this patient' : ''}`,
                points: c.points,
                one: `≈${c.one} %`,
                two: `≈${c.two} %`,
                note: c.note,
              }))}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              <span className="font-medium text-slate-300">Why Child-Pugh is not reproducible between observers.</span>{' '}
              Two of its five variables — ascites and encephalopathy — are graded at the bedside and both move with
              treatment. A patient on high-dose spironolactone and furosemide with mild residual fluid is "controlled"
              and scores 2; the same patient two days after the diuretics are held is "moderate to severe" and scores 3.
              Lactulose adherence does exactly the same to the encephalopathy item. Neither observer is wrong, which is
              the problem. The INR is confounded by vitamin K deficiency and by warfarin, so a coagulopathic score may
              describe a prescription rather than the liver. And the categories were derived in the 1960s and 1970s to
              predict death after portosystemic shunt surgery in patients who had no transplant pathway, no
              beta-blockers and no antibiotic prophylaxis — which is why the survival table above is labelled historical
              wherever it appears.
            </p>
          </div>

          {/* --------------------------------------------------- MELD half */}
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">MELD 3.0 — Kim 2021, OPTN policy from 13 July 2023</div>
              <div className="text-slate-500">inputs after bounds: bili {f3(meld.bili)} mg/dL · Cr {f3(meld.cr30)} mg/dL · INR {f2(meld.inrB)} · Na {f0(meld.na)} mmol/L · alb {f2(meld.alb)} g/dL</div>
              <div className="text-slate-500">ln(bili) = ln({f3(meld.bili)}) = {meld.lnB.toFixed(6)}</div>
              <div className="text-slate-500">ln(INR)  = ln({f2(meld.inrB)}) = {meld.lnI.toFixed(6)}   ·   ln(Cr) = ln({f3(meld.cr30)}) = {meld.lnC30.toFixed(6)}</div>
              <div className="text-slate-500">(130 − Na) = 130 − {f0(meld.na)} = {meld.na30}   ·   (3.5 − alb) = 3.5 − {f2(meld.alb)} = {f2(meld.albGap)}</div>
              <div className="mt-2"> 1.33  {female ? '× 1 (female)' : '× 0 (male)'}                        = {meld.t1 >= 0 ? '+' : ''}{f3(meld.t1)}</div>
              <div> 4.56 × {meld.lnB.toFixed(6)}                       = +{f3(meld.t2)}</div>
              <div> 0.82 × ({meld.na30})                          = {meld.t3 >= 0 ? '+' : ''}{f3(meld.t3)}</div>
              <div>−0.24 × {meld.lnB.toFixed(6)} × ({meld.na30})           = {meld.t4 >= 0 ? '+' : ''}{f3(meld.t4)}</div>
              <div> 9.09 × {meld.lnI.toFixed(6)}                       = +{f3(meld.t5)}</div>
              <div>11.14 × {meld.lnC30.toFixed(6)}                       = +{f3(meld.t6)}</div>
              <div> 1.85 × {f2(meld.albGap)}                            = +{f3(meld.t7)}</div>
              <div>−1.83 × {f2(meld.albGap)} × {meld.lnC30.toFixed(6)}          = {meld.t8 >= 0 ? '+' : ''}{f3(meld.t8)}</div>
              <div> 6                                                = +{f3(meld.t9)}</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1"> raw = {f3(meld.raw30)}  → round {Math.round(meld.raw30)} → floor 6 / cap 40 → MELD 3.0 = {meld.meld30}</div>
            </div>

            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">MELD(i) → MELD-Na — OPTN 2016 policy</div>
              <div className="text-slate-500">creatinine used here = {f3(meld.crNa)} mg/dL — the OPTN cap is 4.0 mg/dL, not the 9.0 mg/dL that MELD 3.0 uses{meld.crCapNaHit ? ' (cap APPLIED on this patient)' : ' (cap not applied)'}{dialysis ? '; dialysis override sets 4.0' : ''}</div>
              <div>MELD(i) = 3.78 × ln(bili) + 11.2 × ln(INR) + 9.57 × ln(Cr) + 6.43</div>
              <div>        = 3.78 × {meld.lnB.toFixed(6)} + 11.2 × {meld.lnI.toFixed(6)} + 9.57 × {meld.lnCNa.toFixed(6)} + 6.43</div>
              <div>        = {f3(3.78 * meld.lnB)} + {f3(11.2 * meld.lnI)} + {f3(9.57 * meld.lnCNa)} + 6.430</div>
              <div>        = {f3(meld.meldOrigRaw)} → round → {Math.round(meld.meldOrigRaw)} → floor 6 / cap 40 → MELD(i) = {meld.meldI}</div>
              <div className="mt-2">{meld.meldI > 11 ? `MELD(i) ${meld.meldI} is above 11, so the sodium term applies:` : `MELD(i) ${meld.meldI} is 11 or below, so the sodium term is NOT applied and MELD-Na = MELD(i).`}</div>
              <div>MELD-Na = MELD(i) + 1.32 × (137 − Na) − 0.033 × MELD(i) × (137 − Na)</div>
              <div>        = {meld.meldI} + 1.32 × ({meld.naGap}) − 0.033 × {meld.meldI} × ({meld.naGap})</div>
              <div>        = {meld.meldI} + {f3(1.32 * meld.naGap)} − {f3(0.033 * meld.meldI * meld.naGap)}</div>
              <div>        = {f3(meld.meldNaRaw)} → round → {Math.round(meld.meldNaRaw)} → cap 40 → MELD-Na = {meld.meldNa}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">original MELD (Malinchoc 2000) = {f3(meld.meldOrigRaw)} — identical coefficients to MELD(i); the only difference is that OPTN rounds it, floors it at 6 and caps creatinine at 4.0 mg/dL rather than 9.0.</div>
            </div>

            <div className="grid gap-2">
              <Bar value={Math.min(meld.meld30 / 40, 1)} tone={meld.meld30 >= 30 ? 'crit' : meld.meld30 >= 20 ? 'warn' : 'info'} label={`MELD 3.0 = ${meld.meld30} of 40`} />
              <Bar value={Math.min(meld.meldNa / 40, 1)} tone={meld.meldNa >= 30 ? 'crit' : meld.meldNa >= 20 ? 'warn' : 'info'} label={`MELD-Na = ${meld.meldNa} of 40`} />
              <Bar value={Math.min(meld.meldI / 40, 1)} tone={meld.meldI >= 30 ? 'crit' : meld.meldI >= 20 ? 'warn' : 'info'} label={`original MELD = ${meld.meldI} of 40`} />
            </div>

            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] leading-relaxed text-rose-100">
              <span className="font-medium">Same patient, same bloods, spread of {meld.spread} points.</span> The three
              equations disagree because they were built to answer different questions. MELD 3.0 adds an albumin term
              and a 1.33-point female-sex term <em>specifically because women were systematically disadvantaged in
              allocation</em>: creatinine is a muscle-mass proxy, so at identical true renal function a woman returns a
              lower creatinine than a man and therefore a lower MELD, which understated her severity. The published
              consequence was roughly 20-30 % fewer transplants for women and higher waitlist mortality at the same
              measured liver disease. MELD-Na instead reaches for sodium, which is a marker of circulatory dysfunction.
              Neither fix is wrong; they are different corrections for different biases, and <span className="font-medium">the version
              in force on a given date changes who receives an organ</span>. This is not a rounding argument — a{' '}
              {meld.spread}-point spread is, in most allocation systems, the difference between being transplantable this
              quarter and not this year, and the 90-day mortality band attached to this patient moves from{' '}
              ≈{f1(meld.bandOrig.mort)} % (original MELD) to ≈{f1(meld.bandNa.mort)} % (MELD-Na) to ≈{f1(meld.band30.mort)} %
              (MELD 3.0) with nothing about her changing at all.
            </div>

            <DataTable
              caption="90-day mortality by MELD band — cohort averages from waitlisted and referral populations, not individual predictions"
              columns={[
                { key: 'band', label: 'MELD band' },
                { key: 'mort', label: '90-day mortality', align: 'right' },
                { key: 'sparse', label: 'Cell density' },
                { key: 'this', label: 'This patient' },
              ]}
              rows={MELD_BANDS.map((b) => ({
                key: b.key,
                band: b.band,
                mort: `${f1(b.mort)} %`,
                sparse: b.sparse,
                this: [
                  meld.band30.key === b.key ? `MELD 3.0 = ${meld.meld30}` : null,
                  meld.bandNa.key === b.key ? `MELD-Na = ${meld.meldNa}` : null,
                  meld.bandOrig.key === b.key ? `original = ${meld.meldI}` : null,
                ].filter(Boolean).join(' · ') || '—',
              }))}
            />
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          <span className="font-medium text-slate-300">What none of these three numbers is.</span> MELD and Child-Pugh are
          allocation and prognostic instruments. Neither is a transplant assessment: neither captures frailty, sarcopenia,
          pulmonary hypertension, hepatopulmonary syndrome, portal vein thrombosis extent, recurrent infection burden,
          psychosocial candidacy or the standard-exception pathways (hepatocellular carcinoma, hepatopulmonary syndrome,
          familial amyloidosis) that in real allocation often matter more than the laboratory score. A patient with
          MELD 3.0 of {meld.meld30} may be an excellent or an impossible transplant candidate, and this page cannot tell
          you which. Nothing here allocates an organ.
        </p>
      </SectionCard>
      <SectionCard
        title="Acute-on-chronic liver failure — count the organ failures, not the precipitant"
        subtitle="EASL-CLIF definition from the CANONIC study (Moreau 2013, J Hepatol, n = 1343). Six organ failures, each with its published threshold; the grade is purely the count."
        right={<StatusBadge level={aclf.gradeIndex >= 2 ? 'crit' : aclf.gradeIndex === 1 ? 'warn' : 'ok'} doctor={`${aclf.count} of 6 organ failures → ACLF grade ${aclf.gradeIndex} · 28-day ≈${f1(aclf.row.d28)} %`} patient={aclf.count === 0 ? 'No organ is failing outright today' : `${aclf.count} organ system${aclf.count === 1 ? '' : 's'} failing — this needs hospital care now`} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="The six CLIF-C organ failures and their thresholds"
              columns={[
                { key: 'organ', label: 'Organ' },
                { key: 'criterion', label: 'Failure threshold' },
                { key: 'shown', label: 'This patient' },
                { key: 'met', label: 'Failure' },
              ]}
              rows={aclf.failures.map((f) => ({ key: f.key, organ: f.organ, criterion: f.criterion, shown: f.shown, met: f.met ? 'YES' : 'no' }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Grading rule</div>
              <div>failures counted = {aclf.count} of 6</div>
              <div>0 failures        → no ACLF (acute decompensation only)</div>
              <div>1 failure         → ACLF grade 1</div>
              <div>2 or 3 failures   → ACLF grade 2</div>
              <div>4 or more         → ACLF grade 3</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">this patient → grade {aclf.gradeIndex} · {aclf.row.grade}</div>
            </div>
            <div className="grid gap-2">
              <Bar value={Math.min(aclf.count / 6, 1)} tone={aclf.gradeIndex >= 2 ? 'crit' : aclf.gradeIndex === 1 ? 'warn' : 'ok'} label={`${aclf.count} of 6 organ failures`} />
              <Bar value={Math.min(aclf.row.d28 / 100, 1)} tone={aclf.row.d28 >= 30 ? 'crit' : aclf.row.d28 >= 10 ? 'warn' : 'info'} label={`28-day mortality ≈${f1(aclf.row.d28)} % (cohort average)`} />
              <Bar value={Math.min(aclf.row.d90 / 100, 1)} tone={aclf.row.d90 >= 50 ? 'crit' : aclf.row.d90 >= 15 ? 'warn' : 'info'} label={`90-day mortality ≈${f1(aclf.row.d90)} % (cohort average)`} />
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="Mortality by ACLF grade — CANONIC (Moreau 2013, n = 1343). Cohort averages."
              columns={[
                { key: 'grade', label: 'Grade' },
                { key: 'failures', label: 'Failures', align: 'right' },
                { key: 'd28', label: '28-day', align: 'right' },
                { key: 'd90', label: '90-day', align: 'right' },
                { key: 'pooled', label: 'Pooled-denominator reports' },
                { key: 'note', label: 'Note' },
              ]}
              rows={ACLF_MORT.map((g) => ({
                key: g.key,
                grade: `${g.grade}${aclf.row.key === g.key ? ' ← this patient' : ''}`,
                failures: g.failures,
                d28: `≈${f1(g.d28)} %`,
                d90: `≈${f1(g.d90)} %`,
                pooled: g.pooled,
                note: g.note,
              }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Read the "pooled-denominator" column before quoting any of these numbers.</span>{' '}
              The left-hand columns use the convention this page was built to: the grade assigned at the same-day
              assessment. Published reports that pool ACLF present at admission with ACLF developing during the
              admission give substantially higher figures for grades 1 and 2 — roughly 23 % rather than 6 % at 28 days
              for grade 1. That is a denominator convention, not a disagreement about biology, and it is the single
              largest source of quoted-but-incomparable ACLF mortality in the literature. Grade 3 is the least
              contested cell in the table.
            </div>
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
              <p>
                <span className="font-medium text-slate-200">The count drives mortality; the precipitant barely does.</span>{' '}
                CANONIC's central finding was that the number of organ failures, not the presence or type of acute
                precipitant (infection, bleeding, alcohol, drugs), predicted 28- and 90-day death. A patient with
                spontaneous bacterial peritonitis and no organ failure has a better outlook than a patient with no
                identifiable precipitant and three failures. Treating the precipitant is still mandatory — it is just not
                what the grade is measuring.
              </p>
              <p>
                <span className="font-medium text-slate-200">This is a same-day assessment and it moves.</span> The
                criteria require bilirubin, creatinine, INR, oxygenation and a circulation assessment from the same
                24 hours, plus a bedside West-Haven grade. A single one of them changing flips the grade: on this
                patient, an INR of {f2(inr)} {inr >= 1.5 ? 'is already above' : 'is still below'} the 1.5 coagulation
                threshold, so one point of INR is the difference between "acute decompensation" and "ACLF". That
                fragility is real and it is why the grade must be re-scored daily rather than carried forward from
                admission.
              </p>
              <p>
                <span className="font-medium text-slate-200">Grade 3 is high mortality, not futility.</span> ≈{f1(ACLF_MORT[3].d28)} %
                at 28 days leaves a large minority alive, and a substantial proportion of survivors recover with
                treatment of the precipitant, organ support and — where appropriate — transplant assessment. Reflex
                withdrawal or non-escalation on the basis of a grade-3 label alone is a recognised error. Equally,
                grade 3 with four or more failures sustained beyond 28 days without improvement is where a liver
                transplant conversation becomes urgent rather than theoretical.
              </p>
              <p>
                <span className="font-medium text-slate-200">Where this disagrees with the scores above.</span> Marshall
                (used for pancreatitis, next section) scores only respiratory, cardiovascular and renal. It does not
                score the liver or coagulation. A patient can therefore be "no organ failure" on modified Marshall and
                "ACLF grade 2" on EASL-CLIF at the same moment — as this default patient is. The two instruments are
                not measuring the same organ set, and neither is wrong.
              </p>
            </div>
          </div>
        </div>
      </SectionCard>
      <SectionCard
        title="Hepatic encephalopathy — West-Haven grading, precipitants, and the ammonia trap"
        subtitle="Diagnosis and grading are clinical. No numeric score is computed here because none is validated; this section grades, hunts the precipitant and states the treatment ladder."
        right={<StatusBadge level={westHaven >= 3 ? 'crit' : westHaven >= 2 ? 'warn' : westHaven >= 1 ? 'info' : 'ok'} doctor={`West-Haven grade ${westHaven} · ${he.count} precipitant${he.count === 1 ? '' : 's'} on the list · ${westHaven >= 2 ? 'EASL-CLIF brain failure met' : 'brain failure not met'}`} patient={westHaven >= 3 ? 'Very drowsy or unrousable — emergency' : westHaven >= 2 ? 'Drowsy and confused — needs hospital treatment' : westHaven >= 1 ? 'Mildly muddled — needs review today' : 'No confusion visible on examination'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">West-Haven grades — click to grade this patient</div>
            {WEST_HAVEN.map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => setWestHaven(w.grade)}
                className={`block w-full rounded-lg border p-3 text-left transition ${westHaven === w.grade ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[11px] font-medium text-slate-100">{w.title}</div>
                  <span className="shrink-0 rounded-full border border-slate-600/60 bg-slate-800/60 px-2 py-0.5 text-[10px] text-slate-400">
                    Child-Pugh {w.childPoints} pt{w.childPoints === 1 ? '' : 's'}{w.grade >= 2 ? ' · ACLF brain failure' : ''}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{isDoctor ? w.doctor : w.patient}</p>
              </button>
            ))}
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>grade {westHaven} → Child-Pugh encephalopathy item = {he.wh.childPoints} point{he.wh.childPoints === 1 ? '' : 's'} (none = 1, grade 1-2 or controlled = 2, grade 3-4 = 3)</div>
              <div>grade {westHaven} → EASL-CLIF brain organ failure = {westHaven >= 2 ? 'MET (threshold is grade 2 or above)' : 'not met'}</div>
              <div>grade {westHaven} → BISAP "impaired mental status" = {westHaven >= 2 ? 'MET (disorientation begins at grade 2)' : 'not met'}</div>
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption={`Precipitants to exclude actively in EVERY episode — ${he.count} present on this record`}
              columns={[
                { key: 'item', label: 'Precipitant' },
                { key: 'met', label: 'Present' },
                { key: 'action', label: 'What to do about it' },
              ]}
              rows={he.precipitants.map((p) => ({ key: p.key, item: p.item, met: p.met ? 'YES' : 'no', action: p.action }))}
            />
            <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
              <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-rose-300">The ammonia caveat — read this before ordering one</div>
              <p>
                A venous ammonia level correlates poorly with the grade of hepatic encephalopathy. All four of the
                following are true and are routinely got wrong:
              </p>
              <ul className="mt-2 space-y-1 pl-4">
                <li>· a <span className="font-medium">normal ammonia does not exclude</span> hepatic encephalopathy;</li>
                <li>· a <span className="font-medium">raised ammonia in a well patient does not diagnose</span> it — ammonia rises with a tourniquet left on too long, a sample not put on ice, a delay in centrifugation, smoking, valproate, parenteral nutrition and simple haemolysis;</li>
                <li>· ammonia <span className="font-medium">must never be used to monitor treatment response</span>. Lactulose is titrated to stool frequency, not to a number;</li>
                <li>· a falling ammonia with a rising grade is common, and the grade wins.</li>
              </ul>
              <p className="mt-2">
                Diagnosis and grading are clinical: history, examination for asterixis, and the West-Haven grade above.
                That is why there is no ammonia input anywhere on this page. If a patient is confused with cirrhosis and
                no precipitant is found, the answer is contrast imaging and a lumbar puncture where indicated — not an
                ammonia level.
              </p>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Treatment ladder</div>
              <ol className="mt-2 space-y-2 text-[11px] leading-relaxed text-slate-300">
                <li>
                  <span className="font-medium text-slate-100">1. Treat the precipitant — this is the actual therapy.</span>{' '}
                  Antibiotics for spontaneous bacterial peritonitis (plus albumin 1.5 g/kg on day 1 and 1.0 g/kg on day 3
                  where indicated), stop the sedative, correct potassium and volume, control the bleed, relieve the
                  constipation. Lactulose without a precipitant search is treating the symptom and missing the disease.
                </li>
                <li>
                  <span className="font-medium text-slate-100">2. Lactulose, titrated to two or three soft stools per day.</span>{' '}
                  Typically 15-30 mL two to four times daily, adjusted to effect — the stool target is the prescription,
                  not the volume. Over-titration causes diarrhoea, dehydration, hypokalaemia and a worse
                  encephalopathy, which is a genuine and common iatrogenic loop.
                </li>
                <li>
                  <span className="font-medium text-slate-100">3. Rifaximin 550 mg twice daily as an add-on for recurrent episodes.</span>{' '}
                  Indicated for prevention of a second episode, not as a substitute for lactulose in the acute one.
                </li>
                <li>
                  <span className="font-medium text-slate-100">4. Airway, and only then everything else.</span> At grade 3-4
                  the gag reflex and the ability to protect the airway are the immediate problem. Intubate for
                  encephalopathy grade 4, for massive haematemesis, or before transfer where the grade is rising.
                </li>
              </ol>
            </div>
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-[11px] leading-relaxed text-emerald-100">
              <span className="font-medium">The protein-restriction myth.</span> Restricting dietary protein to "reduce
              the ammonia" worsens outcomes in cirrhosis. These patients are catabolic and sarcopenic, and sarcopenia is
              itself an independent predictor of mortality and of encephalopathy — skeletal muscle clears ammonia when
              the liver cannot. The target is{' '}
              <span className="font-mono">1.2 to 1.5 g protein per kg per day</span> — here{' '}
              {f0(1.2 * weight)} to {f0(1.5 * weight)} g/day at {weight} kg — with{' '}
              <span className="font-medium">late-evening feeding</span> to shorten the overnight fast, and vegetable or
              dairy protein preferred where tolerance allows. Do not restrict protein to treat confusion.
            </div>
          </div>
        </div>
      </SectionCard>
      <SectionCard
        title="Portal hypertension and acute variceal haemorrhage — the Baveno VII rule and the first 72 hours"
        subtitle="Two sliders decide whether screening endoscopy can be avoided; a timed engine then runs the sequence that has the strongest mortality evidence in hepatology"
        right={<StatusBadge level={portal.bavenoAvoid ? 'ok' : 'crit'} doctor={portal.bavenoAvoid ? `LSM ${f1(lsm)} kPa < 15 AND platelets ${platelets} ×10⁹/L > 150 → CSPH screening endoscopy may be avoided` : `LSM ${f1(lsm)} kPa, platelets ${platelets} ×10⁹/L → rule NOT satisfied, endoscopy required`} patient={portal.bavenoAvoid ? 'You may be able to avoid a camera test for now' : 'A camera test of the gullet is needed'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Liver stiffness measurement (VCTE)" unit="kPa" value={lsm} min={2} max={40} step={0.5} onChange={setLsm} />
            <Slider label="Platelet count" unit="×10⁹/L" value={platelets} min={0} max={600} step={5} onChange={setPlatelets} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Baveno VII / VI rule for clinically significant portal hypertension</div>
              <div>condition 1: LSM {f1(lsm)} kPa {'<'} 15 kPa          → {lsm < 15 ? 'TRUE' : 'FALSE'}</div>
              <div>condition 2: platelets {platelets} ×10⁹/L {'>'} 150 ×10⁹/L → {platelets > 150 ? 'TRUE' : 'FALSE'}</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">both true → avoid screening endoscopy: {portal.bavenoAvoid ? 'YES' : 'NO — endoscopy is required'}</div>
              <div className="mt-2">published performance: ≈5 % of patients meeting both criteria still had varices</div>
              <div>needing treatment → negative predictive value ≈95 % for high-risk varices, ≈90 % for any varices</div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The honest caveat on the rule.</span> It was derived and
              validated predominantly in viral and alcohol-related cirrhosis, and it is less reliable in NAFLD/MASLD and
              in obesity, where liver stiffness is confounded by steatosis, inflammation and body habitus. Baveno VII
              flags this and does not endorse a single alternative threshold for that population, so this page does not
              invent one. Also note the direction of the error: the rule is a <em>rule-out</em>. Its value is the
              negative predictive power — it tells you who can safely skip an endoscopy. It does not tell you who has
              varices, and failing it ({portal.bavenoAvoid ? 'not the case here' : 'as on this patient'}) means "scope",
              not "high-risk varices present".
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="The fibrosis two-step pathway, and the two weaker instruments beside it"
              columns={[
                { key: 'test', label: 'Test' },
                { key: 'formula', label: 'Formula / threshold' },
                { key: 'value', label: 'This patient', align: 'right' },
                { key: 'band', label: 'Interpretation' },
              ]}
              rows={[
                { key: 'f4', test: 'FIB-4 (step 1)', formula: '(age × AST) ÷ (platelets × √ALT); low cut-off 1.3, raised to 2.0 at age ≥65; high cut-off 2.67', value: f2(portal.fib4), band: portal.fib4Band.label },
                { key: 'lsm', test: 'Liver stiffness (step 2)', formula: 'below 8 kPa unlikely · 8-12 indeterminate · above 12-15 advanced fibrosis or cirrhosis', value: `${f1(lsm)} kPa`, band: portal.lsmBand.label },
                { key: 'apri', test: 'APRI (third, weaker)', formula: '((AST ÷ AST ULN) × 100) ÷ platelets; 0.5 excludes, 1.5 suggests significant fibrosis, above 2 suggests cirrhosis', value: f2(portal.apri), band: portal.apriBand.label },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>FIB-4 = ({age} × {ast}) ÷ ({portal.pltSafe} × √{alt})</div>
              <div>     = {age * ast} ÷ ({portal.pltSafe} × {f3(Math.sqrt(Math.max(alt, 1)))})</div>
              <div>     = {age * ast} ÷ {f2(portal.pltSafe * Math.sqrt(Math.max(alt, 1)))} = {f3(portal.fib4)}</div>
              <div className="mt-1">low cut-off = {f1(portal.fib4Low)} {age >= 65 ? '(2.0 because age is 65 or over — FIB-4 rises with age independently of fibrosis, so 1.3 produces false positives in the elderly)' : '(1.3; would be 2.0 at age 65 or over)'}</div>
              <div className="mt-1">APRI = (({ast} ÷ {astUln}) × 100) ÷ {portal.pltSafe} = ({f3(ast / Math.max(astUln, 1))} × 100) ÷ {portal.pltSafe} = {f3(portal.apri)}</div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The base-rate problem, stated plainly.</span> A FIB-4 below{' '}
              {f1(portal.fib4Low)} has a negative predictive value of roughly 90 % for advanced fibrosis, which is why it
              is safe as a first filter in primary care. The <em>positive</em> predictive value of a high FIB-4 is poor
              in that same population, because advanced fibrosis is rare there and a rare condition generates mostly
              false positives no matter how good the test is. A "high FIB-4" is therefore a reason to{' '}
              <span className="font-medium text-slate-200">refer for stiffness measurement</span>, never a diagnosis of
              cirrhosis. On this patient the setting is the opposite — established secondary-care liver disease, where
              the prevalence is high and all three instruments agreeing at {f2(portal.fib4)}, {f2(portal.apri)} and{' '}
              {f1(lsm)} kPa is genuinely informative.
              <br />
              <span className="text-slate-500">Cross-reference, not duplication: the sibling page <span className="font-mono">/metabolic-sim</span> already computes FIB-4 and the NAFLD fibrosis score. What it does not carry is the two-step pathway to elastography, the age-adjusted 2.0 cut-off at 65 and over, or the kPa thresholds — which is all this section adds.</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-700/60 bg-slate-950/40 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Acute variceal haemorrhage — timed sequence</div>
            <StatusBadge level={varicealBleedNow ? 'crit' : 'info'} doctor={varicealBleedNow ? 'BLEEDING NOW — clock starts at presentation' : 'not bleeding now — sequence shown as the protocol that would run'} patient={varicealBleedNow ? 'Active bleeding — this is the emergency plan' : 'Not bleeding now — this is the plan that would be used'} />
          </div>
          <ol className="space-y-2">
            {bleed.steps.map((s) => (
              <li key={s.key} className="flex gap-3 rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
                <span className="shrink-0 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">{s.n}</span>
                <span>
                  <span className="block text-[11px] font-medium text-slate-100">{s.head}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{s.detail}</span>
                  <span className="mt-0.5 block text-[10px] text-slate-500">{s.evidence}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">Restrictive transfusion — Villanueva 2013, NEJM, n = 92</div>
              <div>survival    95 % (target 7 g/dL) vs 82 % (target 9 g/dL) → {bleed.survDiff} pp absolute</div>
              <div>NNT survival = 100 ÷ {bleed.survDiff} = {f1(bleed.nntSurvival)} → ≈{f0(bleed.nntSurvival)} patients</div>
              <div className="mt-1">re-bleeding 33 % vs 10 % → {bleed.rebleedDiff} pp absolute</div>
              <div>NNT re-bleed = 100 ÷ {bleed.rebleedDiff} = {f1(bleed.nntRebleed)} → ≈{f0(bleed.nntRebleed)} patients</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">over-transfusion raises portal pressure and re-bleeding. The mechanism is the reason the number works.</div>
            </div>
            <DataTable
              caption="Prophylactic antibiotics — NNT computed from the Cochrane mortality RR ≈0.79 across three ASSUMED baseline mortalities"
              columns={[
                { key: 'base', label: 'Assumed baseline mortality', align: 'right' },
                { key: 'prevented', label: 'Deaths prevented', align: 'right' },
                { key: 'nnt', label: 'NNT', align: 'right' },
              ]}
              rows={bleed.abx}
            />
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
            The three baselines are assumed contemporary cohort averages for in-hospital mortality after cirrhotic
            variceal bleeding, not figures from the Cochrane pool (which mixes eras and transfusion practices). The NNT
            is shown at three baselines precisely because it is baseline-dependent: the same relative risk reduction of{' '}
            {f0((1 - ABX_MORT_RR) * 100)} % for mortality and {f0((1 - ABX_INF_RR) * 100)} % for bacterial infection
            produces an NNT anywhere from 24 to 48 depending on how sick the denominator is. Villanueva's trial was
            n = 92 at a single centre, excluded massive bleeding and was stopped early, so its effect size is probably
            overstated — the direction is not in doubt, the magnitude is.
          </p>
        </div>

        <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
          <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-rose-300">Terlipressin safety — the drug that fixes the kidney can fail the lung</div>
          <p>
            Terlipressin causes ischaemic complications: myocardial ischaemia, mesenteric ischaemia, digital and skin
            ischaemia, and cerebral ischaemia. It is <span className="font-medium">contraindicated in established
            ischaemic cardiovascular disease</span>, and needs caution with a history of arrhythmia, peripheral vascular
            disease or a recent coronary event. Hyponatraemia is common and is dose-limiting in its own right.
          </p>
          <p className="mt-2">
            The CONFIRM trial (Wong 2021, NEJM, n = 199, hepatorenal syndrome type 1) found reversal of hepatorenal
            syndrome in roughly 32 % on terlipressin versus roughly 17 % on placebo — a real renal benefit — but{' '}
            <span className="font-medium">respiratory failure in roughly 11 % versus 2 %, including fatal cases</span>,
            driven by pulmonary oedema in patients who were volume-overloaded. The consequence is that terlipressin is
            now given with daily weights, strict fluid balance, oxygenation monitoring and avoidance in patients with
            hypoxia or fluid overload. A drug started to rescue the kidneys can cause respiratory failure, and the two
            must be watched at the same time.
          </p>
        </div>
      </SectionCard>
      <SectionCard
        title="Acute pancreatitis — Revised Atlanta, modified Marshall, BISAP, and the fluid reversal"
        subtitle="Three published instruments on the same physiology, plus the WATERFALL trial that undid two decades of aggressive resuscitation teaching"
        right={<StatusBadge level={panc.atlanta.tone} doctor={`${panc.atlanta.label} · Marshall max ${panc.maxScore} · BISAP ${panc.bisapScore}/5 → in-hospital mortality ≈${f1(panc.bisapMort.mort)} %`} patient={pancreatitis ? panc.atlanta.label : 'Acute pancreatitis is not recorded for this patient'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Revised Atlanta Classification 2012 (Banks, Gut 2013)</div>
              <div className="mt-2 text-lg font-semibold text-slate-100">{panc.atlanta.label}</div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{panc.atlanta.why}</p>
              <div className="mt-3 font-mono text-[10px] leading-relaxed text-slate-500">
                <div>mild             — no organ failure, no local or systemic complications</div>
                <div>moderately severe — transient organ failure resolving within 48 h, OR local complications, OR exacerbation of a comorbidity</div>
                <div>severe           — persistent organ failure beyond 48 h, single or multiple</div>
              </div>
              <div className="mt-3 rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                <div>highest modified Marshall score = {panc.maxScore} → organ failure {panc.organFailure ? 'PRESENT (threshold is 2 or more in ANY single system)' : 'ABSENT (2 or more in any single system is required)'}</div>
                <div>recorded organ-failure duration = {ofHours} h → {panc.organFailure ? (panc.persistent ? 'at or beyond 48 h = PERSISTENT' : 'under 48 h = TRANSIENT') : 'not applicable while there is no organ failure'}</div>
                <div>local complication = {localComplication ? 'present' : 'absent'} · comorbidity exacerbation = {comorbidityExac ? 'present' : 'absent'}</div>
              </div>
            </div>
            <DataTable
              caption="Modified Marshall scoring system — three organ systems, ≥2 in any one defines organ failure"
              columns={[
                { key: 'system', label: 'System' },
                { key: 'measure', label: 'This patient' },
                { key: 'bands', label: 'Published bands' },
                { key: 'score', label: 'Score', align: 'right' },
                { key: 'fail', label: 'Organ failure' },
                { key: 'note', label: 'Implementation note' },
              ]}
              rows={panc.systems.map((s) => ({ key: s.key, system: s.system, measure: s.measure, bands: s.bands, score: s.score, fail: s.fail ? 'YES' : 'no', note: s.note ?? '—' }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The most commonly misread line in the whole instrument:</span>{' '}
              organ failure requires a score of 2 or more in <em>one</em> system. Two systems each scoring 1 is not organ
              failure — and that is exactly this default patient, with respiratory {panc.systems[0].score} and renal{' '}
              {panc.systems[2].score}, a Marshall maximum of {panc.maxScore}, therefore{' '}
              {panc.organFailure ? 'organ failure present' : 'no organ failure'} and therefore Atlanta "
              {panc.atlanta.label}". Separately, Marshall scores only respiratory, cardiovascular and renal: it does not
              score the liver or coagulation, so a patient can be "mild pancreatitis" here and "ACLF grade 2" in the
              section above at the same moment. Neither instrument is wrong; they are counting different organs.
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="BISAP — Wu 2008, Am J Gastroenterol, derivation n = 17 922 admissions"
              columns={[
                { key: 'letter', label: '' },
                { key: 'item', label: 'Criterion' },
                { key: 'shown', label: 'This patient' },
                { key: 'met', label: 'Point' },
              ]}
              rows={panc.bisapRows.map((r) => ({ key: r.key, letter: r.letter, item: r.item, shown: r.shown, met: r.met ? '1' : '0' }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>BUN conversion: urea {f1(urea)} mmol/L × 2.8 = {f1(conv.bunMgdl)} mg/dL → {conv.bunMgdl > 25 ? 'above the 25 mg/dL (8.9 mmol/L) threshold = 1 point' : 'at or below the 25 mg/dL (8.9 mmol/L) threshold = 0 points'}</div>
              <div>BISAP = {panc.bisapRows.reduce((a, r) => (r.met ? a + 1 : a), 0)} of 5 → in-hospital mortality ≈{f1(panc.bisapMort.mort)} %</div>
            </div>
            <DataTable
              caption="In-hospital mortality by BISAP score — cohort averages from the derivation series"
              columns={[
                { key: 's', label: 'BISAP', align: 'right' },
                { key: 'mort', label: 'In-hospital mortality', align: 'right' },
                { key: 'sparse', label: 'Cell density' },
              ]}
              rows={BISAP_MORT.map((b) => ({ key: b.key, s: `${b.s}${panc.bisapScore === b.s ? ' ← this patient' : ''}`, mort: `≈${f1(b.mort)} %`, sparse: b.sparse }))}
            />
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              <span className="font-medium">Atlanta and BISAP disagree about this patient, and the reason matters.</span>{' '}
              Atlanta says {panc.atlanta.label.toLowerCase()} while BISAP says ≈{f1(panc.bisapMort.mort)} % in-hospital
              mortality. The disagreement is not a bug in either instrument. BISAP's "impaired mental status" point is
              being earned here by <em>hepatic encephalopathy from cirrhosis</em>, not by pancreatitis; and its BUN point
              is earned partly by the same volume status. BISAP was derived to predict mortality in an undifferentiated
              pancreatitis admission, where those findings do mean pancreatic severity. Applied to a cirrhotic patient it
              imports the mortality of the liver disease and attributes it to the pancreas. Read the two together and
              ask which organ is producing the abnormality — do not average them.
            </div>
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-[11px] leading-relaxed text-emerald-100">
              <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-emerald-300">Fluid resuscitation — a genuine reversal in practice</div>
              <p>
                For two decades the teaching was aggressive early fluid resuscitation in acute pancreatitis. The
                WATERFALL trial (Pando 2022, NEJM, n = 156, stopped early on safety monitoring) compared aggressive
                resuscitation — a 20 mL/kg bolus then 3 mL/kg/hour — against moderate resuscitation — a 10 mL/kg bolus
                only if the patient was hypovolaemic, then 1.5 mL/kg/hour.
              </p>
              <p className="mt-2">
                Moderate resuscitation produced <span className="font-medium">no increase in severe pancreatitis or
                death</span> (severe pancreatitis ≈6.6 % moderate vs ≈5.5 % aggressive) but{' '}
                <span className="font-medium">substantially less fluid overload</span> (≈5.7 % vs ≈20.5 %). At{' '}
                {weight} kg that is a moderate bolus of {f0(10 * weight)} mL only if hypovolaemic, then {f1(1.5 * weight)} mL/hour,
                versus an aggressive bolus of {f0(20 * weight)} mL then {f1(3 * weight)} mL/hour. The trial is small and
                was stopped early, so the safety signal is stronger evidence than the efficacy estimate — but the
                direction is clear and the old practice was causing harm.
              </p>
              <p className="mt-2">
                <span className="font-medium">Lactated Ringer's is the preferred crystalloid</span> over normal saline:
                large volumes of chloride-rich saline produce hyperchloraemic acidosis, and there is a signal of benefit
                with the balanced solution. Resuscitation is then guided by clinical targets — heart rate, urine output,
                haematocrit, BUN trend — not by a fixed rate.
              </p>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">Aetiology checklist — must be completed in every case</div>
              <ul className="space-y-1">
                <li>· <span className="text-slate-200">gallstones</span> — the commonest cause; right-upper-quadrant ultrasound on admission, not later</li>
                <li>· <span className="text-slate-200">alcohol</span> — this record: {alcoholWeek} g/week = {f0(ah.dailyG)} g/day, which is {ah.alcoholQualifies ? 'AT OR ABOVE' : 'below'} the {ah.ahThreshold} g/day threshold for {sex}</li>
                <li>· <span className="text-slate-200">hypertriglyceridaemia above 11.3 mmol/L</span> (1000 mg/dL) — needs a fasting lipid profile, and causes a spuriously normal amylase</li>
                <li>· <span className="text-slate-200">drugs</span> — azathioprine, valproate, GLP-1 agonists, tetracycline, thiazides, mesalazine, and a long tail besides; a full chart review including recent starts</li>
                <li>· <span className="text-slate-200">post-ERCP</span> — with rectal indometacin and aggressive hydration as prophylaxis in high-risk cases</li>
                <li>· <span className="text-slate-200">trauma</span> — including blunt handlebar injury and iatrogenic</li>
                <li>· <span className="text-slate-200">autoimmune</span> — IgG4-related type 1, and type 2 which is not IgG4-related</li>
                <li>· <span className="text-slate-200">hypercalcaemia</span> — corrected calcium and PTH; primary hyperparathyroidism is a classic missed cause</li>
                <li>· <span className="text-slate-200">roughly 10-15 % remain idiopathic</span> — in which IgG4, microlithiasis (endoscopic ultrasound is the test of choice) and a genetic cause (SPINK1, PRSS1, CFTR, CTRC) should be sought before the label "idiopathic" is accepted</li>
              </ul>
            </div>
          </div>
        </div>
      </SectionCard>
      <SectionCard
        title="Alcoholic hepatitis and steatotic liver disease — Maddrey's DF, and the score this page refuses to fake"
        subtitle="DF = 4.6 × (patient PT − control PT) + bilirubin mg/dL, computed exactly; then the 2023 MASLD/MetALD/ALD nomenclature and the fibrosis triage"
        right={<StatusBadge level={ah.severe && ah.contraCount > 0 ? 'crit' : ah.severe ? 'warn' : 'ok'} doctor={`DF ${f1(ah.df)} ${ah.severe ? '≥32 severe' : 'below 32'} · ${ah.contraCount} steroid contraindication(s)`} patient={ah.severe ? 'Severe alcohol-related liver inflammation' : 'Not in the severe range on these numbers'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {/* ------------------------------------ alcoholic hepatitis half */}
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Maddrey discriminant function — Maddrey 1978, Gastroenterology</div>
              <div>DF = 4.6 × (patient PT − control PT) + total bilirubin in mg/dL</div>
              <div className="mt-1">PT prolongation = {f1(ptPatient)} s − {f1(ptControl)} s = {f1(conv.ptProlong)} s</div>
              <div>bilirubin      = {bilirubin} µmol/L ÷ 17.1 = {f3(conv.biliMgdl)} mg/dL</div>
              <div className="mt-1">DF = 4.6 × {f1(conv.ptProlong)} + {f3(conv.biliMgdl)}</div>
              <div>   = {f3(4.6 * conv.ptProlong)} + {f3(conv.biliMgdl)}</div>
              <div>   = {f3(ah.df)} → {ah.severe ? 'AT OR ABOVE 32 = SEVERE alcoholic hepatitis' : 'below 32 = not severe'}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">{ah.meaningful
                ? `composition: ${f1(ah.coagShare)} % of this score comes from the coagulopathy, ${f1(ah.biliShare)} % from the jaundice`
                : `composition: not meaningful — DF is ${f1(ah.df)}, which is zero or negative because the patient PT is not longer than the control PT. Check which tube is which before quoting any DF.`}</div>
              {conv.ptProlong <= 0 ? <div className="text-amber-300">warning: patient PT {f1(ptPatient)} s is not longer than control PT {f1(ptControl)} s, so the prolongation is {f1(conv.ptProlong)} s. Maddrey's DF assumes a prolonged PT.</div> : null}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Read the composition line before acting on the total.</span> On
              this patient the DF of {f1(ah.df)} is driven {ah.meaningful ? `${f1(ah.coagShare)} % by the prothrombin
              time and only ${f1(ah.biliShare)} % by` : 'entirely by the coagulopathy term, not by'} a bilirubin of {f2(conv.biliMgdl)} mg/dL, which is
              barely raised. A DF above 32 with a near-normal bilirubin should prompt a search for another cause of the
              coagulopathy — vitamin K deficiency, warfarin, a lupus anticoagulant, a sampling error — before the label
              "severe alcoholic hepatitis" is accepted and corticosteroids started.
            </div>
            <DataTable
              caption="Corticosteroid contraindications that must be checked before prednisolone 40 mg daily for 28 days"
              columns={[
                { key: 'item', label: 'Contraindication' },
                { key: 'met', label: 'Present' },
                { key: 'source', label: 'Derived from' },
              ]}
              rows={ah.contras.map((c) => ({ key: c.key, item: c.item, met: c.met ? 'YES — steroids withheld' : 'no', source: c.source }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <p>
                <span className="font-medium text-slate-200">STOPAH (Thursz 2015, NEJM, n = 1103) is the reason the
                recommendation is so measured.</span> Prednisolone reduced 28-day mortality (≈17 % vs ≈21 % on placebo),
                but the primary unadjusted comparison only reached significance after adjustment for baseline imbalance,
                and there was <span className="font-medium">no survival benefit at 90 days or at one year</span>. So the
                drug buys a month, not a life, in a population whose one-year mortality is driven by continued drinking,
                infection and malnutrition. Pentoxifylline showed no benefit in the same trial and is no longer
                recommended. Nutrition, alcohol abstinence support and infection surveillance do more for one-year
                survival than the steroid does.
              </p>
              <p className="mt-2">
                Clinical diagnosis, for completeness: onset of jaundice within the preceding 60 days, heavy alcohol use
                for more than six months with fewer than 60 days of abstinence before jaundice (thresholds conventionally{' '}
                {ah.ahThreshold} g/day for {sex}; this record {f0(ah.dailyG)} g/day, which is{' '}
                {ah.alcoholQualifies ? 'at or above' : 'below'} it), AST above 50 U/L, AST:ALT ratio above 1.5 with both
                below 400 U/L, and total bilirubin above 3 mg/dL (51 µmol/L). This page's bilirubin of{' '}
                {bilirubin} µmol/L does {bilirubin > 51 ? '' : 'NOT '}meet that last criterion — the DF and the diagnostic
                criteria can disagree, and the diagnosis comes first.
              </p>
            </div>
            <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-4 text-[11px] leading-relaxed text-cyan-100">
              <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-cyan-300">Deliberately not implemented: the Lille score</div>
              <p>
                The Lille model uses the <span className="font-medium">day-7 bilirubin response</span> to decide whether
                to stop corticosteroids at day 7 in severe alcoholic hepatitis — a Lille score above 0.45 predicts
                non-response and is the usual trigger to stop, sparing the patient continued immunosuppression and its
                infection risk.
              </p>
              <p className="mt-2">
                It is not computed on this page. Its published coefficients (Louvet 2007, Hepatology) were{' '}
                <span className="font-medium">not transcribed into this build because they could not be verified against
                the primary source here</span>, and this page does not collect day-0 and day-7 bilirubin pairs anyway.
                Reproducing six logistic-regression coefficients from memory and presenting the output as a decision to
                stop a life-prolonging drug would be worse than naming the gap. So: the gap is named. If you need Lille,
                use a validated calculator or the hepatology team — not this page.
              </p>
              <p className="mt-2 text-cyan-200/70">
                Also named but not implemented here, for the same class of reason: the Glasgow Alcoholic Hepatitis Score
                and the ABIC score (both need inputs this page does not collect), the ALBI grade (needs lymphocyte
                count), and the FIB-5 index (coefficients not verifiable here). None of those omissions is silent.
              </p>
            </div>
          </div>

          {/* ------------------------------------------------- MASLD half */}
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">2023 Delphi nomenclature — Rinella 2023, 236 panellists, multi-society</div>
              <div className="mt-2 text-lg font-semibold text-slate-100">{masld.label.text}</div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                NAFLD became <span className="font-medium text-slate-200">MASLD</span> (metabolic dysfunction-associated
                steatotic liver disease) and NASH became <span className="font-medium text-slate-200">MASH</span>. Two
                things changed, not just the letters. The stigmatising words "fatty" and "alcoholic" were removed from
                the diagnostic label, and — more substantively — the diagnosis now <em>requires</em> at least one
                cardiometabolic criterion alongside hepatic steatosis, so the category is affirmative rather than
                one of exclusion. A new overlap category, <span className="font-medium text-slate-200">MetALD</span>, was
                created for patients who have both metabolic criteria and alcohol intake in the range{' '}
                {masld.lowAlc} to {masld.highAlc} g/week for {sex} ({f0(masld.lowAlc / 7)} to {f0(masld.highAlc / 7)} g/day),
                because forcing those patients into either MASLD or ALD misdescribed them.
              </p>
              <div className="mt-3 rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                <div>alcohol {alcoholWeek} g/week ÷ 7 = {f0(ah.dailyG)} g/day</div>
                <div>thresholds for {sex}: below {masld.lowAlc} g/week = MASLD-eligible · {masld.lowAlc} to {masld.highAlc} = MetALD · above {masld.highAlc} = ALD</div>
                <div>cardiometabolic criteria met = {masld.metCount} of 5 (at least 1 required alongside steatosis)</div>
                <div>hepatic steatosis recorded = {steatosis ? 'yes' : 'no'}</div>
              </div>
            </div>
            <DataTable
              caption="The five cardiometabolic criteria — at least one must be met alongside hepatic steatosis"
              columns={[
                { key: 'item', label: 'Criterion' },
                { key: 'shown', label: 'This patient' },
                { key: 'met', label: 'Met' },
              ]}
              rows={masld.criteria.map((c) => ({ key: c.key, item: c.item, shown: c.shown, met: c.met ? 'yes' : 'no' }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The fibrosis triage is computed in the portal-hypertension
              section above, not repeated here</span> — FIB-4 {f2(portal.fib4)} against an age-adjusted low cut-off of{' '}
              {f1(portal.fib4Low)} and a high cut-off of 2.67, then liver stiffness {f1(lsm)} kPa against the 8 and 12-15
              kPa thresholds, with APRI {f2(portal.apri)} as a third and weaker instrument. That two-step pathway, the
              age-adjusted cut-off and the kPa thresholds are what this module adds on top of the sibling page{' '}
              <span className="font-mono text-slate-300">/metabolic-sim</span>, which already computes FIB-4 and the
              NAFLD fibrosis score. Fibrosis stage — not steatosis, not inflammation, not the transaminases — is what
              predicts liver mortality in MASLD, and it is the only thing worth triaging for.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Why the nomenclature matters clinically, not just
              politically.</span> Under the old NAFLD definition a patient drinking {alcoholWeek} g/week would have been
              excluded from the category and labelled alcoholic liver disease, losing access to metabolic-risk
              pathways, cardiometabolic risk scoring and the MASH trial population. Under the 2023 scheme the same
              patient is classified as <span className="font-medium text-slate-200">{masld.label.short}</span>, and both problems are treated. The liver and the heart are
              not separate diseases here: cardiovascular disease is the commonest cause of death in MASLD, ahead of
              liver-related death.
            </div>
          </div>
        </div>
      </SectionCard>
      <SectionCard
        title="What this module is not"
        subtitle="Scope, omissions and failure modes, stated plainly rather than buried in a footer"
      >
        <div className="grid gap-2 text-[11px] leading-relaxed text-slate-400 md:grid-cols-3">
          <div>
            <span className="font-medium text-slate-200">Every patient on this page is synthetic.</span> The default
            record is an invented 58-year-old woman with alcohol-related cirrhosis. No real person's data is loaded,
            stored or inferred here, and nothing on this page has been validated against this platform's own data or
            against any real cohort. The instruments are real; the patient is not.
          </div>
          <div>
            <span className="font-medium text-slate-200">MELD and Child-Pugh are not a transplant assessment.</span>{' '}
            They are allocation and prognostic instruments. Neither captures frailty, sarcopenia, pulmonary
            hypertension, hepatopulmonary syndrome, portal vein thrombosis extent, recurrent infection, nutritional
            state, psychosocial candidacy, or the standard-exception pathways that in real allocation frequently
            outweigh the laboratory score entirely.
          </div>
          <div>
            <span className="font-medium text-slate-200">No organ is being allocated here.</span> Nothing on this page
            ranks a patient, assigns priority, or feeds a waiting list. Allocation is performed by transplant centres
            under national policy, on real laboratory data, with exception-score review and multi-disciplinary
            assessment. A MELD number rendered in a browser is not an allocation decision and must never be used as one.
          </div>
          <div>
            <span className="font-medium text-slate-200">Nothing replaces a hepatologist.</span> The decisions this page
            touches — whether to start corticosteroids in alcoholic hepatitis, whether to give terlipressin, whether to
            place a pre-emptive TIPS, whether to list for transplant, whether to stop escalating care in ACLF grade 3 —
            are specialist decisions taken at the bedside with information this page cannot see.
          </div>
          <div>
            <span className="font-medium text-slate-200">Every rate here is a cohort average.</span> The Child-Pugh
            survival figures are historical surgical cohorts from before beta-blockers, antibiotic prophylaxis, TIPS and
            transplantation. The MELD, ACLF and BISAP mortality figures come from waitlisted, referral or admission
            cohorts. They describe populations. They are not individual predictions, they do not transfer cleanly
            between eras or healthcare systems, and the sparsest cells (MELD above 40, BISAP 5, Child-Pugh class C,
            ACLF grade 1) are flagged in the tables themselves.
          </div>
          <div>
            <span className="font-medium text-slate-200">These are same-day instruments and they move.</span> ACLF in
            particular requires a same-day assessment and can change grade within hours. Child-Pugh moves with diuretic
            dose and lactulose adherence. A score carried forward from admission is not a current score.
          </div>
          <div>
            <span className="font-medium text-slate-200">No imaging is interpreted.</span> Liver stiffness is a number
            typed into a slider, not an elastography trace; interquartile-range-to-median ratio, success rate and
            reliability class are not collected, and a technically unreliable measurement would be scored here exactly
            like a good one. CAP is not collected, so steatosis is a toggle. Ultrasound, CT and MRI findings are absent.
          </div>
          <div>
            <span className="font-medium text-slate-200">There is no ammonia input, on purpose.</span> See the
            encephalopathy section. A venous ammonia level correlates poorly with the West-Haven grade and must never be
            used to monitor treatment. Adding it as an input would imply that it should be used that way.
          </div>
          <div>
            <span className="font-medium text-slate-200">Named omissions.</span> The Lille score is not implemented —
            its published coefficients could not be verified here, and faking coefficients for a score that decides
            whether to stop corticosteroids would be worse than naming the gap. The ALBI grade, Glasgow Alcoholic
            Hepatitis Score, ABIC and FIB-5 are named but not computed for the same class of reason. Hepatocellular
            carcinoma surveillance, BCLC staging, portal vein thrombosis anticoagulation, hepatopulmonary syndrome and
            hepatorenal syndrome diagnostic criteria are out of scope.
          </div>
        </div>
      </SectionCard>
    </PageShell>
  );
}