/**
 * Infectious disease module (`/modules/infectious-disease`) — infection,
 * sepsis and antimicrobial pharmacology, expanded into a standalone page.
 *
 * ============================================================ WHAT IS COMPUTED
 *
 * 1. SOFA — all six organ systems, every band, from first principles.
 *    Source: Vincent JL et al., Intensive Care Med 1996;22:707-710 (the
 *    "sepsis-related organ failure assessment"), bands reproduced as published.
 *      - Respiration: PaO2/FiO2. >=400 = 0, 300-399 = 1, 200-299 = 2,
 *        <200 = 3, <100 = 4. Grades 3 and 4 require respiratory support in the
 *        original definition; without support the sub-score is capped at 2 and
 *        that cap is implemented explicitly, not left implicit.
 *      - Coagulation: platelets x10^9/L. >=150 = 0, 100-149 = 1, 50-99 = 2,
 *        20-49 = 3, <20 = 4.
 *      - Liver: bilirubin mg/dL. <1.2 = 0, 1.2-1.9 = 1, 2.0-5.9 = 2,
 *        6.0-11.9 = 3, >=12.0 = 4. Micromol/L accepted, divided by 17.1.
 *      - Cardiovascular: MAP = DBP + (SBP - DBP)/3, computed and shown
 *        long-hand. MAP >=70 = 0, <70 = 1; dopamine <=5 or dobutamine at any
 *        dose = 2; dopamine >5 or epinephrine/norepinephrine <=0.1 ug/kg/min
 *        = 3; dopamine >15 or epinephrine/norepinephrine >0.1 = 4.
 *      - CNS: GCS 15 = 0, 13-14 = 1, 10-12 = 2, 6-9 = 3, <6 = 4.
 *      - Renal: creatinine mg/dL <1.2 = 0, 1.2-1.9 = 1, 2.0-3.4 = 2,
 *        3.5-4.9 = 3, >=5.0 = 4; urine output <500 mL/day = 3, <200 mL/day = 4;
 *        the organ takes the HIGHER of the two. Micromol/L divided by 88.4.
 *        The published table leaves gaps (1.9-2.0, 3.4-3.5, 4.9-5.0); they are
 *        resolved with the standard "< upper bound" convention and that choice
 *        is disclosed on the page rather than applied silently.
 *      - Total 0-24, clamped with Math.min/Math.max.
 *
 * 2. Sepsis-3 (Singer M et al., JAMA 2016;315:801-810): suspected infection
 *    plus an acute SOFA rise of >=2 points from baseline. Baseline SOFA is a
 *    SLIDER, not an inference, because in real practice a baseline is almost
 *    never documented; the page says so and uses the absolute SOFA alongside.
 *
 * 3. In-hospital mortality by SOFA band — a transcribed cohort table, not a
 *    fitted model. Source: Seymour CW et al., JAMA 2016;315:762-774, the
 *    Sepsis-3 derivation cohort, n = 1307 patients with infection across 209
 *    hospitals. Bands: 0-1 = 2.2 %, 2-3 = 9.6 %, 4-5 = 15.9 %, 6-9 = 29.1 %,
 *    10-11 = 38.4 %, 12-14 = 40.2 %, >=15 = 54.1 %. Every cell is a cohort
 *    average; the high bands contain few patients and are correspondingly wide.
 *
 * 4. qSOFA (Singer 2016; Seyamak/Abbott formulation as published): RR >=22,
 *    altered mentation defined as GCS <15, SBP <=100 mmHg; 0-3 points, >=2 =
 *    high risk. SIRS (Bone RC et al., Chest 1992;101:1644-1655, ACCP/SCCM
 *    consensus): temperature >38.0 or <36.0 C, HR >90, RR >20 or PaCO2 <32
 *    mmHg, WCC >12 000 or <4000 /uL or >10 % bands; >=2 of 4 = positive.
 *    Both are computed for the SAME patient and the disagreement is shown side
 *    by side. Test characteristics quoted from Seymour 2016 (derivation
 *    cohort, in-hospital mortality): qSOFA AUROC approx 0.68, SIRS approx 0.64;
 *    qSOFA >=2 sensitivity approx 52.9 % / specificity approx 69.7 %;
 *    SIRS >=2 sensitivity approx 77.4 % / specificity approx 41.9 %. The 2021
 *    Surviving Sepsis Campaign guideline (Evans L et al., Intensive Care Med
 *    2021;47:1181-1247) subsequently recommended AGAINST qSOFA as a standalone
 *    screen, favouring NEWS, MEWS or SIRS, precisely because of that low
 *    sensitivity.
 *
 * 5. Septic shock (Sepsis-3, Singer 2016) implemented as a four-part
 *    conjunction that must ALL hold: suspected infection, SOFA rise >=2,
 *    adequate fluid resuscitation given, AND (vasopressor required to hold MAP
 *    >=65 mmHg) AND (lactate >2 mmol/L, i.e. >18 mg/dL). Meeting only one of
 *    the last two is sepsis without shock, and the page shows which conjunct
 *    fails. Hospital mortality >40 % for shock versus roughly 10-20 % for
 *    sepsis alone (Singer 2016).
 *
 * 6. Hour-1 bundle (SSC 2018 update, Levy MM et al., Crit Care Med
 *    2018;46:932-936; carried into Evans 2021) as a numbered, timed list, with
 *    30 mL/kg of crystalloid computed in millilitres from the weight slider.
 *    Delay arithmetic from Kumar A et al., Crit Care Med 2006;34:1589-1596
 *    (n = 2731 septic-shock patients; each hour of delay to effective
 *    antimicrobial therapy after the onset of hypotension was associated with
 *    an average survival reduction of about 7.6 percentage points), with the
 *    honest caveat that later analyses in non-shock sepsis did not reproduce
 *    that magnitude and a short delay there may not be harmful. Vasopressor
 *    target nuances from Lamontagne F et al., JAMA 2020 (the 65 / ANDS trial:
 *    permissive hypotension at MAP 60-65 was not inferior in patients aged 65
 *    and over) and Permpikul C et al., Am J Respir Crit Care Med 2019
 *    (CENSER: early norepinephrine).
 *
 * 7. Beta-lactam %fT>MIC from a one-compartment intravenous infusion model at
 *    steady state, solved analytically and shown long-hand. No coefficient here
 *    is invented: the only inputs are k = ln2 / t(1/2), the zero-order infusion
 *    rate R0 = dose / Tinf, the plateau A = R0 / (Vd x k), the steady-state
 *    accumulation factor 1 / (1 - e^(-k tau)), the end-of-infusion peak
 *    Cmax_ss = A x (1 - e^(-k Tinf)) / (1 - e^(-k tau)), the trough
 *    Cmin_ss = Cmax_ss x e^(-k (tau - Tinf)), and the unbound fraction
 *    fu = 1 - protein binding / 100. Time above MIC is then solved with natural
 *    logs in two pieces: monoexponentially after the infusion ends
 *    (t = ln(Cmax_free / MIC) / k) and analytically during the infusion by
 *    inverting C(t) = A(1 - e^(-kt)) + Cmin_ss e^(-kt). Every Math.log argument
 *    is guarded against <=0 and every denominator against zero; Tinf is clamped
 *    to <= tau so a continuous infusion reduces correctly to Cmax = Cmin = A.
 *    Published PD targets quoted: penicillins approx 50 % fT>MIC, cephalosporins
 *    60-70 %, carbapenems approx 40 % (or 100 % fT above 1x MIC); 100 % fT>MIC
 *    and fT above 4-5x MIC advocated in the critically ill (Roberts JA et al.,
 *    Clin Infect Dis 2014;59:1059-1066, the DALI study; Udy 2014). The
 *    concentration-driven contrast is stated qualitatively: aminoglycoside
 *    Cmax/MIC target 8-10, fluoroquinolone AUC/MIC target >=125 for gram-
 *    negatives (>=30 quoted for Streptococcus pneumoniae) — neither is computed
 *    here because neither AUC nor Cmax can be derived from the inputs this page
 *    collects for those classes. Prolonged-infusion evidence: meta-analyses
 *    favour it (Vardak 2015; Cochrane 2016), DALI showed target non-attainment
 *    in about half of ICU patients, and the large BLING III RCT (Hammond 2024,
 *    JAMA) did NOT demonstrate a mortality benefit, with OPUS-1 and others
 *    still part of an unfinished landscape — suggestive, not definitive.
 *
 * 8. Creatinine clearance by Cockcroft-Gault (Cockcroft DW & Gault MH, Nephron
 *    1976;16:31-41): CrCl = ((140 - age) x weight) / (72 x SCr mg/dL), x 0.85
 *    if female, with Devine ideal body weight (male 50 + 2.3 kg per inch over
 *    60; female 45.5 + 2.3), adjusted body weight = IBW + 0.4 x (actual - IBW)
 *    and the obese-patient rule (use ABW when actual exceeds about 120-130 % of
 *    IBW). Mosteller BSA is computed only to express CrCl per 1.73 m2 so the
 *    augmented-renal-clearance threshold (>130 mL/min/1.73 m2, Udy 2010) can be
 *    applied on the same scale it was published on.
 *
 * 9. Vancomycin AUC24 as total daily dose / estimated clearance, where
 *    clearance = (user-set fraction) x CrCl converted to L/h. The fraction is a
 *    SLIDER defaulting to 0.70 and is labelled on the page as a crude teaching
 *    assumption, NOT a published population-PK parameter — vancomycin is
 *    roughly 80-90 % renally eliminated as unchanged drug (Moellering 1981;
 *    Matzke 1984) so clearance tracks CrCl, but with wide interindividual
 *    spread. The 2020 ASHP/IDSA/PIDS/SIS consensus (Rybak MJ et al., Am J
 *    Health Syst Pharm 2020;77:835-864) replaced trough monitoring of 15-20
 *    mg/L with AUC24/MIC 400-600 assuming an MIC of 1 mg/L by broth
 *    microdilution, and explicitly recommends Bayesian or first-order
 *    population-PK estimation; the page computes the arithmetic and labels the
 *    result an approximation that requires software in real practice. AUC above
 *    roughly 600-650 mg h/L has been associated with increased AKI in
 *    observational cohorts (Zasowski 2018; Aljefri 2019).
 *
 * 10. Infective endocarditis by the 2023 Duke-ISCVID revision (Fowler VG et
 *     al., Clin Infect Dis 2023 — the Duke International Society for
 *     Cardiovascular Infectious Diseases criteria). Major and minor criteria as
 *     toggles, producing definite / possible / not meeting criteria by the
 *     published arithmetic: definite = 2 major, or 1 major + 3 minor, or
 *     5 minor; possible = 1 major + 1 minor, or 3 minor. The fever criterion
 *     (>38.0 C) is DERIVED from the temperature slider rather than toggled, so
 *     the page cannot contradict itself.
 *
 * 11. Bacterial meningitis — the IDSA indications for CT before lumbar
 *     puncture (Tunkel AR et al., Clin Infect Dis 2004;39:1267-1284) as six
 *     toggles driving "LP immediately" versus "CT first, then LP", plus the
 *     CSF-pattern table for bacterial, viral, tuberculous and fungal/
 *     cryptococcal meningitis transcribed from standard references, and
 *     dexamethasone dosing computed in mg from the weight slider (0.15 mg/kg
 *     6-hourly for 4 days; de Gans J & van de Beek D, N Engl J Med
 *     2002;347:1549-1556).
 *
 * 12. Antimicrobial stewardship — a structured 48-72 h review driven by
 *     toggles, with the published short-course evidence per syndrome
 *     (CAP 5 days once stable: PTC, DISCRETE 2018, Uranga 2016, Dinh 2021;
 *     uncomplicated gram-negative bacteraemia 7 days: Yahav 2019, von Dach
 *     2020, BALANCE 2024; complicated intra-abdominal infection 4 days after
 *     source control: STOP-IT, Sawyer 2015 NEJM; complicated UTI 7 days:
 *     Drekonja 2021 JAMA; bone and joint infection, oral non-inferior to IV:
 *     OVIVA 2019 NEJM), the source-control rule, and the Clostridioides
 *     difficile consequence with fidaxomicin preferred over vancomycin for a
 *     first episode (IDSA/SHEA 2021 focused update) and bezlotoxumab for
 *     high recurrence risk.
 *
 * ======================================================== WHAT IS NOT COMPUTED
 *
 * - No organism is identified and no susceptibility is predicted. Every MIC on
 *   this page is a slider, not an isolate. No resistance genotype, no
 *   beta-lactamase inference, no MALDI-TOF or sequencing model.
 * - No local antibiogram is consulted, and none can be: the empiric-spectrum
 *   question is deliberately left open because local resistance patterns must
 *   override any general table shown here.
 * - NEWS and MEWS are named as the screens the 2021 SSC prefers over qSOFA but
 *   are NOT implemented, because NEWS2 needs SpO2 and the scale-1/scale-2
 *   choice for chronic hypoxaemia, neither of which this page collects. Naming
 *   the gap is better than approximating it.
 * - No Bayesian or population-PK dosing. Vancomycin AUC here is dose / crude
 *   clearance; real practice needs software and measured concentrations. No
 *   therapeutic-drug-monitoring level interpretation.
 * - No continuous, prolonged-intermittent or sustained-low-efficiency dialysis
 *   clearance model; the renal table covers intermittent haemodialysis only.
 * - No paediatric dosing, no pregnancy, no obesity-specific beta-lactam
 *   scaling beyond the ABW rule, no drug-interaction or allergy/desensitisation
 *   logic, no antifungal, antiviral or antiparasitic coverage beyond fluconazole
 *   renal adjustment, and no tuberculosis treatment regimen.
 * - No mortality prediction beyond the transcribed cohort bands. No
 *   procalcitonin kinetics, no CURB-65/PSI pneumonia severity stratification,
 *   no source-control timing model.
 * - Nothing here is validated on this platform's data. Every patient is
 *   synthetic. No antibiotic may be prescribed on the basis of this page.
 *
 * =============================================================== HONESTY RULES
 *
 * Every rate, AUROC, sensitivity, specificity and mortality figure below is a
 * cohort average transcribed from a published table and applied to one
 * synthetic record. Sparse cells are labelled sparse. Two published
 * instruments that disagree about this patient are shown disagreeing, with the
 * reason and the consequence, rather than averaged.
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

/* ----------------------------------------------- unit conversion constants */

/** kPa to mmHg. 1 kPa = 7.5006 mmHg (exact: 760 / 101.325). */
const KPA_TO_MMHG = 7.5006;
/** Bilirubin: micromol/L to mg/dL is division by 17.1. */
const BILI_DIVISOR = 17.1;
/** Creatinine: micromol/L to mg/dL is division by 88.4. */
const CREAT_DIVISOR = 88.4;
/** Lactate: 1 mmol/L = 9.01 mg/dL (molar mass 90.08 g/mol). */
const LACTATE_MGDL_PER_MMOL = 9.01;

/* -------------------------------------------------- published rate tables */

/**
 * In-hospital mortality by SOFA band. Seymour CW et al., JAMA 2016;315:762-774
 * — the Sepsis-3 derivation cohort, n = 1307 patients with infection across 209
 * hospitals (Penn Medicine and Kaiser Permanente Northern California). These
 * are COHORT AVERAGES from a 2016 US derivation set; they are not calibrated
 * to this platform, to any non-US setting, or to any era of care other than
 * the one that produced them. The upper bands (10-11, 12-14, >=15) contain few
 * patients, so those three cells are sparse and their true intervals are wide;
 * the near-identity of 38.4 % and 40.2 % is a small-n artefact, not a plateau.
 */
const SEYMOUR_MORTALITY = [
  { key: 'b0', band: '0-1', pct: 2.2, sparse: false },
  { key: 'b1', band: '2-3', pct: 9.6, sparse: false },
  { key: 'b2', band: '4-5', pct: 15.9, sparse: false },
  { key: 'b3', band: '6-9', pct: 29.1, sparse: false },
  { key: 'b4', band: '10-11', pct: 38.4, sparse: true },
  { key: 'b5', band: '12-14', pct: 40.2, sparse: true },
  { key: 'b6', band: '>= 15', pct: 54.1, sparse: true },
];

/**
 * Screening test characteristics for in-hospital mortality, same derivation
 * cohort (Seymour 2016). Reported as published; the AUROCs differ by about
 * 0.04 in favour of qSOFA but the sensitivity/specificity trade runs the other
 * way, and it is the sensitivity deficit that changed guideline practice.
 */
const SCREEN_CHARACTERISTICS = [
  { key: 'q', tool: 'qSOFA >= 2', auroc: 'approx 0.68', sens: 'approx 52.9 %', spec: 'approx 69.7 %', failure: 'Misses sepsis. A negative qSOFA does NOT exclude it.' },
  { key: 's', tool: 'SIRS >= 2', auroc: 'approx 0.64', sens: 'approx 77.4 %', spec: 'approx 41.9 %', failure: 'Over-calls. Positive in a large share of non-infected inpatients.' },
  { key: 'n', tool: 'NEWS / MEWS', auroc: 'not in this table', sens: 'higher than qSOFA', spec: 'lower than qSOFA', failure: 'Preferred by SSC 2021 for screening; not computed here (needs SpO2).' },
];

/**
 * Published beta-lactam PD targets. Percentages are of the dosing interval with
 * FREE (unbound) drug above the MIC. Sources: Craig WA ( Infect Dis Clin North
 * Am 1997) and Turnidge JD (Clin Infect Dis 2002) for the classic class
 * targets; Roberts JA et al., Clin Infect Dis 2014 (DALI) and Udy AA 2014 for
 * the 100 % fT>MIC and 4-5x MIC positions in critical illness.
 */
const BL_TARGETS = {
  penicillin: { label: 'Penicillins', classic: 50, range: 'approx 50 %', note: 'piperacillin, amoxicillin/ampicillin, flucloxacillin, benzylpenicillin' },
  cephalosporin: { label: 'Cephalosporins', classic: 65, range: '60-70 %', note: 'cefepime, ceftazidime, ceftriaxone; ceftriaxone is highly protein-bound so fu matters most here' },
  carbapenem: { label: 'Carbapenems', classic: 40, range: 'approx 40 %', note: 'meropenem, imipenem; often restated as 100 % fT above 1x MIC' },
};

/**
 * Renal dose adjustment, six agents, four clearance bands. Transcribed as
 * general reference ranges from product labelling and standard references
 * (national formulary / Sanford-type guides). Cells that have no single
 * defensible published number say so instead of inventing one. This table is a
 * prompt to check a source, not a prescription.
 */
const RENAL_TABLE = [
  {
    key: 'vanc',
    agent: 'Vancomycin',
    b50: 'Full weight-based dosing (e.g. 15-20 mg/kg q8-12h), AUC-guided',
    b3049: 'Reduce — typically q12-24h, guided by AUC or levels',
    b1029: 'Substantial reduction — often 15 mg/kg q24-48h, level-guided',
    hd: 'Load 20-25 mg/kg then AUC/level-guided; dose AFTER each session (high-flux removes roughly 30-50 %)',
    note: 'Target AUC24/MIC 400-600 at MIC 1. The loading dose is never renally adjusted. Trough-only monitoring is obsolete.',
  },
  {
    key: 'piptaz',
    agent: 'Piperacillin-tazobactam',
    b50: '4.5 g q6h; extended infusion 3-4 h preferred in ICU',
    b3049: '4.5 g q8h',
    b1029: 'Reduce — commonly 2.25-3.375 g q6-8h; labelling halves the dose below CrCl 20',
    hd: '2.25 g q8-12h plus a 0.75 g supplemental dose after each session',
    note: 'Underdosing in augmented renal clearance is the more frequent ICU error. Observational AKI signal with concomitant vancomycin; randomised data did not confirm it.',
  },
  {
    key: 'mero',
    agent: 'Meropenem',
    b50: '1-2 g q8h',
    b3049: '1 g q12h (or 500 mg-1 g q8h depending on severity)',
    b1029: '500 mg q12h up to 1 g q24h',
    hd: '500 mg-1 g after each session; a 4-h high-flux session removes roughly 60-70 %',
    note: 'Both dose and interval change. Seizures accumulate when the interval is left at q8h in renal impairment.',
  },
  {
    key: 'cefepime',
    agent: 'Cefepime',
    b50: '1-2 g q8-12h',
    b3049: '1-2 g q12-24h',
    b1029: '1 g q24h (500 mg if the infection is less severe)',
    hd: '1 g loading dose, then 500 mg q24h given after dialysis',
    note: 'Requires BOTH a dose reduction and an interval extension. Dose-dependent neurotoxicity — encephalopathy, myoclonus, non-convulsive status epilepticus — is frequently missed and mistaken for sepsis-associated encephalopathy.',
  },
  {
    key: 'gent',
    agent: 'Gentamicin',
    b50: 'Extended-interval 5-7 mg/kg q24h on actual body weight, level-guided',
    b3049: 'Extend to q36-48h, or dose by a nomogram level drawn at 6-14 h',
    b1029: 'Individualise — loading dose then redose by level. No fixed published schedule.',
    hd: 'Individualise — 1-2 mg/kg after each session with levels; high-flux removes roughly 50-70 %',
    note: 'Cmax/MIC 8-10 is the PD driver, so extended-interval dosing is the whole point. Sparse evidence below CrCl 30 — those cells are genuinely thin.',
  },
  {
    key: 'flucon',
    agent: 'Fluconazole',
    b50: '100 % of the dose (200-800 mg daily after a 400-800 mg load)',
    b3049: '50 % of the daily MAINTENANCE dose (loading dose unchanged)',
    b1029: '50 % of the daily MAINTENANCE dose (loading dose unchanged)',
    hd: '100 % of the dose after each session — a 3-4 h session removes roughly half',
    note: 'The 50 % rule applies to maintenance only. Never reduce the loading dose in renal impairment.',
  },
];

/**
 * CSF patterns. Standard reference ranges (Tunkel 2004 IDSA bacterial
 * meningitis guideline; Ellul 2018 Lancet Neurol review; standard laboratory
 * handbooks). Cells are typical ranges, not diagnostic thresholds, and overlap
 * heavily — especially early in viral disease and after any antibiotic dose.
 */
const CSF_COLUMNS = [
  { key: 'p', label: 'CSF parameter' },
  { key: 'b', label: 'Bacterial' },
  { key: 'v', label: 'Viral' },
  { key: 't', label: 'Tuberculous' },
  { key: 'f', label: 'Fungal / cryptococcal' },
];

const CSF_ROWS = [
  { key: 'op', p: 'Opening pressure (cm H2O)', b: 'Raised, often > 20', v: 'Normal, < 20', t: 'Raised', f: 'Raised, often markedly (> 25 in cryptococcal)' },
  { key: 'wcc', p: 'White cells (x10^6/L)', b: '100-5000', v: '10-1000', t: '100-500', f: '20-500' },
  { key: 'cell', p: 'Predominant cell type', b: 'Neutrophils', v: 'Early neutrophils, then lymphocytes within 24-48 h', t: 'Lymphocytes', f: 'Lymphocytes' },
  { key: 'prot', p: 'Protein (g/L)', b: '> 1.0, often 1-5', v: 'Normal or mildly raised, < 1.0', t: 'Markedly raised, often 1-5; very high with a spinal block', f: 'Raised, typically 0.5-2' },
  { key: 'glu', p: 'Glucose (mmol/L)', b: '< 2.2', v: 'Normal, > 2.5', t: 'Low', f: 'Low' },
  { key: 'ratio', p: 'CSF : serum glucose ratio', b: '< 0.4', v: '> 0.5', t: '< 0.4', f: '< 0.4' },
  { key: 'look', p: 'Appearance', b: 'Turbid or purulent', v: 'Clear', t: 'Clear or opalescent; xanthochromic and clots on standing — characteristic', f: 'Clear or slightly turbid' },
  { key: 'micro', p: 'Direct microbiology', b: 'Gram stain positive in 60-90 % untreated; culture 70-85 %', v: 'PCR panels (enterovirus, HSV, VZV) are the diagnostic test', t: 'AFB smear yield is low (< 10-20 %); culture takes 4-8 weeks; Xpert MTB/RIF Ultra is better; three large-volume LPs raise yield', f: 'India ink 60-80 %; cryptococcal antigen sensitivity > 95 % in both CSF and serum' },
  { key: 'lac', p: 'CSF lactate', b: 'Typically > 3.5 mmol/L', v: 'Usually < 2.5 mmol/L', t: 'Raised', f: 'Raised' },
];

/**
 * Shortest effective duration by syndrome, from published non-inferiority
 * trials. Each cell names its evidence; the "unknown" row exists because the
 * most common real-world failure is choosing a number of days before a syndrome
 * has been identified.
 */
const SYNDROME_EVIDENCE = [
  { key: 'cap', label: 'Community-acquired pneumonia, clinically stable', days: '5 days', evidence: 'PTC; DISCRETE (2018); Uranga 2016 JAMA Intern Med; Dinh 2021 Lancet — 3-5 days non-inferior to 8-10 once afebrile and haemodynamically stable for 48 h' },
  { key: 'gn', label: 'Uncomplicated gram-negative bacteraemia', days: '7 days', evidence: 'Yahav 2019; von Dach 2020; BALANCE 2024 — 7 days non-inferior to 14, provided the source is controlled and the patient has defervesced' },
  { key: 'saureus', label: 'Staphylococcus aureus bacteraemia', days: '>= 14 days from the first negative culture', evidence: 'No short-course RCT exists. Complicated bacteraemia (endocarditis, metastatic focus, retained device, bacteraemia or fever beyond 72 h) needs 4-6 weeks or longer' },
  { key: 'cuti', label: 'Complicated UTI / pyelonephritis', days: '7 days', evidence: 'Drekonja 2021 JAMA — 7 days non-inferior to 14 in afebrile or stable febrile cUTI. 14 days of TMP-SMX remains common where a fluoroquinolone cannot be used' },
  { key: 'iaa', label: 'Complicated intra-abdominal infection, source controlled', days: '4 days', evidence: 'STOP-IT (Sawyer 2015 NEJM) — 4 days after adequate source control non-inferior to treating until 2 days past resolution (roughly 8-10 days)' },
  { key: 'osteo', label: 'Bone and joint infection', days: '6-12 weeks', evidence: 'OVIVA (2019 NEJM) — oral therapy non-inferior to intravenous, which changes the ROUTE question more than the duration question' },
  { key: 'unknown', label: 'Syndrome not identified', days: 'cannot be set', evidence: 'Duration follows the syndrome. If the syndrome is unknown the priority is to find it — imaging, source control, repeat cultures — not to pick a number of days' },
];

/* -------------------------------------------------- local helper functions */

/** Clamp a band index so no array lookup can go out of bounds. */
function clampIndex(i, len) {
  return Math.min(Math.max(Math.round(i), 0), Math.max(len - 1, 0));
}

/** Seymour 2016 SOFA band index. Total SOFA is already clamped to 0-24. */
function seymourIndex(sofa) {
  if (sofa <= 1) return 0;
  if (sofa <= 3) return 1;
  if (sofa <= 5) return 2;
  if (sofa <= 9) return 3;
  if (sofa <= 11) return 4;
  if (sofa <= 14) return 5;
  return 6;
}

/** Devine ideal body weight (kg) from sex and height in cm. */
function devineIbw(sex, heightCm) {
  const inchesOver60 = Math.max(heightCm / 2.54 - 60, 0);
  return (sex === 'female' ? 45.5 : 50) + 2.3 * inchesOver60;
}

/** Cockcroft-Gault creatinine clearance (mL/min). SCr in mg/dL. */
function cockcroftGault(age, sex, weightKg, scrMgDl) {
  const scr = scrMgDl > 0 ? scrMgDl : 0.01;
  const base = ((140 - Math.min(age, 139)) * Math.max(weightKg, 1)) / (72 * scr);
  return sex === 'female' ? base * 0.85 : base;
}

/**
 * Time above MIC during a zero-order infusion of duration tinf, at steady
 * state, in free-drug terms. The profile during the infusion is
 *   C(t) = A (1 - e^(-kt)) + Cmin_ss e^(-kt)
 * which is monotone increasing towards the plateau A, so it crosses the MIC at
 * most once. Setting u = e^(-k t_cross) gives
 *   u = (A - MIC) / (A - Cmin_ss)   and   t_cross = -ln(u) / k.
 * Every branch is guarded: if the trough already exceeds the MIC the whole
 * infusion counts; if the plateau never reaches the MIC none of it does.
 */
function infusionTimeAboveMic(plateauFree, cminFree, mic, tinf, k) {
  if (cminFree >= mic) return tinf;
  if (plateauFree <= mic) return 0;
  const denom = plateauFree - cminFree;
  if (denom <= 0) return 0;
  const u = (plateauFree - mic) / denom;
  if (u <= 0 || u >= 1) return 0;
  const cross = -Math.log(u) / k;
  return Math.max(0, tinf - cross);
}

/**
 * One-compartment IV infusion model at steady state, solved for %fT>MIC.
 * Returns every intermediate so the arithmetic can be printed long-hand.
 * Guards: tau, tinf, Vd, k and MIC are all strictly positive by construction;
 * tinf is clamped to <= tau so a continuous infusion reduces to Cmax = Cmin = A
 * instead of producing a negative post-infusion decay time.
 */
function ftAboveMic(dose, tinfRaw, tauRaw, vd, halfLife, bindingPct, mic) {
  const tau = tauRaw > 0 ? tauRaw : 1;
  const tinf = Math.min(tinfRaw > 0 ? tinfRaw : 0.001, tau);
  const Vd = vd > 0 ? vd : 1;
  const k = halfLife > 0 ? Math.LN2 / halfLife : 1e-4;
  const micSafe = mic > 0 ? mic : 1e-4;
  const fu = Math.min(1, Math.max(0.01, 1 - bindingPct / 100));

  const r0 = dose / tinf;                       // mg/h zero-order infusion rate
  const plateau = r0 / (Vd * k);                // mg/L asymptote of a continuous infusion at r0
  const eInf = Math.exp(-k * tinf);
  const eTau = Math.exp(-k * tau);
  const accum = 1 / Math.max(1 - eTau, 1e-9);   // steady-state accumulation factor
  const cmaxSs = plateau * (1 - eInf) * accum;  // total drug at the end of the infusion
  const cminSs = cmaxSs * Math.exp(-k * Math.max(tau - tinf, 0));
  const cmaxFree = cmaxSs * fu;
  const cminFree = cminSs * fu;
  const plateauFree = plateau * fu;

  // Post-infusion: monoexponential decay from Cmax, solved with a natural log.
  const tPostRaw = cmaxFree > micSafe ? Math.log(cmaxFree / micSafe) / k : 0;
  const tPost = Math.min(tPostRaw, Math.max(tau - tinf, 0));
  const tInf = infusionTimeAboveMic(plateauFree, cminFree, micSafe, tinf, k);
  const tAbove = Math.min(tInf + tPost, tau);

  return {
    tau, tinf, k, r0, plateau, accum, cmaxSs, cminSs, fu,
    cmaxFree, cminFree, plateauFree, tInf, tPost, tAbove,
    pct: (tAbove / tau) * 100,
    ratioPeak: cmaxFree / micSafe,
  };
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

/** Small segmented control for the categorical inputs (not exported). */
function Choice({ label, options, value, onChange }) {
  return (
    <div className="block text-[11px] text-slate-400">
      {label}
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-md border px-2 py-1 text-[10px] transition ${value === o.value ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400 hover:border-slate-500/60'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Native select for the longer categorical lists (not exported). */
function Pick({ label, options, value, onChange }) {
  return (
    <label className="block text-[11px] text-slate-400">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-700/60 bg-slate-900/70 px-2 py-1.5 text-[11px] text-slate-200"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

/* -------------------------------------------------- component */

export default function InfectiousDiseaseModule() {
  const { isDoctor } = useRole();

  /* demographics */
  const [age, setAge] = useState(64);
  const [sex, setSex] = useState('male');
  const [weight, setWeight] = useState(82);
  const [height, setHeight] = useState(176);
  const [usUnits, setUsUnits] = useState(false);

  /* infection status and baseline */
  const [suspectedInfection, setSuspectedInfection] = useState(true);
  const [baselineSofa, setBaselineSofa] = useState(2);

  /* vitals */
  const [temp, setTemp] = useState(38.6);
  const [hr, setHr] = useState(112);
  const [rr, setRr] = useState(20);
  const [sbp, setSbp] = useState(108);
  const [dbp, setDbp] = useState(62);
  const [gcs, setGcs] = useState(15);

  /* gas exchange */
  const [pao2, setPao2] = useState(84);
  const [fio2, setFio2] = useState(35);
  const [paco2, setPaco2] = useState(34);
  const [respSupport, setRespSupport] = useState(false);

  /* laboratory */
  const [platelets, setPlatelets] = useState(92);
  const [bilirubin, setBilirubin] = useState(14);
  const [creatinine, setCreatinine] = useState(168);
  const [urineOutput, setUrineOutput] = useState(720);
  const [wcc, setWcc] = useState(14.8);
  const [bandsPct, setBandsPct] = useState(8);
  const [lactate, setLactate] = useState(4.2);
  const [lactateRepeat, setLactateRepeat] = useState(3.4);
  const [lactateAltCause, setLactateAltCause] = useState(false);

  /* circulation support */
  const [adequateFluid, setAdequateFluid] = useState(true);
  const [pressorAgent, setPressorAgent] = useState('none');
  const [pressorDose, setPressorDose] = useState(0.05);

  /* meningitis: IDSA CT-before-LP indications */
  const [immunocompromised, setImmunocompromised] = useState(false);
  const [cnsDiseaseHx, setCnsDiseaseHx] = useState(false);
  const [seizure1wk, setSeizure1wk] = useState(false);
  const [papilloedema, setPapilloedema] = useState(false);
  const [abnormalLoc, setAbnormalLoc] = useState(false);
  const [focalDeficit, setFocalDeficit] = useState(false);

  /* endocarditis: Duke-ISCVID 2023 */
  const [cxOrganism, setCxOrganism] = useState('efaecalis');
  const [prostheticValve, setProstheticValve] = useState(false);
  const [echoPositive, setEchoPositive] = useState(false);
  const [advancedImaging, setAdvancedImaging] = useState(false);
  const [surgicalFindings, setSurgicalFindings] = useState(false);
  const [pcrPositive, setPcrPositive] = useState(false);
  const [predisposition, setPredisposition] = useState(false);
  const [vascularPhenomena, setVascularPhenomena] = useState(false);
  const [immunologicalPhenomena, setImmunologicalPhenomena] = useState(false);
  const [duke2023Minor, setDuke2023Minor] = useState(false);

  /* stewardship */
  const [culturesBeforeAbx, setCulturesBeforeAbx] = useState(true);
  const [susceptAvailable, setSusceptAvailable] = useState(true);
  const [sourceControlled, setSourceControlled] = useState(false);
  const [oralCandidate, setOralCandidate] = useState(false);
  const [cdiffRisk, setCdiffRisk] = useState(false);
  const [daysOnTherapy, setDaysOnTherapy] = useState(2);
  const [syndrome, setSyndrome] = useState('unknown');

  /* beta-lactam pharmacodynamics */
  const [blClass, setBlClass] = useState('penicillin');
  const [blDose, setBlDose] = useState(4000);
  const [blInfusion, setBlInfusion] = useState(0.5);
  const [blInterval, setBlInterval] = useState(8);
  const [blVd, setBlVd] = useState(22);
  const [blHalfLife, setBlHalfLife] = useState(1.0);
  const [blBinding, setBlBinding] = useState(20);
  const [blMic, setBlMic] = useState(8);

  /* renal / vancomycin */
  const [cgWeight, setCgWeight] = useState('actual');
  const [vancDailyDose, setVancDailyDose] = useState(2000);
  const [vancMic, setVancMic] = useState(1);
  const [vancClFraction, setVancClFraction] = useState(0.7);

  const female = sex === 'female';

  /* ------------------------------------------------------- unit conversions */

  const conv = useMemo(() => {
    const biliMgDl = bilirubin / BILI_DIVISOR;
    const creatMgDl = creatinine / CREAT_DIVISOR;
    const pao2Kpa = pao2 / KPA_TO_MMHG;
    const paco2Kpa = paco2 / KPA_TO_MMHG;
    const lactMgDl = lactate * LACTATE_MGDL_PER_MMOL;
    const lactRepeatMgDl = lactateRepeat * LACTATE_MGDL_PER_MMOL;
    return {
      pao2Text: usUnits
        ? `${f1(pao2)} mmHg (= ${f2(pao2Kpa)} kPa)`
        : `${f2(pao2Kpa)} kPa (= ${f1(pao2)} mmHg)`,
      paco2Text: usUnits
        ? `${f1(paco2)} mmHg (= ${f2(paco2Kpa)} kPa)`
        : `${f2(paco2Kpa)} kPa (= ${f1(paco2)} mmHg)`,
      biliText: usUnits
        ? `${f2(biliMgDl)} mg/dL (= ${f0(bilirubin)} µmol/L)`
        : `${f0(bilirubin)} µmol/L (= ${f2(biliMgDl)} mg/dL)`,
      creatText: usUnits
        ? `${f2(creatMgDl)} mg/dL (= ${f0(creatinine)} µmol/L)`
        : `${f0(creatinine)} µmol/L (= ${f2(creatMgDl)} mg/dL)`,
      lactText: usUnits
        ? `${f1(lactMgDl)} mg/dL (= ${f1(lactate)} mmol/L)`
        : `${f1(lactate)} mmol/L (= ${f1(lactMgDl)} mg/dL)`,
      lactRepeatText: usUnits
        ? `${f1(lactRepeatMgDl)} mg/dL (= ${f1(lactateRepeat)} mmol/L)`
        : `${f1(lactateRepeat)} mmol/L (= ${f1(lactRepeatMgDl)} mg/dL)`,
      wccText: usUnits
        ? `${f1(wcc)} x10^3/µL (= ${f1(wcc)} x10^9/L)`
        : `${f1(wcc)} x10^9/L (= ${f1(wcc * 1000)} /µL)`,
      biliMgDl,
      creatMgDl,
      fio2Fraction: fio2 / 100,
    };
  }, [bilirubin, creatinine, pao2, paco2, lactate, lactateRepeat, wcc, fio2, usUnits]);

  /* ------------------------------------------------------------- haemodynamics */

  const hae = useMemo(() => {
    const map = dbp + (sbp - dbp) / 3;
    const bsa = Math.sqrt((height * weight) / 3600); // Mosteller
    const crystalloidMl = 30 * weight;
    const dexamethasoneMg = 0.15 * weight;
    const clearancePct = lactate > 0 ? ((lactate - lactateRepeat) / lactate) * 100 : 0;
    return { map, bsa, crystalloidMl, dexamethasoneMg, clearancePct };
  }, [sbp, dbp, height, weight, lactate, lactateRepeat]);

  /* ------------------------------------------------------------------- SOFA */

  const sofa = useMemo(() => {
    const pf = conv.fio2Fraction > 0 ? pao2 / conv.fio2Fraction : 0;
    /* Respiration: grades 3 and 4 exist only "with respiratory support" in the
       original definition, so an unsupported patient is capped at 2. */
    const respRaw = pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 ? 2 : pf >= 100 ? 3 : 4;
    const resp = pf < 200 && !respSupport ? 2 : respRaw;
    const coag = platelets >= 150 ? 0 : platelets >= 100 ? 1 : platelets >= 50 ? 2 : platelets >= 20 ? 3 : 4;
    const liver = conv.biliMgDl < 1.2 ? 0 : conv.biliMgDl < 2.0 ? 1 : conv.biliMgDl < 6.0 ? 2 : conv.biliMgDl < 12.0 ? 3 : 4;

    const onVasopressor = pressorAgent === 'dopamine' || pressorAgent === 'epinephrine' || pressorAgent === 'norepinephrine';
    const cardio = pressorAgent === 'none'
      ? (hae.map < 70 ? 1 : 0)
      : pressorAgent === 'dobutamine'
        ? 2
        : pressorAgent === 'dopamine'
          ? (pressorDose > 15 ? 4 : pressorDose > 5 ? 3 : 2)
          : (pressorDose > 0.1 ? 4 : 3);

    const cns = gcs >= 15 ? 0 : gcs >= 13 ? 1 : gcs >= 10 ? 2 : gcs >= 6 ? 3 : 4;

    /* Renal: the published bands leave gaps at 1.9-2.0, 3.4-3.5 and 4.9-5.0.
       Resolved with the standard "< upper bound" convention. */
    const renalByCreat = conv.creatMgDl < 1.2 ? 0 : conv.creatMgDl < 2.0 ? 1 : conv.creatMgDl < 3.5 ? 2 : conv.creatMgDl < 5.0 ? 3 : 4;
    const renalByUo = urineOutput < 200 ? 4 : urineOutput < 500 ? 3 : 0;
    const renal = Math.max(renalByCreat, renalByUo);

    const total = Math.min(24, Math.max(0, resp + coag + liver + cardio + cns + renal));
    const rows = [
      {
        key: 'resp', system: 'Respiration', value: `P/F ${f0(pf)} (${conv.pao2Text} / FiO2 ${fio2} %)`, score: resp,
        bands: '0: P/F >= 400 · 1: 300-399 · 2: 200-299 · 3: < 200 with support · 4: < 100 with support',
        note: respSupport
          ? 'Respiratory support is on, so grades 3 and 4 are reachable.'
          : 'No respiratory support recorded, so the grade is capped at 2 however low the P/F ratio is.',
      },
      {
        key: 'coag', system: 'Coagulation', value: `platelets ${f0(platelets)} x10^9/L`, score: coag,
        bands: '0: >= 150 · 1: 100-149 · 2: 50-99 · 3: 20-49 · 4: < 20 (x10^9/L)',
        note: 'No transfusion variable exists in the original score, so a platelet count supported by transfusion still scores.',
      },
      {
        key: 'liver', system: 'Liver', value: `bilirubin ${conv.biliText}`, score: liver,
        bands: '0: < 1.2 · 1: 1.2-1.9 · 2: 2.0-5.9 · 3: 6.0-11.9 · 4: >= 12.0 (mg/dL)',
        note: `µmol/L divided by ${BILI_DIVISOR} gives mg/dL. Transaminases and INR are not part of SOFA.`,
      },
      {
        key: 'cardio', system: 'Cardiovascular', value: `MAP ${f1(hae.map)} mmHg · ${pressorAgent === 'none' ? 'no vasoactive agent' : `${pressorAgent} ${f2(pressorDose)} µg/kg/min`}`, score: cardio,
        bands: '0: MAP >= 70 · 1: MAP < 70 · 2: dopamine <= 5 or dobutamine any dose · 3: dopamine > 5 or epi/nor <= 0.1 · 4: dopamine > 15 or epi/nor > 0.1 (µg/kg/min)',
        note: 'Any vasopressor scores at least 2 regardless of the MAP it achieves — the drug, not the pressure, is what is being measured.',
      },
      {
        key: 'cns', system: 'Central nervous system', value: `GCS ${gcs}`, score: cns,
        bands: '0: GCS 15 · 1: 13-14 · 2: 10-12 · 3: 6-9 · 4: < 6',
        note: 'Sedation confounds this sub-score more than any other; a sedated patient scores CNS points they did not earn.',
      },
      {
        key: 'renal', system: 'Renal', value: `creatinine ${conv.creatText} · urine ${f0(urineOutput)} mL/day`, score: renal,
        bands: 'creatinine mg/dL 0: < 1.2 · 1: 1.2-1.9 · 2: 2.0-3.4 · 3: 3.5-4.9 · 4: >= 5.0; urine output < 500 mL/day = 3, < 200 mL/day = 4',
        note: `Creatinine band ${renalByCreat}, urine band ${renalByUo}; the organ takes the higher (${renal}). Dialysis is not a SOFA variable, which is a known weakness of the score.`,
      },
    ];
    return { pf, resp, coag, liver, cardio, cns, renal, renalByCreat, renalByUo, onVasopressor, total, rows };
  }, [pao2, conv.fio2Fraction, conv.pao2Text, conv.biliText, conv.biliMgDl, conv.creatText, conv.creatMgDl, fio2, respSupport, platelets, hae.map, pressorAgent, pressorDose, gcs, urineOutput]);

  const sepsis3 = useMemo(() => {
    const delta = sofa.total - baselineSofa;
    const meetsSepsis = suspectedInfection && delta >= 2;
    const idx = clampIndex(seymourIndex(sofa.total), SEYMOUR_MORTALITY.length);
    const row = SEYMOUR_MORTALITY[idx];
    const meetsShock = meetsSepsis && adequateFluid && sofa.onVasopressor && lactate > 2;
    const shockConjuncts = [
      { key: 'c1', item: 'Suspected or proven infection', met: suspectedInfection, detail: suspectedInfection ? 'infection is flagged on this record' : 'no infection flagged — sepsis cannot be diagnosed' },
      { key: 'c2', item: 'Acute SOFA rise >= 2 from baseline', met: delta >= 2, detail: `SOFA ${sofa.total} − baseline ${baselineSofa} = ${delta >= 0 ? '+' : ''}${delta}` },
      { key: 'c3', item: 'Adequate fluid resuscitation already given', met: adequateFluid, detail: adequateFluid ? `crystalloid ${f0(hae.crystalloidMl)} mL (30 mL/kg x ${f0(weight)} kg) recorded as given` : 'fluids not yet adequate — the shock definition cannot be applied until they are' },
      { key: 'c4', item: 'Vasopressor required to hold MAP >= 65 mmHg', met: sofa.onVasopressor, detail: sofa.onVasopressor ? `${pressorAgent} ${f2(pressorDose)} µg/kg/min` : pressorAgent === 'dobutamine' ? 'dobutamine is an inotrope, not a vasopressor — it does NOT satisfy this limb' : 'no vasopressor running' },
      { key: 'c5', item: 'Lactate > 2 mmol/L (> 18 mg/dL)', met: lactate > 2, detail: `${conv.lactText} — ${lactate > 2 ? 'above' : 'at or below'} the 2 mmol/L threshold` },
    ];
    const metCount = shockConjuncts.reduce((a, c) => (c.met ? a + 1 : a), 0);
    const label = meetsShock
      ? 'Septic shock'
      : meetsSepsis
        ? 'Sepsis without shock'
        : suspectedInfection
          ? 'Infection without organ dysfunction meeting Sepsis-3'
          : 'No suspected infection flagged';
    const tone = meetsShock ? 'crit' : meetsSepsis ? 'warn' : 'ok';
    const mortality = meetsShock ? 'above 40 %' : `approx ${f1(row.pct)} % (SOFA band ${row.band}, cohort average)`;
    return { delta, meetsSepsis, meetsShock, shockConjuncts, metCount, label, tone, row, idx, mortality };
  }, [sofa.total, sofa.onVasopressor, baselineSofa, suspectedInfection, adequateFluid, lactate, hae.crystalloidMl, weight, conv.lactText, pressorAgent, pressorDose]);

  /* ------------------------------------------------- qSOFA and SIRS screens */

  const screens = useMemo(() => {
    const qRows = [
      { key: 'q1', item: 'Respiratory rate >= 22 /min', met: rr >= 22, shown: `RR ${f0(rr)} /min` },
      { key: 'q2', item: 'Altered mentation (GCS < 15)', met: gcs < 15, shown: `GCS ${gcs}` },
      { key: 'q3', item: 'Systolic BP <= 100 mmHg', met: sbp <= 100, shown: `SBP ${f0(sbp)} mmHg` },
    ];
    const qScore = Math.min(3, qRows.reduce((a, r) => (r.met ? a + 1 : a), 0));

    const sTemp = temp > 38 || temp < 36;
    const sHr = hr > 90;
    const sResp = rr > 20 || paco2 < 32;
    const sWcc = wcc > 12 || wcc < 4 || bandsPct > 10;
    const sRows = [
      { key: 's1', item: 'Temperature > 38.0 C or < 36.0 C', met: sTemp, shown: `${f1(temp)} C` },
      { key: 's2', item: 'Heart rate > 90 /min', met: sHr, shown: `${f0(hr)} /min` },
      { key: 's3', item: 'RR > 20 /min or PaCO2 < 32 mmHg', met: sResp, shown: `RR ${f0(rr)} /min, PaCO2 ${f1(paco2)} mmHg` },
      { key: 's4', item: 'WCC > 12 000 or < 4000 /µL, or > 10 % bands', met: sWcc, shown: `${f1(wcc)} x10^9/L, ${f0(bandsPct)} % bands` },
    ];
    const sScore = Math.min(4, sRows.reduce((a, r) => (r.met ? a + 1 : a), 0));

    const qPositive = qScore >= 2;
    const sPositive = sScore >= 2;
    const discordant = qPositive !== sPositive;
    const verdict = discordant
      ? (sPositive
        ? 'SIRS positive, qSOFA negative'
        : 'qSOFA positive, SIRS negative')
      : (qPositive ? 'Both positive' : 'Both negative');
    const consequence = discordant
      ? (sPositive
        ? 'SIRS catches what qSOFA misses. Acting on qSOFA alone here would have deferred the sepsis pathway in a patient whose organ dysfunction is documented by SOFA.'
        : 'qSOFA catches what SIRS misses. This is the blunted-response phenotype — older, cirrhotic, uraemic, on beta-blockers or corticosteroids, or neutropenic so the white cell criterion cannot fire.')
      : (qPositive
        ? 'Both instruments agree that this patient is high risk. Agreement in the positive direction is reassuring but adds no information beyond either test alone.'
        : 'Both instruments are negative. That is the dangerous direction to be wrong in: neither screen excludes sepsis, and SOFA is the only one of the three that measures organ dysfunction directly.');
    return { qRows, qScore, sRows, sScore, qPositive, sPositive, discordant, verdict, consequence };
  }, [rr, gcs, sbp, temp, hr, paco2, wcc, bandsPct]);

  /* --------------------------------------------- beta-lactam pharmacodynamics */

  const pd = useMemo(() => {
    const target = BL_TARGETS[blClass] ?? BL_TARGETS.penicillin;
    const asPrescribed = ftAboveMic(blDose, blInfusion, blInterval, blVd, blHalfLife, blBinding, blMic);
    const fourXMic = ftAboveMic(blDose, blInfusion, blInterval, blVd, blHalfLife, blBinding, blMic * 4);
    const scenarios = [
      { key: 'rx', label: `As prescribed (${f2(asPrescribed.tinf)} h infusion)`, tinf: blInfusion },
      { key: 'ext', label: 'Extended infusion (3 h)', tinf: 3 },
      { key: 'cont', label: `Continuous infusion (${f0(blInterval)} h)`, tinf: blInterval },
    ].reduce((acc, s) => {
      const clamped = Math.min(Math.max(s.tinf, 0.25), blInterval);
      return acc.some((a) => Math.abs(a.tinf - clamped) < 0.01)
        ? acc
        : [...acc, { ...s, tinf: clamped, res: ftAboveMic(blDose, clamped, blInterval, blVd, blHalfLife, blBinding, blMic) }];
    }, []);
    const meetsClassic = asPrescribed.pct >= target.classic;
    const meetsCritical = asPrescribed.pct >= 100;
    const meetsFourX = fourXMic.pct >= 100;
    const dailyDose = blInterval > 0 ? (blDose * 24) / blInterval : 0;
    return { target, asPrescribed, fourXMic, scenarios, meetsClassic, meetsCritical, meetsFourX, dailyDose };
  }, [blClass, blDose, blInfusion, blInterval, blVd, blHalfLife, blBinding, blMic]);

  /* ------------------------------------------------ renal function and AUC */

  const renal = useMemo(() => {
    const ibw = devineIbw(sex, height);
    const abw = ibw + 0.4 * Math.max(weight - ibw, 0);
    const obese = ibw > 0 ? weight / ibw >= 1.2 : false;
    const weightUsed = cgWeight === 'ibw' ? ibw : cgWeight === 'abw' ? abw : weight;
    const crcl = cockcroftGault(age, sex, weightUsed, conv.creatMgDl);
    const crclActual = cockcroftGault(age, sex, weight, conv.creatMgDl);
    const crclIbw = cockcroftGault(age, sex, ibw, conv.creatMgDl);
    const crclAbw = cockcroftGault(age, sex, abw, conv.creatMgDl);
    const indexed = hae.bsa > 0 ? (crcl * 1.73) / hae.bsa : crcl;
    const arc = indexed > 130;
    const band = crcl >= 50 ? 'b50' : crcl >= 30 ? 'b3049' : 'b1029';
    const bandLabel = crcl >= 50 ? 'CrCl >= 50 mL/min' : crcl >= 30 ? 'CrCl 30-49 mL/min' : 'CrCl 10-29 mL/min';

    const clMlMin = crcl * vancClFraction;
    const clLh = (clMlMin * 60) / 1000;
    const auc24 = clLh > 0 ? vancDailyDose / clLh : 0;
    const aucMic = vancMic > 0 ? auc24 / vancMic : 0;
    const cAvg = auc24 / 24;
    const doseFor400 = 400 * clLh;
    const doseFor600 = 600 * clLh;
    /* Sensitivity of the AUC to the assumed clearance fraction. The spread
       between these two numbers is the reason the 2020 consensus recommends
       Bayesian estimation rather than a fixed ratio. */
    const clAt06 = (crcl * 0.6 * 60) / 1000;
    const clAt08 = (crcl * 0.8 * 60) / 1000;
    const aucAt06 = clAt06 > 0 ? vancDailyDose / clAt06 : 0;
    const aucAt08 = clAt08 > 0 ? vancDailyDose / clAt08 : 0;
    const mgKgDay = weight > 0 ? vancDailyDose / weight : 0;

    return {
      ibw, abw, obese, weightUsed, crcl, crclActual, crclIbw, crclAbw, indexed, arc, band, bandLabel,
      clMlMin, clLh, auc24, aucMic, cAvg, doseFor400, doseFor600, aucAt06, aucAt08, mgKgDay,
    };
  }, [sex, height, weight, age, cgWeight, conv.creatMgDl, hae.bsa, vancClFraction, vancDailyDose, vancMic]);

  /* -------------------------------------------------------- meningitis LP */

  const meningitis = useMemo(() => {
    const rows = [
      { key: 'm1', item: 'Immunocompromised state', met: immunocompromised, note: 'HIV, immunosuppressive therapy, solid-organ or haematopoietic transplant' },
      { key: 'm2', item: 'History of CNS disease', met: cnsDiseaseHx, note: 'Mass lesion, stroke or focal infection' },
      { key: 'm3', item: 'New-onset seizure within one week of presentation', met: seizure1wk, note: 'A remote seizure history is not this criterion' },
      { key: 'm4', item: 'Papilloedema', met: papilloedema, note: 'Requires fundoscopy, which is often skipped and often unreliable in the acute setting' },
      { key: 'm5', item: 'Abnormal level of consciousness', met: abnormalLoc, note: `GCS on this record is ${gcs}${gcs < 15 && !abnormalLoc ? ' — below 15, which the IDSA list would itself treat as an abnormal level of consciousness' : ''}` },
      { key: 'm6', item: 'Focal neurological deficit', met: focalDeficit, note: 'Including a dilated non-reactive pupil, abnormal oculocephalic responses or a gaze palsy' },
    ];
    const anyMet = rows.some((r) => r.met);
    const count = rows.reduce((a, r) => (r.met ? a + 1 : a), 0);
    const impliedByGcs = gcs < 15 && !abnormalLoc;
    return { rows, anyMet, count, impliedByGcs, decision: anyMet ? 'CT first, then LP' : 'LP immediately' };
  }, [immunocompromised, cnsDiseaseHx, seizure1wk, papilloedema, abnormalLoc, focalDeficit, gcs]);

  /* -------------------------------------------------- Duke-ISCVID 2023 IE */

  const duke = useMemo(() => {
    const typical = cxOrganism === 'saureus' || cxOrganism === 'viridans' || cxOrganism === 'efaecalis' || cxOrganism === 'slugdunensis';
    const coxiella = cxOrganism === 'coxiella';
    const persistent = cxOrganism === 'persistent';
    const singleAtypical = cxOrganism === 'singleAtypical';
    const organismText = {
      none: 'blood cultures negative or not yet resulted',
      saureus: 'Staphylococcus aureus in two separate cultures',
      viridans: 'viridans streptococci / S. gallolyticus / S. anginosus group in two separate cultures',
      efaecalis: 'Enterococcus faecalis in two separate cultures, no primary focus',
      slugdunensis: 'Staphylococcus lugdunensis in two separate cultures',
      coxiella: 'a single culture positive for Coxiella burnetii, or anti-phase-1 IgG > 1:800',
      persistent: 'persistently positive cultures for an organism capable of causing IE that is not on the typical list',
      singleAtypical: 'a single positive culture for an organism that does not otherwise qualify',
    }[cxOrganism] ?? 'not specified';

    const majorRows = [
      { key: 'j1', item: 'Blood cultures positive for a typical organism', met: typical || coxiella || persistent, detail: `${organismText}. Two separate cultures for the typical list; >= 2 cultures drawn more than 12 h apart, or all of 3, or a majority of >= 4 drawn at least 1 h apart, for the persistent list; a single culture or a phase-1 IgG titre above 1:800 for Coxiella.` },
      { key: 'j2', item: 'Imaging positive for endocarditis', met: echoPositive || advancedImaging, detail: `Echocardiography (vegetation, abscess, pseudoabscess, fistula, perforating lesion or new partial prosthetic-valve dehiscence): ${echoPositive ? 'positive' : 'negative or not done'}. Advanced imaging — abnormal periprosthetic activity on 18F-FDG PET/CT or radiolabelled-leucocyte SPECT/CT in a valve implanted more than 3 months earlier, or a definite paravalvular lesion on cardiac CT: ${advancedImaging ? 'positive' : 'negative or not done'}.` },
      { key: 'j3', item: 'Surgical or autopsy findings of IE', met: surgicalFindings, detail: 'Vegetation, abscess, fistula or a perforating lesion found at surgery or autopsy. Elevated to a major criterion in the 2023 revision.' },
      { key: 'j4', item: 'Positive PCR or other nucleic-acid test for a typical organism', met: pcrPositive, detail: 'Blood or tissue NAIT. New as a major criterion in the 2023 revision; most relevant after antibiotics have sterilised the blood cultures.' },
    ];

    const feverMet = temp > 38;
    const minorRows = [
      { key: 'n1', item: 'Predisposition', met: predisposition, detail: 'A predisposing cardiac condition, or injection drug use' },
      { key: 'n2', item: 'Fever above 38.0 C', met: feverMet, detail: `Derived from the temperature slider, not toggled, so the page cannot contradict itself: ${f1(temp)} C` },
      { key: 'n3', item: 'Vascular phenomena', met: vascularPhenomena, detail: 'Major arterial emboli, septic pulmonary infarcts, mycotic aneurysm, intracranial haemorrhage, conjunctival haemorrhage, acute end-organ damage including glomerulonephritis' },
      { key: 'n4', item: 'Immunological phenomena', met: immunologicalPhenomena, detail: 'Glomerulonephritis, Osler nodes, Roth spots, rheumatoid factor. Note that glomerulonephritis appears in BOTH this list and the vascular list in different versions of the criteria — count it once, not twice.' },
      { key: 'n5', item: 'Microbiological evidence not meeting a major criterion', met: singleAtypical, detail: 'A positive blood culture, or a positive PCR/NAIT, for an organism that does not satisfy the major microbiological criterion' },
      { key: 'n6', item: '2023 addition — new valvular regurgitation, or surgical/autopsy findings involving a prosthetic valve', met: duke2023Minor, detail: 'One of the minor criteria introduced or reclassified in the 2023 revision' },
    ];

    const major = majorRows.reduce((a, r) => (r.met ? a + 1 : a), 0);
    const minor = minorRows.reduce((a, r) => (a + (r.met ? 1 : 0)), 0);
    const definite = major >= 2 || (major === 1 && minor >= 3) || minor >= 5;
    const possible = !definite && ((major === 1 && minor >= 1) || minor >= 3);
    const verdict = definite ? 'Definite infective endocarditis' : possible ? 'Possible infective endocarditis' : 'Does not meet Duke-ISCVID criteria';
    const tone = definite ? 'crit' : possible ? 'warn' : 'ok';
    const path = definite
      ? (major >= 2 ? '2 major criteria' : major === 1 ? '1 major + 3 or more minor' : '5 minor criteria')
      : possible
        ? (major === 1 ? '1 major + 1 or more minor' : '3 or more minor criteria')
        : 'fewer criteria than "possible" requires';
    return { majorRows, minorRows, major, minor, definite, possible, verdict, tone, path, typical, organismText, feverMet };
  }, [cxOrganism, echoPositive, advancedImaging, surgicalFindings, pcrPositive, predisposition, temp, vascularPhenomena, immunologicalPhenomena, duke2023Minor]);

  /* ------------------------------------------------------------- stewardship */

  const steward = useMemo(() => {
    const organismKnown = cxOrganism !== 'none' && cxOrganism !== 'singleAtypical';
    const stable = pressorAgent === 'none' && hae.map >= 65 && temp <= 38.3;
    const dueDays = daysOnTherapy >= 3 ? 'overdue' : daysOnTherapy >= 2 ? 'due now' : 'not yet due';
    const q1 = suspectedInfection
      ? (organismKnown
        ? `Infection is flagged and cultures grew a qualifying organism (${duke.organismText}). The question now is whether it is colonisation, contamination or true infection — a single coagulase-negative staphylococcus from one of four bottles is usually not a pathogen.`
        : 'Infection is flagged but no qualifying organism has been identified. Re-examine the non-infective mimics (drug fever, VTE, pancreatitis, vasculitis, haemorrhage) and repeat cultures before assuming the diagnosis.')
      : 'No infection is flagged. The most valuable stewardship intervention is stopping an antibiotic that was never indicated.';
    const q2 = !susceptAvailable
      ? 'Susceptibilities are not available yet, so the empiric spectrum must stand. Set an explicit review date so the choice is revisited rather than drifts.'
      : organismKnown
        ? `Pathogen and susceptibilities are known. The empiric spectrum should now be narrowed to the agent with the tightest activity that the isolate supports — for a susceptible Enterococcus faecalis that is usually amoxicillin or ampicillin rather than a broad beta-lactam plus an anti-MRSA agent.`
        : 'Susceptibilities are available but no pathogen is recorded — a contradiction worth resolving before narrowing anything.';
    const q3 = !oralCandidate
      ? 'Not currently an IV-to-oral candidate. The usual gates are haemodynamic stability, a functioning and absorbing gut, no malabsorption or interacting drugs, and a bioavailable oral option for the organism.'
      : stable
        ? 'Candidate, and haemodynamically stable (no vasopressor, MAP at or above 65, temperature at or below 38.3 C). OVIVA showed oral therapy is non-inferior to IV even in bone and joint infection, so the route question is worth asking early.'
        : 'Marked as a candidate but not haemodynamically stable on the current record — hold the switch until the pressor is off and the MAP holds.';
    const q4 = syndrome === 'unknown'
      ? 'Cannot be set. Duration follows the syndrome, and no syndrome is selected. This is the most common real-world gap: a default of 14 days is chosen because nobody named the infection.'
      : (SYNDROME_EVIDENCE.find((s) => s.key === syndrome)?.days ?? 'cannot be set');
    const cdiff = cdiffRisk
      ? 'High recurrence risk is flagged. Current IDSA/SHEA guidance prefers fidaxomicin over vancomycin for a first episode, and bezlotoxumab is considered for patients at high risk of recurrence.'
      : 'No prior C. difficile flagged, but every additional day of unnecessary broad-spectrum exposure raises the risk. Fidaxomicin is now preferred over vancomycin for a first episode in current IDSA/SHEA guidance.';
    return { organismKnown, stable, dueDays, q1, q2, q3, q4, cdiff };
  }, [cxOrganism, susceptAvailable, oralCandidate, syndrome, suspectedInfection, pressorAgent, hae.map, temp, daysOnTherapy, cdiffRisk, duke.organismText]);

  return (
    <PageShell
      kicker="Module 06 · Infection, sepsis and antimicrobial pharmacology"
      title="Infectious disease — organ dysfunction, screening discordance and drug exposure"
      doctorLead="Seven decision problems worked end to end on one synthetic record: the full six-system SOFA with Sepsis-3 and the Seymour derivation mortality bands, qSOFA against SIRS on the same patient where the two published screens disagree, the Sepsis-3 shock conjunction with the timed Hour-1 bundle, %fT>MIC solved from a one-compartment infusion model, Cockcroft-Gault clearance with a six-agent adjustment table and a first-principles vancomycin AUC24 against the 2020 consensus target, the 2023 Duke-ISCVID endocarditis criteria, and the IDSA CT-before-LP decision with a four-way CSF pattern table."
      patientLead="This page works out how badly an infection is affecting the organs, compares two different warning-score systems that can disagree about the same person, explains what has to happen in the first hour of a serious infection, and shows how long an antibiotic stays above the level that kills bacteria. Every number is shown with the working behind it."
      guidance="You can move the sliders to see how each decision changes. Nothing here starts, stops or doses an antibiotic. Antibiotic choices depend on which germ is growing, what your local hospital's resistance patterns look like, and your own kidney and liver function — that is a conversation for the infectious-diseases team, not an app."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">SOFA · Sepsis-3</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">qSOFA vs SIRS</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Hour-1 bundle</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">%fT&gt;MIC</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">CrCl · vancomycin AUC</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Duke-ISCVID 2023</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">CT before LP · CSF</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="SOFA total"
          value={sofa.total}
          unit="/ 24"
          ci={`Seymour 2016 band ${sepsis3.row.band} → ${f1(sepsis3.row.pct)} % in-hospital mortality (cohort average)`}
          doctorNote={`resp ${sofa.resp} · coag ${sofa.coag} · liver ${sofa.liver} · cardio ${sofa.cardio} · CNS ${sofa.cns} · renal ${sofa.renal}`}
          patientNote={sofa.total >= 6 ? 'Several organs are being affected by the infection' : sofa.total >= 2 ? 'The infection is affecting how some organs work' : 'The organs are coping well so far'}
          tone={sofa.total >= 10 ? 'crit' : sofa.total >= 5 ? 'warn' : sofa.total >= 2 ? 'info' : 'ok'}
        />
        <StatCard
          label="Change from baseline"
          value={`${sepsis3.delta >= 0 ? '+' : ''}${sepsis3.delta}`}
          unit="SOFA points"
          ci={`Sepsis-3 threshold is a rise of 2 or more · baseline ${baselineSofa} (an assumption, not a measurement)`}
          doctorNote={sepsis3.meetsSepsis ? 'Sepsis-3 met: suspected infection plus an acute SOFA rise of 2 or more' : 'Sepsis-3 not met — but a baseline SOFA is almost never documented, so in practice the absolute score is what gets used'}
          patientNote={sepsis3.meetsSepsis ? 'This meets the medical definition of sepsis' : 'This does not currently meet the definition of sepsis'}
          tone={sepsis3.meetsSepsis ? 'warn' : 'ok'}
        />
        <StatCard
          label="qSOFA / SIRS"
          value={`${screens.qScore} / ${screens.sScore}`}
          unit="points"
          ci={screens.discordant ? `DISCORDANT — ${screens.verdict}` : `concordant — ${screens.verdict}`}
          doctorNote="qSOFA is 0-3 (high risk at 2 or more); SIRS is 0-4 (positive at 2 or more). They are different instruments and are allowed to disagree."
          patientNote={screens.discordant ? 'Two different warning scores were checked and they disagree — which is why clinicians look at more than one' : 'The warning scores agree with each other'}
          tone={screens.discordant ? 'crit' : screens.qPositive ? 'warn' : 'info'}
        />
        <StatCard
          label="Septic shock"
          value={sepsis3.meetsShock ? 'yes' : 'no'}
          ci={`${sepsis3.metCount} of 5 conjuncts met · hospital mortality ${sepsis3.mortality}`}
          doctorNote="Shock needs BOTH a vasopressor to hold MAP at 65 or above AND a lactate above 2 mmol/L after adequate fluid. Meeting only one is sepsis, not shock."
          patientNote={sepsis3.meetsShock ? 'This is the most serious form of infection and needs intensive care' : 'Serious infection, but blood pressure is being maintained without drugs that squeeze the blood vessels'}
          tone={sepsis3.meetsShock ? 'crit' : sepsis3.meetsSepsis ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic patient, seven decisions"
        subtitle="Every section below reads the same record; change one value and all seven update. All patients on this page are synthetic."
        right={
          <Choice
            label="Display units"
            value={usUnits ? 'us' : 'si'}
            onChange={(v) => setUsUnits(v === 'us')}
            options={[{ value: 'si', label: 'SI' }, { value: 'us', label: 'conventional' }]}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics, vitals and gas exchange</div>
            <Slider label="Age" unit="y" value={age} min={18} max={95} onChange={setAge} />
            <Choice
              label="Sex assigned at birth"
              value={sex}
              onChange={setSex}
              options={[{ value: 'male', label: 'male' }, { value: 'female', label: 'female' }]}
            />
            <Slider label="Weight" unit="kg" value={weight} min={30} max={200} onChange={setWeight} />
            <Slider label="Height" unit="cm" value={height} min={130} max={210} onChange={setHeight} />
            <Slider label="Temperature" unit="C" value={temp} min={33} max={42} step={0.1} onChange={setTemp} />
            <Slider label="Heart rate" unit="/min" value={hr} min={30} max={200} onChange={setHr} />
            <Slider label="Respiratory rate" unit="/min" value={rr} min={6} max={45} onChange={setRr} />
            <Slider label="Systolic BP" unit="mmHg" value={sbp} min={50} max={200} onChange={setSbp} />
            <Slider label="Diastolic BP" unit="mmHg" value={dbp} min={30} max={130} onChange={setDbp} />
            <Slider label="Glasgow Coma Scale" unit="" value={gcs} min={3} max={15} onChange={setGcs} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>MAP = DBP + (SBP − DBP) / 3</div>
              <div>&nbsp;&nbsp;&nbsp;&nbsp;= {f0(dbp)} + ({f0(sbp)} − {f0(dbp)}) / 3 = {f0(dbp)} + {f1((sbp - dbp) / 3)} = {f1(hae.map)} mmHg</div>
              <div>BSA (Mosteller) = √({f0(height)} × {f0(weight)} / 3600) = {f2(hae.bsa)} m²</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Laboratory and circulation support</div>
            <Slider label="PaO2 (slider is in mmHg)" unit="mmHg" value={pao2} min={30} max={450} onChange={setPao2} />
            <Slider label="FiO2" unit="%" value={fio2} min={21} max={100} onChange={setFio2} />
            <Slider label="PaCO2" unit="mmHg" value={paco2} min={15} max={70} onChange={setPaco2} />
            <Slider label="Platelets" unit="x10^9/L" value={platelets} min={5} max={500} onChange={setPlatelets} />
            <Slider label="Bilirubin" unit="µmol/L" value={bilirubin} min={2} max={400} onChange={setBilirubin} />
            <Slider label="Creatinine" unit="µmol/L" value={creatinine} min={20} max={1500} onChange={setCreatinine} />
            <Slider label="Urine output" unit="mL/day" value={urineOutput} min={0} max={3000} step={10} onChange={setUrineOutput} />
            <Slider label="White cell count" unit="x10^9/L" value={wcc} min={0.2} max={40} step={0.1} onChange={setWcc} />
            <Slider label="Band forms" unit="%" value={bandsPct} min={0} max={40} onChange={setBandsPct} />
            <Slider label="Lactate, initial" unit="mmol/L" value={lactate} min={0.2} max={15} step={0.1} onChange={setLactate} />
            <Slider label="Lactate, repeat at 2-4 h" unit="mmol/L" value={lactateRepeat} min={0.1} max={15} step={0.1} onChange={setLactateRepeat} />
            <Slider label="Baseline SOFA (assumed, not measured)" unit="" value={baselineSofa} min={0} max={24} onChange={setBaselineSofa} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>PaO2 {conv.pao2Text} · 1 kPa = {KPA_TO_MMHG} mmHg</div>
              <div>PaCO2 {conv.paco2Text}</div>
              <div>bilirubin {conv.biliText} · µmol/L ÷ {BILI_DIVISOR}</div>
              <div>creatinine {conv.creatText} · µmol/L ÷ {CREAT_DIVISOR}</div>
              <div>lactate {conv.lactText} · 1 mmol/L = {LACTATE_MGDL_PER_MMOL} mg/dL</div>
              <div>WCC {conv.wccText}</div>
              <div>P/F = {f1(pao2)} ÷ {f2(conv.fio2Fraction)} = {f0(sofa.pf)}</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Infection status and support</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Toggle label="Suspected or proven infection" value={suspectedInfection} onChange={setSuspectedInfection} hint="Sepsis-3 cannot be diagnosed without this" />
              <Toggle label="Respiratory support in use" value={respSupport} onChange={setRespSupport} hint="Invasive mechanical ventilation in the original definition; many implementations also accept NIV or CPAP" />
              <Toggle label="Adequate fluid resuscitation given" value={adequateFluid} onChange={setAdequateFluid} hint={`30 mL/kg = ${f0(hae.crystalloidMl)} mL crystalloid · the shock definition only applies after this`} />
              <Toggle label="Raised lactate has a non-hypoperfusion cause" value={lactateAltCause} onChange={setLactateAltCause} hint="Beta-agonists, thiamine deficiency, liver failure, metformin, recent seizure, malignancy" />
            </div>
            <Choice
              label="Vasoactive agent"
              value={pressorAgent}
              onChange={setPressorAgent}
              options={[
                { value: 'none', label: 'none' },
                { value: 'dopamine', label: 'dopamine' },
                { value: 'dobutamine', label: 'dobutamine' },
                { value: 'epinephrine', label: 'epinephrine' },
                { value: 'norepinephrine', label: 'norepinephrine' },
              ]}
            />
            <Slider label="Vasoactive dose (applies only when an agent is selected)" unit="µg/kg/min" value={pressorDose} min={0} max={20} step={0.01} onChange={setPressorDose} />
            <div className="pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Dose bands that matter</div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[10px] leading-relaxed text-slate-400">
              <div>dopamine ≤ 5 → SOFA 2 · &gt; 5 → 3 · &gt; 15 → 4</div>
              <div>epinephrine / norepinephrine ≤ 0.1 → 3 · &gt; 0.1 → 4</div>
              <div>dobutamine at any dose → 2 (and is NOT a vasopressor, so it cannot satisfy the shock definition)</div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-700/50 pt-4 lg:grid-cols-3">
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Beta-lactam regimen</div>
            <Choice
              label="Drug class (sets the published PD target)"
              value={blClass}
              onChange={setBlClass}
              options={[
                { value: 'penicillin', label: 'penicillin' },
                { value: 'cephalosporin', label: 'cephalosporin' },
                { value: 'carbapenem', label: 'carbapenem' },
              ]}
            />
            <Slider label="Dose per administration" unit="mg" value={blDose} min={250} max={6000} step={250} onChange={setBlDose} />
            <Slider label="Infusion duration" unit="h" value={blInfusion} min={0.25} max={8} step={0.25} onChange={setBlInfusion} />
            <Slider label="Dosing interval (tau)" unit="h" value={blInterval} min={4} max={24} onChange={setBlInterval} />
            <Slider label="Volume of distribution" unit="L" value={blVd} min={5} max={80} onChange={setBlVd} />
            <Slider label="Elimination half-life" unit="h" value={blHalfLife} min={0.2} max={12} step={0.1} onChange={setBlHalfLife} />
            <Slider label="Protein binding" unit="%" value={blBinding} min={0} max={99} onChange={setBlBinding} />
            <Slider label="Organism MIC" unit="mg/L" value={blMic} min={0.25} max={32} step={0.25} onChange={setBlMic} />
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Renal and vancomycin</div>
            <Choice
              label="Body weight used for Cockcroft-Gault"
              value={cgWeight}
              onChange={setCgWeight}
              options={[
                { value: 'actual', label: 'actual' },
                { value: 'ibw', label: 'ideal' },
                { value: 'abw', label: 'adjusted' },
              ]}
            />
            <Slider label="Vancomycin total daily dose" unit="mg" value={vancDailyDose} min={250} max={4000} step={250} onChange={setVancDailyDose} />
            <Slider label="Vancomycin organism MIC" unit="mg/L" value={vancMic} min={0.25} max={4} step={0.25} onChange={setVancMic} />
            <Slider label="Vancomycin clearance as a fraction of CrCl (teaching assumption, not a published constant)" unit="" value={vancClFraction} min={0.4} max={1} step={0.05} onChange={setVancClFraction} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[10px] leading-relaxed text-slate-400">
              <div>IBW (Devine) = {f2(renal.ibw)} kg · ABW = IBW + 0.4 × (actual − IBW) = {f2(renal.abw)} kg</div>
              <div>actual / IBW = {f2(renal.ibw > 0 ? weight / renal.ibw : 0)} → {renal.obese ? 'above 120 %, so adjusted body weight is the usual choice' : 'below 120 %, so actual body weight is the usual choice'}</div>
              <div>MICs in the lab come in doubling dilutions (0.25, 0.5, 1, 2, 4, 8, 16); intermediate slider positions exist for teaching continuity only</div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Microbiology, stewardship and the other pathways</div>
            <Pick
              label="Organism in the blood cultures"
              value={cxOrganism}
              onChange={setCxOrganism}
              options={[
                { value: 'none', label: 'none — negative or not yet resulted' },
                { value: 'saureus', label: 'Staphylococcus aureus, two separate cultures' },
                { value: 'viridans', label: 'viridans streptococci / S. gallolyticus / S. anginosus group' },
                { value: 'efaecalis', label: 'Enterococcus faecalis, no primary focus' },
                { value: 'slugdunensis', label: 'Staphylococcus lugdunensis' },
                { value: 'coxiella', label: 'Coxiella burnetii, or anti-phase-1 IgG > 1:800' },
                { value: 'persistent', label: 'persistently positive, other IE-capable organism' },
                { value: 'singleAtypical', label: 'a single positive culture, non-qualifying organism' },
              ]}
            />
            <Pick
              label="Infection syndrome (drives the shortest effective duration)"
              value={syndrome}
              onChange={setSyndrome}
              options={SYNDROME_EVIDENCE.map((s) => ({ value: s.key, label: s.label }))}
            />
            <Slider label="Days on antimicrobial therapy" unit="d" value={daysOnTherapy} min={0} max={42} onChange={setDaysOnTherapy} />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Toggle label="Cultures taken BEFORE the first antibiotic dose" value={culturesBeforeAbx} onChange={setCulturesBeforeAbx} />
              <Toggle label="Pathogen and susceptibilities now available" value={susceptAvailable} onChange={setSusceptAvailable} />
              <Toggle label="Indwelling device removed or focus drained" value={sourceControlled} onChange={setSourceControlled} />
              <Toggle label="Candidate for IV-to-oral switch" value={oralCandidate} onChange={setOralCandidate} />
              <Toggle label="Prior C. difficile or high recurrence risk" value={cdiffRisk} onChange={setCdiffRisk} />
              <Toggle label="Prosthetic heart valve" value={prostheticValve} onChange={setProstheticValve} />
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Sepsis — SOFA from first principles, and the two screens that disagree"
        subtitle={`SOFA ${sofa.total}/24 · Sepsis-3 ${sepsis3.label} · qSOFA ${screens.qScore}/3 versus SIRS ${screens.sScore}/4 on the same patient`}
        right={<StatusBadge level={sepsis3.tone} doctor={sepsis3.label} patient={sepsis3.meetsShock ? 'Red — the most serious kind of infection' : sepsis3.meetsSepsis ? 'Yellow — this meets the definition of sepsis' : 'Green — sepsis criteria are not currently met'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="SOFA — six organ systems, every band (Vincent 1996)"
              columns={[
                { key: 'system', label: 'System' },
                { key: 'value', label: 'This patient' },
                { key: 'score', label: 'Score', align: 'right' },
                { key: 'bands', label: 'Bands' },
              ]}
              rows={sofa.rows.map((r) => ({ key: r.key, system: r.system, value: r.value, score: r.score, bands: r.bands }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>P/F = PaO2 ÷ FiO2 = {f1(pao2)} mmHg ÷ {f2(conv.fio2Fraction)} = {f1(sofa.pf)}</div>
              <div className="text-slate-500">&nbsp;&nbsp;→ {f0(sofa.pf)} is in the 200-299 band = {sofa.resp} points{sofa.pf < 200 && !respSupport ? ' (and would still be 2 without respiratory support)' : ''}</div>
              <div className="mt-1">MAP = {f0(dbp)} + ({f0(sbp)} − {f0(dbp)})/3 = {f0(dbp)} + {f1((sbp - dbp) / 3)} = {f1(hae.map)} mmHg</div>
              <div className="text-slate-500">&nbsp;&nbsp;→ {pressorAgent === 'none' ? (hae.map < 70 ? 'MAP is below 70 = 1 point' : 'MAP is at or above 70 with no vasoactive agent = 0 points') : `${pressorAgent} is running, which floors the sub-score at 2 and grades up on dose`}</div>
              <div className="mt-1">bilirubin = {f0(bilirubin)} µmol/L ÷ {BILI_DIVISOR} = {f2(conv.biliMgDl)} mg/dL → {sofa.liver} points</div>
              <div className="mt-1">creatinine = {f0(creatinine)} µmol/L ÷ {CREAT_DIVISOR} = {f2(conv.creatMgDl)} mg/dL → {sofa.renalByCreat} points; urine {f0(urineOutput)} mL/day → {sofa.renalByUo} points; renal = max({sofa.renalByCreat}, {sofa.renalByUo}) = {sofa.renal}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">total = {sofa.resp} + {sofa.coag} + {sofa.liver} + {sofa.cardio} + {sofa.cns} + {sofa.renal} = {sofa.total} / 24</div>
              <div>Δ from baseline = {sofa.total} − {baselineSofa} = {sepsis3.delta >= 0 ? '+' : ''}{sepsis3.delta} {sepsis3.delta >= 2 ? '(≥ 2, so Sepsis-3 is met if infection is suspected)' : '(below the Sepsis-3 threshold of 2)'}</div>
            </div>
            <Bar value={Math.min(sofa.total / 24, 1)} tone={sofa.total >= 10 ? 'crit' : sofa.total >= 5 ? 'warn' : sofa.total >= 2 ? 'info' : 'ok'} label={`Organ dysfunction: SOFA ${sofa.total} of 24`} />
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Two structural weaknesses of SOFA, stated rather than smoothed over. First, the baseline is almost never
                documented — a patient with cirrhosis and a bilirubin of 40 µmol/L starts at 2, so an "acute rise of 2" is
                unmeasurable, and in practice the absolute score is used instead. Second, SOFA needs six laboratory inputs
                (PaO2, FiO2, platelets, bilirubin, creatinine, plus GCS and urine output), which makes it a ward-round and
                ICU instrument, not a triage instrument: by the time the results are back the decision window the score
                was meant to protect has often closed. Sedation also contaminates the CNS sub-score.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                SOFA adds up how much the infection is affecting six organs: lungs, clotting, liver, circulation, brain and
                kidneys. Each scores 0 to 4. It needs several blood tests, so it is something a hospital team calculates
                once results are back rather than a quick bedside warning score.
              </p>
            )}
          </div>

          <div className="space-y-3">
            <DataTable
              caption="Seymour 2016 in-hospital mortality by SOFA band — derivation cohort, n = 1307 patients with infection across 209 hospitals. Every cell is a COHORT AVERAGE, not a prediction for one person."
              columns={[
                { key: 'band', label: 'SOFA band', align: 'right' },
                { key: 'pct', label: 'In-hospital mortality', align: 'right' },
                { key: 'n', label: 'Cell quality' },
              ]}
              rows={SEYMOUR_MORTALITY.map((r, i) => ({
                key: r.key,
                band: r.band,
                pct: `${f1(r.pct)} %${i === sepsis3.idx ? '  ← this patient' : ''}`,
                n: r.sparse ? 'sparse — few patients, wide interval' : 'adequate for the derivation cohort',
              }))}
            />
            <Bar value={Math.min(sepsis3.row.pct / 55, 1)} tone={sepsis3.row.pct >= 29 ? 'crit' : sepsis3.row.pct >= 10 ? 'warn' : 'ok'} label={`This band: ${f1(sepsis3.row.pct)} % in-hospital mortality (cohort average)`} />

            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Two screens, same patient</div>
              <div className="mt-2 grid gap-3 md:grid-cols-2">
                <div>
                  <div className="text-[11px] font-medium text-slate-200">qSOFA — {screens.qScore} of 3 {screens.qPositive ? '(high risk)' : '(not high risk)'}</div>
                  <ul className="mt-1 space-y-1">
                    {screens.qRows.map((r) => (
                      <li key={r.key} className={`text-[11px] ${r.met ? 'text-amber-200' : 'text-slate-500'}`}>
                        {r.met ? '■' : '□'} {r.item} — {r.shown}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-200">SIRS — {screens.sScore} of 4 {screens.sPositive ? '(positive)' : '(negative)'}</div>
                  <ul className="mt-1 space-y-1">
                    {screens.sRows.map((r) => (
                      <li key={r.key} className={`text-[11px] ${r.met ? 'text-amber-200' : 'text-slate-500'}`}>
                        {r.met ? '■' : '□'} {r.item} — {r.shown}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className={`mt-3 rounded-lg border p-3 text-[11px] leading-relaxed ${screens.discordant ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-slate-700/60 bg-slate-950/50 text-slate-300'}`}>
                <span className="font-medium">{screens.verdict}.</span> {screens.consequence}
              </div>
            </div>

            <DataTable
              caption="Published trade-off, Seymour 2016 derivation cohort, endpoint in-hospital mortality"
              columns={[
                { key: 'tool', label: 'Instrument' },
                { key: 'auroc', label: 'AUROC', align: 'right' },
                { key: 'sens', label: 'Sensitivity', align: 'right' },
                { key: 'spec', label: 'Specificity', align: 'right' },
                { key: 'failure', label: 'How it fails' },
              ]}
              rows={SCREEN_CHARACTERISTICS}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Read the two columns together rather than picking the better-looking number. qSOFA discriminates slightly
              better overall (AUROC about 0.68 against about 0.64) and is more specific, but it is materially LESS
              sensitive — it misses roughly half of the patients who go on to die. A negative qSOFA therefore does not
              exclude sepsis, and on this record it does not: qSOFA is {screens.qScore} while SOFA is {sofa.total} and
              Sepsis-3 is {sepsis3.meetsSepsis ? 'met' : 'not met'}. That sensitivity deficit is exactly why the 2021
              Surviving Sepsis Campaign guideline moved away from recommending qSOFA as a standalone screening tool and
              favoured NEWS, MEWS or SIRS-based screening instead. Presenting qSOFA as "the sepsis screen" without that
              caveat is the commonest error on this subject. Neither NEWS nor MEWS is computed here — NEWS2 needs an SpO2
              and the scale-1/scale-2 choice for chronic hypoxaemia, which this page does not collect, so the gap is
              declared rather than approximated.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Septic shock — a conjunction, not a number, and the Hour-1 bundle with its timings"
        subtitle={`Hospital mortality above 40 % in shock versus roughly 10-20 % in sepsis alone (Sepsis-3, Singer 2016)`}
        right={<StatusBadge level={sepsis3.meetsShock ? 'crit' : sepsis3.meetsSepsis ? 'warn' : 'ok'} doctor={`${sepsis3.metCount}/5 conjuncts · ${sepsis3.label}`} patient={sepsis3.meetsShock ? 'Red — shock, needs intensive care now' : sepsis3.meetsSepsis ? 'Yellow — serious infection, but not shock' : 'Green — not shock'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="Sepsis-3 shock definition — ALL of these must hold after adequate fluid resuscitation"
              columns={[
                { key: 'item', label: 'Conjunct' },
                { key: 'met', label: 'Met' },
                { key: 'detail', label: 'On this record' },
              ]}
              rows={sepsis3.shockConjuncts.map((c) => ({ key: c.key, item: c.item, met: c.met ? 'yes' : 'no', detail: c.detail }))}
            />
            <div className={`rounded-lg border p-4 text-[11px] leading-relaxed ${sepsis3.meetsShock ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'}`}>
              <span className="font-medium">{sepsis3.label}.</span>{' '}
              {sepsis3.meetsShock
                ? 'Both limbs of the shock definition hold after fluids. This carries a hospital mortality above 40 %.'
                : sepsis3.meetsSepsis
                  ? `Sepsis is met but shock is not, because ${!sofa.onVasopressor && lactate > 2 ? 'a lactate above 2 mmol/L alone is not enough — a vasopressor requirement to hold MAP at 65 mmHg or above is also required' : sofa.onVasopressor && lactate <= 2 ? 'a vasopressor requirement alone is not enough — the lactate must also be above 2 mmol/L' : !sofa.onVasopressor && lactate <= 2 ? 'neither limb is met: no vasopressor is running and the lactate is at or below 2 mmol/L' : 'adequate fluid resuscitation has not been given yet, so the definition cannot be applied'}. This is the single most mis-stated rule in sepsis: a patient who meets only one limb has sepsis, not septic shock, and the mortality difference between those two states is large.`
                  : 'Neither sepsis nor shock is met on the current inputs.'}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>lactate threshold: 2 mmol/L × {LACTATE_MGDL_PER_MMOL} = {f1(2 * LACTATE_MGDL_PER_MMOL)} mg/dL</div>
              <div>this patient: {conv.lactText} → {lactate > 2 ? 'above' : 'at or below'} the threshold</div>
              <div className="mt-1">clearance over 2-4 h = (initial − repeat) ÷ initial × 100</div>
              <div>&nbsp;&nbsp;= ({f1(lactate)} − {f1(lactateRepeat)}) ÷ {f1(lactate)} × 100 = {f1(hae.clearancePct)} %</div>
              <div className="mt-1">30 mL/kg crystalloid = 30 × {f0(weight)} kg = {f0(hae.crystalloidMl)} mL</div>
              <div>bolus trigger (hypotension, or lactate ≥ 4 mmol/L): {hae.map < 65 || lactate >= 4 ? 'FIRES' : 'does not fire on the current numbers'}</div>
            </div>
            <Bar value={Math.min(Math.max(hae.clearancePct / 40, 0), 1)} tone={hae.clearancePct >= 20 ? 'ok' : hae.clearancePct >= 10 ? 'warn' : 'crit'} label={`Lactate clearance ${f1(hae.clearancePct)} % over 2-4 h (resuscitation endpoint is a fall of 10-20 % or more)`} />
            {lactateAltCause ? (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                An alternative cause for the raised lactate is flagged. Lactate is NOT specific to hypoperfusion: beta-agonists
                (salbutamol, terbutaline, and the beta-2 effect of epinephrine), thiamine deficiency, liver failure with reduced
                clearance, metformin accumulation, a recent seizure or generalised convulsion, and some malignancies all raise it
                without any tissue hypoxia. A lactate that fails to clear in a patient on a salbutamol nebuliser may be telling
                you about the nebuliser.
              </div>
            ) : null}
            <p className="text-[11px] leading-relaxed text-slate-500">
              Lactate is not a SOFA component. This record shows exactly why that matters: a lactate of {f1(lactate)} mmol/L
              coexists with a SOFA of {sofa.total} and a MAP of {f1(hae.map)} mmHg, and the bundle's fluid trigger fires on the
              lactate alone. The 30 mL/kg figure is a fixed starting dose, not a physiologic target — contemporary practice
              titrates to dynamic measures of fluid responsiveness (passive leg raise with stroke-volume change, stroke-volume
              variation, echocardiographic assessment of the ventricles and the inferior vena cava) because large fixed volumes
              carry their own harms. CLASSIC (Meyhoff 2022) found no benefit from restrictive fluid in established shock and
              CLOVERS (Shapiro 2023) found no difference between an early-vasopressor strategy and additional fluid, so the
              honest position is that the volume is a convention with weak evidence behind the exact number.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Hour-1 bundle — SSC 2018 update, timed from recognition</div>
            <ol className="space-y-2">
              {[
                { t: 'T + 0', head: 'Measure lactate', body: `Draw it at recognition. If the initial value is above 2 mmol/L, remeasure within 2-4 hours to assess clearance. Initial here: ${conv.lactText}.` },
                { t: 'T + 0, BEFORE antibiotics', head: 'Obtain blood cultures', body: `Two sets, aerobic and anaerobic, plus paired peripheral and line-drawn samples if a catheter is in situ. Cultures on this record were taken before the first dose: ${culturesBeforeAbx ? 'yes' : 'no — the yield is now permanently reduced'}. Never delay antibiotics to obtain them.` },
                { t: 'within 1 hour', head: 'Broad-spectrum antibiotics', body: 'Start within one hour of recognition for BOTH sepsis and septic shock — the 2018 update removed the previous distinction that allowed a 3-hour window for sepsis without shock.' },
                { t: 'within 1 hour', head: `30 mL/kg crystalloid = ${f0(hae.crystalloidMl)} mL`, body: `Indicated for hypotension or a lactate of 4 mmol/L or above. On these numbers the trigger ${hae.map < 65 || lactate >= 4 ? 'fires' : 'does not fire'}. Balanced crystalloid is generally preferred over 0.9 % saline in large-volume resuscitation.` },
                { t: 'during or after fluids', head: 'Vasopressors to hold MAP at 65 mmHg or above', body: `Norepinephrine is first-line (SSC 2021, strong recommendation). Vasopressin up to 0.03 U/min is added rather than escalating norepinephrine indefinitely; epinephrine is the usual third agent. Currently: ${pressorAgent === 'none' ? 'no vasoactive agent running' : `${pressorAgent} at ${f2(pressorDose)} µg/kg/min`}.` },
              ].map((s, i) => (
                <li key={s.head} className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3">
                  <div className="flex items-baseline gap-2">
                    <span className="shrink-0 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">{s.t}</span>
                    <span className="text-[11px] font-medium text-slate-100">{i + 1}. {s.head}</span>
                  </div>
                  <div className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{s.body}</div>
                </li>
              ))}
            </ol>
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] leading-relaxed text-rose-100">
              <span className="font-medium">Timing is the intervention, not a detail.</span> Kumar 2006 (Crit Care Med,
              n = 2731 patients with septic shock) found that each hour of delay to the first effective antimicrobial dose
              after the onset of hypotension was associated with an average reduction in survival of roughly 7.6 percentage
              points. That association is the single most-quoted number in sepsis care — and it is honestly contested: later
              analyses in sepsis WITHOUT shock have not reproduced the same steep hourly gradient, and a short delay there
              may not be harmful at all. The defensible reading is that delay matters most in shock, still matters in sepsis,
              and should not be used to justify giving an antibiotic before cultures are drawn.
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Two further nuances on the "65" in the bundle. The 65 trial (Lamontagne 2020, JAMA) randomised patients aged
                65 and over with vasopressor-supported shock to a permissive-hypotension target of MAP 60-65 mmHg versus usual
                care and found no difference in 90-day mortality — so the 65 mmHg target is not universal, and this patient is
                {age >= 65 ? ` ${age}, inside that age band, where a lower target is an evidence-supported option` : ` ${age}, outside the 65-trial age band, so the finding does not directly transfer`}.
                CENSER (Permpikul 2019) started norepinephrine before fluid resuscitation was complete and reported lower
                28-day mortality, though the control-group mortality was higher than most cohorts report and it was a
                single-country trial, so it changed practice more by argument than by definitive evidence. Dopamine is no
                longer a first-line agent: it was associated with more arrhythmia and, in the cardiogenic-shock subgroup of
                SOAP II, higher mortality than norepinephrine.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                If a serious infection is suspected, the hospital team works to a one-hour checklist: a blood test for lactate,
                blood cultures, antibiotics, a measured amount of fluid given through a drip, and — if the blood pressure stays
                low — a drug to support it. The order matters. Cultures are taken first but never at the cost of delaying the
                antibiotic, because in the sickest patients every hour of delay is associated with worse survival.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Beta-lactam pharmacodynamics — %fT&gt;MIC solved from a one-compartment infusion model"
        subtitle={`%fT>MIC is the fraction of the dosing interval during which the FREE, unbound concentration stays above the organism's MIC. Time-dependent killing; the peak does not matter.`}
        right={<StatusBadge level={pd.meetsClassic ? (pd.meetsCritical ? 'ok' : 'warn') : 'crit'} doctor={`${f1(pd.asPrescribed.pct)} % fT>MIC vs ${pd.target.range} target`} patient={pd.meetsClassic ? 'This dose spends enough time above the level that stops the bacteria' : 'This dose may not spend enough time above the level that stops the bacteria'} />}
      >
        <Grid cols={3}>
          <StatCard
            label="%fT &gt; MIC"
            value={f1(pd.asPrescribed.pct)}
            unit="%"
            ci={`${pd.target.label}: classic target ${pd.target.range}; critically ill target 100 % fT>MIC and fT above 4-5x MIC`}
            doctorNote={`time above MIC ${f3(pd.asPrescribed.tAbove)} h of a ${f2(pd.asPrescribed.tau)} h interval`}
            patientNote={pd.meetsCritical ? 'Above the target used for the sickest patients' : pd.meetsClassic ? 'Above the classic target for this drug class, below the target used in intensive care' : 'Below the classic target for this drug class'}
            tone={pd.meetsCritical ? 'ok' : pd.meetsClassic ? 'warn' : 'crit'}
          />
          <StatCard
            label="Free peak ÷ MIC"
            value={f1(pd.asPrescribed.ratioPeak)}
            unit="x"
            ci={`Cmax(free) ${f2(pd.asPrescribed.cmaxFree)} mg/L ÷ MIC ${f2(blMic)} mg/L`}
            doctorNote={`fT above 4x MIC is ${f1(pd.fourXMic.pct)} % — the intensive-care target is 100 %`}
            patientNote="How far above the bacteria's tolerance the drug level peaks. For this class of drug the peak is not what matters — the time above it is."
            tone={pd.asPrescribed.ratioPeak >= 4 ? 'ok' : pd.asPrescribed.ratioPeak >= 1 ? 'warn' : 'crit'}
          />
          <StatCard
            label="Total daily dose"
            value={f0(pd.dailyDose)}
            unit="mg/24 h"
            ci={`${f0(blDose)} mg every ${f0(blInterval)} h · infusion ${f2(pd.asPrescribed.tinf)} h`}
            doctorNote="Prolonging the infusion changes %fT>MIC without changing this number — that is the whole argument for extended infusion."
            patientNote="The amount of drug given over a full day stays the same whichever infusion length is used below."
            tone="info"
          />
        </Grid>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>k = ln2 / t½ = {f3(Math.LN2)} / {f2(blHalfLife)} = {f3(pd.asPrescribed.k)} h⁻¹</div>
              <div>R0 = dose / Tinf = {f0(blDose)} / {f2(pd.asPrescribed.tinf)} = {f1(pd.asPrescribed.r0)} mg/h</div>
              <div>A = R0 / (Vd × k) = {f1(pd.asPrescribed.r0)} / ({f0(blVd)} × {f3(pd.asPrescribed.k)}) = {f2(pd.asPrescribed.plateau)} mg/L</div>
              <div>accumulation = 1 / (1 − e^(−k·τ)) = 1 / (1 − e^(−{f3(pd.asPrescribed.k)}×{f2(pd.asPrescribed.tau)})) = {f3(pd.asPrescribed.accum)}</div>
              <div>Cmax(ss) = A × (1 − e^(−k·Tinf)) / (1 − e^(−k·τ)) = {f2(pd.asPrescribed.cmaxSs)} mg/L total</div>
              <div>Cmin(ss) = Cmax(ss) × e^(−k·(τ − Tinf)) = {f3(pd.asPrescribed.cminSs)} mg/L total</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">fu = 1 − protein binding / 100 = 1 − {f0(blBinding)}/100 = {f2(pd.asPrescribed.fu)}</div>
              <div>Cmax(free) = {f2(pd.asPrescribed.cmaxSs)} × {f2(pd.asPrescribed.fu)} = {f2(pd.asPrescribed.cmaxFree)} mg/L</div>
              <div>Cmin(free) = {f3(pd.asPrescribed.cminSs)} × {f2(pd.asPrescribed.fu)} = {f3(pd.asPrescribed.cminFree)} mg/L</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">after the infusion, decay is monoexponential:</div>
              <div>t(post) = ln(Cmax(free) / MIC) / k = ln({f2(pd.asPrescribed.cmaxFree)} / {f2(blMic)}) / {f3(pd.asPrescribed.k)} = {f3(pd.asPrescribed.tPost)} h</div>
              <div className="text-slate-500">&nbsp;&nbsp;capped at τ − Tinf = {f2(Math.max(pd.asPrescribed.tau - pd.asPrescribed.tinf, 0))} h{pd.asPrescribed.tPost >= pd.asPrescribed.tau - pd.asPrescribed.tinf ? ' — the cap binds, so the level never falls below the MIC' : ''}</div>
              <div>during the infusion, C(t) = A(1 − e^(−kt)) + Cmin(ss)·e^(−kt) crosses the MIC once:</div>
              <div>t(inf) = Tinf − [−ln((A(free) − MIC)/(A(free) − Cmin(free))) / k] = {f3(pd.asPrescribed.tInf)} h</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">%fT&gt;MIC = ({f3(pd.asPrescribed.tInf)} + {f3(pd.asPrescribed.tPost)}) / {f2(pd.asPrescribed.tau)} × 100 = {f2(pd.asPrescribed.pct)} %</div>
            </div>
            <DataTable
              caption="The same daily dose, three infusion durations — this is the quantitative argument for prolonged infusion"
              columns={[
                { key: 'label', label: 'Infusion strategy' },
                { key: 'cmax', label: 'Cmax free (mg/L)', align: 'right' },
                { key: 'cmin', label: 'Cmin free (mg/L)', align: 'right' },
                { key: 'tabove', label: 'Time above MIC (h)', align: 'right' },
                { key: 'pct', label: '%fT>MIC', align: 'right' },
              ]}
              rows={pd.scenarios.map((s) => ({
                key: s.key,
                label: s.label,
                cmax: f2(s.res.cmaxFree),
                cmin: f2(s.res.cminFree),
                tabove: f2(s.res.tAbove),
                pct: `${f1(s.res.pct)} %`,
              }))}
            />
            {pd.scenarios.length > 1 ? (
              <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-300">
                Moving from a {f2(pd.asPrescribed.tinf)} h infusion to a continuous infusion at the identical daily dose raises
                %fT&gt;MIC from {f1(pd.scenarios[0].res.pct)} % to {f1(pd.scenarios[pd.scenarios.length - 1].res.pct)} % — a{' '}
                {f1(pd.scenarios[pd.scenarios.length - 1].res.pct - pd.scenarios[0].res.pct)} percentage-point gain bought with
                no extra drug, only time. The trade is that the peak falls from {f2(pd.scenarios[0].res.cmaxFree)} to{' '}
                {f2(pd.scenarios[pd.scenarios.length - 1].res.cmaxFree)} mg/L, which is irrelevant for a time-dependent drug and
                decisive for a concentration-dependent one.
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            <DataTable
              caption="Published PD targets by class — percentages are of the interval with FREE drug above the MIC"
              columns={[
                { key: 'cls', label: 'Class' },
                { key: 'classic', label: 'Classic target', align: 'right' },
                { key: 'crit', label: 'Critically ill target' },
                { key: 'this', label: 'This regimen' },
                { key: 'note', label: 'Note' },
              ]}
              rows={Object.keys(BL_TARGETS).map((k) => {
                const t = BL_TARGETS[k];
                const selected = k === blClass;
                const pct = selected ? pd.asPrescribed.pct : null;
                return {
                  key: k,
                  cls: `${t.label}${selected ? '  ← selected' : ''}`,
                  classic: t.range,
                  crit: '100 % fT>MIC, ideally fT above 4-5x MIC (DALI, Udy 2014)',
                  this: pct === null ? 'not selected' : `${f1(pct)} % — ${pct >= 100 ? 'meets the ICU target' : pct >= t.classic ? 'meets the classic target only' : 'below the classic target'}`,
                  note: t.note,
                };
              })}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 text-[11px] leading-relaxed text-slate-300">
              <div className="font-medium text-slate-100">The concentration-driven classes, and why they are NOT computed here</div>
              <p className="mt-2 text-slate-400">
                Aminoglycosides are driven by Cmax/MIC with a target of 8-10, and fluoroquinolones by AUC/MIC with a target of
                125 or above for gram-negative infections (a target of 30 or above is quoted for Streptococcus pneumoniae). Both
                are stated qualitatively rather than calculated: a defensible aminoglycoside Cmax needs the actual body weight,
                the extended-interval nomogram and a measured level, and a defensible fluoroquinolone AUC needs a two-point or
                Bayesian estimate. Producing a number from the inputs on this page would look like a calculation and behave like
                a guess, so it is deliberately absent.
              </p>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Why prolonging the infusion works at all.</span> Beta-lactam killing is
              time-dependent and their half-lives are short — often under an hour with normal kidneys — so a 30-minute infusion
              followed by seven and a half hours of decay spends most of the interval below the MIC. Stretching the same
              milligrams over three hours, or continuously, flattens the curve and buys exposure for free. The evidence is
              suggestive rather than definitive: meta-analyses (Vardak 2015, the 2016 Cochrane review) favour prolonged infusion in
              critically ill patients, DALI (Roberts 2014) found roughly half of ICU patients on standard intermittent dosing did
              not attain 50 % fT&gt;MIC and that 100 % fT&gt;MIC tracked better clinical cure — but the large BLING III randomised
              trial did NOT demonstrate a mortality benefit, and OPUS-1 and the rest of the landscape are still unfinished. The
              defensible position is that prolonged infusion is pharmacologically sound, cheap and probably beneficial, but has
              not been shown to save lives.
            </div>
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              <span className="font-medium">Four ways the critically ill break this model.</span>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>
                  <span className="font-medium">Augmented renal clearance.</span> Young trauma, burns and early sepsis patients
                  commonly exceed a creatinine clearance of 130 mL/min/1.73 m². This record is{' '}
                  {f1(renal.indexed)} mL/min/1.73 m²{renal.arc ? ' — ABOVE the threshold, so the model will over-predict exposure' : ' — below the threshold, so ARC is not the dominant error here'},
                  and a half-life of {f2(blHalfLife)} h is an assumption, not a measurement.
                </li>
                <li>
                  <span className="font-medium">Capillary leak.</span> Sepsis and aggressive fluid resuscitation expand the
                  extracellular space, so the true Vd of a hydrophilic beta-lactam exceeds the {f0(blVd)} L assumed here — often
                  towards 30-40 L or more — which lowers both the peak and the time above MIC.
                </li>
                <li>
                  <span className="font-medium">Renal replacement therapy.</span> Intermittent haemodialysis, CVVH and CVVHD all
                  remove beta-lactams to differing degrees, and none of them is modelled on this page.
                </li>
                <li>
                  <span className="font-medium">Hypoalbuminaemia.</span> For a highly bound agent such as ceftriaxone or
                  ertapenem, a low albumin raises the unbound fraction well above what the {f0(blBinding)} % binding figure here
                  implies — more free drug, faster clearance of it, and a net effect on exposure that this static model cannot
                  represent.
                </li>
              </ol>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              This is a teaching model of first-order kinetics in a single well-mixed compartment. It is NOT a validated dosing
              tool: it assumes a one-compartment disposition (beta-lactams in critical illness are usually better described by two),
              it assumes steady state has already been reached, it takes the half-life and Vd as given rather than estimating them
              from concentrations, and it treats the MIC as an exact number when the laboratory reports it as a doubling dilution
              with its own uncertainty. No antibiotic dose should be set from this card.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Renal dose adjustment and the vancomycin AUC reversal"
        subtitle={`Cockcroft-Gault CrCl ${f1(renal.crcl)} mL/min on ${cgWeight === 'actual' ? 'actual' : cgWeight === 'ibw' ? 'ideal' : 'adjusted'} body weight · ${renal.bandLabel} · vancomycin AUC24 approx ${f0(renal.auc24)} mg·h/L`}
        right={<StatusBadge level={renal.aucMic > 600 ? 'crit' : renal.aucMic >= 400 ? 'ok' : 'warn'} doctor={`AUC24/MIC ${f0(renal.aucMic)} vs target 400-600`} patient={renal.aucMic > 600 ? 'This dose would give too much vancomycin for the kidneys to clear' : renal.aucMic >= 400 ? 'The estimated amount of vancomycin is in the usual target range' : 'The estimated amount of vancomycin is below the usual target range'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>SCr = {f0(creatinine)} µmol/L ÷ {CREAT_DIVISOR} = {f2(conv.creatMgDl)} mg/dL</div>
              <div>IBW (Devine) = {female ? '45.5' : '50'} + 2.3 × ({f2(height / 2.54)} in − 60) = {f2(renal.ibw)} kg</div>
              <div>ABW = IBW + 0.4 × (actual − IBW) = {f2(renal.ibw)} + 0.4 × ({f0(weight)} − {f2(renal.ibw)}) = {f2(renal.abw)} kg</div>
              <div>actual / IBW = {f2(renal.ibw > 0 ? weight / renal.ibw : 0)} → {renal.obese ? '≥ 1.2, so adjusted body weight is indicated' : '< 1.2, so actual body weight is indicated'}</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">CrCl = ((140 − age) × weight) / (72 × SCr){female ? ' × 0.85' : ''}</div>
              <div>&nbsp;&nbsp;= ((140 − {f0(age)}) × {f2(renal.weightUsed)}) / (72 × {f2(conv.creatMgDl)}) = {f1((140 - age) * renal.weightUsed)} / {f1(72 * conv.creatMgDl)} = {f2(renal.crcl)} mL/min</div>
              <div className="text-slate-500">&nbsp;&nbsp;with actual weight {f2(renal.crclActual)} · with IBW {f2(renal.crclIbw)} · with ABW {f2(renal.crclAbw)} mL/min</div>
              <div className="mt-1">BSA-indexed = {f2(renal.crcl)} × 1.73 / {f2(hae.bsa)} = {f1(renal.indexed)} mL/min/1.73 m²</div>
              <div>augmented renal clearance (&gt; 130 mL/min/1.73 m²): {renal.arc ? 'PRESENT — beta-lactams will be cleared faster than assumed' : 'absent'}</div>
            </div>
            <DataTable
              caption="General reference ranges transcribed from product labelling and standard references. This patient falls in the highlighted band. Cells that have no single defensible published number say so. Your local formulary, the product SPC and measured drug levels govern — this table is a prompt to check a source, not a prescription."
              columns={[
                { key: 'agent', label: 'Agent' },
                { key: 'b50', label: 'CrCl >= 50' },
                { key: 'b3049', label: 'CrCl 30-49' },
                { key: 'b1029', label: 'CrCl 10-29' },
                { key: 'hd', label: 'Intermittent haemodialysis' },
                { key: 'note', label: 'The part that gets missed' },
              ]}
              rows={RENAL_TABLE.map((r) => ({
                key: r.key,
                agent: `${r.agent}${renal.band === 'b50' ? '' : ''}`,
                b50: `${renal.band === 'b50' ? '▶ ' : ''}${r.b50}`,
                b3049: `${renal.band === 'b3049' ? '▶ ' : ''}${r.b3049}`,
                b1029: `${renal.band === 'b1029' ? '▶ ' : ''}${r.b1029}`,
                hd: r.hd,
                note: r.note,
              }))}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Two rows deserve emphasis because they are the ones missed in practice. Cefepime needs BOTH a dose reduction and an
              interval extension, and its neurotoxicity is dose-dependent: encephalopathy, myoclonus and non-convulsive status
              epilepticus in renal impairment are regularly attributed to sepsis-associated encephalopathy instead of to the drug.
              Gentamicin moves to extended-interval dosing with mandatory level monitoring — the nomogram approach only works if a
              timed level is actually drawn, and the CrCl 10-29 and dialysis cells are genuinely sparse, which is why they say
              "individualise" rather than quoting a number.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Vancomycin AUC24 — the 2020 practice reversal</div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>CL(vanc) ≈ {f2(vancClFraction)} × CrCl = {f2(vancClFraction)} × {f2(renal.crcl)} = {f2(renal.clMlMin)} mL/min</div>
              <div>&nbsp;&nbsp;= {f2(renal.clMlMin)} × 60 / 1000 = {f3(renal.clLh)} L/h</div>
              <div>AUC24 = total daily dose ÷ CL = {f0(vancDailyDose)} mg ÷ {f3(renal.clLh)} L/h = {f1(renal.auc24)} mg·h/L</div>
              <div>AUC24 / MIC = {f1(renal.auc24)} ÷ {f2(vancMic)} = {f1(renal.aucMic)} &nbsp;(target 400-600 at MIC 1)</div>
              <div>Cavg = AUC24 / 24 = {f1(renal.cAvg)} mg/L · dose = {f1(renal.mgKgDay)} mg/kg/day</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">daily dose for AUC24 400 = 400 × {f3(renal.clLh)} = {f0(renal.doseFor400)} mg</div>
              <div>daily dose for AUC24 600 = 600 × {f3(renal.clLh)} = {f0(renal.doseFor600)} mg</div>
              <div className="mt-1 text-slate-500">sensitivity to the assumed clearance fraction: at 0.6 the AUC24 would be {f0(renal.aucAt06)}, at 0.8 it would be {f0(renal.aucAt08)} mg·h/L</div>
            </div>
            <Bar value={Math.min(renal.aucMic / 1200, 1)} tone={renal.aucMic > 600 ? 'crit' : renal.aucMic >= 400 ? 'ok' : 'warn'} label={`AUC24/MIC ${f0(renal.aucMic)} — target band 400-600, AKI signal above roughly 600-650`} />
            <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${renal.aucMic > 600 ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : renal.aucMic >= 400 ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'}`}>
              {renal.aucMic > 600
                ? `Above the target band. A ${f0(vancDailyDose)} mg daily dose in a patient with a CrCl of ${f1(renal.crcl)} mL/min gives an estimated AUC24 of about ${f0(renal.auc24)} mg·h/L, well past 600, where observational cohorts (Zasowski 2018, Aljefri 2019) have associated exposure with increased acute kidney injury. The dose that would land mid-target is roughly ${f0((renal.doseFor400 + renal.doseFor600) / 2)} mg/day.`
                : renal.aucMic >= 400
                  ? `Inside the target band of 400-600 at an assumed MIC of ${f2(vancMic)} mg/L.`
                  : `Below the target band. At an MIC of ${f2(vancMic)} mg/L the estimated AUC24/MIC is ${f0(renal.aucMic)}.`}
              {vancMic > 1
                ? ` The MIC is above 1, and the 400-600 target was derived assuming an MIC of 1 mg/L by broth microdilution. The consensus position is to consider an alternative agent rather than push the dose into nephrotoxic territory to chase a ratio.`
                : ''}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">What changed in 2020, and why.</span> For roughly a decade the standard
              was a trough of 15-20 mg/L for serious MRSA infection. The 2020 ASHP/IDSA/PIDS/SIS consensus (Rybak 2020) replaced it
              with AUC-guided dosing targeting an AUC24/MIC of 400-600 assuming an MIC of 1 mg/L, and explicitly recommends against
              trough-only monitoring. Two reasons: the 15-20 mg/L trough produced excessive exposure in a substantial share of
              patients, and a single trough correlates poorly with the AUC that actually predicts both efficacy and nephrotoxicity.
              The guideline also recommends Bayesian-guided monitoring using either two levels or one level with a population-PK
              model, and a loading dose of 25-35 mg/kg in the critically ill — here that would be {f0(25 * weight)}-{f0(35 * weight)} mg,
              and the loading dose is never renally adjusted.
            </div>
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              <span className="font-medium">The label on the number above.</span> AUC24 = total daily dose ÷ clearance is first-order
              arithmetic, not a pharmacokinetic model. The clearance here is a fixed fraction ({f2(vancClFraction)}) of a
              Cockcroft-Gault estimate, and vancomycin clearance in real patients varies several-fold around any such rule — the
              sensitivity line above shows what the answer does when the fraction moves from 0.6 to 0.8, which is a wide enough
              spread to change the clinical decision. Real practice requires a first-order population-PK model or Bayesian software
              with measured concentrations. This card shows the arithmetic so the reasoning is visible; it must not be used to dose
              a patient.
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                On the piperacillin-tazobactam plus vancomycin combination: observational studies and two meta-analyses (Hammond
                2017, Luther 2018) consistently reported roughly three times the odds of acute kidney injury compared with
                vancomycin alone or vancomycin plus cefepime. Randomised data did not confirm it — the ACORN trial (2023) found no
                difference in kidney-injury-free days between cefepime and piperacillin-tazobactam — and the mechanism remains
                debated between genuine synergistic tubular injury and an ascertainment artefact from how AKI was defined and
                measured in the observational cohorts. The prudent reading is that the signal is real enough to prefer an
                alternative anti-pseudomonal partner where one is equally appropriate, and not real enough to withhold a
                combination that the infection genuinely requires.
              </p>
            ) : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Infective endocarditis — the 2023 Duke-ISCVID revision"
        subtitle={`${duke.major} major and ${duke.minor} minor criteria met · ${duke.verdict} by the ${duke.path} route · organism: ${duke.organismText}`}
        right={<StatusBadge level={duke.tone} doctor={`${duke.verdict} (${duke.major}M / ${duke.minor}m)`} patient={duke.definite ? 'Red — the criteria for a heart-valve infection are met' : duke.possible ? 'Yellow — the criteria are partly met and need more tests' : 'Green — the criteria are not met'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="Major criteria — definite IE needs 2 major, or 1 major plus 3 minor, or 5 minor"
              columns={[
                { key: 'item', label: 'Criterion' },
                { key: 'met', label: 'Met' },
                { key: 'detail', label: 'Definition and this record' },
              ]}
              rows={duke.majorRows.map((r) => ({ key: r.key, item: r.item, met: r.met ? 'yes' : 'no', detail: r.detail }))}
            />
            <DataTable
              caption="Minor criteria"
              columns={[
                { key: 'item', label: 'Criterion' },
                { key: 'met', label: 'Met' },
                { key: 'detail', label: 'Definition and this record' },
              ]}
              rows={duke.minorRows.map((r) => ({ key: r.key, item: r.item, met: r.met ? 'yes' : 'no', detail: r.detail }))}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <Toggle label="Predisposing cardiac condition or injection drug use" value={predisposition} onChange={setPredisposition} />
              <Toggle label="Vascular phenomena" value={vascularPhenomena} onChange={setVascularPhenomena} hint="Arterial emboli, septic pulmonary infarcts, mycotic aneurysm, intracranial haemorrhage, conjunctival haemorrhage, acute end-organ damage" />
              <Toggle label="Immunological phenomena" value={immunologicalPhenomena} onChange={setImmunologicalPhenomena} hint="Glomerulonephritis, Osler nodes, Roth spots, rheumatoid factor" />
              <Toggle label="2023 addition — new valvular regurgitation, or surgical/autopsy findings involving a prosthetic valve" value={duke2023Minor} onChange={setDuke2023Minor} />
              <Toggle label="Echocardiography positive for IE" value={echoPositive} onChange={setEchoPositive} hint="Vegetation, abscess, pseudoabscess, fistula, perforating lesion or new partial prosthetic-valve dehiscence — MAJOR" />
              <Toggle label="Advanced imaging positive" value={advancedImaging} onChange={setAdvancedImaging} hint="18F-FDG PET/CT or radiolabelled-leucocyte SPECT/CT periprosthetic activity in a valve implanted more than 3 months earlier, or a definite paravalvular lesion on cardiac CT — MAJOR" />
              <Toggle label="Surgical or autopsy findings of IE" value={surgicalFindings} onChange={setSurgicalFindings} hint="Vegetation, abscess, fistula or perforating lesion — MAJOR since 2023" />
              <Toggle label="Positive PCR / nucleic-acid test for a typical organism" value={pcrPositive} onChange={setPcrPositive} hint="Blood or tissue — MAJOR since 2023; most useful after antibiotics have sterilised the cultures" />
            </div>
            {prostheticValve && advancedImaging ? (
              <p className="text-[11px] leading-relaxed text-slate-400">
                A prosthetic valve is flagged, so the advanced-imaging major criterion is available — but only if the valve was
                implanted more than three months ago. Inside the first three months post-operative inflammation produces
                physiological 18F-FDG uptake, and a positive scan there is not interpretable as endocarditis.
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className={`rounded-lg border p-4 ${duke.definite ? 'border-rose-500/40 bg-rose-500/10' : duke.possible ? 'border-amber-500/40 bg-amber-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
              <div className="text-lg font-semibold text-slate-100">{duke.verdict}</div>
              <div className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {duke.major} major + {duke.minor} minor. Definite requires 2 major, or 1 major with 3 minor, or 5 minor. Possible
                requires 1 major with 1 minor, or 3 minor.
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                This page applies the published arithmetic only. Formal rejection of endocarditis is a clinical judgement with its
                own criteria — a firm alternative diagnosis, resolution of the syndrome within four days of starting antibiotics, or
                no pathological evidence at surgery or autopsy after four days or less of therapy — and none of those can be
                assessed from checkboxes. "Does not meet criteria" here is not the same as "rejected".
              </p>
            </div>

            {cxOrganism === 'efaecalis' ? (
              <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3 text-[11px] leading-relaxed text-cyan-100">
                <span className="font-medium">Enterococcus faecalis bacteraemia of unknown source — two specific actions.</span>
                Echocardiography is warranted, because E. faecalis was promoted to a typical organism in the 2023 revision
                precisely because of its strong association with endocarditis. And colonoscopy should be considered: E. faecalis
                bacteraemia without an obvious source is associated with colorectal neoplasia, in the same way that
                Streptococcus gallolyticus (bovis) bacteraemia has been for decades. Missing the second of those is a missed
                cancer.
              </div>
            ) : null}

            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <div className="font-medium text-slate-200">What actually changed in 2023</div>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li><span className="font-medium text-slate-300">Enterococcus faecalis</span> was promoted to a typical organism in the absence of a primary focus — the biggest practical change, because it converts many previously "possible" cases into major-criterion cases and mandates the source hunt above.</li>
                <li><span className="font-medium text-slate-300">Staphylococcus lugdunensis</span> is treated as a typical organism despite being a coagulase-negative staphylococcus, because it behaves like S. aureus.</li>
                <li><span className="font-medium text-slate-300">Advanced imaging</span> — 18F-FDG PET/CT, radiolabelled-leucocyte SPECT/CT and cardiac CT — and <span className="font-medium text-slate-300">surgical findings</span> were elevated to major criteria, along with PCR and other nucleic-acid-based tests.</li>
                <li><span className="font-medium text-slate-300">New minor criteria</span> were added, including new valvular regurgitation and surgical or autopsy findings involving a prosthetic valve.</li>
              </ul>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500">
              The sensitivity of these criteria is far higher for native-valve than for prosthetic-valve endocarditis. On a native
              valve, transthoracic echocardiography is often enough and a positive blood culture plus a vegetation settles it. On a
              prosthetic valve the pre-test probability is different, acoustic shadowing degrades transthoracic imaging, the
              organisms are different (early prosthetic-valve disease is dominated by staphylococci including coagulase-negative
              species), and the imaging strategy has to escalate to transoesophageal echocardiography and then to 18F-FDG PET/CT or
              radiolabelled-leucocyte SPECT/CT. That is exactly what the 2023 revision was responding to: the older criteria
              systematically under-called prosthetic-valve disease. A prosthetic valve is{' '}
              {prostheticValve ? 'flagged on this record, so the escalation pathway applies' : 'not flagged here, and the native-valve sensitivity applies'}.
            </p>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Two things the criteria cannot express. First, culture-negative endocarditis — prior antibiotics are the commonest
                cause, with Coxiella, Bartonella, Tropheryma whipplei and the HACEK organisms behind most of the rest — is where the
                new PCR and serology limbs earn their place, and where a single anti-phase-1 IgG titre above 1:800 for Coxiella
                burnetii is itself a major criterion. Second, the criteria diagnose; they do not time surgery. Indications for early
                operation (heart failure from valvular regurgitation or obstruction, uncontrolled infection with abscess or
                enlarging vegetation despite appropriate therapy, fungal or highly resistant organisms, and prevention of embolism
                with a large mobile vegetation) are a separate judgement made with cardiology, imaging and cardiac surgery together.
              </p>
            ) : null}
          </div>
        </div>
      </SectionCard>

      {/* CHUNK_MARKER */}
    </PageShell>
  );
}
