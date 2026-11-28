/**
 * Neurology module (`/modules/neurology`) — acute and general neurology, built
 * on the CardiologyModule.jsx exemplar: same atoms, same dual lens, same habit
 * of showing the arithmetic instead of asserting a number.
 *
 * Four separate acute-neurology scenarios share one synthetic demographics
 * block (age, weight, the last-known-well clock, pre-stroke function). They are
 * NOT one patient: an acute ischaemic stroke, an intracerebral haemorrhage, a
 * status epilepticus and a new headache are four different presentations. The
 * demographics are shared because every instrument here needs an age, most need
 * a weight, and sharing them makes it visible which rules are driven by age
 * rather than by the pathology in front of you.
 *
 * ---------------------------------------------------------------------------
 * WHAT IS ACTUALLY COMPUTED, AND THE PUBLISHED SOURCE OF EVERY COEFFICIENT
 * ---------------------------------------------------------------------------
 * 1. NIH Stroke Scale, complete. All 11 items / 15 scored sub-items, 0 to 42,
 *    each scored from its own published descriptor list and then summed.
 *    Item structure and wording: Brott T et al., Stroke 1989;20:864-870, as
 *    standardised for the NINDS rt-PA trial (Lyden P et al., Stroke
 *    1994;25:2220-2226, the interobserver reliability study). The severity
 *    bands (0 / 1-4 / 5-15 / 16-20 / 21-42) are the conventional descriptive
 *    bands from NINDS-era reporting and Adams HP et al., Stroke
 *    1999;30:2126-2130. They are heuristic, they are NOT part of the validated
 *    instrument, and this page says so wherever it prints one. PRISMS (Khatri P
 *    et al., JAMA 2018;319:1304-1314) supplies the minor-stroke point:
 *    alteplase gave no benefit in non-disabling stroke with NIHSS 0-5 and
 *    caused more symptomatic intracranial haemorrhage.
 * 2. ASPECTS. The 10-region Alberta Stroke Program Early CT Score: 10 minus 1
 *    per region showing early ischaemic change. Regions and the two-level read
 *    (ganglionic: caudate, lentiform, internal capsule, insular ribbon, M1-M3;
 *    supraganglionic: M4-M6) from Barber PA et al., Lancet 2000;355:751-752
 *    and Pexman JHW et al., AJNR 2001;22:1534-1542, which also reports only
 *    moderate inter-rater agreement. The ASPECTS >= 6 threshold was the imaging
 *    inclusion criterion in the 2015 thrombectomy trials (ESCAPE, EXTEND-IA,
 *    SWIFT PRIME used >= 6; REVASCAT used >= 7). SELECT2 (Sarraj A et al., NEJM
 *    2023;388:1057), ANGEL-ASPECT (Huo X et al., NEJM 2023;388:996) and TENSION
 *    (Fischer U et al., Lancet 2023;401:1511) then showed benefit in large-core
 *    patients with ASPECTS 3-5, so >= 6 is no longer an absolute exclusion.
 * 3. Intravenous thrombolysis windows and doses. 0-3 h: NINDS, NEJM
 *    1995;333:1581-1587, alteplase 0.9 mg/kg to a 90 mg maximum, 10 % as a
 *    1-minute bolus and the rest over 60 minutes. 3-4.5 h: ECASS III, Hacke W
 *    et al., NEJM 2008;359:1317-1329, which added exactly four exclusions on
 *    top of the 3-hour list: age over 80, any oral anticoagulant regardless of
 *    INR, NIHSS over 25, and a history of BOTH diabetes and prior stroke.
 *    Tenecteplase 0.25 mg/kg to a 25 mg maximum single bolus: EXTEND-IA TNK,
 *    Campbell BCV et al., NEJM 2018;378:1573-1582, and the AcT trial, Lancet
 *    2022;400:781-791 (non-inferiority); the 0.40 mg/kg dose tested in NOR-TEST
 *    showed no advantage. Door-to-needle <= 60 min (<= 45 min as the stroke
 *    centre benchmark) and glucose-before-bolus: Powers WJ et al., Stroke
 *    2019;50:e344-e418 (2019 AHA/ASA acute ischaemic stroke guideline update).
 *    Deliberately NOT computed: the late-window and wake-up thrombolysis
 *    trials (WAKE-UP, Thomalla G et al., NEJM 2018;379:611-622, DWI-FLAIR
 *    mismatch; EXTEND, Campbell BCV et al., NEJM 2019;380:1929-1940, perfusion
 *    mismatch to 9 h). Both are guideline-endorsed in selected patients and
 *    both need an MRI sequence or a perfusion map that a single clock value
 *    cannot stand in for, so this page names them rather than guessing at them.
 * 4. Mechanical thrombectomy, evaluated twice against two published protocols.
 *    DAWN: Nogueira RG et al., NEJM 2018;378:611-624, n = 206, 6-24 h from
 *    last-known-well, pre-stroke mRS 0-1, ICA or M1 occlusion, and a
 *    clinical-core mismatch expressed as three age/NIHSS/core tiers:
 *    age >= 80 with NIHSS >= 10 and core < 21 mL; age < 80 with NIHSS >= 10 and
 *    core < 31 mL; age < 80 with NIHSS >= 20 and core < 51 mL.
 *    DEFUSE-3: Albers GW et al., NEJM 2018;378:708-718, n = 182, 6-16 h,
 *    pre-stroke mRS 0-2, NIHSS >= 6, core < 70 mL, mismatch ratio
 *    (hypoperfused volume / core) >= 1.8 and mismatch volume >= 15 mL on CTP or
 *    MRI perfusion. Outcome rates transcribed from those two papers and from
 *    the HERMES pooled analysis of the five early-window trials (Saver JL et
 *    al., Lancet 2016;387:2213-2224, n = 1287). Every one of those percentages
 *    is a cohort average from a selected trial population, and the NNTs here
 *    are computed from them with 100 / absolute difference in percentage points.
 * 5. ICH score: Hemphill JC 3rd et al., Stroke 2001;32:891-897, derivation
 *    cohort n = 629, all 30-day mortality rates transcribed from its table
 *    (0 = 0 %, 1 = 13 %, 2 = 26 %, 3 = 72 %, 4 = 97 %, 5 = 100 %). Volume by
 *    ABC/2: Kothari RU et al., Stroke 1996;27:625-628. The self-fulfilling
 *    prognostication point: Becker KJ et al., Stroke 2006;37:409-412, and the
 *    2022 AHA/ASA ICH guideline (Greenberg SM et al., Stroke
 *    2022;53:e372-e410), which is explicit that the score must not be used
 *    alone to predict death or functional outcome and that treatment limitation
 *    must not be decided on early prognostication.
 * 6. Status epilepticus stages and doses. t1/t2 by seizure type: Trinka E et
 *    al., Epilepsia 2015;56:1515-1523 (ILAE 2015 operational definition):
 *    tonic-clonic t1 = 5 min and t2 = 30 min; focal with impaired awareness
 *    t1 = 10 min and t2 = 60 min; absence status t1 = 10-15 min with t2
 *    undefined. Doses: lorazepam 0.1 mg/kg IV to a 4 mg single-dose maximum and
 *    midazolam 10 mg IM at or above 40 kg (RAMPART, Silbergeld R et al., NEJM
 *    2012;366:591-600); levetiracetam 60 mg/kg to 4500 mg, fosphenytoin
 *    20 mg PE/kg to 1500 mg PE at no more than 150 mg PE/min, valproate
 *    40 mg/kg to 3000 mg — the three arms of ESETT, Kaplar L et al., NEJM
 *    2019;381:2103-2113, n = 400 including a placebo arm, which found 47 %,
 *    45 % and 46 % seizure cessation at 20 minutes versus 24 % on placebo, i.e.
 *    no meaningful difference between the three active agents. Anaesthetic
 *    infusion ranges are quoted from the Neurocritical Care Society guideline
 *    (Brophy GM et al., Neurocrit Care 2012;17:3-23) as ranges only; they are
 *    NOT computed here because titration is to continuous EEG, not to weight.
 * 7. Headache red flags: the SNOOP4 mnemonic as published by Dodick DW
 *    (Continuum 2018;24:1052-1075 and his earlier SNOOP/SNOOP10 work). It is an
 *    expert-derived prompt to look for secondary causes, not a validated
 *    prediction rule with published sensitivity and specificity, so this page
 *    prints no numbers for it. CT timing for thunderclap onset: Perry JJ et
 *    al., JAMA 2011;305:690-696, n = 1070, sensitivity approaching 100 % when
 *    the non-contrast CT was performed within 6 hours of onset and read by a
 *    qualified radiologist — high, not absolute, and it falls after 6 hours.
 * 8. Modified Rankin Scale 0-6, with the descriptor text used in the acute
 *    stroke trials. Origin: Rankin 1957, modified by Bonita and Beaglehole,
 *    Stroke 1988;19:1465-1468; interobserver reliability and the structured
 *    interview: van Swieten JC et al., Stroke 1988;19:605-607 and Wilson JTL
 *    et al., Stroke 2002;33:2243-2246. mRS <= 2 at 90 days is the primary
 *    binary endpoint of nearly every acute stroke trial; the ordinal shift
 *    analysis is the standard secondary.
 *
 * ---------------------------------------------------------------------------
 * WHAT IS DELIBERATELY NOT COMPUTED
 * ---------------------------------------------------------------------------
 * No infarct-growth or collateral model; no CTA, CTP, DWI or FLAIR is read
 * here, only two volumes the user types in. No posterior-circulation score
 * (pc-ASPECTS, BASILAR, PC-ASPECTS-based selection) even though posterior
 * strokes are exactly the ones NIHSS under-weights. No symptomatic ICH risk
 * model after thrombolysis (HAT, SEDAN, MSS): all three are weakly validated
 * and none would change a decision made by a clinician with the actual scan. No
 * haematoma-expansion model after ICH (the 9-point score, BAT, or the
 * spot-sign, which requires CTA). No outcome prediction models (SPAN-100,
 * iSCORE) and no mortality prediction in status epilepticus (STESS), both of
 * which are poorly calibrated outside their derivation cohorts. No stroke
 * aetiology classification (TOAST), no secondary prevention, no paediatric
 * dosing (every weight-based dose here is an adult dose), no renal or hepatic
 * dose adjustment for levetiracetam or valproate, and no seizure aetiology
 * workup beyond the reminder about thiamine and glucose. Nothing here screens
 * the thrombolysis contraindication list; the four ECASS III exclusions are the
 * only exclusions this page evaluates, and the page says so in red.
 *
 * Every patient, image volume, score and outcome rate on this page is synthetic
 * or a transcribed cohort average. Nothing is validated on this platform's data
 * and nothing here replaces a clinician.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f0 = (n) => Math.round(Number(n)).toFixed(0);

/** minutes -> "18 h 00 min"; integer arithmetic only, no string methods on numbers */
const clockText = (min) => `${Math.floor(min / 60)} h ${min % 60} min`;

/* ------------------------------------------------------- published constants */

/**
 * NIH Stroke Scale, all 11 items / 15 scored sub-items. Each entry carries the
 * full published descriptor list, so the reader can see the exact wording that
 * earns each point. Index into `descriptors` IS the score, which is why the
 * list length is always max + 1. "UN" (untestable: amputation, joint fusion,
 * endotracheal tube, pre-existing deficit) is not modelled — see the caveat in
 * the stroke-assessment section.
 */
const NIHSS_ITEMS = [
  {
    key: 'loc', code: '1a', name: 'Level of consciousness', max: 3,
    descriptors: [
      'alert; keenly responsive',
      'not alert, but arousable by minor stimulation to obey, answer or respond',
      'not alert; requires repeated stimulation to attend, or is obtunded and requires strong or painful stimulation to make non-stereotyped movements',
      'responds only with reflex motor or autonomic effects, or totally unresponsive, flaccid and areflexic',
    ],
  },
  {
    key: 'questions', code: '1b', name: 'LOC questions — month and age', max: 2,
    descriptors: [
      'answers both questions correctly',
      'answers one question correctly',
      'answers neither correctly (also scored 2 when intubated, severely dysarthric or language-barriered without aphasia)',
    ],
  },
  {
    key: 'commands', code: '1c', name: 'LOC commands — open/close eyes, grip/release hand', max: 2,
    descriptors: [
      'obeys both commands',
      'obeys one command',
      'obeys neither',
    ],
  },
  {
    key: 'gaze', code: '2', name: 'Best gaze (horizontal eye movements only)', max: 2,
    descriptors: [
      'normal',
      'partial gaze palsy — gaze abnormal in one or both eyes, but no forced deviation or total gaze paresis',
      'forced deviation, or total gaze paresis not overcome by the oculocephalic manoeuvre',
    ],
  },
  {
    key: 'visual', code: '3', name: 'Visual fields (upper and lower quadrants, by confrontation)', max: 3,
    descriptors: [
      'no visual loss',
      'partial hemianopia',
      'complete hemianopia',
      'bilateral hemianopia, including cortical blindness',
    ],
  },
  {
    key: 'face', code: '4', name: 'Facial palsy', max: 3,
    descriptors: [
      'normal',
      'minor paralysis — flattened nasolabial fold, asymmetry on smiling',
      'partial paralysis — total or near-total paralysis of the lower face',
      'complete paralysis of one or both sides — no movement in upper or lower face',
    ],
  },
  {
    key: 'armR', code: '5a', name: 'Motor arm, RIGHT (held 90° sitting / 45° supine, 10 s)', max: 4,
    descriptors: [
      'no drift; holds the position for the full 10 seconds',
      'drift; holds the position but drifts down before 10 seconds, does not hit the bed',
      'some effort against gravity; cannot reach or maintain the position, drifts to the bed',
      'no effort against gravity; limb falls',
      'no movement',
    ],
  },
  {
    key: 'armL', code: '5b', name: 'Motor arm, LEFT (held 90° sitting / 45° supine, 10 s)', max: 4,
    descriptors: [
      'no drift; holds the position for the full 10 seconds',
      'drift; holds the position but drifts down before 10 seconds, does not hit the bed',
      'some effort against gravity; cannot reach or maintain the position, drifts to the bed',
      'no effort against gravity; limb falls',
      'no movement',
    ],
  },
  {
    key: 'legR', code: '6a', name: 'Motor leg, RIGHT (held 30° supine, 5 s)', max: 4,
    descriptors: [
      'no drift; holds 30° for the full 5 seconds',
      'drift; falls by the end of the 5-second period but does not hit the bed',
      'some effort against gravity; falls to the bed by 5 seconds',
      'no effort against gravity; falls immediately',
      'no movement',
    ],
  },
  {
    key: 'legL', code: '6b', name: 'Motor leg, LEFT (held 30° supine, 5 s)', max: 4,
    descriptors: [
      'no drift; holds 30° for the full 5 seconds',
      'drift; falls by the end of the 5-second period but does not hit the bed',
      'some effort against gravity; falls to the bed by 5 seconds',
      'no effort against gravity; falls immediately',
      'no movement',
    ],
  },
  {
    key: 'ataxia', code: '7', name: 'Limb ataxia (finger-nose-finger and heel-shin)', max: 2,
    descriptors: [
      'absent',
      'present in one limb',
      'present in two limbs',
    ],
  },
  {
    key: 'sensory', code: '8', name: 'Sensory (pinprick over face, arms, legs, trunk)', max: 2,
    descriptors: [
      'normal',
      'mild-to-moderate loss: pinprick less sharp or dull on the affected side, or loss of superficial pain with intact touch',
      'severe to total loss: patient is not aware of being touched in the face, arm and leg',
    ],
  },
  {
    key: 'language', code: '9', name: 'Best language (picture description, naming, reading)', max: 3,
    descriptors: [
      'no aphasia; normal',
      'mild-to-moderate aphasia: some loss of fluency or comprehension without significant limitation of ideas',
      'severe aphasia: all communication through fragmentary expression; the listener must infer, question and guess',
      'mute or global aphasia: no usable speech or auditory comprehension',
    ],
  },
  {
    key: 'dysarthria', code: '10', name: 'Dysarthria (patient reads or repeats the word list)', max: 2,
    descriptors: [
      'normal',
      'at least some words slurred; can be understood with some difficulty',
      'unintelligible',
    ],
  },
  {
    key: 'extinction', code: '11', name: 'Extinction and inattention (bilateral simultaneous stimulation)', max: 2,
    descriptors: [
      'no abnormality',
      'visual, tactile or auditory extinction to bilateral simultaneous stimulation',
      'profound hemi-inattention or extinction in more than one modality; does not recognise own hand, or orients to only one side of space',
    ],
  },
];

/**
 * Conventional NIHSS severity bands. Heuristic only: they were never part of the
 * instrument's validation, they were never calibrated as a prediction rule, and
 * the composition of the points matters more than their sum.
 */
const NIHSS_BANDS = [
  { key: 'b0', label: '0 — no stroke symptoms', range: '0', note: 'Still does not exclude a stroke.' },
  { key: 'b1', label: '1-4 — minor', range: '1-4', note: 'PRISMS: no benefit from alteplase in non-disabling stroke in this range.' },
  { key: 'b2', label: '5-15 — moderate', range: '5-15', note: 'The band most thrombectomy and thrombolysis trials enriched for.' },
  { key: 'b3', label: '16-20 — moderate-severe', range: '16-20', note: 'High rate of large-vessel occlusion; poor recanalisation with IV thrombolysis alone.' },
  { key: 'b4', label: '21-42 — severe', range: '21-42', note: 'Above 25 the ECASS III 3-4.5 h window excludes thrombolysis.' },
];

/**
 * ASPECTS: the ten regions of the middle cerebral artery territory. Scored on
 * two levels of a non-contrast CT — ganglionic (caudate, lentiform, internal
 * capsule, insular ribbon, M1, M2, M3) and supraganglionic (M4, M5, M6). One
 * point deducted per region with early ischaemic change: focal hypodensity or
 * loss of the grey-white matter interface. There is no "non-MCA territory"
 * deduction item in the original scale — see the honesty note in the section.
 */
const ASPECTS_REGIONS = [
  { key: 'caudate', name: 'Caudate nucleus', level: 'ganglionic', note: 'Head of caudate bulging into the frontal horn of the lateral ventricle' },
  { key: 'lentiform', name: 'Lentiform nucleus', level: 'ganglionic', note: 'Putamen and globus pallidus; loss of its sharp grey-white border is the earliest deep sign' },
  { key: 'capsule', name: 'Internal capsule', level: 'ganglionic', note: 'Posterior limb carries the corticospinal tract — a small lesion here is disproportionately disabling' },
  { key: 'insula', name: 'Insular ribbon', level: 'ganglionic', note: 'Loss of the insular cortex-white matter interface ("insular ribbon sign")' },
  { key: 'm1', name: 'M1 — anterior MCA cortex', level: 'ganglionic', note: 'Frontal operculum, anterior to the insula' },
  { key: 'm2', name: 'M2 — MCA cortex lateral to the insular ribbon', level: 'ganglionic', note: 'Temporal operculum' },
  { key: 'm3', name: 'M3 — posterior MCA cortex', level: 'ganglionic', note: 'Posterior temporal cortex, extending towards the parieto-occipital region' },
  { key: 'm4', name: 'M4 — anterior MCA cortex above M1', level: 'supraganglionic', note: 'Anterior frontal convexity' },
  { key: 'm5', name: 'M5 — MCA cortex lateral to M4', level: 'supraganglionic', note: 'Lateral frontal and parietal convexity' },
  { key: 'm6', name: 'M6 — MCA cortex posterior to M5', level: 'supraganglionic', note: 'Posterior parietal convexity' },
];

/**
 * ICH score 30-day mortality, Hemphill 2001 (Stroke 2001;32:891-897),
 * derivation cohort n = 629. Indexed by score 0-5. The `sparse` flag marks the
 * cells where the derivation cohort is thin: the step from 26 % at score 2 to
 * 72 % at score 3 is a small-cell artefact, not a smooth biological gradient.
 */
const ICH_MORTALITY = [
  { key: 'i0', score: 0, pct: 0, sparse: false },
  { key: 'i1', score: 1, pct: 13, sparse: false },
  { key: 'i2', score: 2, pct: 26, sparse: false },
  { key: 'i3', score: 3, pct: 72, sparse: true },
  { key: 'i4', score: 4, pct: 97, sparse: true },
  { key: 'i5', score: 5, pct: 100, sparse: true },
];

/**
 * Functional independence at 90 days (mRS 0-2), transcribed as cohort averages:
 *  - DAWN, Nogueira 2018, n = 206, late window 6-24 h
 *  - DEFUSE-3, Albers 2018, n = 182, late window 6-16 h
 *  - HERMES pooled analysis of the five early-window trials, Saver 2016, n = 1287
 * DAWN's own published NNT of 2.6 was for improving the mRS by at least one
 * point (an ordinal shift endpoint), which is a different and less demanding
 * outcome than functional independence; both are shown so the reader can see
 * that the two numbers are not interchangeable.
 */
const DAWN_RATE = { evt: 49, med: 13, n: 206, mortalityEvt: 15, mortalityMed: 26, sichEvt: 6, sichMed: 3 };
const DEFUSE3_RATE = { evt: 45, med: 17, n: 182, mortalityEvt: 14, mortalityMed: 26 };
const HERMES_RATE = { evt: 46, med: 27, n: 1287 };
const DAWN_PUBLISHED_NNT = 2.6;

/**
 * ESETT second-line arms (Kaplar 2019, NEJM 2019;381:2103-2113, n = 400 across
 * four arms including placebo). `response` is seizure cessation at 20 minutes
 * with no additional anticonvulsant needed and no recurrence within 70 minutes,
 * as a percentage — 47 / 45 / 46 against 24 on placebo.
 */
const SE_ARMS = [
  {
    key: 'lev', name: 'Levetiracetam', mgPerKg: 60, capMg: 4500, response: 47,
    notes: 'No cardiac or haemodynamic limit, few drug interactions, no serum monitoring. Reduce the dose in renal impairment. Behavioural adverse effects are the usual reason not to continue it later.',
    avoid: 'Significant renal impairment without dose adjustment',
  },
  {
    key: 'pht', name: 'Fosphenytoin (phenytoin sodium equivalents)', mgPerKg: 20, capMg: 1500, response: 45, rateCapPerMin: 150,
    notes: 'Label rate limit 150 mg PE/min because of hypotension and arrhythmia; ESETT delivered the capped dose over about 30 minutes. Continuous ECG and blood pressure monitoring during infusion.',
    avoid: 'Sinus bradycardia, second- or third-degree heart block, hypotension, and a large interaction burden (enzyme induction, protein binding)',
  },
  {
    key: 'vpa', name: 'Sodium valproate', mgPerKg: 40, capMg: 3000, response: 46,
    notes: 'No haemodynamic limit and no ECG monitoring requirement. Check platelets, ammonia and liver function; interacts with carbapenems (which collapse valproate levels).',
    avoid: 'Hepatic failure, mitochondrial disease, and pregnancy or childbearing potential without effective contraception — valproate is a major teratogen',
  },
];

/**
 * ILAE 2015 operational time points (Trinka 2015, Epilepsia 2015;56:1515-1523).
 * t1 = the time after which the seizure is unlikely to stop on its own and
 * treatment should start; t2 = the time after which there is a risk of
 * long-term consequences. t2 is null for absence status because the ILAE
 * explicitly did not define one — the code must never do arithmetic on it.
 */
const SE_TYPES = [
  { key: 'convulsive', name: 'Generalised tonic-clonic', t1: 5, t2: 30, note: 'The commonest and the most dangerous form; neuronal injury is time-dependent and starts within about 30 minutes of continuous convulsive activity.' },
  { key: 'focal', name: 'Focal with impaired awareness', t1: 10, t2: 60, note: 'Often subtler than convulsive status and frequently missed in the confused, aphasic or critically ill patient; continuous EEG is the only reliable detector.' },
  { key: 'absence', name: 'Absence status epilepticus', t1: 12, t2: null, note: 'The ILAE gives t1 as 10-15 minutes and defines no t2, so this page uses 12 minutes as the midpoint and prints no established-stage threshold at all.' },
];

/**
 * SNOOP4 (Dodick, Continuum 2018;24:1052-1075). The second O is derived from the
 * shared age input rather than toggled, so the checklist cannot contradict the
 * age the rest of the page is using. The five P items are collapsed into one
 * flag, which can only lose granularity and never adds any.
 */
const SNOOP4_ITEMS = [
  {
    key: 'systemic', letter: 'S', item: 'Systemic symptoms, systemic illness or a secondary condition',
    exclude: 'Fever and neck stiffness point to meningitis or encephalitis; immunosuppression, HIV or known malignancy point to opportunistic infection and metastasis; weight loss points to cancer.',
  },
  {
    key: 'neuro', letter: 'N', item: 'Neurologic signs or symptoms',
    exclude: 'A focal deficit, cognitive change, altered awareness or seizure mandates imaging: structural lesion, cerebral venous thrombosis, vasculitis, cervical artery dissection.',
  },
  {
    key: 'sudden', letter: 'O', item: 'Onset sudden — thunderclap, maximal within 1 minute',
    exclude: 'Subarachnoid haemorrhage first. Also reversible cerebral vasoconstriction syndrome, cervical artery dissection, cerebral venous thrombosis, pituitary apoplexy, spontaneous intracranial hypotension and hypertensive emergency — several of these have a normal CT.',
  },
  {
    key: 'older', letter: 'O', item: 'Older — new or clearly different headache with onset after age 50',
    exclude: 'Giant cell arteritis above all: ESR and CRP, jaw claudication, scalp tenderness, visual symptoms, temporal artery ultrasound or biopsy. Also mass lesion, chronic subdural haematoma, and new medication-overuse headache.',
  },
  {
    key: 'pattern', letter: 'P', item: 'Pattern change, Papilloedema, Precipitated by Valsalva or posture, Progressive, Post-traumatic, Pregnancy or puerperium',
    exclude: 'Raised intracranial pressure (mass, chronic subdural, venous thrombosis, idiopathic intracranial hypertension), low CSF pressure, Chiari malformation, preeclampsia and posterior reversible encephalopathy syndrome.',
  },
];

/**
 * Modified Rankin Scale, full descriptor text as used in the acute stroke trials.
 * 0-2 is functional independence and is the primary binary endpoint of nearly
 * every trial in this page; 6 is death.
 */
const MRS_LEVELS = [
  { key: 'm0', score: 0, descriptor: 'No symptoms at all' },
  { key: 'm1', score: 1, descriptor: 'No significant disability despite symptoms; able to carry out all usual duties and activities' },
  { key: 'm2', score: 2, descriptor: 'Slight disability; unable to carry out all previous activities, but able to look after own affairs without assistance' },
  { key: 'm3', score: 3, descriptor: 'Moderate disability; requires some help, but able to walk without assistance' },
  { key: 'm4', score: 4, descriptor: 'Moderately severe disability; unable to walk without assistance and unable to attend to own bodily needs without assistance' },
  { key: 'm5', score: 5, descriptor: 'Severe disability; bedridden, incontinent, requiring constant nursing care and attention' },
  { key: 'm6', score: 6, descriptor: 'Dead' },
];

/** Thrombolytic doses. Caps are absolute maxima, not per-kilogram ceilings. */
const ALTEPLASE_MG_PER_KG = 0.9;
const ALTEPLASE_CAP_MG = 90;
const ALTEPLASE_BOLUS_FRACTION = 0.1;
const TENECTEPLASE_MG_PER_KG = 0.25;
const TENECTEPLASE_CAP_MG = 25;
const LORAZEPAM_MG_PER_KG = 0.1;
const LORAZEPAM_CAP_MG = 4;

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

/**
 * Multi-level score atom for instruments whose items are not binary. The level
 * index IS the point value, the buttons are the levels, and the descriptor of
 * the selected level is always printed underneath so no score is a bare number.
 * `max` is derived from the descriptor list, never passed separately.
 */
function Stepper({ label, code, value, descriptors, onChange }) {
  const clamped = Math.min(Math.max(value, 0), descriptors.length - 1);
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2">
      <div className="flex items-start justify-between gap-2">
        <span className="block text-[11px] leading-tight text-slate-200">
          {code ? <span className="mr-1 text-slate-500">{code}</span> : null}
          {label}
        </span>
        <span className="shrink-0 rounded-full border border-cyan-500/40 bg-cyan-400/10 px-2 py-0.5 text-[10px] tabular-nums text-cyan-200">
          {clamped}
        </span>
      </div>
      <div className="mt-2 flex gap-1">
        {descriptors.map((d, i) => (
          <button
            key={`${label}-${i}`}
            type="button"
            title={d}
            aria-label={`score ${i}: ${d}`}
            onClick={() => onChange(i)}
            className={`flex-1 rounded-md border px-1 py-1 text-[10px] tabular-nums transition ${i === clamped ? 'border-cyan-400/70 bg-cyan-400/20 text-cyan-50' : 'border-slate-700/60 bg-slate-950/60 text-slate-400 hover:border-slate-500/70'}`}
          >
            {i}
          </button>
        ))}
      </div>
      <div className="mt-1.5 text-[10px] leading-snug text-slate-400">{descriptors[clamped] ?? ''}</div>
    </div>
  );
}

/* ------------------------------------------------------------- component */

export default function NeurologyModule() {
  const { isDoctor } = useRole();

  /* shared demographics and clocks */
  const [age, setAge] = useState(68);
  const [weight, setWeight] = useState(78);
  const [lkwMin, setLkwMin] = useState(1080); // 18 h 00 min since last known well
  const [prestrokeMrs, setPrestrokeMrs] = useState(0);

  /* NIH Stroke Scale — 15 scored sub-items */
  const [loc, setLoc] = useState(0);
  const [questions, setQuestions] = useState(1);
  const [commands, setCommands] = useState(0);
  const [gaze, setGaze] = useState(1);
  const [visual, setVisual] = useState(1);
  const [face, setFace] = useState(2);
  const [armR, setArmR] = useState(4);
  const [armL, setArmL] = useState(0);
  const [legR, setLegR] = useState(3);
  const [legL, setLegL] = useState(0);
  const [ataxia, setAtaxia] = useState(0);
  const [sensory, setSensory] = useState(1);
  const [language, setLanguage] = useState(2);
  const [dysarthria, setDysarthria] = useState(1);
  const [extinction, setExtinction] = useState(0);

  /* non-contrast CT: the ten ASPECTS regions with early ischaemic change */
  const [aspRegions, setAspRegions] = useState(['lentiform', 'insula', 'm1']);
  const toggleRegion = (key) => setAspRegions((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  /* perfusion imaging and vessel status for the thrombectomy decision */
  const [coreMl, setCoreMl] = useState(24);
  const [hypoMl, setHypoMl] = useState(60);
  const [occlusion, setOcclusion] = useState(true);

  /* thrombolysis history — the only exclusions this page screens */
  const [oacUse, setOacUse] = useState(false);
  const [diabetes, setDiabetes] = useState(false);
  const [priorStroke, setPriorStroke] = useState(false);

  /* intracerebral haemorrhage */
  const [gcs, setGcs] = useState(8);
  const [ichA, setIchA] = useState(5.0);
  const [ichB, setIchB] = useState(3.6);
  const [ichC, setIchC] = useState(4.0);
  const [ivh, setIvh] = useState(true);
  const [infratentorial, setInfratentorial] = useState(false);

  /* status epilepticus */
  const [seizureMin, setSeizureMin] = useState(42);
  const [seType, setSeType] = useState('convulsive');
  const [ivAccess, setIvAccess] = useState(true);
  const [benzoGiven, setBenzoGiven] = useState(true);
  const [secondLineFailed, setSecondLineFailed] = useState(false);
  const [seAgent, setSeAgent] = useState('lev');

  /* headache red flags */
  const [snFlags, setSnFlags] = useState(['neuro']);
  const toggleFlag = (key) => setSnFlags((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  /* --------------------------------------------------------- NIH Stroke Scale */

  const nihss = useMemo(() => {
    const values = {
      loc, questions, commands, gaze, visual, face, armR, armL, legR, legL,
      ataxia, sensory, language, dysarthria, extinction,
    };
    const items = NIHSS_ITEMS.map((it) => {
      const raw = values[it.key];
      const v = Math.min(Math.max(Number.isFinite(raw) ? raw : 0, 0), it.descriptors.length - 1);
      return {
        key: it.key,
        code: it.code,
        name: it.name,
        max: it.max,
        value: v,
        current: it.descriptors[v] ?? '',
        all: it.descriptors.map((d, i) => `${i} = ${d}`).join('  |  '),
      };
    });
    const total = items.reduce((a, r) => a + r.value, 0);
    const motor = items
      .filter((r) => r.code === '5a' || r.code === '5b' || r.code === '6a' || r.code === '6b')
      .reduce((a, r) => a + r.value, 0);
    const posterior = items
      .filter((r) => r.code === '7' || r.code === '2' || r.code === '3')
      .reduce((a, r) => a + r.value, 0);
    const bandIndex = total === 0 ? 0 : total <= 4 ? 1 : total <= 15 ? 2 : total <= 20 ? 3 : 4;
    const band = NIHSS_BANDS[Math.min(bandIndex, NIHSS_BANDS.length - 1)];
    return {
      items, total, motor, posterior, band, bandIndex,
      sumText: items.map((r) => String(r.value)).join(' + '),
    };
  }, [
    loc, questions, commands, gaze, visual, face, armR, armL, legR, legL,
    ataxia, sensory, language, dysarthria, extinction,
  ]);

  /* --------------------------------------------------------------- ASPECTS */

  const aspects = useMemo(() => {
    const regions = ASPECTS_REGIONS.map((r) => ({
      key: r.key, name: r.name, level: r.level, note: r.note,
      affected: aspRegions.includes(r.key),
    }));
    const affected = regions.filter((r) => r.affected);
    const deductions = affected.length;
    const score = Math.min(Math.max(10 - deductions, 0), 10);
    return {
      regions, deductions, score,
      affectedText: affected.map((r) => `1 ${r.name}`).join(' + ') || 'none',
      ganglionic: regions.filter((r) => r.level === 'ganglionic' && r.affected).length,
      supraganglionic: regions.filter((r) => r.level === 'supraganglionic' && r.affected).length,
    };
  }, [aspRegions]);

  /* ---------------------------------------------------- IV thrombolysis */

  const ivt = useMemo(() => {
    const hours = lkwMin / 60;
    const exclusions = [
      { key: 'age80', rule: 'Age over 80 years', met: age > 80, source: 'derived from the age slider' },
      { key: 'oac', rule: 'Any oral anticoagulant, regardless of INR', met: oacUse, source: 'toggle in the inputs card' },
      { key: 'nihss25', rule: 'NIHSS over 25 — severe stroke', met: nihss.total > 25, source: 'derived from the NIHSS total' },
      { key: 'dmStroke', rule: 'History of BOTH diabetes and prior ischaemic stroke', met: diabetes && priorStroke, source: 'two toggles, only the combination counts' },
    ];
    const blocked = exclusions.filter((e) => e.met).length;
    const window03 = hours <= 3;
    const window345 = hours > 3 && hours <= 4.5;
    const windowLate = hours > 4.5 && hours <= 9;
    const eligible03 = window03;
    const eligible345 = window345 && blocked === 0;

    const alteRaw = ALTEPLASE_MG_PER_KG * weight;
    const alteTotal = Math.min(alteRaw, ALTEPLASE_CAP_MG);
    const alteBolus = alteTotal * ALTEPLASE_BOLUS_FRACTION;
    const alteInfusion = alteTotal - alteBolus;
    const tnkRaw = TENECTEPLASE_MG_PER_KG * weight;
    const tnkTotal = Math.min(tnkRaw, TENECTEPLASE_CAP_MG);

    return {
      hours, exclusions, blocked, window03, window345, windowLate, eligible03, eligible345,
      alteRaw, alteTotal, alteBolus, alteInfusion, alteCapped: alteRaw > ALTEPLASE_CAP_MG,
      tnkRaw, tnkTotal, tnkCapped: tnkRaw > TENECTEPLASE_CAP_MG,
      verdict: eligible03
        ? { text: `Eligible on the clock in the 0-3 h window (NINDS 1995)`, tone: 'ok', short: '0-3 h: IVT' }
        : eligible345
          ? { text: 'Eligible in the 3-4.5 h window (ECASS III 2008), no extended-window exclusion met', tone: 'info', short: '3-4.5 h: IVT' }
          : windowLate
            ? { text: 'Outside the licensed window; late-window thrombolysis needs perfusion or MRI mismatch criteria this page does not compute', tone: 'warn', short: 'no IVT (late)' }
            : { text: 'Outside every IV thrombolysis window on the clock', tone: 'crit', short: 'no IVT' },
    };
  }, [lkwMin, age, oacUse, nihss.total, diabetes, priorStroke, weight]);

  /* --------------------------------------------- thrombectomy: DAWN vs DEFUSE-3 */

  const evt = useMemo(() => {
    const hours = lkwMin / 60;
    const mismatchVol = Math.max(hypoMl - coreMl, 0);
    const ratio = coreMl > 0 ? hypoMl / coreMl : null;

    const dawnTier = age >= 80
      ? { text: 'age ≥ 80 with NIHSS ≥ 10 → core must be < 21 mL', met: nihss.total >= 10 && coreMl < 21 }
      : nihss.total >= 20
        ? { text: 'age < 80 with NIHSS ≥ 20 → core must be < 51 mL', met: coreMl < 51 }
        : { text: 'age < 80 with NIHSS 10-19 → core must be < 31 mL', met: nihss.total >= 10 && coreMl < 31 };

    const dawn = [
      { key: 'd1', criterion: 'Last known well 6-24 h ago', shown: `${f1(hours)} h`, met: hours >= 6 && hours <= 24, source: 'DAWN, Nogueira 2018' },
      { key: 'd2', criterion: 'Pre-stroke mRS 0-1', shown: `mRS ${prestrokeMrs}`, met: prestrokeMrs <= 1, source: 'DAWN, Nogueira 2018' },
      { key: 'd3', criterion: 'ICA or proximal MCA (M1) occlusion on CTA/MRA', shown: occlusion ? 'present' : 'not documented', met: occlusion, source: 'DAWN, Nogueira 2018' },
      { key: 'd4', criterion: 'NIHSS ≥ 10', shown: `NIHSS ${nihss.total}`, met: nihss.total >= 10, source: 'DAWN, Nogueira 2018' },
      { key: 'd5', criterion: 'Clinical-core mismatch tier', shown: `${f0(coreMl)} mL core`, met: dawnTier.met, source: dawnTier.text },
    ];
    const defuse = [
      { key: 'f1', criterion: 'Last known well 6-16 h ago', shown: `${f1(hours)} h`, met: hours >= 6 && hours <= 16, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f2', criterion: 'Pre-stroke mRS 0-2', shown: `mRS ${prestrokeMrs}`, met: prestrokeMrs <= 2, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f3', criterion: 'ICA or proximal MCA (M1) occlusion', shown: occlusion ? 'present' : 'not documented', met: occlusion, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f4', criterion: 'NIHSS ≥ 6', shown: `NIHSS ${nihss.total}`, met: nihss.total >= 6, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f5', criterion: 'Ischaemic core < 70 mL', shown: `${f0(coreMl)} mL`, met: coreMl < 70, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f6', criterion: 'Mismatch ratio ≥ 1.8 (hypoperfused ÷ core)', shown: ratio === null ? 'undefined (core 0 mL)' : f2(ratio), met: ratio !== null && ratio >= 1.8, source: 'DEFUSE-3, Albers 2018' },
      { key: 'f7', criterion: 'Mismatch volume ≥ 15 mL (hypoperfused − core)', shown: `${f0(mismatchVol)} mL`, met: mismatchVol >= 15, source: 'DEFUSE-3, Albers 2018' },
    ];
    const dawnOk = dawn.every((c) => c.met);
    const defOk = defuse.every((c) => c.met);
    const dawnFails = dawn.filter((c) => !c.met).map((c) => c.criterion);
    const defFails = defuse.filter((c) => !c.met).map((c) => c.criterion);

    const verdict = dawnOk && defOk
      ? { label: 'Both protocols include this patient', tone: 'ok', agree: true }
      : dawnOk && !defOk
        ? { label: 'DAWN includes, DEFUSE-3 does not', tone: 'warn', agree: false }
        : !dawnOk && defOk
          ? { label: 'DEFUSE-3 includes, DAWN does not', tone: 'warn', agree: false }
          : { label: 'Neither protocol includes this patient as enrolled', tone: 'crit', agree: true };

    const dawnArr = DAWN_RATE.evt - DAWN_RATE.med;
    const defArr = DEFUSE3_RATE.evt - DEFUSE3_RATE.med;
    const hermesArr = HERMES_RATE.evt - HERMES_RATE.med;

    return {
      hours, mismatchVol, ratio, dawnTier, dawn, defuse, dawnOk, defOk, dawnFails, defFails, verdict,
      dawnArr, defArr, hermesArr,
      dawnNnt: dawnArr > 0 ? 100 / dawnArr : null,
      defNnt: defArr > 0 ? 100 / defArr : null,
      hermesNnt: hermesArr > 0 ? 100 / hermesArr : null,
    };
  }, [lkwMin, coreMl, hypoMl, occlusion, prestrokeMrs, nihss.total, age]);

  /* ------------------------------------------------- intracerebral haemorrhage */

  const ich = useMemo(() => {
    const volume = (ichA * ichB * ichC) / 2;
    const gcsPoints = gcs <= 4 ? 2 : gcs <= 12 ? 1 : 0;
    const rows = [
      {
        key: 'gcs', item: 'Glasgow Coma Scale: 3-4 = 2 points, 5-12 = 1 point, 13-15 = 0 points',
        shown: `GCS ${gcs}`, points: gcsPoints,
        note: gcs <= 4 ? 'deep coma — the only 2-point item in the score' : gcs <= 12 ? 'obtunded or drowsy — 1 point' : 'alert — 0 points',
      },
      {
        key: 'vol', item: 'ICH volume ≥ 30 mL', shown: `${f1(volume)} mL`, points: volume >= 30 ? 1 : 0,
        note: volume >= 30 ? 'at or above the 30 mL threshold' : 'below the 30 mL threshold — one point away from crossing it',
      },
      { key: 'ivh', item: 'Intraventricular haemorrhage present', shown: ivh ? 'present' : 'absent', points: ivh ? 1 : 0, note: 'Any intraventricular extension counts; the volume of it does not' },
      { key: 'infra', item: 'Infratentorial origin of the haemorrhage', shown: infratentorial ? 'infratentorial' : 'supratentorial', points: infratentorial ? 1 : 0, note: 'Brainstem or cerebellar origin — the posterior fossa has no room to accommodate swelling' },
      { key: 'age', item: 'Age ≥ 80 years', shown: `age ${age}`, points: age >= 80 ? 1 : 0, note: 'Derived from the shared age input, so it cannot contradict the other sections' },
    ];
    const raw = rows.reduce((a, r) => a + r.points, 0);
    /* The arithmetic maximum is 6 (GCS 3-4 = 2 plus the four 1-point items), but
       the published table stops at 5 because no such patient was reported in the
       derivation cohort. Clamp for the lookup and flag that the raw total is off
       the table rather than silently pretending 6 = 5. */
    const offTable = raw > ICH_MORTALITY.length - 1;
    const score = Math.min(raw, ICH_MORTALITY.length - 1);
    const row = ICH_MORTALITY[score];
    return { volume, rows, raw, offTable, score, mortality: row.pct, sparse: row.sparse };
  }, [ichA, ichB, ichC, gcs, ivh, infratentorial, age]);

  /* --------------------------------------------------- status epilepticus */

  const se = useMemo(() => {
    const type = SE_TYPES.find((t) => t.key === seType) ?? SE_TYPES[0];
    const t1 = type.t1;
    const t2 = type.t2; // number or null for absence status
    const isSe = seizureMin >= t1;
    const pastT2 = t2 === null ? null : seizureMin >= t2;

    const stage = !isSe
      ? { label: `Below t1 (${t1} min) — not yet status epilepticus by ILAE 2015`, tone: 'info' }
      : secondLineFailed
        ? { label: 'Refractory status epilepticus — a first- and a second-line agent have both failed', tone: 'crit' }
        : pastT2 === null
          ? { label: 'Status epilepticus; the ILAE defines no t2 for absence status', tone: 'warn' }
          : pastT2
            ? { label: `Established status epilepticus — t2 (${t2} min) passed`, tone: 'crit' }
            : { label: `Early (initial therapy) stage — t1 (${t1} min) passed, t2 (${t2} min) not yet`, tone: 'warn' };

    const lorazRaw = LORAZEPAM_MG_PER_KG * weight;
    const loraz = Math.min(lorazRaw, LORAZEPAM_CAP_MG);
    const midazolamIm = weight >= 40 ? 10 : 5;
    const arms = SE_ARMS.map((a) => {
      const raw = a.mgPerKg * weight;
      const dose = Math.min(raw, a.capMg);
      return {
        ...a,
        raw,
        dose,
        capped: raw > a.capMg,
        minMinutes: a.rateCapPerMin ? dose / a.rateCapPerMin : null,
        chosen: a.key === seAgent,
      };
    });
    const chosen = arms.find((a) => a.chosen) ?? arms[0];

    return {
      type, t1, t2, isSe, pastT2, stage, arms, chosen,
      lorazRaw, loraz, lorazCapped: lorazRaw > LORAZEPAM_CAP_MG, midazolamIm,
      route: ivAccess ? 'IV' : 'IM (no IV access)',
      nextStep: !isSe
        ? 'Not yet status epilepticus — treat the seizure, look for the cause (glucose, sodium, calcium, magnesium, sepsis, structural, toxidrome) and do not commit to the status pathway prematurely.'
        : !benzoGiven
          ? 'First-line benzodiazepine has not been given yet. That is the immediate action, before any second-line agent.'
          : secondLineFailed
            ? 'First and second line have failed: move to an anaesthetic infusion with continuous EEG in a setting that can support the airway and the circulation.'
            : 'First line has been given. If seizures continue, give a second-line agent now — do not wait for t2 to pass before starting it.',
    };
  }, [seizureMin, seType, secondLineFailed, benzoGiven, ivAccess, weight, seAgent]);

  /* ---------------------------------------------------- headache red flags */

  const headache = useMemo(() => {
    const flags = SNOOP4_ITEMS.map((it) => ({
      key: it.key,
      letter: it.letter,
      item: it.item,
      exclude: it.exclude,
      derived: it.key === 'older',
      met: it.key === 'older' ? age > 50 : snFlags.includes(it.key),
    }));
    const count = flags.filter((f) => f.met).length;
    return {
      flags, count,
      thunderclap: flags.some((f) => f.key === 'sudden' && f.met),
      verdict: count > 0
        ? { label: `${count} red flag${count === 1 ? '' : 's'} — a secondary cause must be excluded`, tone: 'crit' }
        : { label: 'No red flag — a primary headache is plausible, not proven', tone: 'warn' },
    };
  }, [snFlags, age]);

  const mrsRow = MRS_LEVELS[Math.min(Math.max(prestrokeMrs, 0), MRS_LEVELS.length - 1)];

  /** one setter per NIHSS sub-item, keyed exactly as NIHSS_ITEMS is keyed */
  const nihssSetters = {
    loc: setLoc, questions: setQuestions, commands: setCommands, gaze: setGaze, visual: setVisual,
    face: setFace, armR: setArmR, armL: setArmL, legR: setLegR, legL: setLegL, ataxia: setAtaxia,
    sensory: setSensory, language: setLanguage, dysarthria: setDysarthria, extinction: setExtinction,
  };

  const reperfusionRoute = ivt.eligible03 || ivt.eligible345
    ? (evt.dawnOk || evt.defOk ? 'IVT + EVT' : 'IVT only')
    : (evt.dawnOk || evt.defOk ? 'EVT only' : 'neither');

  const metExclusions = ivt.exclusions.filter((e) => e.met).map((e) => e.rule);

  return (
    <PageShell
      kicker="Module 02 · Neurology"
      title="Neurology — the clock, the exam, the scan and the bleed"
      doctorLead="Four acute-neurology problems worked end to end on synthetic inputs: the complete 11-item NIHSS with every level descriptor visible, the 10-region ASPECTS deduction on a non-contrast CT, IV thrombolysis eligibility split into its 0-3 h and 3-4.5 h windows with the ECASS III exclusions applied individually, mechanical thrombectomy evaluated twice against DAWN and DEFUSE-3 so the disagreement between two guideline-endorsed protocols is printed rather than averaged away, then the ICH score with ABC/2 volume, ILAE-2015 status epilepticus staging with weight-based doses, SNOOP4 headache red flags, and the modified Rankin Scale that every one of those trials was actually judged on."
      patientLead="This page works out the numbers a neurology team uses in an emergency: how severe a stroke looks on a standard 42-point scale, how much of the brain already shows damage on the first CT scan, whether a clot-dissolving drug or a clot-removing procedure is still possible given how long ago this started, how serious a bleed in the brain is, what stage a long seizure has reached and what the dose should be, and whether a headache needs more tests. Every number shows its working, and none of it is a decision on its own."
      guidance="Move the sliders to see how each answer changes. If someone is having stroke symptoms right now — face drooping, arm weakness, speech difficulty — call an ambulance immediately and note the time they were last seen well, because the treatments on this page all run on that clock. Nothing here starts or stops a medicine."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">NIHSS · ASPECTS</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">NINDS · ECASS III</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">DAWN vs DEFUSE-3</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ICH score · ABC/2</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ILAE 2015 · ESETT</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">SNOOP4 · mRS</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="NIHSS"
          value={nihss.total}
          unit="of 42"
          ci={`severity band ${nihss.band.label} (heuristic)`}
          doctorNote={`motor subtotal ${nihss.motor}/16 · ataxia + gaze + visual ${nihss.posterior}/7 · a low total never excludes stroke`}
          patientNote={nihss.total >= 16 ? 'This suggests a severe stroke with a lot of brain at risk' : nihss.total >= 5 ? 'This suggests a moderate stroke' : nihss.total >= 1 ? 'This suggests a mild stroke, which still needs urgent treatment' : 'No deficit is being scored on these inputs'}
          tone={nihss.bandIndex >= 3 ? 'crit' : nihss.bandIndex === 2 ? 'warn' : 'ok'}
        />
        <StatCard
          label="ASPECTS"
          value={aspects.score}
          unit="of 10"
          ci={`${aspects.deductions} region(s) with early ischaemic change`}
          doctorNote={`ganglionic ${aspects.ganglionic}, supraganglionic ${aspects.supraganglionic} · ≥ 6 was the imaging inclusion in the 2015 trials · a score of 10 does not mean no infarct`}
          patientNote={aspects.score >= 6 ? 'Most of the brain area on the first scan still looks normal' : 'The first scan already shows a large area of damage'}
          tone={aspects.score >= 6 ? 'ok' : aspects.score >= 3 ? 'warn' : 'crit'}
        />
        <StatCard
          label="Reperfusion route"
          value={reperfusionRoute}
          ci={`last known well ${f1(ivt.hours)} h ago`}
          doctorNote={`IVT ${ivt.verdict.text} · EVT ${evt.verdict.label}`}
          patientNote={reperfusionRoute === 'neither' ? 'On these numbers, no clot-opening treatment falls inside a tested window' : 'On these numbers, a clot-opening treatment is still worth discussing urgently'}
          tone={reperfusionRoute === 'neither' ? 'crit' : reperfusionRoute === 'IVT + EVT' ? 'ok' : 'warn'}
        />
        <StatCard
          label="ICH score"
          value={ich.offTable ? `${ich.raw} (clamped to ${ich.score})` : ich.score}
          unit="of 5"
          ci={`30-day mortality ${ich.mortality} % — cohort average`}
          doctorNote={`ABC/2 = ${f1(ichA)} × ${f1(ichB)} × ${f1(ichC)} ÷ 2 = ${f1(ich.volume)} mL · never used to triage withdrawal of treatment in the first 72 h`}
          patientNote="This score describes a group of similar patients, not one person's future"
          tone={ich.mortality >= 72 ? 'crit' : ich.mortality >= 26 ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — four acute-neurology scenarios on one synthetic record"
        subtitle="Shared demographics and clocks, then one block per scenario. Change one value and every section below updates; the arithmetic boxes show what changed."
      >
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Shared demographics and clocks</div>
            <Slider label="Age" unit="y" value={age} min={18} max={95} onChange={setAge} />
            <Slider label="Weight" unit="kg" value={weight} min={30} max={160} step={0.5} onChange={setWeight} />
            <Slider label="Minutes since last known well" unit="min" value={lkwMin} min={0} max={1500} step={5} onChange={setLkwMin} />
            <Slider label="Pre-stroke modified Rankin Scale" unit="" value={prestrokeMrs} min={0} max={6} onChange={setPrestrokeMrs} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>last known well = {lkwMin} min ÷ 60 = {f1(ivt.hours)} h ({clockText(lkwMin)})</div>
              <div>pre-stroke mRS {prestrokeMrs} = {mrsRow.descriptor}</div>
              <div>alteplase = 0.9 × {f1(weight)} = {f1(ivt.alteRaw)} mg {ivt.alteCapped ? '→ capped at 90 mg' : '(below the 90 mg cap)'}</div>
              <div>tenecteplase = 0.25 × {f1(weight)} = {f1(ivt.tnkRaw)} mg {ivt.tnkCapped ? '→ capped at 25 mg' : '(below the 25 mg cap)'}</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Scenario A — ischaemic stroke imaging and history</div>
            <Slider label="Ischaemic core volume" unit="mL" value={coreMl} min={0} max={200} onChange={setCoreMl} />
            <Slider label={`Hypoperfused volume (Tmax > 6 s)`} unit="mL" value={hypoMl} min={0} max={400} step={5} onChange={setHypoMl} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>mismatch volume = {hypoMl} − {coreMl} = {f0(evt.mismatchVol)} mL (≥ 15 required by DEFUSE-3)</div>
              <div>mismatch ratio = {hypoMl} ÷ {coreMl} = {evt.ratio === null ? 'undefined (core 0 mL)' : f2(evt.ratio)} (≥ 1.8 required)</div>
              <div>ASPECTS = 10 − {aspects.deductions} = {aspects.score}</div>
            </div>
            <Toggle label="ICA or proximal MCA (M1) occlusion on CTA/MRA" value={occlusion} onChange={setOcclusion} hint="Both DAWN and DEFUSE-3 required a demonstrated large-vessel occlusion; without one there is no thrombectomy target" />
            <Toggle label="On an oral anticoagulant (any agent, any INR)" value={oacUse} onChange={setOacUse} hint="An ECASS III extended-window exclusion; within 48 h of a DOAC it is also a general thrombolysis contraindication unless specific reversal or assays say otherwise" />
            <Toggle label="Diabetes mellitus" value={diabetes} onChange={setDiabetes} hint="Only counts as an ECASS III exclusion together with prior stroke" />
            <Toggle label="Prior ischaemic stroke" value={priorStroke} onChange={setPriorStroke} hint="Only counts as an ECASS III exclusion together with diabetes" />
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Scenario B — intracerebral haemorrhage</div>
            <Slider label="Glasgow Coma Scale" unit="" value={gcs} min={3} max={15} onChange={setGcs} />
            <Slider label="Haematoma diameter A (largest axial)" unit="cm" value={ichA} min={0.5} max={9} step={0.1} onChange={setIchA} />
            <Slider label="Haematoma diameter B (perpendicular to A)" unit="cm" value={ichB} min={0.5} max={9} step={0.1} onChange={setIchB} />
            <Slider label="Haematoma diameter C (number of slices × slice thickness)" unit="cm" value={ichC} min={0.5} max={9} step={0.1} onChange={setIchC} />
            <Toggle label="Intraventricular haemorrhage" value={ivh} onChange={setIvh} hint="Any intraventricular extension scores the point; its volume does not" />
            <Toggle label="Infratentorial origin" value={infratentorial} onChange={setInfratentorial} hint="Brainstem or cerebellar; a cerebellar bleed over 3 cm with deterioration is a surgical emergency in its own right" />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>volume = A × B × C ÷ 2</div>
              <div>= {f1(ichA)} × {f1(ichB)} × {f1(ichC)} ÷ 2 = {f1(ich.volume)} mL</div>
              <div>→ {ich.volume >= 30 ? '≥ 30 mL, so 1 point' : 'below 30 mL, so 0 points'}</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Scenario C — status epilepticus</div>
            <Slider label="Minutes of continuous or recurrent seizure activity" unit="min" value={seizureMin} min={0} max={240} onChange={setSeizureMin} />
            <div className="flex gap-1">
              {SE_TYPES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSeType(t.key)}
                  className={`flex-1 rounded-lg border px-1 py-1 text-[10px] leading-tight transition ${seType === t.key ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {SE_ARMS.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => setSeAgent(a.key)}
                  className={`flex-1 rounded-lg border px-1 py-1 text-[10px] leading-tight transition ${seAgent === a.key ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}
                >
                  {a.key === 'pht' ? 'fosphenytoin' : a.key === 'lev' ? 'levetiracetam' : 'valproate'}
                </button>
              ))}
            </div>
            <Toggle label="IV access established" value={ivAccess} onChange={setIvAccess} hint="Without it, intramuscular midazolam is the first-line route (RAMPART)" />
            <Toggle label="First-line benzodiazepine already given" value={benzoGiven} onChange={setBenzoGiven} />
            <Toggle label="A second-line agent has already failed" value={secondLineFailed} onChange={setSecondLineFailed} hint="Refractory status is defined by treatment failure, not by the clock" />
            <div className="pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Scenario D — headache red flags (SNOOP4)</div>
            <div className="grid gap-2">
              {SNOOP4_ITEMS.filter((it) => it.key !== 'older').map((it) => (
                <Toggle key={it.key} label={`${it.letter} — ${it.item}`} value={snFlags.includes(it.key)} onChange={() => toggleFlag(it.key)} />
              ))}
              <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2 text-[10px] leading-snug text-slate-400">
                The second O (onset after age 50) is derived from the age input — age {age} is
                {age > 50 ? ' above' : ' not above'} 50 — rather than toggled, so the checklist cannot contradict the rest of the page.
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-700/60 pt-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
            Scenario A — NIH Stroke Scale, 15 scored sub-items. Tap the level that matches the examination; the descriptor for the level you chose is printed under each item.
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {nihss.items.map((r, i) => (
              <Stepper
                key={r.key}
                code={r.code}
                label={r.name}
                value={r.value}
                descriptors={NIHSS_ITEMS[i].descriptors}
                onChange={nihssSetters[r.key]}
              />
            ))}
          </div>
        </div>

        <div className="border-t border-slate-700/60 pt-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
            Scenario A — ASPECTS regions. Tick every region of the middle cerebral artery territory showing early ischaemic change on the non-contrast CT; each one deducts a point from 10.
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {aspects.regions.map((r) => (
              <Toggle key={r.key} label={r.name} value={r.affected} onChange={() => toggleRegion(r.key)} hint={`${r.level} level · ${r.note}`} />
            ))}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Acute stroke assessment — the examination (NIHSS) and the first scan (ASPECTS)"
        subtitle="Every item scored from its own published descriptor list, then summed long-hand. No result on this page is stored as a constant."
        right={<StatusBadge level={nihss.bandIndex >= 3 ? 'crit' : nihss.bandIndex === 2 ? 'warn' : 'ok'} doctor={`NIHSS ${nihss.total}/42 · ${nihss.band.label}`} patient={nihss.total >= 16 ? 'Severe stroke symptoms' : nihss.total >= 5 ? 'Moderate stroke symptoms' : 'Mild or no scored symptoms'} />}
      >
        <DataTable
          caption="NIH Stroke Scale — Brott 1989, standardised for the NINDS rt-PA trial (Lyden 1994). The level you selected is printed in the third column so a score is never a bare number."
          columns={[
            { key: 'item', label: 'Item' },
            { key: 'levels', label: 'Published level descriptors' },
            { key: 'this', label: 'This patient' },
            { key: 'points', label: 'Points', align: 'right' },
          ]}
          rows={nihss.items.map((r) => ({
            key: r.key,
            item: `${r.code} · ${r.name}`,
            levels: r.all,
            this: r.current,
            points: `${r.value} of ${r.max}`,
          }))}
        />

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            <div>NIHSS = {nihss.sumText}</div>
            <div className="mt-1">      = {nihss.total} of a possible 42</div>
            <div className="mt-2 border-t border-slate-700/60 pt-2">
              motor subtotal (items 5a, 5b, 6a, 6b) = {nihss.motor} of 16
            </div>
            <div>
              posterior-fossa-relevant items (ataxia 7, gaze 2, visual 3) = {nihss.posterior} of 7
            </div>
            <div className="mt-2 border-t border-slate-700/60 pt-2">
              thresholds that actually use this number: ≥ 10 for DAWN · ≥ 6 for DEFUSE-3 · &gt; 25 excludes the 3-4.5 h thrombolysis window (ECASS III)
            </div>
          </div>

          <div className="space-y-2">
            <DataTable
              caption="Conventional severity bands — heuristic, and NOT part of the validated instrument"
              columns={[
                { key: 'band', label: 'Band' },
                { key: 'range', label: 'Range', align: 'right' },
                { key: 'note', label: 'What the band is used for' },
                { key: 'here', label: 'This patient' },
              ]}
              rows={NIHSS_BANDS.map((b, i) => ({
                key: b.key,
                band: b.label,
                range: b.range,
                note: b.note,
                here: i === nihss.bandIndex ? '← here' : '',
              }))}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              These bands were never calibrated as a prediction rule and they were never part of the scale's validation.
              They are a shorthand for trial eligibility and for triage conversation. The composition of the points
              matters more than their sum: an isolated dense hemiplegia scores 4 and can leave a dominant hand useless,
              while a score of 16 spread across many items describes a different brain from a score of 16 made entirely of
              motor loss.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-[11px] leading-relaxed text-amber-100">
          <span className="font-medium text-amber-200">What the NIHSS systematically under-weights.</span> The scale is
          built around the anterior circulation: motor arm, motor leg, language, gaze and facial palsy between them carry
          most of the 42 points, while the posterior fossa is represented only by limb ataxia (2 points maximum) and
          indirectly by gaze and visual fields. Vertigo, nystagmus, diplopia, truncal ataxia, dysphagia, dysphonia, an
          isolated Horner syndrome and most brainstem and cerebellar signs score zero or near zero. A basilar artery
          occlusion can present with an NIHSS of 2 and be fatal within hours, and a small striatocapsular infarct can
          score 1 and still destroy a hand. So a low NIHSS never excludes a stroke and never excludes a large-vessel
          occlusion, and "disabling" is a judgement about function rather than a number — which is exactly why PRISMS
          (Khatri 2018, minor non-disabling stroke with NIHSS 0-5) found no benefit and more symptomatic intracranial
          haemorrhage with alteplase, while a low score with a genuinely disabling deficit is still treated.
          <span className="mt-2 block">
            Inter-rater reliability is good among certified raters in trial conditions (Lyden 1994) and worse in routine
            practice; items 9 (best language) and 11 (extinction and inattention) are the usual sources of disagreement.
          </span>
          <span className="mt-2 block">
            "UN" (untestable — amputation, joint fusion, an endotracheal tube, a hand orthosis, a pre-existing deficit) is
            deliberately not modelled here. On the real scale an untestable item contributes zero to the total, so the
            total for a patient with an amputated arm is not comparable with the total for a patient with four testable
            limbs. Every item on this page is assumed testable, which the scale itself never assumes.
          </span>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-slate-700/60 pt-4">
          <div>
            <h3 className="text-sm font-medium text-slate-100">ASPECTS — the ten regions of the MCA territory on the non-contrast CT</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Start at 10 and subtract one point per region showing early ischaemic change: focal hypodensity or loss of
              the grey-white matter interface. Barber 2000; region definitions and the two-level read, Pexman 2001.
            </p>
          </div>
          <StatusBadge
            level={aspects.score >= 6 ? 'ok' : aspects.score >= 3 ? 'warn' : 'crit'}
            doctor={`ASPECTS ${aspects.score}/10 · ${aspects.deductions} deduction(s)`}
            patient={aspects.score >= 6 ? 'Most of the scanned area still looks normal' : 'The scan already shows a large area of damage'}
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="Region-by-region deduction — the ganglionic level is read at the basal ganglia, the supraganglionic level above them"
              columns={[
                { key: 'name', label: 'Region' },
                { key: 'level', label: 'Level' },
                { key: 'affected', label: 'Early ischaemic change' },
                { key: 'note', label: 'What to look for' },
              ]}
              rows={aspects.regions.map((r) => ({
                key: r.key,
                name: r.name,
                level: r.level,
                affected: r.affected ? 'yes — deduct 1' : 'no',
                note: r.note,
              }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>ASPECTS = 10 − (deductions)</div>
              <div>affected regions: {aspects.affectedText}</div>
              <div>
                = 10 − {aspects.deductions} = {aspects.score}
                {aspects.deductions === 0 ? '  (nothing visible: this does NOT mean no infarct)' : ''}
              </div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">
                ganglionic deductions {aspects.ganglionic} · supraganglionic deductions {aspects.supraganglionic}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <Bar value={aspects.score / 10} tone={aspects.score >= 6 ? 'ok' : aspects.score >= 3 ? 'warn' : 'crit'} label={`ASPECTS ${aspects.score} of 10 · 10 is a normal-appearing scan, 0 is diffuse MCA ischaemia`} />
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                ASPECTS ≥ 6 was the imaging inclusion criterion in the 2015 early-window thrombectomy trials (ESCAPE,
                EXTEND-IA and SWIFT PRIME used ≥ 6; REVASCAT used ≥ 7). It is an <span className="text-slate-200">early-window</span> criterion.
                SELECT2, ANGEL-ASPECT and TENSION (all 2023) then showed benefit from thrombectomy in large-core patients
                with ASPECTS 3-5, so a score below 6 is no longer an absolute exclusion — in the late window the decision
                is made on core volume and clinical-core mismatch, not on ASPECTS.
              </p>
            </div>

            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
              <span className="font-medium text-rose-200">Two honesty points about ASPECTS.</span> Its inter-rater
              reliability is only moderate: published κ values cluster in the 0.4-0.6 range on non-contrast CT and improve
              with CT-angiography source images, thinner slices and reader experience, so a one-point difference between
              two readers is ordinary and should not by itself drive a decision. And non-contrast CT is insensitive to
              ischaemia in the first hours: a score of 10 means "no early ischaemic change is visible to this reader on
              this scan at this moment", not "no infarct". Perfusion CT or diffusion MRI is what detects a core early —
              which is precisely why DAWN and DEFUSE-3 selected on core volume rather than on ASPECTS.
            </div>

            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">Why there is no "non-MCA territory" deduction here.</span> The
              original scale has exactly ten regions and every one of them lies inside the middle cerebral artery
              territory (Pexman 2001). Some summaries describe an additional deduction for ischaemic change outside the
              MCA territory; that belongs to the separate posterior-circulation score (pc-ASPECTS, which covers the
              thalami, midbrain, pons, cerebellum, occipital cortex and PCA territory), not to this one. Infarction in
              another territory is clinically important — it changes the vascular diagnosis and points at a different
              embolic source — but adding a deduction would silently change the meaning of a published number, so this
              page reports ASPECTS as ten regions of one territory and says so.
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Intravenous thrombolysis — one patient, two windows, four exclusions that separate them"
        subtitle={`Last known well ${lkwMin} minutes ago (${f1(ivt.hours)} h). Alteplase 0.9 mg/kg to 90 mg (NINDS 1995); tenecteplase 0.25 mg/kg to 25 mg as a single bolus (EXTEND-IA TNK 2018, AcT 2022).`}
        right={<StatusBadge level={ivt.verdict.tone} doctor={ivt.verdict.text} patient={ivt.eligible03 || ivt.eligible345 ? 'The clot-dissolving drug may still be possible — this is time-critical' : 'Too much time has passed for the clot-dissolving drug on these numbers'} />}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className={`rounded-lg border p-4 ${ivt.eligible03 ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">0 to 3 hours · NINDS 1995</div>
            <div className="mt-2 text-lg font-semibold text-slate-100">
              {ivt.window03 ? 'Inside the window' : 'Outside the window'}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              The original licence. The NINDS rt-PA trial enrolled patients within 3 hours of onset, treated with
              alteplase 0.9 mg/kg (maximum 90 mg, 10 % as a bolus over 1 minute and the remainder over 60 minutes), and
              found more patients with minimal or no disability at 3 months. In this window, age over 80, oral
              anticoagulant use, an NIHSS above 25 and the diabetes-plus-prior-stroke combination are
              <span className="text-slate-200"> not</span> exclusions — they are prognostic, not disqualifying.
            </p>
            <div className="mt-3 font-mono text-[10px] leading-relaxed text-slate-500">
              <div>requirement: hours since last known well ≤ 3</div>
              <div>this patient: {f1(ivt.hours)} h → {ivt.window03 ? 'meets it' : 'fails it'}</div>
            </div>
          </div>

          <div className={`rounded-lg border p-4 ${ivt.eligible345 ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">3 to 4.5 hours · ECASS III 2008</div>
            <div className="mt-2 text-lg font-semibold text-slate-100">
              {ivt.window345 ? (ivt.blocked === 0 ? 'Inside the window and unblocked' : `Inside the window but blocked by ${ivt.blocked} exclusion(s)`) : 'Outside the window'}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              ECASS III extended the window to 4.5 hours and, in doing so, added four exclusions on top of the 3-hour
              list. That is why the same patient can be treated at 2 h and refused at 4 h with identical imaging, identical
              examination and identical comorbidity. The difference is not biology; it is which trial's inclusion criteria
              the licence was written from.
            </p>
            <div className="mt-3 font-mono text-[10px] leading-relaxed text-slate-500">
              <div>requirement: 3 h &lt; hours ≤ 4.5 h AND none of the four extra exclusions</div>
              <div>this patient: {f1(ivt.hours)} h, {ivt.blocked} exclusion(s) met</div>
            </div>
          </div>
        </div>

        <DataTable
          caption="The four extended-window exclusions, applied individually. Every one of them comes from ECASS III (Hacke 2008); none of them is a 0-3 h exclusion."
          columns={[
            { key: 'rule', label: 'ECASS III exclusion' },
            { key: 'met', label: 'This patient' },
            { key: 'source', label: 'Where the input comes from' },
            { key: 'why', label: 'Why the trial excluded it' },
          ]}
          rows={ivt.exclusions.map((e) => ({
            key: e.key,
            rule: e.rule,
            met: e.met ? 'MET — would exclude at 3-4.5 h' : 'not met',
            source: e.source,
            why: e.key === 'age80'
              ? 'No patients over 80 were enrolled, so the extended window has no evidence base in them; age over 80 is not an exclusion in the 0-3 h window and is handled individually in most modern protocols.'
              : e.key === 'oac'
                ? 'Anticoagulated patients were excluded regardless of INR, so haemorrhage risk could not be quantified from the trial. Current practice looks at the agent, the last dose and drug-specific assays instead of a blanket rule.'
                : e.key === 'nihss25'
                  ? 'Very severe strokes were excluded because the absolute risk of symptomatic haemorrhage rises steeply with infarct volume; note that a high NIHSS is precisely the situation where thrombectomy is most effective.'
                  : 'The combination — not either factor alone — was excluded because of an excess of haemorrhage and poor outcome in earlier ECASS analyses. Diabetes alone, or a prior stroke alone, does not trigger this rule.',
          }))}
        />

        <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
          <div className="text-slate-500">the same patient, three clocks:</div>
          <div>
            at 150 min (2.5 h) → eligible in the 0-3 h window (NINDS 1995) regardless of age {age}, NIHSS {nihss.total}
            {' '}{oacUse ? 'with anticoagulation' : ''}{diabetes && priorStroke ? ' and diabetes with prior stroke' : ''}
          </div>
          <div>
            at 240 min (4.0 h) → {metExclusions.length === 0
              ? 'still eligible in the 3-4.5 h window (ECASS III 2008): none of the four extra exclusions is met'
              : `EXCLUDED in the 3-4.5 h window (ECASS III 2008) by: ${metExclusions.join('; ')}`}
          </div>
          <div>
            at {lkwMin} min ({f1(ivt.hours)} h, the current input) → {ivt.verdict.text}
          </div>
          <div className="mt-2 border-t border-slate-700/60 pt-2">alteplase = 0.9 mg/kg × {f1(weight)} kg = {f2(ivt.alteRaw)} mg → total {f1(ivt.alteTotal)} mg {ivt.alteCapped ? '(capped at 90 mg)' : '(under the 90 mg cap)'}</div>
          <div>  bolus = 10 % of {f2(ivt.alteTotal)} = {f2(ivt.alteBolus)} mg over 1 minute</div>
          <div>  infusion = 90 % of {f2(ivt.alteTotal)} = {f2(ivt.alteInfusion)} mg over 60 minutes</div>
          <div className="mt-1">tenecteplase = 0.25 mg/kg × {f1(weight)} kg = {f2(ivt.tnkRaw)} mg → {f1(ivt.tnkTotal)} mg as a single 5-10 second bolus {ivt.tnkCapped ? '(capped at 25 mg)' : '(under the 25 mg cap)'}</div>
          <div className="mt-1 text-slate-500">both caps bite at 100 kg; neither agent is dose-reduced for age.</div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
            <span className="font-medium text-slate-200">Beyond 4.5 hours — named, not computed.</span> Two trials moved
            the late window and both are reflected in the 2019 AHA/ASA guideline: WAKE-UP (Thomalla 2018) used
            DWI-FLAIR mismatch on MRI to treat patients with an unknown time of onset, and EXTEND (Campbell 2019) used
            perfusion mismatch out to 9 hours or on wake-up. Neither can be reconstructed from a single clock value —
            WAKE-UP needs two MRI sequences and their relationship, EXTEND needs a core and a perfusion lesion volume
            with their own thresholds — so this page refuses to guess and prints "outside the licensed window" instead.
            The consequence is that a patient this page marks ineligible may still be a candidate at a centre that can
            perform that imaging.
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
            <span className="font-medium text-slate-200">Choice of agent.</span> Tenecteplase 0.25 mg/kg was
            non-inferior to alteplase in AcT (2022) and produced better reperfusion before thrombectomy in EXTEND-IA TNK
            (2018); the 0.40 mg/kg dose tested in NOR-TEST showed no advantage over 0.25 mg/kg. A single bolus is easier
            in a transfer ambulance or on the way to the angiography suite, which is why many systems have switched. Where
            thrombolysis is indicated and the patient is also a thrombectomy candidate, IV thrombolysis must not delay
            arterial puncture.
          </div>
        </div>

        <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
          <span className="font-medium text-rose-200">Hard rules, and what this page does not screen for.</span>
          <span className="mt-1 block">
            Door-to-needle time is the modifiable variable: the accepted target is 60 minutes and the stroke-centre
            benchmark is 45 minutes (Target: Stroke phase II; Powers 2019). Every 15 minutes of delay costs measurable
            functional independence, and in a drip-and-ship pathway the transfer must not delay puncture at a
            thrombectomy-capable centre.
          </span>
          <span className="mt-2 block">
            Capillary glucose must be measured before the bolus, because hypoglycaemia mimics an acute stroke and is
            corrected in seconds. Glucose is the only laboratory result that must precede treatment — coagulation and
            platelet results should not be awaited unless there is a history of anticoagulant use, a bleeding disorder, or
            clinical suspicion of one.
          </span>
          <span className="mt-2 block">
            Absolute contraindications that this page does NOT evaluate, because none of them can be reduced to the sliders
            above: a recent intracranial haemorrhage; active internal bleeding or a bleeding diathesis; a platelet count
            below 100 × 10⁹/L; INR above 1.7; therapeutic low-molecular-weight heparin within 24 hours; a DOAC taken
            within 48 hours or with an elevated drug-specific assay; systolic blood pressure above 185 mmHg or diastolic
            above 110 mmHg that cannot be lowered safely (and below 180/105 mmHg for the following 24 hours); severe head
            trauma or a stroke within 3 months; intracranial or intraspinal surgery within 3 months; a structural cerebral
            vascular lesion or intracranial neoplasm; gastrointestinal malignancy or haemorrhage within 21 days; lumbar
            puncture within 7 days; aortic arch dissection; infective endocarditis; and seizure at onset with residual
            neurological impairment. Screening for these is a clinician's job with the patient, the drug history and the
            scan in front of them.
          </span>
        </div>
      </SectionCard>

      <SectionCard
        title="Mechanical thrombectomy — two published protocols, two different answers for this patient"
        subtitle="DAWN (Nogueira 2018, 6-24 h, clinical-core mismatch) and DEFUSE-3 (Albers 2018, 6-16 h, perfusion mismatch) are evaluated separately and shown side by side. Nothing is averaged."
        right={<StatusBadge level={evt.verdict.tone} doctor={evt.verdict.label} patient={evt.dawnOk || evt.defOk ? 'A clot-removal procedure may still be possible at this time point' : 'On these numbers a clot-removal procedure is outside the tested windows'} />}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <div className={`space-y-2 rounded-lg border p-4 ${evt.dawnOk ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">DAWN · 6-24 h · n = 206</div>
              <StatusBadge level={evt.dawnOk ? 'ok' : 'crit'} doctor={evt.dawnOk ? 'meets DAWN' : `fails DAWN`} patient={evt.dawnOk ? 'Meets the late-window criteria' : 'Does not meet these criteria'} />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Selection by <span className="text-slate-200">clinical-core mismatch</span>: a deficit that is more severe
              than the volume of already-dead tissue would predict. DAWN used no perfusion imaging at all — a core
              estimate plus the NIHSS — and expressed the mismatch as three age/NIHSS/core tiers.
            </p>
            <DataTable
              caption="Every DAWN criterion, evaluated on this record"
              columns={[
                { key: 'criterion', label: 'Criterion' },
                { key: 'shown', label: 'This patient' },
                { key: 'met', label: 'Met' },
              ]}
              rows={evt.dawn.map((c) => ({ key: c.key, criterion: c.criterion, shown: c.shown, met: c.met ? 'yes' : 'no' }))}
            />
            <div className="rounded-md border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[10px] leading-relaxed text-slate-300">
              <div>tier applied: {evt.dawnTier.text}</div>
              <div>core {f0(coreMl)} mL → {evt.dawnTier.met ? 'tier satisfied' : 'tier NOT satisfied'}</div>
              <div>fails: {evt.dawnFails.length === 0 ? 'nothing — DAWN includes this patient' : evt.dawnFails.join('; ')}</div>
            </div>
          </div>

          <div className={`space-y-2 rounded-lg border p-4 ${evt.defOk ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700/60 bg-slate-950/50'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">DEFUSE-3 · 6-16 h · n = 182</div>
              <StatusBadge level={evt.defOk ? 'ok' : 'crit'} doctor={evt.defOk ? 'meets DEFUSE-3' : `fails DEFUSE-3: ${evt.defFails.length > 0 ? evt.defFails[0] : '—'}`} patient={evt.defOk ? 'Meets the late-window criteria' : 'Does not meet these criteria'} />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Selection by <span className="text-slate-200">perfusion mismatch</span>: CT perfusion or MRI perfusion must
              show a hypoperfused volume at least 1.8 times the core, with at least 15 mL of salvageable difference. It
              says nothing about how severe the deficit is relative to the core.
            </p>
            <DataTable
              caption="Every DEFUSE-3 criterion, evaluated on this record"
              columns={[
                { key: 'criterion', label: 'Criterion' },
                { key: 'shown', label: 'This patient' },
                { key: 'met', label: 'Met' },
              ]}
              rows={evt.defuse.map((c) => ({ key: c.key, criterion: c.criterion, shown: c.shown, met: c.met ? 'yes' : 'no' }))}
            />
            <div className="rounded-md border border-slate-700/60 bg-slate-950/60 p-3 font-mono text-[10px] leading-relaxed text-slate-300">
              <div>mismatch volume = {hypoMl} − {coreMl} = {f0(evt.mismatchVol)} mL (≥ 15 required)</div>
              <div>mismatch ratio = {hypoMl} ÷ {coreMl} = {evt.ratio === null ? 'undefined (core 0 mL)' : f2(evt.ratio)} (≥ 1.8 required)</div>
              <div>fails: {evt.defFails.length === 0 ? 'nothing — DEFUSE-3 includes this patient' : evt.defFails.join('; ')}</div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-[11px] leading-relaxed text-amber-100">
          <span className="font-medium text-amber-200">Why they can disagree, and what follows from it.</span>
          {evt.verdict.agree
            ? ' On this record the two protocols happen to reach the same conclusion, but they are not asking the same question, so agreement here is not agreement in principle. Move the clock or the core volume and they separate.'
            : ` On this record they disagree: ${evt.verdict.label}.`}
          <span className="mt-2 block">
            They differ in three ways that matter. The <span className="font-medium">window</span> is 6-24 h in DAWN and
            6-16 h in DEFUSE-3 — so between hour 16 and hour 24 DEFUSE-3 does not merely disagree, it has no evidence
            base at all, and quoting it there is a category error rather than a difference of opinion. The
            <span className="font-medium"> imaging</span> is clinical-core mismatch (a core estimate plus the NIHSS) in
            DAWN and perfusion mismatch (hypoperfused volume against core) in DEFUSE-3, so the two trials measured
            different things and enrolled different brains. And the <span className="font-medium">pre-stroke function
            </span> requirement is mRS 0-1 in DAWN but 0-2 in DEFUSE-3, so a patient with slight pre-stroke disability
            belongs to one evidence base and not the other.
          </span>
          <span className="mt-2 block">
            The consequence is that the answer genuinely depends on which protocol the treating centre follows. Both are
            endorsed by the 2019 AHA/ASA guideline (Powers 2019) at class I, level A, each on its own criteria — the
            guideline does not rank them, because no trial has compared them head to head. The honest statement to a
            family at hour 18 is not "the evidence says yes" or "the evidence says no"; it is that this patient sits
            between two evidence bases and the decision is a local-protocol decision informed by the scan.
          </span>
          <span className="mt-2 block font-mono text-[10px] text-amber-200/90">
            worked disagreement, same patient: at hour 18 with a 45 mL core, DAWN's third tier (age under 80, NIHSS ≥ 20,
            core &lt; 51 mL) still includes the patient, while DEFUSE-3 does not cover hour 18 at all. Lower the NIHSS to
            16 and the same 45 mL core also fails DAWN, because 45 ≥ 31 and the ≥ 20 tier no longer applies. One
            examination finding, two different verdicts, no change in the scan.
          </span>
        </div>

        <DataTable
          caption="Published functional independence at 90 days (mRS 0-2). Every percentage in this table is a COHORT AVERAGE from a selected trial population, not a prediction for this patient. NNT = 100 ÷ absolute difference in percentage points, computed here."
          columns={[
            { key: 'trial', label: 'Trial' },
            { key: 'window', label: 'Window' },
            { key: 'n', label: 'n', align: 'right' },
            { key: 'evtPct', label: 'mRS 0-2, thrombectomy', align: 'right' },
            { key: 'medPct', label: 'mRS 0-2, medical therapy', align: 'right' },
            { key: 'arr', label: 'Absolute difference', align: 'right' },
            { key: 'nnt', label: 'NNT for independence', align: 'right' },
          ]}
          rows={[
            { key: 'dawn', trial: 'DAWN (Nogueira 2018)', window: '6-24 h', n: DAWN_RATE.n, evtPct: `${DAWN_RATE.evt} %`, medPct: `${DAWN_RATE.med} %`, arr: `${evt.dawnArr} points`, nnt: evt.dawnNnt === null ? '—' : f1(evt.dawnNnt) },
            { key: 'defuse', trial: 'DEFUSE-3 (Albers 2018)', window: '6-16 h', n: DEFUSE3_RATE.n, evtPct: `${DEFUSE3_RATE.evt} %`, medPct: `${DEFUSE3_RATE.med} %`, arr: `${evt.defArr} points`, nnt: evt.defNnt === null ? '—' : f1(evt.defNnt) },
            { key: 'hermes', trial: 'HERMES pooled early window (Saver 2016)', window: 'under 6 h', n: HERMES_RATE.n, evtPct: `${HERMES_RATE.evt} %`, medPct: `${HERMES_RATE.med} %`, arr: `${evt.hermesArr} points`, nnt: evt.hermesNnt === null ? '—' : f1(evt.hermesNnt) },
          ]}
        />

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            <div className="text-slate-500">how the NNT above is derived, long-hand:</div>
            <div>DAWN = 100 ÷ ({DAWN_RATE.evt} − {DAWN_RATE.med}) = 100 ÷ {evt.dawnArr} = {evt.dawnNnt === null ? '—' : f2(evt.dawnNnt)}</div>
            <div>DEFUSE-3 = 100 ÷ ({DEFUSE3_RATE.evt} − {DEFUSE3_RATE.med}) = 100 ÷ {evt.defArr} = {evt.defNnt === null ? '—' : f2(evt.defNnt)}</div>
            <div>HERMES = 100 ÷ ({HERMES_RATE.evt} − {HERMES_RATE.med}) = 100 ÷ {evt.hermesArr} = {evt.hermesNnt === null ? '—' : f2(evt.hermesNnt)}</div>
            <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-500">
              DAWN's own published NNT was {f1(DAWN_PUBLISHED_NNT)} — a different number, because it was calculated for
              improving the mRS by at least one point (an ordinal shift), not for crossing into functional independence.
              The two are not interchangeable and quoting either one as "the NNT" hides which outcome was measured.
            </div>
            <div className="mt-1 text-slate-500">
              90-day mortality: DAWN {DAWN_RATE.mortalityEvt} % vs {DAWN_RATE.mortalityMed} %; DEFUSE-3 {DEFUSE3_RATE.mortalityEvt} % vs {DEFUSE3_RATE.mortalityMed} %.
              Symptomatic intracranial haemorrhage in DAWN: {DAWN_RATE.sichEvt} % with thrombectomy vs {DAWN_RATE.sichMed} % with medical therapy.
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-4">
            <Bar value={DAWN_RATE.evt / 100} tone="ok" label={`DAWN, thrombectomy arm: ${DAWN_RATE.evt} % functionally independent at 90 days (cohort average, n = ${DAWN_RATE.n})`} />
            <Bar value={DAWN_RATE.med / 100} tone="info" label={`DAWN, medical therapy arm: ${DAWN_RATE.med} % (cohort average)`} />
            <Bar value={DEFUSE3_RATE.evt / 100} tone="ok" label={`DEFUSE-3, thrombectomy arm: ${DEFUSE3_RATE.evt} % (cohort average, n = ${DEFUSE3_RATE.n})`} />
            <Bar value={DEFUSE3_RATE.med / 100} tone="info" label={`DEFUSE-3, medical therapy arm: ${DEFUSE3_RATE.med} % (cohort average)`} />
            <p className="pt-1 text-[11px] leading-relaxed text-slate-500">
              This is one of the largest treatment effects in acute medicine, and it must be handed over as a cohort
              average, never as a promise. The percentages describe patients who reached an angiography suite inside these
              windows with these imaging characteristics, were well enough to be randomised, and were treated by
              experienced operators. An individual benefit depends on collateral circulation, where the core already is,
              age, comorbidity, pre-stroke function, anaesthetic course and how many minutes elapse before reperfusion.
              It is also a distribution, not a coin flip: the trials' primary analysis was an ordinal shift across all
              seven mRS levels, because the value of moving from 5 to 4 is real even though it is not "independence".
            </p>
          </div>
        </div>

        <div className="border-t border-slate-700/60 pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-slate-100">Outcome anchor — the modified Rankin Scale</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                mRS ≤ 2 at 90 days — functional independence — is the primary binary endpoint of nearly every acute stroke
                trial quoted on this page. Pre-stroke mRS is also an inclusion criterion: ≤ 1 for DAWN, ≤ 2 for DEFUSE-3.
              </p>
            </div>
            <StatusBadge level={prestrokeMrs <= 1 ? 'ok' : prestrokeMrs <= 2 ? 'warn' : 'crit'} doctor={`pre-stroke mRS ${prestrokeMrs} — DAWN ${prestrokeMrs <= 1 ? 'allows' : 'excludes'}, DEFUSE-3 ${prestrokeMrs <= 2 ? 'allows' : 'excludes'}`} patient={`Before this event, the level of independence was ${prestrokeMrs}`} />
          </div>

          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <DataTable
              caption="Full descriptor text, 0 to 6. Level 6 is death, which is why an ordinal shift analysis counts survival as part of the outcome."
              columns={[
                { key: 'score', label: 'mRS', align: 'right' },
                { key: 'descriptor', label: 'Descriptor' },
                { key: 'use', label: 'How trials use it' },
                { key: 'here', label: 'This patient' },
              ]}
              rows={MRS_LEVELS.map((m) => ({
                key: m.key,
                score: m.score,
                descriptor: m.descriptor,
                use: m.score <= 2 ? 'functional independence — the primary binary endpoint' : m.score === 6 ? 'death' : 'dependent; contributes to the ordinal shift',
                here: m.score === prestrokeMrs ? '← pre-stroke level' : '',
              }))}
            />
            <div className="space-y-2">
              <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
                <span className="font-medium text-slate-200">The inter-rater problem is real.</span> Unstructured mRS
                assessment — a clinician's global impression recorded on a ward round — gives only fair-to-moderate
                agreement between raters, and it drifts systematically towards a worse score when the rater knows the
                treatment allocation or the imaging. The structured mRS interview (Wilson 2002) exists for exactly this
                reason: it asks a fixed set of questions about symptoms, daily activities, walking, assistance and
                dependency, and it improves agreement substantially. Trials use centrally adjudicated structured
                assessment, which is one reason trial mRS rates are not directly comparable with registry mRS rates
                collected unstructured.
              </div>
              <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 text-[11px] leading-relaxed text-slate-400">
                <span className="font-medium text-slate-200">Why the pre-stroke value is on this page.</span> Pre-stroke
                mRS {prestrokeMrs} ({mrsRow.descriptor.toLowerCase()}) does two jobs here. It is an eligibility criterion
                for both trials above, and it is the baseline a 90-day score has to be compared against: a patient who
                was already mRS 3 and ends at mRS 3 has not deteriorated, while the same end-point in a patient who was
                mRS 0 is a devastating outcome. Recording a 90-day mRS without knowing the pre-stroke value is a common
                and consequential error, and it is also why both trials excluded moderate pre-stroke disability — their
                results simply do not apply to that population.
              </div>
              {isDoctor ? (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Also relevant to the decision above and not modelled here: the 2023 large-core trials (SELECT2,
                  ANGEL-ASPECT, TENSION) enrolled patients with ASPECTS 3-5 or a core up to about 100 mL and still showed
                  benefit, so neither DAWN's nor DEFUSE-3's core ceiling should be read as a physiological limit on
                  thrombectomy. What has not been tested is thrombectomy in patients with a large core AND a late window
                  AND poor collaterals, which is where the two bodies of evidence stop helping.
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  The score used to describe recovery after a stroke has seven levels, from no symptoms at all to death.
                  It is not a memory test and it is not a scan: it is a structured conversation about what the person can
                  actually do for themselves. Recovery is measured this way because being able to look after your own
                  affairs is what most people care about most.
                </p>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Intracerebral haemorrhage — ABC/2 volume, then the ICH score"
        subtitle="Volume by Kothari 1996 (ABC/2). ICH score by Hemphill 2001, derivation cohort n = 629; the 30-day mortality rates are transcribed from its published table and are cohort averages."
        right={<StatusBadge level={ich.mortality >= 72 ? 'crit' : ich.mortality >= 26 ? 'warn' : 'info'} doctor={`ICH score ${ich.raw}/6 possible → tabled 30-day mortality ${ich.mortality} % (cohort average)`} patient={`This describes a group of similar patients: about ${ich.mortality} in every 100 did not survive the first month`} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-500">ABC/2, in centimetres, giving millilitres:</div>
              <div>A (largest axial diameter) = {f1(ichA)} cm</div>
              <div>B (perpendicular to A, same slice) = {f1(ichB)} cm</div>
              <div>C (slices containing blood × slice thickness) = {f1(ichC)} cm</div>
              <div className="mt-1">volume = {f1(ichA)} × {f1(ichB)} × {f1(ichC)} ÷ 2 = {f1(ich.volume)} mL</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">
                {f1(ich.volume)} mL {ich.volume >= 30 ? '≥ 30 mL → 1 point' : '< 30 mL → 0 points'}
              </div>
              <div className="text-slate-500">ellipsoid check: π/6 = 0.524, so ÷ 2 = 0.500 is a 4.5 % simplification</div>
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">What ABC/2 assumes, and when it is wrong.</span> The formula is
              the volume of an ellipsoid with the constant simplified: 4/3 × π × A/2 × B/2 × C/2, i.e. π/6 ≈ 0.524
              replaced by 1/2. That is only accurate if the haematoma is genuinely ellipsoid. In irregular, multilobulated,
              septated or fragmented bleeds — and in bleeds with substantial intraventricular, subdural or subarachnoid
              extension — ABC/2 can differ from planimetric (slice-by-slice) measurement by 20 % or more. That error band
              is larger than the margin around the 30 mL threshold, so the point this patient scores can be an artefact of
              the measurement method rather than a fact about the bleed. C is also the weakest of the three: thick slices,
              or a scan that does not cover the haematoma's full craniocaudal extent, will underestimate it.
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="ICH score components. GCS is the only item worth 2 points, which makes it the least stable part of the score: sedation, intubation, alcohol, drugs and the post-ictal state all lower it."
              columns={[
                { key: 'item', label: 'Component' },
                { key: 'shown', label: 'This patient' },
                { key: 'points', label: 'Points', align: 'right' },
                { key: 'note', label: 'Note' },
              ]}
              rows={ich.rows.map((r) => ({ key: r.key, item: r.item, shown: r.shown, points: r.points, note: r.note }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>ICH score = {ich.rows.map((r) => String(r.points)).join(' + ')} = {ich.raw}</div>
              <div>
                published table covers 0-5 → {ich.offTable
                  ? `raw total ${ich.raw} is off the table (no patient with this combination was reported in the derivation cohort); shown clamped to ${ich.score}`
                  : `looked up at ${ich.score} → 30-day mortality ${ich.mortality} %`}
              </div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">theoretical maximum is 6 (GCS 3-4 = 2 points plus the four 1-point items)</div>
            </div>
            <Bar value={Math.min(ich.raw / 6, 1)} tone={ich.mortality >= 72 ? 'crit' : ich.mortality >= 26 ? 'warn' : 'info'} label={`ICH score ${ich.raw} of a maximum 6 points — the published mortality table stops at 5`} />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            caption="30-day mortality by ICH score — Hemphill 2001, Stroke 2001;32:891-897, n = 629. Cohort averages from a 2001 derivation cohort, not individual predictions."
            columns={[
              { key: 'score', label: 'ICH score', align: 'right' },
              { key: 'pct', label: '30-day mortality', align: 'right' },
              { key: 'cell', label: 'Derivation-cohort cell' },
              { key: 'here', label: 'This patient' },
            ]}
            rows={ICH_MORTALITY.map((r) => ({
              key: r.key,
              score: r.score,
              pct: `${r.pct} %`,
              cell: r.sparse
                ? 'sparse — few patients, wide interval, do not quote to one decimal place'
                : r.score === 0
                  ? 'no deaths observed in the derivation cohort'
                  : 'adequately populated in the derivation cohort',
              here: r.score === ich.score ? (ich.offTable ? '← clamped here' : '← here') : '',
            }))}
          />
          <div className="space-y-3">
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-[11px] leading-relaxed text-amber-100">
              <span className="font-medium text-amber-200">The jump from 26 % to 72 % is a small-cell artefact.</span> That
              step is the steepest in the table and it is not a biological cliff. The derivation cohort of 629 patients
              thins out sharply as the score rises, so the 72 %, 97 % and 100 % cells rest on few patients and carry wide
              intervals; validation cohorts reproduce the ordering of the scores much more reliably than they reproduce the
              size of that particular step. Read the score as "monotonically worse as it rises", never as a percentage you
              can promise a family. Where the cell is sparse, this table says so rather than hiding it behind a number.
            </div>
            <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
              <span className="font-medium text-rose-200">Never use this score in the first 72 hours to triage a decision to
              withdraw or limit life-sustaining treatment.</span> Early death after ICH is strongly driven by
              treatment-limitation decisions, and the score was derived in a cohort where those decisions were already being
              made. Using it to decide who receives full care therefore manufactures the mortality it predicts — the
              self-fulfilling loop described by Becker (2006). The 2022 AHA/ASA intracerebral haemorrhage guideline
              (Greenberg 2022) is explicit that the ICH score must not be used alone to predict death or functional
              outcome, and that new prognostic information should be allowed to accumulate before an irreversible decision
              is taken. A score of {ich.raw} here is an input to a conversation over days, not a verdict tonight.
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">What the score does not tell you.</span> It predicts 30-day
              mortality and nothing else: nothing about functional recovery in survivors, nothing about the site-specific
              decisions that actually drive management. A cerebellar haemorrhage over roughly 3 cm with brainstem
              compression or obstructive hydrocephalus is a surgical emergency whatever the score; deep bleeds with
              intraventricular extension were the population studied in the minimally invasive surgery and intraventricular
              thrombolysis trials; a lobar bleed in an older patient raises cerebral amyloid angiopathy and a different
              recurrence risk; any patient on warfarin or a DOAC needs immediate reversal, which changes the prognosis more
              than the score does. None of that is represented by five inputs.
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Status epilepticus — ILAE 2015 stages, and the weight-based doses that belong to each"
        subtitle={`Seizure clock ${seizureMin} minutes · ${se.type.name.toLowerCase()} · t1 = ${se.t1} min${se.t2 === null ? ', no t2 defined by the ILAE for this seizure type' : `, t2 = ${se.t2} min`} · weight ${f1(weight)} kg`}
        right={<StatusBadge level={se.stage.tone} doctor={se.stage.label} patient={seizureMin < se.t1 ? 'The seizure has not yet reached the point where it is treated as an emergency in itself' : 'This has gone on long enough to be treated as a medical emergency'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="ILAE 2015 operational stages (Trinka 2015). t1 is when a seizure is abnormally prolonged and treatment should start; t2 is when the risk of long-term neuronal injury begins. Refractory status is defined by treatment failure, not by the clock."
              columns={[
                { key: 'stage', label: 'Stage' },
                { key: 'time', label: 'Time point' },
                { key: 'reached', label: 'Reached' },
                { key: 'action', label: 'Action at this stage' },
              ]}
              rows={[
                { key: 's0', stage: 'Ongoing seizure', time: '0 min', reached: 'yes', action: 'Airway, breathing, circulation; capillary glucose; IV access; lateral positioning. The clock runs from seizure onset, not from arrival.' },
                {
                  key: 's1', stage: 'Early status — initial therapy stage',
                  time: `t1 = ${se.t1} min for ${se.type.name.toLowerCase()}`,
                  reached: seizureMin >= se.t1 ? 'yes' : 'not yet',
                  action: se.ivAccess ? `lorazepam ${f1(se.loraz)} mg IV (0.1 mg/kg to a 4 mg single-dose maximum), repeatable once after 5-10 minutes` : `no IV access: midazolam ${se.midazolamIm} mg IM (RAMPART 2012) — do not spend minutes hunting a vein`,
                },
                {
                  key: 's2', stage: 'Established status',
                  time: se.t2 === null ? 'not defined by the ILAE for absence status' : `t2 = ${se.t2} min`,
                  reached: se.pastT2 === null ? 'undefined' : (se.pastT2 ? 'yes' : 'not yet'),
                  action: 'Second-line agent now, in full dose, rather than a third benzodiazepine. Continuous or repeated EEG if the examination cannot be trusted.',
                },
                { key: 's3', stage: 'Refractory status', time: 'treatment failure, not a clock time', reached: secondLineFailed ? 'yes' : 'not yet', action: 'Anaesthetic infusion with continuous EEG, in a unit that can support the airway and the circulation.' },
                { key: 's4', stage: 'Super-refractory status', time: '≥ 24 h after anaesthetic onset, or recurrence on withdrawal', reached: 'not modelled here', action: 'Full aetiology search — autoimmune and paraneoplastic encephalitis, infection, structural lesion, toxin — and specialist centre referral.' },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>seizure clock = {seizureMin} min</div>
              <div>t1 ({se.type.name.toLowerCase()}) = {se.t1} min → {seizureMin >= se.t1 ? 'passed' : 'not reached'}</div>
              <div>t2 = {se.t2 === null ? 'not defined for this seizure type' : `${se.t2} min → ${se.pastT2 ? 'passed' : 'not reached'}`}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">lorazepam = 0.1 mg/kg × {f1(weight)} kg = {f1(se.lorazRaw)} mg</div>
              <div>  single-dose cap = 4 mg → give {f1(se.loraz)} mg {se.lorazCapped ? '(cap applies above 40 kg)' : '(under the cap)'}</div>
              <div>midazolam IM = {se.midazolamIm} mg ({weight >= 40 ? '10 mg at ≥ 40 kg' : '5 mg at 13-40 kg'})</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">{se.chosen.name} = {se.chosen.mgPerKg} mg/kg × {f1(weight)} kg = {f0(se.chosen.raw)} mg → {f0(se.chosen.dose)} mg{se.chosen.capped ? ' (capped)' : ' (under the cap)'}</div>
              {se.chosen.minMinutes === null ? null : (
                <div>  at ≤ {se.chosen.rateCapPerMin} mg PE/min → minimum infusion time = {f0(se.chosen.dose)} ÷ {se.chosen.rateCapPerMin} = {f1(se.chosen.minMinutes)} min</div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <DataTable
              caption="Second-line choice. ESETT (Kaplar 2019, n = 400 including a placebo arm) compared these three head to head in convulsive status after a benzodiazepine: cessation at 20 minutes was 47 %, 45 % and 46 % against 24 % on placebo — no meaningful difference between them. The choice is driven by comorbidity, interactions and logistics, not by efficacy."
              columns={[
                { key: 'agent', label: 'Agent' },
                { key: 'dose', label: 'Dose for this weight' },
                { key: 'eset', label: 'ESETT cessation', align: 'right' },
                { key: 'avoid', label: 'Think twice when' },
              ]}
              rows={se.arms.map((a) => ({
                key: a.key,
                agent: a.chosen ? `▸ ${a.name}` : a.name,
                dose: `${a.mgPerKg} mg/kg × ${f1(weight)} = ${f0(a.raw)} mg → ${f0(a.dose)} mg${a.capped ? ` (capped at ${a.capMg} mg)` : ''}`,
                eset: `${a.response} %`,
                avoid: a.avoid,
              }))}
            />
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              {se.arms.map((a) => (
                <Bar key={a.key} value={a.response / 100} tone={a.chosen ? 'ok' : 'info'} label={`${a.name}: ${a.response} % seizure cessation at 20 min (ESETT cohort average)`} />
              ))}
              <Bar value={24 / 100} tone="warn" label="ESETT placebo arm: 24 % (cohort average) — the gap that proves a second-line agent is needed" />
              <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                {se.nextStep}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-500">
                The commonest process failure in status epilepticus is not the wrong drug: it is repeated benzodiazepine
                doses and an under-dosed second-line agent. Two benzodiazepine attempts is the ceiling; after that the
                accumulating sedation obscures the examination and delays the drug that actually stops the seizure. Give the
                second-line agent at full weight-based dose, and remember that the caps above are absolute maxima, not
                targets — {se.chosen.name} at {f1(weight)} kg is {f0(se.chosen.dose)} mg, not the uncapped per-kilogram
                figure of {f0(se.chosen.raw)} mg.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-[11px] leading-relaxed text-rose-100">
            <span className="font-medium text-rose-200">Thiamine and glucose come before anything else when the cause is
            unknown.</span> Check a capillary glucose immediately: hypoglycaemia causes seizures and is corrected in
            seconds, and no anticonvulsant will fix it. Give IV thiamine 100-250 mg before or alongside any dextrose in
            anyone who may be thiamine depleted — alcohol use disorder, malnutrition, bariatric surgery, prolonged
            vomiting, malignancy, dialysis — because a glucose load given first can precipitate Wernicke encephalopathy.
            Then work through sodium, calcium, magnesium, sepsis, a structural lesion, drug toxicity and withdrawal, and
            eclampsia in pregnancy (which is treated with magnesium sulfate, not with this pathway). Labelling an episode
            idiopathic before that search is the error this callout exists to prevent.
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-4 text-[11px] leading-relaxed text-slate-400">
            <span className="font-medium text-slate-200">Third line, and why its doses are not computed here.</span>
            Refractory status epilepticus — failure of a benzodiazepine and one second-line agent — is treated with an
            anaesthetic infusion and continuous EEG: midazolam (0.2 mg/kg bolus, then about 0.05-2 mg/kg/h), propofol
            (1-3 mg/kg bolus, then about 20-200 µg/kg/min, with propofol infusion syndrome the limiting risk at higher
            doses or beyond about 48 hours), thiopental or pentobarbital (5-15 mg/kg bolus then 0.5-5 mg/kg/h), or
            ketamine (1-3 mg/kg then 0.5-7 mg/kg/h, used later in the sequence because NMDA receptors are up-regulated in
            prolonged status). These are the ranges in the Neurocritical Care Society guideline (Brophy 2012). Titration
            is to EEG seizure suppression or burst suppression, typically maintained for 24-48 hours after the last
            electrographic seizure — not to a weight-based target — so printing a computed milligram figure here would be a
            false precision. Intubation, circulatory support and infection surveillance are mandatory alongside them.
            {isDoctor ? ' Also do not mistake subtle motor status or non-convulsive status in an obtunded patient for a post-ictal state: continuous EEG is the only reliable discriminator, and it changes management in a substantial minority of unexplained coma.' : ''}
          </div>
        </div>
      </SectionCard>

      {/* @@SECTIONS@@ */}
    </PageShell>
  );
}


