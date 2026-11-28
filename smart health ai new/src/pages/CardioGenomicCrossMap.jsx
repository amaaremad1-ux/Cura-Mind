/**
 * CardioGenomicCrossMap (`/cardio-genomics`) — cross-maps cardiovascular
 * phenotypes onto their genomic substrates and, more usefully, onto the
 * *decisions* each genotype forces: surveillance intervals, drugs to avoid,
 * devices to consider, and relatives to screen.
 *
 * Clinical honesty notes baked into the page:
 *  - Penetrance figures are age-dependent and ascertainment-biased (most come
 *    from proband-identified families, which over-estimate penetrance versus
 *    population-identified carriers). They are shown as ranges, never points.
 *  - The QT correction formulas are exact arithmetic; the *choice* of formula
 *    is clinical, and at heart rates far from 60 bpm Bazett over- and
 *    under-corrects badly, so all four are displayed side by side.
 *  - Polygenic risk scores are population-level odds ratios. They are not
 *    diagnostic in an individual and are labelled as such everywhere.
 *  - Drug–gene avoidance lists follow the consensus credible-drug lists
 *    (CredibleMeds for QT, BrugadaDrugs for sodium-channel blockade); the page
 *    shows a teaching subset and says so.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);

/* ------------------------------------------------------------- QT arithmetic */

/** RR interval in seconds from heart rate; guarded so sliders can never divide by zero. */
const rrFromHr = (hr) => 60 / Math.max(hr, 20);

function qtCorrections(qtMs, hr) {
  const rr = rrFromHr(hr);
  const qt = qtMs / 1000;
  return {
    rr,
    bazett: (qt / Math.sqrt(rr)) * 1000,
    fridericia: (qt / Math.cbrt(rr)) * 1000,
    hodges: qtMs + 1.75 * (hr - 60),
    framingham: qtMs + 154 * (1 - rr),
  };
}

/**
 * Drug-induced torsades risk. The dominant single predictor is the corrected
 * QT itself; everything else is a recognised co-factor (hypokalaemia,
 * hypomagnesaemia, female sex, structural heart disease, bradycardia,
 * simultaneous QT-prolonging agents, CYP inhibition raising drug levels).
 */
function torsadesRisk(qtc, factors) {
  const active = factors.filter((x) => x.on);
  let score = 0;
  if (qtc >= 500) score += 4;
  else if (qtc >= 470) score += 3;
  else if (qtc >= 450) score += 1;
  score += active.length;
  const level = score >= 6 ? 'crit' : score >= 3 ? 'warn' : 'ok';
  const label = score >= 6 ? 'High — avoid QT-prolonging agents, correct electrolytes, continuous ECG'
    : score >= 3 ? 'Intermediate — single agent only, baseline and follow-up ECG, K+/Mg2+ repletion'
      : 'Low — standard prescribing';
  return { score, active: active.length, level, label };
}

/* ------------------------------------------------------------- ECG schematic */

/**
 * Deterministic stylised single-lead trace. Not a simulation of cardiac
 * electrophysiology — a teaching schematic whose five modifiers (QT stretch,
 * coved ST elevation, delta slur, epsilon notch, T-wave inversion) are the
 * hallmarks the page talks about.
 */
function ecgTrace(params) {
  const { qtMs = 400, coved = 0, delta = 0, epsilon = 0, tInvert = 0 } = params;
  const samples = 500;
  const gauss = (t, mu, sd, amp) => amp * Math.exp(-((t - mu) ** 2) / (2 * sd * sd));
  const qEnd = 0.2 + qtMs / 4000; // T wave ends scale with the QT interval
  const points = Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * 1.0;
    let v = gauss(t, 0.1, 0.02, 0.12); // P
    v += delta * gauss(t, 0.175, 0.02, 0.25); // slurred upstroke
    v += gauss(t, 0.19, 0.006, -0.18); // Q
    v += gauss(t, 0.2, 0.008, 1.0); // R
    v += gauss(t, 0.215, 0.008, -0.28); // S
    v += epsilon * gauss(t, 0.245, 0.01, 0.18); // post-QRS notch
    v += coved * Math.exp(-(t - 0.22) / 0.06) * (t > 0.22 ? 1 : 0); // coved ST
    v += (tInvert ? -1 : 1) * gauss(t, qEnd - 0.06, 0.05, 0.3); // T
    return `${(t * 620 + 10).toFixed(1)},${(70 - v * 46).toFixed(1)}`;
  });
  return points.join(' ');
}

/* ------------------------------------------------------------- variant library */

const VARIANTS = [
  {
    key: 'mybpc3', gene: 'MYBPC3', condition: 'Hypertrophic cardiomyopathy', mech: 'Sarcomere',
    inheritance: 'Autosomal dominant', penetrance: '≈ 50–70 % by age 60 (proband-ascertained)',
    hallmark: 'Asymmetric septal hypertrophy ± LVOT obstruction; ECG: deep narrow Q waves, giant T inversion (apical form)',
    echo: 'Wall ≥ 15 mm (≥ 13 mm with family history), non-dilated LV',
    management: 'Beta-blocker or verapamil for symptoms; disopyramide for obstruction; septal myectomy/alcohol ablation if drug-refractory; ICD by risk-factor algorithm',
    avoid: 'Digoxin and other positive inotropes, nitrates, high-dose diuretics and pure vasodilators in obstructive disease',
    screen: 'First-degree relatives: ECG + echo every 1–2 y from age 12 (more often if competitive sport); genetic cascade testing',
    ecg: {},
  },
  {
    key: 'myh7', gene: 'MYH7', condition: 'Hypertrophic cardiomyopathy (earlier, higher penetrance)', mech: 'Sarcomere',
    inheritance: 'Autosomal dominant', penetrance: '≈ 60–80 % by age 60',
    hallmark: 'Same phenotype as MYBPC3 but earlier expression and more malignant arrhythmia history in some families',
    echo: 'As above; apical aneurysm subset carries higher thromboembolic risk',
    management: 'As MYBPC3; lower threshold for ICD and for anticoagulating apical aneurysm',
    avoid: 'As MYBPC3',
    screen: 'As MYBPC3, starting in childhood',
    ecg: {},
  },
  {
    key: 'ttn', gene: 'TTN (truncating)', condition: 'Dilated cardiomyopathy', mech: 'Sarcomere',
    inheritance: 'Autosomal dominant', penetrance: '≈ 25–35 %; higher with a second hit (alcohol, pregnancy, chemotherapy)',
    hallmark: 'Dilated LV with reduced EF; arrhythmia can precede overt dysfunction',
    echo: 'LVEF < 50 % with LV dilatation, no loading-condition explanation',
    management: 'Full GDMT (ACEi/ARNI, beta-blocker, MRA, SGLT2i); ICD if LVEF ≤ 35 % on therapy; rhythm surveillance',
    avoid: 'Anthracyclines where an alternative exists; heavy alcohol',
    screen: 'Relatives: ECG + echo every 2–3 y; consider ambulatory rhythm monitoring',
    ecg: {},
  },
  {
    key: 'lmna', gene: 'LMNA', condition: 'DCM with conduction disease and laminopathy', mech: 'Nuclear envelope',
    inheritance: 'Autosomal dominant', penetrance: 'High; conduction disease often the first manifestation',
    hallmark: 'PR prolongation → AV block → atrial standstill; malignant VT out of proportion to LVEF',
    echo: 'DCM phenotype; thromboembolism even in paroxysmal AF',
    management: 'Pacemaker for AV block but ICD preferred (pacing does not prevent SCD); anticoagulate AF at any CHA₂DS₂-VASc; GDMT',
    avoid: 'Assuming a pacemaker is sufficient; withholding anticoagulation because AF is paroxysmal',
    screen: 'Relatives: ECG ± Holter annually from adolescence; echo 2–3 y',
    ecg: {},
  },
  {
    key: 'scn5a-brs', gene: 'SCN5A (loss of function)', condition: 'Brugada syndrome', mech: 'Sodium channel',
    inheritance: 'Autosomal dominant', penetrance: '≈ 10–30 %; fever, vagotonia and Na-channel blockers unmask events',
    hallmark: 'Type 1 coved ST elevation ≥ 2 mm in V1–V2 (spontaneous or drug-induced); VF/polymorphic VT, often at rest or with fever',
    echo: 'Structurally normal heart',
    management: 'ICD if aborted SCD or syncope with type 1 pattern; quinidine or isoprenaline for electrical storm; treat fever aggressively',
    avoid: 'Flecainide, propafenone, tricyclics, lithium, tricyclic-type antihistamines and the other BrugadaDrugs-list agents; unexplained febrile illness left untreated',
    screen: 'Relatives: ECG ± ajmaline/flecainide challenge; fever advice card',
    ecg: { coved: 0.55 },
  },
  {
    key: 'kcnq1', gene: 'KCNQ1', condition: 'Long QT syndrome type 1', mech: 'Potassium channel (Iks)',
    inheritance: 'Autosomal dominant', penetrance: '≈ 60–75 % of genotype-positive individuals show events or QT prolongation',
    hallmark: 'Events triggered by exercise, classically swimming; broad-based T waves',
    echo: 'Structurally normal heart',
    management: 'Non-selective beta-blockade (nadolol preferred); avoid QT-prolonging drugs and hypokalaemia; ICD after cardiac arrest or breakthrough events',
    avoid: 'Sotalol (QT-prolonging beta-blocker), macrolides, fluoroquinolones, ondansetron, citalopram, methadone, amiodarone',
    screen: 'Relatives: ECG from infancy; exercise ECG unmasking; genetic cascade',
    ecg: { qtMs: 520 },
  },
  {
    key: 'kcnh2', gene: 'KCNH2 (hERG)', condition: 'Long QT syndrome type 2', mech: 'Potassium channel (Ikr)',
    inheritance: 'Autosomal dominant', penetrance: '≈ 50–70 %',
    hallmark: 'Auditory triggers (alarm clocks) and postpartum period; low-amplitude bifid T waves',
    echo: 'Structurally normal heart',
    management: 'Beta-blockade; magnesium for torsades; ICD for survivors; extra vigilance postpartum',
    avoid: 'The hERG block list is long — most QT-prolonging drugs act on Ikr, so LQT2 carriers are the most drug-sensitive',
    screen: 'Relatives: ECG; counselling on drug list and on the postpartum window',
    ecg: { qtMs: 500 },
  },
  {
    key: 'scn5a-lqt3', gene: 'SCN5A (gain of function)', condition: 'Long QT syndrome type 3', mech: 'Sodium channel (late INa)',
    inheritance: 'Autosomal dominant', penetrance: '≈ 50 %; events at rest and during sleep, bradycardia-dependent',
    hallmark: 'Long ST segment with late-onset T wave; sinus bradycardia',
    echo: 'Structurally normal heart',
    management: 'Mexiletine shortens QT by blocking late INa; beta-blockade still used; pacing/ICD for bradycardia-pause dependence',
    avoid: 'Assuming beta-blockade alone is as protective as in LQT1/2 — it is least protective here',
    screen: 'Relatives: ECG including nocturnal/ambulatory recording',
    ecg: { qtMs: 510 },
  },
  {
    key: 'ldlr', gene: 'LDLR / APOB / PCSK9', condition: 'Familial hypercholesterolaemia', mech: 'Lipoprotein clearance',
    inheritance: 'Autosomal dominant (codominant at the lipid level)', penetrance: 'Near-complete biochemically; ASCVD risk accumulates from birth',
    hallmark: 'Untreated HeFH LDL-C typically 4.9–12 mmol/L (190–470 mg/dL); tendon xanthomata, corneal arcus before 45; HoFH presents in childhood',
    echo: 'Aortic root and valve cholesterol deposition in HoFH',
    management: 'High-intensity statin + ezetimibe; PCSK9 monoclonal or inclisiran; lipoprotein apheresis for HoFH; treat from childhood',
    avoid: 'Statin under-dosing "because they are young"; SLCO1B1*5 carriers and high-dose simvastatin (myopathy)',
    screen: 'Cascade screening: every first-degree relative has a 50 % prior probability — number needed to screen = 2',
    ecg: {},
  },
  {
    key: 'lpa', gene: 'LPA (kringle IV type 2 repeats)', condition: 'Elevated lipoprotein(a)', mech: 'Lipoprotein + thrombosis',
    inheritance: 'Codominant; levels set largely at birth', penetrance: 'Risk is continuous — ≈ 50 mg/dL (≈ 125 nmol/L) and above raises ASCVD and aortic stenosis risk',
    hallmark: 'Premature ASCVD and calcific aortic stenosis with otherwise ordinary lipids; LDL-C assays silently include Lp(a) cholesterol',
    echo: 'Aortic valve sclerosis/stenosis surveillance when Lp(a) is high',
    management: 'Aggressive LDL-C lowering to offset risk; no approved Lp(a)-lowering drug yet (pelacarsen/olpasiran outcomes trials ongoing); measure once in a lifetime',
    avoid: 'Repeating the test serially (levels are stable) and ignoring it because "LDL is at target"',
    screen: 'First-degree relatives: single Lp(a) measurement',
    ecg: {},
  },
  {
    key: 'gla', gene: 'GLA', condition: 'Fabry disease', mech: 'Lysosomal storage (Gb3)',
    inheritance: 'X-linked', penetrance: 'Hemizygous males near-complete; heterozygous females variable and late',
    hallmark: 'LVH mimic with low T1 on cardiac MRI; acroparaesthesia, angiokeratoma, hypohidrosis, proteinuria; short PR on ECG',
    echo: 'Concentric LVH, often with papillary-muscle enhancement',
    management: 'Enzyme replacement or migalastat (amenable variants); renal and rhythm surveillance; do not treat as sarcomeric HCM',
    avoid: 'Mis-labelling as HCM and missing a treatable storage disease',
    screen: 'Maternal-line relatives; females need serial cardiac and renal follow-up',
    ecg: { delta: 0.5 },
  },
  {
    key: 'ttr', gene: 'TTR (V122I, V30M, others)', condition: 'Hereditary ATTR cardiac amyloidosis', mech: 'Extracellular amyloid',
    inheritance: 'Autosomal dominant', penetrance: 'Age-dependent; V122I in ≈ 3–4 % of African-ancestry individuals, penetrance rises after 60',
    hallmark: 'HFpEF with low-voltage ECG despite thick walls; bilateral carpal tunnel, lumbar stenosis, neuropathy; bone-scintigraphy positive',
    echo: 'Thick walls, apical sparing on strain, bi-atrial enlargement',
    management: 'Tafamidis; patisiran/inotersen for polyneuropathy; careful diuresis; screen for arrhythmia',
    avoid: 'Digoxin (binds amyloid, toxicity) and aggressive calcium-channel blockade',
    screen: 'First-degree relatives from age 50 or 10 y before the index case',
    ecg: {},
  },
  {
    key: 'hfe', gene: 'HFE C282Y homozygosity', condition: 'Hereditary haemochromatosis', mech: 'Iron overload',
    inheritance: 'Autosomal recessive', penetrance: 'Biochemical penetrance high in male homozygotes; clinical cardiac disease only with sustained heavy overload',
    hallmark: 'Dilated or restrictive cardiomyopathy with diabetes and skin pigmentation; transferrin saturation > 45 %, high ferritin',
    echo: 'Dilated CM late; cardiac MRI T2* is the sensitive test',
    management: 'Venesection to ferritin < 50 µg/L; cardiac MRI T2* surveillance; chelation if venesection impossible',
    avoid: 'Iron and vitamin C supplementation; assuming a normal ECG excludes overload',
    screen: 'Siblings: genotype + ferritin/transferrin saturation; children only if the partner is also a carrier',
    ecg: {},
  },
  {
    key: 'fbn1', gene: 'FBN1', condition: 'Marfan syndrome', mech: 'Extracellular matrix (fibrillin-1)',
    inheritance: 'Autosomal dominant', penetrance: 'High but expression varies widely within families',
    hallmark: 'Aortic root dilatation at the sinuses of Valsalva; ectopia lentis; systemic score; dissection risk rises steeply above 50 mm',
    echo: 'Root Z-score surveillance every 6–12 months',
    management: 'Beta-blockade ± losartan; elective root replacement at ≥ 50 mm (≥ 45 mm with family history of dissection or rapid growth); avoid isometric strain',
    avoid: 'Competitive and isometric sport without assessment; fluoroquinolones are often avoided on theoretical aortic grounds',
    screen: 'First-degree relatives: echo + slit-lamp + genotype',
    ecg: {},
  },
  {
    key: 'pkp2', gene: 'PKP2 / DSP / DSG2', condition: 'Arrhythmogenic cardiomyopathy (ARVC)', mech: 'Desmosome',
    inheritance: 'Autosomal dominant', penetrance: '≈ 50 % by mid-life; exercise accelerates expression',
    hallmark: 'T inversion V1–V3, epsilon waves, VT of LBBB morphology; fibrofatty replacement, LV-dominant forms in DSP',
    echo: 'RV dilatation/dyskinesia; cardiac MRI for tissue characterisation',
    management: 'Exercise restriction, beta-blockade, ICD for secondary prevention or high-risk features; catheter ablation for recurrent VT',
    avoid: 'Endurance training — dose-dependently worsens penetrance',
    screen: 'Relatives: ECG, Holter, echo, MRI every 1–2 y through adolescence and young adulthood',
    ecg: { epsilon: 0.8, tInvert: 1 },
  },
  {
    key: 'ryr2', gene: 'RYR2', condition: 'Catecholaminergic polymorphic VT', mech: 'Sarcoplasmic reticulum calcium',
    inheritance: 'Autosomal dominant', penetrance: 'High in childhood for exercise-induced syncope; resting ECG normal',
    hallmark: 'Bidirectional or polymorphic VT on exertion or catecholamine infusion; structurally normal heart; resting ECG normal',
    echo: 'Normal',
    management: 'Nadolol at full dose, flecainide add-on, exercise restriction; left cardiac sympathetic denervation or ICD for breakthrough',
    avoid: 'Beta-blocker dose gaps and non-adherence — breakthrough events cluster around missed doses',
    screen: 'Relatives: exercise ECG from age 6–8; genetic cascade',
    ecg: {},
  },
  {
    key: 'prkag2', gene: 'PRKAG2', condition: 'Glycogen-storage cardiomyopathy (HCM mimic)', mech: 'Storage (glycogen, AMPK)',
    inheritance: 'Autosomal dominant', penetrance: 'High',
    hallmark: 'LVH with short PR and delta-like pre-excitation without an accessory pathway on EP study; conduction disease',
    echo: 'Concentric LVH',
    management: 'Pacing for conduction disease; transplant assessment earlier than sarcomeric HCM',
    avoid: 'Diagnosing "HCM with WPW" and offering ablation — there is no accessory pathway to ablate',
    screen: 'First-degree relatives: ECG + echo',
    ecg: { delta: 0.8 },
  },
  {
    key: 'lamp2', gene: 'LAMP2', condition: 'Danon disease', mech: 'Lysosomal-autophagic storage',
    inheritance: 'X-linked dominant', penetrance: 'Hemizygous males severe and early; females later cardiomyopathy',
    hallmark: 'Massive LVH with pre-excitation in a teenager, cognitive involvement, skeletal myopathy; early progression to heart failure',
    echo: 'Severe concentric or dilated phenotype by young adulthood',
    management: 'Early transplant listing; ICD for primary prevention; rhythm surveillance',
    avoid: 'Expecting a benign sarcomeric-HCM course',
    screen: 'Maternal-line relatives including apparently unaffected women',
    ecg: { delta: 0.9, qtMs: 380 },
  },
];

/* ------------------------------------------------------------- drug–gene cross-map */

const DRUG_GENE = [
  { gene: 'KCNQ1 / KCNH2 (LQT1–2)', drug: 'Sotalol, amiodarone, macrolides, fluoroquinolones, ondansetron, citalopram, methadone, haloperidol', effect: 'Ikr blockade on an already-reduced repolarisation reserve → torsades', severity: 'crit', action: 'Contraindicated; use the CredibleMeds "avoid" list at every prescription' },
  { gene: 'SCN5A (LQT3)', drug: 'Mexiletine, flecainide', effect: 'Late-INa blockade shortens QT — therapeutic, not toxic, in this genotype', severity: 'info', action: 'Genotype-directed therapy: LQT3 is the one long-QT genotype where a sodium-channel blocker helps' },
  { gene: 'SCN5A (Brugada)', drug: 'Flecainide, propafenone, tricyclics, lithium, tricyclic-type antihistamines', effect: 'Sodium-channel blockade unmasks the type 1 pattern and precipitates VF', severity: 'crit', action: 'Contraindicated; febrile illness must be treated promptly with antipyretics' },
  { gene: 'Sarcomeric HCM with obstruction', drug: 'Digoxin, dobutamine, nitrates, high-dose diuretics, pure vasodilators', effect: 'Increased contractility or reduced preload/afterload widens the LVOT gradient', severity: 'warn', action: 'Avoid in obstructive physiology; beta-blockade and disopyramide are the medical mainstay' },
  { gene: 'LDLR/APOB/PCSK9 (FH)', drug: 'Simvastatin 80 mg in SLCO1B1*5 carriers', effect: 'Reduced hepatic uptake → high systemic statin exposure → myopathy/rhabdomyolysis', severity: 'warn', action: 'Prefer rosuvastatin/atorvastatin at moderate dose, or genotype-guided selection; add ezetimibe and a PCSK9 inhibitor' },
  { gene: 'TTR amyloidosis', drug: 'Digoxin, verapamil', effect: 'Digoxin binds amyloid fibrils (toxicity at "therapeutic" levels); calcium-channel blockade worsens hypotension', severity: 'warn', action: 'Avoid; rate control with beta-blockade cautiously, pace if needed' },
  { gene: 'CYP2C19 *2/*2', drug: 'Clopidogrel after PCI', effect: 'No active metabolite → stent thrombosis risk', severity: 'crit', action: 'Use prasugrel or ticagrelor when the genotype is known loss-of-function' },
  { gene: 'CYP2C9 *2/*3 + VKORC1 −1639A', drug: 'Warfarin', effect: 'Markedly reduced dose requirement; standard loading over-anticoagulates', severity: 'warn', action: 'Genotype-guided starting dose, or choose a DOAC where eligible' },
  { gene: 'ABCG2 c.421C>A', drug: 'Rosuvastatin', effect: '≈ 2× exposure, common in East Asian ancestry', severity: 'info', action: 'Start at half the intended dose in known carriers' },
  { gene: 'GLA (Fabry)', drug: 'Amiodarone, chloroquine-like agents', effect: 'Drug-induced phospholipidosis mimics or masks storage cardiomyopathy', severity: 'info', action: 'Re-biopsy or re-image if a storage phenotype appears on these drugs' },
];

/* ------------------------------------------------------------- component */

export default function CardioGenomicCrossMap() {
  const { isDoctor } = useRole();
  const [variantKey, setVariantKey] = useState('kcnq1');
  const [qtMs, setQtMs] = useState(440);
  const [hr, setHr] = useState(72);
  const [relatives, setRelatives] = useState(6);
  const [prsPercentile, setPrsPercentile] = useState(50);
  const [factors, setFactors] = useState([
    { key: 'k', label: 'Hypokalaemia (K+ < 3.5 mmol/L)', on: false },
    { key: 'mg', label: 'Hypomagnesaemia', on: false },
    { key: 'female', label: 'Female sex', on: true },
    { key: 'shd', label: 'Structural heart disease / heart failure', on: false },
    { key: 'brady', label: 'Bradycardia or pauses', on: false },
    { key: 'two', label: 'Two or more QT-prolonging drugs together', on: false },
    { key: 'cyp', label: 'CYP inhibition raising drug levels', on: false },
  ]);

  const variant = useMemo(
    () => VARIANTS.reduce((a, v) => (v.key === variantKey ? v : a), VARIANTS[0]),
    [variantKey],
  );

  const qt = useMemo(() => qtCorrections(qtMs, hr), [qtMs, hr]);
  const qtcRef = qt.bazett;
  const risk = useMemo(() => torsadesRisk(qtcRef, factors), [qtcRef, factors]);

  const discordance = Math.max(qt.bazett, qt.fridericia, qt.hodges, qt.framingham)
    - Math.min(qt.bazett, qt.fridericia, qt.hodges, qt.framingham);

  const cascade = useMemo(() => {
    const prior = variant.inheritance.startsWith('X-linked')
      ? 0.5
      : variant.inheritance.startsWith('Autosomal recessive')
        ? 0.25
        : 0.5;
    const expected = relatives * prior;
    const nns = prior > 0 ? 1 / prior : 0;
    return { prior, expected, nns };
  }, [variant, relatives]);

  const prs = useMemo(() => {
    // Illustrative log-linear odds curve for an LDL-C/ASCVD polygenic score:
    // OR ≈ 1 at the median, ≈ 1.7 at the 90th, ≈ 3 at the 97th, ≈ 0.6 at the 20th.
    const z = (prsPercentile - 50) / 50;
    const or = Math.exp(z * 1.1);
    return { or, band: prsPercentile >= 97 ? 'Top 3 %' : prsPercentile >= 90 ? 'Top 10 %' : prsPercentile >= 80 ? 'Top 20 %' : prsPercentile <= 20 ? 'Bottom 20 %' : 'Intermediate' };
  }, [prsPercentile]);

  const drugRows = useMemo(
    () => DRUG_GENE.filter((d) => isDoctor || d.severity === 'crit'),
    [isDoctor],
  );

  const toggleFactor = (key) => setFactors((prev) => prev.map((x) => (x.key === key ? { ...x, on: !x.on } : x)));

  return (
    <PageShell
      kicker="Cardio-genomics"
      title="Cardio–Genomic Cross-Map"
      doctorLead="Eighteen genotype–phenotype pairs mapped onto the decisions they force: surveillance intervals, credible-drug avoidance, device thresholds and cascade-screening yield. QT arithmetic is shown in four corrections because the formula choice is itself a clinical decision."
      patientLead="Some heart conditions run in families because of a single changed gene. This page shows which gene, what it does to the heart, which everyday medicines become unsafe because of it, and which relatives should be checked."
      guidance="A genotype is a risk statement, not a verdict: penetrance is age-dependent and family-based figures over-estimate risk in people found by population screening."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">18 genotypes</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">4 QT corrections</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">cascade yield</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Selected genotype"
          value={variant.gene}
          doctorNote={`${variant.mech} · ${variant.inheritance}`}
          patientNote={variant.condition}
          tone="info"
        />
        <StatCard
          label="Penetrance"
          value={variant.penetrance.split('≈').pop().trim().slice(0, 18)}
          doctorNote={variant.penetrance}
          patientNote="Not everyone with the gene gets the condition"
          tone="warn"
        />
        <StatCard
          label="QTc (Bazett)"
          value={f1(qtcRef)}
          unit="ms"
          ci={`Fridericia ${f1(qt.fridericia)} ms · Hodges ${f1(qt.hodges)} ms`}
          doctorNote={`Spread across corrections ${f1(discordance)} ms at HR ${hr}`}
          patientNote={qtcRef > 470 ? 'Heart recovery between beats looks prolonged' : 'Heart recovery between beats looks usual'}
          tone={qtcRef >= 500 ? 'crit' : qtcRef >= 470 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Cascade yield"
          value={f1(cascade.expected)}
          unit={`of ${relatives} relatives`}
          ci={`prior probability ${(cascade.prior * 100).toFixed(0)} % · NNS ${f1(cascade.nns)}`}
          doctorNote={variant.inheritance}
          patientNote="Relatives who should be offered a test"
          tone="info"
        />
      </Grid>

      <SectionCard
        title="Variant library — pick a genotype to load its dossier"
        subtitle="Mechanism class drives the avoidance list; inheritance drives the cascade arithmetic"
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {VARIANTS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setVariantKey(v.key)}
              className={`rounded-lg border p-3 text-left transition ${variantKey === v.key
                ? 'border-cyan-400/60 bg-cyan-400/10'
                : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
            >
              <div className="font-mono text-[12px] text-cyan-200">{v.gene}</div>
              <div className="mt-1 text-[11px] text-slate-300">{v.condition}</div>
              <div className="mt-1 text-[10px] text-slate-500">{v.mech} · {v.inheritance}</div>
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title={`Dossier — ${variant.gene}: ${variant.condition}`}
        subtitle={variant.mech}
        right={<StatusBadge level="info" doctor={variant.inheritance} patient="Runs in families" />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-500">Hallmark</div>
              <p className="mt-1">{variant.hallmark}</p>
              <div className="mt-3 text-slate-500">Imaging</div>
              <p className="mt-1">{variant.echo}</p>
              <div className="mt-3 text-slate-500">Management</div>
              <p className="mt-1">{variant.management}</p>
            </div>
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 text-[11px] leading-relaxed text-rose-100">
              <div className="text-rose-300">Avoid / beware</div>
              <p className="mt-1">{variant.avoid}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-[11px] leading-relaxed text-emerald-100">
              <div className="text-emerald-300">Family screening</div>
              <p className="mt-1">{variant.screen}</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3">
              <div className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Schematic lead II / V1 trace — teaching figure, not a simulation</div>
              <svg viewBox="0 0 640 140" className="w-full">
                {[0, 1, 2, 3].map((g) => (
                  <line key={g} x1="10" x2="630" y1={20 + g * 33} y2={20 + g * 33} stroke="#1e293b" strokeWidth="0.7" />
                ))}
                <polyline fill="none" stroke="#34d399" strokeWidth="1.8" points={ecgTrace(variant.ecg)} />
                <text x="14" y="132" fill="#64748b" fontSize="9">0 ms</text>
                <text x="600" y="132" fill="#64748b" fontSize="9">1000 ms</text>
              </svg>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                {variant.ecg.coved
                  ? 'Coved ST-segment elevation merging into a negative T wave — the type 1 Brugada pattern.'
                  : variant.ecg.delta
                    ? 'Slurred upstroke (delta-like) with a short PR — pre-excitation without an ablatable accessory pathway in the storage phenotypes.'
                    : variant.ecg.epsilon
                      ? 'Small notch after the QRS (epsilon wave) with T inversion in V1–V3 — depolarisation delay in fibrofatty myocardium.'
                      : variant.ecg.qtMs
                        ? `QT stretched to ≈ ${variant.ecg.qtMs} ms equivalent — repolarisation prolongation is the whole phenotype.`
                        : 'No pathognomonic trace: the diagnosis lives in the imaging and the family history, which is itself the teaching point.'}
              </p>
            </div>
            <DataTable
              caption="Where this genotype sits in the cross-map"
              columns={[
                { key: 'axis', label: 'Axis' },
                { key: 'value', label: 'Value for this genotype' },
              ]}
              rows={[
                { key: 'mech', axis: 'Mechanism class', value: variant.mech },
                { key: 'inh', axis: 'Inheritance', value: variant.inheritance },
                { key: 'pen', axis: 'Penetrance (age-dependent)', value: variant.penetrance },
                { key: 'prior', axis: 'Prior probability in a first-degree relative', value: `${(cascade.prior * 100).toFixed(0)} %` },
                { key: 'nns', axis: 'Number needed to screen to find one carrier', value: f1(cascade.nns) },
              ]}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="QT correction calculator — four formulas, one decision"
        subtitle="Bazett over-corrects above 60 bpm and under-corrects below it; the spread between corrections is itself information"
        right={<StatusBadge level={risk.level} doctor={`TdP risk score ${risk.score}`} patient={risk.level === 'ok' ? 'Low risk' : risk.level === 'warn' ? 'Needs care' : 'High risk'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <label className="block text-[11px] text-slate-400">
              Measured QT {qtMs} ms
              <input type="range" min="300" max="600" step="5" value={qtMs} onChange={(e) => setQtMs(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">
              Heart rate {hr} bpm (RR {f2(qt.rr * 1000)} ms)
              <input type="range" min="30" max="150" step="1" value={hr} onChange={(e) => setHr(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <DataTable
              caption="Corrected QT by formula"
              columns={[
                { key: 'name', label: 'Correction' },
                { key: 'formula', label: 'Expression' },
                { key: 'val', label: 'QTc (ms)', align: 'right' },
                { key: 'call', label: 'Call' },
              ]}
              rows={[
                { key: 'b', name: 'Bazett', formula: 'QT / √RR', val: f1(qt.bazett), call: qt.bazett >= 500 ? '≥ 500 — high risk' : qt.bazett >= 470 ? 'prolonged' : 'within usual limits' },
                { key: 'f', name: 'Fridericia', formula: 'QT / RR^(1/3)', val: f1(qt.fridericia), call: qt.fridericia >= 500 ? '≥ 500 — high risk' : qt.fridericia >= 470 ? 'prolonged' : 'within usual limits' },
                { key: 'h', name: 'Hodges', formula: 'QT + 1.75(HR − 60)', val: f1(qt.hodges), call: qt.hodges >= 500 ? '≥ 500 — high risk' : qt.hodges >= 470 ? 'prolonged' : 'within usual limits' },
                { key: 'l', name: 'Framingham', formula: 'QT + 0.154(1 − RR)×1000', val: f1(qt.framingham), call: qt.framingham >= 500 ? '≥ 500 — high risk' : qt.framingham >= 470 ? 'prolonged' : 'within usual limits' },
              ]}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Spread across the four corrections is {f1(discordance)} ms at {hr} bpm.
              {hr > 90
                ? ' At this rate Bazett systematically over-corrects — trust Fridericia or Hodges for the decision.'
                : hr < 50
                  ? ' At this rate Bazett under-corrects — a "normal" Bazett QTc can hide a long QT in bradycardia, which is exactly the setting LQT3 events occur in.'
                  : ' Near 60 bpm the corrections agree, which is the only range where Bazett is safe to use alone.'}
            </p>
          </div>
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Torsades co-factors present in this patient</div>
            <div className="space-y-1.5">
              {factors.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  onClick={() => toggleFactor(x.key)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-[11px] transition ${x.on
                    ? 'border-amber-400/50 bg-amber-400/10 text-amber-100'
                    : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}
                >
                  <span className={`h-2.5 w-2.5 rounded-sm border ${x.on ? 'border-amber-300 bg-amber-300' : 'border-slate-600'}`} />
                  {x.label}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-3 text-[11px] leading-relaxed text-slate-300">
              <Bar value={Math.min(risk.score / 10, 1)} tone={risk.level} label={`Composite torsades risk score ${risk.score} / 10 (QTc band + ${risk.active} co-factor${risk.active === 1 ? '' : 's'})`} />
              <p className="mt-2">{risk.label}</p>
              <p className="mt-2 text-slate-500">
                The score is a teaching composite, not a validated instrument: the validated statements are that QTc ≥ 500 ms and
                the addition of a second QT-prolonging drug each multiply torsades risk, and that potassium and magnesium repletion
                is part of treatment, not an afterthought.
              </p>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Drug–gene cross-map — where the genotype changes the prescription"
        subtitle="A teaching subset of the credible-drug lists; the full lists live at CredibleMeds and BrugadaDrugs"
      >
        <DataTable
          columns={[
            { key: 'gene', label: 'Genotype' },
            { key: 'drug', label: 'Drug(s)' },
            { key: 'effect', label: 'Mechanism of harm or benefit' },
            ...(isDoctor ? [{ key: 'action', label: 'Prescribing action' }] : []),
            { key: 'sev', label: 'Grade' },
          ]}
          rows={drugRows.map((d, i) => ({
            key: `${d.gene}-${i}`,
            gene: d.gene,
            drug: d.drug,
            effect: d.effect,
            action: d.action,
            sev: d.severity === 'crit' ? 'AVOID' : d.severity === 'warn' ? 'CAUTION' : 'NOTE',
          }))}
        />
      </SectionCard>

      <SectionCard
        title="Cascade screening — the arithmetic that makes genetic medicine cost-effective"
        subtitle="One index case converts a population search into a family search with a 50 % prior"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <label className="block text-[11px] text-slate-400">
              First-degree relatives available to screen: {relatives}
              <input type="range" min="1" max="20" step="1" value={relatives} onChange={(e) => setRelatives(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <DataTable
              caption="Expected yield for the selected inheritance pattern"
              columns={[
                { key: 'rel', label: 'Relative class' },
                { key: 'prior', label: 'Prior probability', align: 'right' },
                { key: 'exp', label: 'Expected carriers here', align: 'right' },
              ]}
              rows={[
                { key: 'fd', rel: 'First-degree (parents, siblings, children)', prior: `${(cascade.prior * 100).toFixed(0)} %`, exp: f1(relatives * cascade.prior) },
                { key: 'sd', rel: 'Second-degree (aunts, uncles, grandparents)', prior: `${(cascade.prior * 50).toFixed(0)} %`, exp: f1(relatives * cascade.prior * 0.5) },
                { key: 'td', rel: 'Third-degree (first cousins)', prior: `${(cascade.prior * 25).toFixed(1)} %`, exp: f1(relatives * cascade.prior * 0.25) },
              ]}
            />
          </div>
          <div className="space-y-3">
            <Bar value={Math.min(cascade.expected / Math.max(relatives, 1), 1)} tone="info" label={`${f1(cascade.expected)} expected carriers among ${relatives} first-degree relatives`} />
            <p className="text-[11px] leading-relaxed text-slate-400">
              Number needed to screen to find one carrier is {f1(cascade.nns)} for {variant.inheritance.toLowerCase()} inheritance.
              Population screening for the same condition would need orders of magnitude more tests per case found, which is why
              every guideline pair — FH, HCM, LQTS, Marfan, ATTR, haemochromatosis — mandates cascade testing from an index case.
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {variant.inheritance.startsWith('Autosomal recessive')
                ? 'Recessive disease changes the geometry: siblings carry a 25 % prior, but children of the index case are obligate carriers only if the partner also carries a variant — partner testing precedes paediatric testing.'
                : variant.inheritance.startsWith('X-linked')
                  ? 'X-linked inheritance breaks the symmetry: all daughters of an affected male are obligate carriers, no son inherits from him, and heterozygous females still need surveillance because expression is variable but real.'
                  : 'Autosomal dominant inheritance gives every first-degree relative the same 50 % prior regardless of sex — the cleanest case in all of genomic medicine.'}
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Polygenic overlay — where the common-variant background shifts the same phenotype"
        subtitle="Population odds ratios, explicitly not individual predictions"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <label className="block text-[11px] text-slate-400">
              Polygenic score percentile: {prsPercentile} ({prs.band})
              <input type="range" min="1" max="99" step="1" value={prsPercentile} onChange={(e) => setPrsPercentile(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <Bar value={prsPercentile / 100} tone={prsPercentile >= 90 ? 'warn' : 'info'} label={`Illustrative odds ratio ×${f2(prs.or)} versus the median score`} />
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            A monogenic hit and a polygenic background multiply: an FH carrier in the top polygenic decile reaches threshold LDL-C
            and first events years earlier than an FH carrier in the bottom decile, and a "negative" monogenic panel in a top-decile
            polygenic individual does not mean low risk. What the score cannot do is diagnose: at an individual level the
            confidence interval around ×{f2(prs.or)} spans most of the useful range, which is why no guideline currently
            recommends acting on a polygenic score alone outside trials.
          </p>
        </div>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Interpretation limits — read before quoting a penetrance figure"
          subtitle="The reasons a genotype report is a prior, not a prognosis"
        >
          <DataTable
            columns={[
              { key: 'limit', label: 'Limitation' },
              { key: 'consequence', label: 'Consequence for this page' },
            ]}
            rows={[
              { key: 'asc', limit: 'Proband ascertainment bias', consequence: 'Penetrance from clinic families over-estimates risk in population-identified carriers (clearly shown for LQTS and HCM)' },
              { key: 'vus', limit: 'Variant-of-uncertain-significance rate', consequence: 'A VUS must never drive cascade testing or an ICD; only ACMG pathogenic/likely-pathogenic variants cascade' },
              { key: 'mosaic', limit: 'Mosaicism and de-novo variants', consequence: 'A negative blood test in a parent does not exclude gonadal mosaicism and recurrence risk' },
              { key: 'pheno', limit: 'Phenocopies and double heterozygosity', consequence: 'Hypertension and athlete\'s heart mimic sarcomeric HCM; two rare variants can compound severity' },
              { key: 'prs', limit: 'Polygenic scores are ancestry-specific', consequence: 'Scores trained on one ancestry mis-rank individuals of another; the curve above is illustrative only' },
              { key: 'ecg', limit: 'The trace on this page is schematic', consequence: 'It teaches morphology; diagnosis requires a real 12-lead with manual interval measurement' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
