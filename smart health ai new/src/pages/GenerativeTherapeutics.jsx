import { useMemo, useState } from 'react';
import { useRole } from '../context/RoleContext.jsx';
import {
  Bar,
  DataTable,
  Grid,
  PageShell,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../components/ux/UxKit.jsx';

/* ============================================================================
 * Generative therapeutics — counterfactual recovery-path planner.
 *
 * Risk core is a SYNTHETIC multiplicative-hazard surrogate:
 *     RR      = Π HRᵢ(xᵢ) · Π (pleiotropic drug HR)^κ
 *     p₁₀     = 1 − (1 − p₀)^RR
 * with p₀ calibrated to 0.9 % for an ideal-risk 55 y female. Every HR is
 * exposed in the audit table below the planner so a clinician can see exactly
 * which coefficient produced which risk number. It is deliberately NOT the
 * validated Pooled Cohort Equation / SCORE2 — it is an educational surrogate
 * for a synthetic patient, and the non-additivity factor κ = 0.8 damps stacked
 * drug benefits so combined therapy is not over-credited.
 * ========================================================================== */

const P0 = 0.009;
const MALE_HR = 1.3;
const KAPPA = 0.8; // non-additivity discount applied to stacked pleiotropic log-HRs

const BASE = {
  id: 'TWIN-0447',
  label: 'Synthetic case — metabolic–renal–atherothrombotic cluster',
  age: 58,
  sex: 'M',
  height: 1.72,
  weight: 96,
  sbp: 148,
  dbp: 92,
  ldl: 3.6,
  hdl: 0.95,
  tg: 1.9,
  hba1c: 8.4,
  crp: 4.2,
  lpa: 62,
  egfr: 72,
  acr: 85,
  k: 4.4,
  smoking: 'current',
  bleed: false,
  egfrSlopeUntreated: -2.6, // mL/min/1.73 m² per year
};

/** Hazard-ratio ladder, shown verbatim in the audit table. */
const HR_RULES = [
  { key: 'age', factor: 'Age', rule: '1.90 ^ ((age − 55) / 10)', note: '≈doubling per decade above 55' },
  { key: 'sbp', factor: 'Systolic BP', rule: '1.014 ^ (SBP − 118)', note: '≈+15 % per 10 mmHg' },
  { key: 'ldl', factor: 'LDL-C', rule: '1.22 ^ (LDL − 1.8 mmol/L)', note: 'log-linear above 1.8 mmol/L' },
  { key: 'hdl', factor: 'HDL-C', rule: '0.88 ^ ((HDL − 1.0) / 0.25)', note: 'inverse, saturating' },
  { key: 'smoke', factor: 'Smoking', rule: 'current 1.90 · recent-quitter 1.40 · never 1.00', note: 'residual risk persists ≤2 y' },
  { key: 'dm', factor: 'Glycaemia', rule: 'HbA1c ≥ 6.5 % → 1.50 · 1.09 ^ (HbA1c − 6.5)', note: 'step + gradient' },
  { key: 'bmi', factor: 'Adiposity', rule: 'BMI > 25 → 1.04 ^ (BMI − 25)', note: 'visceral adiposity proxy' },
  { key: 'crp', factor: 'hsCRP', rule: '1.14 ^ log₂(max(hsCRP, 0.3))', note: 'residual inflammatory risk' },
  { key: 'lpa', factor: 'Lp(a)', rule: '> 70 nmol/L 1.25 · 50–70 1.10', note: 'genetic, not drug-modifiable here' },
  { key: 'egfr', factor: 'eGFR (CKD-EPI 2021)', rule: '< 60 1.25 · 60–89 1.08', note: 'G-stage risk' },
  { key: 'acr', factor: 'UACR', rule: '> 300 mg/g 1.70 · 30–300 1.35', note: 'A-stage risk' },
  { key: 'sex', factor: 'Sex', rule: 'male × 1.30', note: 'applied to p₀ ladder' },
];

const INTERVENTIONS = [
  {
    id: 'statin',
    name: 'Atorvastatin',
    dose: '40 mg PO nightly',
    cls: 'High-intensity HMG-CoA reductase inhibitor',
    tau: 0.6,
    pleio: 0.94,
    effects: { ldl: -1.62, crp: -0.9 },
    burden: 0.12,
    cost: 12,
    pills: 1,
    eligible: () => true,
    gateText: 'No biochemical gate',
    doctor: 'LDL-C ↓45–50 %, hsCRP ↓~30 %. CYP3A4 substrate — avoid strong inhibitors.',
    patient: 'A night-time pill that pulls bad cholesterol out of the blood and calms artery inflammation.',
    monitor: 'Fasting lipids 4–12 wk · baseline ALT · CK only if myalgia',
    risks: ['Myalgia 2–5 %', 'Small new-onset T2D signal (RR ≈ 1.09)', 'Rare rhabdomyolysis'],
  },
  {
    id: 'spc',
    name: 'Perindopril / amlodipine',
    dose: '8 mg / 5 mg PO daily',
    cls: 'ACE inhibitor + dihydropyridine CCB, single-pill combination',
    tau: 0.8,
    pleio: null,
    effects: { sbp: -16, dbp: -8, acrPct: -0.3, k: 0.1 },
    burden: 0.2,
    cost: 18,
    pills: 1,
    eligible: (s) => s.sbp >= 130,
    gateText: 'SBP ≥ 130 mmHg',
    doctor: 'Albuminuria ↓~30 % independent of BP. Never combine ACE + ARB. Check K⁺/creatinine at 2 wk.',
    patient: 'One blood-pressure pill that also protects the filters in your kidneys from leaking protein.',
    monitor: 'Na⁺ / K⁺ / creatinine at 2 wk, then 3-monthly · home BP diary',
    risks: ['Dry cough 5–10 % (ACE)', 'Ankle oedema (amlodipine)', 'Hyperkalaemia', 'First-dose hypotension'],
  },
  {
    id: 'sglt2',
    name: 'Empagliflozin',
    dose: '10 mg PO daily',
    cls: 'SGLT2 inhibitor (proximal tubule glucose/sodium cotransporter)',
    tau: 1.0,
    pleio: 0.86,
    effects: { hba1c: -0.5, weight: -2.6, sbp: -4, acrPct: -0.25, egfrDip: -3.2, egfrSlope: 0.9, k: -0.05 },
    burden: 0.3,
    cost: 210,
    pills: 1,
    eligible: (s) => s.egfr >= 20,
    gateText: 'eGFR ≥ 20 mL/min/1.73 m²',
    doctor: 'Initial eGFR dip ~3 mL/min is haemodynamic and reversible; long-run slope flattening is the benefit. Hold for acute illness, fasting or surgery (euglycaemic DKA).',
    patient: 'A kidney- and heart-protective diabetes pill that also helps you lose a little weight and lowers blood pressure.',
    monitor: 'eGFR/UACR 3-monthly · genital hygiene counselling · sick-day rules card',
    risks: ['Genital mycotic infection 5–7 %', 'Euglycaemic DKA (rare)', 'Volume depletion in the elderly'],
  },
  {
    id: 'metformin',
    name: 'Metformin XR',
    dose: '2000 mg PO daily with food',
    cls: 'Biguanide — hepatic gluconeogenesis ↓, AMPK ↑',
    tau: 1.5,
    pleio: null,
    effects: { hba1c: -1.1, weight: -2.0 },
    burden: 0.35,
    cost: 9,
    pills: 1,
    eligible: (s) => s.egfr >= 30,
    gateText: 'eGFR ≥ 30 (dose-halve 30–45)',
    doctor: 'Contraindicated < 30 mL/min; halve to 1000 mg at 30–45. B12 surveillance every 2–3 y.',
    patient: 'The first-line diabetes tablet: it makes your liver release less sugar and your body use insulin better.',
    monitor: 'HbA1c 3-monthly to target · B12 every 2–3 y · renal function 3–6 monthly',
    risks: ['GI upset (titrate slowly)', 'B12 deficiency with long use', 'Lactic acidosis risk if eGFR falls'],
  },
  {
    id: 'glp1',
    name: 'Semaglutide',
    dose: '1.0 mg SC weekly (titrate 0.25 → 0.5 → 1.0)',
    cls: 'GLP-1 receptor agonist',
    tau: 4,
    pleio: 0.88,
    effects: { hba1c: -1.3, weight: -8.4, sbp: -5, crp: -1.1 },
    burden: 0.5,
    cost: 650,
    pills: 0,
    eligible: (s) => s.weight / (s.height * s.height) >= 27,
    gateText: 'BMI ≥ 27 kg/m²',
    doctor: 'Weight-predominant effect; slow titration limits GI dropout. Watch retinopathy progression with rapid HbA1c fall.',
    patient: 'A weekly injection that lowers blood sugar, reduces appetite and helps with weight — often several kilograms.',
    monitor: 'Weight + waist monthly · HbA1c 3-monthly · fundus review if known retinopathy',
    risks: ['Nausea/vomiting during titration', 'Gallstones', 'Pancreatitis (rare)', 'Thyroid C-cell signal (rodent)'],
  },
  {
    id: 'cessation',
    name: 'Varenicline + behavioural support',
    dose: '1 mg PO BID × 12 weeks',
    cls: 'Partial α4β2 nicotinic acetylcholine agonist',
    tau: 1.0,
    pleio: null,
    effects: { quit: 1 },
    burden: 0.6,
    cost: 180,
    pills: 2,
    eligible: (s) => s.smoking === 'current',
    gateText: 'Current smoker',
    doctor: 'Highest single-lever ARR in this profile. Model residual ex-smoker HR 1.40 for ≤2 y — risk keeps falling after that.',
    patient: 'Medicine plus coaching that removes the biggest single threat to your heart: cigarettes.',
    monitor: 'Quit date + CO breath test at 4 wk · mood review · relapse plan',
    risks: ['Nausea, vivid dreams', 'Relapse is common — restart, do not give up', 'Dose-reduce if eGFR < 30'],
  },
  {
    id: 'lifestyle',
    name: 'MNT + Zone-2 exercise prescription',
    dose: '−500 kcal/day Mediterranean-DASH · 150 min/wk Zone-2 · 2× resistance',
    cls: 'Structured lifestyle prescription (medical nutrition therapy)',
    tau: 6,
    pleio: null,
    effects: { weight: -4.5, hba1c: -0.3, sbp: -4, ldl: -0.2, hdl: 0.08, crp: -0.8 },
    burden: 0.7,
    cost: 40,
    pills: 0,
    eligible: () => true,
    gateText: 'Always available — foundation of every pathway',
    doctor: 'Slow τ (6 mo). Effects partially overlap with GLP-1 RA weight loss; the surrogate model does add them, so read combined weight loss as optimistic.',
    patient: 'Food and movement coaching. It works slowly but it is the base that every medicine sits on.',
    monitor: 'Weight + waist fortnightly · step count · dietitian review at 6 and 12 wk',
    risks: ['Adherence decay', 'Hypoglycaemia if combined with sulfonylurea/insulin (not used here)'],
  },
  {
    id: 'finerenone',
    name: 'Finerenone',
    dose: '20 mg PO daily',
    cls: 'Non-steroidal mineralocorticoid receptor antagonist',
    tau: 1.0,
    pleio: 0.86,
    effects: { acrPct: -0.3, k: 0.23, egfrSlope: 0.6 },
    burden: 0.3,
    cost: 310,
    pills: 1,
    eligible: (s) => s.acr > 30 && s.egfr >= 25 && s.k <= 4.8,
    gateText: 'UACR > 30 mg/g AND eGFR ≥ 25 AND K⁺ ≤ 4.8 mmol/L',
    doctor: 'Add-on to maximally tolerated ACE/ARB. K⁺ at 4 wk then 3-monthly; hold if K⁺ > 5.5.',
    patient: 'An extra kidney shield added when protein keeps leaking into your urine despite the first tablet.',
    monitor: 'K⁺ / creatinine at 4 wk · UACR at 3 and 6 mo',
    risks: ['Hyperkalaemia', 'Hypotension when stacked with ACE + diuretic'],
  },
  {
    id: 'inclisiran',
    name: 'Inclisiran',
    dose: '284 mg SC at months 0, 3, then q6 months',
    cls: 'siRNA — hepatic PCSK9 translation ↓',
    tau: 1.5,
    pleio: null,
    effects: { ldl: -1.4 },
    burden: 0.2,
    cost: 480,
    pills: 0,
    eligible: (s) => s.ldl > 1.4,
    gateText: 'LDL-C > 1.4 mmol/L on maximum tolerated statin',
    doctor: 'Twice-yearly dosing removes adherence decay. Consider only after statin ± ezetimibe if goal is unmet.',
    patient: 'Two injections a year that keep pulling your cholesterol down when tablets alone are not enough.',
    monitor: 'Lipids 3 mo after each dose · injection-site review',
    risks: ['Injection-site reactions', 'Cost/access restriction', 'No outcome-trial hard endpoints yet'],
  },
  {
    id: 'asa',
    name: 'Aspirin (low dose)',
    dose: '81 mg PO daily',
    cls: 'Irreversible COX-1 acetylation → thromboxane A₂ ↓',
    tau: 0.5,
    pleio: 0.9,
    effects: {},
    burden: 0.1,
    cost: 5,
    pills: 1,
    bleedRate: 0.35,
    eligible: (s, ctx) => ctx.baselineRisk > 0.1 && !s.bleed,
    gateText: '10-y risk > 10 % AND no bleeding history',
    doctor: 'Primary prevention: benefit only when ischaemic risk clearly exceeds ~0.35 %/y major bleed. Re-audit yearly.',
    patient: 'A baby aspirin that thins the blood — helpful only because your heart risk is high, and it must be reviewed yearly.',
    monitor: 'Hb yearly · GI symptom review · re-assess indication annually',
    risks: ['Major bleed ~0.35 %/y', 'Dyspepsia', 'Stop 7 d before elective surgery'],
  },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const pct = (v) => `${(v * 100).toFixed(1)} %`;

/** Σ HRᵢ for one state vector. */
function hazardRatio(s) {
  const bmi = s.weight / (s.height * s.height);
  const hrs = {
    age: Math.pow(1.9, (s.age - 55) / 10),
    sbp: Math.pow(1.014, s.sbp - 118),
    ldl: Math.pow(1.22, s.ldl - 1.8),
    hdl: Math.pow(0.88, (s.hdl - 1.0) / 0.25),
    smoke: s.smoking === 'current' ? 1.9 : s.smoking === 'recent' ? 1.4 : 1,
    dm: s.hba1c >= 6.5 ? 1.5 * Math.pow(1.09, s.hba1c - 6.5) : 1,
    bmi: bmi > 25 ? Math.pow(1.04, bmi - 25) : 1,
    crp: Math.pow(1.14, Math.log2(Math.max(s.crp, 0.3))),
    lpa: s.lpa > 70 ? 1.25 : s.lpa > 50 ? 1.1 : 1,
    egfr: s.egfr < 60 ? 1.25 : s.egfr < 90 ? 1.08 : 1,
    acr: s.acr > 300 ? 1.7 : s.acr > 30 ? 1.35 : 1,
    sex: s.sex === 'M' ? MALE_HR : 1,
  };
  const total = Object.values(hrs).reduce((a, b) => a * b, 1);
  return { hrs, total };
}

/** 10-year event probability under the synthetic multiplicative hazard. */
function risk10y(s, pleio = 1) {
  const rr = hazardRatio(s).total * pleio;
  return clamp(1 - Math.pow(1 - P0, rr), 0, 0.95);
}

/** Stacked pleiotropic drug effect, damped by κ on the log scale. */
function pleioMultiplier(defs) {
  const logs = defs.filter((d) => d.pleio).map((d) => Math.log(d.pleio));
  return Math.exp(KAPPA * logs.reduce((a, b) => a + b, 0));
}

/** State vector at month t for a chosen pathway (first-order exponential onset). */
function stateAt(t, chosen) {
  const acc = chosen.reduce(
    (a, { def, start }) => {
      const ramp = 1 - Math.exp(-Math.max(0, t - start) / def.tau);
      return Object.entries(def.effects).reduce(
        (o, [key, v]) => ({ ...o, [key]: (o[key] ?? 0) + v * ramp }),
        a,
      );
    },
    {},
  );
  const weight = Math.max(48, BASE.weight + (acc.weight ?? 0));
  return {
    age: BASE.age + t / 12,
    sex: BASE.sex,
    height: BASE.height,
    weight,
    bmi: weight / (BASE.height * BASE.height),
    sbp: BASE.sbp + (acc.sbp ?? 0),
    dbp: BASE.dbp + (acc.dbp ?? 0),
    ldl: Math.max(0.4, BASE.ldl + (acc.ldl ?? 0)),
    hdl: BASE.hdl + (acc.hdl ?? 0),
    tg: Math.max(0.5, BASE.tg + (acc.weight ?? 0) * 0.02),
    hba1c: Math.max(5.0, BASE.hba1c + (acc.hba1c ?? 0)),
    crp: Math.max(0.2, BASE.crp + (acc.crp ?? 0)),
    lpa: BASE.lpa,
    egfr: clamp(BASE.egfr + (acc.egfrDip ?? 0), 8, 130),
    acr: Math.max(5, BASE.acr * (1 + (acc.acrPct ?? 0))),
    k: clamp(BASE.k + (acc.k ?? 0), 3.2, 6.5),
    smoking: (acc.quit ?? 0) > 0.5 ? 'recent' : BASE.smoking,
    bleed: BASE.bleed,
  };
}

/** Two new starts per month, ranked order — mirrors real titration staggering. */
function stagger(order) {
  return order.map((def, i) => ({ def, start: Math.floor(i / 2) }));
}

export default function GenerativeTherapeutics() {
  const { isDoctor } = useRole();
  const [active, setActive] = useState(['statin', 'spc', 'sglt2', 'cessation', 'lifestyle']);
  const [showAudit, setShowAudit] = useState(false);

  const toggle = (id) =>
    setActive((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selectedDefs = useMemo(
    () => INTERVENTIONS.filter((d) => active.includes(d.id)),
    [active],
  );

  /* Untreated reference -------------------------------------------------- */
  const untreated = useMemo(() => {
    const months = Array.from({ length: 13 }, (_, t) => {
      const s = stateAt(t, []);
      return { t, ...s, risk: risk10y(s) };
    });
    return months;
  }, []);

  const baselineRisk = untreated[0].risk;
  const baselineState = untreated[0];

  /* Marginal benefit → greedy ranking → staggered start months ------------ */
  const plan = useMemo(() => {
    const flat = selectedDefs.map((def) => ({ def, start: 0 }));
    const withAll = risk10y(stateAt(12, flat), pleioMultiplier(selectedDefs));
    const ranked = selectedDefs
      .map((def) => {
        const rest = selectedDefs.filter((d) => d.id !== def.id);
        const without = risk10y(stateAt(12, rest.map((d) => ({ def: d, start: 0 }))), pleioMultiplier(rest));
        const arr = without - withAll;
        return { def, arr, efficiency: arr / (0.2 + def.burden) };
      })
      .sort((a, b) => b.efficiency - a.efficiency);
    return { ranked, chosen: stagger(ranked.map((r) => r.def)), withAll };
  }, [selectedDefs]);

  /* Treated trajectory --------------------------------------------------- */
  const treated = useMemo(
    () =>
      Array.from({ length: 13 }, (_, t) => {
        const s = stateAt(t, plan.chosen);
        return { t, ...s, risk: risk10y(s, pleioMultiplier(selectedDefs)) };
      }),
    [plan.chosen, selectedDefs],
  );

  const final = treated[12];
  const arr = baselineRisk - final.risk;
  const rrr = baselineRisk > 0 ? arr / baselineRisk : 0;
  const nnt = arr > 0 ? Math.ceil(1 / arr) : null;

  /* Vascular age: solve age a so that risk(a, treated profile) = baseline risk */
  const vascularAge = useMemo(() => {
    const solved = Array.from({ length: 44 }, () => 0).reduce(
      (acc) => {
        const mid = (acc.lo + acc.hi) / 2;
        const r = risk10y({ ...final, age: mid }, pleioMultiplier(selectedDefs));
        return r > baselineRisk ? { lo: acc.lo, hi: mid } : { lo: mid, hi: acc.hi };
      },
      { lo: 30, hi: 95 },
    );
    return (solved.lo + solved.hi) / 2;
  }, [final, baselineRisk, selectedDefs]);

  /* Eligibility gates re-evaluated against the projected month-3 state ------ */
  const gates = useMemo(() => {
    const probe = stateAt(3, plan.chosen);
    const ctx = { baselineRisk };
    return INTERVENTIONS.map((def) => {
      const on = active.includes(def.id);
      const ok = def.eligible(probe, ctx);
      return { def, on, ok, reason: ok ? null : def.gateText };
    });
  }, [active, plan.chosen, baselineRisk]);

  const holds = gates.filter((g) => g.on && !g.ok);

  /* Renal trajectory over 5 years ------------------------------------------ */
  const renal = useMemo(() => {
    const slopeGain = selectedDefs.reduce((a, d) => a + (d.effects.egfrSlope ?? 0), 0);
    const treatedSlope = BASE.egfrSlopeUntreated + slopeGain;
    const years = [1, 2, 3, 4, 5];
    return {
      treatedSlope,
      untreatedSlope: BASE.egfrSlopeUntreated,
      rows: years.map((y) => ({
        y,
        treated: final.egfr + treatedSlope * y,
        untreated: baselineState.egfr + BASE.egfrSlopeUntreated * y,
      })),
    };
  }, [selectedDefs, final.egfr, baselineState.egfr]);

  const eskdYear = renal.rows.find((r) => r.untreated < 15);
  const burden = selectedDefs.reduce((a, d) => a + d.burden, 0);
  const cost = selectedDefs.reduce((a, d) => a + d.cost, 0);
  const pills = selectedDefs.reduce((a, d) => a + d.pills, 0);
  const bleed = selectedDefs.reduce((a, d) => a + (d.bleedRate ?? 0), 0);

  /* Risk curve geometry ---------------------------------------------------- */
  const chart = useMemo(() => {
    const W = 720;
    const H = 250;
    const pad = { l: 46, r: 16, t: 16, b: 30 };
    const maxR = Math.max(0.35, Math.ceil(Math.max(baselineRisk, final.risk) * 20) / 20);
    const x = (t) => pad.l + (t / 12) * (W - pad.l - pad.r);
    const y = (r) => pad.t + (1 - r / maxR) * (H - pad.t - pad.b);
    const line = (rows) => rows.map((m) => `${f1(x(m.t))},${f1(y(m.risk))}`).join(' ');
    return { W, H, pad, maxR, x, y, untreated: line(untreated), treated: line(treated) };
  }, [untreated, treated, baselineRisk, final.risk]);

  const targets = [
    {
      key: 'ldl',
      label: 'LDL-C',
      goal: '< 1.4 mmol/L and ≥ 50 % reduction (very-high risk)',
      value: final.ldl,
      unit: 'mmol/L',
      base: baselineState.ldl,
      hit: final.ldl < 1.4 && (baselineState.ldl - final.ldl) / baselineState.ldl >= 0.5,
      partial: final.ldl < 1.8,
      patient: `Bad cholesterol goes from ${f1(baselineState.ldl)} to ${f1(final.ldl)} mmol/L.`,
      doctor: `Δ ${f2(final.ldl - baselineState.ldl)} mmol/L · ${pct((baselineState.ldl - final.ldl) / baselineState.ldl)} relative reduction`,
    },
    {
      key: 'sbp',
      label: 'Systolic BP',
      goal: '120–129 mmHg (tolerated)',
      value: final.sbp,
      unit: 'mmHg',
      base: baselineState.sbp,
      hit: final.sbp >= 110 && final.sbp < 130,
      partial: final.sbp < 140,
      patient: `Top blood-pressure number goes from ${Math.round(baselineState.sbp)} to ${Math.round(final.sbp)}.`,
      doctor: `Δ ${f1(final.sbp - baselineState.sbp)} mmHg · DBP ${f1(final.dbp)} · J-curve caution below 110`,
    },
    {
      key: 'hba1c',
      label: 'HbA1c',
      goal: '< 7.0 % individualised (frailty/comorbidity aware)',
      value: final.hba1c,
      unit: '%',
      base: baselineState.hba1c,
      hit: final.hba1c < 7.0,
      partial: final.hba1c < 7.8,
      patient: `Your 3-month average blood sugar drops from ${f1(baselineState.hba1c)} % to ${f1(final.hba1c)} %.`,
      doctor: `Δ ${f1(final.hba1c - baselineState.hba1c)} % · IFG ${f1((final.hba1c - 2.15) / 0.0915)} mmol/L estimated average glucose`,
    },
    {
      key: 'weight',
      label: 'Body weight / BMI',
      goal: '≥ 10 % loss, BMI < 30 kg/m²',
      value: final.weight,
      unit: 'kg',
      base: baselineState.weight,
      hit: (baselineState.weight - final.weight) / baselineState.weight >= 0.1 && final.bmi < 30,
      partial: (baselineState.weight - final.weight) / baselineState.weight >= 0.05,
      patient: `Weight goes from ${Math.round(baselineState.weight)} kg to ${Math.round(final.weight)} kg.`,
      doctor: `BMI ${f1(baselineState.bmi)} → ${f1(final.bmi)} kg/m² · ${pct((baselineState.weight - final.weight) / baselineState.weight)} loss`,
    },
    {
      key: 'crp',
      label: 'hsCRP',
      goal: '< 2.0 mg/L (residual inflammatory risk)',
      value: final.crp,
      unit: 'mg/L',
      base: baselineState.crp,
      hit: final.crp < 2.0,
      partial: final.crp < 3.0,
      patient: `Inflammation in your arteries drops from ${f1(baselineState.crp)} to ${f1(final.crp)}.`,
      doctor: 'Inflammatory risk axis independent of LDL-C — target of emerging anti-IL-1β/colchicine strategies',
    },
    {
      key: 'acr',
      label: 'UACR',
      goal: '< 30 mg/g (A1)',
      value: final.acr,
      unit: 'mg/g',
      base: baselineState.acr,
      hit: final.acr < 30,
      partial: final.acr < 60,
      patient: `Protein leaking into your urine falls from ${Math.round(baselineState.acr)} to ${Math.round(final.acr)}.`,
      doctor: `KDIGO A${final.acr < 30 ? '1' : final.acr < 300 ? '2' : '3'} · G${final.egfr >= 90 ? '1' : final.egfr >= 60 ? '2' : final.egfr >= 45 ? '3a' : final.egfr >= 30 ? '3b' : '4'}`,
    },
    {
      key: 'k',
      label: 'Serum K⁺',
      goal: '3.5–5.0 mmol/L (safety, not efficacy)',
      value: final.k,
      unit: 'mmol/L',
      base: baselineState.k,
      hit: final.k >= 3.5 && final.k <= 5.0,
      partial: final.k <= 5.5,
      patient: `Your blood potassium stays in the safe range at ${f1(final.k)}.`,
      doctor: 'Stacked ACE + MRA hyperkalaemia watch — the main dose-limiting axis of this pathway',
    },
  ];

  const pathwayRows = plan.ranked.map((r, i) => ({
    key: r.def.id,
    step: `Step ${i + 1}`,
    start: `Month ${plan.chosen[i].start}`,
    drug: `${r.def.name} — ${r.def.dose}`,
    arr: r.arr > 0 ? `${(r.arr * 100).toFixed(1)} pp` : '≈0 pp',
    eff: r.efficiency.toFixed(3),
    cost: `$${r.def.cost}/mo`,
  }));

  const exposureRows = treated
    .filter((m) => m.t % 3 === 0)
    .map((m) => ({
      key: m.t,
      month: `M${m.t}`,
      ldl: f2(m.ldl),
      sbp: `${Math.round(m.sbp)}/${Math.round(m.dbp)}`,
      hba1c: f1(m.hba1c),
      weight: f1(m.weight),
      egfr: f1(m.egfr),
      acr: Math.round(m.acr),
      crp: f1(m.crp),
      risk: pct(m.risk),
    }));

  const { hrs } = hazardRatio(final);

  return (
    <PageShell
      kicker="Generative therapeutics"
      title="Counterfactual recovery-pathway planner"
      doctorLead={`Synthetic index case ${BASE.id}: ${BASE.age} y ${BASE.sex}, T2D (HbA1c ${BASE.hba1c} %), LDL-C ${BASE.ldl} mmol/L, BP ${BASE.sbp}/${BASE.dbp}, BMI ${f1(BASE.weight / (BASE.height * BASE.height))}, hsCRP ${BASE.crp} mg/L, Lp(a) ${BASE.lpa} nmol/L, eGFR ${BASE.egfr} with UACR ${BASE.acr} mg/g (KDIGO G2 A2), current smoker. Untreated 10-year event probability under the multiplicative-hazard surrogate is ${pct(baselineRisk)}. Toggle therapy steps to regenerate the pathway; every HR coefficient, gate and non-additivity discount (κ = ${KAPPA}) is exposed for audit.`}
      patientLead={`This page plans a treatment path for a made-up patient with high blood sugar, high cholesterol, high blood pressure and kidney strain. Switch treatments on or off and watch how the 10-year chance of a heart attack or stroke falls from ${pct(baselineRisk)} to ${pct(final.risk)} over one year.`}
      guidance="Bring this printout to your next visit and ask which single step would help you most — in this plan it is usually quitting smoking plus a statin. Never start, stop or stack these medicines on your own; several of them need blood tests first."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActive(INTERVENTIONS.map((d) => d.id))}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/20"
          >
            Maximal pathway
          </button>
          <button
            type="button"
            onClick={() => setActive([])}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700/40"
          >
            Untreated
          </button>
          <button
            type="button"
            onClick={() => setShowAudit((v) => !v)}
            className="rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-500/20"
          >
            {showAudit ? 'Hide' : 'Show'} HR audit
          </button>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="10-y risk — untreated"
          value={pct(baselineRisk)}
          tone="crit"
          ci={`RR ${f1(hazardRatio(baselineState).total)} · p₀ ${P0}`}
          doctorNote="Reference arm: no therapy, risk factors drift with age only"
          patientNote="Your chance of a heart attack or stroke in 10 years if nothing changes."
        />
        <StatCard
          label="10-y risk — this pathway"
          value={pct(final.risk)}
          tone={final.risk < 0.1 ? 'ok' : final.risk < 0.2 ? 'warn' : 'crit'}
          ci={`RR ${f1(hazardRatio(final).total)} · pleio ×${f2(pleioMultiplier(selectedDefs))}`}
          doctorNote={`ARR ${pct(arr)} · RRR ${pct(rrr)}`}
          patientNote="The same 10-year chance after one year of this treatment plan."
        />
        <StatCard
          label="NNT (10 y)"
          value={nnt ?? '—'}
          tone="info"
          ci={`1 / ARR = 1 / ${arr > 0 ? arr.toFixed(3) : '0'}`}
          doctorNote={`Bleed exposure ${bleed > 0 ? `${bleed.toFixed(2)} %/y added` : 'none'}`}
          patientNote={`About ${nnt ?? '—'} people need this plan for 10 years to prevent one event.`}
        />
        <StatCard
          label="Vascular age"
          value={`${Math.round(vascularAge)} y`}
          tone={vascularAge < final.age ? 'ok' : 'warn'}
          ci={`Chronological ${Math.round(final.age)} y · Δ ${f1(vascularAge - final.age)} y`}
          doctorNote="Bisection-solved age whose baseline-profile risk matches this treated profile"
          patientNote="After treatment, your arteries behave like those of a person this age."
        />
      </Grid>

      <SectionCard
        title="Projected risk trajectory — 12-month titration window"
        subtitle="Each point is the 10-year probability recomputed from that month's risk-factor state (first-order onset, ramp = 1 − e^(−t/τ))"
        right={
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-6 rounded bg-rose-400" /> untreated reference
            </span>
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-6 rounded bg-cyan-400" /> this pathway
            </span>
          </div>
        }
      >
        <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="h-64 w-full" role="img" aria-label="Projected 10-year risk over 12 months">
          {[0, 0.25, 0.5, 0.75, 1].map((g) => {
            const gy = chart.y(chart.maxR * g);
            return (
              <g key={g}>
                <line x1={chart.pad.l} y1={gy} x2={chart.W - chart.pad.r} y2={gy} stroke="#334155" strokeWidth="1" strokeDasharray={g === 0 ? '0' : '3 4'} />
                <text x={chart.pad.l - 8} y={gy + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
                  {Math.round(chart.maxR * g * 100)} %
                </text>
              </g>
            );
          })}
          {[0, 3, 6, 9, 12].map((t) => (
            <text key={t} x={chart.x(t)} y={chart.H - 10} textAnchor="middle" fontSize="10" fill="#94a3b8">
              M{t}
            </text>
          ))}
          <polyline points={chart.untreated} fill="none" stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" />
          <polyline points={chart.treated} fill="none" stroke="#22d3ee" strokeWidth="2.5" />
          {treated.map((m) => (
            <circle key={m.t} cx={chart.x(m.t)} cy={chart.y(m.risk)} r="2.6" fill="#22d3ee" />
          ))}
        </svg>
      </SectionCard>

      <Grid cols={2}>
        <SectionCard
          title="Therapy steps"
          subtitle="Toggle to regenerate the pathway; ranking below is by marginal benefit per unit of patient burden"
        >
          <div className="space-y-2">
            {INTERVENTIONS.map((def) => {
              const gate = gates.find((g) => g.def.id === def.id);
              const on = active.includes(def.id);
              const ranked = plan.ranked.findIndex((r) => r.def.id === def.id);
              return (
                <div
                  key={def.id}
                  className={`rounded-xl border p-3 transition ${
                    on ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-700/60 bg-slate-800/30'
                  } ${gate && !gate.ok && on ? 'border-rose-500/50' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggle(def.id)}
                        className="mt-1 h-4 w-4 accent-cyan-500"
                      />
                      <span>
                        <span className="block text-sm font-medium text-slate-100">
                          {def.name}
                          <span className="ml-2 text-xs font-normal text-slate-400">{def.dose}</span>
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">{def.cls}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-slate-300">
                          {isDoctor ? def.doctor : def.patient}
                        </span>
                        {isDoctor ? (
                          <span className="mt-1 block text-[11px] text-slate-500">
                            τ {def.tau} mo · burden {def.burden.toFixed(2)} · {def.pills} pill{def.pills === 1 ? '' : 's'}/day
                            {def.pleio ? ` · pleiotropic HR ${def.pleio}` : ''} · {def.monitor}
                          </span>
                        ) : null}
                      </span>
                    </label>
                    <div className="flex flex-col items-end gap-1">
                      {on && ranked >= 0 ? (
                        <span className="rounded-full border border-purple-500/40 bg-purple-500/10 px-2 py-0.5 text-[10px] text-purple-200">
                          step {ranked + 1} · M{plan.chosen[ranked].start}
                        </span>
                      ) : null}
                      <StatusBadge
                        level={gate && !gate.ok ? 'crit' : on ? 'ok' : 'info'}
                        doctor={gate && !gate.ok ? `gate fail: ${gate.reason}` : on ? 'selected' : 'not selected'}
                        patient={gate && !gate.ok ? 'Not safe for this patient right now' : on ? 'In your plan' : 'Not in your plan'}
                      />
                    </div>
                  </div>
                  {isDoctor && def.risks ? (
                    <p className="mt-2 border-t border-slate-700/50 pt-2 text-[11px] text-slate-500">
                      Watch: {def.risks.join(' · ')}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Goal attainment at month 12" subtitle="Guideline targets evaluated on the projected state vector">
            <div className="space-y-3">
              {targets.map((t) => (
                <div key={t.key} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs text-slate-300">{t.label}</span>
                    <span className="text-xs tabular-nums text-slate-400">
                      {f1(t.base)} → <span className="text-slate-100">{f1(t.value)}</span> {t.unit}
                    </span>
                  </div>
                  <Bar
                    value={clamp(t.value / Math.max(t.base, t.value), 0, 1)}
                    tone={t.hit ? 'ok' : t.partial ? 'warn' : 'crit'}
                    label={isDoctor ? t.goal : t.patient}
                  />
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Pathway burden & access" subtitle="Polypharmacy, adherence load and synthetic monthly cost">
            <Grid cols={2}>
              <StatCard label="Daily pills" value={pills} unit="tab" tone={pills > 4 ? 'warn' : 'ok'} patientNote="Fewer pills means better follow-through." doctorNote={`+ ${selectedDefs.filter((d) => d.pills === 0).length} non-oral agents`} />
              <StatCard label="Adherence load" value={f2(burden)} unit="/ 1.0" tone={burden > 2 ? 'crit' : burden > 1.2 ? 'warn' : 'ok'} ci="Σ burdenᵢ across active steps" patientNote="How much this plan asks of your daily routine." />
              <StatCard label="Monthly cost" value={`$${cost}`} tone={cost > 800 ? 'crit' : cost > 300 ? 'warn' : 'ok'} patientNote="Estimated out-of-pocket cost of the whole plan each month." doctorNote="Synthetic list prices — no formulary or copay modelling" />
              <StatCard label="Bleed exposure" value={bleed > 0 ? `${bleed.toFixed(2)} %/y` : 'none'} tone={bleed > 0 ? 'warn' : 'ok'} patientNote="Extra chance of a serious bleed per year from blood thinners." doctorNote="Net clinical benefit must stay positive — re-audit yearly" />
            </Grid>
          </SectionCard>

          <SectionCard
            title={holds.length > 0 ? 'Safety holds triggered' : 'Safety checks clear'}
            subtitle="Gates are re-evaluated against the projected month-3 state, not just baseline"
          >
            {holds.length === 0 ? (
              <p className="text-sm text-slate-300">
                {isDoctor
                  ? 'All selected agents satisfy their biochemical gates at month 3. Continue scheduled monitoring.'
                  : 'Every medicine in this plan passes its safety checks for this patient.'}
              </p>
            ) : (
              <ul className="space-y-2">
                {holds.map((h) => (
                  <li key={h.def.id} className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-100">
                    <span className="font-medium">{h.def.name}</span> — gate failed: {h.reason}.
                    <span className="mt-1 block text-rose-200/80">
                      {isDoctor
                        ? `Projected M3: eGFR ${f1(stateAt(3, plan.chosen).egfr)}, K⁺ ${f2(stateAt(3, plan.chosen).k)}, UACR ${Math.round(stateAt(3, plan.chosen).acr)} mg/g, LDL ${f2(stateAt(3, plan.chosen).ldl)}.`
                        : 'This medicine is not safe with the current kidney or blood chemistry — your team would choose a different step.'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </Grid>

      <SectionCard title="Generated sequence" subtitle="Greedy ranking by marginal absolute-risk reduction per unit burden, staggered ≤ 2 starts per month">
        <DataTable
          columns={[
            { key: 'step', label: 'Order' },
            { key: 'start', label: 'Start' },
            { key: 'drug', label: 'Agent & regimen' },
            { key: 'arr', label: 'Marginal ARR @M12', align: 'right' },
            { key: 'eff', label: 'ARR / burden', align: 'right' },
            { key: 'cost', label: 'Cost', align: 'right' },
          ]}
          rows={pathwayRows}
          empty="No steps selected — this is the untreated reference arm."
        />
      </SectionCard>

      <Grid cols={2}>
        <SectionCard title="Projected exposure table" subtitle="Every third month of the pathway">
          <DataTable
            columns={[
              { key: 'month', label: 'M' },
              { key: 'ldl', label: 'LDL', align: 'right' },
              { key: 'sbp', label: 'BP', align: 'right' },
              { key: 'hba1c', label: 'HbA1c', align: 'right' },
              { key: 'weight', label: 'kg', align: 'right' },
              { key: 'egfr', label: 'eGFR', align: 'right' },
              { key: 'acr', label: 'UACR', align: 'right' },
              { key: 'crp', label: 'hsCRP', align: 'right' },
              { key: 'risk', label: 'p₁₀', align: 'right' },
            ]}
            rows={exposureRows}
          />
        </SectionCard>

        <SectionCard
          title="Renal slope — 5-year projection"
          subtitle={`Untreated slope ${f1(renal.untreatedSlope)} → treated slope ${f1(renal.treatedSlope)} mL/min/1.73 m² per year`}
          right={<StatusBadge level={eskdYear ? 'crit' : 'warn'} doctor={eskdYear ? `untreated arm reaches eGFR < 15 at y${eskdYear.y}` : 'no ESKD within 5 y in either arm'} patient={eskdYear ? 'Without treatment the kidneys could fail within 5 years.' : 'Treatment keeps the kidneys working for at least 5 years.'} />}
        >
          <DataTable
            columns={[
              { key: 'y', label: 'Year' },
              { key: 'treated', label: 'With pathway', align: 'right' },
              { key: 'untreated', label: 'Untreated', align: 'right' },
              { key: 'delta', label: 'eGFR preserved', align: 'right' },
            ]}
            rows={renal.rows.map((r) => ({
              key: r.y,
              y: `+${r.y}`,
              treated: f1(r.treated),
              untreated: f1(r.untreated),
              delta: `+${f1(r.treated - r.untreated)}`,
            }))}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            SGLT2 inhibition, ACE blockade and finerenone each flatten the slope; the surrogate adds them linearly, which
            over-states the true (partly overlapping) renoprotection. The month-1 dip from SGLT2 initiation is modelled
            explicitly and is haemodynamic, not structural.
          </p>
        </SectionCard>
      </Grid>

      {showAudit ? (
        <SectionCard title="Coefficient audit" subtitle="Every hazard ratio that produced the numbers above, evaluated on the month-12 state">
          <DataTable
            columns={[
              { key: 'factor', label: 'Risk factor' },
              { key: 'rule', label: 'Hazard-ratio rule' },
              { key: 'hr', label: 'HR at M12', align: 'right' },
              { key: 'note', label: 'Interpretation' },
            ]}
            rows={HR_RULES.map((r) => ({
              key: r.key,
              factor: r.factor,
              rule: r.rule,
              hr: f2(hrs[r.key] ?? 1),
              note: r.note,
            }))}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            Π HR = {f1(hazardRatio(final).total)} · pleiotropic multiplier = {f2(pleioMultiplier(selectedDefs))} (κ = {KAPPA}
            applied on the log scale so stacked drug benefits do not multiply at full trial magnitude) · p₁₀ = 1 − (1 − {P0}
            )^RR = {pct(final.risk)}. Coefficients are synthetic and calibrated for this demo case only — they are not the
            validated Pooled Cohort Equations, SCORE2 or QRISK3 coefficients and must not be used for real prescribing.
          </p>
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
