import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar, DataTable } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

/**
 * Neuro-Degenerative Tracker — longitudinal progression modelling for three
 * distinct neurodegenerative phenotypes, each with its own validated scale:
 *
 *   ALS          ALSFRS-R (0–48, 12 items × 0–4) + rate of decline ΔFS
 *   Alzheimer's  CDR-SB (0–18), MMSE (0–30), ADAS-Cog11 (0–70) + AT(N) profile
 *   Parkinson's  MDS-UPDRS Part III (0–72), Hoehn & Yahr, levodopa-equivalent
 *                daily dose using Tomlinson 2010 conversion factors
 *
 * The slope is an ordinary least-squares fit over the recorded visits — it is
 * an empirical rate, not a prognostic model. Extrapolation beyond the observed
 * window is flagged as such, because neurodegeneration is neither linear nor
 * stationary. Predicted FVC values must come from the pulmonary laboratory's
 * own GLI-2012 reference set; this page consumes the % predicted it is given
 * rather than re-deriving a predicted volume.
 */

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f4 = (n) => Number(n).toFixed(4);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const TRACKS = {
  als: {
    key: 'als',
    label: 'Amyotrophic lateral sclerosis (ALS)',
    scale: 'ALSFRS-R',
    scaleRange: [0, 48],
    direction: 'lower-is-worse',
    domains: ['Bulbar (speech, salivation, swallowing)', 'Fine motor (writing, cutting food, dressing)', 'Gross motor (walking, stairs)', 'Respiratory (orthopnoea, dyspnoea, insufflation)'],
    visits: [
      { month: 0, total: 48, domains: [12, 12, 12, 12], fvcPct: 96, weightKg: 78.0, note: 'Symptom onset (right foot drop). No functional loss yet.' },
      { month: 3, total: 44, domains: [11, 11, 11, 11], fvcPct: 92, weightKg: 76.4, note: 'First clinic visit. Slurred speech noticed by family.' },
      { month: 6, total: 39, domains: [9, 10, 10, 10], fvcPct: 85, weightKg: 74.1, note: 'Riluzole started. Tripping on stairs, needs rail.' },
      { month: 9, total: 35, domains: [8, 9, 9, 9], fvcPct: 78, weightKg: 71.2, note: 'Ankle-foot orthosis. Handwriting illegible.' },
      { month: 12, total: 31, domains: [7, 8, 8, 8], fvcPct: 71, weightKg: 68.5, note: 'Dysphagia to solids; dietitian input, 500 kcal/day deficit.' },
      { month: 18, total: 25, domains: [5, 7, 7, 6], fvcPct: 58, weightKg: 64.0, note: 'Orthopnoea, morning headache. SNIP 48 cmH₂O.' },
      { month: 24, total: 20, domains: [4, 6, 6, 4], fvcPct: 47, weightKg: 61.2, note: 'FVC below 50 % predicted — NIV assessment triggered.' },
    ],
    threshold: { value: 30, label: 'ALSFRS-R ≤ 30 (advanced functional loss)' },
    extraThreshold: { value: 50, label: 'FVC < 50 % predicted (NIV indication)' },
  },
  ad: {
    key: 'ad',
    label: 'Alzheimer disease — early symptomatic',
    scale: 'CDR-SB',
    scaleRange: [0, 18],
    direction: 'higher-is-worse',
    domains: ['Memory', 'Orientation', 'Judgement & problem solving', 'Community affairs', 'Home & hobbies', 'Personal care'],
    visits: [
      { month: 0, total: 1.0, domains: [1.0, 0, 0, 0, 0, 0], mmse: 25, adas: 19.0, note: 'MCI due to AD, biomarker-confirmed. Lives independently, works part-time.' },
      { month: 6, total: 1.4, domains: [1.0, 0.5, 0, 0, 0, 0], mmse: 24, adas: 21.0, note: 'Missed two appointments; using a written list for the first time.' },
      { month: 12, total: 1.9, domains: [1.0, 0.5, 0.5, 0.5, 0.5, 0], mmse: 24, adas: 22.0, note: 'Stopped driving after a near-miss. Finances handed to spouse.' },
      { month: 18, total: 2.5, domains: [1.5, 0.5, 0.5, 0.5, 0.5, 0], mmse: 23, adas: 24.0, note: 'Repeats questions within an hour; still manages personal care.' },
      { month: 24, total: 3.0, domains: [1.5, 0.5, 0.5, 0.5, 0.5, 0.5], mmse: 22, adas: 25.5, note: 'Crosses the mild-dementia boundary; needs prompting to dress for weather.' },
    ],
    threshold: { value: 4.5, label: 'CDR-SB ≥ 4.5 (moderate dementia)' },
  },
  pd: {
    key: 'pd',
    label: "Parkinson disease — idiopathic",
    scale: 'MDS-UPDRS Part III (off-medication)',
    scaleRange: [0, 72],
    direction: 'higher-is-worse',
    domains: ['Bradykinesia', 'Rigidity', 'Tremor', 'Axial (gait, posture, speech)'],
    visits: [
      { month: 0, total: 22, domains: [9, 6, 5, 2], ledD: 300, hy: 2.0, note: 'Diagnosis. Asymmetric right-sided rest tremor, good levodopa response.' },
      { month: 24, total: 28, domains: [11, 8, 6, 3], ledD: 450, hy: 2.0, note: 'Stable on levodopa/carbidopa + entacapone. Hyposmia, constipation.' },
      { month: 48, total: 34, domains: [13, 9, 7, 5], ledD: 600, hy: 2.5, note: 'First wearing-off in the late afternoon. Pramipexole added.' },
      { month: 72, total: 41, domains: [15, 11, 8, 7], ledD: 850, hy: 3.0, note: 'Motor fluctuations ≥2 h off-time daily. Peak-dose dyskinesia appears.' },
      { month: 96, total: 48, domains: [17, 13, 9, 9], ledD: 1100, hy: 3.0, note: 'Freezing of gait on turning. RBD confirmed on polysomnography.' },
    ],
    threshold: { value: 40, label: 'MDS-UPDRS III ≥ 40 off-medication (advanced-motor-therapy review)' },
  },
};

/** Ordinary least squares over (month, score) — pure reduce, no mutation. */
const scoreOf = (v) => v.total;

function ols(points, valueOf) {
  const n = points.length;
  const acc = points.reduce(
    (a, p, i) => ({
      sx: a.sx + i, sy: a.sy + valueOf(p), sxx: a.sxx + i * i, sxy: a.sxy + i * valueOf(p),
    }),
    { sx: 0, sy: 0, sxx: 0, sxy: 0 },
  );
  const denom = n * acc.sxx - acc.sx * acc.sx;
  const slopePerIndex = denom === 0 ? 0 : (n * acc.sxy - acc.sx * acc.sy) / denom;
  const intercept = (acc.sy - slopePerIndex * acc.sx) / n;
  const fitted = points.map((p, i) => intercept + slopePerIndex * i);
  const resid = points.reduce((a, p, i) => a + (valueOf(p) - fitted[i]) ** 2, 0);
  const mean = acc.sy / n;
  const ssTot = points.reduce((a, p) => a + (valueOf(p) - mean) ** 2, 0);
  return {
    slopePerIndex, intercept,
    r2: ssTot > 0 ? 1 - resid / ssTot : 0,
    rmse: Math.sqrt(resid / Math.max(1, n - 2)),
  };
}

/* ------------------------------------------------------------ ALS specifics */

/**
 * Tomlinson 2010 levodopa-equivalent conversion factors.
 * Agonists and adjuncts are expressed as mg of levodopa per mg (or unit) of drug.
 */
const LEDD_FACTORS = [
  { drug: 'Levodopa (standard release)', factor: 1, basis: 'reference' },
  { drug: 'Levodopa controlled-release', factor: 0.75, basis: 'reduced bioavailability' },
  { drug: 'Entacapone', factor: 0, basis: '×1.33 multiplier applied to the levodopa dose, not an additive' },
  { drug: 'Pramipexole', factor: 100, basis: '1 mg pramipexole = 100 mg levodopa' },
  { drug: 'Ropinirole', factor: 20, basis: '1 mg ropinirole = 20 mg levodopa' },
  { drug: 'Rotigotine patch', factor: 30, basis: '1 mg/24 h rotigotine = 30 mg levodopa' },
  { drug: 'Apomorphine (SC)', factor: 30, basis: '1 mg apomorphine = 30 mg levodopa' },
  { drug: 'Piribedil', factor: 30, basis: '1 mg piribedil = 30 mg levodopa' },
  { drug: 'Rasagiline / selegiline', factor: 100, basis: 'fixed 100 mg per day' },
  { drug: 'Amantadine', factor: 100, basis: 'fixed 100 mg per day' },
];

const PD_REGIMEN = [
  { drug: 'Levodopa/carbidopa standard', mg: 600, kind: 'levodopa', cr: false, entacapone: true },
  { drug: 'Pramipexole ER', mg: 3.15, kind: 'agonist' },
  { drug: 'Rasagiline', mg: 1, kind: 'maob' },
  { drug: 'Amantadine', mg: 200, kind: 'amantadine' },
];

function leddFrom(regimen) {
  return regimen.reduce((total, r) => {
    if (r.kind === 'levodopa') {
      const base = r.mg * (r.cr ? 0.75 : 1) * (r.entacapone ? 1.33 : 1);
      return total + base;
    }
    if (r.kind === 'maob' || r.kind === 'amantadine') return total + 100;
    if (r.drug.startsWith('Pramipexole')) return total + r.mg * 100;
    if (r.drug.startsWith('Ropinirole')) return total + r.mg * 20;
    if (r.drug.startsWith('Rotigotine')) return total + r.mg * 30;
    if (r.drug.startsWith('Apomorphine')) return total + r.mg * 30;
    return total;
  }, 0);
}

const ATYPICAL_REDFLAGS = [
  { id: 'falls', label: 'Repeated falls within the first 3 years of motor onset', weight: 3, pointsTo: 'PSP / MSA' },
  { id: 'gaze', label: 'Vertical supranuclear gaze palsy or markedly slowed vertical saccades', weight: 3, pointsTo: 'PSP' },
  { id: 'axial', label: 'Axial rigidity disproportionate to limb rigidity', weight: 2, pointsTo: 'PSP' },
  { id: 'cerebellar', label: 'Cerebellar signs (gait ataxia, nystagmus, dysmetria)', weight: 3, pointsTo: 'MSA-C' },
  { id: 'autonomic', label: 'Severe early autonomic failure (urinary retention, OH > 30/15 mmHg)', weight: 3, pointsTo: 'MSA' },
  { id: 'poorresponse', label: 'Poor or absent sustained response to adequate levodopa', weight: 3, pointsTo: 'any atypical' },
  { id: 'symmetric', label: 'Symmetric onset with no asymmetry at any point', weight: 1, pointsTo: 'atypical' },
  { id: 'apraxia', label: 'Limb apraxia, alien-limb phenomenon or cortical sensory loss', weight: 3, pointsTo: 'CBD' },
  { id: 'dysarthria', label: 'Early severe dysarthria or dysphagia within 5 years', weight: 2, pointsTo: 'PSP / MSA' },
  { id: 'inspiratory', label: 'Inspiratory sighs, stridor or nocturnal stridor', weight: 2, pointsTo: 'MSA' },
];

/* ---------------------------------------------------- Alzheimer biomarkers */

const ATN_BIOMARKERS = {
  amyloidPetCentiloid: 78,
  csfAbeta4240: 0.058,
  plasmaPtau217: 0.31,
  hippocampalVolMm3: 3140,
  mtlScore: 3,
  fdgPet: 'temporoparietal hypometabolism present',
  apoe: 'ε3/ε4 heterozygous',
};

function atnProfile(b) {
  const A = b.amyloidPetCentiloid >= 25 || b.csfAbeta4240 < 0.0775 ? '+' : '−';
  const T = b.plasmaPtau217 > 0.2 || b.csfAbeta4240 < 0.0775 ? '+' : '−';
  const N = b.hippocampalVolMm3 < 3500 || b.mtlScore >= 2 ? '+' : '−';
  const key = `A${A}T${T}N${N}`;
  const interpretation = {
    'A−T−N−': 'Normal AD biomarkers — cognitive symptoms are not attributable to Alzheimer pathology.',
    'A−T−N+': 'Non-AD pathologic change — consider vascular, TDP-43/LATE, Lewy body or hippocampal sclerosis.',
    'A+T−N−': 'Alzheimer pathologic change — amyloid present without downstream tau or neurodegeneration.',
    'A+T−N+': 'Alzheimer pathologic change — amyloid with neurodegeneration but no tau spread; confirm tau before anti-amyloid therapy, since registrational trials required both amyloid and tau positivity.',
    'A+T+N−': 'Alzheimer disease — the full biomarker cascade; anti-amyloid therapy is the indicated discussion.',
    'A+T+N+': 'Alzheimer disease with neurodegeneration — trial populations with this profile decline fastest.',
    'A−T+N−': 'Non-AD pathologic change with tau — atypical; consider primary age-related tauopathy (PART).',
    'A−T+N+': 'Non-AD pathologic change — tau and neurodegeneration without amyloid; consider PART with neuronal injury, LATE, Lewy body disease or hippocampal sclerosis.',
  }[key] ?? 'Unclassified — confirm assay cut-offs with the reporting laboratory.';
  return { A, T, N, key, interpretation };
}

const CDR_BANDS = [
  { max: 0, label: 'Cognitively normal', tone: 'ok' },
  { max: 2, label: 'MCI / very mild', tone: 'warn' },
  { max: 4, label: 'Mild dementia', tone: 'warn' },
  { max: 9, label: 'Moderate dementia', tone: 'crit' },
  { max: 99, label: 'Severe dementia', tone: 'crit' },
];
const mmseBand = (m) => (m >= 24 ? 'Normal' : m >= 18 ? 'Mild impairment' : m >= 10 ? 'Moderate impairment' : 'Severe impairment');
const cdBandOf = (v) => CDR_BANDS.find((b) => v <= b.max) ?? CDR_BANDS[CDR_BANDS.length - 1];

/* ---------------------------------------------------- treatment evidence */

const EVIDENCE = {
  als: [
    { key: 'riluzole', name: 'Riluzole 50 mg BD', effect: '~2–3 months of survival benefit; does not reverse weakness', level: 'Established since 1994 (Bensimon)', note: 'Monitor ALT monthly for 3 months. The benefit is real but modest — frame it honestly.' },
    { key: 'edaravone', name: 'Edaravone IV/oral', effect: 'Slower ALSFRS-R decline in a selected early-stage subgroup (~25 % over 24 weeks in the phase III trial)', level: 'Conditional', note: 'Benefit is confined to patients meeting the original trial criteria: disease duration ≤ 2 years, FVC ≥ 80 %, ALSFRS-R 2 points on ≥1 item in all 12 domains.' },
    { key: 'tofersen', name: 'Tofersen (intrathecal ASO)', effect: 'Reduces neurofilament light and plasma p-tau in SOD1-ALS', level: 'Accelerated approval for SOD1 mutation carriers only', note: 'Genetic testing is a prerequisite — roughly 2 % of all ALS is SOD1-related.' },
    { key: 'amx0035', name: 'Sodium phenylbutyrate / taurursodiol', effect: 'Voluntarily withdrawn from the market in 2024', level: 'Negative confirmatory trial (PHOENIX)', note: 'A worked example of a surrogate-driven approval failing on confirmatory outcome data — worth citing when discussing hope versus evidence.' },
    { key: 'niv', name: 'Non-invasive ventilation', effect: '~13 months survival benefit plus improved quality of life in normal/bulbar-intact patients', level: 'Strongest single intervention in ALS (Bourke 2006)', note: 'Offer when FVC < 50 % predicted, SNIP < 40 cmH₂O, or symptomatic nocturnal hypoventilation.' },
    { key: 'mdt', name: 'Multidisciplinary clinic care', effect: 'Improved survival and quality of life versus general neurology follow-up', level: 'Cochrane-supported', note: 'Also the setting in which advance-care planning and PEG timing get addressed properly.' },
  ],
  ad: [
    { key: 'lecanemab', name: 'Lecanemab 10 mg/kg fortnightly IV', effect: '27 % less decline on CDR-SB at 18 months (1.21 vs 1.66 points)', level: 'CLARITY-AD, amyloid-positive early symptomatic AD', note: 'ARIA-E 12.6 %, ARIA-H 17.3 %; infusion-related reactions 26 %. ApoE ε4 homozygotes carry the highest ARIA risk and require genotyping plus MRI at infusions 2, 3 and 4.' },
    { key: 'donanemab', name: 'Donanemab IV monthly', effect: '~22 % less decline on iADRS in the combined low/medium-tau population', level: 'TRAILBLAZER-ALZ 2', note: 'Dosing can stop once amyloid clearance is confirmed on PET — a genuinely different operational model.' },
    { key: 'achei', name: 'Donepezil / rivastigmine / galantamine', effect: 'Small symptomatic benefit on cognition and function; no effect on progression', level: 'Established, symptomatic only', note: 'A 1–2 point MMSE gain that typically decays; discuss stopping rules rather than continuing indefinitely by default.' },
    { key: 'memantine', name: 'Memantine 10 mg BD', effect: 'Modest benefit in moderate-to-severe disease', level: 'Established for moderate/severe stages', note: 'Not indicated in MCI — trials were negative.' },
    { key: 'risk', name: 'Modifiable risk-factor control', effect: 'Hearing loss, hypertension, diabetes, smoking, physical inactivity, isolation, depression and TBI account for a large attributable fraction', level: 'Lancet Commission', note: 'Hearing aid provision is one of the few interventions with randomised support for slowing cognitive decline in high-risk older adults (ACHIEVE).' },
  ],
  pd: [
    { key: 'levodopa', name: 'Levodopa/carbidopa', effect: 'Remains the most effective symptomatic therapy; does not slow progression', level: 'Established', note: 'Levodopa-induced dyskinesia risk scales with dose and disease duration — ELLDOPA and PD MED both inform the "start low, go slow, but do not under-treat" position.' },
    { key: 'agonist', name: 'Dopamine agonists (pramipexole, ropinirole, rotigotine)', effect: 'Delays motor complications versus levodopa monotherapy at the cost of more somnolence, oedema and impulse-control disorders', level: 'Established trade-off', note: 'Screen explicitly for impulse-control disorders at every review — prevalence reaches 15–45 % on agonists and it is usually the family that notices first.' },
    { key: 'maob', name: 'MAO-B inhibitors (rasagiline, safinamide)', effect: 'Small symptomatic benefit; safinamide adds on-time in fluctuating disease', level: 'Established', note: 'Avoid with pethidine, tramadol, dextromethorphan and SSRIs at high dose — serotonin syndrome risk.' },
    { key: 'dbs', name: 'Subthalamic or GPi deep brain stimulation', effect: 'Improves on-time and reduces medication burden in selected patients', level: 'Established for advanced disease', note: 'Candidacy: ≥ 5 years of disease, clear levodopa responsiveness, troublesome fluctuations/dyskinesia despite optimal medical therapy, no dementia and no uncontrolled psychiatric illness.' },
    { key: 'infusion', name: 'Levodopa-carbidopa intestinal gel or apomorphine infusion', effect: 'Reduces off-time in advanced fluctuating disease', level: 'Established alternative to DBS', note: 'Consider where DBS is contraindicated by cognition or comorbidity.' },
    { key: 'ex', name: 'High-intensity aerobic exercise', effect: 'Slower MDS-UPDRS III progression in early untreated disease in a phase II randomised trial', level: 'Promising, not yet definitive', note: 'Also the intervention with the best non-motor, cardiovascular and falls benefit profile.' },
  ],
};

const ALS_GENES = [
  { gene: 'C9orf72', share: '~40 % of familial, ~7–10 % of apparently sporadic ALS', mechanism: 'GGGGCC hexanucleotide repeat expansion; dipeptide-repeat proteins and RNA foci', action: 'Frontotemporal dementia co-occurrence is common — screen cognition and behaviour.' },
  { gene: 'SOD1', share: '~12–20 % of familial, ~1–2 % of sporadic', mechanism: 'Misfolding of superoxide dismutase 1', action: 'The only current target with an approved disease-modifying antisense oligonucleotide (tofersen).' },
  { gene: 'TARDBP', share: '~4 % of familial', mechanism: 'TDP-43 pathology; the protein aggregated in > 97 % of all ALS', action: 'Usually classic limb-onset ALS without cognitive involvement.' },
  { gene: 'FUS', share: '~4 % of familial', mechanism: 'RNA-binding protein aggregation', action: 'Juvenile and rapidly progressive phenotypes are over-represented.' },
];

/* ---------------------------------------------------------------- component */

export default function NeuroDegenerativeTracker() {
  const { isDoctor } = useRole();
  const [trackKey, setTrackKey] = useState('als');
  const [redFlags, setRedFlags] = useState(['falls', 'poorresponse']);
  const [onAntiAmyloid, setOnAntiAmyloid] = useState(true);

  const track = TRACKS[trackKey];
  const first = track.visits[0];
  const last = track.visits[track.visits.length - 1];
  const spanMonths = last.month - first.month;
  const worse = track.direction === 'higher-is-worse';

  const fit = useMemo(
    () => ols(track.visits, scoreOf),
    [track],
  );

  const monthsPerIndex = spanMonths / Math.max(1, track.visits.length - 1);
  const slopePerYear = (fit.slopePerIndex / monthsPerIndex) * 12;

  const domainDelta = useMemo(
    () => track.domains.map((name, i) => {
      const a = first.domains[i] ?? 0;
      const b = last.domains[i] ?? 0;
      return { name, from: a, to: b, delta: b - a };
    }),
    [track, first, last],
  );

  /** Months from the last visit until the clinical threshold is crossed, by linear extrapolation. */
  const toThreshold = useMemo(() => {
    const cur = last.total;
    const perMonth = slopePerYear / 12;
    if (perMonth === 0) return null;
    const gap = worse ? track.threshold.value - cur : cur - track.threshold.value;
    const rate = worse ? perMonth : -perMonth;
    if (gap <= 0) return { crossed: true, months: 0 };
    if (rate <= 0) return { crossed: false, months: Infinity };
    return { crossed: false, months: gap / rate };
  }, [last.total, slopePerYear, worse, track.threshold.value]);

  const alsSpecific = useMemo(() => {
    if (trackKey !== 'als') return null;
    const deltaFS = spanMonths > 0 ? (first.total - last.total) / spanMonths : 0;
    const onsetDeltaFS = first.month === 0 ? 0 : (48 - first.total) / first.month;
    const fvcSlopePerYear = ((last.fvcPct - first.fvcPct) / spanMonths) * 12;
    const bmi = last.weightKg / (1.74 ** 2);
    const weightLossPct = ((first.weightKg - last.weightKg) / first.weightKg) * 100;
    return {
      deltaFS, onsetDeltaFS, fvcSlopePerYear, bmi, weightLossPct,
      band: deltaFS > 1 ? 'Fast' : deltaFS >= 0.5 ? 'Intermediate' : 'Slow',
      nivDue: last.fvcPct < 50 || last.domains[3] <= 8,
      pegDue: last.domains[0] <= 5 || weightLossPct > 10 || bmi < 18.5,
    };
  }, [trackKey, first, last, spanMonths]);

  const adSpecific = useMemo(() => {
    if (trackKey !== 'ad') return null;
    const profile = atnProfile(ATN_BIOMARKERS);
    const mmseSlope = ((last.mmse - first.mmse) / spanMonths) * 12;
    const adasSlope = ((last.adas - first.adas) / spanMonths) * 12;
    const modifiedSlope = onAntiAmyloid ? slopePerYear * 0.73 : slopePerYear;
    const monthsToModerate = modifiedSlope > 0 ? (track.threshold.value - last.total) / (modifiedSlope / 12) : Infinity;
    const monthsToModerateUntreated = slopePerYear > 0 ? (track.threshold.value - last.total) / (slopePerYear / 12) : Infinity;
    return { profile, mmseSlope, adasSlope, modifiedSlope, monthsToModerate, monthsToModerateUntreated };
  }, [trackKey, first, last, spanMonths, slopePerYear, onAntiAmyloid, track.threshold.value]);

  const pdSpecific = useMemo(() => {
    if (trackKey !== 'pd') return null;
    const computedLedd = leddFrom(PD_REGIMEN);
    const flagScore = ATYPICAL_REDFLAGS.filter((f) => redFlags.includes(f.id)).reduce((a, f) => a + f.weight, 0);
    return {
      computedLedd,
      recordedLedd: last.ledD,
      flagScore,
      atypia: flagScore >= 6 ? 'Atypical parkinsonism likely — reclassify' : flagScore >= 3 ? 'Atypical features present — review' : 'Consistent with idiopathic Parkinson disease',
      dbsCandidate: last.total >= 40 && flagScore < 3,
      hyProgression: track.visits.map((v) => ({ month: v.month, hy: v.hy })),
    };
  }, [trackKey, last, redFlags, track.visits]);

  const toneForScore = () => {
    if (trackKey === 'als') return last.fvcPct < 50 ? 'crit' : last.fvcPct < 70 ? 'warn' : 'ok';
    if (trackKey === 'ad') return cdBandOf(last.total).tone;
    return last.total >= 40 ? 'crit' : last.total >= 30 ? 'warn' : 'ok';
  };

  const spark = useMemo(() => {
    const lo = Math.min(...track.visits.map(scoreOf));
    const hi = Math.max(...track.visits.map(scoreOf));
    const range = hi - lo || 1;
    return track.visits.map((v, i) => {
      const x = 10 + (i * 300) / Math.max(1, track.visits.length - 1);
      const y = 70 - ((scoreOf(v) - lo) / range) * 55;
      return `${f1(x)},${f1(y)}`;
    }).join(' ');
  }, [track]);

  const toggleFlag = (id) => setRedFlags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <PageShell
      kicker="Neurology"
      title="Neuro-Degenerative Progression Tracker"
      doctorLead={`${track.label}. Observed ${track.scale}: ${f1(first.total)} → ${f1(last.total)} over ${spanMonths} months (OLS slope ${worse ? '+' : '−'}${f2(Math.abs(slopePerYear))}/year, R² ${f2(fit.r2)}, RMSE ${f2(fit.rmse)}). ${
        trackKey === 'als' && alsSpecific
          ? `ΔFS = ${f2(alsSpecific.deltaFS)} points/month → ${alsSpecific.band} progressor. FVC ${first.fvcPct} % → ${last.fvcPct} % predicted (${f1(alsSpecific.fvcSlopePerYear)} %/year); weight loss ${f1(alsSpecific.weightLossPct)} %, BMI ${f1(alsSpecific.bmi)}. NIV indication ${alsSpecific.nivDue ? 'MET' : 'not yet met'}.`
          : ''}${
        trackKey === 'ad' && adSpecific
          ? `MMSE ${first.mmse} → ${last.mmse} (${f1(adSpecific.mmseSlope)}/year), ADAS-Cog11 ${f1(first.adas)} → ${f1(last.adas)} (${adSpecific.adasSlope > 0 ? '+' : ''}${f1(adSpecific.adasSlope)}/year). AT(N) profile ${adSpecific.profile.key}. Extrapolated time to ${track.threshold.label}: ${Number.isFinite(adSpecific.monthsToModerate) ? `${f1(adSpecific.monthsToModerate)} months` : 'not reached on current slope'}.`
          : ''}${
        trackKey === 'pd' && pdSpecific
          ? `Hoehn & Yahr ${first.hy} → ${last.hy}. Recorded LEDD ${last.ledD} mg; regimen recomputes to ${f1(pdSpecific.computedLedd)} mg. Atypia red-flag score ${pdSpecific.flagScore}/27 → ${pdSpecific.atypia}.`
          : ''
      } Extrapolation beyond the observed ${spanMonths}-month window is arithmetic, not prognosis.`}
      patientLead={`We track your ${trackKey === 'als' ? 'ALSFRS-R function score' : trackKey === 'ad' ? 'memory and daily-function score' : 'movement score'} at every visit to see how quickly things are changing. Your score has moved from ${f1(first.total)} to ${f1(last.total)} over about ${Math.round(spanMonths / 12) === 0 ? spanMonths + ' months' : f1(spanMonths / 12) + ' years'}. The point of measuring is not to predict the future — it is to tell us when to add support, such as breathing help, dietetic input, memory medication or an advanced Parkinson therapy.`}
      guidance={`Bring the same two things to every appointment: your current medicine list (including anything you have stopped) and one concrete example of what has become harder since the last visit. Those examples are usually more informative than any score. Ask early about breathing support, swallowing assessment, driving rules, advance planning and clinical trials — these conversations are easier to have while you still have plenty of capacity and time.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {Object.values(TRACKS).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTrackKey(t.key)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${trackKey === t.key
                ? 'border-purple-400/60 bg-purple-500/15 text-purple-200'
                : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label={track.scale}
          value={f1(last.total)}
          unit={`/ ${track.scaleRange[1]}`}
          tone={toneForScore()}
          ci={isDoctor ? `range ${track.scaleRange[0]}–${track.scaleRange[1]}, ${track.direction}` : undefined}
          doctorNote={`${first.total} at month ${first.month} → ${last.total} at month ${last.month}`}
          patientNote={`On a scale where ${track.direction === 'higher-is-worse' ? 'more points means more difficulty' : 'more points means better function'}, you are currently at ${f1(last.total)}.`}
        />
        <StatCard
          label="Rate of change"
          value={`${worse ? '+' : '−'}${f1(Math.abs(slopePerYear))}`}
          unit="points / year"
          tone={Math.abs(slopePerYear) > (trackKey === 'ad' ? 0.6 : 4) ? 'crit' : Math.abs(slopePerYear) > (trackKey === 'ad' ? 0.3 : 2) ? 'warn' : 'ok'}
          ci={isDoctor ? `OLS fit R² ${f2(fit.r2)}, RMSE ${f2(fit.rmse)} over ${track.visits.length} visits` : undefined}
          doctorNote={trackKey === 'als' && alsSpecific ? `ΔFS ${f2(alsSpecific.deltaFS)} pt/month — ${alsSpecific.band} progressor` : 'Empirical slope, not a validated prognostic index'}
          patientNote="How fast the score has been moving, on average, across your visits."
        />
        <StatCard
          label={trackKey === 'als' ? 'FVC % predicted' : trackKey === 'ad' ? 'MMSE' : 'LEDD (recorded)'}
          value={trackKey === 'als' ? `${last.fvcPct}` : trackKey === 'ad' ? `${last.mmse}` : `${last.ledD}`}
          unit={trackKey === 'als' ? '%' : trackKey === 'ad' ? '/ 30' : 'mg'}
          tone={trackKey === 'als' ? (last.fvcPct < 50 ? 'crit' : last.fvcPct < 70 ? 'warn' : 'ok') : trackKey === 'ad' ? (last.mmse >= 24 ? 'ok' : last.mmse >= 18 ? 'warn' : 'crit') : last.ledD >= 1000 ? 'warn' : 'ok'}
          ci={isDoctor && trackKey === 'als' ? 'GLI-2012 reference set from the pulmonary laboratory' : undefined}
          doctorNote={
            trackKey === 'als' && alsSpecific
              ? `Slope ${f1(alsSpecific.fvcSlopePerYear)} %/year; NIV threshold < 50 %`
              : trackKey === 'ad' && adSpecific
                ? `${mmseBand(last.mmse)} · ADAS-Cog11 ${f1(last.adas)}`
                : trackKey === 'pd' && pdSpecific
                  ? `Regimen recomputes to ${f1(pdSpecific.computedLedd)} mg LEDD`
                  : undefined
          }
          patientNote={trackKey === 'als' ? 'A measure of how strongly you can breathe out.' : trackKey === 'ad' ? 'A brief memory and orientation test.' : 'The total strength of your Parkinson medicines, expressed as one number.'}
        />
        <StatCard
          label="Time to next milestone"
          value={toThreshold?.crossed ? 'Reached' : toThreshold && Number.isFinite(toThreshold.months) ? f1(toThreshold.months) : '—'}
          unit={toThreshold && !toThreshold.crossed && Number.isFinite(toThreshold.months) ? 'months' : undefined}
          tone={toThreshold?.crossed ? 'crit' : toThreshold && toThreshold.months < 12 ? 'warn' : 'ok'}
          ci={isDoctor ? track.threshold.label : undefined}
          doctorNote="Linear extrapolation of the observed slope — treat as a planning aid, not a prediction"
          patientNote={toThreshold?.crossed ? 'This milestone has already been reached, so we are planning support now.' : 'An estimate of how long until the next stage where we would change your care plan.'}
        />
      </Grid>

      <SectionCard
        title="Longitudinal record"
        subtitle={`${track.visits.length} visits spanning ${spanMonths} months — the raw data the slope is fitted to`}
      >
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <DataTable
              columns={[
                { key: 'm', label: 'Month', align: 'right' },
                { key: 'score', label: track.scale, align: 'right' },
                ...(trackKey === 'als' ? [
                  { key: 'fvc', label: 'FVC % pred', align: 'right' },
                  { key: 'w', label: 'Weight (kg)', align: 'right' },
                ] : []),
                ...(trackKey === 'ad' ? [
                  { key: 'mmse', label: 'MMSE', align: 'right' },
                  { key: 'adas', label: 'ADAS-Cog11', align: 'right' },
                ] : []),
                ...(trackKey === 'pd' ? [
                  { key: 'led', label: 'LEDD (mg)', align: 'right' },
                  { key: 'hy', label: 'H&Y', align: 'right' },
                ] : []),
                { key: 'note', label: 'Clinical note' },
              ]}
              rows={track.visits.map((v) => ({
                key: v.month,
                m: v.month,
                score: f1(v.total),
                ...(trackKey === 'als' ? { fvc: v.fvcPct, w: f1(v.weightKg) } : {}),
                ...(trackKey === 'ad' ? { mmse: v.mmse, adas: f1(v.adas) } : {}),
                ...(trackKey === 'pd' ? { led: v.ledD, hy: v.hy } : {}),
                note: v.note,
              }))}
            />
          </div>
          <div className="space-y-3 lg:col-span-2">
            <svg viewBox="0 0 320 84" className="h-24 w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label={`Observed ${track.scale} trajectory`}>
              <polyline points={spark} fill="none" stroke="#a78bfa" strokeWidth="2" />
              {track.visits.map((v, i) => {
                const lo = Math.min(...track.visits.map(scoreOf));
                const hi = Math.max(...track.visits.map(scoreOf));
                const range = hi - lo || 1;
                const x = 10 + (i * 300) / Math.max(1, track.visits.length - 1);
                const y = 70 - ((scoreOf(v) - lo) / range) * 55;
                return <circle key={v.month} cx={x} cy={y} r="2.6" fill="#22d3ee" />;
              })}
              <text x="4" y="12" fill="#64748b" fontSize="8">{track.scale}</text>
            </svg>
            <DataTable
              caption="Domain-level change (first visit → last visit)"
              columns={[
                { key: 'd', label: 'Domain' },
                { key: 'from', label: 'From', align: 'right' },
                { key: 'to', label: 'To', align: 'right' },
                { key: 'delta', label: 'Δ', align: 'right' },
              ]}
              rows={domainDelta.map((d) => ({
                key: d.name,
                d: d.name,
                from: f1(d.from),
                to: f1(d.to),
                delta: d.delta === 0 ? '0' : `${d.delta > 0 ? '+' : ''}${f1(d.delta)}`,
              }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              Fit quality: R² {f2(fit.r2)} means {f2(fit.r2 * 100)} % of the variance in the score is explained by a straight
              line through the visits. A poor fit is clinically meaningful too — it usually signals a step change such as an
              intercurrent illness, a fall, or the introduction of new therapy.
            </div>
          </div>
        </div>
      </SectionCard>

      {trackKey === 'als' && alsSpecific ? (
        <>
          <SectionCard
            title="ALS prognostication and intervention triggers"
            subtitle="ΔFS = (baseline ALSFRS-R − current) ÷ months elapsed; thresholds are the ones actually used to time NIV and PEG"
            right={<StatusBadge level={alsSpecific.nivDue ? 'crit' : 'warn'} doctor={`ΔFS ${f2(alsSpecific.deltaFS)} pt/mo — ${alsSpecific.band}`} patient={alsSpecific.nivDue ? 'Breathing support needed now' : 'Being monitored closely'} />}
          >
            <div className="grid gap-3 md:grid-cols-3">
              <Bar value={clamp(alsSpecific.deltaFS / 1.5, 0, 1)} tone={alsSpecific.deltaFS > 1 ? 'crit' : alsSpecific.deltaFS >= 0.5 ? 'warn' : 'ok'} label={`ΔFS ${f2(alsSpecific.deltaFS)} pt/month (fast > 1.0, intermediate 0.5–1.0, slow < 0.5)`} />
              <Bar value={clamp(1 - last.fvcPct / 100, 0, 1)} tone={last.fvcPct < 50 ? 'crit' : last.fvcPct < 70 ? 'warn' : 'ok'} label={`Respiratory reserve lost — FVC ${last.fvcPct} % predicted (${f1(alsSpecific.fvcSlopePerYear)} %/year)`} />
              <Bar value={clamp(alsSpecific.weightLossPct / 20, 0, 1)} tone={alsSpecific.weightLossPct > 10 ? 'crit' : alsSpecific.weightLossPct > 5 ? 'warn' : 'ok'} label={`Weight lost ${f1(alsSpecific.weightLossPct)} % (${f1(last.weightKg)} kg, BMI ${f1(alsSpecific.bmi)})`} />
            </div>
            <DataTable
              caption="Intervention triggers, evaluated against the current record"
              columns={[
                { key: 'int', label: 'Intervention' },
                { key: 'trigger', label: 'Trigger criterion' },
                { key: 'now', label: 'Current value', align: 'right' },
                { key: 'state', label: 'Status' },
                { key: 'why', label: 'Why it matters' },
              ]}
              rows={[
                { key: 'niv', int: 'Non-invasive ventilation', trigger: 'FVC < 50 % predicted, SNIP < 40 cmH₂O, or symptomatic nocturnal hypoventilation', now: `FVC ${last.fvcPct} %`, state: alsSpecific.nivDue ? 'INDICATED' : 'Not yet', why: 'The largest survival intervention available in ALS (~13 months) and it improves quality of life.' },
                { key: 'peg', int: 'PEG / RIG feeding tube', trigger: 'Bulbar domain ≤ 5, weight loss > 10 %, or BMI < 18.5 — ideally before FVC < 50 %', now: `bulbar ${last.domains[0]}, loss ${f1(alsSpecific.weightLossPct)} %`, state: alsSpecific.pegDue ? 'DISCUSS NOW' : 'Not yet', why: 'Insertion becomes materially riskier once respiratory function declines, so timing is the whole decision.' },
                { key: 'cough', int: 'Mechanical insufflation-exsufflation', trigger: 'Peak cough flow < 270 L/min', now: 'not recorded', state: 'Measure', why: 'Prevents admission for secretion retention and chest infection.' },
                { key: 'secretions', int: 'Sialorrhoea management', trigger: 'Bulbar sub-score decline or patient-reported drooling', now: `bulbar ${last.domains[0]}`, state: last.domains[0] <= 8 ? 'REVIEW' : 'Monitor', why: 'Glycopyrronium, atropine drops or botulinum toxin to the parotid.' },
                { key: 'acp', int: 'Advance care planning', trigger: 'Any ALS diagnosis, at first multidisciplinary visit', now: '—', state: 'REQUIRED', why: 'Decisions about ventilation, feeding and place of death are far harder once bulbar function is lost.' },
              ]}
            />
            <DataTable
              caption="Genetic testing panel — indicated in every ALS patient where the result would change management or family counselling"
              columns={[
                { key: 'gene', label: 'Gene' },
                { key: 'share', label: 'Frequency' },
                { key: 'mech', label: 'Mechanism' },
                { key: 'action', label: 'Clinical consequence' },
              ]}
              rows={ALS_GENES.map((g) => ({ key: g.gene, gene: g.gene, share: g.share, mech: g.mechanism, action: g.action }))}
            />
          </SectionCard>
        </>
      ) : null}

      {trackKey === 'ad' && adSpecific ? (
        <>
          <SectionCard
            title="AT(N) biomarker classification"
            subtitle="NIA-AA 2018 research framework — amyloid (A), tau (T), neurodegeneration (N). Assay cut-offs must be confirmed with the reporting laboratory."
            right={<StatusBadge level={adSpecific.profile.A === '+' ? 'crit' : 'warn'} doctor={adSpecific.profile.key} patient={adSpecific.profile.A === '+' ? 'Alzheimer changes found' : 'Not Alzheimer pattern'} />}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <DataTable
                columns={[
                  { key: 'marker', label: 'Biomarker' },
                  { key: 'value', label: 'Result', align: 'right' },
                  { key: 'cut', label: 'Positivity threshold' },
                  { key: 'call', label: 'Call' },
                ]}
                rows={[
                  { key: 'pet', marker: 'Amyloid PET', value: `${ATN_BIOMARKERS.amyloidPetCentiloid} Centiloid`, cut: '≥ 25 CL positive (12–24 equivocal)', call: ATN_BIOMARKERS.amyloidPetCentiloid >= 25 ? 'A+' : 'A−' },
                  { key: 'csf', marker: 'CSF Aβ42/40 ratio', value: f4(ATN_BIOMARKERS.csfAbeta4240), cut: '< 0.0775 positive', call: ATN_BIOMARKERS.csfAbeta4240 < 0.0775 ? 'A+' : 'A−' },
                  { key: 'ptau', marker: 'Plasma p-tau217', value: f2(ATN_BIOMARKERS.plasmaPtau217), cut: 'assay-specific; elevated here', call: ATN_BIOMARKERS.plasmaPtau217 > 0.2 ? 'T+' : 'T−' },
                  { key: 'mri', marker: 'Hippocampal volume (mean, both sides)', value: `${ATN_BIOMARKERS.hippocampalVolMm3} mm³`, cut: 'laboratory reference; low here', call: ATN_BIOMARKERS.hippocampalVolMm3 < 3500 ? 'N+' : 'N−' },
                  { key: 'mtl', marker: 'MTA visual atrophy score (Scheltens 0–4)', value: `${ATN_BIOMARKERS.mtlScore}`, cut: '≥ 2 abnormal for age', call: ATN_BIOMARKERS.mtlScore >= 2 ? 'N+' : 'N−' },
                  { key: 'fdg', marker: 'FDG-PET', value: ATN_BIOMARKERS.fdgPet, cut: 'temporoparietal hypometabolism', call: 'N+' },
                  { key: 'apoe', marker: 'APOE genotype', value: ATN_BIOMARKERS.apoe, cut: 'modifies ARIA risk, not diagnosis', call: 'one ε4 allele' },
                ]}
              />
              <div className="space-y-3">
                <div className="rounded-lg border border-purple-500/30 bg-purple-500/10 p-4">
                  <div className="text-[11px] uppercase tracking-wide text-purple-300">Classification</div>
                  <div className="text-2xl font-semibold text-purple-100">{adSpecific.profile.key}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-purple-100/80">{adSpecific.profile.interpretation}</p>
                </div>
                <div className="grid gap-3">
                  <Bar value={clamp((last.total - 1.0) / 8, 0, 1)} tone="warn" label={`CDR-SB ${f1(last.total)} — ${cdBandOf(last.total).label}`} />
                  <Bar value={clamp(last.mmse / 30, 0, 1)} tone={last.mmse >= 24 ? 'ok' : 'warn'} label={`MMSE ${last.mmse}/30 — ${mmseBand(last.mmse)}`} />
                  <Bar value={clamp(last.adas / 70, 0, 1)} tone="warn" label={`ADAS-Cog11 ${f1(last.adas)}/70 (${adSpecific.adasSlope > 0 ? '+' : ''}${f1(adSpecific.adasSlope)} points/year)`} />
                </div>
                <label className="flex items-center gap-3 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={onAntiAmyloid}
                    onChange={() => setOnAntiAmyloid((v) => !v)}
                    className="h-4 w-4 accent-purple-500"
                  />
                  <span>
                    Model a 27 % reduction in the rate of decline (the CLARITY-AD effect size for lecanemab) on the
                    extrapolation below.
                  </span>
                </label>
                <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-[11px] leading-relaxed text-slate-400">
                  {Number.isFinite(adSpecific.monthsToModerateUntreated)
                    ? `On the untreated slope the patient reaches ${track.threshold.label} in about ${f1(adSpecific.monthsToModerateUntreated)} months; applying a 27 % reduction gives about ${f1(adSpecific.monthsToModerate)} months — a difference of ${f1(Math.max(0, adSpecific.monthsToModerate - adSpecific.monthsToModerateUntreated))} months. Note what that arithmetic does NOT do: it does not restore lost function, and at trial effect sizes most patients will not perceive a difference over 18 months.`
                    : 'The current slope does not cross the moderate-dementia threshold within a foreseeable horizon. Extrapolating that far is not meaningful.'}
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Anti-amyloid therapy safety monitoring"
            subtitle="ARIA is the dose-limiting toxicity and the reason genotyping and scheduled MRI are non-negotiable"
          >
            <DataTable
              columns={[
                { key: 'risk', label: 'Event' },
                { key: 'rate', label: 'CLARITY-AD rate', align: 'right' },
                { key: 'monitor', label: 'Monitoring' },
                { key: 'action', label: 'Management' },
              ]}
              rows={[
                { key: 'ariae', risk: 'ARIA-E (oedema / effusion)', rate: '12.6 %', monitor: 'MRI before infusions 2, 3, 4 and 7 (per label) and on any new symptom', action: 'Suspend dosing for symptomatic or moderate/severe ARIA-E; restart only after radiological resolution.' },
                { key: 'ariah', risk: 'ARIA-H (microhaemorrhage, superficial siderosis)', rate: '17.3 %', monitor: 'Same MRI schedule; gradient-echo or SWI sequences required', action: 'More than 10 new microhaemorrhages or any macrohaemorrhage → discontinue.' },
                { key: 'infusion', risk: 'Infusion-related reactions', rate: '26.3 %', monitor: 'During and for 2 hours after each infusion', action: 'Most are mild; pre-medication per local protocol.' },
                { key: 'apoe4', risk: 'APOE ε4 homozygosity', rate: 'ARIA-E ≈ 33 % in homozygotes vs ≈ 9 % in non-carriers', monitor: 'Genotype BEFORE the first dose', action: 'Many jurisdictions and trials exclude homozygotes; where treated, MRI frequency is increased.' },
                { key: 'anticoag', risk: 'Concurrent anticoagulation', rate: 'excluded from trials', monitor: 'Medication reconciliation at every cycle', action: 'Therapeutic anticoagulation was a trial exclusion — decide case by case with a documented rationale.' },
              ]}
            />
          </SectionCard>
        </>
      ) : null}

      {trackKey === 'pd' && pdSpecific ? (
        <>
          <SectionCard
            title="Levodopa-equivalent daily dose audit"
            subtitle={`Tomlinson 2010 conversion factors, recomputed from the current regimen rather than taken from the chart`}
            right={<StatusBadge level={Math.abs(pdSpecific.computedLedd - pdSpecific.recordedLedd) > pdSpecific.recordedLedd * 0.1 ? 'warn' : 'ok'} doctor={`${f1(pdSpecific.computedLedd)} mg computed vs ${pdSpecific.recordedLedd} mg recorded`} patient={`Total medicine load: ${Math.round(pdSpecific.computedLedd)} units`} />}
          >
            <DataTable
              caption="Current regimen"
              columns={[
                { key: 'drug', label: 'Drug' },
                { key: 'mg', label: 'Daily dose', align: 'right' },
                { key: 'conv', label: 'Conversion applied' },
                { key: 'led', label: 'LEDD contribution (mg)', align: 'right' },
              ]}
              rows={PD_REGIMEN.map((r) => {
                const contribution = r.kind === 'levodopa'
                  ? r.mg * (r.cr ? 0.75 : 1) * (r.entacapone ? 1.33 : 1)
                  : r.kind === 'maob' || r.kind === 'amantadine'
                    ? 100
                    : r.drug.startsWith('Pramipexole') ? r.mg * 100
                      : r.drug.startsWith('Ropinirole') ? r.mg * 20
                        : r.drug.startsWith('Rotigotine') || r.drug.startsWith('Apomorphine') ? r.mg * 30 : 0;
                const conv = r.kind === 'levodopa'
                  ? `×1${r.cr ? ' ×0.75 (CR)' : ''}${r.entacapone ? ' ×1.33 (entacapone)' : ''}`
                  : r.kind === 'maob' || r.kind === 'amantadine'
                    ? 'fixed 100 mg/day'
                    : `×${LEDD_FACTORS.find((f) => f.drug.startsWith(r.drug.split(' ')[0]))?.factor ?? '—'}`;
                return { key: r.drug, drug: r.drug, mg: `${r.mg} mg`, conv, led: f1(contribution) };
              })}
            />
            <DataTable
              caption="Reference conversion table (Tomlinson et al., Mov Disord 2010)"
              columns={[
                { key: 'drug', label: 'Agent' },
                { key: 'factor', label: 'Factor', align: 'right' },
                { key: 'basis', label: 'Basis' },
              ]}
              rows={LEDD_FACTORS.map((f) => ({ key: f.drug, drug: f.drug, factor: f.factor === 0 ? 'multiplier' : `×${f.factor}`, basis: f.basis }))}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              LEDD is a comparison device, not a therapeutic target. Above roughly 1000 mg/day the risk of dyskinesia,
              impulse-control disorders and orthostatic hypotension rises steeply, and the correct response is usually to
              redistribute or replace levodopa (advanced therapies) rather than to keep escalating it.
            </p>
          </SectionCard>

          <SectionCard
            title="Atypical parkinsonism red-flag screen"
            subtitle="Weighted red-flag score — a high score should prompt reclassification away from idiopathic Parkinson disease"
            right={<StatusBadge level={pdSpecific.flagScore >= 6 ? 'crit' : pdSpecific.flagScore >= 3 ? 'warn' : 'ok'} doctor={`score ${pdSpecific.flagScore}/27`} patient={pdSpecific.flagScore >= 3 ? 'Some unusual features' : 'Typical pattern'} />}
          >
            <div className="flex flex-wrap gap-2">
              {ATYPICAL_REDFLAGS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleFlag(f.id)}
                  className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${redFlags.includes(f.id)
                    ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                    : 'border-slate-600/70 bg-slate-900 text-slate-400 hover:border-slate-500'}`}
                >
                  [{f.weight}] {f.label} — {f.pointsTo}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <Bar value={clamp(pdSpecific.flagScore / 27, 0, 1)} tone={pdSpecific.flagScore >= 6 ? 'crit' : pdSpecific.flagScore >= 3 ? 'warn' : 'ok'} label={`Atypia burden ${pdSpecific.flagScore}/27 — ${pdSpecific.atypia}`} />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              The weights are an ordinal teaching device, not a validated diagnostic instrument. Use the MDS clinical
              diagnostic criteria (2015) for actual classification: absolute exclusion criteria and supportive criteria
              carry formal weight there, and red-flag burden must be balanced against them.
            </p>
            <DataTable
              caption="Advanced therapy candidacy"
              columns={[
                { key: 'criterion', label: 'Criterion' },
                { key: 'required', label: 'Requirement' },
                { key: 'current', label: 'This patient', align: 'right' },
                { key: 'met', label: 'Met' },
              ]}
              rows={[
                { key: 'duration', criterion: 'Disease duration', required: '≥ 5 years', current: `${f1(last.month / 12)} years`, met: last.month >= 60 ? 'Yes' : 'No' },
                { key: 'response', criterion: 'Clear levodopa responsiveness', required: '≥ 30 % improvement on the challenge test', current: redFlags.includes('poorresponse') ? 'absent' : 'documented', met: redFlags.includes('poorresponse') ? 'No' : 'Yes' },
                { key: 'fluct', criterion: 'Troublesome fluctuations or dyskinesia', required: '≥ 2 h off-time daily despite optimal medical therapy', current: `LEDD ${f1(pdSpecific.computedLedd)} mg`, met: pdSpecific.recordedLedd >= 800 ? 'Yes' : 'No' },
                { key: 'cog', criterion: 'Cognition', required: 'No dementia (MoCA/MMSE screening)', current: 'not recorded', met: 'Assess' },
                { key: 'psych', criterion: 'Psychiatric stability', required: 'No uncontrolled psychosis, active impulse-control disorder or recurrent severe depression', current: 'not recorded', met: 'Assess' },
                { key: 'atypia', criterion: 'Diagnosis remains idiopathic PD', required: 'Atypia red-flag score low', current: `${pdSpecific.flagScore}/27`, met: pdSpecific.flagScore < 3 ? 'Yes' : 'No' },
              ]}
            />
            <p className="text-[11px] leading-relaxed text-slate-400">
              {pdSpecific.dbsCandidate
                ? 'On the recorded data this patient meets the motor criteria for an advanced-therapy review (DBS, levodopa-carbidopa intestinal gel or apomorphine infusion). Cognition and psychiatric stability still need formal assessment — they are the criteria that most often disqualify a patient who looks motorically ideal.'
                : 'This patient does not currently meet advanced-therapy criteria. Where the reason is atypical features rather than insufficient motor disease, the priority is re-diagnosis (MRI, DaT/SPECT where indicated, autonomic testing, oculomotor examination) rather than therapy escalation.'}
            </p>
          </SectionCard>
        </>
      ) : null}

      <SectionCard
        title="Disease-modifying therapy — what the evidence actually supports"
        subtitle="Effect sizes quoted from the pivotal trials, with the caveats that were in the papers rather than the press releases"
      >
        <DataTable
          columns={[
            { key: 'name', label: 'Intervention' },
            { key: 'effect', label: 'Reported effect' },
            { key: 'level', label: 'Evidence / trial' },
            { key: 'note', label: 'Clinical caveat' },
          ]}
          rows={EVIDENCE[trackKey].map((e) => ({ key: e.key, name: e.name, effect: e.effect, level: e.level, note: e.note }))}
        />
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Measurement properties of the instrument in use"
          subtitle="Why the slope can be trusted — or not — depends on the scale, not on the arithmetic"
        >
          <DataTable
            columns={[
              { key: 'scale', label: 'Scale' },
              { key: 'range', label: 'Range', align: 'right' },
              { key: 'mcid', label: 'Accepted MCID' },
              { key: 'ceiling', label: 'Known limitation' },
            ]}
            rows={[
              { key: 'alsfrs', scale: 'ALSFRS-R', range: '0–48', mcid: '≈ 1 point over 3 months (a 4-point change is clinically obvious)', ceiling: 'Floor effects late in disease; respiratory items depend on FVC availability and are often estimated rather than measured.' },
              { key: 'cdr', scale: 'CDR-SB', range: '0–18', mcid: '≈ 1 point in mild AD', ceiling: 'Ordinal with unequal intervals — treating it as continuous for slope estimation is a convention, not a measurement property.' },
              { key: 'mmse', scale: 'MMSE', range: '0–30', mcid: '2–3 points', ceiling: 'Education and language bias; ceiling effects in highly educated patients, floor effects in advanced disease.' },
              { key: 'adas', scale: 'ADAS-Cog11', range: '0–70', mcid: '3–4 points', ceiling: 'Practice effects on repeat administration; less sensitive in very mild and very severe stages.' },
              { key: 'updrs', scale: 'MDS-UPDRS Part III', range: '0–72', mcid: '≈ 4.6 points worsening / 3.25 improvement', ceiling: 'Assessor-dependent; must state on/off medication state, and off-state assessment is not always feasible or safe.' },
              { key: 'hy', scale: 'Hoehn & Yahr', range: '1–5', mcid: 'one stage', ceiling: 'Coarse, unidimensional and insensitive to change within a stage.' },
            ]}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            All slope estimates on this page are ordinary least squares over the recorded visits, with no adjustment for
            measurement error, regression to the mean, or informative censoring (patients who deteriorate fastest are also
            most likely to be lost to follow-up). That biases observed slopes towards the milder end of the spectrum.
          </p>
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
