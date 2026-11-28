/**
 * Geriatrics & palliative care module (`/modules/geriatrics`) — the second
 * specialty page expanded out of the cramped 13-module clinical suite.
 *
 * WHAT IS ACTUALLY COMPUTED HERE
 * ---------------------------------------------------------------------------
 * 1. Charlson Comorbidity Index (CCI), complete and age-adjusted. All 19
 *    weighted items with the published weights, summed from first principles,
 *    then the Charlson 1994 age adjustment (+1 per decade above 40) applied on
 *    top. Both numbers are rendered side by side because they answer different
 *    questions. Two published rate tables turn the score into an absolute
 *    number: the original one-year mortality by score, and the age-adjusted
 *    ten-year survival by score band.
 *    Sources: Charlson ME, Pompei P, Ales KL, MacKenzie CR. "A new method of
 *    classifying prognostic comorbidity in longitudinal studies: development
 *    and validation." J Chronic Dis 1987;40:373-383 — derivation cohort
 *    n = 559 medical inpatients, Memorial Hospital, New York. Weights:
 *    congestive heart failure 1, myocardial infarction 1, peripheral vascular
 *    disease 1, cerebrovascular disease 1, dementia 1, COPD 1, connective
 *    tissue disease 1, peptic ulcer disease 1, mild liver disease 1, diabetes
 *    without end-organ damage 1; hemiplegia 2, moderate or severe renal
 *    disease 2, diabetes with end-organ damage 2, any solid tumour without
 *    metastasis 2, leukaemia 2, lymphoma 2; moderate or severe liver disease 3;
 *    metastatic solid tumour 6; AIDS 6.
 *    Age adjustment: Charlson ME et al. "Comorbidity and age as predictors of
 *    risk for early mortality of elderly patients." Ann Intern Med
 *    1994;120:67-78 — one point per decade of age above 40 (50-59 adds 1,
 *    60-69 adds 2, 70-79 adds 3, 80-89 adds 4).
 *    One-year mortality by raw score (1987 cohort): 0 = 12 %, 1 = 26 %,
 *    2 = 52 %, 3 = 85 %, >= 4 = 100 %. Age-adjusted ten-year survival by band:
 *    0 = 90 %, 1 = 78 %, 2 = 58 %, 3 = 42 %, 4 = 28 %, >= 5 = 12 %.
 *    NOT computed: the Deyo 1987 ICD-9-CM adaptation, the D'Amico 1991
 *    adaptation, the Quan 2005/2011 re-specifications, and the combined
 *    Charlson-Elixhauser score with the van Walraven 2009 weights. Each of
 *    those assigns a DIFFERENT number to the SAME patient from the SAME record,
 *    because they collapse or re-weight items differently when mapping to
 *    administrative codes. None is reproduced here; they are named so the
 *    reader knows the number on this page is one specification among several.
 *
 * 2. Clinical Frailty Scale (Rockwood), all nine levels with the full published
 *    descriptor text, entered on a 1-9 stepper.
 *    Source: Rockwood K, Song X, MacKnight C, Bergman H, Hogan DB, McDowell I,
 *    Mitnitski A. "A global clinical measure of fitness and frailty in elderly
 *    people." CMAJ 2005;173:489-495. Descriptors as revised in Rockwood &
 *    Mitnitski, CMAJ 2020;192:E600-605 (the version used for the validated
 *    range statement and the disability exclusions).
 *    NOT computed: the Rockwood Frailty Index (deficit accumulation over 40+
 *    variables). It needs a complete deficit count that this page does not
 *    collect, so it is described qualitatively rather than faked.
 *
 * 3. The 4AT rapid delirium assessment — all four items with the real anchors
 *    and maxima, summed live, with the published interpretation bands and the
 *    post-test probability computed from the published operating
 *    characteristics at a user-supplied prevalence.
 *    Source: Bellelli G, Morghen S, Morse R, et al. "Validation of the 4AT, a
 *    new instrument for rapid delirium screening: a study in 234 hospitalised
 *    older people." Age Ageing 2014;43:491-497 — n = 234 (not 785; the figure
 *    785 belongs to later pooled validation work, not to the derivation of
 *    these operating characteristics). At the cut-off >= 4 versus DSM-IV-TR
 *    delirium: sensitivity 89.7 %, specificity 84.1 %.
 *    Scoring convention used here: 4AT version 2 (the4at.com, June 2017).
 *    Alertness 0 or 4; AMT4 0, 1 or 4; Attention 0, 1 or 2; Acute change 0 or
 *    4. The anchors as written sum to an arithmetic maximum of 14 while the
 *    printed form states a range of "0-12"; that discrepancy is shown on the
 *    page rather than silently resolved, because a variant convention scores
 *    AMT4 with two or more errors as 2 rather than 4, which does produce a
 *    maximum of 12. Neither convention moves the interpretation bands (0,
 *    1-3, >= 4), and the maximum on this page is computed from the anchors
 *    actually in use, so it can never be out of bounds.
 *
 * 4. A prescribing-cascade rule engine over an explicit named-drug list, plus
 *    an Anticholinergic Cognitive Burden (ACB) score over the same list.
 *    Sources: Rochon PA, Gurwitz JH. "Prescribing cascades." Arch Intern Med
 *    1997;157:1673-1674 (the concept); Rochon PA. "Prescribing cascades in the
 *    elderly." Drug Saf 2010;33:107-116 (the worked examples transcribed here).
 *    Gill SS, Anderson GM, Fischer HD, et al. "Risk of pacemaker insertion in
 *    older adults with cholinesterase inhibitors." Arch Intern Med
 *    2009;169:616-623 (the cholinesterase-inhibitor to pacemaker cascade).
 *    ACB weights: Boustani M, Campbell NL, Munger S, et al. "Impact of
 *    anticholinergic burden on cognitive decline in the Alzheimer's Disease
 *    Cooperative Study." J Clin Psychiatry 2008;69:1311-1317 (the scale),
 *    with the 2012 Indiana University Centre for Aging Brain update.
 *    Consequence: Fox C, Richardson K, Maidment ID, et al. "Anticholinergic
 *    drugs and risk of dementia: case-control study." Med Care 2014;52:356-361
 *    and Richardson K, Fox C, Maidment I, et al. BMJ 2018;363:k4060 — a
 *    cumulative ACB of 3 or more is associated with increased dementia risk,
 *    with the strongest signal for cumulative exposure over years.
 *    ONLY the unambiguous score-3 (definite anticholinergic activity) agents
 *    are implemented. The published scale also assigns 1 and 2 points to a
 *    further set of cardiovascular, gastrointestinal, antihistamine and
 *    psychotropic agents whose complete list could not be verified in this
 *    build. The ACB produced here is therefore a FLOOR, not an exact ACB.
 *
 * 5. Falls risk and fracture risk, deliberately kept separate. The four core
 *    functional measures with their published thresholds, orthostatic
 *    hypotension computed live from supine and standing pressures, and a
 *    risk-factor checklist in which most items are DERIVED from data already
 *    entered elsewhere on the page rather than asked twice.
 *    Sources: CDC Stopping Elderly Accidents, Deaths & Injuries (STEADI)
 *    algorithm — Timed Up and Go >= 12 s high risk of falling, 30-second chair
 *    stand and Four Stage Balance Test (inability to hold the tandem stand for
 *    10 s) as positive screens. Shumway-Cook A, Brauer S, Woollacott M. Phys
 *    Ther 2000;80:896-903 — TUG >= 13.5 s used as a predictor of
 *    institutionalisation in community-dwelling older adults. Rikli RE, Jones
 *    CJ. "Development and validation of criterion-referenced clinically
 *    relevant fitness standards for maintaining physical independence in later
 *    years." Gerontologist 2013;53:255-267 — age- and sex-specific lower limits
 *    for the 30-second chair stand. Fritz S, Lusardi M. "White paper: 'Walking
 *    speed: the sixth vital sign.'" J Geriatr Phys Ther 2009;32:46-49 —
 *    gait speed < 0.8 m/s impaired mobility, < 1.0 m/s increased risk.
 *    Orthostatic hypotension: Freeman R, Abouzied S, Biaggioni I, et al.
 *    "Consensus definition of orthostatic hypotension, neurally mediated
 *    syncope and the postural tachycardia syndrome." Clin Auton Res
 *    2011;21:69-72 — sustained fall in systolic BP >= 20 mmHg or diastolic
 *    >= 10 mmHg within three minutes of standing; Gibbons CH, Freeman R.
 *    Ann Neurol 2010;67:504-508 — delayed orthostatic hypotension at 3-10 min.
 *    NOT computed: FRAX. Its regression coefficients are proprietary and are
 *    not reproduced here; the page states what FRAX contains, that it does not
 *    include falls, and the consequence of that omission.
 *
 * 6. Oral-opioid conversion from conventional equianalgesic ratios, the
 *    breakthrough dose as one sixth of the total daily dose, the cross-tolerance
 *    reduction, and the methadone exception rendered as a refusal rather than a
 *    number.
 *    Sources: conventional equianalgesic tables as reproduced in the WHO
 *    guidance on cancer pain and in Ripamonti C, Groff L, Brunelli C, et al.
 *    J Pain Symptom Manage 1998;15:38-45; Ayonrinde OT, Goh C. Curr Opin
 *    Support Palliat Care 2016;10:171-176 for the dose-dependent
 *    morphine-to-methadone ratio bands. Renal handling of morphine-6-
 *    glucuronide and morphine-3-glucuronide: Dean M. J Pain Palliat Care
 *    Pharmacother 2004;18:29-36. Anticipatory ("just in case") subcutaneous
 *    medications: conventional UK ranges as in the BNF and the EAPC opioid
 *    guidance.
 *    NOT computed: no methadone dose is produced, and no eGFR is recalculated
 *    here — the sibling nephrology module owns that.
 *
 * HONESTY CONSTRAINTS
 * ---------------------------------------------------------------------------
 * Every patient, drug list and score on this page is synthetic. Every
 * percentage below is a cohort average transcribed from a published table and
 * labelled as such; none is a prediction about an individual. The Charlson
 * mortality figures come from a single-centre 1987 cohort of medical inpatients
 * and are dramatically higher than anything seen in modern populations. The
 * 4AT post-test probability uses a prevalence that the reader supplies, not a
 * measured ward prevalence. Nothing here is validated on this platform's data,
 * no prognostic index here may be used to withdraw or withhold care from an
 * individual without a clinical assessment and a conversation, and no opioid
 * conversion produced here may be administered without a prescriber.
 *
 * No coefficient, weight or rate on this page is invented. Where an instrument
 * could not be stated confidently — the Rockwood Frailty Index, FRAX, the
 * ACB 1- and 2-point tiers, a hard methadone ratio, an oral-oxycodone to
 * subcutaneous-morphine ratio — the page says so explicitly instead of
 * producing a plausible number.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f0 = (n) => Number(n).toFixed(0);
const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const pct = (n) => `${f1(Number(n))} %`;

/* ------------------------------------------------- Charlson (1987 / 1994) */

/**
 * The complete weighted comorbidity list exactly as published. `def` is the
 * state of this item in the synthetic default patient. `partner` marks the
 * mutually exclusive counterpart: in the original specification diabetes is
 * scored EITHER without end-organ damage (1) OR with it (2), never both; the
 * same holds for mild versus moderate/severe liver disease and for a
 * non-metastatic versus a metastatic solid tumour.
 */
const CCI_ITEMS = [
  { key: 'chf', label: 'Congestive heart failure', weight: 1, def: true },
  { key: 'mi', label: 'Myocardial infarction', weight: 1, def: false },
  { key: 'pvd', label: 'Peripheral vascular disease', weight: 1, def: true },
  { key: 'cva', label: 'Cerebrovascular disease', weight: 1, def: true },
  { key: 'dementia', label: 'Dementia', weight: 1, def: true },
  { key: 'copd', label: 'Chronic obstructive pulmonary disease', weight: 1, def: false },
  { key: 'rheum', label: 'Connective tissue disease', weight: 1, def: false },
  { key: 'pud', label: 'Peptic ulcer disease', weight: 1, def: false },
  { key: 'liverMild', label: 'Mild liver disease', weight: 1, def: false, partner: 'liverSevere' },
  { key: 'dmMild', label: 'Diabetes without end-organ damage', weight: 1, def: true, partner: 'dmSevere' },
  { key: 'hemiplegia', label: 'Hemiplegia', weight: 2, def: false },
  { key: 'renalMod', label: 'Moderate or severe renal disease', weight: 2, def: true, hint: 'Creatinine > 3 mg/dL (265 µmol/L), dialysis, transplant or uraemia' },
  { key: 'dmSevere', label: 'Diabetes with end-organ damage', weight: 2, def: false, partner: 'dmMild', hint: 'Retinopathy, nephropathy or neuropathy' },
  { key: 'tumour', label: 'Any solid tumour without metastasis', weight: 2, def: false, partner: 'metastasis' },
  { key: 'leukaemia', label: 'Leukaemia', weight: 2, def: false },
  { key: 'lymphoma', label: 'Lymphoma', weight: 2, def: false },
  { key: 'liverSevere', label: 'Moderate or severe liver disease', weight: 3, def: false, partner: 'liverMild', hint: 'Cirrhosis, portal hypertension, prior variceal bleed or hepatic failure' },
  { key: 'metastasis', label: 'Metastatic solid tumour', weight: 6, def: false, partner: 'tumour' },
  { key: 'aids', label: 'AIDS', weight: 6, def: false },
];

/**
 * One-year mortality by raw Charlson score, Charlson 1987, n = 559 medical
 * inpatients. The >= 4 row pools every score of 4 and above; the derivation
 * cohort contained few patients at 5 and above, so the 100 % figure should be
 * read as "no survivor was observed in a small cell", not as a certainty.
 */
const CCI_ONE_YEAR = [
  { band: '0', rate: 12, note: 'Cohort average, 1987 single-centre medical inpatients' },
  { band: '1', rate: 26, note: 'Cohort average' },
  { band: '2', rate: 52, note: 'Cohort average — the largest jump in the table' },
  { band: '3', rate: 85, note: 'Cohort average; small cell' },
  { band: '≥ 4', rate: 100, note: 'Pooled band, very few patients — sparse cell, not a certainty' },
];

/**
 * Ten-year survival by age-adjusted Charlson score band, Charlson 1994
 * (breast-cancer cohort, n = 551 plus the 1987 medical inpatient series).
 * The >= 5 row pools everything above 5; the published table simply stops.
 */
const CCI_TEN_YEAR = [
  { band: '0', surv: 90 },
  { band: '1', surv: 78 },
  { band: '2', surv: 58 },
  { band: '3', surv: 42 },
  { band: '4', surv: 28 },
  { band: '≥ 5', surv: 12 },
];

/* ------------------------------------------- Clinical Frailty Scale (2020) */

/** All nine levels, full published descriptor text, in scale order. */
const CFS_LEVELS = [
  {
    n: 1, name: 'Very Fit', band: 'Fit',
    text: 'People who are robust, active, energetic and motivated. They commonly exercise regularly and are among the fittest for their age.',
  },
  {
    n: 2, name: 'Well', band: 'Fit',
    text: 'People who have no active disease symptoms but are less fit than category 1. Often they are reasonably active, seasonally.',
  },
  {
    n: 3, name: 'Managing Well', band: 'Fit',
    text: 'People whose medical problems are well controlled, but who are not regularly active beyond routine walking.',
  },
  {
    n: 4, name: 'Living with Very Mild Frailty', band: 'Vulnerable',
    text: 'Symptoms that limit activities, such as slowness, tiredness during the day or unintentional weight loss — though not usually dependent in daily activities.',
  },
  {
    n: 5, name: 'Living with Mild Frailty', band: 'Frail',
    text: 'More evident slowing, and needing help in high-order instrumental activities such as finances, transportation, heavy housework and medication management — but independent for personal care.',
  },
  {
    n: 6, name: 'Living with Moderate Frailty', band: 'Frail',
    text: 'Needing help for all outside activities and for keeping house. Inside, problems with stairs; needing help with bathing and possibly minimal assistance with dressing.',
  },
  {
    n: 7, name: 'Living with Severe Frailty', band: 'Very frail',
    text: 'Completely dependent for personal care, from whatever cause, and either physically or cognitively vulnerable — but not imminently dying.',
  },
  {
    n: 8, name: 'Living with Very Severe Frailty', band: 'Very frail',
    text: 'Completely dependent, approaching the end of life, with little ability to recover even from a minor illness.',
  },
  {
    n: 9, name: 'Living with Terminally Ill', band: 'Terminal',
    text: 'Approaching the end of life, with a life expectancy of less than six months, who are not otherwise evidently frail.',
  },
];
const CFS_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/* ------------------------------------------------------- 4AT (version 2) */

/**
 * Item maxima exactly as the version-2 anchors are written. The sum is computed,
 * never hardcoded, so the displayed maximum can never disagree with the anchors
 * in use. Note: the printed form says "0-12"; these anchors sum to 14. See the
 * note rendered on the page.
 */
const AT4_ALERTNESS = [
  { v: 'normal', label: 'Normal — fully alert, not agitated', score: 0 },
  { v: 'sleepy', label: 'Mild sleepiness or reduced alertness', score: 4 },
];
const AT4_AMT4 = [
  { v: 0, label: 'No errors', score: 0 },
  { v: 1, label: '1 error', score: 1 },
  { v: 2, label: '2 or more errors, or unable to answer', score: 4 },
];
const AT4_ATTENTION = [
  { v: 0, label: 'No errors (months backwards from December)', score: 0 },
  { v: 1, label: '1 error', score: 1 },
  { v: 2, label: '2 or more errors, or unable to complete', score: 2 },
];
const AT4_ACUTE = [
  { v: 'no', label: 'No acute change or fluctuation documented', score: 0 },
  { v: 'yes', label: 'Yes — informant or records show change or fluctuation over the past 2 weeks', score: 4 },
];
/** Bellelli 2014, Age Ageing 43:491-497, n = 234, cut-off >= 4 vs DSM-IV-TR. */
const AT4_SENS = 0.897;
const AT4_SPEC = 0.841;

/** Delirium precipitants that must be actively worked through in every case. */
const PRECIPITANTS = [
  { key: 'infection', label: 'Infection', hint: 'Urinary, chest, skin, line or C. difficile', def: true },
  { key: 'hypoxaemia', label: 'Hypoxaemia', hint: 'SpO₂ below the patient\'s own baseline, not below a generic number', def: false },
  { key: 'hypotension', label: 'Hypotension', hint: 'Including iatrogenic over-treatment of blood pressure', def: false },
  { key: 'dehydration', label: 'Dehydration / volume depletion', def: true },
  { key: 'electrolytes', label: 'Hyponatraemia or hypercalcaemia', def: false },
  { key: 'hypoglycaemia', label: 'Hypoglycaemia', def: false },
  { key: 'retention', label: 'Urinary retention or constipation', hint: 'A bladder scan and a rectal examination, not a chart review', def: true },
  { key: 'pain', label: 'Uncontrolled pain', hint: 'Frequently invisible in a non-communicating patient', def: false },
  { key: 'psychoactive', label: 'New psychoactive drugs', hint: 'Anticholinergics, benzodiazepines, opioids, corticosteroids', def: true },
  { key: 'withdrawal', label: 'Drug or alcohol withdrawal', hint: 'Alcohol, benzodiazepines, nicotine, opioids', def: false },
  { key: 'sensory', label: 'Sensory deprivation or overload', hint: 'Missing glasses or hearing aids; or a bright, noisy ward', def: true },
  { key: 'sleep', label: 'Sleep deprivation', hint: 'Nightly observations, bloods and nebulisers', def: true },
  { key: 'surgery', label: 'Recent surgery or anaesthesia', def: false },
  { key: 'devices', label: 'Indwelling catheters or physical restraints', def: false },
  { key: 'environment', label: 'Unfamiliar environment / recent transfer', def: true },
];

/* --------------------------------------------------------- drug catalog */

/**
 * An explicit, named drug list. `tags` drive the cascade rule engine; `acb` is
 * the published Anticholinergic Cognitive Burden weight and is 3 only for
 * agents in the unambiguous score-3 tier that could be verified here. Every
 * other agent is scored 0 — NOT because it has no anticholinergic activity, but
 * because the 1- and 2-point tiers were not transcribed. Hence: a floor.
 */
const DRUGS = [
  { id: 'amlodipine', name: 'Amlodipine', group: 'Cardiovascular', tags: ['ccb'], acb: 0, def: true },
  { id: 'ramipril', name: 'Ramipril', group: 'Cardiovascular', tags: ['acei'], acb: 0, def: true },
  { id: 'bisoprolol', name: 'Bisoprolol', group: 'Cardiovascular', tags: ['bb'], acb: 0, def: true },
  { id: 'furosemide', name: 'Furosemide', group: 'Cardiovascular', tags: ['loop'], acb: 0, def: true },
  { id: 'doxazosin', name: 'Doxazosin', group: 'Cardiovascular', tags: ['alpha1'], acb: 0, def: false },
  { id: 'digoxin', name: 'Digoxin', group: 'Cardiovascular', tags: ['digoxin'], acb: 0, def: false },
  { id: 'aspirin', name: 'Aspirin', group: 'Analgesia & antiplatelet', tags: ['antiplatelet', 'giIrritant'], acb: 0, def: false },
  { id: 'ibuprofen', name: 'Ibuprofen', group: 'Analgesia & antiplatelet', tags: ['nsaid', 'giIrritant'], acb: 0, def: true },
  { id: 'naproxen', name: 'Naproxen', group: 'Analgesia & antiplatelet', tags: ['nsaid', 'giIrritant'], acb: 0, def: false },
  { id: 'morphine', name: 'Morphine sulfate (oral)', group: 'Opioid', tags: ['opioid'], acb: 0, def: true },
  { id: 'oxycodone', name: 'Oxycodone (oral)', group: 'Opioid', tags: ['opioid'], acb: 0, def: false },
  { id: 'fentanylPatch', name: 'Fentanyl transdermal patch', group: 'Opioid', tags: ['opioid'], acb: 0, def: false },
  { id: 'quetiapine', name: 'Quetiapine', group: 'Antipsychotic & antiemetic', tags: ['antipsychotic'], acb: 3, def: true },
  { id: 'olanzapine', name: 'Olanzapine', group: 'Antipsychotic & antiemetic', tags: ['antipsychotic'], acb: 3, def: false },
  { id: 'haloperidol', name: 'Haloperidol', group: 'Antipsychotic & antiemetic', tags: ['antipsychotic', 'dopamineBlocker'], acb: 0, def: false },
  { id: 'metoclopramide', name: 'Metoclopramide', group: 'Antipsychotic & antiemetic', tags: ['dopamineBlocker'], acb: 0, def: false },
  { id: 'temazepam', name: 'Temazepam', group: 'Sedative & hypnotic', tags: ['benzo', 'sedative'], acb: 0, def: true },
  { id: 'lorazepam', name: 'Lorazepam', group: 'Sedative & hypnotic', tags: ['benzo', 'sedative'], acb: 0, def: false },
  { id: 'zopiclone', name: 'Zopiclone', group: 'Sedative & hypnotic', tags: ['zdrug', 'sedative'], acb: 0, def: false },
  { id: 'donepezil', name: 'Donepezil', group: 'Cognition', tags: ['chei'], acb: 0, def: true },
  { id: 'rivastigmine', name: 'Rivastigmine', group: 'Cognition', tags: ['chei'], acb: 0, def: false },
  { id: 'amitriptyline', name: 'Amitriptyline', group: 'Antidepressant', tags: ['antidepressant', 'tca'], acb: 3, def: false },
  { id: 'nortriptyline', name: 'Nortriptyline', group: 'Antidepressant', tags: ['antidepressant', 'tca'], acb: 3, def: false },
  { id: 'paroxetine', name: 'Paroxetine', group: 'Antidepressant', tags: ['antidepressant', 'ssri'], acb: 3, def: false },
  { id: 'sertraline', name: 'Sertraline', group: 'Antidepressant', tags: ['antidepressant', 'ssri'], acb: 0, def: true },
  { id: 'mirtazapine', name: 'Mirtazapine', group: 'Antidepressant', tags: ['antidepressant', 'sedative'], acb: 0, def: false },
  { id: 'oxybutynin', name: 'Oxybutynin', group: 'Bladder antimuscarinic', tags: ['bladderAntimuscarinic'], acb: 3, def: true },
  { id: 'tolterodine', name: 'Tolterodine', group: 'Bladder antimuscarinic', tags: ['bladderAntimuscarinic'], acb: 3, def: false },
  { id: 'solifenacin', name: 'Solifenacin', group: 'Bladder antimuscarinic', tags: ['bladderAntimuscarinic'], acb: 3, def: false },
  { id: 'hyoscine', name: 'Hyoscine butylbromide', group: 'Other antimuscarinic & antihistamine', tags: ['antispasmodic'], acb: 3, def: false },
  { id: 'benztropine', name: 'Benztropine', group: 'Other antimuscarinic & antihistamine', tags: ['antimuscarinicParkinson'], acb: 3, def: false },
  { id: 'diphenhydramine', name: 'Diphenhydramine', group: 'Other antimuscarinic & antihistamine', tags: ['antihistamine', 'sedative'], acb: 3, def: false },
  { id: 'promethazine', name: 'Promethazine', group: 'Other antimuscarinic & antihistamine', tags: ['antihistamine', 'antiemetic'], acb: 3, def: false },
  { id: 'omeprazole', name: 'Omeprazole', group: 'Gastrointestinal, bone & respiratory', tags: ['ppi'], acb: 0, def: true },
  { id: 'senna', name: 'Senna', group: 'Gastrointestinal, bone & respiratory', tags: ['laxative'], acb: 0, def: false },
  { id: 'salbutamol', name: 'Salbutamol inhaler', group: 'Gastrointestinal, bone & respiratory', tags: ['inhaler'], acb: 0, def: false },
  { id: 'prednisolone', name: 'Prednisolone', group: 'Gastrointestinal, bone & respiratory', tags: ['corticosteroid'], acb: 0, def: false },
  { id: 'alendronate', name: 'Alendronate', group: 'Gastrointestinal, bone & respiratory', tags: ['bisphosphonate', 'giIrritant'], acb: 0, def: true },
  { id: 'slidingInsulin', name: 'Sliding-scale (correction) insulin', group: 'Diabetes', tags: ['slidingInsulin'], acb: 0, def: false },
];

/**
 * Published score-3 ACB agents that are NOT selectable in this build, listed so
 * the reader can see the gap rather than assume the catalog is complete.
 * Scopolamine and hyoscine are the same molecule under different names.
 */
const ACB3_NOT_SELECTABLE = 'amoxapine · atropine · chlorpheniramine · chlorpromazine · clemastine · clomipramine · clozapine · darifenacin · desipramine · dicyclomine · doxepin · fesoterodine · flavoxate · hydroxyzine · imipramine · meclizine · methotrimeprazine · olanzapine (present above) · orphenadrine · perphenazine · propantheline · scopolamine (= hyoscine) · thioridazine · trifluoperazine · trihexyphenidyl · trimipramine · trospium';

/** Symptoms entered independently; the cascade engine pairs them with drugs. */
const SYMPTOMS = [
  { key: 'ankleOedema', label: 'Ankle or dependent oedema', def: true },
  { key: 'bpRising', label: 'Blood pressure rising on treatment', def: true },
  { key: 'dryCough', label: 'Dry, persistent cough', def: true },
  { key: 'parkinsonism', label: 'Bradykinesia, rigidity or tremor', def: false },
  { key: 'bradySyncope', label: 'Bradycardia, presyncope or syncope', def: true },
  { key: 'dyspepsia', label: 'Dyspepsia or epigastric pain', def: true },
  { key: 'fatigueLowMood', label: 'Fatigue, lethargy or low mood', def: false },
  { key: 'constipation', label: 'Constipation', def: true },
  { key: 'falls', label: 'Fall in the last 12 months', def: true },
  { key: 'urinaryUrgency', label: 'Urinary urgency, frequency or incontinence', def: true },
  { key: 'pacemaker', label: 'Permanent pacemaker inserted', def: false },
];

/**
 * The cascade rule set. `triggerAny` / `addedAny` are tag sets; a drug matches
 * if it carries any listed tag. `procedure` marks a rule whose "added" step is
 * an intervention rather than a prescription.
 */
const CASCADES = [
  {
    id: 'ccb-oedema-diuretic',
    triggerAny: ['ccb'], symptom: 'ankleOedema', addedAny: ['loop'],
    symptomText: 'ankle oedema', addedText: 'a loop diuretic',
    mechanism: 'Dihydropyridine calcium-channel blockers cause preferential precapillary arteriolar dilatation, so capillary hydrostatic pressure rises and fluid extravasates into the dependent tissues. The oedema is a pressure phenomenon, not volume overload.',
    action: 'Reduce or stop the calcium-channel blocker, or add an ACE inhibitor or ARB, which dilates the postcapillary venule and abolishes most of the oedema. A loop diuretic treats neither the mechanism nor the cause, and buys hypokalaemia, incontinence and a fall.',
    chain: 'Step 1 of the amlodipine → furosemide → oxybutynin chain.',
  },
  {
    id: 'loop-incontinence-antimuscarinic',
    triggerAny: ['loop'], symptom: 'urinaryUrgency', addedAny: ['bladderAntimuscarinic'],
    symptomText: 'urgency or incontinence', addedText: 'a bladder antimuscarinic',
    mechanism: 'A diuretic started for drug-induced oedema produces a large, rapid bladder fill that a frail or mobility-limited person cannot reach in time. The incontinence is a pharmacological effect of the diuretic and of its timing.',
    action: 'Stop the drug that caused the oedema instead. If a diuretic is genuinely needed, give it in the morning, check post-void residual before starting an antimuscarinic, and remember that an antimuscarinic can precipitate retention — which is itself a delirium precipitant.',
    chain: 'Step 3 of the amlodipine → furosemide → oxybutynin chain.',
  },
  {
    id: 'nsaid-bp-antihypertensive',
    triggerAny: ['nsaid'], symptom: 'bpRising', addedAny: ['ccb', 'acei', 'bb', 'loop', 'alpha1'],
    symptomText: 'a rise in blood pressure', addedText: 'escalation of antihypertensive therapy',
    mechanism: 'NSAIDs inhibit renal prostaglandin synthesis, causing sodium and water retention and afferent arteriolar constriction. They antagonise ACE inhibitors, ARBs, diuretics and beta blockers — the classic "triple whammy" with an ACE inhibitor plus a diuretic produces acute kidney injury.',
    action: 'Stop the NSAID before escalating the antihypertensive. In an older adult with heart failure or stage 4 CKD the NSAID is the wrong drug for the pain in any case; the escalation is treating a number while the cause stays on the chart.',
    chain: null,
  },
  {
    id: 'acei-cough-inhaler',
    triggerAny: ['acei'], symptom: 'dryCough', addedAny: ['inhaler'],
    symptomText: 'a dry, persistent cough', addedText: 'a bronchodilator inhaler',
    mechanism: 'ACE inhibition raises bradykinin and substance P in the airway in roughly 5-20 % of patients, producing a dry, tickling cough with normal spirometry. It is also commonly misattributed to worsening heart failure, which then triggers a diuretic increase.',
    action: 'Substitute an ARB — the cough does not recur. Do not add an inhaler to a cough with no airflow obstruction, and do not diurese a euvolaemic patient for a bradykinin cough.',
    chain: null,
  },
  {
    id: 'dopamine-parkinsonism-anticholinergic',
    triggerAny: ['antipsychotic', 'dopamineBlocker'], symptom: 'parkinsonism', addedAny: ['antimuscarinicParkinson'],
    symptomText: 'drug-induced parkinsonism', addedText: 'an anticholinergic antiparkinsonian',
    mechanism: 'D2 blockade in the nigrostriatal pathway produces bradykinesia and rigidity that is clinically indistinguishable from Parkinson disease. Adding benztropine or trihexyphenidyl treats the movement disorder while loading a delirium-prone brain with definite central anticholinergic activity.',
    action: 'Reduce or withdraw the offending agent first; metoclopramide has no place in an older adult when other antiemetics exist. If an antimuscarinic is genuinely unavoidable, it must be time-limited with a documented review date.',
    chain: null,
  },
  {
    id: 'chei-bradycardia-pacemaker',
    triggerAny: ['chei'], symptom: 'bradySyncope', addedAny: ['pacemaker'],
    procedure: true,
    symptomText: 'bradycardia or syncope', addedText: 'a permanent pacemaker',
    mechanism: 'Cholinesterase inhibitors increase vagal tone. In a population with pre-existing conduction disease this produces bradycardia, AV block and syncope, which presents as a cardiac problem and is investigated as one.',
    action: 'Stop the cholinesterase inhibitor before the electrophysiology pathway starts. Gill 2009 found a significantly higher rate of pacemaker insertion in older adults newly started on a cholinesterase inhibitor; the device is the cascade endpoint, not the disease.',
    chain: null,
  },
  {
    id: 'giirritant-dyspepsia-ppi',
    triggerAny: ['nsaid', 'antiplatelet', 'bisphosphonate'], symptom: 'dyspepsia', addedAny: ['ppi'],
    symptomText: 'dyspepsia', addedText: 'a proton-pump inhibitor',
    mechanism: 'The PPI is prescribed for dyspepsia caused by a drug that was then continued, and is frequently never stopped — the "PPI for gastroprotection" becomes an indefinite prescription with no documented indication.',
    action: 'Ask which drug caused the dyspepsia and whether it is still needed. If the PPI is to continue, record the indication and the review date; beyond eight weeks without a documented indication it is itself a Beers item.',
    chain: null,
  },
  {
    id: 'bb-fatigue-antidepressant',
    triggerAny: ['bb'], symptom: 'fatigueLowMood', addedAny: ['antidepressant'],
    symptomText: 'fatigue or low mood', addedText: 'an antidepressant',
    mechanism: 'Beta blockers cause fatigue, exercise intolerance, sleep disturbance and vivid dreams; the causal link to clinical depression is weaker than traditionally taught, but the symptom burden is real and commonly attributed to mood.',
    action: 'Review the indication for the beta blocker and its dose before starting an antidepressant. Note that some antidepressants are themselves definite anticholinergics (amitriptyline, paroxetine), so the "treatment" can add cognitive burden.',
    chain: null,
  },
  {
    id: 'opioid-constipation-laxative',
    triggerAny: ['opioid'], symptom: 'constipation', addedAny: ['laxative'],
    breachIfMissing: true,
    symptomText: 'constipation', addedText: 'a regular laxative',
    mechanism: 'Mu receptors in the enteric nervous system reduce propulsive motility and increase fluid absorption. Tolerance develops to analgesia, to sedation and to respiratory depression — but NOT to opioid-induced constipation. It is the one opioid effect that never wears off.',
    action: 'Every regular opioid needs a regular stimulant laxative started at the same time, not added later. Constipation in an older adult is also a delirium precipitant, so an omitted laxative is a delirium risk factor.',
    chain: null,
  },
  {
    id: 'sedative-falls-bisphosphonate',
    triggerAny: ['sedative', 'benzo', 'zdrug'], symptom: 'falls', addedAny: ['bisphosphonate'],
    symptomText: 'a fall', addedText: 'a bone-protection agent',
    mechanism: 'Benzodiazepines and Z-drugs impair postural reflexes, delay reaction time and cause nocturnal confusion. Treating the resulting fracture risk with a bisphosphonate while continuing the sedative protects the bone and leaves the cause of the fall in place.',
    action: 'Bone protection is not wrong — it is just not sufficient. The sedative must be tapered and stopped, with a documented plan, because abrupt withdrawal is itself dangerous.',
    chain: null,
  },
];

/**
 * Classify one cascade rule against the current record. Pure, and deliberately
 * graded rather than binary: the clinically most useful output is the OPEN
 * state, where the symptom exists and nothing has been added yet, because that
 * is the only moment at which stopping is cheaper than treating.
 */
function cascadeVerdict(rule, symptom, added) {
  if (rule.breachIfMissing && !added) return { status: 'Breach of a co-prescribing rule', tone: 'crit' };
  if (symptom && added) return { status: 'Active cascade — the second drug is already on board', tone: 'crit' };
  if (symptom && !added) return { status: 'Open cascade — symptom present, nothing added yet', tone: 'warn' };
  if (!symptom && added) return { status: 'Silent cascade — drug added, triggering symptom not documented', tone: 'warn' };
  return { status: 'Exposure only — trigger on the list, no symptom recorded', tone: 'info' };
}

/**
 * Highest-yield Beers Criteria 2023 items. Source: American Geriatrics Society
 * Beers Criteria Update Expert Panel. "AGS 2023 updated AGS Beers Criteria for
 * potentially inappropriate medication use in older adults." J Am Geriatr Soc
 * 2023;71:2052-2081. The parallel instrument is O'Mahony D, et al.
 * "STOPP/START criteria for potentially inappropriate prescribing in older
 * people, version 3." Age Ageing 2023;52:afad024.
 */
const BEERS_ITEMS = [
  { key: 'benzo', item: 'Benzodiazepines — any indication', why: 'Falls, fractures, cognitive impairment, delirium, motor-vehicle crashes. Older adults are more sensitive and metabolise them more slowly; there is no indication where benefit clearly outweighs this.', test: (s) => s.benzo },
  { key: 'insulin', item: 'Sliding-scale (correction-only) insulin', why: 'Produces hypoglycaemia without improving glycaemic control, in a population in whom hypoglycaemia causes falls, arrhythmia and cognitive injury.', test: (s) => s.slidingInsulin },
  { key: 'nsaid', item: 'NSAIDs in heart failure, CKD stage 4+, or with an anticoagulant or corticosteroid', why: 'Fluid retention and decompensation, acute kidney injury, and a large absolute increase in gastrointestinal bleeding.', test: (s) => s.nsaid },
  { key: 'ppi', item: 'Proton-pump inhibitors beyond 8 weeks without a documented indication', why: 'Clostridioides difficile infection, fracture, and reduced absorption of vitamin B12, magnesium and calcium.', test: (s) => s.ppi },
  { key: 'digoxin', item: 'Digoxin above 0.125 mg daily', why: 'No additional benefit at higher doses and a narrow therapeutic index that narrows further with declining renal function.', test: (s) => s.digoxin },
  { key: 'antipsychotic', item: 'Antipsychotics for behavioural and psychological symptoms of dementia', why: 'Avoid without an adequate trial of non-pharmacological measures; increased stroke and mortality (see the safety card).', test: (s) => s.antipsychotic },
  { key: 'alpha1', item: 'Alpha-1 blockers as monotherapy for hypertension', why: 'Orthostatic hypotension and syncope; inferior for cardiovascular outcomes as a first-line agent.', test: (s) => s.alpha1 },
  { key: 'anticholinergic', item: 'Strong anticholinergics', why: 'Delirium, cognitive decline, constipation, urinary retention, dry mouth, blurred vision. Covered in full by the ACB score.', test: (s) => s.anticholinergic },
];

/* ----------------------------------------------- functional-measure norms */

/**
 * 30-second chair stand lower limits ("below this, at risk of losing functional
 * mobility"), Rikli & Jones 2013, Gerontologist 53:255-267. These are lower
 * limits, not averages. The 85-89 female cell is the widest limit in the table
 * and comes from the smallest reference sample — treat it as approximate.
 */
const CHAIR_STAND_NORMS = [
  { key: '60', band: '60-64 y', men: 14, women: 12 },
  { key: '65', band: '65-69 y', men: 12, women: 10 },
  { key: '70', band: '70-74 y', men: 12, women: 10 },
  { key: '75', band: '75-79 y', men: 10, women: 8 },
  { key: '80', band: '80-84 y', men: 10, women: 8 },
  { key: '85', band: '85-89 y', men: 8, women: 4 },
];

/** Independent falls risk factors; the rest are derived from other inputs. */
const FALLS_INDEPENDENT = [
  { key: 'previousFall', label: 'Previous fall', hint: 'The single strongest predictor of the next one', def: true },
  { key: 'visual', label: 'Visual impairment', hint: 'Including uncorrected refraction and multifocal lenses on stairs', def: true },
  { key: 'incontinence', label: 'Urinary incontinence or nocturia', def: true },
  { key: 'footwear', label: 'Foot problems or unsafe footwear', def: false },
  { key: 'environment', label: 'Environmental hazards at home', hint: 'Loose rugs, no grab rails, poor lighting, stairs', def: true },
  { key: 'depression', label: 'Depression', def: true },
  { key: 'vitaminD', label: 'Vitamin D deficiency or insufficiency', def: true },
];

/* ------------------------------------------------------- opioid conversion */

/**
 * Conventional equianalgesic ratios anchored on oral morphine 30 mg per 24 h.
 * `omePerUnit` is mg of oral morphine equivalent per one unit of the agent per
 * 24 h. Derived, not invented: oxycodone 20 mg = 30 mg OME gives 1.5;
 * hydromorphone 6 mg = 30 gives 5; codeine 200 mg = 30 gives 0.15;
 * fentanyl 12 µg/h = 30 gives 2.5; subcutaneous morphine 10 mg = 30 gives 3;
 * subcutaneous hydromorphone 2 mg = 30 gives 15 (the 3:1 rule applied to
 * hydromorphone). Methadone is deliberately absent — see the refusal below.
 */
const OPIOIDS = [
  { id: 'morphine', name: 'Oral morphine', unit: 'mg/24 h', omePerUnit: 1, def: true, note: 'The reference agent. 30 mg oral morphine per 24 h is the anchor of every ratio below.', maxPractical: null },
  { id: 'oxycodone', name: 'Oral oxycodone', unit: 'mg/24 h', omePerUnit: 1.5, def: false, note: 'Morphine to oxycodone about 1.5 : 1; published tables range from 1.5 : 1 to 2 : 1, so the same patient converts to 40 mg or to 30 mg depending on which table is used.', maxPractical: null },
  { id: 'hydromorphone', name: 'Oral hydromorphone', unit: 'mg/24 h', omePerUnit: 5, def: false, note: '30 mg oral morphine ≈ 6 mg oral hydromorphone.', maxPractical: null },
  { id: 'codeine', name: 'Oral codeine', unit: 'mg/24 h', omePerUnit: 0.15, def: false, note: '30 mg oral morphine ≈ 200 mg oral codeine. A weak opioid activated by CYP2D6, so its effect is unpredictable and it has a practical ceiling.', maxPractical: 240 },
  { id: 'fentanyl', name: 'Transdermal fentanyl', unit: 'µg/h', omePerUnit: 2.5, def: false, note: '30 mg oral morphine per 24 h ≈ a 12 µg/h patch. Patches are manufactured in 12, 25, 50, 75 and 100 µg/h only, so any calculated figure must be rounded to an available strength by a prescriber.', maxPractical: null },
  { id: 'scMorphine', name: 'Subcutaneous morphine', unit: 'mg/24 h', omePerUnit: 3, def: false, note: 'The conventional 3 : 1 oral-to-parenteral ratio for morphine.', maxPractical: null },
  { id: 'scHydromorphone', name: 'Subcutaneous hydromorphone', unit: 'mg/24 h', omePerUnit: 15, def: false, note: 'The 3 : 1 oral-to-parenteral ratio applied to hydromorphone: 6 mg oral = 2 mg subcutaneous = 30 mg OME.', maxPractical: null },
  { id: 'methadone', name: 'Oral or subcutaneous methadone', unit: 'mg/24 h', omePerUnit: 0, def: false, note: 'Deliberately excluded from the conversion engine. See the red callout.', maxPractical: null },
];
const FENTANYL_STRENGTHS = [12, 25, 50, 75, 100];

/**
 * Morphine-to-methadone ratio bands, dose-dependent and non-linear. Published
 * tables disagree with each other by a factor of two or more; these are the
 * commonly quoted bands, shown as a REFUSAL to compute rather than as a dose.
 */
const METHADONE_BANDS = [
  { key: 'b1', range: '< 20 mg/24 h oral morphine', ratio: '≈ 3 or 4 : 1' },
  { key: 'b2', range: '20-60 mg/24 h', ratio: '≈ 10 : 1' },
  { key: 'b3', range: '60-200 mg/24 h', ratio: '≈ 12 : 1' },
  { key: 'b4', range: '200-600 mg/24 h', ratio: '≈ 15 : 1' },
  { key: 'b5', range: '> 600 mg/24 h', ratio: '≈ 20 : 1 or higher' },
];

/**
 * Antipsychotic mortality signal in older adults with dementia.
 * Schneider LS, Dagerman KS, Insel P. "Risk of death with atypical
 * antipsychotic drug treatment for dementia: meta-analysis of 17
 * placebo-controlled trials." JAMA 2005;294:1934-1943 — pooled mortality
 * 3.5 % drug versus 2.3 % placebo, adjusted OR 1.54 (95 % CI 1.06-2.23),
 * median trial duration about 10 weeks. The regulatory labelling quotes a
 * 1.6- to 1.7-fold increase and "about one additional death per 100 patients
 * treated over 10 to 12 weeks". Both figures are shown because they differ.
 */
const ANTIPSYCHOTIC_MORTALITY = { treated: 3.5, placebo: 2.3, trials: 17, durationWeeks: 10 };

/**
 * Conventional anticipatory ("just in case") subcutaneous medications for the
 * last days of life. UK ranges as in the BNF and EAPC guidance; every dose
 * here is a published range for orientation only and is not a prescription.
 */
const ANTICIPATORY = [
  { key: 'pain', for: 'Pain and breathlessness', drug: 'Morphine sulfate or diamorphine, subcutaneous', dose: '2.5-10 mg PRN, review at least hourly in the dying phase', note: 'Low-dose opioid relieves breathlessness at the end of life. This is not sedation and, titrated to symptom, does not hasten death.' },
  { key: 'agitation', for: 'Agitation or distress', drug: 'Midazolam, subcutaneous', dose: '2.5-10 mg PRN (commonly 5-10 mg)', note: 'Short-acting and titratable. Consider continuous subcutaneous infusion only after PRN requirements are known.' },
  { key: 'nausea', for: 'Nausea and vomiting', drug: 'Haloperidol or levomepromazine, subcutaneous', dose: 'Haloperidol 0.5-1 mg PRN (max ≈ 2 mg/24 h); levomepromazine 12.5-25 mg PRN', note: 'Haloperidol is first-line; levomepromazine is broader but more sedating and causes more postural hypotension.' },
  { key: 'secretions', for: 'Respiratory tract secretions', drug: 'Hyoscine butylbromide or glycopyrronium, subcutaneous', dose: 'Hyoscine butylbromide 20-40 mg PRN (max 120 mg/24 h); glycopyrronium 200-400 µg PRN (max 1.2 mg/24 h)', note: 'Glycopyrronium crosses the blood-brain barrier far less than hyoscine, so it is preferred where central anticholinergic effects would matter. Repositioning comes first.' },
];

/**
 * SPIKES — a communication framework, not a scoring instrument.
 * Baile WF, Buckman R, Lenzi R, et al. "SPIKES — a six-step protocol for
 * delivering bad news: application to the patient with cancer."
 * Oncologist 2000;5:302-311. It produces no number at all, which is correct.
 */
const SPIKES = [
  { key: 'S', step: 'S — Setting', what: 'A private room, sitting down, no interruption, phone face down, everyone the patient wants present, and enough time booked so the conversation is not the last item.', sounds: '"Can we find somewhere quiet? I would rather not have this conversation standing in a corridor."' },
  { key: 'P', step: 'P — Perception', what: 'Establish what the patient already believes before correcting anything. Ask, do not assume; a large proportion of misunderstandings are here.', sounds: '"What is your understanding of what has been happening with your health?"' },
  { key: 'I', step: 'I — Invitation', what: 'Ask how much the patient wants to know, and respect a "not now" or a "tell my daughter instead". Autonomy includes the right not to be told.', sounds: '"Some people want every detail, some want the headlines. What would be most helpful for you?"' },
  { key: 'K', step: 'K — Knowledge', what: 'A warning shot, then small chunks of plain information, no jargon, no euphemism, checking understanding after each chunk and stopping when the patient has had enough.', sounds: '"I am afraid I have some serious news. The scans show that the treatment has stopped working."' },
  { key: 'E', step: 'E — Emotions', what: 'Observe the emotion, identify its source, and respond to it. Silence is an intervention. Do not move to the plan until the emotion has been acknowledged.', sounds: '"I can see this is a shock. Take your time — I am not going anywhere."' },
  { key: 'S', step: 'S — Strategy and Summary', what: 'A concrete plan the patient helped make, what happens next and who is contactable, a summary back to the patient in their own words, and a written note of what was agreed.', sounds: '"So we have agreed that the focus is on being at home, and that we will call the palliative team this afternoon. Have I got that right?"' },
];

/* ---------------------------------------------------------- local UI atoms */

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

/** Ordinal stepper for scales with a fixed, small set of integer levels. */
function Stepper({ label, values, value, onChange, hint }) {
  const idx = values.indexOf(value);
  const safeIdx = idx < 0 ? 0 : idx;
  const move = (d) => onChange(values[Math.min(values.length - 1, Math.max(0, safeIdx + d))]);
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] text-slate-200">{label}</span>
        <span className="font-mono text-sm text-cyan-300">{value}</span>
      </div>
      <div className="mt-2 flex items-center gap-1">
        <button
          type="button"
          aria-label="decrease"
          onClick={() => move(-1)}
          className="shrink-0 rounded-md border border-slate-600/60 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-300 transition hover:border-slate-400/60"
        >
          −
        </button>
        <div className="flex flex-1 gap-0.5">
          {values.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              aria-label={`level ${n}`}
              className={`flex-1 rounded-sm border py-1 text-[9px] transition ${n === value ? 'border-cyan-400/70 bg-cyan-400/25 text-cyan-50' : 'border-slate-700/60 bg-slate-900/60 text-slate-500 hover:border-slate-500/60'}`}
            >
              {n}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="increase"
          onClick={() => move(1)}
          className="shrink-0 rounded-md border border-slate-600/60 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-300 transition hover:border-slate-400/60"
        >
          +
        </button>
      </div>
      {hint ? <div className="mt-1 text-[10px] leading-relaxed text-slate-500">{hint}</div> : null}
    </div>
  );
}

/** Small radio-like row for ordinal or categorical items. */
function Segmented({ label, options, value, onChange, hint }) {
  return (
    <div>
      {label ? <span className="block text-[11px] text-slate-400">{label}</span> : null}
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            onClick={() => onChange(o.v)}
            className={`rounded-md border px-2 py-1 text-[10px] transition ${value === o.v ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400 hover:border-slate-500/60'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint ? <div className="mt-1 text-[10px] leading-relaxed text-slate-500">{hint}</div> : null}
    </div>
  );
}

const MONO_BOX = 'rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300';
const RULE_BOX = 'rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100';
const STOP_BOX = 'rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100';
const SUBHEAD = 'text-[10px] uppercase tracking-[0.18em] text-slate-500';
const PROSE = 'text-[11px] leading-relaxed text-slate-400';
/* ------------------------------------------------------------- component */

export default function GeriatricsModule() {
  const { isDoctor } = useRole();

  /* demographics, body size and the orthostatic pair */
  const [age, setAge] = useState(82);
  const [sex, setSex] = useState('female');
  const [weight, setWeight] = useState(61);
  const [height, setHeight] = useState(160);
  const [supineSbp, setSupineSbp] = useState(148);
  const [supineDbp, setSupineDbp] = useState(82);
  const [standSbp, setStandSbp] = useState(122);
  const [standDbp, setStandDbp] = useState(74);

  /* function and frailty */
  const [cfs, setCfs] = useState(6);
  const [tug, setTug] = useState(15.5);
  const [chairStand, setChairStand] = useState(8);
  const [gaitSpeed, setGaitSpeed] = useState(0.72);
  const [tandemHold, setTandemHold] = useState(4);

  /* comorbidity, drugs, symptoms, precipitants and independent falls factors */
  const [cci, setCci] = useState(() => Object.fromEntries(CCI_ITEMS.map((i) => [i.key, i.def])));
  const [drugs, setDrugs] = useState(() => Object.fromEntries(DRUGS.map((d) => [d.id, d.def])));
  const [symptoms, setSymptoms] = useState(() => Object.fromEntries(SYMPTOMS.map((s) => [s.key, s.def])));
  const [precipitants, setPrecipitants] = useState(() => Object.fromEntries(PRECIPITANTS.map((p) => [p.key, p.def])));
  const [fallsFlags, setFallsFlags] = useState(() => Object.fromEntries(FALLS_INDEPENDENT.map((f) => [f.key, f.def])));

  /* 4AT items */
  const [alertness, setAlertness] = useState('normal');
  const [amt4Errors, setAmt4Errors] = useState(1);
  const [attentionErrors, setAttentionErrors] = useState(1);
  const [acuteChange, setAcuteChange] = useState('yes');
  const [untestable, setUntestable] = useState(false);
  const [wardPrevalence, setWardPrevalence] = useState(18);

  /* opioid */
  const [opioidAgent, setOpioidAgent] = useState('morphine');
  const [opioidDose, setOpioidDose] = useState(60);

  const toggleIn = (setter) => (key) => setter((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleCci = (key) => setCci((prev) => {
    const item = CCI_ITEMS.find((i) => i.key === key);
    const next = { ...prev, [key]: !prev[key] };
    const partner = item?.partner;
    return next[key] && partner ? { ...next, [partner]: false } : next;
  });
  const toggleDrug = toggleIn(setDrugs);
  const toggleSymptom = toggleIn(setSymptoms);
  const togglePrecipitant = toggleIn(setPrecipitants);
  const toggleFallsFlag = toggleIn(setFallsFlags);

  /* ------------------------------------------------------- derived basics */

  const bmi = height > 0 ? weight / ((height / 100) ** 2) : 0;

  /* ------------------------------------------------- Charlson comorbidity */

  const charlson = useMemo(() => {
    const present = CCI_ITEMS.filter((i) => cci[i.key]);
    const raw = present.reduce((a, i) => a + i.weight, 0);
    /* Charlson 1994: +1 point per decade of age above 40. floor((age-40)/10)
       gives 0 at 40-49, 1 at 50-59, 2 at 60-69, 3 at 70-79, 4 at 80-89. */
    const agePoints = Math.max(0, Math.floor((age - 40) / 10));
    const adjusted = raw + agePoints;
    const oneYearRow = CCI_ONE_YEAR[Math.min(raw, CCI_ONE_YEAR.length - 1)];
    const tenYearRow = CCI_TEN_YEAR[Math.min(adjusted, CCI_TEN_YEAR.length - 1)];
    const ageShare = adjusted > 0 ? (agePoints / adjusted) * 100 : 0;
    return { present, raw, agePoints, adjusted, oneYearRow, tenYearRow, ageShare };
  }, [cci, age]);

  /* --------------------------------------------------------- frailty scale */

  const frailty = useMemo(() => {
    const level = CFS_LEVELS[Math.min(CFS_STEPS.length - 1, Math.max(0, CFS_STEPS.indexOf(cfs)))];
    const inValidatedRange = age >= 65;
    const tone = level.n >= 8 ? 'crit' : level.n >= 6 ? 'warn' : level.n >= 4 ? 'info' : 'ok';
    return { level, inValidatedRange, tone };
  }, [cfs, age]);

  /* -------------------------------------------------------------- 4AT */

  const at4 = useMemo(() => {
    const alertRow = AT4_ALERTNESS.find((a) => a.v === alertness) ?? AT4_ALERTNESS[0];
    const amtRow = AT4_AMT4.find((a) => a.v === amt4Errors) ?? AT4_AMT4[0];
    const attRow = AT4_ATTENTION.find((a) => a.v === attentionErrors) ?? AT4_ATTENTION[0];
    const acuteRow = AT4_ACUTE.find((a) => a.v === acuteChange) ?? AT4_ACUTE[0];
    /* The AMT4 and Attention items require a communicative patient. If the
       patient cannot communicate or is intubated they are UNSCORABLE — not
       zero. The total is then computed from the two items that remain and is
       labelled as partial, because it is no longer the validated total. */
    const items = [
      { key: 'alertness', item: 'Alertness', max: 4, score: alertRow.score, anchor: alertRow.label, testable: true },
      { key: 'amt4', item: 'AMT4 — age, date of birth, place, current year', max: 4, score: untestable ? 0 : amtRow.score, anchor: untestable ? 'UNTESTABLE — not zero' : amtRow.label, testable: !untestable },
      { key: 'attention', item: 'Attention — months of the year backwards from December', max: 2, score: untestable ? 0 : attRow.score, anchor: untestable ? 'UNTESTABLE — not zero' : attRow.label, testable: !untestable },
      { key: 'acute', item: 'Acute change or fluctuating course (past 2 weeks)', max: 4, score: acuteRow.score, anchor: acuteRow.label, testable: true },
    ];
    const scorableMax = items.reduce((a, i) => a + (i.testable ? i.max : 0), 0);
    const publishedMax = items.reduce((a, i) => a + i.max, 0);
    const total = items.reduce((a, i) => a + i.score, 0);
    const band = total >= 4
      ? { label: 'Delirium or severe cognitive impairment likely', tone: 'crit', action: 'Full delirium assessment now (CAM or DRS-R98), a precipitant workup from the checklist below, and a documented review within 24 hours.' }
      : total >= 1
        ? { label: 'Possible delirium or cognitive impairment', tone: 'warn', action: 'A full cognitive and delirium assessment is warranted. A score of 1-3 is not "normal" — it is an instruction to assess properly.' }
        : { label: 'Delirium or severe cognitive impairment unlikely', tone: 'ok', action: 'A score of 0 does NOT exclude delirium. Repeat the assessment if the clinical picture changes, and screen at least daily in an at-risk inpatient.' };

    /* Post-test probability at the prevalence the reader supplies. The
       prevalence is a user assumption, not a measured ward prevalence. */
    const p = Math.min(0.99, Math.max(0.01, wardPrevalence / 100));
    const truePos = AT4_SENS * p;
    const falsePos = (1 - AT4_SPEC) * (1 - p);
    const trueNeg = AT4_SPEC * (1 - p);
    const falseNeg = (1 - AT4_SENS) * p;
    const ppv = truePos + falsePos > 0 ? (truePos / (truePos + falsePos)) * 100 : 0;
    const npv = trueNeg + falseNeg > 0 ? (trueNeg / (trueNeg + falseNeg)) * 100 : 0;

    const identified = PRECIPITANTS.filter((x) => precipitants[x.key]);
    return {
      items,
      total,
      publishedMax,
      scorableMax,
      band,
      ppv,
      npv,
      prevalence: p * 100,
      identified,
      precipitantShare: PRECIPITANTS.length > 0 ? identified.length / PRECIPITANTS.length : 0,
      cognitiveItems: (untestable ? 0 : amtRow.score) + (untestable ? 0 : attRow.score),
      untestable,
    };
  }, [alertness, amt4Errors, attentionErrors, acuteChange, untestable, wardPrevalence, precipitants]);

  /* -------------------------------------------------- cascade rule engine */

  const cascade = useMemo(() => {
    const on = DRUGS.filter((d) => drugs[d.id]);
    const hasTag = (tags) => on.some((d) => d.tags.some((t) => tags.includes(t)));
    const namesWith = (tags) => on.filter((d) => d.tags.some((t) => tags.includes(t))).map((d) => d.name);
    const rows = CASCADES.reduce((acc, rule) => {
      const trigger = hasTag(rule.triggerAny);
      if (!trigger) return acc;
      const symptom = Boolean(symptoms[rule.symptom]);
      const pacemakerRule = Boolean(rule.procedure);
      const added = pacemakerRule ? Boolean(symptoms.pacemaker) : hasTag(rule.addedAny);
      const addedNames = pacemakerRule
        ? (symptoms.pacemaker ? ['permanent pacemaker'] : [])
        : namesWith(rule.addedAny);
      const verdict = cascadeVerdict(rule, symptom, added);
      return [...acc, {
        key: rule.id,
        status: verdict.status,
        tone: verdict.tone,
        triggerNames: namesWith(rule.triggerAny).join(', ') || '—',
        symptomText: symptom ? rule.symptomText : `${rule.symptomText} (not recorded)`,
        addedText: addedNames.length > 0 ? addedNames.join(', ') : rule.addedText,
        addedPresent: added,
        mechanism: rule.mechanism,
        action: rule.action,
        chain: rule.chain,
      }];
    }, []);
    const active = rows.filter((r) => r.tone === 'crit').length;
    const open = rows.filter((r) => r.tone === 'warn').length;
    return { rows, on, active, open, drugCount: on.length };
  }, [drugs, symptoms]);

  /* ------------------------------------------------- anticholinergic burden */

  const acb = useMemo(() => {
    const contributors = DRUGS.filter((d) => drugs[d.id] && d.acb > 0);
    const score = contributors.reduce((a, d) => a + d.acb, 0);
    const selectableAcbs = DRUGS.filter((d) => d.acb > 0);
    const band = score >= 3
      ? { label: 'ACB ≥ 3 — threshold associated with increased cognitive risk', tone: 'crit' }
      : score >= 1
        ? { label: 'ACB 1-2 — below the published risk threshold, but a floor', tone: 'warn' }
        : { label: 'ACB 0 among the score-3 agents on this list', tone: 'ok' };
    return { contributors, score, band, selectableCount: selectableAcbs.length };
  }, [drugs]);

  /* ------------------------------------------------------- Beers 2023 flags */

  const beers = useMemo(() => {
    const flags = {
      benzo: cascade.on.some((d) => d.tags.includes('benzo')),
      slidingInsulin: cascade.on.some((d) => d.tags.includes('slidingInsulin')),
      nsaid: cascade.on.some((d) => d.tags.includes('nsaid')) && (cci.chf || cci.renalMod || cascade.on.some((d) => d.tags.includes('antiplatelet') || d.tags.includes('corticosteroid'))),
      ppi: cascade.on.some((d) => d.tags.includes('ppi')),
      digoxin: cascade.on.some((d) => d.tags.includes('digoxin')),
      antipsychotic: cascade.on.some((d) => d.tags.includes('antipsychotic')) && cci.dementia,
      alpha1: cascade.on.some((d) => d.tags.includes('alpha1')),
      anticholinergic: acb.score >= 3,
    };
    const rows = BEERS_ITEMS.map((b) => ({
      key: b.key,
      item: b.item,
      why: b.why,
      flagged: flags[b.key] ? 'FLAGGED in this list' : 'not flagged',
    }));
    return { rows, flags, count: rows.filter((r) => r.flagged.startsWith('FLAGGED')).length };
  }, [cascade.on, cci, acb.score]);

  /* --------------------------------------- functional measures and falls */

  const falls = useMemo(() => {
    const chairBand = CHAIR_STAND_NORMS.find((b) => age >= Number(b.key) && age <= Number(b.key) + 4);
    const chairNorm = chairBand ? (sex === 'male' ? chairBand.men : chairBand.women) : null;
    const chairBelowNorm = chairNorm !== null && chairStand < chairNorm;

    const sbpFall = supineSbp - standSbp;
    const dbpFall = supineDbp - standDbp;
    const ohSystolic = sbpFall >= 20;
    const ohDiastolic = dbpFall >= 10;
    const orthostatic = ohSystolic || ohDiastolic;

    const tugHigh = tug >= 12;
    const tugInstitutional = tug >= 13.5;
    const tandemFail = tandemHold < 10;
    const gaitImpaired = gaitSpeed < 0.8;
    const gaitRisk = gaitSpeed < 1.0;
    const lowBmi = bmi < 20;
    /* A PROXY for low muscle function, not a sarcopenia diagnosis: EWGSOP2
       requires grip strength or DXA appendicular muscle mass, neither of which
       this page collects. */
    const lowMuscleFunction = chairBelowNorm && gaitImpaired;
    const polypharmacy = cascade.drugCount >= 4;
    const psychoactive = cascade.on.some((d) => d.tags.includes('benzo') || d.tags.includes('zdrug') || d.tags.includes('antipsychotic') || d.tags.includes('antidepressant') || d.tags.includes('opioid'));
    const anticholinergicLoad = acb.score >= 3;
    const cognitiveImpairment = cci.dementia || cci.cva;

    const factors = [
      { key: 'previousFall', factor: 'Previous fall', value: fallsFlags.previousFall, derived: false, note: 'The single strongest predictor of the next fall' },
      { key: 'gaitBalance', factor: 'Gait and balance impairment', value: tugHigh || tandemFail, derived: true, note: `TUG ${f1(tug)} s (≥ 12 s = high risk) · tandem hold ${f1(tandemHold)} s (< 10 s = impaired)` },
      { key: 'visual', factor: 'Visual impairment', value: fallsFlags.visual, derived: false, note: 'Including uncorrected refraction and multifocal lenses on stairs' },
      { key: 'cognitive', factor: 'Cognitive impairment or dementia', value: cognitiveImpairment, derived: true, note: `From the Charlson record: ${cci.dementia ? 'dementia' : ''}${cci.dementia && cci.cva ? ' and ' : ''}${cci.cva ? 'cerebrovascular disease' : ''}${!cci.dementia && !cci.cva ? 'neither recorded' : ''}` },
      { key: 'incontinence', factor: 'Urinary incontinence or nocturia', value: fallsFlags.incontinence, derived: false, note: 'Urgency causes rushing to the toilet, usually at night' },
      { key: 'polypharmacy', factor: 'Polypharmacy — four or more drugs', value: polypharmacy, derived: true, note: `${cascade.drugCount} drug(s) on the list above` },
      { key: 'psychoactive', factor: 'Psychoactive drug use', value: psychoactive, derived: true, note: 'Benzodiazepines, Z-drugs, antipsychotics, antidepressants, opioids' },
      { key: 'acb', factor: 'Anticholinergic burden ≥ 3', value: anticholinergicLoad, derived: true, note: `ACB floor ${acb.score}` },
      { key: 'footwear', factor: 'Foot problems or unsafe footwear', value: fallsFlags.footwear, derived: false, note: 'Podiatry input is one of the cheaper interventions in the bundle' },
      { key: 'environment', factor: 'Environmental hazards', value: fallsFlags.environment, derived: false, note: 'Loose rugs, absent grab rails, poor lighting, stairs' },
      { key: 'postural', factor: 'Postural (orthostatic) hypotension', value: orthostatic, derived: true, note: `Systolic fall ${sbpFall} mmHg, diastolic fall ${dbpFall} mmHg within 3 min` },
      { key: 'sarcopenia', factor: 'Low body mass index', value: lowBmi, derived: true, note: `BMI ${f1(bmi)} kg/m² (below 20 counts)` },
      { key: 'muscleFunction', factor: 'Low muscle function (PROXY, not sarcopenia)', value: lowMuscleFunction, derived: true, note: `Chair stand ${chairStand} reps vs lower limit ${chairNorm === null ? 'not published for this age' : chairNorm} · gait speed ${f2(gaitSpeed)} m/s. Grip strength and DXA are not entered here.` },
      { key: 'depression', factor: 'Depression', value: fallsFlags.depression, derived: false, note: 'Also a marker of reduced activity and of reduced motivation to mobilise' },
      { key: 'vitaminD', factor: 'Vitamin D deficiency or insufficiency', value: fallsFlags.vitaminD, derived: false, note: 'Repletion is one of the few interventions with falls-specific evidence where deficient' },
    ];
    const count = factors.filter((f) => f.value).length;
    return {
      chairBand, chairNorm, chairBelowNorm, sbpFall, dbpFall, ohSystolic, ohDiastolic, orthostatic,
      tugHigh, tugInstitutional, tandemFail, gaitImpaired, gaitRisk, lowBmi, lowMuscleFunction,
      polypharmacy, psychoactive, anticholinergicLoad, cognitiveImpairment, factors, count,
      share: factors.length > 0 ? count / factors.length : 0,
    };
  }, [age, sex, chairStand, supineSbp, supineDbp, standSbp, standDbp, tug, tandemHold, gaitSpeed, bmi, cascade.drugCount, cascade.on, acb.score, cci.dementia, cci.cva, fallsFlags]);

  /* ------------------------------------------------------- opioid conversion */

  const opioid = useMemo(() => {
    const selected = OPIOIDS.find((o) => o.id === opioidAgent) ?? OPIOIDS[0];
    const isMethadone = selected.id === 'methadone';
    const dose = Math.max(0, Number(opioidDose) || 0);
    /* Guard: the methadone factor is 0 by design so a division can never run. */
    const ome = !isMethadone && selected.omePerUnit > 0 ? dose * selected.omePerUnit : 0;
    const conversions = OPIOIDS.filter((o) => o.id !== 'methadone').map((o) => {
      const equivalent = o.omePerUnit > 0 ? ome / o.omePerUnit : 0;
      const overCeiling = o.maxPractical !== null && equivalent > o.maxPractical;
      const patch = o.id === 'fentanyl'
        ? FENTANYL_STRENGTHS.reduce((best, s) => (Math.abs(s - equivalent) < Math.abs(best - equivalent) ? s : best), FENTANYL_STRENGTHS[0])
        : null;
      return {
        key: o.id,
        name: o.name,
        unit: o.unit,
        omePerUnit: o.omePerUnit,
        equivalent,
        overCeiling,
        patch,
        note: o.note,
        isCurrent: o.id === selected.id,
      };
    });
    const breakthrough = ome / 6;
    const reduced25 = ome * 0.75;
    const reduced50 = ome * 0.50;
    const methadoneBand = METHADONE_BANDS.find((b) => {
      if (b.key === 'b1') return ome < 20;
      if (b.key === 'b2') return ome >= 20 && ome < 60;
      if (b.key === 'b3') return ome >= 60 && ome < 200;
      if (b.key === 'b4') return ome >= 200 && ome < 600;
      return ome >= 600;
    }) ?? METHADONE_BANDS[0];
    /* Schneider 2005 pooled placebo-controlled mortality, atypical
       antipsychotics in dementia, median duration about 10 weeks. */
    const excessPer100 = ANTIPSYCHOTIC_MORTALITY.treated - ANTIPSYCHOTIC_MORTALITY.placebo;
    const nnh = excessPer100 > 0 ? Math.round(100 / excessPer100) : null;
    return { selected, dose, ome, conversions, breakthrough, reduced25, reduced50, isMethadone, methadoneBand, excessPer100, nnh, renalImpaired: cci.renalMod };
  }, [opioidAgent, opioidDose, cci.renalMod]);

  return (
    <PageShell
      kicker="Module 02 · Geriatrics & Palliative Care"
      title="Geriatrics — frailty, delirium, polypharmacy and the end of life"
      doctorLead="Six decision problems worked end to end on one synthetic patient: comorbidity burden by the complete Charlson index in both its raw and age-adjusted specifications, frailty on the Rockwood Clinical Frailty Scale, delirium by the 4AT with its precipitants, an explicit prescribing-cascade rule engine plus an anticholinergic burden floor, falls risk separated from fracture risk, and oral-opioid conversion with the methadone exception rendered as a refusal."
      patientLead="This page works out six things a geriatrician thinks about: how much illness someone is carrying, how strong or fragile they have become, whether sudden confusion is delirium and what is causing it, whether their medicines are causing the very problems they are being treated for, whether they are likely to fall, and how strong painkillers are compared with each other. Every number is shown with the working."
      guidance="Frailty is a physiological state, not a verdict, and it can improve with the right exercise, nutrition and medicine review. Move the sliders to see how each answer changes. Nothing here starts or stops a medicine: an opioid conversion in particular must never be acted on without a prescriber, and a frailty or comorbidity score must never be used on its own to decide whether someone gets treatment."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Charlson raw + age-adjusted</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">Clinical Frailty Scale</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">4AT</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">cascades · ACB · Beers</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">falls vs fracture</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">equianalgesia</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Charlson Comorbidity Index"
          value={`${charlson.raw} / ${charlson.adjusted}`}
          unit="raw / age-adjusted"
          ci={`1-yr mortality (1987 cohort) ${charlson.oneYearRow.rate} %`}
          doctorNote={`Age contributes ${charlson.agePoints} of ${charlson.adjusted} points (${f0(charlson.ageShare)} %). Two specifications, two different questions — see the disagreement card.`}
          patientNote={`You are carrying ${charlson.raw === 1 ? 'one' : charlson.raw} long-term health condition${charlson.raw === 1 ? '' : 's'} that we weigh when planning your care`}
          tone={charlson.raw >= 5 ? 'crit' : charlson.raw >= 2 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Clinical Frailty Scale"
          value={frailty.level.n}
          unit={`of 9 · ${frailty.level.name}`}
          ci={frailty.inValidatedRange ? 'within the validated age range (65+)' : 'OUTSIDE the validated range — this patient is under 65'}
          doctorNote="A judgement about accumulated deficit, not a diagnosis. Frailty is a modifiable physiological state; a CFS of 6 today is not a permanent classification."
          patientNote="This describes how much help you need day to day right now — it is not a label, and it can improve"
          tone={frailty.tone}
        />
        <StatCard
          label="4AT delirium score"
          value={at4.total}
          unit={at4.untestable ? `of ${at4.scorableMax} scorable — PARTIAL` : `of ${at4.publishedMax}`}
          ci={`Bellelli 2014 at ≥ 4: sens ${f1(AT4_SENS * 100)} %, spec ${f1(AT4_SPEC * 100)} %`}
          doctorNote={at4.band.label}
          patientNote={at4.total >= 4 ? 'These results suggest sudden confusion that needs looking into today' : at4.total >= 1 ? 'These results need a proper assessment, not a repeat in a few days' : 'Nothing here suggests sudden confusion, but it can change quickly'}
          tone={at4.band.tone}
        />
        <StatCard
          label="Anticholinergic burden"
          value={acb.score}
          unit="ACB floor"
          ci={`${acb.contributors.length} definite (score-3) agent${acb.contributors.length === 1 ? '' : 's'} on the list`}
          doctorNote="A FLOOR, not an exact ACB: the published 1- and 2-point tiers are not transcribed into this build. Risk association begins at a cumulative score of 3 or more."
          patientNote="Some of these medicines can cloud thinking, dry the mouth and slow the gut — there is often a safer alternative"
          tone={acb.score >= 3 ? 'crit' : acb.score >= 1 ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one synthetic patient, six decisions"
        subtitle="Everything below is driven by this record. Domain-specific controls (the 4AT items, the drug list, the functional tests' interpretation, the opioid dose) live inside the card that uses them."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className={SUBHEAD}>Demographics, body size, postural blood pressure</div>
            <Slider label="Age" unit="y" value={age} min={18} max={100} onChange={setAge} />
            <Segmented
              label="Sex recorded at birth (used only for the chair-stand norms)"
              value={sex}
              onChange={setSex}
              options={[{ v: 'female', label: 'Female' }, { v: 'male', label: 'Male' }]}
            />
            <Slider label="Weight" unit="kg" value={weight} min={35} max={150} onChange={setWeight} />
            <Slider label="Height" unit="cm" value={height} min={140} max={200} onChange={setHeight} />
            <div className="border-t border-slate-700/60 pt-2 text-[10px] leading-relaxed text-slate-500">
              Measure lying down, then again at one and at three minutes standing.
            </div>
            <Slider label="Supine systolic BP" unit="mmHg" value={supineSbp} min={70} max={220} onChange={setSupineSbp} />
            <Slider label="Supine diastolic BP" unit="mmHg" value={supineDbp} min={40} max={130} onChange={setSupineDbp} />
            <Slider label="Standing systolic BP at 3 min" unit="mmHg" value={standSbp} min={50} max={220} onChange={setStandSbp} />
            <Slider label="Standing diastolic BP at 3 min" unit="mmHg" value={standDbp} min={30} max={130} onChange={setStandDbp} />
          </div>
          <div className="space-y-3">
            <div className={SUBHEAD}>Function and frailty — measured, not guessed</div>
            <Stepper
              label="Clinical Frailty Scale (Rockwood)"
              values={CFS_STEPS}
              value={cfs}
              onChange={setCfs}
              hint={`1 = Very Fit … 9 = Terminally Ill. Currently ${frailty.level.n} · ${frailty.level.name}. Validated in community-dwelling adults aged 65 and over.`}
            />
            <Slider label="Timed Up and Go" unit="s" value={tug} min={3} max={40} step={0.5} onChange={setTug} />
            <Slider label="30-second chair stand" unit="reps" value={chairStand} min={0} max={30} onChange={setChairStand} />
            <Slider label="Gait speed" unit="m/s" value={gaitSpeed} min={0.1} max={2} step={0.01} onChange={setGaitSpeed} />
            <Slider label="Four Stage Balance Test — tandem hold" unit="s" value={tandemHold} min={0} max={30} step={0.5} onChange={setTandemHold} />
            <div className={MONO_BOX}>
              <div>BMI = {weight} ÷ ({height}/100)² = {f1(bmi)} kg/m²</div>
              <div>TUG {f1(tug)} s → {falls.tugHigh ? '≥ 12 s, high risk of falling' : 'below 12 s'}{falls.tugInstitutional ? '; ≥ 13.5 s, threshold used for institutionalisation risk' : ''}</div>
              <div>gait speed {f2(gaitSpeed)} m/s → {falls.gaitImpaired ? 'below 0.8, impaired mobility' : falls.gaitRisk ? '0.8-1.0, increased risk' : 'above 1.0'}</div>
              <div>tandem hold {f1(tandemHold)} s → {falls.tandemFail ? 'cannot hold 10 s, impaired balance' : '≥ 10 s, normal'}</div>
              <div>chair stand {chairStand} reps vs lower limit {falls.chairNorm === null ? 'n/a (age outside the published norms)' : falls.chairNorm} → {falls.chairBelowNorm ? 'BELOW the lower limit' : 'at or above the lower limit'}</div>
            </div>
          </div>
          <div className="space-y-2">
            <div className={SUBHEAD}>Charlson comorbidities — each item with its published weight</div>
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {CCI_ITEMS.map((item) => (
                <Toggle
                  key={item.key}
                  label={`${item.label} · ${item.weight}`}
                  hint={item.hint ?? (item.partner ? 'mutually exclusive with its counterpart above or below — selecting one clears the other' : undefined)}
                  value={Boolean(cci[item.key])}
                  onChange={() => toggleCci(item.key)}
                />
              ))}
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">
              In the original specification diabetes, liver disease and solid tumour are each scored once, at the higher
              weight if the severe form is present. The toggles enforce that: switching on the severe item switches off
              the mild one, so the same organ cannot contribute twice.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Charlson Comorbidity Index — the same patient, two different numbers"
        subtitle={`Raw score ${charlson.raw} · age adjustment +${charlson.agePoints} · age-adjusted score ${charlson.adjusted}`}
        right={<StatusBadge level={charlson.raw >= 5 ? 'crit' : charlson.raw >= 2 ? 'warn' : 'ok'} doctor={`CCI ${charlson.raw} raw / ${charlson.adjusted} age-adjusted`} patient={`${charlson.raw === 1 ? 'One' : charlson.raw} long-term condition${charlson.raw === 1 ? '' : 's'} counted`} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className={MONO_BOX}>
              <div className="mb-2 text-slate-500">Summation, long-hand — Charlson 1987 weights:</div>
              {charlson.present.length === 0 ? <div>no weighted comorbidity recorded → raw score 0</div> : null}
              {charlson.present.map((item, i) => (
                <div key={item.key}>
                  {i === 0 ? '  ' : '+ '} {item.label.padEnd(38, ' ')} {item.weight}
                </div>
              ))}
              <div className="mt-1 border-t border-slate-700/60 pt-1">
                = raw CCI {charlson.present.reduce((a, i) => a + i.weight, 0)}
              </div>
              <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-500">
                Age adjustment (Charlson 1994): +1 per decade above 40
              </div>
              <div>+ age {age} → decade floor(({age} − 40) ÷ 10) = {charlson.agePoints}</div>
              <div className="mt-1 border-t border-slate-700/60 pt-1">
                = age-adjusted CCI {charlson.raw} + {charlson.agePoints} = {charlson.adjusted}
              </div>
            </div>
            <DataTable
              caption="One-year mortality by RAW Charlson score — Charlson 1987, n = 559 medical inpatients (cohort averages, not predictions)"
              columns={[
                { key: 'band', label: 'Score', align: 'right' },
                { key: 'rate', label: '1-yr mortality', align: 'right' },
                { key: 'note', label: 'Provenance of the cell' },
              ]}
              rows={CCI_ONE_YEAR.map((r) => ({ key: `y${r.band}`, band: r.band, rate: `${r.rate} %`, note: r.note }))}
            />
            <Bar
              value={Math.min(charlson.oneYearRow.rate / 100, 1)}
              tone={charlson.oneYearRow.rate >= 85 ? 'crit' : charlson.oneYearRow.rate >= 26 ? 'warn' : 'ok'}
              label={`This patient: raw score ${charlson.raw} → ${charlson.oneYearRow.rate} % one-year mortality in the 1987 cohort`}
            />
          </div>
          <div className="space-y-3">
            <DataTable
              caption="Ten-year survival by AGE-ADJUSTED score band — Charlson 1994 (cohort averages; the ≥ 5 band is pooled and the published table stops there)"
              columns={[
                { key: 'band', label: 'Age-adjusted score', align: 'right' },
                { key: 'surv', label: '10-yr survival', align: 'right' },
                { key: 'this', label: '' },
              ]}
              rows={CCI_TEN_YEAR.map((r, i) => ({
                key: `t${i}`,
                band: r.band,
                surv: `${r.surv} %`,
                this: Math.min(charlson.adjusted, CCI_TEN_YEAR.length - 1) === i ? '← this patient' : '',
              }))}
            />
            <div className={RULE_BOX}>
              <span className="font-medium text-amber-200">Why these percentages must not be quoted at a bedside.</span>{' '}
              The one-year mortality figures come from a single-centre 1987 series of 559 medical inpatients at one New
              York hospital, in an era before modern heart-failure therapy, before statins and modern antiplatelet
              treatment, before direct oral anticoagulants, before renal replacement therapy was widely offered to
              octogenarians, and before current cancer care. They are dramatically higher than anything reproduced in
              contemporary populations. The index has been reproduced only loosely since, and its absolute rates should
              be treated as historical. Its value is ordinal — it ranks patients — not absolute.
            </div>
            {isDoctor ? (
              <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
                <span className="font-medium text-slate-200">Re-specifications not implemented here, each of which
                gives a different number for this same record:</span> the Deyo 1987 and D'Amico 1991 ICD-9-CM
                adaptations (which collapse some items and cannot separate mild from severe liver disease reliably);
                the Quan 2005 ICD-10 and Quan 2011 re-weighted versions (which drop several items, including peptic
                ulcer disease, because their prognostic contribution had disappeared in modern coding); and the combined
                Charlson-Elixhauser score using the van Walraven 2009 weights, which starts from a 30-item comorbidity
                set rather than a 19-item one. None is a better or worse "true" Charlson — they are different
                instruments that share a name.
              </div>
            ) : (
              <p className={PROSE}>
                There is more than one version of this score, and different hospitals use different versions. That is
                why the number on this page is a starting point for a conversation, not an answer about you.
              </p>
            )}
          </div>
        </div>

        <div className="mt-2 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-4">
            <div className={SUBHEAD}>Raw score — {charlson.raw}</div>
            <div className="mt-1 text-lg font-semibold text-slate-100">"How much disease is this person carrying?"</div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Age-free by construction. It compares this patient against a mixed-age reference cohort and answers a
              question about comorbidity alone. It is the version used when the clinical question is "is this person
              sicker than expected for their age?".
            </p>
          </div>
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
            <div className={SUBHEAD}>Age-adjusted score — {charlson.adjusted}</div>
            <div className="mt-1 text-lg font-semibold text-slate-100">"What is the combined burden of age and disease?"</div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              A different question with a different answer. Age contributes {charlson.agePoints} of {charlson.adjusted}{' '}
              points ({f0(charlson.ageShare)} % of the total) here, and it contributes the same amount to every patient
              of the same age regardless of how well or unwell they are.
            </p>
          </div>
        </div>
        <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
          <span className="font-medium text-rose-200">The disagreement, and its consequence.</span> These two numbers
          are not two estimates of the same quantity and must not be averaged. In an 82-year-old the age term alone
          adds 4 points — enough to move a patient with modest comorbidity across the top band of the ten-year table on
          its own. That is exactly why an age-adjusted index discriminates poorly inside an already-elderly population:
          it will classify almost every patient over 80 as high risk, because the dominant weight is a variable that
          does not vary between them. A score that ranks everyone the same way ranks no one. If the clinical question
          is "which of these 85-year-olds is most likely to do badly?", the age-adjusted index has thrown away most of
          its own discrimination, and a frailty measure or a functional measure carries more information per point.
          The published tables above also stop at their top band: an age-adjusted score of {charlson.adjusted} is far
          beyond the ≥ 5 row, so the {charlson.tenYearRow.surv} % ten-year survival figure shown for this patient is a
          pooled cohort average from a band this patient exceeds, not a rate derived from patients like this one.
        </div>
      </SectionCard>
{/*@@REST@@*/}
    </PageShell>
  );
}

