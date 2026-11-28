import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar, DataTable } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

/**
 * Surgical Risk Planner — pre-operative stratification plus an optimisation
 * ("risk-modification / prehabilitation") pathway that can be priced in weeks.
 *
 * Score layer (transcribed from the published instruments):
 *   • RCRI / Lee index with Davis 2013 NSQIP class rates (0.4 / 0.9 / 4.2 / 6.6 %).
 *   • ARISCAT-structured pulmonary score with Canet 2010 strata (1.6 / 13.3 / 42.1 %).
 *   • Caprini VTE strata (0.5 / 1.5 / 3.0 / 6.0 % without prophylaxis).
 *   • Cockcroft–Gault creatinine clearance, ASA physical-status class.
 *
 * Mortality layer is a SYNTHETIC SURROGATE, not P-POSSUM, SRS or NSQIP:
 *   logit(p) = BETA0 + S − SHRINK · max(0, S − KNEE)²      with S = Σ rule logits
 * The quadratic term is a deliberate saturation device so that many adverse
 * features together cannot drive the estimate past the plausible range. Every
 * coefficient is shown in the audit table so a reviewer can reproduce the sum.
 *
 * Cardiopulmonary fitness uses VO2peak = 0.032 × 6MWD(m) + 3.0 mL/kg/min,
 * labelled here as a synthetic walk-test surrogate rather than a CPET result.
 */

const BETA0 = -7.6;
const SHRINK = 0.09;
const SHRINK_KNEE = 4;
const VO2_SLOPE = 0.032;
const VO2_INTERCEPT = 3.0;
const ML_PER_KG_PER_MET = 3.5;

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);
const pc = (n, d = 1) => `${(n * 100).toFixed(d)}%`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const SCR_UMOL_PER_MGDL = 88.4;

const ASA = {
  1: 'ASA I — normal healthy patient',
  2: 'ASA II — mild systemic disease, no functional limitation',
  3: 'ASA III — severe systemic disease with definite functional limitation',
  4: 'ASA IV — severe systemic disease that is a constant threat to life',
  5: 'ASA V — moribund, not expected to survive without the operation',
  6: 'ASA VI — brain-dead, organ donation',
};

const SURGERIES = [
  {
    key: 'skin', label: 'Minor skin / soft-tissue excision under local anaesthetic',
    tier: 'minor', tierLogit: 0, incision: 'peripheral', durationH: 0.75,
    wound: 'clean', woundFactor: 1.0, lyGain: 0.4,
    benefit: 'Removes a symptomatic or suspicious lesion; benefit is quality-of-life and diagnostic.',
  },
  {
    key: 'lapchole', label: 'Laparoscopic cholecystectomy — elective, biliary colic',
    tier: 'intermediate', tierLogit: 0.15, incision: 'upper-abdominal', durationH: 1.5,
    wound: 'clean-contaminated', woundFactor: 1.6, lyGain: 2.5,
    benefit: 'Ends recurrent biliary pain and prevents cholecystitis, gallstone pancreatitis and cholangitis.',
  },
  {
    key: 'tka', label: 'Total knee arthroplasty — elective, end-stage osteoarthritis',
    tier: 'intermediate', tierLogit: 0.15, incision: 'peripheral', durationH: 1.75,
    wound: 'clean', woundFactor: 1.0, lyGain: 3.0,
    benefit: 'Relieves pain and restores function; most of the gain is quality-adjusted rather than survival.',
  },
  {
    key: 'colectomy', label: 'Open right hemicolectomy — resectable colon cancer',
    tier: 'major', tierLogit: 0.55, incision: 'upper-abdominal', durationH: 3.0,
    wound: 'clean-contaminated', woundFactor: 1.6, lyGain: 6.5,
    benefit: 'Curative-intent resection; 5-year survival after R0 stage II/III right colectomy is roughly 65–80 %.',
  },
  {
    key: 'aaa-open', label: 'Open infrarenal abdominal aortic aneurysm repair — elective',
    tier: 'high', tierLogit: 1.0, incision: 'upper-abdominal', durationH: 3.5,
    wound: 'clean', woundFactor: 1.0, lyGain: 3.6,
    benefit: 'Removes rupture risk for a ≥5.5 cm aneurysm; UK EVAR trial 1 showed durable survival benefit over open repair at 8+ years.',
  },
  {
    key: 'aaa-evar', label: 'Endovascular aneurysm repair (EVAR) — same anatomy',
    tier: 'major', tierLogit: 0.55, incision: 'peripheral', durationH: 2.0,
    wound: 'clean', woundFactor: 1.0, lyGain: 3.3,
    benefit: 'Lower 30-day mortality than open repair, but no survival advantage beyond ~3 years and a lifelong re-intervention/surveillance burden.',
  },
  {
    key: 'whipple', label: 'Pancreaticoduodenectomy (Whipple) — resectable head lesion',
    tier: 'high', tierLogit: 1.0, incision: 'upper-abdominal', durationH: 6.0,
    wound: 'clean-contaminated', woundFactor: 1.6, lyGain: 1.4,
    benefit: 'Only potentially curative option; median survival ~20–28 months resected vs ~6–11 months unresected.',
  },
  {
    key: 'cabg', label: 'CABG ×3 on cardiopulmonary bypass',
    tier: 'high', tierLogit: 1.0, incision: 'intrathoracic', durationH: 4.5,
    wound: 'clean', woundFactor: 1.0, lyGain: 4.8,
    benefit: 'Survival advantage in three-vessel or left-main disease, especially with diabetes or impaired LV function.',
  },
  {
    key: 'perf', label: 'Emergency laparotomy — perforated viscus / faecal peritonitis',
    tier: 'high', tierLogit: 1.0, incision: 'upper-abdominal', durationH: 2.5,
    wound: 'dirty', woundFactor: 4.5, lyGain: 5.0,
    benefit: 'Life-saving source control; without it mortality approaches 100 %, so benefit is measured against certain death.',
  },
];

const INCISION_POINTS = { peripheral: 0, 'upper-abdominal': 17, intrathoracic: 25 };

const LIFE_EXPECTANCY = [
  { age: 50, m: 29.0, f: 32.6 },
  { age: 60, m: 21.3, f: 25.0 },
  { age: 65, m: 17.5, f: 20.9 },
  { age: 70, m: 13.9, f: 17.0 },
  { age: 75, m: 10.7, f: 13.4 },
  { age: 80, m: 7.8, f: 9.9 },
  { age: 85, m: 5.6, f: 7.0 },
  { age: 90, m: 3.9, f: 4.9 },
  { age: 95, m: 2.9, f: 3.6 },
];

const CFS_LABELS = {
  1: 'Very fit', 2: 'Well', 3: 'Managing well', 4: 'Vulnerable',
  5: 'Mildly frail', 6: 'Moderately frail', 7: 'Severely frail',
  8: 'Very severely frail', 9: 'Terminally ill',
};

const BASE_CASE = {
  surgeryKey: 'aaa-open',
  emergency: false,
  age: 74, sex: 'M', weightKg: 78, heightCm: 172,
  sbp: 152, dbp: 88, hr: 84, spo2: 95, rr: 16, tempC: 36.8,
  hb: 11.2, scrUmol: 128, albumin: 34, hba1c: 7.9,
  asa: 3, cigsDay: 10, quitWeeksAgo: 0,
  ihd: true, chf: false, cerebrovascular: false, insulin: false,
  copd: false, malignancy: false, priorVte: false, thrombophilia: false,
  varicose: true, centralLine: false, estrogen: false, bedRest: false,
  cfs: 5, fi: 0.28, sixMwd: 320,
};

const PRESETS = [
  { key: 'aaa', label: '74 M — elective open AAA repair', patch: {} },
  {
    key: 'lapchole', label: '55 F — elective laparoscopic cholecystectomy',
    patch: {
      surgeryKey: 'lapchole', emergency: false, age: 55, sex: 'F', weightKg: 74, heightCm: 163,
      sbp: 128, dbp: 78, hr: 72, spo2: 99, hb: 13.4, scrUmol: 71, albumin: 42, hba1c: 5.4,
      asa: 2, cigsDay: 0, ihd: false, varicose: false, copd: false, cfs: 2, fi: 0.08, sixMwd: 480,
    },
  },
  {
    key: 'perf', label: '83 M — emergency laparotomy, perforated diverticulitis',
    patch: {
      surgeryKey: 'perf', emergency: true, age: 83, sex: 'M', weightKg: 68, heightCm: 170,
      sbp: 96, dbp: 58, hr: 118, spo2: 91, rr: 26, tempC: 38.4, hb: 9.6, scrUmol: 186,
      albumin: 27, hba1c: 6.8, asa: 4, cigsDay: 0, ihd: true, chf: true, cerebrovascular: false,
      copd: true, malignancy: false, priorVte: false, cfs: 7, fi: 0.44, sixMwd: 140,
    },
  },
  {
    key: 'whipple', label: '68 F — Whipple for resectable pancreatic head mass',
    patch: {
      surgeryKey: 'whipple', emergency: false, age: 68, sex: 'F', weightKg: 63, heightCm: 161,
      sbp: 138, dbp: 82, hr: 88, spo2: 97, hb: 10.3, scrUmol: 84, albumin: 31, hba1c: 8.8,
      asa: 3, cigsDay: 0, ihd: false, chf: false, malignancy: true, priorVte: true,
      cfs: 5, fi: 0.26, sixMwd: 290, insulin: true,
    },
  },
];

/* ------------------------------------------------------------------ scores */

const crCl = (s) => ((140 - s.age) * s.weightKg * (s.sex === 'F' ? 0.85 : 1))
  / (72 * (s.scrUmol / SCR_UMOL_PER_MGDL));

const bmiOf = (s) => s.weightKg / ((s.heightCm / 100) ** 2);

const vo2peak = (s) => VO2_SLOPE * s.sixMwd + VO2_INTERCEPT;

const metOf = (s) => vo2peak(s) / ML_PER_KG_PER_MET;

function rcriPoints(s) {
  const surg = SURGERIES.find((x) => x.key === s.surgeryKey) ?? SURGERIES[0];
  const rows = [
    { hit: surg.tier === 'high' || surg.tier === 'major', why: 'High-risk surgery (intraperitoneal / intrathoracic / suprainguinal vascular)' },
    { hit: s.ihd, why: 'Ischaemic heart disease' },
    { hit: s.chf, why: 'Congestive cardiac failure' },
    { hit: s.cerebrovascular, why: 'Cerebrovascular disease' },
    { hit: s.insulin, why: 'Insulin-treated diabetes mellitus' },
    { hit: s.scrUmol > 177, why: 'Pre-operative creatinine > 177 µmol/L (2.0 mg/dL)' },
  ];
  return { points: rows.filter((r) => r.hit).length, rows };
}

const RCRI_RATES = [
  { max: 0, label: 'Class I — 0 predictors', rate: 0.004 },
  { max: 1, label: 'Class II — 1 predictor', rate: 0.009 },
  { max: 2, label: 'Class III — 2 predictors', rate: 0.042 },
  { max: 99, label: 'Class IV — ≥3 predictors', rate: 0.066 },
];

function ariscatPoints(s) {
  const surg = SURGERIES.find((x) => x.key === s.surgeryKey) ?? SURGERIES[0];
  const age = s.age <= 50 ? 0 : s.age <= 80 ? 7 : 16;
  const spo2 = s.spo2 >= 98 ? 0 : s.spo2 >= 96 ? 8 : 24;
  const hb = s.hb > 12 ? 0 : s.hb > 10 ? 8 : 24;
  const incision = INCISION_POINTS[surg.incision] ?? 0;
  const dur = surg.durationH < 2 ? 0 : surg.durationH <= 3 ? 16 : 23;
  const rows = [
    { name: 'Age', value: s.age <= 50 ? '≤50 y' : s.age <= 80 ? '51–80 y' : '>80 y', points: age },
    { name: 'Pre-op SpO₂ (room air)', value: `${s.spo2}%`, points: spo2 },
    { name: 'Pre-op haemoglobin', value: `${f1(s.hb)} g/dL`, points: hb },
    { name: 'Incision site', value: surg.incision, points: incision },
    { name: 'Planned duration', value: `${f2(surg.durationH)} h`, points: dur },
  ];
  return { points: rows.reduce((a, r) => a + r.points, 0), rows };
}

const ARISCAT_BANDS = [
  { max: 26, label: 'Low risk', rate: 0.016 },
  { max: 44, label: 'Intermediate risk', rate: 0.133 },
  { max: 999, label: 'High risk', rate: 0.421 },
];

function capriniPoints(s) {
  const surg = SURGERIES.find((x) => x.key === s.surgeryKey) ?? SURGERIES[0];
  const agePts = s.age >= 75 ? 3 : s.age >= 61 ? 2 : s.age >= 41 ? 1 : 0;
  const surgPts = surg.durationH > 0.75 ? 2 : 1;
  const rows = [
    { name: 'Age band', points: agePts },
    { name: surg.durationH > 0.75 ? 'Major surgery > 45 min' : 'Minor surgery', points: surgPts },
    { name: 'BMI > 25 kg/m²', points: bmiOf(s) > 25 ? 1 : 0 },
    { name: 'BMI > 40 kg/m² (additional)', points: bmiOf(s) > 40 ? 1 : 0 },
    { name: 'Current malignancy', points: s.malignancy ? 2 : 0 },
    { name: 'Previous VTE', points: s.priorVte ? 3 : 0 },
    { name: 'Known thrombophilia', points: s.thrombophilia ? 3 : 0 },
    { name: 'CHF or MI within 1 month', points: s.chf ? 1 : 0 },
    { name: 'Varicose veins', points: s.varicose ? 1 : 0 },
    { name: 'Central venous access', points: s.centralLine ? 2 : 0 },
    { name: 'Oestrogen therapy / HRT', points: s.estrogen ? 2 : 0 },
    { name: 'Confined to bed > 72 h', points: s.bedRest ? 2 : 0 },
  ];
  return { points: rows.reduce((a, r) => a + r.points, 0), rows };
}

const CAPRINI_BANDS = [
  { max: 0, label: 'Very low', rate: 0.005 },
  { max: 2, label: 'Low', rate: 0.015 },
  { max: 4, label: 'Moderate', rate: 0.030 },
  { max: 99, label: 'High', rate: 0.060 },
];

const bandOf = (bands, points) => bands.find((b) => points <= b.max) ?? bands[bands.length - 1];

function lifeExpectancy(age, sex) {
  const lo = LIFE_EXPECTANCY.reduce((a, r) => (r.age <= age ? r : a), LIFE_EXPECTANCY[0]);
  const hi = LIFE_EXPECTANCY.find((r) => r.age >= age) ?? LIFE_EXPECTANCY[LIFE_EXPECTANCY.length - 1];
  if (hi.age === lo.age) return sex === 'F' ? hi.f : hi.m;
  const t = clamp((age - lo.age) / (hi.age - lo.age), 0, 1);
  const v0 = sex === 'F' ? lo.f : lo.m;
  const v1 = sex === 'F' ? hi.f : hi.m;
  return v0 + (v1 - v0) * t;
}

/* ------------------------------------------------- synthetic mortality model */

const TIER_LOGIT = { minor: 0, intermediate: 0.15, major: 0.55, high: 1.0 };

function riskRules(s) {
  const surg = SURGERIES.find((x) => x.key === s.surgeryKey) ?? SURGERIES[0];
  const rcri = rcriPoints(s);
  const aris = ariscatPoints(s);
  const v = vo2peak(s);
  const cc = crCl(s);
  const b = bmiOf(s);
  return [
    {
      name: 'Age above 65',
      detail: `${s.age} y × 0.045 logit/year`,
      logit: s.age > 65 ? 0.045 * (s.age - 65) : 0,
    },
    { name: 'Emergency presentation', detail: 'No time for physiological optimisation', logit: s.emergency ? 0.95 : 0 },
    { name: `Procedure tier — ${surg.tier}`, detail: surg.label, logit: TIER_LOGIT[surg.tier] ?? 0 },
    { name: 'RCRI burden', detail: `${rcri.points} predictor(s) × 0.35`, logit: 0.35 * rcri.points },
    { name: 'ARISCAT burden', detail: `${aris.points} point(s) × 0.008`, logit: 0.008 * aris.points },
    { name: 'Clinical Frailty Scale', detail: `CFS ${s.cfs} — ${CFS_LABELS[s.cfs] ?? ''}`, logit: s.cfs >= 7 ? 1.0 : s.cfs >= 5 ? 0.35 : 0 },
    { name: 'Frailty index', detail: `FI ${f2(s.fi)} (Rockwood deficit accumulation)`, logit: s.fi >= 0.25 ? 0.6 : 0 },
    { name: 'Cardiopulmonary fitness', detail: `VO₂peak ${f1(v)} mL/kg/min (${f1(metOf(s))} MET) from 6MWD ${s.sixMwd} m`, logit: v < 10 ? 0.5 : v < 14 ? 0.2 : 0 },
    { name: 'Anaemia', detail: `Hb ${f1(s.hb)} g/dL`, logit: s.hb < 10 ? 0.4 : s.hb < 12 ? 0.15 : 0 },
    { name: 'Renal function', detail: `Cockcroft–Gault CrCl ${f1(cc)} mL/min`, logit: cc < 45 ? 0.35 : cc < 60 ? 0.15 : 0 },
    { name: 'Hypoalbuminaemia', detail: `Albumin ${f1(s.albumin)} g/L`, logit: s.albumin < 30 ? 0.45 : s.albumin < 35 ? 0.2 : 0 },
    { name: 'Body habitus', detail: `BMI ${f1(b)} kg/m²`, logit: b > 35 ? 0.3 : b < 18.5 ? 0.35 : 0 },
    { name: 'ASA physical status', detail: ASA[s.asa] ?? `ASA ${s.asa}`, logit: s.asa >= 4 ? 0.55 : s.asa === 3 ? 0.2 : 0 },
    { name: 'Active smoking', detail: s.cigsDay > 0 ? `${s.cigsDay} cigarettes/day` : `Ceased ${s.quitWeeksAgo} week(s) ago`, logit: s.cigsDay > 0 ? 0.25 : 0 },
    { name: 'Glycaemic control', detail: `HbA1c ${f1(s.hba1c)} %`, logit: s.hba1c > 8.5 ? 0.3 : 0 },
  ];
}

function riskModel(s) {
  const rules = riskRules(s);
  const contribs = rules.flatMap((r) => (r.logit > 0 ? [{ ...r }] : []));
  const sum = contribs.reduce((a, r) => a + r.logit, 0);
  const shrink = SHRINK * (Math.max(0, sum - SHRINK_KNEE) ** 2);
  const logit = BETA0 + sum - shrink;
  const p = 1 / (1 + Math.exp(-logit));
  return { contribs, sum, shrink, logit, p };
}

function ssiRate(s) {
  const surg = SURGERIES.find((x) => x.key === s.surgeryKey) ?? SURGERIES[0];
  const base = 0.02;
  const gly = Math.exp(0.35 * (s.hba1c - 7));
  const dur = 1 + 0.18 * Math.max(0, surg.durationH - 1);
  const habitus = bmiOf(s) > 30 ? 1.35 : 1;
  const smoke = s.cigsDay > 0 ? 1.3 : 1;
  const emerg = s.emergency ? 1.6 : 1;
  return clamp(base * surg.woundFactor * gly * dur * habitus * smoke * emerg, 0.001, 0.6);
}

/* ------------------------------------------------------------ optimisation */

const LEVERS = [
  {
    id: 'iron', weeks: 4,
    label: 'Patient-blood-management clinic — IV iron ± erythropoiesis-stimulating agent',
    applies: (s) => s.hb < 12.5,
    apply: (s) => ({ ...s, hb: Math.min(14.6, s.hb + 1.6) }),
    doctor: 'Corrects pre-operative anaemia above the 12 g/dL threshold and removes the transfusion trigger.',
    patient: 'Four weeks of iron given through a drip to build your blood count up before surgery.',
    evidence: 'NICE NG24 / international PBM consensus: treat anaemia before elective major surgery — reduces allogeneic transfusion and length of stay.',
  },
  {
    id: 'prehab', weeks: 6,
    label: 'Multimodal supervised prehabilitation — aerobic + resistance + protein',
    applies: (s) => s.sixMwd < 500,
    apply: (s) => ({ ...s, sixMwd: s.sixMwd + 85, cfs: Math.max(1, s.cfs - 1), fi: Math.max(0.05, s.fi - 0.04) }),
    doctor: 'Raises 6MWD and therefore surrogate VO₂peak; also shifts CFS down one grade.',
    patient: 'A six-week exercise and nutrition programme to make you strong enough to cope with the operation and recover faster.',
    evidence: 'Randomised prehabilitation trials show 20–90 m gains in 6MWD and faster return to baseline function; effect on hard mortality is not yet established.',
  },
  {
    id: 'cessation', weeks: 4,
    label: 'Smoking cessation — behavioural support plus varenicline/NRT',
    applies: (s) => s.cigsDay > 0,
    apply: (s) => ({ ...s, cigsDay: 0, quitWeeksAgo: 4, spo2: Math.min(99, s.spo2 + 2) }),
    doctor: 'Four weeks minimum is the threshold at which pulmonary complication rates begin to fall.',
    patient: 'Stopping smoking at least four weeks before your operation measurably lowers the chance of chest complications.',
    evidence: 'Wong et al. meta-analysis: ≥4 weeks of pre-operative abstinence reduces post-operative complications, with the largest effect on wound healing and pulmonary events.',
  },
  {
    id: 'nutrition', weeks: 4,
    label: 'Oral nutritional support — high-protein ± immunonutrition',
    applies: (s) => s.albumin < 35,
    apply: (s) => ({ ...s, albumin: Math.min(45, s.albumin + 4) }),
    doctor: 'Targets hypoalbuminaemia as a marker of nutritional risk; 7–14 days is the minimum effective window.',
    patient: 'Four weeks of high-protein supplements to help your wounds heal and keep infection risk down.',
    evidence: 'ESPEN surgical nutrition guideline: 7–14 days of nutritional support in malnourished patients reduces infectious complications.',
  },
  {
    id: 'cga', weeks: 3,
    label: 'Comprehensive geriatric assessment, deprescribing and delirium-prevention bundle',
    applies: (s) => s.fi >= 0.25 || s.cfs >= 5 || s.age >= 75,
    apply: (s) => ({ ...s, fi: Math.max(0.05, s.fi - 0.06), cfs: Math.max(1, s.cfs - 1) }),
    doctor: 'Reduces the deficit count driving the frailty index and removes anticholinergic/sedative load.',
    patient: 'A specialist older-person review that tidies up your medicines and plans how to keep you clear-headed after surgery.',
    evidence: 'Perioperative geriatric co-management reduces delirium and functional decline in frail surgical patients.',
  },
  {
    id: 'glycaemic', weeks: 6,
    label: 'Insulin-led glycaemic optimisation with diabetes specialist nursing',
    applies: (s) => s.hba1c > 7.2,
    apply: (s) => ({ ...s, hba1c: Math.max(6.3, s.hba1c - 1.2) }),
    doctor: 'Lowers HbA1c, which drives the surgical-site-infection surrogate and anastomotic healing.',
    patient: 'Getting your blood sugar into range before surgery lowers the risk of wound infection.',
    evidence: 'HbA1c > 8–8.5 % is consistently associated with higher surgical-site infection and mortality; optimisation targets HbA1c < 8 % where time allows.',
  },
  {
    id: 'cardiac', weeks: 6,
    label: 'Cardiology optimisation — rate/rhythm, blood pressure and ischaemia review',
    applies: (s) => s.ihd || s.hr > 90 || s.sbp > 145,
    apply: (s) => ({ ...s, hr: Math.min(76, s.hr), sbp: Math.min(138, s.sbp), dbp: Math.min(84, s.dbp), ihd: s.ihd && s.hr > 100 ? s.ihd : false }),
    doctor: 'Removes the ischaemic-heart-disease RCRI predictor where revascularisation or rate control resolves it.',
    patient: 'Seeing the heart specialist first so your heart rate and blood pressure are settled before the operation.',
    evidence: 'RCRI predictor; routine prophylactic revascularisation is NOT indicated (CARP trial) — optimisation means medical therapy and assessment, not stenting by default.',
  },
  {
    id: 'approach', weeks: 2,
    label: 'Switch to a less invasive approach for the same pathology',
    applies: (s) => s.surgeryKey === 'aaa-open',
    apply: (s) => ({ ...s, surgeryKey: 'aaa-evar' }),
    doctor: 'EVAR substitutes a major-tier procedure with peripheral access and a shorter anaesthetic.',
    patient: 'Doing the same repair through small groin punctures instead of a large tummy wound.',
    evidence: 'UK EVAR trial 1 / OVER: lower 30-day mortality than open repair, converging thereafter, with more re-interventions — anatomy must be suitable.',
  },
  {
    id: 'defer', weeks: 2,
    label: 'Resuscitate and convert an emergency into an expedited elective list',
    applies: (s) => s.emergency,
    apply: (s) => ({ ...s, emergency: false, hr: Math.min(96, s.hr), spo2: Math.min(97, s.spo2 + 2), scrUmol: Math.max(90, s.scrUmol - 30) }),
    doctor: 'Source control cannot always wait; where it can, 24–48 h of resuscitation removes the emergency penalty.',
    patient: 'Stabilising you first, then operating on a planned list rather than in the middle of the night.',
    evidence: 'Emergency status is one of the strongest single predictors of post-operative mortality across NCEPOD and NSQIP datasets.',
  },
  {
    id: 'vte', weeks: 1,
    label: 'Mechanical + pharmacological VTE prophylaxis plan agreed pre-operatively',
    applies: () => true,
    apply: (s) => s,
    doctor: 'Does not change mortality; halves the Caprini-stratum VTE incidence estimate.',
    patient: 'Planning blood-clot prevention (stockings plus a daily injection) before you go to theatre.',
    evidence: 'Caprini-stratified prophylaxis roughly halves VTE incidence in moderate/high strata; NICE NG89 requires a documented risk assessment.',
  },
];

const weeksLabel = (w) => `${w} week${w === 1 ? '' : 's'}`;

/* ---------------------------------------------------------------- component */

export default function SurgicalRiskPlanner() {
  const { isDoctor } = useRole();
  const [presetKey, setPresetKey] = useState('aaa');
  const [state, setState] = useState(BASE_CASE);
  const [selected, setSelected] = useState(['iron', 'prehab', 'cessation']);

  const surgery = useMemo(
    () => SURGERIES.find((x) => x.key === state.surgeryKey) ?? SURGERIES[0],
    [state.surgeryKey],
  );

  const base = useMemo(() => riskModel(state), [state]);
  const rcri = useMemo(() => rcriPoints(state), [state]);
  const aris = useMemo(() => ariscatPoints(state), [state]);
  const cap = useMemo(() => capriniPoints(state), [state]);
  const cc = crCl(state);
  const bmi = bmiOf(state);
  const v2 = vo2peak(state);
  const ssi = ssiRate(state);

  const levers = useMemo(() => {
    const eligible = LEVERS.filter((l) => l.applies(state));
    const rows = eligible.map((l) => {
      const after = riskModel(l.apply(state));
      return { lever: l, delta: base.p - after.p, after: after.p, eligible: true };
    });
    return { eligible, rows };
  }, [state, base.p]);

  const pathway = useMemo(() => {
    const order = LEVERS.filter((l) => selected.includes(l.id) && l.applies(state));
    const folded = order.reduce(
      (acc, l) => {
        const next = l.apply(acc.state);
        const m = riskModel(next);
        return {
          state: next,
          weeks: Math.max(acc.weeks, l.weeks),
          steps: [...acc.steps, { id: l.id, label: l.label, weeks: l.weeks, p: m.p, delta: acc.steps.length
            ? acc.steps[acc.steps.length - 1].p - m.p
            : base.p - m.p }],
        };
      },
      { state, weeks: 0, steps: [] },
    );
    const finalModel = riskModel(folded.state);
    return { ...folded, final: finalModel, finalState: folded.state };
  }, [selected, state, base.p]);

  const horizon = useMemo(() => {
    const p = base.p;
    const pf = pathway.final.p;
    const le = lifeExpectancy(state.age, state.sex);
    const gain = surgery.lyGain;
    const expected = (1 - p) * gain - p * le;
    const expectedOpt = (1 - pf) * gain - pf * le;
    const breakEven = gain / (gain + le);
    return { le, gain, expected, expectedOpt, breakEven, per100: p * 100, per1000: p * 1000 };
  }, [base.p, pathway.final.p, state.age, state.sex, surgery.lyGain]);

  const arr = base.p - pathway.final.p;
  const nnt = arr > 0.0001 ? Math.ceil(1 / arr) : null;
  const rrr = base.p > 0 ? arr / base.p : 0;
  const delayWeeks = pathway.weeks;

  const level = (p) => (p < 0.01 ? 'ok' : p < 0.05 ? 'warn' : 'crit');

  function applyPreset(key) {
    const p = PRESETS.find((x) => x.key === key);
    if (!p) return;
    setPresetKey(key);
    setState({ ...BASE_CASE, ...p.patch });
    setSelected(['iron', 'prehab', 'cessation']);
  }

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const naturalFreq = (p) => `${Math.round(p * 1000)} in 1,000`;

  return (
    <PageShell
      kicker="Peri-operative medicine"
      title="Surgical Risk Planner & Optimisation Pathway"
      doctorLead={`Selected case: ${surgery.label}${state.emergency ? ' (EMERGENCY)' : ''}. Synthetic 30-day mortality surrogate ${pc(base.p, 2)} (logit ${f2(base.logit)}, Σ rule logits ${f2(base.sum)} less saturation ${f2(base.shrink)}). RCRI ${rcri.points}/6 → MACE ${pc(bandOf(RCRI_RATES, rcri.points).rate)}; ARISCAT ${aris.points} → PPC ${pc(bandOf(ARISCAT_BANDS, aris.points).rate)}; Caprini ${cap.points} → VTE ${pc(bandOf(CAPRINI_BANDS, cap.points).rate)} without prophylaxis. CrCl ${f1(cc)} mL/min, VO₂peak ${f1(v2)} mL/kg/min (${f1(metOf(state))} MET), BMI ${f1(bmi)}, SSI surrogate ${pc(ssi)}. The mortality estimate is a documented synthetic logistic surrogate — not P-POSSUM, SRS or an NSQIP calculator.`}
      patientLead={`We estimate that about ${Math.round(base.p * 100)} out of every 100 people like you would not survive the 30 days after this operation (${naturalFreq(base.p)}). With ${delayWeeks > 0 ? `${delayWeeks} week${delayWeeks === 1 ? '' : 's'} of preparation` : 'no preparation'}, that estimate falls to about ${Math.round(pathway.final.p * 100)} in 100. These are estimates from a research tool, not a promise — your surgeon and anaesthetist will discuss your own numbers with you.`}
      guidance={`Ask your team three things: (1) can we treat my low blood count, blood sugar or nutrition before the operation? (2) what would a ${weeksLabel(Math.max(delayWeeks, 4))} exercise and breathing programme ("prehabilitation") do for me? (3) is there a keyhole or less invasive way to treat the same problem? None of these questions delays care that is genuinely urgent — your team will tell you if waiting is unsafe.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyPreset(p.key)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${presetKey === p.key
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="30-day mortality (surrogate)"
          value={pc(base.p, 2)}
          tone={level(base.p)}
          ci={isDoctor ? `logit ${f2(base.logit)} · 95% CI not computed (surrogate)` : undefined}
          doctorNote={`${naturalFreq(base.p)} · Σ logits ${f2(base.sum)}, saturation −${f2(base.shrink)}`}
          patientNote={`About ${Math.round(base.p * 100)} people in every 100 like you.`}
        />
        <StatCard
          label="Cardiac risk — RCRI"
          value={`${rcri.points}/6`}
          tone={rcri.points >= 3 ? 'crit' : rcri.points >= 1 ? 'warn' : 'ok'}
          ci={isDoctor ? `MACE ${pc(bandOf(RCRI_RATES, rcri.points).rate)} (Davis 2013, NSQIP)` : undefined}
          doctorNote={rcri.rows.filter((r) => r.hit).map((r) => r.why).join('; ') || 'No predictors present'}
          patientNote="How likely your heart is to be strained by the operation."
        />
        <StatCard
          label="Lung complications — ARISCAT"
          value={aris.points}
          tone={aris.points >= 45 ? 'crit' : aris.points >= 27 ? 'warn' : 'ok'}
          ci={isDoctor ? `${bandOf(ARISCAT_BANDS, aris.points).label} · PPC ${pc(bandOf(ARISCAT_BANDS, aris.points).rate)}` : undefined}
          doctorNote={`SpO₂ ${state.spo2}% · Hb ${f1(state.hb)} · ${surgery.incision} · ${f2(surgery.durationH)} h`}
          patientNote="Chest infections and breathing problems after the operation."
        />
        <StatCard
          label="Clot risk — Caprini"
          value={`${cap.points} pts`}
          tone={cap.points >= 5 ? 'crit' : cap.points >= 3 ? 'warn' : 'ok'}
          ci={isDoctor ? `${bandOf(CAPRINI_BANDS, cap.points).label} · ${pc(bandOf(CAPRINI_BANDS, cap.points).rate)} unprophylaxed` : undefined}
          doctorNote={`With LMWH + mechanical prophylaxis ≈ ${pc(bandOf(CAPRINI_BANDS, cap.points).rate / 2)}`}
          patientNote="Risk of a blood clot in the leg or lung if nothing is done to prevent it."
        />
      </Grid>

      <SectionCard
        title="Case parameters"
        subtitle="Every input feeds the audit table below — nothing here is hidden inside the model"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1 text-[11px] text-slate-400">
            Procedure
            <select
              value={state.surgeryKey}
              onChange={(e) => setState({ ...state, surgeryKey: e.target.value })}
              className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              {SURGERIES.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </label>
          {[
            { k: 'age', label: 'Age (years)', min: 18, max: 99, step: 1 },
            { k: 'weightKg', label: 'Weight (kg)', min: 35, max: 180, step: 1 },
            { k: 'heightCm', label: 'Height (cm)', min: 140, max: 210, step: 1 },
            { k: 'hb', label: 'Haemoglobin (g/dL)', min: 5, max: 18, step: 0.1 },
            { k: 'scrUmol', label: 'Creatinine (µmol/L)', min: 40, max: 600, step: 1 },
            { k: 'albumin', label: 'Albumin (g/L)', min: 15, max: 55, step: 1 },
            { k: 'hba1c', label: 'HbA1c (%)', min: 4, max: 15, step: 0.1 },
            { k: 'spo2', label: 'SpO₂ room air (%)', min: 78, max: 100, step: 1 },
            { k: 'sixMwd', label: '6-min walk distance (m)', min: 40, max: 700, step: 5 },
            { k: 'fi', label: 'Frailty index (0–1)', min: 0, max: 0.8, step: 0.01 },
            { k: 'cfs', label: 'Clinical Frailty Scale (1–9)', min: 1, max: 9, step: 1 },
            { k: 'asa', label: 'ASA class (1–6)', min: 1, max: 6, step: 1 },
            { k: 'cigsDay', label: 'Cigarettes / day', min: 0, max: 60, step: 1 },
          ].map((f) => (
            <label key={f.k} className="space-y-1 text-[11px] text-slate-400">
              {f.label}
              <input
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={state[f.k]}
                onChange={(e) => setState({ ...state, [f.k]: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
              <span className="block text-xs tabular-nums text-cyan-200">{f1(state[f.k])}</span>
            </label>
          ))}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wide text-slate-400">Sex / urgency / comorbidity</div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <select
                value={state.sex}
                onChange={(e) => setState({ ...state, sex: e.target.value })}
                className="rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1 text-xs text-slate-200"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
              {[
                { k: 'emergency', label: 'Emergency' },
                { k: 'ihd', label: 'IHD' },
                { k: 'chf', label: 'CHF' },
                { k: 'cerebrovascular', label: 'CVA' },
                { k: 'insulin', label: 'Insulin DM' },
                { k: 'copd', label: 'COPD' },
                { k: 'malignancy', label: 'Malignancy' },
                { k: 'priorVte', label: 'Prior VTE' },
                { k: 'thrombophilia', label: 'Thrombophilia' },
                { k: 'centralLine', label: 'Central line' },
              ].map((c) => (
                <button
                  key={c.k}
                  type="button"
                  onClick={() => setState({ ...state, [c.k]: !state[c.k] })}
                  className={`rounded-lg border px-2 py-1 transition ${state[c.k]
                    ? 'border-purple-400/60 bg-purple-500/20 text-purple-200'
                    : 'border-slate-600/70 bg-slate-900 text-slate-400 hover:border-slate-500'}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Derived: BMI {f1(bmi)} kg/m² · Cockcroft–Gault CrCl {f1(cc)} mL/min (SCr {f1(state.scrUmol / SCR_UMOL_PER_MGDL)} mg/dL) ·
          surrogate VO₂peak = {VO2_SLOPE} × {state.sixMwd} m + {VO2_INTERCEPT} = {f1(v2)} mL/kg/min = {f1(metOf(state))} MET ·
          life expectancy at {state.age} y ({state.sex === 'F' ? 'female' : 'male'}) ≈ {f1(horizon.le)} y.
        </p>
      </SectionCard>

      <SectionCard
        title="Mortality surrogate — full logit audit"
        subtitle={`logit(p) = ${BETA0} + Σ rule logits − ${SHRINK} × max(0, Σ − ${SHRINK_KNEE})² · coefficients are synthetic and shown for reproducibility, not validated against a registry`}
        right={<StatusBadge level={level(base.p)} doctor={`p = ${pc(base.p, 3)}`} patient={base.p < 0.01 ? 'Low risk' : base.p < 0.05 ? 'Raised risk' : 'High risk'} />}
      >
        <DataTable
          caption="Only non-zero rules are listed; the sum reproduces the logit exactly."
          columns={[
            { key: 'name', label: 'Risk rule' },
            { key: 'detail', label: 'Value' },
            { key: 'logit', label: 'Logit', align: 'right' },
            { key: 'or', label: 'Odds ratio', align: 'right' },
          ]}
          rows={base.contribs.map((c, i) => ({
            key: `${c.name}-${i}`,
            name: c.name,
            detail: c.detail,
            logit: `+${f3(c.logit)}`,
            or: `×${f2(Math.exp(c.logit))}`,
          }))}
        />
        <div className="grid gap-3 text-[11px] text-slate-400 md:grid-cols-3">
          <div>Intercept β₀ = {f2(BETA0)} → baseline {pc(1 / (1 + Math.exp(-BETA0)), 3)} for a risk-free reference patient.</div>
          <div>Σ rule logits = {f2(base.sum)}; saturation term = −{f2(base.shrink)} (only bites above Σ = {SHRINK_KNEE}).</div>
          <div>Final logit = {f2(base.logit)} → p = {pc(base.p, 3)} → {naturalFreq(base.p)}.</div>
        </div>
      </SectionCard>

      <SectionCard
        title="Published-stratifier cross-check"
        subtitle="Independent instruments that do not share the synthetic coefficients above — use them to sanity-check the surrogate"
      >
        <DataTable
          columns={[
            { key: 'tool', label: 'Instrument' },
            { key: 'score', label: 'Score', align: 'right' },
            { key: 'band', label: 'Stratum' },
            { key: 'outcome', label: 'Outcome' },
            { key: 'rate', label: 'Published rate', align: 'right' },
          ]}
          rows={[
            {
              key: 'rcri', tool: 'RCRI / Lee index (MACE)', score: `${rcri.points}`,
              band: bandOf(RCRI_RATES, rcri.points).label, outcome: 'Major adverse cardiac event',
              rate: pc(bandOf(RCRI_RATES, rcri.points).rate),
            },
            {
              key: 'ariscat', tool: 'ARISCAT-structured (PPC)', score: `${aris.points}`,
              band: bandOf(ARISCAT_BANDS, aris.points).label, outcome: 'Post-operative pulmonary complication',
              rate: pc(bandOf(ARISCAT_BANDS, aris.points).rate),
            },
            {
              key: 'caprini', tool: 'Caprini (VTE)', score: `${cap.points}`,
              band: bandOf(CAPRINI_BANDS, cap.points).label, outcome: 'DVT/PE within 30 days, no prophylaxis',
              rate: pc(bandOf(CAPRINI_BANDS, cap.points).rate),
            },
            {
              key: 'ssi', tool: 'SSI surrogate (synthetic)', score: `${surgery.wound}`,
              band: `Wound factor ×${f1(surgery.woundFactor)}`, outcome: 'Surgical-site infection',
              rate: pc(ssi),
            },
            {
              key: 'fitness', tool: '6MWD → VO₂peak surrogate', score: `${state.sixMwd} m`,
              band: v2 < 10 ? 'High risk (<10 mL/kg/min)' : v2 < 14 ? 'Borderline (10–14)' : 'Acceptable (>14)',
              outcome: 'Failure to rescue / prolonged ventilation',
              rate: `${f1(v2)} mL/kg/min`,
            },
          ]}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          ARISCAT component weights and stratum rates are transcribed from Canet et&nbsp;al., <em>Anesthesiology</em> 2010;112:1314;
          RCRI stratum rates from Davis et&nbsp;al., <em>J Am Coll Cardiol</em> 2013;61:1590; Caprini strata from Caprini 2005.
          Verify the transcribed weights against the source tables before any real use — this prototype has not been
          validated against a registry and must not drive a clinical decision on its own.
        </p>
      </SectionCard>

      <SectionCard
        title="Optimisation levers — marginal effect measured, not asserted"
        subtitle={`Each eligible lever is applied to the current case in isolation and the surrogate re-run, so the effect below is the true marginal movement for THIS patient`}
        right={<span className="text-[11px] text-slate-400">{levers.rows.length} applicable of {LEVERS.length}</span>}
      >
        <DataTable
          columns={[
            { key: 'sel', label: '' },
            { key: 'lever', label: 'Intervention' },
            { key: 'weeks', label: 'Time', align: 'right' },
            { key: 'after', label: 'Risk after', align: 'right' },
            { key: 'delta', label: 'Absolute reduction', align: 'right' },
            { key: 'note', label: 'Basis' },
          ]}
          rows={levers.rows.map((r) => ({
            key: r.lever.id,
            sel: (
              <input
                type="checkbox"
                checked={selected.includes(r.lever.id)}
                onChange={() => toggle(r.lever.id)}
                className="h-4 w-4 accent-emerald-500"
                aria-label={`Select ${r.lever.label}`}
              />
            ),
            lever: r.lever.label,
            weeks: weeksLabel(r.lever.weeks),
            after: pc(r.after, 3),
            delta: r.delta > 0.00005 ? `−${pc(r.delta, 2)}` : 'no change in mortality',
            note: r.lever.evidence,
          }))}
          empty="No lever applies to this case — the physiology is already optimised for the metrics this model reads."
        />
      </SectionCard>

      <SectionCard
        title="Sequenced optimisation pathway"
        subtitle={`Levers run in parallel where clinically compatible; total pre-operative delay = the longest single lever (${weeksLabel(delayWeeks)})`}
        right={
          <StatusBadge
            level={level(pathway.final.p)}
            doctor={`post-optimisation p = ${pc(pathway.final.p, 3)}`}
            patient={pathway.final.p < 0.01 ? 'Much lower risk' : pathway.final.p < 0.05 ? 'Lower risk' : 'Still high risk'}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Bar value={clamp(base.p * 10, 0, 1)} tone={level(base.p)} label={`Before optimisation — ${pc(base.p, 2)} (${naturalFreq(base.p)})`} />
            <Bar value={clamp(pathway.final.p * 10, 0, 1)} tone={level(pathway.final.p)} label={`After ${weeksLabel(delayWeeks)} — ${pc(pathway.final.p, 2)} (${naturalFreq(pathway.final.p)})`} />
            <div className="grid gap-3 text-[11px] text-slate-400 md:grid-cols-3">
              <div>
                <span className="block text-slate-500">Absolute risk reduction</span>
                <span className="text-base tabular-nums text-emerald-300">{pc(arr, 2)}</span>
              </div>
              <div>
                <span className="block text-slate-500">Relative risk reduction</span>
                <span className="text-base tabular-nums text-emerald-300">{pc(rrr, 1)}</span>
              </div>
              <div>
                <span className="block text-slate-500">Number needed to optimise</span>
                <span className="text-base tabular-nums text-emerald-300">{nnt ?? '—'}</span>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              NNO = 1/ARR: {nnt ?? '—'} patient{selected.length === 1 ? '' : 's'} would need this pathway to prevent one
              peri-operative death in this model. That is an estimate from a synthetic surrogate — the real-world effect of
              prehabilitation on mortality has not been demonstrated in randomised trials.
            </p>
          </div>
          <div className="space-y-2">
            {pathway.steps.length === 0 ? (
              <p className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] text-slate-400">
                No levers selected. Tick the interventions above to build a pathway.
              </p>
            ) : (
              <svg viewBox="0 0 420 150" className="h-40 w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label="Risk trajectory across the optimisation pathway">
                {[0, 0.25, 0.5, 0.75, 1].map((g) => (
                  <line key={g} x1="34" x2="410" y1={130 - g * 110} y2={130 - g * 110} stroke="#334155" strokeWidth="0.6" />
                ))}
                <polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  points={[
                    `34,${130 - clamp(base.p / 0.3, 0, 1) * 110}`,
                    ...pathway.steps.map((st, i) => `${34 + ((i + 1) * 376) / (pathway.steps.length + 0.5)},${130 - clamp(st.p / 0.3, 0, 1) * 110}`),
                  ].join(' ')}
                />
                <text x="4" y="24" fill="#64748b" fontSize="8">30%</text>
                <text x="4" y="134" fill="#64748b" fontSize="8">0%</text>
                {pathway.steps.map((st, i) => (
                  <text key={st.id} x={34 + ((i + 1) * 376) / (pathway.steps.length + 0.5)} y="146" fill="#94a3b8" fontSize="7" textAnchor="middle">
                    {st.label.split('—')[0].trim().slice(0, 18)}
                  </text>
                ))}
              </svg>
            )}
            <DataTable
              caption="Cumulative pathway steps"
              columns={[
                { key: 'step', label: 'Step' },
                { key: 'w', label: 'Weeks', align: 'right' },
                { key: 'p', label: 'Risk', align: 'right' },
                { key: 'd', label: 'Δ', align: 'right' },
              ]}
              rows={pathway.steps.map((st, i) => ({
                key: st.id,
                step: `${i + 1}. ${st.label.split('—')[0].trim()}`,
                w: st.weeks,
                p: pc(st.p, 3),
                d: st.delta > 0.00005 ? `−${pc(st.delta, 2)}` : '0.00%',
              }))}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Risk–benefit horizon and the delay question"
        subtitle="Does the expected survival benefit of the operation outweigh both the peri-operative risk and the cost of waiting?"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-950/50 p-4">
            <div className="text-[11px] uppercase tracking-wide text-slate-400">Expected life-years (synthetic arithmetic)</div>
            <div className="space-y-1 text-[11px] text-slate-400">
              <div>Benefit if survived: {f1(horizon.gain)} life-years — {surgery.benefit}</div>
              <div>Life-years lost if the patient dies: {f1(horizon.le)} (period life expectancy at {state.age} y, {state.sex === 'F' ? 'female' : 'male'})</div>
              <div>Expected value = (1 − p) × {f1(horizon.gain)} − p × {f1(horizon.le)}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-slate-500">Operate now</div>
                <div className={`text-xl tabular-nums ${horizon.expected > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {horizon.expected > 0 ? '+' : '−'}{f2(Math.abs(horizon.expected))} LY
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Optimise first ({weeksLabel(delayWeeks)})</div>
                <div className={`text-xl tabular-nums ${horizon.expectedOpt > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {horizon.expectedOpt > 0 ? '+' : '−'}{f2(Math.abs(horizon.expectedOpt))} LY
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-400">
              Break-even operative mortality = {pc(horizon.breakEven, 1)}. Above that threshold the expected life-years
              from proceeding are negative in this arithmetic.
            </div>
          </div>
          <div className="space-y-3">
            <StatusBadge
              level={base.p < horizon.breakEven ? 'ok' : 'crit'}
              doctor={`p ${pc(base.p, 2)} ${base.p < horizon.breakEven ? '<' : '≥'} break-even ${pc(horizon.breakEven, 1)}`}
              patient={base.p < horizon.breakEven ? 'Benefit outweighs the risk' : 'Risk outweighs the benefit'}
            />
            <p className="text-[11px] leading-relaxed text-slate-400">
              {base.p < horizon.breakEven
                ? `Proceeding is arithmetically favourable, but a ${weeksLabel(delayWeeks)} optimisation window would move expected value from ${horizon.expected > 0 ? '+' : '−'}${f2(Math.abs(horizon.expected))} to ${horizon.expectedOpt > 0 ? '+' : '−'}${f2(Math.abs(horizon.expectedOpt))} life-years. Only take that delay if the pathology itself can safely wait.`
                : `Expected life-years are negative at current risk. Either reduce the risk (optimise, change approach, downgrade the procedure) or reconsider whether this operation is the right one.`}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {state.emergency
                ? 'This is an emergency case: the optimisation window above is NOT available. Delay for source control carries its own mortality, and the emergency penalty (+0.95 logit) reflects that trade-off rather than recommending postponement.'
                : 'This is an elective case, so a bounded optimisation window is clinically available. Waiting time itself carries risk (aneurysm growth, tumour progression, deconditioning) that this simple arithmetic does not model — it must be weighed by the operating team.'}
            </p>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
              This panel is a structured way of framing a shared decision. It is not a decision rule: no validated
              instrument converts an operative-risk estimate into a recommendation to proceed, and the arithmetic above
              uses a synthetic mortality surrogate and an approximate life-expectancy table.
            </div>
          </div>
        </div>
      </SectionCard>

      {isDoctor ? (
        <SectionCard title="Post-optimisation physiology" subtitle="What the pathway actually changes in the record — the auditable diff">
          <DataTable
            columns={[
              { key: 'field', label: 'Field' },
              { key: 'before', label: 'Before', align: 'right' },
              { key: 'after', label: 'After pathway', align: 'right' },
              { key: 'moved', label: '' },
            ]}
            rows={[
              { key: 'hb', field: 'Haemoglobin (g/dL)', before: f1(state.hb), after: f1(pathway.finalState.hb), moved: pathway.finalState.hb !== state.hb ? '▲' : '' },
              { key: 'six', field: '6MWD (m)', before: `${state.sixMwd}`, after: `${pathway.finalState.sixMwd}`, moved: pathway.finalState.sixMwd !== state.sixMwd ? '▲' : '' },
              { key: 'vo2', field: 'Surrogate VO₂peak', before: f1(vo2peak(state)), after: f1(vo2peak(pathway.finalState)), moved: '' },
              { key: 'cfs', field: 'Clinical Frailty Scale', before: `${state.cfs}`, after: `${pathway.finalState.cfs}`, moved: pathway.finalState.cfs !== state.cfs ? '▼' : '' },
              { key: 'fi', field: 'Frailty index', before: f2(state.fi), after: f2(pathway.finalState.fi), moved: pathway.finalState.fi !== state.fi ? '▼' : '' },
              { key: 'alb', field: 'Albumin (g/L)', before: `${state.albumin}`, after: `${pathway.finalState.albumin}`, moved: pathway.finalState.albumin !== state.albumin ? '▲' : '' },
              { key: 'a1c', field: 'HbA1c (%)', before: f1(state.hba1c), after: f1(pathway.finalState.hba1c), moved: pathway.finalState.hba1c !== state.hba1c ? '▼' : '' },
              { key: 'smoke', field: 'Cigarettes/day', before: `${state.cigsDay}`, after: `${pathway.finalState.cigsDay}`, moved: pathway.finalState.cigsDay !== state.cigsDay ? '▼' : '' },
              { key: 'proc', field: 'Procedure', before: surgery.label, after: (SURGERIES.find((x) => x.key === pathway.finalState.surgeryKey) ?? surgery).label, moved: pathway.finalState.surgeryKey !== state.surgeryKey ? '⇄' : '' },
              { key: 'em', field: 'Emergency', before: state.emergency ? 'Yes' : 'No', after: pathway.finalState.emergency ? 'Yes' : 'No', moved: '' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
