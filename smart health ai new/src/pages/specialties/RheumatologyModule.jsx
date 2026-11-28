/**
 * Rheumatology & clinical immunology module (`/modules/rheumatology`) — a
 * standalone page of the 13-module clinical suite, modelled line for line on
 * the verified exemplar `src/pages/specialties/CardiologyModule.jsx`: same
 * Toggle/Slider atoms, same section rhythm, same doctor/patient dual lens,
 * same habit of showing the arithmetic rather than the answer.
 *
 * ══ WHAT IS ACTUALLY COMPUTED, AND THE PUBLISHED SOURCE OF EVERY NUMBER ══
 *
 * 1. FOUR RHEUMATOID-ARTHRITIS DISEASE-ACTIVITY INDICES ON ONE SHARED INPUT
 *    SET — tender joint count /28, swollen joint count /28, ESR in mm/h, CRP
 *    in mg/L, patient global 0–10, evaluator global 0–10. The four are built
 *    to be COMPARED, never averaged. Their disagreement is this page's spine.
 *      · DAS28-ESR — Prevoo MH et al. Arthritis Rheum 1995;38:44-48.
 *        0.56·√TJC28 + 0.28·√SJC28 + 0.70·ln(ESR) + 0.014·PtGA(0–100 mm).
 *        Cut-offs: remission < 2.6; low 2.6–3.2; moderate > 3.2 and ≤ 5.1;
 *        high > 5.1.
 *      · DAS28-CRP — Wells GA et al. Arthritis Care Res 2009;61(S11):S86-S92
 *        (validation of DAS28-CRP cut-points against the ACR/EULAR
 *        preliminary remission definition).
 *        0.56·√TJC28 + 0.28·√SJC28 + 0.36·ln(CRP+1) + 0.014·PtGA(0–100 mm)
 *        + 0.96. Cut-offs: remission < 2.6; low ≤ 3.2; moderate ≤ 5.1;
 *        high > 5.1.
 *      · CDAI — Aletaha D, Smolen J. Joint Bone Spine 2005;72:351-354.
 *        TJC28 + SJC28 + PtGA(0–10) + evaluator global(0–10); range 0–76.
 *        Remission ≤ 2.8; low ≤ 10; moderate ≤ 22; high > 22.
 *      · SDAI — Smolen JS et al. Ann Rheum Dis 2005;64:302-307.
 *        TJC28 + SJC28 + PtGA(0–10) + evaluator global(0–10) + CRP(mg/dL);
 *        range ≈ 0–86. Remission ≤ 3.3; low ≤ 11; moderate ≤ 26; high > 26.
 *    SCALE CONVERSIONS are printed long-hand on the page because getting them
 *    wrong is the commonest arithmetic error with these instruments: the
 *    globals are entered on a 0–10 scale and multiplied by 10 to give the
 *    0–100 mm visual analogue scale DAS28 requires, while CDAI and SDAI take
 *    the raw 0–10 value; and CRP enters SDAI in mg/dL (so mg/L ÷ 10) but
 *    enters DAS28-CRP in mg/L directly inside ln(CRP + 1).
 *    LOGARITHM GUARD: an ESR of 0 is reachable from the slider and ln(0) is
 *    −Infinity. The ESR is floored at 1 mm/h with Math.max(esr, 1) before the
 *    logarithm, and the substitution printed on the page shows ln(max(ESR,1))
 *    so the reader can see the guard fire. Flooring was chosen over adding 1
 *    because Prevoo's coefficient 0.70 was fitted to ln(ESR) of the raw value;
 *    switching to ln(ESR+1) would silently shift every score in the cohort.
 *    DAS28-CRP needs no such guard: ln(CRP+1) is the published form and is
 *    finite at CRP = 0 (it returns exactly 0).
 *
 * 2. THE EULAR RESPONSE CRITERIA GRID — van Gestel AM et al. Arthritis Rheum
 *    1996;39:34-40 (and Smolen's DAS28 response table). A 3×3 lookup on
 *    (ΔDAS28, current DAS28) returning Good / Moderate / No response. Rows and
 *    columns are clamped with Math.min/Math.max so no index can go
 *    out of bounds.
 *
 * 3. TREAT-TO-TARGET — Smolen JS et al. Ann Rheum Dis 2016;75:3-15 (EULAR
 *    recommendations for a treat-to-target strategy in RA, 2016 update).
 *    Implemented as a decision panel, not a score: stated target (remission,
 *    failing which low disease activity), assessment with a validated
 *    composite every 1–3 months in active disease and every 3–6 months once
 *    the target is sustained, change of therapy if there is no improvement by
 *    3 months or the target is not reached by 6 months. The csDMARD ladder
 *    carries the doses from Smolen JS et al. Ann Rheum Dis 2023;82:3-18 (EULAR
 *    RA management, 2022 update): methotrexate 10–15 mg once weekly escalated
 *    to 20–25 mg weekly over 4–6 weeks as tolerated, always with folic acid
 *    (typically 5 mg once weekly on a day other than the methotrexate day),
 *    subcutaneous methotrexate where oral absorption is incomplete or
 *    gastrointestinal intolerance caps the dose, and full blood count plus
 *    renal and liver function before each escalation. Triple therapy
 *    (methotrexate + sulfasalazine + hydroxychloroquine) is non-inferior to
 *    etanercept + methotrexate per RACAT (O'Dell JR et al. N Engl J Med
 *    2013;369:1909-1919, n = 353).
 *
 * 4. SLE — THE 2019 EULAR/ACR CLASSIFICATION CRITERIA as a weighted sum with
 *    a hard entry gate. Aringer M et al. Ann Rheum Dis 2019;78:1151-1159 (and
 *    Arthritis Rheumatol 2019;71:1400-1412). Entry: ANA ≥ 1:80 on HEp-2 cells
 *    or an equivalent positive test — without it the criteria must not be
 *    applied at all. Additive domains and their published weights:
 *    constitutional (unexplained fever 2); haematological (leukopenia 3,
 *    thrombocytopenia 4, autoimmune haemolysis 4); neuropsychiatric
 *    (delirium 2, psychosis 3, seizure 5); mucocutaneous (non-scarring
 *    alopecia 2, oral ulcers 2, subacute cutaneous or discoid lupus 4, acute
 *    cutaneous lupus 6); serosal (pleural or pericardial effusion 5, acute
 *    pericarditis 6); musculoskeletal (joint involvement 6); renal
 *    (proteinuria > 0.5 g/24 h 4, class II or V lupus nephritis 8, class III
 *    or IV lupus nephritis 10); antiphospholipid antibodies 2; complement
 *    (low C3 OR low C4 3, low C3 AND low C4 4); lupus-specific antibodies
 *    (anti-dsDNA 6, anti-Smith 6). WITHIN EACH DOMAIN ONLY THE HIGHEST-WEIGHTED
 *    ITEM COUNTS — implemented with a reduce that folds a running maximum, not
 *    a sum. A total ≥ 10 with at least one clinical criterion classifies.
 *    The naive sum of every ticked box is computed alongside and displayed,
 *    because that is the arithmetic trap and the reader should see how much it
 *    overstates. Comparator: SLICC 2012 — Petri M et al. Arthritis Rheum
 *    2012;64:2677-2686, requiring ≥ 4 of 17 items with ≥ 1 clinical and ≥ 1
 *    immunological, or biopsy-proven lupus nephritis with a positive ANA or
 *    anti-dsDNA alone. SLICC counts ITEMS (each finding family contributes at
 *    most one), while the 2019 criteria count DOMAIN MAXIMA; the two systems
 *    therefore disagree on the same patient, and the disagreement is shown.
 *
 * 5. APS — THE 2023 ACR/EULAR CLASSIFICATION CRITERIA, structure only.
 *    Putman MS et al. / Garcia D et al., Arthritis Rheumatol 2023 (published
 *    jointly Ann Rheum Dis 2023). Entry criterion: at least one of the six
 *    clinical domains (vascular thrombosis, pregnancy morbidity, cardiac valve
 *    disease, haematological/thrombocytopenia, livedo racemosa, neurological)
 *    PLUS at least one laboratory criterion — lupus anticoagulant, anticardio-
 *    lipin IgG/IgM ≥ 40 GPL/MPL or above the 99th percentile, or
 *    anti-β2-glycoprotein I IgG/IgM at the same thresholds — each positive on
 *    two or more occasions at least 12 weeks apart. The three published
 *    pregnancy-morbidity definitions are implemented verbatim.
 *    DELIBERATELY NOT IMPLEMENTED: the additive point weights of the six
 *    clinical and six laboratory domains, and therefore the total ≥ 3 score.
 *    Those weights could not be verified against the primary source in this
 *    build and transcribing them from memory would be inventing coefficients.
 *    The page says so explicitly, in the card, rather than faking a number.
 *    Triple positivity (LA + aCL + anti-β2GPI) is flagged because it
 *    identifies the highest-risk group for thrombosis and obstetric
 *    complications and drives more aggressive management.
 *
 * 6. GOUT — 2015 ACR/EULAR CRITERIA, Neogi T et al. Arthritis Rheum
 *    2015;67:1771-1782 (and Ann Rheum Dis 2015;74:1789-1798). Implemented:
 *    the entry criterion (≥ 1 episode of swelling, pain or tenderness in a
 *    peripheral joint or bursa), the sufficient criterion (monosodium urate
 *    crystals in a symptomatic joint or bursa, or tophus — which classifies
 *    outright without scoring), the serum-urate banding of the laboratory
 *    domain (4 to < 6 mg/dL = 1, 6 to < 8 = 2, 8 to < 10 = 3, ≥ 10 = 4), and
 *    the negative-scoring principle (an alternative diagnosis and a negative
 *    synovial-fluid crystal examination both subtract points).
 *    DELIBERATELY NOT IMPLEMENTED: the exact point weights of the clinical
 *    pattern-of-involvement, episode-characteristics and imaging items, and
 *    therefore the summed classification score and the probability bands. They
 *    could not be transcribed with certainty here; the page states which
 *    weights are missing instead of guessing them.
 *    Serum-urate units: 1 mg/dL = 59.48 µmol/L. Urate can be NORMAL or LOW
 *    during an acute flare, so it must be rechecked after the flare settles;
 *    and the 2015 criteria specify the value obtained when the patient was NOT
 *    on urate-lowering therapy — when the flag says otherwise the band is
 *    shown but marked as not scoreable.
 *    CREATININE CLEARANCE by Cockcroft-Gault (Cockcroft DW, Gault MH. Nephron
 *    1976;16:31-41; derivation cohort 236 men — the 0.85 female factor was not
 *    derived from women, which is stated on the page):
 *    CrCl = [(140 − age) × weight kg] / (72 × Scr mg/dL), × 0.85 if female,
 *    with Scr converted from µmol/L by ÷ 88.4. Both the weight and the
 *    creatinine denominators are guarded with Math.max(x, 1) so a zero cannot
 *    divide. This drives the colchicine dose consequence: colchicine is
 *    renally cleared and is a substrate of BOTH CYP3A4 and P-glycoprotein, so
 *    the dose is reduced below CrCl 30 mL/min and must never be combined with
 *    a strong CYP3A4 inhibitor (clarithromycin, itraconazole, a protease
 *    inhibitor) or with ciclosporin — the resulting accumulation causes fatal
 *    neuromyopathy and bone-marrow suppression.
 *    HLA-B*58:01 screening before allopurinol in people of Han Chinese,
 *    Korean, Thai and African-American ancestry per CPIC (Saito Y et al. Clin
 *    Pharmacol Ther 2013) and the ACR 2020 gout guideline (FitzGerald JD et
 *    al. Arthritis Care Res 2020;72:744-760); a positive result means
 *    allopurinol is contraindicated.
 *
 * 7. VASCULITIS AND ANCA — an interpretation grid, deliberately NOT a score.
 *    c-ANCA/anti-PR3 with granulomatosis with polyangiitis; p-ANCA/anti-MPO
 *    with microscopic polyangiitis and eosinophilic granulomatosis with
 *    polyangiitis; antigen specificity outranks the immunofluorescence
 *    pattern, so every positive IF must be confirmed by PR3 and MPO
 *    immunoassay; isolated p-ANCA without MPO specificity is frequently
 *    non-specific or drug-induced (hydralazine, propylthiouracil,
 *    levamisole-adulterated cocaine, minocycline, allopurinol, penicillamine,
 *    anti-TNF agents). ANCA positivity alone never establishes vasculitis and
 *    a negative ANCA does not exclude it. The 2022 ACR/EULAR classification
 *    criteria for the ANCA-associated vasculitides (Suppiah R et al. Ann Rheum
 *    Dis 2022;81:3-13 for GPA; Suppiah R et al. Ann Rheum Dis 2022;81:14-20
 *    for MPA; Grayson PC et al. Ann Rheum Dis 2022;81:21-30 for EGPA) are
 *    described qualitatively by their key discriminating items — nasal
 *    involvement, cartilage involvement, conductive hearing loss, asthma,
 *    blood eosinophil count, glomerulonephritis, PR3 versus MPO — and their
 *    point weights are NOT transcribed, because they could not be verified
 *    here and faking them would be worse than omitting them.
 *
 * 8. IMMUNODEFICIENCY AND IMMUNOGLOBULIN REPLACEMENT — the ten recognised
 *    warning signs for primary immunodeficiency as a scored checklist (the
 *    Jeffrey Modell Foundation / WHO list, also reproduced in the ACR and BSAC
 *    primary immunodeficiency guidance), an immunoglobulin interpretation
 *    panel against adult reference ranges (IgG 6.0–16.0 g/L, IgA 0.8–3.0 g/L,
 *    IgM 0.4–2.5 g/L), the functional vaccine-response test that actually
 *    settles the question (pre- and post-immunisation titres to pneumococcal
 *    polysaccharide and to a protein antigen such as tetanus, with a
 *    protective post-vaccination pneumococcal titre conventionally
 *    ≥ 1.3 µg/mL), and the replacement dose computed from the weight slider at
 *    the conventional 0.4–0.6 g/kg every 3–4 weeks intravenously with the
 *    subcutaneous weekly equivalent at roughly one quarter to one fifth of the
 *    monthly intravenous dose.
 *
 * 9. BIOLOGIC AND IMMUNOSUPPRESSANT SAFETY SCREENING — a checklist engine
 *    driven by toggles: what must be excluded before each drug class, with the
 *    reason. Latent tuberculosis before TNF blockade (IGRA or tuberculin skin
 *    test PLUS chest radiograph; reactivation risk highest with the monoclonal
 *    antibodies); hepatitis B serology including core antibody before TNF
 *    blockade and rituximab, because reactivation can be fulminant and needs
 *    prophylactic antiviral therapy; hepatitis C and HIV; no live vaccine
 *    within the preceding four weeks and none while immunosuppressed;
 *    immunoglobulin levels before rituximab, because hypogammaglobulinaemia is
 *    a late complication; TPMT activity or genotype and the NUDT15 variant in
 *    East Asian populations before azathioprine, because deficiency causes
 *    life-threatening myelosuppression (cross-referenced to the sibling
 *    pharmacogenomics module rather than duplicated). The interleukin-6 point
 *    closes the loop back to card one: tocilizumab suppresses CRP itself, so a
 *    normal CRP does NOT exclude infection or active disease, which makes
 *    DAS28-ESR and SDAI unreliable in these patients. The natalizumab-class
 *    lesson is stated generally: PML risk is stratified by JC virus antibody
 *    index, treatment duration and prior immunosuppressant exposure
 *    (Bloomgren G et al. Neurology 2015;84:871-880, TOUCH registry,
 *    n = 17 356 natalizumab-treated patients) and the existence of a
 *    risk-stratified monitoring schedule is the model for managing a serious
 *    drug-specific risk. Its incidence figures are NOT transcribed here.
 *
 * ══ WHAT IS DELIBERATELY NOT COMPUTED ANYWHERE ON THIS PAGE ══
 *  · No total classification score for APS 2023, gout 2015 or the 2022 ACR/
 *    EULAR ANCA-associated vasculitis criteria — weights not verifiable here.
 *  · No radiographic or ultrasound scoring (Sharp/van der Heijde, RAMRIS,
 *    OMERACT), no power Doppler synovitis quantification, no MRI.
 *  · No HAQ-DI or other patient-reported function score, no RAPID3, no
 *    Boolean 2.0 remission definition.
 *  · No FRAX or DXA interpretation: cumulative glucocorticoid exposure is
 *    computed and the fracture threshold stated, but the bone-density
 *    arithmetic belongs to the osteoporosis and geriatrics modules and is
 *    cross-referenced, not duplicated.
 *  · No TPMT/NUDT15 phenotype-to-dose algorithm: the requirement is stated
 *    and cross-referenced to the pharmacogenomics module.
 *  · No complement consumption kinetics, no anti-drug antibody or drug-level
 *    interpretation, no JAK-inhibitor cardiovascular/malignancy risk model
 *    (ORAL Surveillance deserves its own treatment).
 *  · Every patient here is synthetic, and the record is a deliberate composite
 *    carrying inputs for six instruments at once; no single real person
 *    presents this way, and the page says so in the inputs card.
 *  · Every rate in the rate table is a COHORT AVERAGE transcribed from a
 *    published table and labelled as such. Cells drawn from small or
 *    heterogeneous cohorts are marked "sparse".
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f0 = (n) => Math.round(Number(n)).toString();
const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);
const f4 = (n) => Number(n).toFixed(4);

/* a ratio that cannot divide by zero — used wherever a share of a score is % */
const share = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);

/* unit conversions, published values */
const UMOL_PER_MGDL_URATE = 59.48;
const UMOL_PER_MGDL_CREATININE = 88.4;
const DAYS_PER_MONTH = 30; // convention for cumulative exposure, stated as such

/* theoretical ceilings, derived from the published formulae so the bars cannot
   exceed 1.0: DAS28 with TJC28 = SJC28 = 28, ESR = 140, PtGA = 100 mm. */
const DAS28_ESR_CEILING = (0.56 * Math.sqrt(28)) + (0.28 * Math.sqrt(28)) + (0.70 * Math.log(140)) + (0.014 * 100);
const DAS28_CRP_CEILING = (0.56 * Math.sqrt(28)) + (0.28 * Math.sqrt(28)) + (0.36 * Math.log(251)) + (0.014 * 100) + 0.96;
const CDAI_CEILING = 76;
const SDAI_CEILING = 86;

/* ANA titres as an ordinal scale — a stepper, not a continuous slider, because
   immunofluorescence titres are doubling dilutions and nothing in between. */
const ANA_TITRES = [0, 40, 80, 160, 320, 640, 1280];
const IF_PATTERNS = ['negative', 'cytoplasmic', 'perinuclear', 'atypical'];
const TPMT_STATES = ['normal', 'intermediate', 'poor / absent'];

/* ---------------------------------------------- disease-activity banding */

const CATEGORY_RANK = { Remission: 0, Low: 1, Moderate: 2, High: 3 };

function das28EsrBand(v) {
  if (v < 2.6) return { label: 'Remission', tone: 'ok', rule: 'DAS28-ESR < 2.6' };
  if (v <= 3.2) return { label: 'Low', tone: 'info', rule: '2.6 ≤ DAS28-ESR ≤ 3.2' };
  if (v <= 5.1) return { label: 'Moderate', tone: 'warn', rule: '3.2 < DAS28-ESR ≤ 5.1' };
  return { label: 'High', tone: 'crit', rule: 'DAS28-ESR > 5.1' };
}

function das28CrpBand(v) {
  if (v < 2.6) return { label: 'Remission', tone: 'ok', rule: 'DAS28-CRP < 2.6' };
  if (v <= 3.2) return { label: 'Low', tone: 'info', rule: 'DAS28-CRP ≤ 3.2' };
  if (v <= 5.1) return { label: 'Moderate', tone: 'warn', rule: '3.2 < DAS28-CRP ≤ 5.1' };
  return { label: 'High', tone: 'crit', rule: 'DAS28-CRP > 5.1' };
}

function cdaiBand(v) {
  if (v <= 2.8) return { label: 'Remission', tone: 'ok', rule: 'CDAI ≤ 2.8' };
  if (v <= 10) return { label: 'Low', tone: 'info', rule: '2.8 < CDAI ≤ 10' };
  if (v <= 22) return { label: 'Moderate', tone: 'warn', rule: '10 < CDAI ≤ 22' };
  return { label: 'High', tone: 'crit', rule: 'CDAI > 22' };
}

function sdaiBand(v) {
  if (v <= 3.3) return { label: 'Remission', tone: 'ok', rule: 'SDAI ≤ 3.3' };
  if (v <= 11) return { label: 'Low', tone: 'info', rule: '3.3 < SDAI ≤ 11' };
  if (v <= 26) return { label: 'Moderate', tone: 'warn', rule: '11 < SDAI ≤ 26' };
  return { label: 'High', tone: 'crit', rule: 'SDAI > 26' };
}

/**
 * EULAR response criteria (van Gestel 1996) as a clamped 3×3 lookup.
 * Rows: current DAS28 ≤ 3.2 / > 3.2 and ≤ 5.1 / > 5.1.
 * Columns: ΔDAS28 ≤ 0.6 / > 0.6 and ≤ 1.2 / > 1.2.
 */
function eularResponse(delta, current) {
  const grid = [
    ['Moderate', 'Moderate', 'Good'],
    ['No response', 'Moderate', 'Moderate'],
    ['No response', 'No response', 'Moderate'],
  ];
  const row = Math.min(Math.max(current <= 3.2 ? 0 : current <= 5.1 ? 1 : 2, 0), 2);
  const col = Math.min(Math.max(delta <= 0.6 ? 0 : delta <= 1.2 ? 1 : 2, 0), 2);
  return grid[row][col];
}

/** Serum-urate banding of the 2015 ACR/EULAR gout laboratory domain. */
function urateBandPoints(mgDl) {
  if (mgDl < 4) return { points: 0, band: 'below 4 mg/dL — outside the scored range' };
  if (mgDl < 6) return { points: 1, band: '4 to < 6 mg/dL (0.24 to < 0.36 mmol/L)' };
  if (mgDl < 8) return { points: 2, band: '6 to < 8 mg/dL (0.36 to < 0.48 mmol/L)' };
  if (mgDl < 10) return { points: 3, band: '8 to < 10 mg/dL (0.48 to < 0.60 mmol/L)' };
  return { points: 4, band: '≥ 10 mg/dL (≥ 0.60 mmol/L)' };
}

/* -------------------------------------------------- published rate tables */

/**
 * Real published event rates and effect sizes used to turn a category on this
 * page into an absolute number. Every figure is a COHORT AVERAGE.
 *
 *  1. RACAT — O'Dell JR et al. N Engl J Med 2013;369:1909-1919. n = 353,
 *     double-blind double-dummy, MTX + sulfasalazine + hydroxychloroquine vs
 *     MTX + etanercept, 24 weeks. Mean DAS28 change −3.7 vs −4.0; the
 *     between-group difference of 0.33 sat inside the pre-specified
 *     non-inferiority margin of 0.60.
 *  2. Hydroxychloroquine retinopathy — Melles RB, Marmor MF. Ophthalmology
 *     2014;121:1299-1305. Kaiser Permanente, n = 17 742 hydroxychloroquine
 *     users. Overall prevalence 7.5 % beyond 5 years' exposure, approaching
 *     20 % after 20 years; risk rises sharply above 5.0 mg/kg of REAL body
 *     weight (not ideal body weight).
 *  3. 2019 EULAR/ACR SLE criteria performance — Aringer M et al. Ann Rheum Dis
 *     2019;78:1151-1159. Derivation cohort n = 1461 SLE and n = 1824
 *     comparators: sensitivity 96.1 %, specificity 93.4 %; SLICC 2012 83.8 % /
 *     78.0 %; ACR 1997 82.8 % / 92.3 %.
 *  4. Antiphospholipid antibody profile and event rate — Ruffatti A et al.
 *     Arthritis Care Res 2011;63:1412-1418. International carrier cohort,
 *     n ≈ 1000 aPL carriers: annual first-thrombosis rate ≈ 5.3 % in
 *     triple-positive carriers against ≈ 0.8 % in single-positive carriers.
 *     Figures approximate; the carrier cohorts are heterogeneous.
 *  5. Oral glucocorticoids and fracture — van Staa TP et al. J Bone Miner Res
 *     2000;15:993-1000. UK General Practice Research Database, ≈ 42 500 oral
 *     corticosteroid users against ≈ 20 000 controls. At ≥ 7.5 mg/day
 *     prednisolone equivalent: relative risk of vertebral fracture ≈ 5.2, hip
 *     fracture ≈ 2.3. Risk falls within months of stopping. Cohort sizes are
 *     approximate as published.
 *  6. ANCA negativity in biopsy-proven ANCA-associated vasculitis — Boomsma
 *     MM et al. Autoimmun Rev 2010;9:609-612 and Ntatsaki EE et al. Clin J Am
 *     Soc Nephrol 2014;9:1370-1378. Pooled cohort estimates, SPARSE AND
 *     HETEROGENEOUS CELLS: ≈ 10 % of all biopsy-proven AAV are ANCA-negative,
 *     rising to ≈ 30–40 % in limited or non-organ-threatening GPA.
 *  7. Allopurinol dose versus target attainment — Becker MA et al. Arthritis
 *     Rheum 2005;52:1037-1042, open-label dose-titration study (SMALL,
 *     SPARSE CELL): a fixed 300 mg/day leaves roughly half of patients above
 *     target, and titration to 600–800 mg/day raises attainment to about 70 %.
 *  8. Immunoglobulin replacement in CVID — SPARSE. Published series are small
 *     and mostly single-arm; the consistent finding is roughly an order-of-
 *     magnitude fall in the serious bacterial infection rate once replacement
 *     is adequate. No single pivotal trial exists, so no precise figure is
 *     asserted here.
 *  9. Progressive multifocal leukoencephalopathy on natalizumab — Bloomgren G
 *     et al. Neurology 2015;84:871-880 (TOUCH registry, n = 17 356). Cited for
 *     the STRUCTURE of risk stratification (JC virus antibody index ×
 *     treatment duration × prior immunosuppressant exposure); incidence
 *     figures are deliberately NOT transcribed into this build.
 */
const RATE_ROWS = [
  {
    key: 'racat',
    exposure: 'Triple therapy (MTX + sulfasalazine + hydroxychloroquine) vs MTX + etanercept',
    figure: 'mean DAS28 change −3.7 vs −4.0; difference 0.33, inside the 0.60 non-inferiority margin',
    cohort: 'RACAT, n = 353, 24 weeks',
    cite: "O'Dell 2013, N Engl J Med 369:1909",
    change: 'Cheap triple csDMARD therapy is a legitimate alternative to a biologic — see the ladder card',
  },
  {
    key: 'hcq',
    exposure: 'Hydroxychloroquine, > 5 years, above 5.0 mg/kg real body weight',
    figure: 'retinopathy prevalence 7.5 % beyond 5 years, approaching 20 % after 20 years',
    cohort: 'Kaiser Permanente, n = 17 742 users',
    cite: 'Melles & Marmor 2014, Ophthalmology 121:1299',
    change: 'Caps the hydroxychloroquine dose by REAL body weight and starts the eye-screening clock',
  },
  {
    key: 'sle',
    exposure: '2019 EULAR/ACR SLE criteria vs SLICC 2012',
    figure: 'sensitivity 96.1 % / specificity 93.4 % vs 83.8 % / 78.0 %',
    cohort: 'derivation cohort, n = 1461 SLE + 1824 comparators',
    cite: 'Aringer 2019, Ann Rheum Dis 78:1151',
    change: 'Explains why the two systems classify this same patient differently',
  },
  {
    key: 'apl',
    exposure: 'Triple-positive antiphospholipid antibody carrier',
    figure: '≈ 5.3 % first thrombosis per year vs ≈ 0.8 % in single-positive carriers',
    cohort: 'international carrier cohort, n ≈ 1000 (sparse, heterogeneous)',
    cite: 'Ruffatti 2011, Arthritis Care Res 63:1412',
    change: 'Turns "triple positive" from a label into an annual absolute risk',
  },
  {
    key: 'gc',
    exposure: 'Oral prednisolone ≥ 7.5 mg/day equivalent',
    figure: 'vertebral fracture RR ≈ 5.2, hip fracture RR ≈ 2.3; falls within months of stopping',
    cohort: 'UK GPRD, ≈ 42 500 users vs ≈ 20 000 controls (approximate n)',
    cite: 'van Staa 2000, J Bone Miner Res 15:993',
    change: 'Quantifies the cost of the bridging steroid in the glucocorticoid card',
  },
  {
    key: 'anca',
    exposure: 'ANCA-negative among biopsy-proven ANCA-associated vasculitis',
    figure: '≈ 10 % overall, ≈ 30–40 % in limited or non-organ-threatening GPA',
    cohort: 'pooled cohort estimates (SPARSE — heterogeneous definitions)',
    cite: 'Boomsma 2010; Ntatsaki 2014',
    change: 'Why a negative ANCA never excludes vasculitis on this page',
  },
  {
    key: 'allo',
    exposure: 'Allopurinol at a fixed 300 mg/day vs dose titration',
    figure: 'fixed dose reaches target in roughly half; titration to 600–800 mg reaches ≈ 70 %',
    cohort: 'open-label titration study (SMALL — sparse cell)',
    cite: 'Becker 2005, Arthritis Rheum 52:1037',
    change: 'Why the gout card titrates against urate instead of fixing a dose',
  },
  {
    key: 'ivig',
    exposure: 'Immunoglobulin replacement in CVID',
    figure: 'roughly an order-of-magnitude fall in serious bacterial infection rate once adequate',
    cohort: 'SPARSE — small single-arm series, no pivotal trial',
    cite: 'see doc comment 8',
    change: 'Why the dose is titrated to the infection rate, not to the IgG number',
  },
];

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

export default function RheumatologyModule() {
  const { isDoctor } = useRole();

  /* demographics and renal handling — shared by every instrument below */
  const [age, setAge] = useState(61);
  const [sex, setSex] = useState('female');
  const [weight, setWeight] = useState(74);
  const [creatinine, setCreatinine] = useState(96);

  /* the shared RA input set that drives all four indices at once */
  const [tjc, setTjc] = useState(6);
  const [sjc, setSjc] = useState(5);
  const [esr, setEsr] = useState(8);
  const [crp, setCrp] = useState(2);
  const [ptga, setPtga] = useState(7);
  const [evlga, setEvlga] = useState(5);
  const [onIl6, setOnIl6] = useState(true);
  const [footActive, setFootActive] = useState(true);
  const [anaemia, setAnaemia] = useState(true);

  /* treat-to-target */
  const [monthsSinceChange, setMonthsSinceChange] = useState(7);
  const [targetChoice, setTargetChoice] = useState('remission');
  const [baselineDas28, setBaselineDas28] = useState(5.4);
  const [baselineCdai, setBaselineCdai] = useState(28);

  /* csDMARD ladder, monitoring and glucocorticoids */
  const [mtxDose, setMtxDose] = useState(15);
  const [scMtx, setScMtx] = useState(false);
  const [folicAcid, setFolicAcid] = useState(true);
  const [tripleTherapy, setTripleTherapy] = useState(false);
  const [leflunomide, setLeflunomide] = useState(false);
  const [sulfasalazinePlanned, setSulfasalazinePlanned] = useState(false);
  const [hcqDose, setHcqDose] = useState(400);
  const [pregPlanning, setPregPlanning] = useState(false);
  const [predDose, setPredDose] = useState(7.5);
  const [predMonths, setPredMonths] = useState(5);

  /* SLE — 2019 EULAR/ACR items and the SLICC comparator */
  const [anaIndex, setAnaIndex] = useState(4);
  const [sleFever, setSleFever] = useState(false);
  const [sleLeukopenia, setSleLeukopenia] = useState(false);
  const [sleThrombocytopenia, setSleThrombocytopenia] = useState(false);
  const [sleAiha, setSleAiha] = useState(false);
  const [sleLymphopenia, setSleLymphopenia] = useState(true);
  const [sleDelirium, setSleDelirium] = useState(false);
  const [slePsychosis, setSlePsychosis] = useState(false);
  const [sleSeizure, setSleSeizure] = useState(false);
  const [sleAlopecia, setSleAlopecia] = useState(true);
  const [sleOralUlcers, setSleOralUlcers] = useState(true);
  const [sleDiscoid, setSleDiscoid] = useState(true);
  const [sleAcl, setSleAcl] = useState(false);
  const [sleEffusion, setSleEffusion] = useState(false);
  const [slePericarditis, setSlePericarditis] = useState(false);
  const [sleJoint, setSleJoint] = useState(false);
  const [sleProteinuria, setSleProteinuria] = useState(false);
  const [sleLnIIorV, setSleLnIIorV] = useState(false);
  const [sleLnIIIorIV, setSleLnIIIorIV] = useState(false);
  const [sleApl, setSleApl] = useState(true);
  const [sleLowC3orC4, setSleLowC3orC4] = useState(true);
  const [sleLowC3andC4, setSleLowC3andC4] = useState(false);
  const [sleDsdna, setSleDsdna] = useState(false);
  const [sleSm, setSleSm] = useState(false);
  const [sleCoombs, setSleCoombs] = useState(false);

  /* APS — 2023 ACR/EULAR structure */
  const [apsVte, setApsVte] = useState(true);
  const [apsArterial, setApsArterial] = useState(false);
  const [apsMicro, setApsMicro] = useState(false);
  const [apsPregLoss10, setApsPregLoss10] = useState(false);
  const [apsPregPrem34, setApsPregPrem34] = useState(false);
  const [apsPregAbort3, setApsPregAbort3] = useState(false);
  const [apsValve, setApsValve] = useState(false);
  const [apsThrombocytopenia, setApsThrombocytopenia] = useState(false);
  const [apsLivedo, setApsLivedo] = useState(false);
  const [apsNeuro, setApsNeuro] = useState(false);
  const [apsLa, setApsLa] = useState(true);
  const [apsAclIgG, setApsAclIgG] = useState(true);
  const [apsAclIgM, setApsAclIgM] = useState(false);
  const [apsB2IgG, setApsB2IgG] = useState(false);
  const [apsB2IgM, setApsB2IgM] = useState(false);
  const [apsTwelveWeeks, setApsTwelveWeeks] = useState(true);

  /* gout */
  const [urate, setUrate] = useState(416);
  const [alloDose, setAlloDose] = useState(100);
  const [flaresYear, setFlaresYear] = useState(3);
  const [goutEntry, setGoutEntry] = useState(true);
  const [goutMsu, setGoutMsu] = useState(false);
  const [goutTophus, setGoutTophus] = useState(false);
  const [goutFlareNow, setGoutFlareNow] = useState(false);
  const [goutOnUlt, setGoutOnUlt] = useState(true);
  const [goutAltDx, setGoutAltDx] = useState(false);
  const [goutSynovialNeg, setGoutSynovialNeg] = useState(false);
  const [goutDoubleContour, setGoutDoubleContour] = useState(false);
  const [goutXrayDamage, setGoutXrayDamage] = useState(false);
  const [goutHlaTested, setGoutHlaTested] = useState(false);
  const [goutHlaPositive, setGoutHlaPositive] = useState(false);
  const [goutProphylaxis, setGoutProphylaxis] = useState(false);
  const [goutStrongInhibitor, setGoutStrongInhibitor] = useState(false);

  /* vasculitis and ANCA */
  const [ancaPattern, setAncaPattern] = useState('cytoplasmic');
  const [ancaPr3, setAncaPr3] = useState(true);
  const [ancaMpo, setAncaMpo] = useState(false);
  const [ancaDrugExposure, setAncaDrugExposure] = useState(false);
  const [ancaBiopsy, setAncaBiopsy] = useState(false);
  const [vNasal, setVNasal] = useState(true);
  const [vCartilage, setVCartilage] = useState(false);
  const [vHearingLoss, setVHearingLoss] = useState(false);
  const [vAsthma, setVAsthma] = useState(false);
  const [vEosinophilia, setVEosinophilia] = useState(false);
  const [vGlomerulonephritis, setVGlomerulonephritis] = useState(true);

  /* immunodeficiency and immunoglobulin replacement */
  const [igg, setIgg] = useState(3.4);
  const [iga, setIga] = useState(0.15);
  const [igm, setIgm] = useState(0.25);
  const [poorPneumo, setPoorPneumo] = useState(true);
  const [poorTetanus, setPoorTetanus] = useState(true);
  const [onIgReplacement, setOnIgReplacement] = useState(false);
  const [pidEar, setPidEar] = useState(true);
  const [pidSinus, setPidSinus] = useState(true);
  const [pidAntibiotics, setPidAntibiotics] = useState(true);
  const [pidPneumonia, setPidPneumonia] = useState(true);
  const [pidFailureToThrive, setPidFailureToThrive] = useState(false);
  const [pidAbscess, setPidAbscess] = useState(false);
  const [pidThrush, setPidThrush] = useState(false);
  const [pidIvAbx, setPidIvAbx] = useState(true);
  const [pidDeep, setPidDeep] = useState(false);
  const [pidFamily, setPidFamily] = useState(false);

  /* biologic and immunosuppressant screening */
  const [planTnf, setPlanTnf] = useState(true);
  const [planRituximab, setPlanRituximab] = useState(false);
  const [planAzathioprine, setPlanAzathioprine] = useState(false);
  const [tbScreened, setTbScreened] = useState(true);
  const [tbPositive, setTbPositive] = useState(false);
  const [cxrDone, setCxrDone] = useState(true);
  const [hbsagPositive, setHbsagPositive] = useState(false);
  const [antiHbcPositive, setAntiHbcPositive] = useState(false);
  const [hcvPositive, setHcvPositive] = useState(false);
  const [hivPositive, setHivPositive] = useState(false);
  const [liveVaccine4wk, setLiveVaccine4wk] = useState(false);
  const [tpmtIndex, setTpmtIndex] = useState(0);
  const [nudt15Variant, setNudt15Variant] = useState(false);
  const [jcvIndex, setJcvIndex] = useState(0.6);
  const [natalizumabMonths, setNatalizumabMonths] = useState(14);
  const [priorImmuno, setPriorImmuno] = useState(false);

  const female = sex === 'female';
  const anaTitre = ANA_TITRES[Math.min(Math.max(anaIndex, 0), ANA_TITRES.length - 1)];
  const tpmt = TPMT_STATES[Math.min(Math.max(tpmtIndex, 0), TPMT_STATES.length - 1)];

  /* ============================================= renal / pharmacokinetics */

  const renal = useMemo(() => {
    const scrMgDl = Math.max(creatinine, 1) / UMOL_PER_MGDL_CREATININE;
    const wKg = Math.max(weight, 1);
    const numer = (140 - age) * wKg;
    const denom = 72 * scrMgDl;
    const crcl = denom > 0 ? (numer / denom) * (female ? 0.85 : 1) : 0;
    const stage = crcl >= 90 ? 'G1' : crcl >= 60 ? 'G2' : crcl >= 45 ? 'G3a'
      : crcl >= 30 ? 'G3b' : crcl >= 15 ? 'G4' : 'G5';
    return { scrMgDl, numer, denom, crcl, stage, colchicineReduce: crcl < 30, ckd4Plus: crcl < 30 };
  }, [age, weight, creatinine, female]);

  /* ============================== THE SPINE: four RA indices, one patient */

  const ra = useMemo(() => {
    /* --- explicit, printed scale conversions --- */
    const ptgaMm = ptga * 10;      // 0–10 → 0–100 mm VAS for DAS28
    const evlgaMm = evlga * 10;    // computed for completeness; DAS28 ignores it
    const crpMgDl = crp / 10;      // mg/L → mg/dL for SDAI

    /* --- guards --- */
    const esrGuarded = Math.max(esr, 1);   // ln(0) = −Infinity; floor at 1 mm/h
    const crpGuarded = Math.max(crp, 0);   // ln(CRP+1) is finite at 0 by construction
    const tjcGuarded = Math.max(tjc, 0);   // sqrt of a negative is NaN
    const sjcGuarded = Math.max(sjc, 0);

    const sqrtTjc = Math.sqrt(tjcGuarded);
    const sqrtSjc = Math.sqrt(sjcGuarded);

    const tTerm = 0.56 * sqrtTjc;
    const sTerm = 0.28 * sqrtSjc;
    const esrTerm = 0.70 * Math.log(esrGuarded);
    const pgTerm = 0.014 * ptgaMm;
    const crpTerm = 0.36 * Math.log(crpGuarded + 1);

    const das28Esr = tTerm + sTerm + esrTerm + pgTerm;
    const das28Crp = tTerm + sTerm + crpTerm + pgTerm + 0.96;
    const cdai = tjcGuarded + sjcGuarded + ptga + evlga;
    const sdai = cdai + crpMgDl;

    const bandEsr = das28EsrBand(das28Esr);
    const bandCrp = das28CrpBand(das28Crp);
    const bandCdai = cdaiBand(cdai);
    const bandSdai = sdaiBand(sdai);

    const four = [
      {
        key: 'esr', name: 'DAS28-ESR', value: das28Esr, band: bandEsr, ceiling: DAS28_ESR_CEILING,
        shown: f2(das28Esr), range: '0–9.3', cite: 'Prevoo 1995',
        labTerm: `0.70 × ln(max(${esr}, 1)) = ${f4(esrTerm)}`,
        driver: `ESR contributes ${f2(esrTerm)} of ${f2(das28Esr)} (${f1(share(esrTerm, das28Esr))} % of the total)`,
      },
      {
        key: 'crp', name: 'DAS28-CRP', value: das28Crp, band: bandCrp, ceiling: DAS28_CRP_CEILING,
        shown: f2(das28Crp), range: '0.96–8.8', cite: 'Wells 2009',
        labTerm: `0.36 × ln(${f1(crp)} + 1) = ${f4(crpTerm)}`,
        driver: `CRP contributes ${f2(crpTerm)} of ${f2(das28Crp)} (${f1(share(crpTerm, das28Crp))} % of the total)`,
      },
      {
        key: 'cdai', name: 'CDAI', value: cdai, band: bandCdai, ceiling: CDAI_CEILING,
        shown: f1(cdai), range: '0–76', cite: 'Aletaha & Smolen 2005',
        labTerm: 'no laboratory term at all',
        driver: `joint counts alone contribute ${f0(tjcGuarded + sjcGuarded)} of ${f1(cdai)} points (${f1(share(tjcGuarded + sjcGuarded, cdai))} %); the two globals contribute ${f1(ptga + evlga)}`,
      },
      {
        key: 'sdai', name: 'SDAI', value: sdai, band: bandSdai, ceiling: SDAI_CEILING,
        shown: f1(sdai), range: '0–86', cite: 'Smolen 2005',
        labTerm: `CRP ${f1(crp)} mg/L ÷ 10 = ${f2(crpMgDl)} mg/dL, added as a raw linear term`,
        driver: `joint counts contribute ${f0(tjcGuarded + sjcGuarded)} of ${f1(sdai)}; CRP contributes only ${f2(crpMgDl)}`,
      },
    ];

    const ranked = four.map((f) => ({ ...f, rank: CATEGORY_RANK[f.band.label] }));
    const maxRank = ranked.reduce((m, f) => Math.max(m, f.rank), 0);
    const minRank = ranked.reduce((m, f) => Math.min(m, f.rank), 3);
    const spread = maxRank - minRank;
    const worst = ranked.filter((f) => f.rank === maxRank).map((f) => f.name);
    const best = ranked.filter((f) => f.rank === minRank).map((f) => f.name);
    const distinct = [...new Set(ranked.map((f) => f.band.label))];

    /* treat-to-target arithmetic */
    const deltaDas28 = baselineDas28 - das28Esr;
    const deltaCdai = baselineCdai - cdai;
    const response = eularResponse(deltaDas28, das28Esr);
    const targetRank = targetChoice === 'remission' ? 0 : 1;
    const reachedCount = ranked.filter((f) => f.rank <= targetRank).length;
    const targetReached = reachedCount === 4;
    const decision = targetReached
      ? { tone: 'ok', headline: 'Target reached by all four indices', action: 'Sustain it. Extend assessment to every 3–6 months, and keep the stated target on the record. Do not de-escalate on the strength of this page.' }
      : monthsSinceChange < 3
        ? { tone: 'info', headline: 'Too early to judge — under 3 months since the last change', action: 'EULAR treat-to-target advises assessment with a validated composite every 1–3 months in active disease, but not a change of therapy before 3 months unless there is no improvement at all. Re-assess at 3 months.' }
        : monthsSinceChange >= 6
          ? { tone: 'crit', headline: 'Target not reached at 6 months — change therapy', action: 'EULAR treat-to-target: change therapy if the target has not been reached by 6 months. Escalate within the ladder, or move to a biologic/targeted synthetic agent once the pre-treatment screening card is satisfied.' }
          : { tone: 'warn', headline: 'Between 3 and 6 months — the improvement rule is what decides', action: response === 'No response' ? 'No EULAR response and 3 months have elapsed: change therapy now.' : `EULAR response is ${response}, so there is improvement. Continue, re-assess at 1–3 monthly intervals, and change if the target is still not reached at 6 months.` };
    const cadence = targetReached ? 'every 3–6 months (target sustained)' : 'every 1–3 months (active disease)';

    return {
      ptgaMm, evlgaMm, crpMgDl, esrGuarded, sqrtTjc, sqrtSjc,
      tTerm, sTerm, esrTerm, pgTerm, crpTerm,
      das28Esr, das28Crp, cdai, sdai,
      bandEsr, bandCrp, bandCdai, bandSdai,
      ranked, spread, maxRank, minRank, worst, best, distinct,
      deltaDas28, deltaCdai, response, targetRank, reachedCount, targetReached, decision, cadence,
    };
  }, [tjc, sjc, esr, crp, ptga, evlga, targetChoice, monthsSinceChange, baselineDas28, baselineCdai]);

  /* ============================================ SLE: 2019 criteria + SLICC */

  const sle = useMemo(() => {
    const entryMet = anaTitre >= 80;

    const domains = [
      { key: 'constitutional', name: 'Constitutional', clinical: true, items: [
        { label: 'Unexplained fever ≥ 38.3 °C', weight: 2, met: sleFever },
      ] },
      { key: 'haematological', name: 'Haematological', clinical: true, items: [
        { label: 'Leukopenia < 4 × 10⁹/L', weight: 3, met: sleLeukopenia },
        { label: 'Thrombocytopenia < 100 × 10⁹/L', weight: 4, met: sleThrombocytopenia },
        { label: 'Autoimmune haemolytic anaemia', weight: 4, met: sleAiha },
      ] },
      { key: 'neuropsychiatric', name: 'Neuropsychiatric', clinical: true, items: [
        { label: 'Delirium', weight: 2, met: sleDelirium },
        { label: 'Psychosis', weight: 3, met: slePsychosis },
        { label: 'Seizure', weight: 5, met: sleSeizure },
      ] },
      { key: 'mucocutaneous', name: 'Mucocutaneous', clinical: true, items: [
        { label: 'Non-scarring alopecia', weight: 2, met: sleAlopecia },
        { label: 'Oral ulcers', weight: 2, met: sleOralUlcers },
        { label: 'Subacute cutaneous or discoid lupus', weight: 4, met: sleDiscoid },
        { label: 'Acute cutaneous lupus', weight: 6, met: sleAcl },
      ] },
      { key: 'serosal', name: 'Serosal', clinical: true, items: [
        { label: 'Pleural or pericardial effusion', weight: 5, met: sleEffusion },
        { label: 'Acute pericarditis', weight: 6, met: slePericarditis },
      ] },
      { key: 'musculoskeletal', name: 'Musculoskeletal', clinical: true, items: [
        { label: 'Joint involvement — tenderness and swelling in ≥ 2 joints, or tenderness in ≥ 2 joints plus ≥ 30 min morning stiffness', weight: 6, met: sleJoint },
      ] },
      { key: 'renal', name: 'Renal', clinical: true, items: [
        { label: 'Proteinuria > 0.5 g/24 h', weight: 4, met: sleProteinuria },
        { label: 'Lupus nephritis class II or V', weight: 8, met: sleLnIIorV },
        { label: 'Lupus nephritis class III or IV', weight: 10, met: sleLnIIIorIV },
      ] },
      { key: 'apl', name: 'Antiphospholipid antibodies', clinical: false, items: [
        { label: 'Lupus anticoagulant, anticardiolipin or anti-β2-glycoprotein I positive', weight: 2, met: sleApl },
      ] },
      { key: 'complement', name: 'Complement proteins', clinical: false, items: [
        { label: 'Low C3 or low C4', weight: 3, met: sleLowC3orC4 },
        { label: 'Low C3 and low C4', weight: 4, met: sleLowC3andC4 },
      ] },
      { key: 'antibodies', name: 'Lupus-specific antibodies', clinical: false, items: [
        { label: 'Anti-double-stranded DNA', weight: 6, met: sleDsdna },
        { label: 'Anti-Smith', weight: 6, met: sleSm },
      ] },
    ];

    /* WITHIN-DOMAIN MAXIMUM via a fold — this is the arithmetic trap. A
       patient with both thrombocytopenia (4) and leukopenia (3) contributes
       4 to the total, never 7. The naive sum is carried alongside purely so
       the page can show how badly it overstates. */
    const folded = domains.reduce((acc, d) => {
      const ticked = d.items.filter((i) => i.met);
      const taken = ticked.reduce((m, i) => Math.max(m, i.weight), 0);
      const naive = ticked.reduce((s, i) => s + i.weight, 0);
      const winner = ticked.reduce((b, i) => (b === null || i.weight > b.weight ? i : b), null);
      return {
        total: acc.total + taken,
        naive: acc.naive + naive,
        clinicalPresent: acc.clinicalPresent || (d.clinical && taken > 0),
        tickedCount: acc.tickedCount + ticked.length,
        rows: [...acc.rows, {
          key: d.key,
          domain: d.name,
          ticked: ticked.length,
          taken,
          naive,
          winner: winner ? `${winner.label} (${winner.weight})` : '— none ticked —',
        }],
      };
    }, { total: 0, naive: 0, clinicalPresent: false, tickedCount: 0, rows: [] });

    const classified = entryMet && folded.total >= 10 && folded.clinicalPresent;
    const naiveWouldClassify = entryMet && folded.naive >= 10 && folded.clinicalPresent;

    /* SLICC 2012 — 17 items, each counted once, ≥ 4 items with ≥ 1 clinical and
       ≥ 1 immunological. Note SLICC counts ITEMS across families, so two
       findings that collapse into one 2019 domain still count as two here. */
    const slickClinical = [
      { key: 'acu', item: 'Acute cutaneous lupus (malar rash, bullous, toxic epidermal necrolysis-like, mucocutaneous)', met: sleAcl },
      { key: 'chr', item: 'Chronic cutaneous lupus (discoid, hypertrophic, panniculitis, mucosal, tumidus)', met: sleDiscoid },
      { key: 'ulc', item: 'Oral or nasal ulcers', met: sleOralUlcers },
      { key: 'alo', item: 'Non-scarring alopecia', met: sleAlopecia },
      { key: 'syn', item: 'Synovitis in ≥ 2 joints, or tenderness in ≥ 2 joints plus ≥ 30 min morning stiffness', met: sleJoint },
      { key: 'ser', item: 'Serositis (pleurisy > 1 day, pleural or pericardial effusion, rub, or pericardial pain)', met: sleEffusion || slePericarditis },
      { key: 'ren', item: 'Renal (urine protein/creatinine ratio or 24-h protein > 0.5 g, or red-cell casts)', met: sleProteinuria || sleLnIIorV || sleLnIIIorIV },
      { key: 'neu', item: 'Neurologic (seizure, psychosis, mononeuritis multiplex, myelitis, peripheral or cranial neuropathy, delirium)', met: sleDelirium || slePsychosis || sleSeizure },
      { key: 'aiha', item: 'Haemolytic anaemia', met: sleAiha },
      { key: 'wbc', item: 'Leukopenia < 4 × 10⁹/L or lymphopenia < 1 × 10⁹/L', met: sleLeukopenia || sleLymphopenia },
      { key: 'plt', item: 'Thrombocytopenia < 100 × 10⁹/L', met: sleThrombocytopenia },
    ];
    const slickImmuno = [
      { key: 'ana', item: 'ANA above the laboratory reference range (SLICC uses the lab threshold, not the 2019 gate of 1:80 on HEp-2)', met: anaTitre >= 40 },
      { key: 'dsdna', item: 'Anti-dsDNA above the laboratory reference range', met: sleDsdna },
      { key: 'sm', item: 'Anti-Smith positive', met: sleSm },
      { key: 'apl', item: 'Antiphospholipid antibody (lupus anticoagulant, false-positive RPR, anticardiolipin IgG/IgM, anti-β2GPI IgG/IgM)', met: sleApl },
      { key: 'comp', item: 'Low complement (low C3, low C4 or low CH50)', met: sleLowC3orC4 || sleLowC3andC4 },
      { key: 'coombs', item: 'Direct Coombs test positive in the absence of haemolytic anaemia', met: sleCoombs },
    ];
    const slickC = slickClinical.filter((r) => r.met).length;
    const slickI = slickImmuno.filter((r) => r.met).length;
    const slickTotal = slickC + slickI;
    const slickClassified = slickTotal >= 4 && slickC >= 1 && slickI >= 1;

    return {
      entryMet, anaTitre, domains, rows: folded.rows,
      total: folded.total, naive: folded.naive, clinicalPresent: folded.clinicalPresent,
      tickedCount: folded.tickedCount, classified, naiveWouldClassify,
      slickClinical, slickImmuno, slickC, slickI, slickTotal, slickClassified,
      discordant: classified !== slickClassified,
    };
  }, [anaTitre, sleFever, sleLeukopenia, sleThrombocytopenia, sleAiha, sleLymphopenia, sleDelirium,
    slePsychosis, sleSeizure, sleAlopecia, sleOralUlcers, sleDiscoid, sleAcl, sleEffusion,
    slePericarditis, sleJoint, sleProteinuria, sleLnIIorV, sleLnIIIorIV, sleApl, sleLowC3orC4,
    sleLowC3andC4, sleDsdna, sleSm, sleCoombs]);

  /* =============================================== APS: 2023 structure */

  const aps = useMemo(() => {
    const labs = [
      { key: 'la', marker: 'Lupus anticoagulant', positive: apsLa, note: 'Functional clotting assay; the single strongest predictor of thrombosis and obstetric events' },
      { key: 'aclg', marker: 'Anticardiolipin IgG ≥ 40 GPL or > 99th percentile', positive: apsAclIgG, note: 'Solid-phase ELISA; the threshold matters as much as the positivity' },
      { key: 'aclm', marker: 'Anticardiolipin IgM ≥ 40 MPL or > 99th percentile', positive: apsAclIgM, note: 'IgM-only positivity is weaker evidence and is often transient' },
      { key: 'b2g', marker: 'Anti-β2-glycoprotein I IgG ≥ 40 units or > 99th percentile', positive: apsB2IgG, note: 'More specific for pathogenic antibodies than anticardiolipin' },
      { key: 'b2m', marker: 'Anti-β2-glycoprotein I IgM ≥ 40 units or > 99th percentile', positive: apsB2IgM, note: 'Weaker evidence than the IgG isotype' },
    ];
    const positiveLabs = labs.filter((l) => l.positive);
    /* persistence: positive on two or more occasions at least 12 weeks apart.
       The 12-week rule exists because transient antibody positivity after an
       infection is common and clinically meaningless. */
    const persistent = apsTwelveWeeks && positiveLabs.length > 0;
    const families = [apsLa, apsAclIgG || apsAclIgM, apsB2IgG || apsB2IgM].filter(Boolean).length;
    const triplePositive = families === 3;

    const preg = [
      { key: 'p1', item: '≥ 1 unexplained death of a morphologically normal fetus at ≥ 10 weeks', met: apsPregLoss10 },
      { key: 'p2', item: '≥ 1 premature birth of a morphologically normal neonate before 34 weeks because of eclampsia, severe pre-eclampsia or recognised placental insufficiency', met: apsPregPrem34 },
      { key: 'p3', item: '≥ 3 unexplained consecutive spontaneous abortions before 10 weeks', met: apsPregAbort3 },
    ];
    const vascular = [
      { key: 'v1', item: 'Macrovascular venous thromboembolism without a provoking factor', met: apsVte },
      { key: 'v2', item: 'Macrovascular arterial thrombosis', met: apsArterial },
      { key: 'v3', item: 'Microvascular thrombosis (biopsy-proven)', met: apsMicro },
    ];

    const domains = [
      { key: 'vascular', name: 'Vascular thrombosis', present: vascular.some((v) => v.met), detail: vascular.filter((v) => v.met).map((v) => v.item) },
      { key: 'pregnancy', name: 'Pregnancy morbidity', present: preg.some((p) => p.met), detail: preg.filter((p) => p.met).map((p) => p.item) },
      { key: 'valve', name: 'Cardiac valve disease', present: apsValve, detail: apsValve ? ['valve thickening or vegetation on echocardiography'] : [] },
      { key: 'haem', name: 'Haematological (thrombocytopenia)', present: apsThrombocytopenia, detail: apsThrombocytopenia ? ['platelet count in the scored range'] : [] },
      { key: 'skin', name: 'Livedo racemosa', present: apsLivedo, detail: apsLivedo ? ['livedo racemosa on examination'] : [] },
      { key: 'neuro', name: 'Neurological', present: apsNeuro, detail: apsNeuro ? ['epilepsy, chorea or myelitis'] : [] },
    ];
    const clinicalPresent = domains.filter((d) => d.present).length;
    const entryMet = clinicalPresent >= 1 && persistent;

    return {
      labs, positiveLabs, persistent, families, triplePositive, preg, vascular,
      domains, clinicalPresent, entryMet,
    };
  }, [apsLa, apsAclIgG, apsAclIgM, apsB2IgG, apsB2IgM, apsTwelveWeeks, apsVte, apsArterial,
    apsMicro, apsPregLoss10, apsPregPrem34, apsPregAbort3, apsValve, apsThrombocytopenia,
    apsLivedo, apsNeuro]);

  /* ============================================================ gout */

  const gout = useMemo(() => {
    const urateMgDl = urate / UMOL_PER_MGDL_URATE;
    const band = urateBandPoints(urateMgDl);
    const scoreable = !goutOnUlt && !goutFlareNow;
    const severe = goutTophus || flaresYear >= 2;
    const targetUmol = severe ? 300 : 360;
    const targetMgDl = severe ? 5 : 6;
    const gapUmol = urate - targetUmol;
    const atTarget = urate < targetUmol;
    const startDose = renal.cdk4Plus ? 50 : 100;
    const fixed300 = alloDose === 300;
    const colchicine = renal.colchicineReduce || goutStrongInhibitor
      ? { tone: 'crit', text: renal.colchicineReduce && goutStrongInhibitor
        ? 'Both hazards present: creatinine clearance below 30 mL/min AND a strong CYP3A4 inhibitor. Colchicine is renally cleared and is a substrate of CYP3A4 and P-glycoprotein; this combination accumulates colchicine and can cause fatal neuromyopathy and bone-marrow suppression. Avoid colchicine; use a glucocorticoid-based prophylaxis instead and involve the specialist team.'
        : renal.colchicineReduce
          ? `Creatinine clearance ${f1(renal.crcl)} mL/min is below 30: reduce the prophylactic dose (for example 500 µg once daily rather than twice daily), lengthen the interval between treatment courses, and review it at every renal-function check. Below 10 mL/min or on dialysis, avoid it.`
          : `A strong CYP3A4 inhibitor is on board. Colchicine must NOT be combined with clarithromycin, itraconazole or a protease inhibitor, nor with ciclosporin (a P-glycoprotein inhibitor). Substitute the interacting drug or drop colchicine for this course.` }
      : { tone: 'ok', text: `Creatinine clearance ${f1(renal.crcl)} mL/min with no strong CYP3A4 or P-glycoprotein inhibitor: no renal dose reduction is required. Prophylaxis 500 µg once or twice daily for 3–6 months while urate is being titrated down.` };

    return {
      urateMgDl, band, scoreable, severe, targetUmol, targetMgDl, gapUmol, atTarget,
      startDose, fixed300, colchicine,
      sufficient: goutMsu || goutTophus,
      negatives: [goutAltDx, goutSynovialNeg].filter(Boolean).length,
    };
  }, [urate, goutOnUlt, goutFlareNow, goutTophus, flaresYear, alloDose, goutMsu,
    goutAltDx, goutSynovialNeg, renal.crcl, renal.colchicineReduce, renal.cdk4Plus,
    goutStrongInhibitor]);

  /* ====================================== therapy: ladder, HCQ, steroid */

  const therapy = useMemo(() => {
    const hcqMgPerKg = hcqDose / Math.max(weight, 1);
    const hcqCap = 5 * Math.max(weight, 1);
    const hcqOver = hcqMgPerKg > 5.0;
    const predDays = predMonths * DAYS_PER_MONTH;
    const predCumulative = predDose * predDays;
    const predFractureRisk = predDose >= 5 && predMonths >= 3;
    const mtxSubTherapeutic = mtxDose < 20;
    const mtxEscalationDue = !mtxSubTherapeutic ? false : true;
    const ivigLow = 0.4 * Math.max(weight, 1);
    const ivigHigh = 0.6 * Math.max(weight, 1);
    const scigLow = ivigLow / 5;
    const scigHigh = ivigHigh / 4;
    const folicOk = folicAcid;
    return {
      hcqMgPerKg, hcqCap, hcqOver, predDays, predCumulative, predFractureRisk,
      mtxSubTherapeutic, mtxEscalationDue, ivigLow, ivigHigh, scigLow, scigHigh, folicOk,
    };
  }, [hcqDose, weight, predDose, predMonths, mtxDose, folicAcid]);

  /* ============================================ vasculitis / ANCA grid */

  const vasculitis = useMemo(() => {
    const anyPositive = ancaPr3 || ancaMpo;
    const concordant = (ancaPattern === 'cytoplasmic' && ancaPr3 && !ancaMpo)
      || (ancaPattern === 'perinuclear' && ancaMpo && !ancaPr3);
    const isolatedPAnca = ancaPattern === 'perinuclear' && !ancaMpo;
    const phenotype = vAsthma && vEosinophilia
      ? 'Eosinophilic granulomatosis with polyangiitis pattern — asthma plus blood eosinophilia dominate'
      : ancaPr3 && (vNasal || vCartilage || vHearingLoss)
        ? 'Granulomatosis with polyangiitis pattern — PR3 specificity with upper-airway or otologic features'
        : ancaMpo && vGlomerulonephritis
          ? 'Microscopic polyangiitis pattern — MPO specificity with glomerulonephritis and no granulomatous feature'
          : anyPositive
            ? 'ANCA-positive without a discriminating organ pattern — the 2022 criteria need the full item set, which is not transcribed here'
            : 'ANCA-negative — does NOT exclude vasculitis, especially limited or renal-restricted disease';
    return { anyPositive, concordant, isolatedPAnca, phenotype };
  }, [ancaPr3, ancaMpo, ancaPattern, vNasal, vCartilage, vHearingLoss, vAsthma,
    vEosinophilia, vGlomerulonephritis]);

  /* ============================================ immunodeficiency panel */

  const immuno = useMemo(() => {
    const signs = [
      { key: 'ear', item: 'Two or more new ear infections within one year', met: pidEar },
      { key: 'sinus', item: 'Two or more new serious sinus infections within one year, or one severe', met: pidSinus },
      { key: 'abx', item: 'Two or more months on antibiotics with little effect', met: pidAntibiotics },
      { key: 'pneu', item: 'Two or more pneumonias within one year', met: pidPneumonia },
      { key: 'ftt', item: 'Failure of an infant to gain weight or grow normally', met: pidFailureToThrive },
      { key: 'abscess', item: 'Recurrent deep skin or organ abscesses', met: pidAbscess },
      { key: 'thrush', item: 'Persistent oral thrush or skin candidiasis beyond one year of age', met: pidThrush },
      { key: 'ivabx', item: 'Need for intravenous antibiotics to clear infections', met: pidIvAbx },
      { key: 'deep', item: 'Two or more deep-seated infections including septicaemia', met: pidDeep },
      { key: 'family', item: 'Family history of primary immunodeficiency', met: pidFamily },
    ];
    const count = signs.filter((s) => s.met).length;
    const lowIgG = igg < 6.0;
    const lowIgA = iga < 0.8;
    const lowIgM = igm < 0.4;
    const isolatedIgA = lowIgA && !lowIgG && !lowIgM;
    const pattern = lowIgG && lowIgA && lowIgM
      ? { label: 'Panhypogammaglobulinaemia — low IgG with low IgA and low IgM', tone: 'crit', logic: 'Suggests common variable immunodeficiency or another hypogammaglobulinaemia. Before labelling it CVID, exclude secondary causes: protein loss (nephrotic syndrome, protein-losing enteropathy), prior rituximab or other B-cell depletion, myeloma or CLL, and anticonvulsants. The functional vaccine response is what confirms it.' }
      : lowIgG && !lowIgA && !lowIgM
        ? { label: 'Isolated low IgG with normal IgA and IgM', tone: 'warn', logic: 'Consider an IgG subclass deficiency, a secondary loss, or early CVID. Total IgG can be normal in specific antibody deficiency, so the vaccine-response test decides, not the number.' }
        : isolatedIgA
          ? { label: 'Isolated low IgA', tone: 'info', logic: 'Common (roughly 1 in 600–700 in populations of European ancestry), often entirely asymptomatic, and must NEVER be treated with immunoglobulin replacement. It carries a transfusion-related anaphylaxis risk, so flag it on the record and use washed or IgA-depleted cellular products if transfusion is ever needed.' }
          : igg > 16.0 && !lowIgA && !lowIgM
            ? { label: 'Raised IgG with normal IgA and IgM', tone: 'info', logic: 'Points AWAY from CVID. Think chronic infection, autoimmune disease, sarcoidosis, chronic liver disease or a polyclonal hypergammaglobulinaemia; and remember that a raised polyclonal IgG raises the ESR, which inflates DAS28-ESR independently of joint disease.' }
            : { label: 'Immunoglobulins within the adult reference ranges', tone: 'ok', logic: 'Normal immunoglobulins do not exclude an antibody defect. With a suggestive infection history, check specific antibody deficiency (poor vaccine response with normal total IgG), complement deficiency, a phagocyte defect, or a structural airway cause.' };
    const functionalDefect = poorPneumo || poorTetanus;
    const replacementIndicated = lowIgG && functionalDefect;
    return {
      signs, count, lowIgG, lowIgA, lowIgM, isolatedIgA, pattern, functionalDefect,
      replacementIndicated,
    };
  }, [pidEar, pidSinus, pidAntibiotics, pidPneumonia, pidFailureToThrive, pidAbscess,
    pidThrush, pidIvAbx, pidDeep, pidFamily, igg, iga, igm, poorPneumo, poorTetanus]);

  /* ============================== biologic / immunosuppressant screening */

  const screening = useMemo(() => {
    const tbOk = tbScreened && cxrDone && !tbPositive;
    const hbvRisk = hbsagPositive || antiHbcPositive;
    const rows = [
      {
        key: 'tnf-tb', planned: planTnf, drug: 'TNF inhibitor',
        requirement: 'Latent tuberculosis excluded — interferon-gamma release assay OR tuberculin skin test, PLUS a chest radiograph',
        satisfied: tbOk, blocking: true,
        why: 'TNF blockade reactivates latent tuberculosis and the risk is highest with the monoclonal antibodies (infliximab, adalimumab) and lower with the soluble receptor etanercept. If the screen is positive, start rifampicin or isoniazid prophylaxis and delay the biologic until at least 4 weeks of prophylaxis have been taken.',
      },
      {
        key: 'tnf-hbv', planned: planTnf, drug: 'TNF inhibitor',
        requirement: 'Hepatitis B serology including anti-HBc (HBsAg, anti-HBc ± anti-HBs)',
        satisfied: !hbvRisk, blocking: true,
        why: 'Reactivation can be fulminant and fatal. Isolated anti-HBc positivity is not a contraindication but usually needs prophylactic antiviral therapy or very close HBV DNA monitoring; HBsAg positivity needs prophylaxis before the first dose.',
      },
      {
        key: 'tnf-hcv', planned: planTnf, drug: 'TNF inhibitor',
        requirement: 'Hepatitis C antibody status',
        satisfied: !hcvPositive, blocking: false,
        why: 'Not an absolute contraindication, but untreated viraemic hepatitis C should be treated with direct-acting antivirals, usually before or alongside the biologic.',
      },
      {
        key: 'tnf-hiv', planned: planTnf, drug: 'TNF inhibitor',
        requirement: 'HIV status',
        satisfied: !hivPositive, blocking: false,
        why: 'Well-controlled HIV is not a contraindication, but the CD4 count and viral load must be documented and the infection team involved before immunosuppression.',
      },
      {
        key: 'tnf-live', planned: planTnf, drug: 'TNF inhibitor',
        requirement: 'No live vaccine within the preceding 4 weeks',
        satisfied: !liveVaccine4wk, blocking: true,
        why: 'Live vaccines given within 4 weeks of starting immunosuppression can cause vaccine-strain disease. Bring all inactivated vaccines up to date BEFORE starting; responses are blunted once immunosuppressed.',
      },
      {
        key: 'rtx-hbv', planned: planRituximab, drug: 'Rituximab',
        requirement: 'HBsAg AND anti-HBc before the first infusion',
        satisfied: planRituximab ? !hbvRisk : true, blocking: true,
        why: 'B-cell depletion causes delayed, sometimes fatal hepatitis B reactivation, including in isolated anti-HBc positivity. Prophylactic antiviral therapy is required and must continue for at least 12 months after the last infusion.',
      },
      {
        key: 'rtx-ig', planned: planRituximab, drug: 'Rituximab',
        requirement: 'Baseline serum immunoglobulin levels (IgG, IgA, IgM)',
        satisfied: planRituximab ? !immuno.lowIgG : true, blocking: false,
        why: `Hypogammaglobulinaemia is a recognised late complication of rituximab and predicts infection. Current IgG ${f1(igg)} g/L (reference 6.0–16.0). Repeat levels if infections recur.`,
      },
      {
        key: 'aza-tpmt', planned: planAzathioprine, drug: 'Azathioprine',
        requirement: 'TPMT activity or genotype, and NUDT15 genotyping in East Asian populations',
        satisfied: planAzathioprine ? tpmt === 'normal' && !nudt15Variant : true, blocking: true,
        why: `TPMT ${tpmt}${nudt15Variant ? ' with a NUDT15 variant' : ''}. Deficiency causes life-threatening myelosuppression; a reduced starting dose or an alternative agent is required. The full phenotype-to-dose algorithm belongs to the pharmacogenomics module — it is cross-referenced here, not duplicated.`,
      },
      {
        key: 'il6-crp', planned: onIl6, drug: 'Tocilizumab / IL-6 blockade',
        requirement: 'Recognise that CRP is suppressed BY THE DRUG ITSELF',
        satisfied: true, blocking: false,
        why: 'IL-6 blockade abolishes the hepatic acute-phase response. A normal CRP does NOT exclude infection, and it does not exclude active joint disease. This is precisely why DAS28-ESR and SDAI become unreliable in these patients and why the CDAI, which needs no laboratory, is the honest index here — it closes the loop back to the first card.',
      },
      {
        key: 'live-all', planned: planTnf || planRituximab || planAzathioprine || onIl6, drug: 'Any biologic or immunosuppressant',
        requirement: 'No live vaccines while immunosuppressed',
        satisfied: !liveVaccine4wk, blocking: true,
        why: 'Live attenuated vaccines (MMR, varicella, yellow fever, live zoster, oral polio, BCG) are contraindicated during immunosuppression and for a washout period afterwards. Inactivated influenza and pneumococcal vaccination should be given, ideally before starting, accepting that titres will be lower.',
      },
    ];
    const active = rows.filter((r) => r.planned);
    const unmet = active.filter((r) => !r.satisfied);
    const blockingUnmet = unmet.filter((r) => r.blocking);
    const tone = blockingUnmet.length > 0 ? 'crit' : unmet.length > 0 ? 'warn' : active.length === 0 ? 'info' : 'ok';

    /* PML risk stratification — structure only, incidence deliberately not
       transcribed. Bloomgren 2015, TOUCH registry, n = 17 356. */
    const pmlTier = jcvIndex <= 0.2
      ? 'Tier 1 — JC virus antibody index very low or negative; the lowest published stratum'
      : jcvIndex <= 0.9 && !priorImmuno && natalizumabMonths <= 24
        ? 'Tier 2 — low index, no prior immunosuppressant, ≤ 24 months; low stratum'
        : jcvIndex <= 1.5 && natalizumabMonths <= 24
          ? 'Tier 3 — intermediate index or longer exposure; intermediate stratum'
          : 'Tier 4 — index above 1.5 with prior immunosuppressant exposure and more than 24 months of treatment; the highest published stratum';

    return { rows, active, unmet, blockingUnmet, tone, pmlTier };
  }, [planTnf, planRituximab, planAzathioprine, onIl6, tbScreened, tbPositive, cxrDone,
    hbsagPositive, antiHbcPositive, hcvPositive, hivPositive, liveVaccine4wk, tpmt,
    nudt15Variant, igg, immuno.lowIgG, jcvIndex, natalizumabMonths, priorImmuno]);

  return (
    <PageShell
      kicker="Module · Rheumatology & clinical immunology"
      title="Rheumatology — inflammation, autoimmunity, crystals and immune failure"
      doctorLead="Six decision problems on one synthetic composite record. The spine is four rheumatoid-arthritis disease-activity indices computed from one shared input set and shown disagreeing by a whole category, with the mechanism named. Around it: EULAR treat-to-target and the csDMARD ladder with real doses, the 2019 EULAR/ACR SLE classification criteria against the SLICC 2012 comparator, the 2023 ACR/EULAR APS structure, 2015 ACR/EULAR gout with a Cockcroft-Gault-driven colchicine trap, an ANCA interpretation grid, primary immunodeficiency with replacement dosing, and a pre-biologic screening engine."
      patientLead="This page works out how active an inflammatory arthritis really is, and shows something important: four widely used scoring systems can look at the same person and disagree about whether the disease is quiet or severe. It also covers lupus scoring, clotting-risk antibodies, gout and its safe dosing, blood-vessel inflammation, a weak immune system, and the safety checks needed before starting a biologic. Every number is shown with its working."
      guidance="Move the sliders to see how each score changes. Nothing here starts, stops or doses a medicine. If you have been told your arthritis is in remission but your joints still swell, or you feel worse than a blood test suggests, that is a real and recognised problem — bring this page to your rheumatology appointment and ask which score your team uses and why."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">DAS28-ESR · DAS28-CRP · CDAI · SDAI</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">EULAR treat-to-target</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">2019 EULAR/ACR SLE · SLICC 2012</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">2023 ACR/EULAR APS</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">2015 ACR/EULAR gout</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ANCA grid · PID · pre-biologic screen</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="DAS28-ESR"
          value={ra.ranked[0].shown}
          unit="/ 9.3"
          ci={ra.bandEsr.rule}
          doctorNote={`${ra.ranked[0].driver}. Inflated by anaemia of chronic disease, age, female sex and polyclonal gammopathy; suppressed by IL-6 or TNF blockade.`}
          patientNote={`The older blood-based score says: ${ra.bandEsr.label.toLowerCase()} disease activity`}
          tone={ra.bandEsr.tone}
        />
        <StatCard
          label="DAS28-CRP"
          value={ra.ranked[1].shown}
          unit="/ 8.8"
          ci={ra.bandCrp.rule}
          doctorNote={`${ra.ranked[1].driver}. Less influenced by age and sex than ESR, but still inherits every CRP confounder.`}
          patientNote={`The CRP version of the same score says: ${ra.bandCrp.label.toLowerCase()} disease activity`}
          tone={ra.bandCrp.tone}
        />
        <StatCard
          label="CDAI"
          value={ra.ranked[2].shown}
          unit="/ 76"
          ci={ra.bandCdai.rule}
          doctorNote={`${ra.ranked[2].driver}. No laboratory at all — computable at the bedside, immune to the acute-phase confounders, and blind to them.`}
          patientNote={`The score that ignores blood tests says: ${ra.bandCdai.label.toLowerCase()} disease activity`}
          tone={ra.bandCdai.tone}
        />
        <StatCard
          label="SDAI"
          value={ra.ranked[3].shown}
          unit="/ 86"
          ci={ra.bandSdai.rule}
          doctorNote={`${ra.ranked[3].driver}. CRP enters linearly in mg/dL, so it barely moves the score — unlike the logarithmic DAS28 term.`}
          patientNote={`The bedside-plus-CRP score says: ${ra.bandSdai.label.toLowerCase()} disease activity`}
          tone={ra.bandSdai.tone}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic composite record, six instruments"
        subtitle="Everything below reads from this record. It is deliberately a composite carrying rheumatoid, lupus, antiphospholipid, crystal, vasculitis and immunodeficiency inputs at once so that all six instruments can be exercised — no single real person presents this way."
        right={<StatusBadge level={ra.spread > 0 ? 'warn' : 'ok'} doctor={`category spread across the four indices: ${ra.spread}`} patient={ra.spread > 0 ? 'The four scores do not all agree' : 'The four scores agree'} />}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics and kidney function</div>
            <Slider label="Age" unit="y" value={age} min={18} max={95} onChange={setAge} />
            <div className="flex gap-2">
              {['female', 'male'].map((s) => (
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
            <Slider label="Weight (real body weight)" unit="kg" value={weight} min={30} max={180} onChange={setWeight} />
            <Slider label="Serum creatinine" unit="µmol/L" value={creatinine} min={20} max={500} onChange={setCreatinine} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>Scr {creatinine} µmol/L ÷ 88.4 = {f3(renal.scrMgDl)} mg/dL</div>
              <div>CrCl (Cockcroft-Gault) = [(140 − {age}) × {weight}] / (72 × {f3(renal.scrMgDl)}){female ? ' × 0.85' : ''}</div>
              <div>  = {f0(renal.numer)} / {f1(renal.denom)}{female ? ' × 0.85' : ''} = {f1(renal.crcl)} mL/min ({renal.stage})</div>
              <div>HCQ cap 5 mg/kg real weight = {f0(therapy.hcqCap)} mg/day</div>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Cockcroft-Gault was derived from 236 men; the 0.85 female factor was not itself derived from a female
              cohort. It uses actual body weight here, which overestimates clearance in obesity — many services use
              adjusted or ideal body weight instead. State which convention you used.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">The shared RA input set — all four indices read these</div>
            <Slider label="Tender joint count (of 28)" unit="joints" value={tjc} min={0} max={28} onChange={setTjc} />
            <Slider label="Swollen joint count (of 28)" unit="joints" value={sjc} min={0} max={28} onChange={setSjc} />
            <Slider label="ESR" unit="mm/hour" value={esr} min={0} max={140} onChange={setEsr} />
            <Slider label="CRP" unit="mg/L" value={crp} min={0} max={250} step={0.5} onChange={setCrp} />
            <Slider label="Patient global assessment" unit="/ 10" value={ptga} min={0} max={10} step={0.5} onChange={setPtga} />
            <Slider label="Evaluator (physician) global assessment" unit="/ 10" value={evlga} min={0} max={10} step={0.5} onChange={setEvlga} />
            <div className="grid gap-2">
              <Toggle label="On interleukin-6 blockade (tocilizumab, sarilumab)" value={onIl6} onChange={setOnIl6} hint="Suppresses CRP and ESR pharmacologically, independently of the joint disease" />
              <Toggle label="Active ankle, foot or first-MTP joint disease" value={footActive} onChange={setFootActive} hint="Outside the 28-joint count entirely — no index on this page can see it" />
              <Toggle label="Anaemia of chronic disease" value={anaemia} onChange={setAnaemia} hint="Raises the ESR independently of synovitis" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Other shared laboratory values</div>
            <Slider label="Serum urate" unit="µmol/L" value={urate} min={60} max={900} step={2} onChange={setUrate} />
            <Slider label="Serum IgG" unit="g/L" value={igg} min={0} max={25} step={0.1} onChange={setIgg} />
            <Slider label="Serum IgA" unit="g/L" value={iga} min={0} max={6} step={0.05} onChange={setIga} />
            <Slider label="Serum IgM" unit="g/L" value={igm} min={0} max={6} step={0.05} onChange={setIgm} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>urate {urate} µmol/L ÷ 59.48 = {f2(gout.urateMgDl)} mg/dL</div>
              <div>CRP {crp} mg/L ÷ 10 = {f2(ra.crpMgDl)} mg/dL (SDAI)</div>
              <div>patient global {f1(ptga)} / 10 × 10 = {f0(ra.ptgaMm)} mm (DAS28)</div>
              <div>evaluator global {f1(evlga)} / 10 × 10 = {f0(ra.evlgaMm)} mm (unused by DAS28)</div>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              Instrument-specific binary and ordinal criteria — the SLE domain items, the APS domains, the gout items,
              the ANCA pattern, the ten immunodeficiency warning signs and the pre-biologic screening results — live
              inside their own cards below, because for those instruments the checklist IS the instrument.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Rheumatoid arthritis — four indices, one patient, one disagreement"
        subtitle="DAS28-ESR (Prevoo 1995), DAS28-CRP (Wells 2009), CDAI and SDAI, all computed from the same six inputs above. Nothing is averaged; the discordance is the finding."
        right={<StatusBadge level={ra.spread > 0 ? 'crit' : 'ok'} doctor={`${ra.distinct.length} distinct categories across 4 indices`} patient={ra.spread > 0 ? 'These four scores disagree about you' : 'These four scores agree'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-cyan-300">Scale conversions — read this before any arithmetic</div>
              <div className="mt-2 font-mono text-[11px] leading-relaxed text-slate-300">
                <div>patient global {f1(ptga)} / 10 × 10 = {f0(ra.ptgaMm)} mm → DAS28 needs the 0–100 mm VAS</div>
                <div>patient global {f1(ptga)} / 10 used raw → CDAI and SDAI need the 0–10 form</div>
                <div>evaluator global {f1(evlga)} / 10 × 10 = {f0(ra.evlgaMm)} mm → computed, but DAS28 does NOT use it</div>
                <div>CRP {f1(crp)} mg/L ÷ 10 = {f2(ra.crpMgDl)} mg/dL → SDAI takes mg/dL</div>
                <div>CRP {f1(crp)} mg/L taken directly → DAS28-CRP takes mg/L into ln(CRP + 1)</div>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Feeding a 0–10 global into DAS28 instead of the 0–100 form loses up to 1.385 points and will
                systematically under-call disease activity; feeding CRP in mg/L into SDAI instead of mg/dL adds up to
                250 points to an 86-point scale and destroys it. Both errors are common and both are invisible in the
                final number.
              </p>
            </div>

            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">DAS28-ESR — Prevoo 1995</div>
              <div>0.56·√TJC28 + 0.28·√SJC28 + 0.70·ln(ESR) + 0.014·PtGA(mm)</div>
              <div>= 0.56·√{tjc} + 0.28·√{sjc} + 0.70·ln(max({esr}, 1)) + 0.014·{f0(ra.ptgaMm)}</div>
              <div>= 0.56·{f4(ra.sqrtTjc)} + 0.28·{f4(ra.sqrtSjc)} + 0.70·{f4(Math.log(ra.esrGuarded))} + {f3(ra.pgTerm)}</div>
              <div>= {f4(ra.tTerm)} + {f4(ra.sTerm)} + {f4(ra.esrTerm)} + {f4(ra.pgTerm)}</div>
              <div className="text-slate-100">= {f4(ra.das28Esr)} → {ra.bandEsr.label} ({ra.bandEsr.rule})</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">DAS28-CRP — Wells 2009</div>
              <div>0.56·√TJC28 + 0.28·√SJC28 + 0.36·ln(CRP+1) + 0.014·PtGA(mm) + 0.96</div>
              <div>= {f4(ra.tTerm)} + {f4(ra.sTerm)} + 0.36·ln({f1(crp)} + 1) + {f3(ra.pgTerm)} + 0.96</div>
              <div>= {f4(ra.tTerm)} + {f4(ra.sTerm)} + 0.36·{f4(Math.log(Math.max(crp, 0) + 1))} + {f4(ra.pgTerm)} + 0.9600</div>
              <div className="text-slate-100">= {f4(ra.das28Crp)} → {ra.bandCrp.label} ({ra.bandCrp.rule})</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">CDAI — Aletaha &amp; Smolen 2005</div>
              <div>TJC28 + SJC28 + PtGA(0–10) + evaluator global(0–10)</div>
              <div>= {tjc} + {sjc} + {f1(ptga)} + {f1(evlga)}</div>
              <div className="text-slate-100">= {f1(ra.cdai)} → {ra.bandCdai.label} ({ra.bandCdai.rule})</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">SDAI — Smolen 2005</div>
              <div>TJC28 + SJC28 + PtGA(0–10) + evaluator global(0–10) + CRP(mg/dL)</div>
              <div>= {tjc} + {sjc} + {f1(ptga)} + {f1(evlga)} + ({f1(crp)} ÷ 10)</div>
              <div>= {f1(ra.cdai)} + {f2(ra.crpMgDl)}</div>
              <div className="text-slate-100">= {f2(ra.sdai)} → {ra.bandSdai.label} ({ra.bandSdai.rule})</div>
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="All four indices, the same patient, the same minute"
              columns={[
                { key: 'name', label: 'Index' },
                { key: 'shown', label: 'Value', align: 'right' },
                { key: 'cat', label: 'Category' },
                { key: 'rule', label: 'Cut-off applied' },
                { key: 'driver', label: 'What is driving it' },
              ]}
              rows={ra.ranked.map((r) => ({
                key: r.key,
                name: `${r.name} (${r.cite})`,
                shown: r.shown,
                cat: r.band.label,
                rule: r.rule,
                driver: r.driver,
              }))}
            />
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <Bar value={Math.min(ra.das28Esr / DAS28_ESR_CEILING, 1)} tone={ra.bandEsr.tone} label={`DAS28-ESR ${f2(ra.das28Esr)} of a theoretical ceiling ${f2(DAS28_ESR_CEILING)}`} />
              <Bar value={Math.min(ra.das28Crp / DAS28_CRP_CEILING, 1)} tone={ra.bandCrp.tone} label={`DAS28-CRP ${f2(ra.das28Crp)} of a theoretical ceiling ${f2(DAS28_CRP_CEILING)}`} />
              <Bar value={Math.min(ra.cdai / CDAI_CEILING, 1)} tone={ra.bandCdai.tone} label={`CDAI ${f1(ra.cdai)} of ${CDAI_CEILING}`} />
              <Bar value={Math.min(ra.sdai / SDAI_CEILING, 1)} tone={ra.bandSdai.tone} label={`SDAI ${f1(ra.sdai)} of ${SDAI_CEILING}`} />
            </div>
            <div className={`rounded-lg border p-4 text-[11px] leading-relaxed ${ra.spread > 0 ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-slate-700/60 bg-slate-950/50 text-slate-300'}`}>
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400">The interpretive card — the whole point of this page</div>
              {ra.spread > 0 ? (
                <p className="mt-2">
                  <span className="font-medium">{ra.worst.join(' and ')} place{ra.worst.length === 1 ? 's' : ''} this patient in the
                  highest category ({ra.ranked.filter((r) => r.rank === ra.maxRank)[0].band.label}); {ra.best.join(' and ')} place{ra.best.length === 1 ? 's' : ''} it in the lowest ({ra.ranked.filter((r) => r.rank === ra.minRank)[0].band.label}).</span>
                  {' '}A whole category apart, on the same patient, at the same visit, from the same six numbers. That is not a
                  rounding artefact and averaging the four would erase it — the four measure genuinely different things.
                </p>
              ) : (
                <p className="mt-2">
                  All four indices currently fall in the same category. That is a property of this particular input
                  combination, not of the instruments: they are highly correlated in mid-range disease and diverge
                  sharply at the boundaries and whenever the acute-phase reactants dissociate from the joint counts.
                  Move the ESR or the globals and watch them split.
                </p>
              )}
              <ul className="mt-3 space-y-2 text-slate-300">
                <li>
                  <span className="font-medium text-slate-100">DAS28-ESR is not a pure inflammation measure.</span> The ESR
                  is raised by anaemia of chronic disease{anaemia ? ' (present in this record)' : ''}, by age, by female
                  sex{female ? ' (this record)' : ''}, by polyclonal gammopathy and by hyperfibrinogenaemia, none of which
                  is synovitis. Here the ESR term contributes {f2(ra.esrTerm)} points — {f1(share(ra.esrTerm, ra.das28Esr))} % of
                  the whole DAS28-ESR — for an ESR of {esr} mm/hour.
                </li>
                <li>
                  <span className="font-medium text-slate-100">And it is artificially lowered by effective treatment.</span>
                  {onIl6
                    ? ' This record is on interleukin-6 blockade. IL-6 blockade suppresses hepatic acute-phase protein synthesis directly, independently of the joint disease, so the ESR and CRP fall while synovitis persists. A patient can therefore sit in "DAS28 remission" with persistently swollen joints. DAS28-ESR and SDAI are structurally unreliable here and the CDAI, which needs no laboratory, is the honest index.'
                    : ' Anti-IL-6 and anti-TNF therapy suppress the acute-phase response independently of joint disease, so a patient can be in "DAS28 remission" with persistently swollen joints.'}
                </li>
                <li>
                  <span className="font-medium text-slate-100">The reverse error is equally real.</span> A patient with
                  genuinely active inflammatory disease and a normal ESR — early disease, a low-grade synovitis, or an
                  inability to mount an acute-phase response — can be misclassified as low-activity or in remission by
                  DAS28-ESR while the joint counts tell the truth.
                </li>
                <li>
                  <span className="font-medium text-slate-100">CDAI and SDAI need no laboratory and can be done at the
                  bedside.</span> But CDAI ignores inflammation entirely, so it cannot see a serologically active but
                  clinically quiet phase; and SDAI inherits the CRP confounders — plus it adds CRP linearly in mg/dL, so a
                  CRP of {f1(crp)} mg/L contributes only {f2(ra.crpMgDl)} points to an 86-point scale, which is why SDAI
                  and CDAI almost always land in the same category.
                </li>
                <li>
                  <span className="font-medium text-slate-100">Half of every one of these scores is subjective.</span> The
                  patient global alone contributes up to 1.4 points of DAS28 (0.014 × 100) and up to 10 points of CDAI.
                  Fibromyalgia, depression, poor sleep, central sensitisation and opioid use all inflate the patient
                  global without any change in synovitis — which is a common reason for a "refractory" DAS28 that never
                  reaches target while the swollen joint count is zero.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-amber-300">The second structural limitation — what the 28-joint count cannot see</div>
          <p className="mt-2 text-[11px] leading-relaxed text-amber-100">
            All four indices are built on the 28-joint count, which examines the shoulders, elbows, wrists,
            metacarpophalangeal and proximal interphalangeal joints of both hands, and both knees. It deliberately
            OMITS the ankles, the feet — every metatarsophalangeal and interphalangeal joint of the toes — the hips, the
            first metatarsophalangeal joints and the temporomandibular joints. Those are precisely the joints most often
            active in early rheumatoid disease and in psoriatic arthritis.
            {footActive
              ? ` This record has active ankle, foot or first-MTP disease. Not one of the four indices above can see it: the DAS28 can be low, the CDAI can be in remission, and the patient can still be unable to walk in shoes. The consequence is that a treat-to-target decision made on DAS28 alone will under-treat foot disease — so the feet must be examined separately and recorded separately.`
              : ' No ankle, foot or first-MTP disease is recorded on this patient at present. If it appears, the indices will not register it.'}
          </p>
          {isDoctor ? (
            <p className="mt-2 text-[11px] leading-relaxed text-amber-200/70">
              The same omission is why DAS28 is invalid as a disease-activity measure in psoriatic arthritis and why
              DAPSA or the MDA is used there instead; and why a 66/68 joint count, ultrasound or MRI of the feet is
              needed in early disease where the 28-joint count is insensitive. Hips are also a blind spot: an
              isolated hip synovitis is invisible to every index on this card.
            </p>
          ) : (
            <p className="mt-2 text-[11px] leading-relaxed text-amber-200/70">
              If your feet or ankles hurt even though your blood tests and your "score" look good, say so explicitly and
              ask for your feet to be examined and, if needed, scanned. The standard score simply does not count those
              joints.
            </p>
          )}
        </div>
      </SectionCard>

    </PageShell>
  );
}
