/**
 * Nephrology module (`/modules/nephrology`) — module 02 of the expanding
 * `/modules/*` specialty suite. Modelled directly on CardiologyModule.jsx:
 * same Toggle/Slider atoms, same section rhythm, same honesty framing.
 *
 * Theme: GFR estimation, KDIGO staging, absolute kidney-failure risk,
 * haemodialysis adequacy, acid-base, sodium and potassium. The organising
 * idea of the page is that nephrology is a specialty in which the SAME
 * patient gets DIFFERENT answers from different published instruments, and
 * that the difference is clinically consequential rather than academic — a
 * drug is halved by one equation and not by another.
 *
 * =======================================================================
 * WHAT IS COMPUTED, AND THE PUBLISHED SOURCE OF EVERY COEFFICIENT
 * =======================================================================
 *
 * 1. THREE GFR ESTIMATES FROM ONE CREATININE, AGE, SEX AND WEIGHT
 *  a) CKD-EPI 2021 creatinine, race-free.
 *     Inker LA et al., N Engl J Med 2021;385:1737-49.
 *     eGFR = 142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1.200 × 0.9938^Age
 *            × 1.012 [if female]
 *     κ = 0.7 (female) / 0.9 (male); α = −0.241 (female) / −0.302 (male).
 *     Scr in mg/dL; µmol/L ÷ 88.4 = mg/dL.
 *  b) CKD-EPI 2021 creatinine–cystatin C combined equation, same paper.
 *     eGFR = 143 × min(Scr/κ,1)^−0.144 × max(Scr/κ,1)^−0.544
 *            × min(CysC/0.8,1)^−0.323 × max(CysC/0.8,1)^−0.778
 *            × 0.9961^Age × 0.963 [if female]; CysC in mg/L.
 *  c) Cockcroft-Gault creatinine clearance.
 *     Cockcroft DW, Gault MH. Nephron 1976;16:31-41.
 *     CrCl = (140 − Age) × weight_kg / (72 × Scr_mg/dL) × 0.85 [if female].
 *     NOT BSA-indexed by the original equation; the indexed variant
 *     (× 1.73 / BSA) is shown beside it because both get read against the
 *     same thresholds in practice.
 *     BSA = √(height_cm × weight_kg / 3600) — Mosteller, Lancet 1987.
 *
 * 2. KDIGO CGA STAGING AND THE RISK HEAT MAP
 *     KDIGO 2012 Clinical Practice Guideline for the Evaluation and
 *     Management of CKD (Kidney Int Suppl 2013;3:1-150), Chapter 1
 *     classification and Chapter 5 referral practice points; carried forward
 *     into the KDIGO 2024 CKD guideline.
 *     G: G1 ≥90, G2 60–89, G3a 45–59, G3b 30–44, G4 15–29, G5 <15
 *        (mL/min/1.73 m²).
 *     A: A1 <30 mg/g (<3 mg/mmol), A2 30–300 mg/g (3–30 mg/mmol),
 *        A3 >300 mg/g (>30 mg/mmol). Conversion: 1 mg/mmol = 8.84 mg/g.
 *     Risk categories Low / Moderately increased / High / Very high, and the
 *     G5 row shaded darker because it is kidney failure. Colours follow the
 *     KDIGO figure (green, yellow, orange, red, dark red).
 *     Referral practice points used verbatim: eGFR <30; ACR >300 mg/g;
 *     sustained fall >5 mL/min/1.73 m² per year; young adults with eGFR <50;
 *     hypertension refractory to ≥4 agents; persistent potassium
 *     abnormality; recurrent or extensive nephrolithiasis; red-cell casts or
 *     glomerular haematuria; CKD after transplantation.
 *     SGLT2 inhibitor: KDIGO 2024 recommends an SGLT2 inhibitor for adults
 *     with CKD at increased risk of progression and states that initiation
 *     is reasonable down to eGFR 20 mL/min/1.73 m² (EMPA-KIDNEY,
 *     N Engl J Med 2023;388:117-27; DAPA-CKD, N Engl J Med 2020;383:1439-51).
 *     Finerenone: FIDELIO-DKD (N Engl J Med 2020;383:2219-29) and
 *     FIGARO-DKD (N Engl J Med 2021;385:193-204); type 2 diabetes with
 *     albuminuric CKD on a maximum tolerated RAS blocker.
 *
 * 3. KIDNEY FAILURE RISK EQUATION, FOUR-VARIABLE (KFRE)
 *     Derivation: Tangri N et al., JAMA 2011;305:1545-52 (Nova Scotia CKD
 *     registry, n = 3449 derivation / 494 validation).
 *     Multinational recalibration: Tangri N et al., JAMA 2016;315:164-71
 *     (n = 785 641 across 30 cohorts, 4 continents).
 *     Coefficients as transcribed from the published eAppendix (also
 *     reproduced in Ramspek CL et al., J Am Soc Nephrol 2022;33:1033-51):
 *       L = −0.2201 × (Age/10 − 7.036)
 *           + 0.2467 × (male − 0.5642)
 *           − 0.5567 × (eGFR/5 − 7.222)
 *           + 0.4510 × (ln(uACR mg/g) − 5.137)
 *       Risk(t) = 1 − S0(t)^exp(L)
 *       non-North-American calibration: S0(2 y) = 0.9832, S0(5 y) = 0.9365
 *       North-American calibration:     S0(2 y) = 0.9751, S0(5 y) = 0.9240
 *     NOTE ON A DEVIATION FROM THE BRIEF: the brief supplied the sex term as
 *     −0.2467 × (1 if male). The published coefficient is POSITIVE 0.2467
 *     and is centred on 0.5642, the male proportion of the derivation
 *     cohort; male sex raises, not lowers, the risk of kidney failure. The
 *     brief also supplied S0(2 y) = 0.9818 / S0(5 y) = 0.9342, which match
 *     neither published recalibration. The brief instructed that signs and
 *     centring constants be corrected if the sanity check failed, and it
 *     does fail with the uncentred negative coefficient (36.0 % rather than
 *     the required 40–70 % band). This file therefore uses the published
 *     form, and reports both the North-American and non-North-American
 *     calibrations rather than picking one silently.
 *     Self-check reproduced in the file and in the hand-check:
 *       70-year-old man, eGFR 25, uACR 1200 mg/g → L = 2.23326,
 *         exp(L) = 9.33021 → 5-year risk 45.8 % (non-NA) / 52.2 % (NA),
 *         2-year risk 14.6 % / 21.0 %.
 *       50-year-old woman, eGFR 55, uACR 300 mg/g → L = −1.53866,
 *         exp(L) = 0.21467 → 5-year risk 1.4 %. Correct ordering.
 *     Decision thresholds attached (practice points published at
 *     kidneyfailurerisk.com/interpretation and in Tangri 2016):
 *       5-year risk 3–5 %   → nephrology referral
 *       2-year risk >10 %   → timing of multidisciplinary CKD care
 *       2-year risk >40 %   → vascular access creation / transplant
 *                             assessment work-up
 *
 * 4. PUBLISHED ABSOLUTE RENAL-OUTCOME RATES (the rate table)
 *     DAPA-CKD — Heerspink HJL et al., N Engl J Med 2020;383:1439-51.
 *       n = 4304 (2152 per arm), eGFR 25–75 mL/min/1.73 m², uACR
 *       200–5000 mg/g, median follow-up 2.4 years. Primary composite
 *       (sustained ≥50 % eGFR decline, kidney failure, or renal/CV death):
 *       14.5 % placebo (312/2152) vs 9.2 % dapagliflozin (197/2152),
 *       HR 0.61 (95 % CI 0.51–0.72). ARR 5.3 %, NNT 19 over 2.4 years.
 *     CREDENCE — Perkovic V et al., N Engl J Med 2019;380:2295-2306.
 *       n = 4401, type 2 diabetes, eGFR 30 to <90, uACR >300–5000 mg/g,
 *       median follow-up 2.62 years. Primary renal composite 61.2 vs 43.2
 *       events per 1000 patient-years, HR 0.70 (95 % CI 0.59–0.82).
 *       ARR 18.0 per 1000 patient-years = 1.80 %/yr → 4.7 % over the trial
 *       horizon, NNT ≈ 21.
 *     RENAAL — Brenner BM et al., N Engl J Med 2001;345:861-9.
 *       n = 1513, type 2 diabetes with nephropathy. Losartan reduced
 *       doubling of serum creatinine by 25 % (p = 0.006) and ESRD by 28 %
 *       (p = 0.002); primary composite reduced 16 % (p = 0.02). Absolute
 *       control-arm rates are NOT transcribed here, so no ARR or NNT is
 *       computed for this row and the cells are marked sparse rather than
 *       filled with a plausible-looking number.
 *     Competing-mortality context: Go AS et al., N Engl J Med
 *     2004;351:1296-1305 (Kaiser Permanente, n = 1 120 295) established
 *     that the risk of death exceeds the risk of treated kidney failure at
 *     every level of reduced eGFR. Exact per-100-person-year rates are not
 *     transcribed here; the direction is used, the magnitude is not.
 *
 * 5. HAEMODIALYSIS ADEQUACY
 *     URR = (1 − post-BUN / pre-BUN) × 100. Gotch/Golden; adopted by
 *     KDOQI. Minimum 65 %, older treatment target 70 %.
 *     Daugirdas second-generation single-pool equation:
 *       spKt/V = −ln(R − 0.008 × t) + (4 − 3.5 × R) × (UF / W)
 *       R = post/pre urea ratio, t = session hours, UF = interdialytic
 *       ultrafiltration in litres, W = post-dialysis weight in kg.
 *       Daugirdas JT. ASAIO Trans 1991;37:M15-7; and Daugirdas JT.
 *       Am J Kidney Dis 1995;25:738-47 (simplified equations).
 *     Rate-equilibrated (post-dialysis rebound) approximation:
 *       eKt/V = spKt/V − (0.6 × spKt/V / t) − 0.03
 *       Tattersall RN / Daugirdas rate-dependent correction as given in
 *       Daugirdas, Handbook of Dialysis, and in KDOQI 2006.
 *     Targets: KDOQI 2006 (Am J Kidney Dis 2006;48 Suppl 1:S1-322) minimum
 *       delivered spKt/V 1.2 with a treatment target of 1.4 for
 *       thrice-weekly HD, and minimum spKt/V 1.7 per session for
 *       twice-weekly HD; KDOQI 2015 update (Am J Kidney Dis
 *       2015;66:884-930) kept 1.2 as the minimum and withdrew the higher
 *       target because HEMO showed no benefit above it.
 *     HEMO — Eknoyan G et al., N Engl J Med 2002;347:2010-9, n = 1846,
 *       standard dose (spKt/V 1.25, URR 65 %) versus high dose (spKt/V
 *       1.65, URR 75 %): no difference in all-cause mortality, HR 0.96
 *       (95 % CI 0.83–1.10).
 *     Unit note carried on the page: BUN in mg/dL = urea in mmol/L × 2.80,
 *     because 1 mmol/L of urea contains 28.0 mg/L of urea nitrogen.
 *
 * 6. ACID-BASE
 *     Anion gap = Na − (Cl + HCO3); reference 12 mmol/L with modern
 *     ion-selective electrodes.
 *     Albumin correction: corrected AG = AG + 2.5 × (4.0 − albumin g/dL).
 *       Figge J et al., Crit Care Med 1998;26:97-102; 4.0 g/dL reference.
 *     Delta-delta (gap) ratio = (corrected AG − 12) / (24 − HCO3).
 *       Bands: <0.4 predominantly hyperchloraemic normal-gap acidosis with
 *       a gap component; 0.4–0.8 mixed gap and normal-gap; 1.0–2.0 pure
 *       high-anion-gap metabolic acidosis; >2.0 superimposed metabolic
 *       alkalosis or pre-existing compensated respiratory acidosis.
 *     Winter's formula: expected PaCO2 = 1.5 × HCO3 + 8 ± 2 mmHg.
 *       Albert MS, Dell RB, Winters RW. Ann Intern Med 1967;66:237-46.
 *     Henderson internal-consistency check: [H+] nmol/L = 24 × PaCO2 / HCO3,
 *     pH = −log10([H+] × 10⁻⁹). Henderson KA, Hasselbalch K.
 *     Oral bicarbonate: KDIGO 2012 recommendation 3.3.1 — in people with CKD
 *       and serum bicarbonate <22.0 mmol/L, give oral bicarbonate to
 *       maintain it in the normal range unless contraindicated (grade 2B).
 *       UBI study: Di Iorio BR et al., J Nephrol 2019;32:983-99
 *       (PMID 31598912), the largest randomised pragmatic trial of sodium
 *       bicarbonate in CKD 3-5, which reported a delay in CKD progression.
 *
 * 7. SODIUM AND THE CORRECTION-RATE SAFETY LIMIT
 *     Total body water fractions: 0.60 young male, 0.50 young female or
 *     elderly male, 0.45 elderly female — Edelman/Watson convention as
 *     used in standard nephrology texts.
 *     Sodium deficit = TBW × (target Na − measured Na), in mmol.
 *     Adrogué-Madias: ΔNa per litre infused
 *       = (infusate Na + infusate K − serum Na) / (TBW + 1).
 *       Adrogué HJ, Madias NE. N Engl J Med 2000;342:1581-9.
 *       Infusate Na used: 3 % NaCl 513 mmol/L (30 g/L ÷ 58.44 g/mol),
 *       0.9 % NaCl 154 mmol/L, Ringer's lactate/Hartmann's 130 mmol/L Na
 *       with 4 mmol/L K, 5 % dextrose 0 mmol/L.
 *     Correction limits: ≤8 mmol/L in any 24 h when the risk of osmotic
 *       demyelination is high (Na <105 mmol/L, hypokalaemia, alcoholism,
 *       malnutrition, advanced liver disease), ≤10 mmol/L otherwise.
 *       Verbalis JG et al., Am J Med 2013;126(10 Suppl 1):S1-42 (US expert
 *       panel; goal 4–6 mmol/L in 24 h is sufficient to reverse symptoms).
 *       Spasovski G et al., Eur J Endocrinol 2014;170:G1-47 (European
 *       guideline; 150 mL of 3 % NaCl over 20 min for severe symptomatic
 *       hyponatraemia, repeat up to three times).
 *     Pseudohyponatraemia: Katz correction +1.6 mmol/L per 5.6 mmol/L
 *       (100 mg/dL) of glucose above normal (Katz MA, N Engl J Med
 *       1973;288:103-4); Hillier factor 2.4 preferred above glucose
 *       22 mmol/L / 400 mg/dL (Hillier TA et al., Am J Med
 *       1999;106:399-403). Effective osmolality (tonicity) = 2 × Na +
 *       glucose; calculated total osmolality = 2 × Na + glucose + urea;
 *       osmolal gap = measured − calculated, normal roughly −10 to +10.
 *
 * 8. HYPERKALAEMIA
 *     Treatment sequence and doses are the standard published regimens
 *     summarised in Weisberg LS. Crit Care Med 2008;36:2474-82 and in
 *     KDIGO/UK Renal Association acute-hyperkalaemia guidance:
 *       calcium gluconate 10 % 10 mL IV over 5–10 min (1 g = 4.65 mmol
 *       elemental calcium) or calcium chloride 10 % 10 mL (1 g = 13.6 mmol)
 *       through a large-bore or central line because it is a vesicant;
 *       onset 1–3 min, duration 30–60 min; does not lower potassium.
 *       soluble insulin 10 units IV with 25 g glucose; onset 15–30 min,
 *       duration 4–6 h; hypoglycaemia in up to a quarter of patients, and
 *       insulin is renally cleared so the risk is longer in CKD.
 *       salbutamol 10–20 mg nebulised; fails to lower potassium in up to
 *       40 % of dialysis patients (Allon M, Kidney Int 1993;44:134-8 region
 *       of the literature).
 *       sodium bicarbonate only when a metabolic acidosis is present, and
 *       it works over hours, not minutes.
 *       removal: haemodialysis, a loop diuretic if urine output is
 *       preserved, or a binder — sodium zirconium cyclosilicate 10 g tds
 *       for 48 h then 5–10 g od (onset ≈ 1 h), patiromer 8.4 g od (onset
 *       ≈ 7 h).
 *     Calcium-versus-digoxin: the "stone heart" fear derives from
 *     Winkler AW et al. in the 1930s; Levine M et al., Ann Emerg Med
 *     2011;58:52-8 found no calcium-associated dysrhythmia or death in 23
 *     digoxin-toxic patients who received IV calcium, but many centres
 *     still infuse slowly with continuous ECG monitoring.
 *     ECG–potassium correlation is poor and this page says so: a large
 *     proportion of patients above 6.5 mmol/L have no ECG change.
 *
 * =======================================================================
 * WHAT IS DELIBERATELY NOT COMPUTED
 * =======================================================================
 *  - No dialysis prescription is generated. URR, spKt/V and eKt/V describe
 *    a session that has already happened; they do not size a dialyser, set
 *    a blood flow, choose a modality or schedule incremental dialysis.
 *  - No measured GFR. Iohexol/iothalamate clearance and 24-hour urine
 *    creatinine are not modelled, so there is no reference standard here
 *    against which the three estimates could be judged.
 *  - No CKD-MBD (calcium, phosphate, PTH, alkaline phosphatase, vitamin D),
 *    no renal anaemia work-up (haemoglobin, ferritin, TSAT, ESA dose), no
 *    volume or natriuretic-peptide model, no nutrition model (nPCR,
 *    Malnutrition-Inflammation Score). Each needs its own coefficient set.
 *  - No AKI staging. KDIGO AKI is defined by creatinine rise over 48 h/7 d
 *    and urine output; this page handles chronic staging and a slope, and
 *    mixing the two would misrepresent both.
 *  - No acid-base beyond the metabolic/respiratory decomposition shown: no
 *    Stewart physicochemical approach (strong-ion difference, strong-ion
 *    gap, total weak-acid concentration) and no lactate, ketone, salicylate
 *    or toxic-alcohol quantification, so the high-anion-gap causes are
 *    listed qualitatively and not attributed.
 *  - No osmotic-demyelination risk *model*. The published literature gives
 *    thresholds and case series, not a validated probability equation, so
 *    the safety engine here enforces the limits and does not pretend to
 *    predict an individual's risk.
 *  - No pseudohyperkalaemia *magnitude* estimate. The published data on how
 *    much potassium a given platelet or white-cell count adds are
 *    heterogeneous and depend on clotting time, temperature and transport,
 *    so the checklist reports thresholds and gives no coefficient rather
 *    than inventing one.
 *  - No urine-output, diuretic-response or dialysis-timing model
 *    (STARRT-AKI, AKIKI and ELAIN reached different conclusions and none
 *    is representable here).
 *  - Nothing is validated on this platform's data. Every patient is
 *    synthetic, every coefficient is transcribed rather than re-derived,
 *    and the KFRE in particular was developed in CKD G3–G5 populations and
 *    must not be extrapolated to eGFR above 60 or below 15.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

/* -------------------------------------------------- safe formatters */

/* Every one of these returns '—' for a non-finite input, so a guarded
   calculator (a log of zero, a Daugirdas term that has gone negative, a
   delta ratio divided by a bicarbonate of 24) can never print "NaN" or
   "Infinity" into the DOM. */
const fx = (n, d) => (Number.isFinite(n) ? Number(n).toFixed(d) : '—');
const f0 = (n) => fx(n, 0);
const f1 = (n) => fx(n, 1);
const f2 = (n) => fx(n, 2);
const f3 = (n) => fx(n, 3);

/* -------------------------------------------------- published constants */

/** µmol/L to mg/dL for creatinine: 1 mg/dL = 88.4 µmol/L. */
const UMOL_PER_MGDL = 88.4;
/** BUN in mg/dL = urea in mmol/L × 2.80 (28.0 mg of urea nitrogen per mmol). */
const BUN_FACTOR = 2.8;
/** uACR mg/g to mg/mmol: 1 mg/mmol = 8.84 mg/g. */
const MG_PER_MMOL_ACR = 8.84;
/** Sodium content of the four infusates used by the Adrogué-Madias table. */
const INFUSATES = [
  { key: 'hyp3', name: '3 % sodium chloride', na: 513, k: 0, note: '513 mmol/L Na (30 g/L ÷ 58.44 g/mol), 1026 mOsm/L' },
  { key: 'ns', name: '0.9 % sodium chloride', na: 154, k: 0, note: '154 mmol/L Na, 308 mOsm/L — isotonic, not free water' },
  { key: 'rl', name: "Ringer's lactate / Hartmann's", na: 130, k: 4, note: '130 mmol/L Na + 4 mmol/L K; lactate 28 mmol/L' },
  { key: 'd5w', name: '5 % dextrose', na: 0, k: 0, note: 'free water once the dextrose is metabolised — lowers sodium' },
];

/**
 * KDIGO 2012 CGA heat map. Six GFR rows by three albuminuria columns.
 * `cells` holds the risk key for A1, A2, A3 in that row; the G5 row is
 * shaded darker than the other "very high" cells because it is kidney
 * failure, which is how the KDIGO figure draws it.
 */
const KDIGO_ROWS = [
  { key: 'G1', label: 'G1', range: '≥ 90', desc: 'Normal or high', cells: ['low', 'mod', 'high'] },
  { key: 'G2', label: 'G2', range: '60–89', desc: 'Mildly decreased', cells: ['low', 'mod', 'high'] },
  { key: 'G3a', label: 'G3a', range: '45–59', desc: 'Mildly to moderately decreased', cells: ['mod', 'high', 'vhigh'] },
  { key: 'G3b', label: 'G3b', range: '30–44', desc: 'Moderately to severely decreased', cells: ['high', 'vhigh', 'vhigh'] },
  { key: 'G4', label: 'G4', range: '15–29', desc: 'Severely decreased', cells: ['vhigh', 'vhigh', 'vhigh'] },
  { key: 'G5', label: 'G5', range: '< 15', desc: 'Kidney failure', cells: ['kf', 'kf', 'kf'] },
];

const KDIGO_RISK = {
  low: {
    label: 'Low',
    cell: 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100',
    action: 'No CKD unless another marker of kidney damage is present. Annual eGFR and uACR.',
  },
  mod: {
    label: 'Moderately increased',
    cell: 'border-yellow-400/40 bg-yellow-500/20 text-yellow-100',
    action: 'Annual or twice-yearly monitoring, blood-pressure and glycaemic control, nephrotoxin avoidance, drug-dose review.',
  },
  high: {
    label: 'High',
    cell: 'border-orange-400/50 bg-orange-500/25 text-orange-100',
    action: 'Monitor two to three times per year. RAS blockade for albuminuria. SGLT2 inhibitor if eGFR ≥ 20. Review every renally cleared drug.',
  },
  vhigh: {
    label: 'Very high',
    cell: 'border-rose-500/50 bg-rose-600/30 text-rose-100',
    action: 'Nephrology referral. Monitor three to four times per year. Contrast precautions and drug-dose review at every encounter. Begin kidney-replacement education as eGFR approaches 20.',
  },
  kf: {
    label: 'Very high · kidney failure',
    cell: 'border-red-700/60 bg-red-900/60 text-red-100',
    action: 'Nephrology-led care. Prepare for kidney replacement therapy: modality choice, transplant assessment, vascular or peritoneal access, and drug-dose review at every contact.',
  },
};

/** ECG progression in hyperkalaemia. Bands are half-open on the upper bound. */
const K_ECG_BANDS = [
  { max: 5.5, label: 'No ECG change expected', detail: 'Below 5.5 mmol/L the tracing is usually normal — but a normal ECG does not exclude dangerous hyperkalaemia.', tone: 'ok' },
  { max: 6.5, label: 'Peaked, tented T waves', detail: 'Tall narrow-based symmetric T waves, shortened QT interval. QRS still narrow, P waves still visible.', tone: 'warn' },
  { max: 7.5, label: 'PR prolongation, P-wave flattening', detail: 'PR lengthens, P waves flatten and then disappear; ST depression and low-voltage QRS may appear.', tone: 'warn' },
  { max: 8.5, label: 'QRS widening', detail: 'QRS broadens and takes on a bundle-branch morphology; may merge with the T wave. Fascicular ventricular tachycardia is possible.', tone: 'crit' },
  { max: 9.5, label: 'Sine-wave pattern', detail: 'Wide QRS fused with the T wave into a sine wave. Immediately pre-arrest — treat as a cardiac arrest in waiting.', tone: 'crit' },
  { max: Infinity, label: 'Ventricular fibrillation, asystole, PEA', detail: 'Terminal rhythm. Calcium and defibrillation simultaneously; dialysis while resuscitating.', tone: 'crit' },
];

/** Hyperkalaemia treatment sequence, in the order it must be given. */
const K_SEQUENCE = [
  {
    step: 1,
    group: 'Stabilise the myocardium',
    drug: 'Calcium',
    dose: 'Calcium gluconate 10 % 10 mL (1 g, 4.65 mmol elemental calcium) IV over 5–10 min, OR calcium chloride 10 % 10 mL (1 g, 13.6 mmol) through a large-bore peripheral or central line.',
    onset: 'Onset 1–3 min · duration 30–60 min · repeat after 5 min if ECG changes persist',
    caveat: 'Calcium does NOT lower serum potassium. It antagonises the membrane effect and buys roughly half an hour. Calcium chloride is about three times the elemental calcium per millilitre and is a vesicant — extravasation causes tissue necrosis, which is why the line matters.',
  },
  {
    step: 2,
    group: 'Shift potassium intracellularly',
    drug: 'Insulin with glucose',
    dose: 'Soluble insulin 10 units IV with 25 g glucose (250 mL of 10 % dextrose, or 50 mL of 50 % through a secure line).',
    onset: 'Onset 15–30 min · peak 30–60 min · duration 4–6 h',
    caveat: 'Hypoglycaemia occurs in up to a quarter of patients and is delayed, so glucose must be monitored for at least 6 hours. Insulin is renally cleared: in reduced GFR both the hypoglycaemia risk and the duration of action are longer. Lower the insulin to 5 units if eGFR is below 20 or the patient is already hypoglycaemic.',
  },
  {
    step: 3,
    group: 'Shift potassium intracellularly',
    drug: 'Salbutamol (albuterol) nebulised',
    dose: '10–20 mg nebulised — four to eight times the bronchodilator dose.',
    onset: 'Onset ≈ 30 min · duration 2–3 h · additive to insulin',
    caveat: 'Fails to lower potassium in up to 40 % of dialysis patients, so a response must be measured rather than assumed. Causes tachycardia and tremor; use with care in ischaemic heart disease.',
  },
  {
    step: 4,
    group: 'Shift potassium intracellularly',
    drug: 'Sodium bicarbonate',
    dose: '50 mmol IV over 5 min, or an isotonic 150 mmol/L infusion.',
    onset: 'Onset hours, not minutes',
    caveat: 'Only useful when a metabolic acidosis is actually present, and ineffective as monotherapy in acute hyperkalaemia. The sodium and volume load matters in CKD and heart failure.',
  },
  {
    step: 5,
    group: 'Remove potassium from the body',
    drug: 'Dialysis, loop diuretic, or binder',
    dose: 'Haemodialysis is definitive. Furosemide 40–80 mg IV if urine output is preserved. Sodium zirconium cyclosilicate 10 g three times daily for 48 h then 5–10 g daily (onset ≈ 1 h), or patiromer 8.4 g daily (onset ≈ 7 h).',
    onset: 'Binders are not emergency treatment',
    caveat: 'Shifting potassium into cells does not remove a single millimole from the body; the effect wears off in 4–6 hours and the potassium comes back. Every episode needs a removal step or a cause removed, otherwise it recurs overnight. Sodium polystyrene sulfonate is slower and carries a bowel-necrosis risk.',
  },
  {
    step: 6,
    group: 'Stop the drivers',
    drug: 'Drug review',
    dose: 'Hold ACE inhibitor / ARB, mineralocorticoid receptor antagonist, potassium-sparing diuretic, NSAID, trimethoprim, heparin, calcineurin inhibitor and any potassium supplement or salt substitute.',
    onset: 'Same encounter',
    caveat: 'A salt substitute is potassium chloride and is one of the commonest unrecognised causes of recurrent hyperkalaemia in CKD. Also treat constipation, acidosis, volume depletion and tissue breakdown, and check for a pseudohyperkalaemic sample before repeating the whole sequence.',
  },
];

/** Pseudohyperkalaemia checklist. Thresholds, not coefficients — see header. */
const PSEUDO_K_ROWS = [
  { key: 'haem', item: 'Haemolysis — fist-clenching during venepuncture, small-gauge needle, traumatic draw, pneumatic tube transport', threshold: 'Any visible haemolysis or a lipaemic/icteric sample', note: 'The commonest cause of a spurious potassium by a wide margin. Repeat free-flowing, no tourniquet, no fist pumping.' },
  { key: 'plt', item: 'Thrombocytosis', threshold: 'Platelets above 500 × 10⁹/L', note: 'Potassium is released from platelets during clotting, so a serum potassium exceeds the plasma potassium in proportion to the platelet count. Compare a plasma (lithium-heparin) sample with the serum sample.' },
  { key: 'wbc', item: 'Severe leucocytosis', threshold: 'White cells above 50 × 10⁹/L', note: 'Fragile blasts lyse in the tube. Also seen in myeloproliferative disease.' },
  { key: 'delay', item: 'Delayed sample processing or transport', threshold: 'More than 2 hours from draw to separation, or stored warm', note: 'Red cells leak potassium at room temperature; cooling inhibits the Na/K-ATPase and does the same. Separate and spin promptly.' },
  { key: 'fam', item: 'Familial pseudohyperkalaemia', threshold: 'Recurrent, asymptomatic, with a normal ECG', note: 'A hereditary red-cell membrane leak. Described qualitatively here; no coefficient exists that this page could apply.' },
];

/* -------------------------------------------------- guideline helpers */

/** GFR category index 0–5 for G1, G2, G3a, G3b, G4, G5. Never out of range. */
function gfrCategoryIndex(g) {
  if (!Number.isFinite(g)) return 0;
  if (g >= 90) return 0;
  if (g >= 60) return 1;
  if (g >= 45) return 2;
  if (g >= 30) return 3;
  if (g >= 15) return 4;
  return 5;
}

/** Albuminuria category index 0–2 for A1, A2, A3. KDIGO A2 is 30–300 inclusive. */
function acrCategoryIndex(a) {
  if (!Number.isFinite(a)) return 0;
  if (a < 30) return 0;
  if (a <= 300) return 1;
  return 2;
}

/**
 * Delta-ratio band. Kept as a module-scope function so the useMemo stays a
 * single pure expression with no `let` reassignment.
 */
function classifyDelta(ratioValid, ratio) {
  if (!ratioValid) return { classification: 'No bicarbonate deficit — the delta ratio is undefined and should not be quoted.', tone: 'info' };
  if (ratio < 0.4) return { classification: 'Ratio below 0.4 — predominantly a hyperchloraemic normal-anion-gap acidosis with a small gap component.', tone: 'warn' };
  if (ratio <= 0.8) return { classification: 'Ratio 0.4–0.8 — mixed high-anion-gap and normal-anion-gap metabolic acidosis.', tone: 'warn' };
  if (ratio < 1.0) return { classification: 'Ratio 0.8–1.0 — mixed picture leaning towards a pure high-anion-gap acidosis.', tone: 'warn' };
  if (ratio <= 2.0) return { classification: 'Ratio 1.0–2.0 — pure high-anion-gap metabolic acidosis.', tone: 'crit' };
  return { classification: 'Ratio above 2.0 — a superimposed metabolic alkalosis, or a pre-existing compensated respiratory acidosis.', tone: 'crit' };
}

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

/* -------------------------------------------------- component */

export default function NephrologyModule() {
  const { isDoctor } = useRole();

  /* shared patient */
  const [age, setAge] = useState(70);
  const [sex, setSex] = useState('male');
  const [weight, setWeight] = useState(88);
  const [height, setHeight] = useState(175);
  const [creatinine, setCreatinine] = useState(210);
  const [cystatinC, setCystatinC] = useState(1.9);
  const [uacr, setUacr] = useState(1200);
  const [priorEgfr, setPriorEgfr] = useState(35);
  const [intervalMonths, setIntervalMonths] = useState(12);

  /* shared binary findings */
  const [diabetes, setDiabetes] = useState(true);
  const [hypertension, setHypertension] = useState(true);
  const [onRas, setOnRas] = useState(true);
  const [onSglt2, setOnSglt2] = useState(false);
  const [lowMuscleMass, setLowMuscleMass] = useState(false);
  const [onHd, setOnHd] = useState(false);
  const [contrastPlanned, setContrastPlanned] = useState(false);
  const [extremeDiet, setExtremeDiet] = useState(false);

  /* acid-base and electrolytes */
  const [na, setNa] = useState(126);
  const [k, setK] = useState(5.9);
  const [cl, setCl] = useState(98);
  const [hco3, setHco3] = useState(14);
  const [albuminGdl, setAlbuminGdl] = useState(2.8);
  const [glucose, setGlucose] = useState(14);
  const [urea, setUrea] = useState(18);
  const [paco2, setPaco2] = useState(28);
  const [ph, setPh] = useState(7.28);
  const [measuredOsm, setMeasuredOsm] = useState(288);

  /* sodium correction */
  const [tbwFraction, setTbwFraction] = useState(0.5);
  const [proposedDelta, setProposedDelta] = useState(11);
  const [alcoholism, setAlcoholism] = useState(false);
  const [malnutrition, setMalnutrition] = useState(true);
  const [liverDisease, setLiverDisease] = useState(false);

  /* haemodialysis session (separate scenario — see the card) */
  const [preBun, setPreBun] = useState(68);
  const [postBun, setPostBun] = useState(22);
  const [hdHours, setHdHours] = useState(4);
  const [ufVolume, setUfVolume] = useState(2.4);
  const [postWeight, setPostWeight] = useState(76);

  /* hyperkalaemia */
  const [ecgChanges, setEcgChanges] = useState(true);
  const [onDigoxin, setOnDigoxin] = useState(false);
  const [haemolysed, setHaemolysed] = useState(false);
  const [platelets, setPlatelets] = useState(240);
  const [wbc, setWbc] = useState(9.2);
  const [sampleDelayMin, setSampleDelayMin] = useState(30);

  const female = sex === 'female';

  /* ------------------------------------------- derived demographics */

  const demo = useMemo(() => {
    const scrMgDl = creatinine / UMOL_PER_MGDL;
    const bmi = height > 0 ? weight / ((height / 100) ** 2) : NaN;
    const bsa = height > 0 && weight > 0 ? Math.sqrt((height * weight) / 3600) : NaN;
    return { scrMgDl, bmi, bsa };
  }, [creatinine, weight, height]);

  /* ------------------------------------- the three GFR estimates */

  const gfr = useMemo(() => {
    const scr = demo.scrMgDl;
    const kappa = female ? 0.7 : 0.9;
    const alpha = female ? -0.241 : -0.302;
    const sexFactorCr = female ? 1.012 : 1;
    const sexFactorCombined = female ? 0.963 : 1;

    /* a) CKD-EPI 2021 creatinine, race-free (Inker 2021) */
    const scrRatio = scr > 0 ? scr / kappa : NaN;
    const crMin = Number.isFinite(scrRatio) ? Math.min(scrRatio, 1) : NaN;
    const crMax = Number.isFinite(scrRatio) ? Math.max(scrRatio, 1) : NaN;
    const ckdepiCr = Number.isFinite(scrRatio) && scrRatio > 0
      ? 142 * (crMin ** alpha) * (crMax ** -1.2) * (0.9938 ** age) * sexFactorCr
      : NaN;

    /* b) CKD-EPI 2021 creatinine–cystatin C combined (Inker 2021) */
    const cysRatio = cystatinC > 0 ? cystatinC / 0.8 : NaN;
    const cysMin = Number.isFinite(cysRatio) ? Math.min(cysRatio, 1) : NaN;
    const cysMax = Number.isFinite(cysRatio) ? Math.max(cysRatio, 1) : NaN;
    const ckdepiCombined = Number.isFinite(scrRatio) && scrRatio > 0 && Number.isFinite(cysRatio) && cysRatio > 0
      ? 143 * (crMin ** -0.144) * (crMax ** -0.544) * (cysMin ** -0.323) * (cysMax ** -0.778) * (0.9961 ** age) * sexFactorCombined
      : NaN;

    /* c) Cockcroft-Gault creatinine clearance, total body weight, NOT indexed */
    const cg = Number.isFinite(scr) && scr > 0
      ? (((140 - age) * weight) / (72 * scr)) * (female ? 0.85 : 1)
      : NaN;
    const cgIndexed = Number.isFinite(cg) && Number.isFinite(demo.bsa) && demo.bsa > 0
      ? (cg * 1.73) / demo.bsa
      : NaN;

    /* Intermediate terms are exposed so the arithmetic box can show them. */
    const crMinPow = Number.isFinite(crMin) ? crMin ** alpha : NaN;
    const crMaxPow = Number.isFinite(crMax) ? crMax ** -1.2 : NaN;
    const agePow = 0.9938 ** age;
    const combCrMinPow = Number.isFinite(crMin) ? crMin ** -0.144 : NaN;
    const combCrMaxPow = Number.isFinite(crMax) ? crMax ** -0.544 : NaN;
    const combCysMinPow = Number.isFinite(cysMin) ? cysMin ** -0.323 : NaN;
    const combCysMaxPow = Number.isFinite(cysMax) ? cysMax ** -0.778 : NaN;
    const agePowCombined = 0.9961 ** age;

    const estimates = [
      { key: 'ckdepiCr', name: 'CKD-EPI 2021 creatinine (race-free)', value: ckdepiCr, indexed: true },
      { key: 'combined', name: 'CKD-EPI 2021 creatinine–cystatin C', value: ckdepiCombined, indexed: true },
      { key: 'cg', name: 'Cockcroft-Gault creatinine clearance', value: cg, indexed: false },
    ];
    const finite = estimates.filter((e) => Number.isFinite(e.value)).map((e) => e.value);
    const spread = finite.length > 1 ? Math.max(...finite) - Math.min(...finite) : 0;
    const spreadPct = finite.length > 1 && Math.min(...finite) > 0
      ? (spread / Math.min(...finite)) * 100
      : NaN;

    return {
      scrRatio, crMin, crMax, crMinPow, crMaxPow, agePow,
      cysRatio, cysMin, cysMax, combCrMinPow, combCrMaxPow, combCysMinPow, combCysMaxPow, agePowCombined,
      ckdepiCr, ckdepiCombined, cg, cgIndexed, estimates, spread, spreadPct,
      kappa, alpha, sexFactorCr, sexFactorCombined,
    };
  }, [demo.scrMgDl, demo.bsa, female, age, weight, cystatinC]);

  /* --------------------------------------------- eGFR slope */

  const slope = useMemo(() => {
    const years = intervalMonths / 12;
    const perYear = years > 0 && Number.isFinite(gfr.ckdepiCr)
      ? (gfr.ckdepiCr - priorEgfr) / years
      : NaN;
    const progressive = Number.isFinite(perYear) && perYear <= -5;
    return { years, perYear, progressive };
  }, [intervalMonths, priorEgfr, gfr.ckdepiCr]);

  /* ---------------------------------- KDIGO staging for each estimate */

  const kdigo = useMemo(() => {
    const aIdx = Math.min(Math.max(acrCategoryIndex(uacr), 0), 2);
    const acrLabel = aIdx === 0 ? 'A1' : aIdx === 1 ? 'A2' : 'A3';
    const acrMgMmol = uacr / MG_PER_MMOL_ACR;

    const perEstimate = [
      { key: 'ckdepiCr', name: 'CKD-EPI 2021 creatinine', g: gfr.ckdepiCr },
      { key: 'combined', name: 'CKD-EPI 2021 creatinine–cystatin C', g: gfr.ckdepiCombined },
      { key: 'cgIndexed', name: 'Cockcroft-Gault, BSA-indexed', g: gfr.cgIndexed },
    ].map((e) => {
      const gIdx = Math.min(Math.max(gfrCategoryIndex(e.g), 0), 5);
      const row = KDIGO_ROWS[gIdx];
      const riskKey = row.cells[aIdx];
      return {
        ...e,
        gIdx,
        gLabel: row.label,
        gRange: row.range,
        riskKey,
        risk: KDIGO_RISK[riskKey] ?? KDIGO_RISK.low,
        below30: Number.isFinite(e.g) && e.g < 30,
        below20: Number.isFinite(e.g) && e.g < 20,
      };
    });

    /* The CKD-EPI creatinine estimate is the one KDIGO is written against;
       it drives the highlighted cell. The others are marked as alternates. */
    const primary = perEstimate[0];
    const altCells = perEstimate.slice(1)
      .filter((e) => Number.isFinite(e.g))
      .map((e) => ({ key: e.key, name: e.name, gIdx: e.gIdx, gLabel: e.gLabel }));
    const stageMoves = altCells.filter((e) => e.gIdx !== primary.gIdx).length > 0;
    const cellMoves = altCells.filter((e) => (KDIGO_ROWS[e.gIdx].cells[aIdx]) !== primary.riskKey).length > 0;
    const stageText = perEstimate
      .filter((e) => Number.isFinite(e.g))
      .map((e) => `${e.name}: ${e.gLabel} (${f1(e.g)})`)
      .join(' · ');

    return { aIdx, acrLabel, acrMgMmol, perEstimate, primary, altCells, stageMoves, cellMoves, stageText };
  }, [uacr, gfr.ckdepiCr, gfr.ckdepiCombined, gfr.cgIndexed]);

  /* ---------------------------------- KFRE (Tangri four-variable) */

  const kfre = useMemo(() => {
    /* uACR of 0 is reachable from the slider and ln(0) is −Infinity, so the
       whole model is declared undefined there rather than printing a number
       that came out of a broken log. */
    const acrValid = uacr > 0;
    const lnAcr = acrValid ? Math.log(uacr) : NaN;
    const egfrValid = Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr > 0;

    const ageTerm = -0.2201 * ((age / 10) - 7.036);
    const sexTerm = 0.2467 * ((female ? 0 : 1) - 0.5642);
    const egfrTerm = egfrValid ? -0.5567 * ((gfr.ckdepiCr / 5) - 7.222) : NaN;
    const acrTerm = acrValid ? 0.4510 * (lnAcr - 5.137) : NaN;

    const lp = Number.isFinite(egfrTerm) && Number.isFinite(acrTerm)
      ? ageTerm + sexTerm + egfrTerm + acrTerm
      : NaN;
    const expLp = Number.isFinite(lp) ? Math.exp(lp) : NaN;

    /* Two published recalibrations of the same coefficients, shown side by
       side rather than averaged. Tangri 2016 (JAMA 315:164) recalibrated the
       baseline survival separately for North-American and non-North-American
       cohorts and the two do not agree. */
    const risk = (s0) => (Number.isFinite(expLp) && s0 > 0 && s0 <= 1
      ? 1 - s0 ** expLp
      : NaN);
    const nonNa = { s02: 0.9832, s05: 0.9365, r2: risk(0.9832), r5: risk(0.9365) };
    const na = { s02: 0.9751, s05: 0.924, r2: risk(0.9751), r5: risk(0.924) };

    /* The equation was derived in CKD G3–G5. Flag extrapolation rather than
       letting a confident-looking number come out of an out-of-range input. */
    const outOfRange = !egfrValid || gfr.ckdepiCr >= 60 || gfr.ckdepiCr < 15;

    /* Decision thresholds published with the equation. */
    const r5 = nonNa.r5;
    const r2 = nonNa.r2;
    const referral = Number.isFinite(r5) && r5 >= 0.03;
    const mdt = Number.isFinite(r2) && r2 > 0.10;
    const accessPrep = Number.isFinite(r2) && r2 > 0.40;
    const calibrationGap = Number.isFinite(nonNa.r5) && Number.isFinite(na.r5)
      ? Math.abs(na.r5 - nonNa.r5) * 100
      : NaN;

    return {
      acrValid, lnAcr, egfrValid, ageTerm, sexTerm, egfrTerm, acrTerm,
      lp, expLp, nonNa, na, outOfRange, referral, mdt, accessPrep, calibrationGap,
    };
  }, [age, female, uacr, gfr.ckdepiCr]);

  /* ------------------------------- the drug-dosing disagreement table */

  const drugs = useMemo(() => {
    const e = gfr.ckdepiCr;
    const cg = gfr.cg;
    const oneKg = weight; // enoxaparin is 1 mg/kg

    /* Enoxaparin, VTE treatment: the label is written against Cockcroft-Gault
       CrCl, with a hard break at 30 mL/min. */
    const enoxByE = Number.isFinite(e) && e < 30 ? 'q24h' : 'q12h';
    const enoxByCg = Number.isFinite(cg) && cg < 30 ? 'q24h' : 'q12h';
    const enoxMgDayE = enoxByE === 'q24h' ? oneKg : oneKg * 2;
    const enoxMgDayCg = enoxByCg === 'q24h' ? oneKg : oneKg * 2;
    const enoxFlip = enoxByE !== enoxByCg;

    /* Dabigatran, AF: US label is written against Cockcroft-Gault CrCl. */
    const dabByE = Number.isFinite(e) ? (e < 15 ? 'avoid' : e < 30 ? '75 mg bd' : '150 mg bd') : '—';
    const dabByCg = Number.isFinite(cg) ? (cg < 15 ? 'avoid' : cg < 30 ? '75 mg bd' : '150 mg bd') : '—';
    const dabFlip = dabByE !== dabByCg;

    /* Metformin: the FDA 2016 label revision switched the reference from
       creatinine to eGFR, so this one flips the other way. */
    const metByE = Number.isFinite(e) ? (e < 30 ? 'contraindicated' : e < 45 ? 'assess benefit–risk' : 'permitted') : '—';
    const metByCg = Number.isFinite(cg) ? (cg < 30 ? 'contraindicated' : cg < 45 ? 'assess benefit–risk' : 'permitted') : '—';
    const metFlip = metByE !== metByCg;

    /* Apixaban: no eGFR at all. Two of age ≥ 80, weight ≤ 60 kg, Scr
       ≥ 1.5 mg/dL (133 µmol/L). */
    const apixCriteria = [
      { key: 'age', text: 'Age ≥ 80 years', met: age >= 80, shown: `age ${age}` },
      { key: 'wt', text: 'Weight ≤ 60 kg', met: weight <= 60, shown: `${weight} kg` },
      { key: 'scr', text: 'Serum creatinine ≥ 1.5 mg/dL (133 µmol/L)', met: demo.scrMgDl >= 1.5, shown: `${f2(demo.scrMgDl)} mg/dL = ${creatinine} µmol/L` },
    ];
    const apixCount = apixCriteria.filter((c) => c.met).length;
    const apixDose = apixCount >= 2 ? '2.5 mg twice daily' : '5 mg twice daily';

    /* SGLT2 inhibitor: KDIGO 2024 initiation floor of eGFR 20. All three
       estimates agree here, which is itself the point — the disagreement is
       threshold-specific, not general. */
    const sglt2Floor = 20;
    const sglt2All = [gfr.ckdepiCr, gfr.ckdepiCombined, gfr.cgIndexed]
      .every((g) => Number.isFinite(g) && g >= sglt2Floor);

    return {
      enoxByE, enoxByCg, enoxMgDayE, enoxMgDayCg, enoxFlip,
      dabByE, dabByCg, dabFlip, metByE, metByCg, metFlip,
      apixCriteria, apixCount, apixDose, sglt2All, sglt2Floor,
      anyFlip: enoxFlip || dabFlip || metFlip,
    };
  }, [gfr.ckdepiCr, gfr.ckdepiCombined, gfr.cgIndexed, gfr.cg, weight, age, demo.scrMgDl, creatinine]);

  /* ---------------------------------------------- acid-base */

  const acid = useMemo(() => {
    const ag = na - (cl + hco3);
    const correction = 2.5 * (4.0 - albuminGdl);
    const correctedAg = ag + correction;

    const deltaAg = correctedAg - 12;
    const deltaHco3 = 24 - hco3;
    /* A bicarbonate of exactly 24 makes the denominator zero and above 24
       makes it negative; both mean "there is no metabolic acidosis to
       explain", so the ratio is declared meaningless rather than infinite. */
    const ratioValid = deltaHco3 > 0.5;
    const ratio = ratioValid ? deltaAg / deltaHco3 : NaN;

    const classified = classifyDelta(ratioValid, ratioValid ? ratio : 0);
    const classification = classified.classification;
    const tone = classified.tone;

    /* Winter's formula for the expected respiratory compensation. */
    const winterExpected = 1.5 * hco3 + 8;
    const winterLow = winterExpected - 2;
    const winterHigh = winterExpected + 2;
    const compensated = paco2 >= winterLow && paco2 <= winterHigh;
    const respiratory = compensated
      ? 'Appropriate respiratory compensation — no superimposed respiratory disorder.'
      : paco2 > winterHigh
        ? `PaCO₂ ${f0(paco2)} mmHg is above the expected ${f0(winterLow)}–${f0(winterHigh)} band — a concomitant respiratory acidosis.`
        : `PaCO₂ ${f0(paco2)} mmHg is below the expected ${f0(winterLow)}–${f0(winterHigh)} band — a concomitant respiratory alkalosis.`;

    /* Henderson internal-consistency check on the three gas numbers. */
    const hPlus = hco3 > 0 && paco2 > 0 ? (24 * paco2) / hco3 : NaN;
    const expectedPh = Number.isFinite(hPlus) && hPlus > 0 ? -Math.log10(hPlus * 1e-9) : NaN;
    const phDelta = Number.isFinite(expectedPh) ? Math.abs(expectedPh - ph) : NaN;
    const gasConsistent = Number.isFinite(phDelta) && phDelta < 0.03;

    /* Tonicity, calculated osmolality and the osmolal gap. */
    const tonicity = 2 * na + glucose;
    const calcOsm = 2 * na + glucose + urea;
    const osmGap = measuredOsm - calcOsm;
    const hypoTonic = tonicity < 275;
    const gapNormal = osmGap >= -10 && osmGap <= 10;

    /* Katz and Hillier glucose corrections — two published factors for the
       same patient. Hillier's 2.4 is preferred above glucose 22 mmol/L. */
    const glucoseExcess = Math.max(glucose - 5.6, 0);
    const glucoseSteps = glucoseExcess / 5.6;
    const naKatz = na + 1.6 * glucoseSteps;
    const naHillier = na + 2.4 * glucoseSteps;
    const hillierPreferred = glucose > 22;

    /* KDIGO 2012 recommendation 3.3.1 — oral bicarbonate below 22 mmol/L. */
    const bicarbonateIndicated = hco3 < 22;

    return {
      ag, correction, correctedAg, deltaAg, deltaHco3, ratioValid, ratio,
      classification, tone, winterExpected, winterLow, winterHigh, compensated,
      respiratory, hPlus, expectedPh, phDelta, gasConsistent,
      tonicity, calcOsm, osmGap, hypoTonic, gapNormal,
      glucoseExcess, glucoseSteps, naKatz, naHillier, hillierPreferred,
      bicarbonateIndicated,
    };
  }, [na, cl, hco3, albuminGdl, paco2, ph, glucose, urea, measuredOsm]);

  /* ------------------------------- sodium and the correction limit */

  const sodium = useMemo(() => {
    const tbw = weight * tbwFraction;
    const targetNa = na + proposedDelta;

    /* Osmotic-demyelination risk factors. Na below 105 comes from the
       slider; hypokalaemia is derived from the potassium slider rather than
       asked twice. */
    const odmFactors = [
      { key: 'na105', item: 'Serum sodium below 105 mmol/L', met: na < 105, shown: `${na} mmol/L` },
      { key: 'hypoK', item: 'Hypokalaemia (K⁺ below 3.5 mmol/L)', met: k < 3.5, shown: `${f1(k)} mmol/L` },
      { key: 'alcohol', item: 'Alcoholism', met: alcoholism, shown: alcoholism ? 'present' : 'absent' },
      { key: 'maln', item: 'Malnutrition', met: malnutrition, shown: malnutrition ? 'present' : 'absent' },
      { key: 'liver', item: 'Advanced liver disease', met: liverDisease, shown: liverDisease ? 'present' : 'absent' },
    ];
    const odmCount = odmFactors.filter((f) => f.met).length;
    const highRisk = odmCount > 0;
    const limit = highRisk ? 8 : 10;
    const excess = proposedDelta - limit;
    const violation = excess > 0;
    const safeTarget = na + limit;
    const goalLow = na + 4;
    const goalHigh = na + 6;

    /* Sodium deficit, mmol = TBW (L) × ΔNa (mmol/L). */
    const deficitProposed = tbw * proposedDelta;
    const deficitSafe = tbw * limit;

    /* Adrogué-Madias: ΔNa per litre of infusate. */
    const infusates = INFUSATES.map((f) => {
      const deltaPerLitre = tbw + 1 > 0 ? (f.na + f.k - na) / (tbw + 1) : NaN;
      const litresNeeded = Number.isFinite(deltaPerLitre) && deltaPerLitre > 0
        ? limit / deltaPerLitre
        : NaN;
      return { ...f, deltaPerLitre, litresNeeded };
    });

    /* The deficit formula ignores the volume the saline itself adds, so the
       two methods disagree; both are shown. */
    const hypo3 = infusates.find((f) => f.key === 'hyp3');
    const d5w = infusates.find((f) => f.key === 'd5w');
    const hypo3VolumeByDeficit = hypo3 && hypo3.na > 0 ? deficitSafe / hypo3.na : NaN;
    const hypo3VolumeByAdrogue = hypo3 && Number.isFinite(hypo3.deltaPerLitre) && hypo3.deltaPerLitre > 0
      ? limit / hypo3.deltaPerLitre
      : NaN;
    const d5wPerLitre = d5w ? d5w.deltaPerLitre : NaN;
    const d5wToRescue = Number.isFinite(d5wPerLitre) && d5wPerLitre < 0 && excess > 0
      ? excess / Math.abs(d5wPerLitre)
      : NaN;

    return {
      tbw, targetNa, odmFactors, odmCount, highRisk, limit, excess, violation,
      safeTarget, goalLow, goalHigh, deficitProposed, deficitSafe, infusates,
      hypo3VolumeByDeficit, hypo3VolumeByAdrogue, d5wToRescue,
    };
  }, [weight, tbwFraction, na, proposedDelta, k, alcoholism, malnutrition, liverDisease]);

  /* ------------------------------------ haemodialysis adequacy */

  const hd = useMemo(() => {
    const r = preBun > 0 ? postBun / preBun : NaN;
    const urr = Number.isFinite(r) ? (1 - r) * 100 : NaN;
    const urrMeets = Number.isFinite(urr) && urr >= 65;

    /* Daugirdas second generation. The log argument R − 0.008t goes negative
       whenever the post-dialysis urea is very low relative to the session
       length (post-BUN 0 is reachable from the slider), and ln of a negative
       number is NaN, so that branch is caught and explained. */
    const logArg = Number.isFinite(r) ? r - 0.008 * hdHours : NaN;
    const spKtv = Number.isFinite(logArg) && logArg > 0 && postWeight > 0
      ? -Math.log(logArg) + (4 - 3.5 * r) * (ufVolume / postWeight)
      : NaN;
    const logValid = Number.isFinite(logArg) && logArg > 0;
    const spMeets = Number.isFinite(spKtv) && spKtv >= 1.2;

    /* Rate-equilibrated Kt/V — the rebound correction. */
    const eKtv = Number.isFinite(spKtv) && hdHours > 0
      ? spKtv - (0.6 * spKtv) / hdHours - 0.03
      : NaN;

    /* Urea distribution volume and the clearance that the Kt/V implies. */
    const v = postWeight * tbwFraction;
    const kt = Number.isFinite(spKtv) ? spKtv * v : NaN;
    const clearanceMlMin = Number.isFinite(kt) && hdHours > 0 ? (kt / hdHours) * (1000 / 60) : NaN;

    return {
      r, urr, urrMeets, logArg, logValid, spKtv, spMeets, eKtv, v, kt, clearanceMlMin,
      preMmol: preBun / BUN_FACTOR,
      postMmol: postBun / BUN_FACTOR,
    };
  }, [preBun, postBun, hdHours, ufVolume, postWeight, tbwFraction]);

  /* ------------------------------------------- hyperkalaemia */

  const potassium = useMemo(() => {
    const idx = K_ECG_BANDS.findIndex((b) => k < b.max);
    const bandIdx = idx === -1 ? K_ECG_BANDS.length - 1 : Math.min(idx, K_ECG_BANDS.length - 1);
    const band = K_ECG_BANDS[bandIdx];

    const pseudo = PSEUDO_K_ROWS.map((row) => {
      if (row.key === 'haem') return { ...row, met: haemolysed, shown: haemolysed ? 'haemolysed' : 'no visible haemolysis' };
      if (row.key === 'plt') return { ...row, met: platelets > 500, shown: `${platelets} × 10⁹/L` };
      if (row.key === 'wbc') return { ...row, met: wbc > 50, shown: `${f1(wbc)} × 10⁹/L` };
      if (row.key === 'delay') return { ...row, met: sampleDelayMin > 120, shown: `${sampleDelayMin} min to separation` };
      return { ...row, met: false, shown: 'not assessable from these inputs' };
    });
    const pseudoCount = pseudo.filter((p) => p.met).length;

    const severity = k >= 7.0 ? 'crit' : k >= 6.0 ? 'crit' : k >= 5.5 ? 'warn' : 'ok';
    const urgent = k >= 6.5 || (ecgChanges && k >= 5.5);
    /* The removable causes this patient actually has. */
    const drivers = [
      { key: 'ras', item: 'ACE inhibitor / ARB', met: onRas },
      { key: 'acid', item: 'Metabolic acidosis — shifts potassium extracellularly', met: hco3 < 22 },
      { key: 'dig', item: 'Digoxin — inhibits the Na/K-ATPase', met: onDigoxin },
      { key: 'ckd', item: 'Reduced GFR — impaired renal excretion', met: Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr < 60 },
    ];

    return { band, bandIdx, pseudo, pseudoCount, severity, urgent, drivers };
  }, [k, ecgChanges, haemolysed, platelets, wbc, sampleDelayMin, onRas, hco3, onDigoxin, gfr.ckdepiCr]);

  /* ------------------------------ KDIGO action list for this patient */

  const actions = useMemo(() => {
    const p = kdigo.primary;
    const r5 = kfre.nonNa.r5;
    const r2 = kfre.nonNa.r2;
    return [
      {
        key: 'referralGfr',
        item: 'Nephrology referral — eGFR below 30 mL/min/1.73 m² (G4, G5)',
        met: p.below30,
        detail: `CKD-EPI creatinine ${f1(gfr.ckdepiCr)} ${p.below30 ? 'is below 30' : 'is not below 30'}; Cockcroft-Gault ${f1(gfr.cg)} ${Number.isFinite(gfr.cg) && gfr.cg < 30 ? 'is below 30' : 'is not below 30'}. The referral fires on one equation only.`,
      },
      {
        key: 'referralAcr',
        item: 'Nephrology referral — uACR above 300 mg/g (A3)',
        met: kdigo.aIdx === 2,
        detail: `uACR ${f0(uacr)} mg/g = ${f1(kdigo.acrMgMmol)} mg/mmol → ${kdigo.acrLabel}.`,
      },
      {
        key: 'progression',
        item: 'Rapid progression — sustained fall above 5 mL/min/1.73 m² per year',
        met: slope.progressive,
        detail: `${f1(priorEgfr)} → ${f1(gfr.ckdepiCr)} over ${f0(intervalMonths)} months = ${f2(slope.perYear)} mL/min/1.73 m² per year. This is a progression criterion in its own right, independent of the absolute level.`,
      },
      {
        key: 'ras',
        item: 'RAS blockade — ACE inhibitor or ARB for A2/A3 albuminuria',
        met: hypertension || kdigo.aIdx >= 1,
        detail: onRas ? 'Already prescribed — check potassium and creatinine 1–2 weeks after any dose change.' : 'Not prescribed. An A3 albuminuria with hypertension is the strongest indication there is.',
      },
      {
        key: 'sglt2',
        item: 'SGLT2 inhibitor — KDIGO 2024, reasonable to initiate down to eGFR 20',
        met: drugs.sglt2All,
        detail: onSglt2 ? 'Already prescribed.' : `Eligible at eGFR ${f1(gfr.ckdepiCr)} — not currently prescribed. This is the single largest unclaimed benefit on the page.`,
      },
      {
        key: 'finerenone',
        item: 'Finerenone — type 2 diabetes with albuminuric CKD on a maximum tolerated RAS blocker, eGFR ≥ 25',
        met: diabetes && kdigo.aIdx >= 1 && Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr >= 25 && onRas,
        detail: diabetes ? `eGFR ${f1(gfr.ckdepiCr)} and uACR ${f0(uacr)} mg/g. Check potassium before and 4 weeks after starting.` : 'Not applicable without type 2 diabetes.',
      },
      {
        key: 'bicarbonate',
        item: 'Oral bicarbonate — serum bicarbonate persistently below 22 mmol/L (KDIGO 2B)',
        met: acid.bicarbonateIndicated,
        detail: `HCO₃⁻ ${f1(hco3)} mmol/L. Target the normal range; account for the sodium load.`,
      },
      {
        key: 'drugdose',
        item: 'Drug-dose review — every renally cleared medicine',
        met: Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr < 60,
        detail: 'Break points sit at eGFR 60, 45 and 30, and different labels are written against different equations — see the dosing table above.',
      },
      {
        key: 'contrast',
        item: 'Contrast precautions — iso-osmolar agent, lowest volume, volume expansion, hold metformin',
        met: contrastPlanned,
        detail: contrastPlanned
          ? `A contrast study is planned at eGFR ${f1(gfr.ckdepiCr)}. The risk of post-contrast acute kidney injury rises steeply below 30.`
          : 'No contrast study flagged. Toggle it in the inputs to see the precaution.',
      },
      {
        key: 'krt',
        item: 'Kidney-replacement education and preparation — eGFR approaching 20, or G5',
        met: p.below20 || p.gIdx === 5,
        detail: `eGFR ${f1(gfr.ckdepiCr)} with a KFRE 5-year risk of ${Number.isFinite(r5) ? f1(r5 * 100) : '—'} %. ${p.below20 ? 'Below 20 — modality education and access planning now.' : 'Not yet below 20, but the KFRE number is what should time the conversation.'}`,
      },
      {
        key: 'mdt',
        item: 'Multidisciplinary CKD care — 2-year KFRE above 10 %',
        met: kfre.mdt,
        detail: `2-year KFRE ${Number.isFinite(r2) ? f1(r2 * 100) : '—'} % (non-North-American calibration) / ${Number.isFinite(kfre.na.r2) ? f1(kfre.na.r2 * 100) : '—'} % (North-American). The threshold is crossed on one calibration and marginal on the other.`,
      },
      {
        key: 'access',
        item: 'Vascular access creation and transplant assessment — 2-year KFRE above 40 %',
        met: kfre.accessPrep,
        detail: `2-year KFRE ${Number.isFinite(r2) ? f1(r2 * 100) : '—'} %. ${kfre.accessPrep ? 'Above the 40 % threshold used to time access creation and transplant work-up.' : 'Below the 40 % threshold — an arteriovenous fistula created now would, on these numbers, be used by a minority before death intervened.'}`,
      },
    ];
  }, [kdigo, slope, gfr.ckdepiCr, gfr.cg, kfre, drugs.sglt2All, acid.bicarbonateIndicated, contrastPlanned, onRas, onSglt2, diabetes, hypertension, uacr, hco3, priorEgfr, intervalMonths]);

  /* --------------------------- rate table: score to absolute numbers */

  const trials = useMemo(() => {
    /* DAPA-CKD: control 14.5 %, treatment 9.2 %, median 2.4 years. */
    const dapaCtrl = 14.5;
    const dapaTrt = 9.2;
    const dapaArr = dapaCtrl - dapaTrt;
    const dapaNnt = dapaArr > 0 ? 100 / dapaArr : NaN;

    /* CREDENCE: 61.2 vs 43.2 per 1000 patient-years over 2.62 years. */
    const credCtrlPy = 61.2;
    const credTrtPy = 43.2;
    const credArrPy = credCtrlPy - credTrtPy;
    const credFollowUp = 2.62;
    const credArrPct = (credArrPy / 1000) * credFollowUp * 100;
    const credNnt = credArrPct > 0 ? 100 / credArrPct : NaN;

    /* This patient: apply DAPA-CKD's relative effect to the KFRE baseline. */
    const dapaHr = 0.61;
    const baseline5 = Number.isFinite(kfre.nonNa.r5) ? kfre.nonNa.r5 * 100 : NaN;
    const scaledArr = Number.isFinite(baseline5) ? baseline5 * (1 - dapaHr) : NaN;
    const scaledNnt = Number.isFinite(scaledArr) && scaledArr > 0 ? 100 / scaledArr : NaN;

    return {
      dapaCtrl, dapaTrt, dapaArr, dapaNnt,
      credCtrlPy, credTrtPy, credArrPy, credFollowUp, credArrPct, credNnt,
      dapaHr, baseline5, scaledArr, scaledNnt,
    };
  }, [kfre.nonNa.r5]);

  return (
    <PageShell
      kicker="Module 02 · Nephrology"
      title="Nephrology — filtration, acid-base and electrolytes"
      doctorLead="Six decision problems worked end to end on one synthetic patient: three published GFR estimates that disagree by 7 mL/min and therefore disagree about a drug dose; KDIGO CGA staging with the eGFR slope treated as an independent progression criterion; the four-variable Kidney Failure Risk Equation converted into an absolute percentage and then into a number needed to treat; haemodialysis adequacy with the rebound that single-pool Kt/V hides; the anion gap, its albumin correction and the delta-delta with Winter's compensation; and a sodium-correction safety engine built around the fact that osmotic demyelination is caused by the treatment, not the disease."
      patientLead="This page works out how well the kidneys filter, how much acid and potassium the body is holding on to, and how fast a low sodium level can safely be put right. Every number is shown with its working, and where two accepted medical equations give different answers for the same blood test, both answers are shown rather than averaged."
      guidance="You can move the sliders to see how each answer changes. Nothing here starts, stops or re-doses a medicine. The sodium-correction limits in particular exist because correcting a low sodium too quickly can cause permanent brain injury — that decision belongs to the team looking after you, with blood tests every few hours."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">CKD-EPI 2021 · Cockcroft-Gault</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">KDIGO heat map</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">KFRE · URR · Kt/V</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">anion gap · Na⁺ · K⁺</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="eGFR, CKD-EPI 2021 creatinine"
          value={f1(gfr.ckdepiCr)}
          unit="mL/min/1.73 m²"
          ci={`three-equation spread ${f1(gfr.spread)} mL/min (${f0(gfr.spreadPct)} % of the lowest)`}
          doctorNote={`Cockcroft-Gault ${f1(gfr.cg)} mL/min unindexed, ${f1(gfr.cgIndexed)} indexed · creatinine–cystatin C ${f1(gfr.ckdepiCombined)}`}
          patientNote={Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr < 30
            ? 'Your kidneys are filtering well below the normal range'
            : Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr < 60
              ? 'Your kidney filtering is reduced'
              : 'Your kidney filtering is in the normal range'}
          tone={Number.isFinite(gfr.ckdepiCr) && gfr.ckdepiCr < 30 ? 'crit' : gfr.ckdepiCr < 60 ? 'warn' : 'ok'}
        />
        <StatCard
          label="KFRE, 5-year kidney failure"
          value={f1(kfre.nonNa.r5 * 100)}
          unit="%"
          ci={`2-year ${f1(kfre.nonNa.r2 * 100)} % · non-North-American calibration`}
          doctorNote={`North-American calibration gives ${f1(kfre.na.r5 * 100)} % at 5 years — the two published recalibrations differ by ${f1(kfre.calibrationGap)} percentage points for the identical patient`}
          patientNote={kfre.referral
            ? 'Your chance of needing dialysis or a transplant in five years is high enough to see a kidney specialist'
            : 'Your five-year chance of needing dialysis or a transplant is low'}
          tone={Number.isFinite(kfre.nonNa.r5) && kfre.nonNa.r5 >= 0.25 ? 'crit' : kfre.nonNa.r5 >= 0.05 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Albumin-corrected anion gap"
          value={f1(acid.correctedAg)}
          unit="mmol/L"
          ci={`delta ratio ${f2(acid.ratio)} · uncorrected gap ${f1(acid.ag)}`}
          doctorNote={acid.classification}
          patientNote={Number.isFinite(acid.ratio) && acid.ratio >= 0.4
            ? 'Your blood is more acidic than it should be, from more than one cause at once'
            : 'Your blood is slightly more acidic than normal'}
          tone={Number.isFinite(acid.ratio) && acid.ratio >= 1 ? 'crit' : 'warn'}
        />
        <StatCard
          label="Potassium"
          value={f1(k)}
          unit="mmol/L"
          ci={potassium.band.label}
          doctorNote={potassium.urgent ? 'Treat now: calcium first, then shift, then remove — in that order' : 'No emergency treatment indicated at this level'}
          patientNote={k >= 6.5
            ? 'This potassium level can affect your heartbeat and needs urgent hospital treatment'
            : k >= 5.5
              ? 'Your potassium is high and needs attention, but it is not an emergency at this number'
              : 'Your potassium is in the normal range'}
          tone={potassium.severity}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic patient, six decisions"
        subtitle="The same record drives filtration, staging, absolute risk, acid-base, sodium and potassium; change one value and every section updates"
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics and body size</div>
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
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>Scr {creatinine} µmol/L ÷ 88.4 = {f2(demo.scrMgDl)} mg/dL</div>
              <div>BMI = {weight} ÷ ({f2(height / 100)})² = {f1(demo.bmi)} kg/m²</div>
              <div>BSA (Mosteller) = √({height} × {weight} / 3600) = {f2(demo.bsa)} m²</div>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Body size appears in three separate places on this page and each one matters: total body
              weight drives Cockcroft-Gault and total body water, height drives body surface area, and
              body surface area is what converts an absolute clearance into the indexed value the
              thresholds are written against.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Kidney function and albuminuria</div>
            <Slider label="Serum creatinine" unit="µmol/L" value={creatinine} min={20} max={800} step={5} onChange={setCreatinine} />
            <Slider label="Cystatin C" unit="mg/L" value={cystatinC} min={0.4} max={6} step={0.05} onChange={setCystatinC} />
            <Slider label="Urine albumin-to-creatinine ratio" unit="mg/g" value={uacr} min={0} max={5000} step={10} onChange={setUacr} />
            <Slider label="Previous eGFR (same equation)" unit="mL/min/1.73 m²" value={priorEgfr} min={5} max={120} onChange={setPriorEgfr} />
            <Slider label="Interval since previous eGFR" unit="months" value={intervalMonths} min={3} max={36} onChange={setIntervalMonths} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>uACR {f0(uacr)} mg/g ÷ 8.84 = {f1(kdigo.acrMgMmol)} mg/mmol → {kdigo.acrLabel}</div>
              <div>slope = ({f1(gfr.ckdepiCr)} − {f1(priorEgfr)}) ÷ {f2(slope.years)} y = {f2(slope.perYear)} per year</div>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              A slope needs two creatinines measured the same way. Feeding a value that was reported by
              a different laboratory or a different equation into this subtraction produces a slope that
              is entirely artefact.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Context and current treatment</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Toggle label="Type 2 diabetes mellitus" value={diabetes} onChange={setDiabetes} hint="Drives the SGLT2 inhibitor and finerenone indications" />
              <Toggle label="Hypertension" value={hypertension} onChange={setHypertension} hint="Refractory hypertension on ≥4 agents is itself a referral criterion" />
              <Toggle label="On ACE inhibitor or ARB" value={onRas} onChange={setOnRas} hint="A driver of hyperkalaemia, and the reason to recheck potassium after any dose change" />
              <Toggle label="On an SGLT2 inhibitor" value={onSglt2} onChange={setOnSglt2} />
              <Toggle label="Reduced muscle mass, amputation or paraplegia" value={lowMuscleMass} onChange={setLowMuscleMass} hint="Creatinine-based equations fail here; cystatin C does not" />
              <Toggle label="Extreme diet — very high or very low meat intake" value={extremeDiet} onChange={setExtremeDiet} hint="Creatinine generation tracks dietary meat as well as muscle" />
              <Toggle label="On maintenance haemodialysis" value={onHd} onChange={setOnHd} hint="GFR equations are meaningless on established dialysis" />
              <Toggle label="Iodinated contrast study planned" value={contrastPlanned} onChange={setContrastPlanned} />
            </div>
            <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${lowMuscleMass || extremeDiet ? 'border-amber-500/40 bg-amber-500/10 text-amber-100' : 'border-slate-700/60 bg-slate-950/50 text-slate-400'}`}>
              {lowMuscleMass || extremeDiet
                ? 'Creatinine generation is abnormal in this patient. The creatinine-only CKD-EPI equation is the least trustworthy of the three here, and the creatinine–cystatin C combined equation is the preferred estimate — cystatin C is produced by all nucleated cells at a near-constant rate and is not driven by muscle mass or dietary meat.'
                : 'Nothing in the history invalidates creatinine generation, so all three estimates are interpretable. Toggle reduced muscle mass or an extreme diet to see which equation the page starts to prefer, and why.'}
            </div>
            {onHd ? (
              <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3 text-[11px] leading-relaxed text-cyan-100">
                On established dialysis the eGFR equations should not be quoted at all — residual renal
                function is measured by timed urine collection, and adequacy is described by Kt/V and
                URR in the dialysis card below, not by a filtration estimate.
              </div>
            ) : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Filtration — three published equations, one disagreement"
        subtitle="The same creatinine, age, sex and weight through CKD-EPI 2021 creatinine, CKD-EPI 2021 creatinine–cystatin C, and Cockcroft-Gault"
        right={
          <StatusBadge
            level={drugs.anyFlip ? 'crit' : 'warn'}
            doctor={`spread ${f1(gfr.spread)} mL/min · ${drugs.anyFlip ? 'drug dosing flips on equation choice' : 'dosing unchanged by equation choice'}`}
            patient={drugs.anyFlip
              ? 'Two accepted kidney tests disagree, and a medicine dose depends on which one is used'
              : 'The different kidney tests broadly agree here'}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-400">Unit conversion — this is where these pages go wrong</div>
              <div>Scr = {creatinine} µmol/L ÷ 88.4 = {f2(demo.scrMgDl)} mg/dL</div>
              <div className="mt-3 border-t border-slate-700/60 pt-2 text-slate-400">1 · CKD-EPI 2021 creatinine, race-free (Inker 2021)</div>
              <div>κ = {gfr.kappa} ({female ? 'female' : 'male'}) · α = {gfr.alpha} · sex factor = {gfr.sexFactorCr}</div>
              <div>Scr/κ = {f2(demo.scrMgDl)} ÷ {gfr.kappa} = {f3(gfr.scrRatio)}</div>
              <div>min({f3(gfr.scrRatio)}, 1) = {f3(gfr.crMin)} → {f3(gfr.crMin)}^{gfr.alpha} = {f3(gfr.crMinPow)}</div>
              <div>max({f3(gfr.scrRatio)}, 1) = {f3(gfr.crMax)} → {f3(gfr.crMax)}^−1.200 = {f3(gfr.crMaxPow)}</div>
              <div>0.9938^{age} = {f3(gfr.agePow)}</div>
              <div className="mt-1 text-cyan-200">eGFR = 142 × {f3(gfr.crMinPow)} × {f3(gfr.crMaxPow)} × {f3(gfr.agePow)} × {gfr.sexFactorCr} = {f1(gfr.ckdepiCr)} mL/min/1.73 m²</div>

              <div className="mt-3 border-t border-slate-700/60 pt-2 text-slate-400">2 · CKD-EPI 2021 creatinine–cystatin C (Inker 2021)</div>
              <div>CysC/0.8 = {f2(cystatinC)} ÷ 0.8 = {f3(gfr.cysRatio)}</div>
              <div>{f3(gfr.crMin)}^−0.144 = {f3(gfr.combCrMinPow)} · {f3(gfr.crMax)}^−0.544 = {f3(gfr.combCrMaxPow)}</div>
              <div>{f3(gfr.cysMin)}^−0.323 = {f3(gfr.combCysMinPow)} · {f3(gfr.cysMax)}^−0.778 = {f3(gfr.combCysMaxPow)}</div>
              <div>0.9961^{age} = {f3(gfr.agePowCombined)} · sex factor = {gfr.sexFactorCombined}</div>
              <div className="mt-1 text-cyan-200">eGFR = 143 × {f3(gfr.combCrMinPow)} × {f3(gfr.combCrMaxPow)} × {f3(gfr.combCysMinPow)} × {f3(gfr.combCysMaxPow)} × {f3(gfr.agePowCombined)} × {gfr.sexFactorCombined} = {f1(gfr.ckdepiCombined)} mL/min/1.73 m²</div>

              <div className="mt-3 border-t border-slate-700/60 pt-2 text-slate-400">3 · Cockcroft-Gault creatinine clearance (1976) — NOT BSA-indexed</div>
              <div>CrCl = (140 − {age}) × {weight} kg ÷ (72 × {f2(demo.scrMgDl)} mg/dL) × {female ? '0.85' : '1'}</div>
              <div>     = {(140 - age) * weight} ÷ {f2(72 * demo.scrMgDl)} = {f1(gfr.cg)} mL/min (absolute, for the whole body)</div>
              <div>indexed = {f1(gfr.cg)} × 1.73 ÷ {f2(demo.bsa)} m² = {f1(gfr.cgIndexed)} mL/min/1.73 m²</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-amber-200">spread = {f1(gfr.cg)} − {f1(gfr.ckdepiCr)} = {f1(gfr.spread)} mL/min, {f0(gfr.spreadPct)} % of the lowest estimate</div>
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="The three estimates, and what each one is actually measuring"
              columns={[
                { key: 'name', label: 'Equation' },
                { key: 'value', label: 'Result', align: 'right' },
                { key: 'basis', label: 'What it is' },
                { key: 'cat', label: 'KDIGO G' },
              ]}
              rows={[
                {
                  key: 'a',
                  name: 'CKD-EPI 2021 creatinine',
                  value: `${f1(gfr.ckdepiCr)}`,
                  basis: 'GFR normalised to 1.73 m² of body surface area. What modern drug labels and every guideline threshold are written against.',
                  cat: kdigo.perEstimate[0].gLabel,
                },
                {
                  key: 'b',
                  name: 'CKD-EPI 2021 creatinine–cystatin C',
                  value: `${f1(gfr.ckdepiCombined)}`,
                  basis: 'Blends a muscle-dependent marker with a muscle-independent one. Preferred when creatinine generation is not typical.',
                  cat: kdigo.perEstimate[1].gLabel,
                },
                {
                  key: 'c',
                  name: 'Cockcroft-Gault CrCl, unindexed',
                  value: `${f1(gfr.cg)}`,
                  basis: 'Creatinine CLEARANCE in mL/min for this body, not a GFR and not per 1.73 m². Includes tubular secretion of creatinine.',
                  cat: `${kdigo.perEstimate[2].gLabel} if indexed`,
                },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Why they disagree, and it is not measurement error.</span>
              CKD-EPI is normalised to a standard 1.73 m² body surface area, so it reports filtration
              as though every patient were the same size; Cockcroft-Gault is not normalised at all and
              reports an absolute clearance, so in a heavy patient it reads much higher for the same
              kidneys. Cockcroft-Gault also uses total body weight and therefore overestimates in
              obesity — creatinine is generated by lean tissue, not adipose tissue, so the extra
              kilograms enter the numerator without contributing any creatinine. It measures creatinine
              clearance rather than GFR, and creatinine is secreted by the tubules, which adds another
              10–20 % on top of true filtration as function declines. And the two CKD-EPI equations
              differ in kind: cystatin C is produced at a near-constant rate by all nucleated cells, so
              it is unaffected by muscle mass, amputation, paraplegia or dietary meat, which is exactly
              why the combined equation is preferred in the sarcopenic, the amputee, the paraplegic and
              the extremes of diet — all of which are toggles in the inputs card above.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">The consequence is not academic.</span>
              Most older drug labels were written against Cockcroft-Gault because that was the only
              estimate available when the pharmacokinetic studies were done; modern labels increasingly
              reference eGFR. So the same patient can be dosed two different ways depending on which
              convention the prescriber or the electronic prescribing system reaches for. That is the
              table below.
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-700/60 pt-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
            What the disagreement is worth, in milligrams — {f0(weight)} kg patient, Scr {f2(demo.scrMgDl)} mg/dL
          </div>
          <DataTable
            caption="Four renally cleared drugs, each dosed against the estimate its own label names"
            columns={[
              { key: 'drug', label: 'Drug and indication' },
              { key: 'ref', label: 'Reference in the label' },
              { key: 'byE', label: `By CKD-EPI eGFR ${f1(gfr.ckdepiCr)}` },
              { key: 'byCg', label: `By Cockcroft-Gault ${f1(gfr.cg)}` },
              { key: 'diff', label: 'Difference' },
            ]}
            rows={[
              {
                key: 'enox',
                drug: 'Enoxaparin, VTE treatment',
                ref: 'CrCl by Cockcroft-Gault, break point 30 mL/min',
                byE: `${drugs.enoxByE === 'q24h' ? '1 mg/kg once daily' : '1 mg/kg twice daily'} = ${f0(drugs.enoxMgDayE)} mg/day`,
                byCg: `${drugs.enoxByCg === 'q24h' ? '1 mg/kg once daily' : '1 mg/kg twice daily'} = ${f0(drugs.enoxMgDayCg)} mg/day`,
                diff: drugs.enoxFlip
                  ? `${f0(Math.abs(drugs.enoxMgDayE - drugs.enoxMgDayCg))} mg per day — a ${f0((Math.abs(drugs.enoxMgDayE - drugs.enoxMgDayCg) / Math.max(drugs.enoxMgDayE, drugs.enoxMgDayCg)) * 100)} % dose change driven entirely by which equation is used`
                  : 'None — both estimates fall on the same side of 30',
              },
              {
                key: 'dab',
                drug: 'Dabigatran, atrial fibrillation',
                ref: 'CrCl by Cockcroft-Gault, break points 15 and 30 mL/min',
                byE: drugs.dabByE,
                byCg: drugs.dabByCg,
                diff: drugs.dabFlip ? 'A halved dose, on the same blood test' : 'None — both estimates fall on the same side of the break point',
              },
              {
                key: 'met',
                drug: 'Metformin, type 2 diabetes',
                ref: 'eGFR, not CrCl — FDA 2016 label revision switched the reference',
                byE: drugs.metByE,
                byCg: drugs.metByCg,
                diff: drugs.metFlip ? 'Stop versus continue. The label that governs metformin is the one that uses eGFR, so the Cockcroft-Gault column is shown only to expose the trap.' : 'None',
              },
              {
                key: 'apix',
                drug: 'Apixaban, atrial fibrillation',
                ref: 'Neither — 2 of {age ≥ 80, weight ≤ 60 kg, Scr ≥ 1.5 mg/dL}',
                byE: `${drugs.apixCount} of 3 criteria met → ${drugs.apixDose}`,
                byCg: 'identical — no clearance estimate enters the rule',
                diff: 'No disagreement is possible. Full dose despite an eGFR in the 20s, because the label never asks about GFR.',
              },
              {
                key: 'sglt2',
                drug: 'Dapagliflozin or empagliflozin, CKD',
                ref: 'eGFR — KDIGO 2024 initiation floor of 20 mL/min/1.73 m²',
                byE: `${f1(gfr.ckdepiCr)} ≥ 20 → eligible`,
                byCg: `${f1(gfr.cgIndexed)} indexed ≥ 20 → eligible`,
                diff: drugs.sglt2All ? 'All three estimates agree: eligible. The disagreement is threshold-specific, not general.' : 'The estimates now straddle the floor of 20 — eligibility turns on the equation.',
              },
            ]}
          />
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Enoxaparin worked long-hand.</span> 1 mg/kg at
              {` ${weight} kg = ${f0(weight)} mg per dose.`} Below a CrCl of 30 the label switches the
              interval from 12 to 24 hours, so the daily total halves from
              {` ${f0(weight * 2)} mg to ${f0(weight)} mg.`} Which side of 30 this patient is on depends
              entirely on whether the prescriber reads {f1(gfr.cg)} (Cockcroft-Gault, as the label says)
              or {f1(gfr.ckdepiCr)} (the laboratory eGFR printed on the result).
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Apixaban criteria.</span>
              <div className="mt-2 space-y-1 font-mono text-[10px]">
                {drugs.apixCriteria.map((c) => (
                  <div key={c.key}>{c.met ? '✓' : '✗'} {c.text} — {c.shown}</div>
                ))}
              </div>
              <div className="mt-2">{drugs.apixCount} of 3 met → {drugs.apixDose}. Two are required for the reduction.</div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">What this page does not do with the disagreement.</span>
              It does not average the three estimates, and it does not pick one silently. Averaging an
              indexed GFR with an unindexed clearance is not a compromise, it is a category error — the
              two numbers have different units. Where a label names an equation, use that equation.
              Where it does not, use eGFR, and say which you used.
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Risk — the KDIGO cell, the slope, and the KFRE number"
        subtitle="A colour grid, a rate of change and an absolute probability answer the same question at three different resolutions"
        right={
          <StatusBadge
            level={kdigo.primary.riskKey === 'kf' || kdigo.primary.riskKey === 'vhigh' ? 'crit' : kdigo.primary.riskKey === 'high' ? 'warn' : kdigo.primary.riskKey === 'mod' ? 'info' : 'ok'}
            doctor={`${kdigo.primary.gLabel}${kdigo.acrLabel} · ${kdigo.primary.risk.label} · slope ${f2(slope.perYear)}/yr`}
            patient={kdigo.primary.riskKey === 'low'
              ? 'Low kidney risk'
              : kdigo.primary.riskKey === 'mod'
                ? 'Mildly increased kidney risk — worth watching'
                : 'Your kidney risk is high enough to need a specialist'}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
              KDIGO heat map — GFR category by albuminuria category
            </div>
            <div className="space-y-1">
              <div className="grid grid-cols-[7rem_repeat(3,minmax(0,1fr))] gap-1 text-[10px] text-slate-500">
                <div />
                <div className="pb-1 text-center">A1 &lt;30 mg/g</div>
                <div className="pb-1 text-center">A2 30–300 mg/g</div>
                <div className="pb-1 text-center">A3 &gt;300 mg/g</div>
              </div>
              {KDIGO_ROWS.map((row) => (
                <div key={row.key} className="grid grid-cols-[7rem_repeat(3,minmax(0,1fr))] gap-1">
                  <div className="flex flex-col justify-center rounded-md border border-slate-700/60 bg-slate-950/50 px-2 py-1 text-[10px] leading-tight text-slate-400">
                    <span className="text-[11px] text-slate-200">{row.label} · {row.range}</span>
                    <span>{row.desc}</span>
                  </div>
                  {row.cells.map((riskKey, i) => {
                    const info = KDIGO_RISK[riskKey] ?? KDIGO_RISK.low;
                    const isPrimary = i === kdigo.aIdx && row.key === kdigo.primary.gLabel;
                    const alsoHere = kdigo.altCells.filter((a) => a.gIdx === KDIGO_ROWS.indexOf(row) && i === kdigo.aIdx);
                    return (
                      <div
                        key={`${row.key}-a${i}`}
                        title={info.action}
                        className={`rounded-md border px-2 py-2 text-[10px] leading-tight transition ${info.cell} ${isPrimary ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-slate-900' : 'opacity-90'}`}
                      >
                        <div className="font-medium">{info.label}</div>
                        {isPrimary ? <div className="mt-0.5 text-[9px] text-cyan-100">this patient</div> : null}
                        {!isPrimary && alsoHere.length > 0 ? (
                          <div className="mt-0.5 text-[9px] text-slate-300">also here by {alsoHere.map((a) => a.name.split(' ')[0]).join(', ')}</div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[10px] leading-relaxed text-slate-400">
              <div>green = low · yellow = moderately increased · orange = high · red = very high · dark red = very high with kidney failure (G5)</div>
              <div>row from eGFR {f1(gfr.ckdepiCr)} mL/min/1.73 m² · column from uACR {f0(uacr)} mg/g = {f1(kdigo.acrMgMmol)} mg/mmol</div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Does the cell move when the equation changes?</span>
              {kdigo.cellMoves
                ? ' Yes — the three estimates land in differently coloured cells, so the risk category itself is equation-dependent here.'
                : ` No. At ${kdigo.acrLabel} albuminuria every G3b and G4 cell is already red, so all three estimates agree on the colour. But the STAGE still moves — `}
              {kdigo.stageMoves
                ? `${kdigo.stageText}.`
                : 'the three estimates agree on the stage as well.'}
              {kdigo.stageMoves
                ? ' That matters more than the colour, because the hard numbers in practice — the referral trigger at eGFR below 30, the metformin contraindication below 30, the kidney-replacement-preparation trigger approaching 20 — are all written against the stage, not the colour. Move the albuminuria slider below 30 mg/g and the coloured cell itself starts to move between equations.'
                : ''}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">eGFR slope — progression independent of level</div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>interval = {intervalMonths} months ÷ 12 = {f2(slope.years)} years</div>
              <div>slope = (current − previous) ÷ years</div>
              <div>      = ({f1(gfr.ckdepiCr)} − {f1(priorEgfr)}) ÷ {f2(slope.years)}</div>
              <div className="text-cyan-200">      = {f2(slope.perYear)} mL/min/1.73 m² per year</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">KDIGO progression criterion: a sustained fall of more than 5 mL/min/1.73 m² per year → {slope.progressive ? 'MET' : 'not met'}</div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              A slope steeper than −5 is itself a reason to refer, regardless of where the absolute eGFR
              sits. A patient falling from 90 to 70 in a year has a better number and a far worse
              prognosis than one sitting still at 40. The slope needs at least two creatinines separated
              by enough time to be more than analytical noise — three months is the practical minimum,
              and this page will not compute a slope from a single value.
            </p>

            <div className="border-t border-slate-700/60 pt-4 text-[10px] uppercase tracking-[0.18em] text-slate-500">
              Kidney Failure Risk Equation, four variables (Tangri)
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-400">L = −0.2201·(Age/10 − 7.036) + 0.2467·(male − 0.5642) − 0.5567·(eGFR/5 − 7.222) + 0.4510·(ln uACR − 5.137)</div>
              <div className="mt-2">age term   = −0.2201 × ({f3(age / 10)} − 7.036) = −0.2201 × {f3((age / 10) - 7.036)} = {kfre.ageTerm >= 0 ? '+' : ''}{f3(kfre.ageTerm * 1)}</div>
              <div>sex term   = +0.2467 × ({female ? 0 : 1} − 0.5642) = +0.2467 × {f3((female ? 0 : 1) - 0.5642)} = {kfre.sexTerm >= 0 ? '+' : ''}{f3(kfre.sexTerm)}</div>
              <div>eGFR term  = −0.5567 × ({f3(gfr.ckdepiCr / 5)} − 7.222) = −0.5567 × {f3((gfr.ckdepiCr / 5) - 7.222)} = {Number.isFinite(kfre.egfrTerm) ? `${kfre.egfrTerm >= 0 ? '+' : ''}${f3(kfre.egfrTerm)}` : 'undefined'}</div>
              <div>uACR term  = +0.4510 × (ln {f0(uacr)} − 5.137) = +0.4510 × ({kfre.acrValid ? f3(kfre.lnAcr) : 'ln 0 undefined'} − 5.137) = {Number.isFinite(kfre.acrTerm) ? `${kfre.acrTerm >= 0 ? '+' : ''}${f3(kfre.acrTerm)}` : 'undefined'}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-cyan-200">L = {f3(kfre.lp)} → exp(L) = {f3(kfre.expLp)}</div>
              <div className="mt-2">Risk(t) = 1 − S₀(t)^exp(L)</div>
              <div className="mt-1">non-North-American: 2 y = 1 − {kfre.nonNa.s02}^{f3(kfre.expLp)} = 1 − {f3(kfre.nonNa.s02 ** kfre.expLp)} = {f1(kfre.nonNa.r2 * 100)} %</div>
              <div>non-North-American: 5 y = 1 − {kfre.nonNa.s05}^{f3(kfre.expLp)} = 1 − {f3(kfre.nonNa.s05 ** kfre.expLp)} = {f1(kfre.nonNa.r5 * 100)} %</div>
              <div className="mt-1 text-amber-200">North-American:     2 y = 1 − {kfre.na.s02}^{f3(kfre.expLp)} = {f1(kfre.na.r2 * 100)} %</div>
              <div className="text-amber-200">North-American:     5 y = 1 − {kfre.na.s05}^{f3(kfre.expLp)} = {f1(kfre.na.r5 * 100)} %</div>
            </div>
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <Bar value={Math.min(Math.max(kfre.nonNa.r2, 0), 1)} tone={kfre.nonNa.r2 > 0.4 ? 'crit' : kfre.nonNa.r2 > 0.1 ? 'warn' : 'ok'} label={`2-year kidney failure risk ${f1(kfre.nonNa.r2 * 100)} % (non-NA calibration)`} />
              <Bar value={Math.min(Math.max(kfre.nonNa.r5, 0), 1)} tone={kfre.nonNa.r5 > 0.4 ? 'crit' : kfre.nonNa.r5 > 0.05 ? 'warn' : 'ok'} label={`5-year kidney failure risk ${f1(kfre.nonNa.r5 * 100)} % (non-NA calibration)`} />
              <Bar value={Math.min(Math.max(kfre.na.r5, 0), 1)} tone="info" label={`5-year kidney failure risk ${f1(kfre.na.r5 * 100)} % (North-American calibration)`} />
            </div>
            {kfre.outOfRange ? (
              <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                Out of the derivation range. The four-variable KFRE was developed in CKD G3–G5 (eGFR
                roughly 15–60 mL/min/1.73 m²). Above 60 the absolute risks are so small that the
                equation is not informative, and below 15 the outcome is imminent enough that a
                five-year probability is the wrong instrument. The number above should not be used at
                this eGFR.
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-700/60 pt-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="The decisions this patient's numbers actually trigger (KDIGO 2012/2024 referral practice points, plus the published KFRE thresholds)"
              columns={[
                { key: 'item', label: 'Action' },
                { key: 'met', label: 'Triggered' },
                { key: 'detail', label: 'This patient' },
              ]}
              rows={actions.map((a) => ({ key: a.key, item: a.item, met: a.met ? 'yes' : 'no', detail: a.detail }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
              Monitoring frequency: KDIGO 2012, KDIGO 2024 and NICE NG203 each publish a grid of visits
              per year keyed to this same heat map, and the three grids are not identical cell for cell.
              Rather than print one of them as though it were the only answer, this page states the risk
              category and the referral thresholds, on which all three agree. This patient's cell
              ({kdigo.primary.gLabel}{kdigo.acrLabel}, {kdigo.primary.risk.label}) carries the highest
              monitoring frequency in all three documents.
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
              From a percentage to a number you can act on
            </div>
            <DataTable
              caption="Published absolute renal-outcome rates — cohort, n and citation for each row"
              columns={[
                { key: 'trial', label: 'Trial and population' },
                { key: 'ctrl', label: 'Control arm' },
                { key: 'trt', label: 'Treatment arm' },
                { key: 'nnt', label: 'NNT' },
              ]}
              rows={[
                {
                  key: 'dapa',
                  trial: 'DAPA-CKD 2020, NEJM 383:1439. n = 4304, eGFR 25–75, uACR 200–5000 mg/g, median 2.4 y. Primary composite: sustained ≥50 % eGFR decline, kidney failure, or renal/CV death.',
                  ctrl: `${f1(trials.dapaCtrl)} %`,
                  trt: `${f1(trials.dapaTrt)} % (HR ${trials.dapaHr})`,
                  nnt: `${f1(trials.dapaNnt)} over 2.4 y`,
                },
                {
                  key: 'credence',
                  trial: `CREDENCE 2019, NEJM 380:2295. n = 4401, type 2 diabetes, eGFR 30 to under 90, uACR over 300–5000 mg/g, median ${f2(trials.credFollowUp)} y. Primary renal composite.`,
                  ctrl: `${f1(trials.credCtrlPy)} / 1000 pt-y`,
                  trt: `${f1(trials.credTrtPy)} / 1000 pt-y (HR 0.70)`,
                  nnt: `≈ ${f0(trials.credNnt)} over ${f1(trials.credFollowUp)} y`,
                },
                {
                  key: 'renaal',
                  trial: 'RENAAL 2001, NEJM 345:861. n = 1513, type 2 diabetes with nephropathy. Losartan versus placebo.',
                  ctrl: 'doubling of Scr reduced 25 %, ESRD reduced 28 % (relative effects only)',
                  trt: 'primary composite reduced 16 %',
                  nnt: 'not computed — absolute control-arm rate not transcribed here; this cell is sparse by choice rather than by estimate',
                },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-400">DAPA-CKD, within its own terms</div>
              <div>ARR = {f1(trials.dapaCtrl)} % − {f1(trials.dapaTrt)} % = {f1(trials.dapaArr)} %</div>
              <div>NNT = 100 ÷ {f1(trials.dapaArr)} = {f1(trials.dapaNnt)} patients treated for 2.4 years</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">CREDENCE, from per-patient-year rates</div>
              <div>ARR = {f1(trials.credCtrlPy)} − {f1(trials.credTrtPy)} = {f1(trials.credArrPy)} per 1000 patient-years = {f2(trials.credArrPy / 10)} % per year</div>
              <div>over {f2(trials.credFollowUp)} y = {f1(trials.credArrPct)} % absolute → NNT = 100 ÷ {f1(trials.credArrPct)} ≈ {f0(trials.credNnt)}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-amber-200">Scaled to this patient's KFRE 5-year baseline — an extrapolation, flagged as one</div>
              <div>baseline {f1(trials.baseline5)} % × (1 − HR {trials.dapaHr}) = {f1(trials.scaledArr)} % absolute reduction</div>
              <div>NNT = 100 ÷ {f1(trials.scaledArr)} = {f1(trials.scaledNnt)} patients over 5 years</div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              That last block is the weakest number on the page and is labelled as such. DAPA-CKD's
              control-arm risk of {f1(trials.dapaCtrl)} % over 2.4 years is far below this patient's
              KFRE estimate of {f1(trials.baseline5)} % over 5 years; the horizons differ; the trial
              composite includes cardiovascular death and a 50 % eGFR decline, not kidney failure
              alone; the arithmetic assumes the relative effect stays constant across a much sicker
              baseline, which no trial has tested; and competing mortality is ignored entirely. Go 2004
              (Kaiser Permanente, n = 1 120 295) established that at every level of reduced eGFR the
              risk of death exceeds the risk of reaching treated kidney failure, so for a 70-year-old
              the renal-only NNT overstates the benefit this individual will live long enough to
              receive. Read it as an order of magnitude.
            </p>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
              <span className="font-medium text-slate-200">What the KFRE is honest about.</span>
              These coefficients are transcribed from the published Tangri derivations (JAMA 2011;305:1545
              and the multinational recalibration in JAMA 2016;315:164) and were not re-derived here. The
              derivation cohort's eGFR came from the MDRD equation; this page substitutes CKD-EPI 2021
              creatinine, which is the standard modern substitution and a recognised source of
              recalibration error, largest at the extremes. The equation predicts the need for
              replacement therapy, not death, and it ignores competing mortality — which over-estimates
              the risk of kidney failure in the very elderly, who are more likely to die with CKD than of
              it. It should not be extrapolated outside eGFR 15–60. And the two published baseline
              survivals disagree by {f1(kfre.calibrationGap)} percentage points at 5 years for this
              identical patient; the page shows both rather than choosing one.
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Thresholds in use: a 5-year KFRE of 3–5 % for nephrology referral (which this patient
                clears by a wide margin at {f1(kfre.nonNa.r5 * 100)} %), a 2-year KFRE above 10 % for the
                timing of multidisciplinary CKD care, and a 2-year KFRE above 40 % for vascular access
                creation and transplant assessment work-up. The last one is deliberately high: creating
                an arteriovenous fistula takes months to mature, and at a 2-year risk below 40 % a
                substantial proportion of patients would have the access created and never use it.
              </p>
            ) : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Haemodialysis adequacy — URR, single-pool Kt/V, and the rebound that hides it"
        subtitle="A session calculator, not a prescription: it describes a dialysis that has already happened"
        right={
          <StatusBadge
            level={hd.logValid ? (hd.spMeets && hd.urrMeets ? 'ok' : 'warn') : 'crit'}
            doctor={hd.logValid ? `URR ${f1(hd.urr)} % · spKt/V ${f2(hd.spKtv)} · eKt/V ${f2(hd.eKtv)}` : 'Daugirdas log term undefined — see the guard below'}
            patient={hd.spMeets && hd.urrMeets
              ? 'This dialysis session cleared enough waste to meet the minimum standard'
              : 'This session did not reach the minimum cleaning standard'}
          />
        }
      >
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
          <span className="font-medium text-slate-200">This card is a different scenario.</span>
          The patient in the inputs above is pre-dialysis CKD G4 with an eGFR of
          {` ${f1(gfr.ckdepiCr)} mL/min/1.73 m² and is not on replacement therapy, so quoting a Kt/V for
          them would be meaningless. The sliders below are populated with a plausible thrice-weekly
          maintenance haemodialysis prescription instead, because the same page has to answer "is the
          dose I am getting enough?" for the patients who do reach G5. Toggle "On maintenance
          haemodialysis" in the inputs to see why the eGFR equations stop being quotable at that point.`}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Pre-dialysis BUN" unit="mg/dL" value={preBun} min={5} max={200} onChange={setPreBun} />
            <Slider label="Post-dialysis BUN" unit="mg/dL" value={postBun} min={0} max={100} onChange={setPostBun} />
            <Slider label="Session length" unit="h" value={hdHours} min={1} max={8} step={0.25} onChange={setHdHours} />
            <Slider label="Interdialytic ultrafiltration volume" unit="L" value={ufVolume} min={0} max={6} step={0.1} onChange={setUfVolume} />
            <Slider label="Post-dialysis weight" unit="kg" value={postWeight} min={35} max={150} onChange={setPostWeight} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-400">Units: BUN mg/dL = urea mmol/L × 2.80</div>
              <div>pre  {preBun} mg/dL ÷ 2.80 = {f1(hd.preMmol)} mmol/L urea</div>
              <div>post {postBun} mg/dL ÷ 2.80 = {f1(hd.postMmol)} mmol/L urea</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">URR = (1 − post ÷ pre) × 100</div>
              <div>    = (1 − {postBun} ÷ {preBun}) × 100 = (1 − {f3(hd.r)}) × 100</div>
              <div className="text-cyan-200">    = {f1(hd.urr)} %   (minimum 65 %, older treatment target 70 %)</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">Daugirdas second generation: spKt/V = −ln(R − 0.008·t) + (4 − 3.5·R)·(UF ÷ W)</div>
              <div>R = {postBun} ÷ {preBun} = {f3(hd.r)}    t = {f2(hdHours)} h    UF = {f1(ufVolume)} L    W = {postWeight} kg</div>
              {hd.logValid ? (
                <>
                  <div>R − 0.008 × {f2(hdHours)} = {f3(hd.r)} − {f3(0.008 * hdHours)} = {f3(hd.logArg)}</div>
                  <div>−ln({f3(hd.logArg)}) = {f3(-Math.log(hd.logArg))}</div>
                  <div>(4 − 3.5 × {f3(hd.r)}) = {f3(4 - 3.5 * hd.r)} · (UF ÷ W) = {f1(ufVolume)} ÷ {postWeight} = {f3(ufVolume / postWeight)}</div>
                  <div>second term = {f3(4 - 3.5 * hd.r)} × {f3(ufVolume / postWeight)} = {f3((4 - 3.5 * hd.r) * (ufVolume / postWeight))}</div>
                  <div className="text-cyan-200">spKt/V = {f3(-Math.log(hd.logArg))} + {f3((4 - 3.5 * hd.r) * (ufVolume / postWeight))} = {f3(hd.spKtv)}</div>
                </>
              ) : (
                <div className="text-rose-300">R − 0.008·t = {f3(hd.logArg)} — not positive, so ln is undefined.</div>
              )}
              {hd.logValid ? (
                <>
                  <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">Rebound: eKt/V = spKt/V − (0.6 × spKt/V ÷ t) − 0.03</div>
                  <div>       = {f3(hd.spKtv)} − (0.6 × {f3(hd.spKtv)} ÷ {f2(hdHours)}) − 0.03</div>
                  <div>       = {f3(hd.spKtv)} − {f3((0.6 * hd.spKtv) / hdHours)} − 0.03</div>
                  <div className="text-amber-200">       = {f3(hd.eKtv)}</div>
                  <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">What that implies about the dialyser</div>
                  <div>V ≈ post-dialysis weight × TBW fraction = {postWeight} × {f2(tbwFraction)} = {f1(hd.v)} L</div>
                  <div>Kt = {f3(hd.spKtv)} × {f1(hd.v)} = {f1(hd.kt)} L</div>
                  <div>K = {f1(hd.kt)} L ÷ {f2(hdHours)} h = {f1((hd.kt / hdHours) * 1000 / 60)} mL/min mean urea clearance</div>
                </>
              ) : null}
            </div>
            {!hd.logValid ? (
              <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-3 text-[11px] leading-relaxed text-rose-100">
                Guard: the Daugirdas term ln(R − 0.008·t) requires R to exceed 0.008 × t. A post-dialysis
                urea of 0 mg/dL, or any very low post-dialysis value in a long session, drives the
                argument negative and the logarithm ceases to exist. That is not a rounding artefact — it
                means the second-generation formula has been pushed outside the range it approximates.
                Raise the post-BUN or shorten the session; a genuinely implausible ratio is a
                labelling or sampling error (post-dialysis samples must be taken with the blood pump
                stopped or by a slow-flow technique, or recirculation and access artefacts distort R).
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            <DataTable
              caption="Targets, and the trial that decided they are floors rather than goals"
              columns={[
                { key: 'metric', label: 'Metric' },
                { key: 'value', label: 'This session', align: 'right' },
                { key: 'min', label: 'Minimum', align: 'right' },
                { key: 'meets', label: 'Met' },
                { key: 'source', label: 'Source' },
              ]}
              rows={[
                { key: 'urr', metric: 'URR', value: `${f1(hd.urr)} %`, min: '65 %', meets: hd.urrMeets ? 'yes' : 'no', source: 'KDOQI 2006; older treatment target 70 %' },
                { key: 'sp', metric: 'Single-pool Kt/V, thrice weekly', value: f2(hd.spKtv), min: '1.20', meets: hd.spMeets ? 'yes' : 'no', source: 'KDOQI 2006 minimum; 2015 update withdrew the 1.40 target' },
                { key: 'ek', metric: 'Equilibrated Kt/V after rebound', value: f2(hd.eKtv), min: 'no published minimum', meets: 'n/a', source: 'Tattersall/Daugirdas rate-dependent correction' },
                { key: 'bi', metric: 'Single-pool Kt/V if this were twice weekly', value: f2(hd.spKtv), min: '1.70 per session', meets: Number.isFinite(hd.spKtv) && hd.spKtv >= 1.7 ? 'yes' : 'no', source: 'KDOQI 2015 update, twice-weekly schedule' },
                { key: 'clr', metric: 'Implied mean urea clearance', value: `${f1(hd.clearanceMlMin)} mL/min`, min: 'no target', meets: 'n/a', source: 'Derived: K = spKt/V × V ÷ t' },
              ]}
            />
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <Bar value={Math.min(Math.max(hd.urr / 100, 0), 1)} tone={hd.urrMeets ? 'ok' : 'warn'} label={`URR ${f1(hd.urr)} % against a minimum of 65 %`} />
              <Bar value={Math.min(Math.max(hd.spKtv / 2, 0), 1)} tone={hd.spMeets ? 'ok' : 'warn'} label={`spKt/V ${f2(hd.spKtv)} against a minimum of 1.20 (bar scaled to 2.00)`} />
              <Bar value={Math.min(Math.max(hd.eKtv / 2, 0), 1)} tone={Number.isFinite(hd.eKtv) && hd.eKtv >= 1.2 ? 'ok' : 'warn'} label={`eKt/V ${f2(hd.eKtv)} after rebound (same scale)`} />
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 text-[11px] leading-relaxed text-slate-300">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">The honesty layer</div>
              <p className="mt-2">
                <span className="font-medium text-slate-100">Single-pool Kt/V assumes the body is one well-mixed compartment with first-order kinetics.</span>
                It is not. Urea equilibrates between plasma and the intracellular space more slowly than
                the dialyser clears it, so the true post-dialysis urea measured 30–60 minutes later is
                higher than the one drawn at the needle, and the equilibrated Kt/V is systematically
                lower than the single-pool value. Here the gap is {Number.isFinite(hd.eKtv) && Number.isFinite(hd.spKtv) ? f2(hd.spKtv - hd.eKtv) : '—'}
                {` of a Kt/V unit, which is why every adequacy target expressed as spKt/V already contains that over-statement.`}
              </p>
              <p className="mt-2">
                <span className="font-medium text-slate-100">HEMO settled the question of going higher.</span>
                Eknoyan 2002 (NEJM 347:2010, n = 1846) randomised patients to a standard dose
                (spKt/V 1.25, URR 65 %) or a high dose (spKt/V 1.65, URR 75 %) and found no difference
                in all-cause mortality, hazard ratio 0.96 (95 % CI 0.83–1.10). KDOQI withdrew the 1.40
                treatment target in its 2015 update for that reason. So 1.20 and 65 % are floors below
                which something is wrong — a clotted access, recirculation, a shortened session, an
                under-sized dialyser — and not goals to aim above.
              </p>
              <p className="mt-2">
                <span className="font-medium text-slate-100">Kt/V is invalid in several common situations.</span>
                Short or very frequent sessions break the single-pool first-order assumption entirely,
                which is why twice-weekly dialysis carries its own much higher per-session minimum of
                1.70 rather than a lower one. Significant residual renal function adds clearance that
                Kt/V does not see, so a patient passing urine may be adequately dialysed at a Kt/V that
                would be inadequate in an anuric patient.
              </p>
              <p className="mt-2">
                <span className="font-medium text-slate-100">A low post-dialysis urea is not always good dialysis.</span>
                Urea generation depends on protein intake and catabolism. A malnourished, inflamed or
                sarcopenic patient generates little urea, so their pre-dialysis BUN is low and the ratio
                R looks excellent without the session having cleared much of anything. Adequacy has to be
                read alongside nutrition, dry weight, interdialytic weight gain and volume status — which
                is why the ultrafiltration term sits in the equation at all, and why a Kt/V number on its
                own is not a quality measure.
              </p>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Acid-base — the anion gap, its albumin correction, and whether the lungs have kept up"
        subtitle="Four separate questions: is there a gap, is the gap real, is the compensation appropriate, and do the three gas numbers agree with each other"
        right={
          <StatusBadge
            level={acid.compensated && acid.gasConsistent ? (hco3 < 22 ? 'warn' : 'ok') : 'crit'}
            doctor={`AG ${f1(acid.ag)} → corrected ${f1(acid.correctedAg)} · Δ-ratio ${f2(acid.ratio)} · expected PaCO₂ ${f0(acid.winterLow)}–${f0(acid.winterHigh)}`}
            patient={hco3 < 22
              ? 'Your blood is more acidic than it should be and your kidneys are not clearing the acid'
              : 'Your blood acid level is in the normal range'}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Sodium (Na⁺)" unit="mmol/L" value={na} min={100} max={160} onChange={setNa} />
            <Slider label="Chloride (Cl⁻)" unit="mmol/L" value={cl} min={75} max={130} onChange={setCl} />
            <Slider label="Bicarbonate (HCO₃⁻)" unit="mmol/L" value={hco3} min={4} max={40} step={0.5} onChange={setHco3} />
            <Slider label="Albumin" unit="g/dL" value={albuminGdl} min={1} max={5} step={0.1} onChange={setAlbuminGdl} />
            <Slider label="PaCO₂ (measured on the gas)" unit="mmHg" value={paco2} min={10} max={80} onChange={setPaco2} />
            <Slider label="pH (measured on the gas)" unit="" value={ph} min={6.8} max={7.8} step={0.01} onChange={setPh} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-400">1 · Anion gap</div>
              <div>AG = Na − (Cl + HCO₃) = {na} − ({cl} + {f1(hco3)}) = {na} − {f1(cl + hco3)}</div>
              <div className="text-cyan-200">   = {f1(acid.ag)} mmol/L   (reference 12 with modern electrodes)</div>

              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">2 · Albumin correction — albumin carries most of the unmeasured anions</div>
              <div>corrected AG = AG + 2.5 × (4.0 − albumin)</div>
              <div>             = {f1(acid.ag)} + 2.5 × (4.0 − {f1(albuminGdl)})</div>
              <div>             = {f1(acid.ag)} + 2.5 × {f1(4.0 - albuminGdl)} = {f1(acid.ag)} + {f1(acid.correction)}</div>
              <div className="text-cyan-200">             = {f1(acid.correctedAg)} mmol/L</div>

              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">3 · Delta-delta ratio</div>
              <div>ΔAG   = corrected AG − 12 = {f1(acid.correctedAg)} − 12 = {f1(acid.deltaAg)}</div>
              <div>ΔHCO₃ = 24 − measured HCO₃ = 24 − {f1(hco3)} = {f1(acid.deltaHco3)}</div>
              <div className="text-cyan-200">ratio = {f1(acid.deltaAg)} ÷ {f1(acid.deltaHco3)} = {f2(acid.ratio)}</div>

              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">4 · Winter's formula — expected respiratory compensation</div>
              <div>expected PaCO₂ = 1.5 × HCO₃ + 8 ± 2 = 1.5 × {f1(hco3)} + 8 = {f1(acid.winterExpected)} ± 2</div>
              <div className={acid.compensated ? 'text-emerald-300' : 'text-rose-300'}>band {f0(acid.winterLow)}–{f0(acid.winterHigh)} mmHg; measured {paco2} mmHg → {acid.compensated ? 'inside the band' : 'outside the band'}</div>

              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">5 · Henderson internal-consistency check</div>
              <div>[H⁺] = 24 × PaCO₂ ÷ HCO₃ = 24 × {paco2} ÷ {f1(hco3)} = {f1(acid.hPlus)} nmol/L</div>
              <div>pH = −log₁₀({f1(acid.hPlus)} × 10⁻⁹) = {f2(acid.expectedPh)}</div>
              <div className={acid.gasConsistent ? 'text-emerald-300' : 'text-amber-300'}>measured pH {f2(ph)} → discrepancy {f2(acid.phDelta)} ({acid.gasConsistent ? 'consistent' : 'inconsistent'})</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${acid.tone === 'crit' ? 'border-rose-500/50 bg-rose-500/10 text-rose-100' : acid.tone === 'warn' ? 'border-amber-500/50 bg-amber-500/10 text-amber-100' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'}`}>
              <span className="font-medium">{acid.classification}</span>
            </div>
            <DataTable
              caption="Delta-ratio bands and what each one means"
              columns={[
                { key: 'band', label: 'ΔAG ÷ ΔHCO₃' },
                { key: 'meaning', label: 'Interpretation' },
                { key: 'this', label: 'This patient' },
              ]}
              rows={[
                { key: 'low', band: 'below 0.4', meaning: 'Predominantly a hyperchloraemic normal-anion-gap acidosis with a small gap component', this: acid.ratioValid && acid.ratio < 0.4 ? '← here' : '' },
                { key: 'mixed', band: '0.4 – 0.8', meaning: 'Mixed high-anion-gap and normal-anion-gap metabolic acidosis', this: acid.ratioValid && acid.ratio >= 0.4 && acid.ratio <= 0.8 ? '← here' : '' },
                { key: 'lean', band: '0.8 – 1.0', meaning: 'Mixed picture leaning towards a pure high-anion-gap acidosis', this: acid.ratioValid && acid.ratio > 0.8 && acid.ratio < 1 ? '← here' : '' },
                { key: 'pure', band: '1.0 – 2.0', meaning: 'Pure high-anion-gap metabolic acidosis', this: acid.ratioValid && acid.ratio >= 1 && acid.ratio <= 2 ? '← here' : '' },
                { key: 'high', band: 'above 2.0', meaning: 'A superimposed metabolic alkalosis, or a pre-existing compensated respiratory acidosis', this: acid.ratioValid && acid.ratio > 2 ? '← here' : '' },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Why the albumin correction changes the answer here.</span>
              Uncorrected, this gap of {f1(acid.ag)} mmol/L looks normal, and a normal gap in an acidotic
              patient sends you looking for a pure renal tubular or diarrhoeal cause. Albumin is the
              largest single contributor to the unmeasured anions, so at
              {` ${f1(albuminGdl)} g/dL the expected gap is depressed by roughly ${f1(acid.correction)} mmol/L`}
              and the corrected gap of {f1(acid.correctedAg)} is the one to interpret. Hypoalbuminaemia
              hides gap acidoses; that is the whole reason the correction exists.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">{acid.respiratory}</span>
              Winter's formula asks whether the lungs have lowered PaCO₂ by the amount a pure metabolic
              acidosis of this severity should provoke. A PaCO₂ above the band means the patient is also
              failing to ventilate — which in a drowsy, acidotic patient is an immediate airway and
              ventilation question, not a curiosity. A PaCO₂ below the band means a second, independent
              respiratory alkalosis is driving the breathing.
            </div>
            {!acid.gasConsistent ? (
              <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                The Henderson check has fired. The pH, PaCO₂ and bicarbonate on a single sample are not
                independent — any two determine the third — so a discrepancy of {f2(acid.phDelta)} pH units
                means one of the three reported numbers is wrong, not that a fourth disorder exists. Check
                for a venous rather than arterial sample, an air bubble, a delayed or un-iced specimen,
                an analyser calibration flag, or a bicarbonate that has been calculated rather than
                measured. Resolve this before acting on any of the three.
              </div>
            ) : null}
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 text-[11px] leading-relaxed text-slate-300">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">The CKD-specific action</div>
              <p className="mt-2">
                KDIGO 2012 recommendation 3.3.1 (grade 2B): in people with CKD and a serum bicarbonate
                persistently below 22.0 mmol/L, give oral bicarbonate supplementation to maintain the
                bicarbonate within the normal range, unless contraindicated. This patient is at
                {` ${f1(hco3)} mmol/L, so the recommendation applies.`}
                Chronic metabolic acidosis in CKD is not just a number — it drives muscle proteolysis,
                bone buffering and demineralisation, insulin resistance, and progression of the kidney
                disease itself through ammoniagenesis and complement activation in the remaining
                nephrons.
              </p>
              <p className="mt-2">
                The trade-offs are real and belong in the same sentence as the recommendation. Sodium
                bicarbonate delivers a sodium load — 8.4 % solution contains 1000 mg of sodium per 10 mL,
                roughly 43 mmol — which worsens volume overload, hypertension and oedema in exactly the
                patients most likely to have them. It can worsen hypokalaemia and hypocalcaemia, and it
                can precipitate in infusion lines. The UBI study (Di Iorio 2019, J Nephrol 32:983,
                PMID 31598912) is the largest randomised pragmatic trial of sodium bicarbonate in CKD
                stages 3 to 5 without advanced heart failure and reported that treatment delayed
                progression; smaller earlier randomised work (de Brito-Ashurst 2009) pointed the same
                way. Neither is large enough to settle mortality, and neither enrolled patients with
                decompensated heart failure, which is where the sodium load matters most.
              </p>
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Causes of a high-anion-gap metabolic acidosis are listed here qualitatively and not
                attributed, because attributing them requires measurements this page does not take:
                lactate, beta-hydroxybutyrate, salicylate, paracetamol-derived 5-oxoproline, methanol
                and ethylene glycol metabolites, and the retained sulphate, phosphate and hippurate of
                uraemia. In CKD G4–G5 the usual picture is exactly the mixed one shown here — a modest
                gap from retained unmeasured anions layered on a hyperchloraemic component from impaired
                ammoniagenesis. The Stewart physicochemical approach (strong-ion difference, strong-ion
                gap, total weak-acid concentration) is a legitimate alternative decomposition and is
                deliberately not implemented here; see the final card.
              </p>
            ) : null}
          </div>
        </div>
      </SectionCard>

      {/* CHUNK_JSX */}
    </PageShell>
  );
}
