/**
 * Cardiology module (`/modules/cardiology`) — module 01 of the 13-module
 * clinical suite, expanded into a standalone page.
 *
 * What is actually computed here, and why those particular calculators:
 *  - CHA2DS2-VASc and HAS-BLED with the published untreated event rates, then
 *    a NET clinical benefit that subtracts the intracranial haemorrhage the
 *    anticoagulant causes from the ischaemic stroke it prevents. A score alone
 *    is not a decision; the decision is the difference between two rates.
 *  - Blood-pressure classification under BOTH ACC/AHA 2017 and ESC/ESH 2018,
 *    because the same reading lands in different categories and therefore
 *    different treatment recommendations depending on which guideline a
 *    clinician follows. That discordance is shown rather than hidden.
 *  - TIMI risk score for UA/NSTEMI with the Antman 2000 event rates.
 *  - Heart failure: LVEF-based phenotype, ACC/AHA stage, H2FPEF probability
 *    score, and a sequential four-pillar GDMT model whose compounded relative
 *    risk reduction is computed rather than asserted.
 *  - Aortic stenosis: the continuity equation solved live from LVOT diameter
 *    and the two VTIs, with indexed AVA and the low-gradient phenotypes.
 *
 * Honesty constraints: every rate below is a cohort average transcribed from a
 * published table, applied to a synthetic patient. The high CHA2DS2-VASc cells
 * (7-9) come from very few patients and carry wide intervals. Nothing here is
 * validated on this platform's data and nothing here replaces a clinician.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);

/* -------------------------------------------------- published rate tables */

/**
 * Untreated annual ischaemic-stroke rate by CHA2DS2-VASc.
 * Primary column: Friberg 2012 (Swedish atrial fibrillation cohort, 182 487
 * patients, 1.6 million person-years). Comparison column: Olesen 2011 Danish
 * registry. The two agree closely from score 2 upward and differ at score 0-1,
 * which is exactly the range where the treatment decision is contested.
 */
const STROKE_RATE = {
  0: { friberg: 0.2, olesen: 0.0 },
  1: { friberg: 0.6, olesen: 1.3 },
  2: { friberg: 2.2, olesen: 2.2 },
  3: { friberg: 3.2, olesen: 3.2 },
  4: { friberg: 4.0, olesen: 4.0 },
  5: { friberg: 6.7, olesen: 6.7 },
  6: { friberg: 9.8, olesen: 9.8 },
  7: { friberg: 9.6, olesen: 9.6 },
  8: { friberg: 12.5, olesen: 6.7 },
  9: { friberg: 15.2, olesen: 15.2 },
};

/**
 * Annual major-bleeding rate on vitamin-K antagonist therapy by HAS-BLED.
 * Pisters 2010 (Euro Heart Survey, n = 2482). Scores of 6 and above are pooled
 * because the individual cells contain very few patients.
 */
const BLEED_RATE = [1.1, 1.1, 1.9, 3.7, 5.5, 6.7, 8.5, 8.5, 8.5, 8.5];

/**
 * TIMI UA/NSTEMI 14-day death, MI or urgent revascularisation (Antman 2000,
 * TIMI-IIB, n = 2220). Indexed by score 0-7; scores of 0 and 1 are reported
 * together in the original paper at 4.7 %.
 */
const TIMI_RATE = [4.7, 4.7, 8.3, 13.2, 19.9, 26.2, 40.9, 50.1];

/**
 * Relative effects used in the anticoagulation net-benefit arithmetic.
 *  - Warfarin vs no therapy: 64 % reduction in ischaemic stroke (Hart 2003
 *    meta-analysis of six RCTs), intracranial haemorrhage rises from about
 *    0.15 %/yr untreated to about 0.50 %/yr treated, i.e. +0.35 %/yr absolute.
 *  - DOAC vs warfarin (Ruff 2014 meta-analysis of the four phase-3 trials):
 *    stroke/systemic embolism RR 0.81, intracranial haemorrhage RR 0.48,
 *    all-cause mortality RR 0.90.
 */
const WARF_STROKE_RRR = 0.64;
const WARF_ICH_EXCESS = 0.35;
const DOAC_VS_WARF_STROKE_RR = 0.81;
const DOAC_VS_WARF_ICH_RR = 0.48;

/* -------------------------------------------------- guideline thresholds */

/** ACC/AHA 2017 (Whelton) categories — thresholds in mmHg. */
function accCategory(sbp, dbp) {
  if (sbp > 180 || dbp > 120) return { label: 'Hypertensive crisis', tone: 'crit', treat: 'Immediate assessment; if target-organ damage, admit and lower BP over minutes to hours.' };
  if (sbp >= 140 || dbp >= 90) return { label: 'Stage 2 hypertension', tone: 'crit', treat: 'Drug therapy plus lifestyle; two first-line agents from different classes are usually needed.' };
  if (sbp >= 130 || dbp >= 80) return { label: 'Stage 1 hypertension', tone: 'warn', treat: 'Lifestyle always; add drugs if 10-year ASCVD risk is 10 % or higher, or if clinical CVD, diabetes or CKD is present.' };
  if (sbp >= 120 && dbp < 80) return { label: 'Elevated', tone: 'info', treat: 'Non-pharmacological therapy; recheck in 3 to 6 months.' };
  return { label: 'Normal', tone: 'ok', treat: 'Reassess yearly.' };
}

/** ESC/ESH 2018 categories — a different partition of the same numbers. */
function escCategory(sbp, dbp) {
  if (sbp >= 180 || dbp >= 110) return { label: 'Grade 3 hypertension', tone: 'crit' };
  if (sbp >= 160 || dbp >= 100) return { label: 'Grade 2 hypertension', tone: 'crit' };
  if (sbp >= 140 || dbp >= 90) return { label: 'Grade 1 hypertension', tone: 'warn' };
  if (sbp >= 130 || dbp >= 85) return { label: 'High-normal', tone: 'info' };
  if (sbp >= 120 || dbp >= 80) return { label: 'Normal', tone: 'ok' };
  return { label: 'Optimal', tone: 'ok' };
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

export default function CardiologyModule() {
  const { isDoctor } = useRole();

  /* shared patient inputs */
  const [age, setAge] = useState(72);
  const [sex, setSex] = useState('male');
  const [sbp, setSbp] = useState(146);
  const [dbp, setDbp] = useState(88);
  const [weight, setWeight] = useState(88);
  const [height, setHeight] = useState(172);
  const [lvef, setLvef] = useState(34);
  const [bnp, setBnp] = useState(840);
  const [creatinine, setCreatinine] = useState(124);
  const [pasp, setPasp] = useState(38);
  const [ee, setEe] = useState(12);
  const [vmax, setVmax] = useState(4.2);
  const [meanGradient, setMeanGradient] = useState(44);
  const [lvotD, setLvotD] = useState(2.0);
  const [lvotVti, setLvotVti] = useState(20);
  const [avVti, setAvVti] = useState(68);

  /* binary criteria */
  const [af, setAf] = useState(true);
  const [chf, setChf] = useState(true);
  const [priorStroke, setPriorStroke] = useState(false);
  const [vascular, setVascular] = useState(true);
  const [diabetes, setDiabetes] = useState(true);
  const [htnTreatment, setHtnTreatment] = useState(true);
  const [htnUncontrolled, setHtnUncontrolled] = useState(true);
  const [smoker, setSmoker] = useState(false);
  const [hyperchol, setHyperchol] = useState(true);
  const [familyHx, setFamilyHx] = useState(false);
  const [bleedHistory, setBleedHistory] = useState(false);
  const [labileInr, setLabileInr] = useState(false);
  const [alcohol, setAlcohol] = useState(false);
  const [antiplatelet, setAntiplatelet] = useState(true);
  const [asaLast7, setAsaLast7] = useState(true);
  const [knownCad, setKnownCad] = useState(true);
  const [anginaEpisodes, setAnginaEpisodes] = useState(true);
  const [stDeviation, setStDeviation] = useState(true);
  const [markerRise, setMarkerRise] = useState(true);
  const [onArni, setOnArni] = useState(false);
  const [onBb, setOnBb] = useState(false);
  const [onMra, setOnMra] = useState(false);
  const [onSglt2, setOnSglt2] = useState(false);

  const female = sex === 'female';
  const bmi = weight / ((height / 100) ** 2);
  const egfr = useMemo(() => {
    const scr = creatinine / 88.4; // µmol/L to mg/dL
    const k = female ? 0.7 : 0.9;
    const a = female ? -0.241 : -0.302;
    const sexFactor = female ? 1.012 : 1;
    return 142 * (Math.min(scr / k, 1) ** a) * (Math.max(scr / k, 1) ** -1.2) * (0.9938 ** age) * sexFactor;
  }, [creatinine, female, age]);

  /* ---------------------------------------------- CHA2DS2-VASc + HAS-BLED */

  const chads = useMemo(() => {
    const rows = [
      { key: 'c', item: 'C — Congestive heart failure / LV dysfunction', points: 1, met: chf, source: 'ACC/AHA and ESC: LVEF ≤ 40 % or treated heart failure' },
      { key: 'h', item: 'H — Hypertension (treated or SBP > 140)', points: 1, met: htnTreatment || htnUncontrolled || sbp > 140, source: 'A treated history counts even when currently controlled' },
      { key: 'a2', item: 'A2 — Age ≥ 75 years', points: 2, met: age >= 75, source: `Age ${age}: ${age >= 75 ? '2 points' : age >= 65 ? '1 point under the A category instead' : '0 points'}` },
      { key: 'd', item: 'D — Diabetes mellitus', points: 1, met: diabetes, source: 'Requires treatment or a diagnostic result, not a family history' },
      { key: 's2', item: 'S2 — Prior stroke, TIA or thrombo-embolism', points: 2, met: priorStroke, source: 'The single strongest predictor; weighted double' },
      { key: 'v', item: 'V — Vascular disease (MI, plaque, PAD)', points: 1, met: vascular, source: 'Complex aortic plaque counts in most derivations' },
      { key: 'a', item: 'A — Age 65 to 74 years', points: 1, met: age >= 65 && age < 75, source: `Age ${age}: ${age >= 65 && age < 75 ? '1 point' : '0 points (either ≥ 75 or < 65)'}` },
      { key: 'sc', item: 'Sc — Sex category (female)', points: 1, met: female, source: 'Only a risk modifier: female sex alone does not justify anticoagulation' },
    ];
    const score = rows.reduce((a, r) => (r.met ? a + r.points : a), 0);
    const rate = STROKE_RATE[Math.min(score, 9)];
    return { rows, score, rate };
  }, [chf, htnTreatment, htnUncontrolled, sbp, age, diabetes, priorStroke, vascular, female]);

  const hasBled = useMemo(() => {
    const rows = [
      { key: 'h', item: 'H — Hypertension, uncontrolled (SBP > 160)', met: sbp > 160 || htnUncontrolled, note: 'Defined in the derivation as SBP above 160 mmHg' },
      { key: 'a', item: 'A — Abnormal renal function', met: egfr < 50 || creatinine > 200, note: `eGFR ${f1(egfr)} mL/min/1.73 m² (dialysis, transplant or creatinine above 200 µmol/L also count)` },
      { key: 'a2', item: 'A — Abnormal liver function', met: false, note: 'Cirrhosis, bilirubin above twice normal or transaminases above three times normal — not entered on this page' },
      { key: 's', item: 'S — Prior stroke', met: priorStroke, note: 'Ischaemic or haemorrhagic' },
      { key: 'b', item: 'B — Prior major bleeding or anaemia', met: bleedHistory, note: 'Includes a prior intracranial haemorrhage' },
      { key: 'l', item: 'L — Labile INR (TTR below 60 %)', met: labileInr, note: 'Only applicable once a vitamin-K antagonist is started' },
      { key: 'e', item: 'E — Elderly (age > 65)', met: age > 65, note: `Age ${age}` },
      { key: 'd', item: 'D — Drugs (antiplatelet or NSAID)', met: antiplatelet, note: 'Alcohol excess is the other D and is scored separately below' },
      { key: 'd2', item: 'D — Alcohol excess (≥ 8 drinks/week)', met: alcohol, note: 'Some implementations fold this into the single D point' },
    ];
    const score = Math.min(rows.reduce((a, r) => (r.met ? a + 1 : a), 0), 9);
    return { rows, score, rate: BLEED_RATE[score] };
  }, [sbp, htnUncontrolled, egfr, creatinine, priorStroke, bleedHistory, labileInr, age, antiplatelet, alcohol]);

  const netBenefit = useMemo(() => {
    const stroke = chads.rate.friberg; // % per year, untreated
    const warfPrevented = stroke * WARF_STROKE_RRR;
    const warfNet = warfPrevented - WARF_ICH_EXCESS;
    const doacResidual = (1 - WARF_STROKE_RRR) * DOAC_VS_WARF_STROKE_RR;
    const doacPrevented = stroke * (1 - doacResidual);
    const doacIch = WARF_ICH_EXCESS * DOAC_VS_WARF_ICH_RR;
    const doacNet = doacPrevented - doacIch;
    const nnt = doacNet > 0 ? 100 / doacNet : Infinity;
    return { stroke, warfPrevented, warfNet, doacResidual, doacPrevented, doacIch, doacNet, nnt };
  }, [chads.rate.friberg]);

  const oacRecommendation = useMemo(() => {
    const s = chads.score;
    const effective = female ? s - 1 : s; // strip the sex modifier for the decision
    if (s === 0 || (female && s === 1)) return { text: 'No anticoagulation — score 0 (or female sex only). Aspirin is NOT an alternative: it prevents fewer strokes and bleeds more.', tone: 'ok', class: 'ESC class III (harm) for aspirin as stroke prevention in AF' };
    if (effective === 1) return { text: 'Individualise — one non-sex risk factor. Net benefit is usually positive but small; shared decision-making is mandatory.', tone: 'info', class: 'ESC 2020 class IIa · ACC/AHA 2023 class 2a' };
    return { text: 'Anticoagulate — a DOAC in preference to a vitamin-K antagonist unless there is moderate-to-severe mitral stenosis or a mechanical valve.', tone: 'warn', class: 'ESC 2020 class I · ACC/AHA 2023 class 1' };
  }, [chads.score, female]);

  /* ---------------------------------------------------------- BP category */

  const bp = useMemo(() => ({
    acc: accCategory(sbp, dbp),
    esc: escCategory(sbp, dbp),
    pulse: Math.round(sbp - dbp),
    map: Math.round(dbp + (sbp - dbp) / 3),
  }), [sbp, dbp]);

  /* ------------------------------------------------------------- TIMI ACS */

  const timi = useMemo(() => {
    /* Antman's five traditional risk factors — family history, hypertension,
       hypercholesterolaemia, diabetes and current smoking. Known CAD is NOT one
       of them: it earns its own point in the very next row, so counting it here
       as well would double-count the same artery. */
    const rf = [familyHx, htnTreatment || htnUncontrolled, hyperchol, diabetes, smoker].filter(Boolean).length;
    const rows = [
      { key: 'age', item: 'Age ≥ 65 years', met: age >= 65 },
      { key: 'rf', item: '≥ 3 traditional CAD risk factors', met: rf >= 3, note: `Family history, hypertension, hypercholesterolaemia, diabetes, current smoking — ${rf} of the 5 present here` },
      { key: 'cad', item: 'Known CAD with ≥ 50 % stenosis', met: knownCad, note: 'Scored on its own; deliberately excluded from the risk-factor count above' },
      { key: 'asa', item: 'Aspirin use in the last 7 days', met: asaLast7, note: 'A marker of established disease, not a protective finding' },
      { key: 'angina', item: '≥ 2 anginal episodes in 24 hours', met: anginaEpisodes },
      { key: 'st', item: 'ST-segment deviation ≥ 0.5 mm', met: stDeviation },
      { key: 'marker', item: 'Raised cardiac biomarker', met: markerRise },
    ];
    const score = rows.reduce((a, r) => (r.met ? a + 1 : a), 0);
    return { rows, score, rf, rate: TIMI_RATE[Math.min(score, 7)] };
  }, [age, familyHx, htnTreatment, htnUncontrolled, hyperchol, diabetes, smoker, knownCad, asaLast7, anginaEpisodes, stDeviation, markerRise]);

  /* ------------------------------------------------------- heart failure */

  const hf = useMemo(() => {
    const phenotype = lvef <= 40
      ? { label: 'HFrEF — reduced ejection fraction', tone: 'crit', note: 'LVEF ≤ 40 %. The four pillars all have class I evidence here.' }
      : lvef <= 49
        ? { label: 'HFmrEF — mildly reduced ejection fraction', tone: 'warn', note: 'LVEF 41-49 %. SGLT2 inhibitors are the strongest single recommendation; the other pillars are class IIa by extrapolation.' }
        : { label: 'HFpEF — preserved ejection fraction', tone: 'info', note: 'LVEF ≥ 50 % with objective evidence of raised filling pressure. SGLT2 inhibitors (EMPEROR-Preserved, DELIVER) are the only agents with a class I mortality/morbidity signal.' };

    /* ACC/AHA HF stages. Stage D (refractory, needing advanced therapies) is
       not inferable from these inputs and is deliberately not guessed at. */
    const stage = chf
      ? { label: 'Stage C — structural heart disease with prior or current symptoms', tone: 'warn' }
      : lvef <= 40 || vascular
        ? { label: 'Stage B — structural disease or prior infarction, never symptomatic', tone: 'info' }
        : diabetes || htnTreatment || bmi > 30
          ? { label: 'Stage A — at risk (hypertension, diabetes or obesity), no structural disease', tone: 'ok' }
          : { label: 'Outside the staging continuum — no structural disease and no listed risk factor', tone: 'ok' };

    const h2fpef = [
      { key: 'heavy', item: 'Heavy — BMI > 30 kg/m²', points: 2, met: bmi > 30, shown: `BMI ${f1(bmi)}` },
      { key: 'htn', item: 'Hypertensive — ≥ 2 antihypertensive agents', points: 1, met: htnTreatment && sbp >= 130, shown: `${sbp}/${dbp} mmHg on treatment` },
      { key: 'af', item: 'Atrial fibrillation', points: 2, met: af, shown: af ? 'present' : 'absent' },
      { key: 'ph', item: 'Pulmonary hypertension — PASP > 35 mmHg', points: 1, met: pasp > 35, shown: `PASP ${pasp} mmHg` },
      { key: 'elder', item: 'Elderly — age > 60 years', points: 1, met: age > 60, shown: `age ${age}` },
      { key: 'fill', item: 'Filling pressure — E/e′ > 9', points: 1, met: ee > 9, shown: `E/e′ ${f1(ee)}` },
    ];
    const h2Score = h2fpef.reduce((a, r) => (r.met ? a + r.points : a), 0);
    const h2Band = h2Score <= 1
      ? { label: 'Low probability of HFpEF', tone: 'ok', pct: '≈ 20 %', next: 'HFpEF unlikely; look for an alternative cause of dyspnoea (lung disease, deconditioning, anaemia, obesity).' }
      : h2Score <= 5
        ? { label: 'Intermediate probability', tone: 'warn', pct: '≈ 50 %', next: 'Diastolic stress echocardiography, exercise right-heart catheterisation or natriuretic peptides to settle it.' }
        : { label: 'High probability of HFpEF', tone: 'crit', pct: '≈ 90 %', next: 'Treat as HFpEF; invasive confirmation only if the diagnosis would change management.' };

    /* Sequential four-pillar model. Each pillar's relative risk reduction is
       applied to the risk left over by the pillars already started, which is
       how they were actually tested (each trial added one agent on top of the
       background therapy of its era). */
    const pillars = [
      { key: 'arni', item: 'ARNI (sacubitril/valsartan) or ACE inhibitor', rrr: 0.20, on: onArni, evidence: 'PARADIGM-HF: 20 % reduction in CV death or HF hospitalisation vs enalapril', note: 'Wash out an ACE inhibitor for 36 hours before starting; watch potassium and eGFR.' },
      { key: 'bb', item: 'Beta-blocker (carvedilol, bisoprolol, metoprolol succinate)', rrr: 0.34, on: onBb, evidence: 'Beta-blocker meta-analysis in HFrEF: 34 % reduction in all-cause death', note: 'Start low and titrate every 2 weeks; never start during decompensation.' },
      { key: 'mra', item: 'Mineralocorticoid receptor antagonist', rrr: 0.30, on: onMra, evidence: 'RALES / EMPHASIS-HF: ≈ 30 % reduction in death or HF hospitalisation', note: `Contraindicated caution at eGFR ${f1(egfr)} with K⁺ above 5.0; check potassium at 1 and 4 weeks.` },
      { key: 'sglt2', item: 'SGLT2 inhibitor (dapagliflozin or empagliflozin)', rrr: 0.17, on: onSglt2, evidence: 'DAPA-HF 26 %, EMPEROR-Reduced 25 % on the primary composite; ≈ 17 % on CV death pooled', note: 'Benefit is independent of diabetes status; counsel on genital mycotic infection and euglycaemic DKA.' },
    ];
    /* reduce, not a mutable accumulator: the lint profile forbids reassigning
       a `let` inside useMemo, and the fold is clearer anyway */
    const folded = pillars.reduce((acc, p) => {
      const before = acc.residual;
      const after = p.on ? before * (1 - p.rrr) : before;
      return { residual: after, items: [...acc.items, { ...p, before, after, marginal: (before - after) * 100 }] };
    }, { residual: 1, items: [] });
    const totalRrr = (1 - folded.residual) * 100;
    const started = pillars.filter((p) => p.on).length;

    return { phenotype, stage, h2fpef, h2Score, h2Band, pillars: folded.items, totalRrr, started };
  }, [lvef, chf, vascular, diabetes, htnTreatment, sbp, dbp, bmi, af, pasp, age, ee, onArni, onBb, onMra, onSglt2, egfr]);

  /* ----------------------------------------------------- aortic stenosis */

  const as = useMemo(() => {
    const lvotArea = Math.PI * ((lvotD / 2) ** 2);
    const ava = avVti > 0 ? (lvotArea * lvotVti) / avVti : 0;
    const bsa = Math.sqrt((height * weight) / 3600); // Mosteller
    const indexed = bsa > 0 ? ava / bsa : 0;
    const dimless = avVti > 0 ? lvotVti / avVti : 0;
    const severeByVelocity = vmax >= 4.0;
    const severeByGradient = meanGradient >= 40;
    const severeByArea = ava <= 1.0;
    const lowGradient = !severeByGradient && severeByArea;
    let grade;
    let tone = 'ok';
    if (severeByVelocity && severeByGradient && severeByArea) { grade = 'Severe high-gradient aortic stenosis'; tone = 'crit'; }
    else if (lowGradient && lvef < 50) { grade = 'Classical low-flow, low-gradient severe AS — dobutamine stress echo to separate true stenosis from pseudo-severity'; tone = 'crit'; }
    else if (lowGradient && lvef >= 50) { grade = 'Paradoxical low-flow, low-gradient AS pattern — confirm with a calcium score (CT) before calling it severe'; tone = 'warn'; }
    else if (vmax >= 3.0 || meanGradient >= 20 || (ava > 1.0 && ava <= 1.5)) { grade = 'Moderate aortic stenosis'; tone = 'warn'; }
    else if (vmax >= 2.6) { grade = 'Mild aortic sclerosis / stenosis'; tone = 'info'; }
    else { grade = 'No significant aortic stenosis'; tone = 'ok'; }
    return { lvotArea, ava, bsa, indexed, dimless, severeByVelocity, severeByGradient, severeByArea, lowGradient, grade, tone };
  }, [lvotD, lvotVti, avVti, vmax, meanGradient, lvef, height, weight]);

  return (
    <PageShell
      kicker="Module 01 · Cardiology"
      title="Cardiology — rhythm, pressure, pump and valve"
      doctorLead="Four decision problems worked end to end on one synthetic patient: anticoagulation in atrial fibrillation with a net-benefit calculation instead of a bare score, blood-pressure classification under two competing guidelines, early invasive strategy in NSTE-ACS by TIMI, and heart failure plus aortic stenosis with the continuity equation solved live."
      patientLead="This page works out four things a heart specialist thinks about: whether a blood thinner will prevent more strokes than it causes, how high the blood pressure really is, how urgent a chest-pain admission is, and how stiff or narrow the heart valve has become. Every number is shown with the working."
      guidance="You can move the sliders to see how each decision changes. Nothing here starts or stops a medicine — the result is a conversation to have with the cardiology team, and the blood-thinner question in particular must never be settled by an app."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">CHA₂DS₂-VASc · HAS-BLED</span>
          <span className="rounded-full border border-slate-600/60 px-3 py-1 bg-slate-800/60">TIMI UA/NSTEMI</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">H2FPEF · GDMT</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">continuity equation</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="CHA₂DS₂-VASc"
          value={chads.score}
          ci={`untreated stroke ${f1(chads.rate.friberg)} %/yr`}
          doctorNote={`Friberg 2012 ${f1(chads.rate.friberg)} % vs Olesen 2011 ${f1(chads.rate.olesen)} %/yr · sex modifier ${female ? 'included (+1)' : 'n/a'}`}
          patientNote={chads.score >= 2 ? 'Your stroke risk is high enough that a blood thinner is usually advised' : 'Your stroke risk is low'}
          tone={chads.score >= 2 ? 'warn' : 'ok'}
        />
        <StatCard
          label="HAS-BLED"
          value={hasBled.score}
          ci={`major bleed ${f1(hasBled.rate)} %/yr on warfarin`}
          doctorNote="A high score is a reason to fix the reversible factors and review more often — not, by itself, a reason to withhold anticoagulation"
          patientNote={hasBled.score >= 3 ? 'Bleeding risk is raised — this means closer follow-up, not "no treatment"' : 'Bleeding risk is not raised'}
          tone={hasBled.score >= 3 ? 'crit' : hasBled.score >= 1 ? 'warn' : 'ok'}
        />
        <StatCard
          label="Net benefit, DOAC"
          value={Number.isFinite(netBenefit.nnt) ? f1(netBenefit.nnt) : '—'}
          unit={Number.isFinite(netBenefit.nnt) ? 'patients treated per stroke prevented per year' : ''}
          ci={`${f2(netBenefit.doacNet)} %/yr net`}
          doctorNote={`prevented ${f2(netBenefit.doacPrevented)} % − ICH added ${f2(netBenefit.doacIch)} % · warfarin net ${f2(netBenefit.warfNet)} %`}
          patientNote={netBenefit.doacNet > 0 ? 'On balance the blood thinner prevents more strokes than bleeds it causes' : 'The balance is not clearly in favour'}
          tone={netBenefit.doacNet > 1 ? 'ok' : netBenefit.doacNet > 0 ? 'info' : 'crit'}
        />
        <StatCard
          label="TIMI UA/NSTEMI"
          value={timi.score}
          ci={`14-day death/MI/urgent revasc ${f1(timi.rate)} %`}
          doctorNote={timi.score >= 5 ? 'Early invasive strategy within 24 h (ESC class I for very-high-risk features)' : timi.score >= 3 ? 'Invasive strategy within 72 h' : 'Ischaemia-guided strategy reasonable'}
          patientNote={timi.rate >= 20 ? 'This kind of chest pain needs urgent hospital treatment' : timi.rate >= 10 ? 'This needs hospital assessment today' : 'Lower short-term risk, but new chest pain still needs assessment'}
          tone={timi.rate >= 26 ? 'crit' : timi.rate >= 13 ? 'warn' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one patient, four decisions"
        subtitle="The same record drives the rhythm, pressure, pump and valve sections; change one value and all four update"
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Demographics and vitals</div>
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
            <Slider label="Systolic BP" unit="mmHg" value={sbp} min={80} max={220} onChange={setSbp} />
            <Slider label="Diastolic BP" unit="mmHg" value={dbp} min={40} max={130} onChange={setDbp} />
            <Slider label="Weight" unit="kg" value={weight} min={40} max={160} onChange={setWeight} />
            <Slider label="Height" unit="cm" value={height} min={140} max={205} onChange={setHeight} />
          </div>
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Pump, kidney, echo</div>
            <Slider label="LVEF" unit="%" value={lvef} min={10} max={75} onChange={setLvef} />
            <Slider label="NT-proBNP" unit="pg/mL" value={bnp} min={20} max={8000} step={20} onChange={setBnp} />
            <Slider label="Creatinine" unit="µmol/L" value={creatinine} min={40} max={400} onChange={setCreatinine} />
            <Slider label="PASP" unit="mmHg" value={pasp} min={15} max={90} onChange={setPasp} />
            <Slider label="E/e′" unit="" value={ee} min={3} max={30} step={0.5} onChange={setEe} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>BSA (Mosteller) = √({height} × {weight} / 3600) = {f2(as.bsa)} m²</div>
              <div>eGFR (CKD-EPI 2021, race-free) = {f1(egfr)} mL/min/1.73 m²</div>
              <div>BMI = {f1(bmi)} kg/m²</div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">History and risk factors</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Toggle label="Atrial fibrillation" value={af} onChange={setAf} />
              <Toggle label="Heart failure" value={chf} onChange={setChf} />
              <Toggle label="Prior stroke / TIA / VTE" value={priorStroke} onChange={setPriorStroke} />
              <Toggle label="Vascular disease" value={vascular} onChange={setVascular} hint="MI, peripheral artery disease or aortic plaque" />
              <Toggle label="Diabetes mellitus" value={diabetes} onChange={setDiabetes} />
              <Toggle label="On antihypertensive treatment" value={htnTreatment} onChange={setHtnTreatment} />
              <Toggle label="Hypertension, currently uncontrolled" value={htnUncontrolled} onChange={setHtnUncontrolled} />
              <Toggle label="Current smoker" value={smoker} onChange={setSmoker} />
              <Toggle label="Hypercholesterolaemia" value={hyperchol} onChange={setHyperchol} hint="Total cholesterol above 6.2 mmol/L (240 mg/dL) or already on a statin" />
              <Toggle label="Family history of premature CAD" value={familyHx} onChange={setFamilyHx} hint="Male first-degree relative under 55 y, or female under 65 y" />
              <Toggle label="Prior major bleeding / anaemia" value={bleedHistory} onChange={setBleedHistory} />
              <Toggle label="Labile INR (TTR below 60 %)" value={labileInr} onChange={setLabileInr} />
              <Toggle label="Alcohol ≥ 8 drinks/week" value={alcohol} onChange={setAlcohol} />
              <Toggle label="Antiplatelet or NSAID" value={antiplatelet} onChange={setAntiplatelet} />
            </div>
            <div className="pt-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">Acute coronary syndrome presentation</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Toggle label="Known CAD ≥ 50 % stenosis" value={knownCad} onChange={setKnownCad} />
              <Toggle label="Aspirin in the last 7 days" value={asaLast7} onChange={setAsaLast7} hint="Counts as a risk marker in TIMI, not as protection" />
              <Toggle label="≥ 2 anginal episodes in 24 h" value={anginaEpisodes} onChange={setAnginaEpisodes} />
              <Toggle label="ST deviation ≥ 0.5 mm" value={stDeviation} onChange={setStDeviation} />
              <Toggle label="Raised cardiac biomarker" value={markerRise} onChange={setMarkerRise} hint="High-sensitivity troponin above the 99th percentile" />
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Atrial fibrillation — anticoagulation as a subtraction, not a score"
        subtitle="CHA₂DS₂-VASc and HAS-BLED with published untreated rates, then the difference between them"
        right={<StatusBadge level={oacRecommendation.tone} doctor={oacRecommendation.class} patient={chads.score >= 2 ? 'Blood thinner usually advised' : 'Blood thinner usually not needed'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <DataTable
              caption="CHA₂DS₂-VASc — each element with its weight"
              columns={[
                { key: 'item', label: 'Element' },
                { key: 'points', label: 'Points', align: 'right' },
                { key: 'met', label: 'Present' },
                { key: 'source', label: 'Note' },
              ]}
              rows={chads.rows.map((r) => ({ key: r.key, item: r.item, points: r.points, met: r.met ? 'yes' : 'no', source: r.source }))}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 text-[11px] leading-relaxed text-slate-300">
              <div>Score = {chads.score} → untreated ischaemic stroke {f2(netBenefit.stroke)} %/yr (Friberg 2012)</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">Warfarin: prevents {f2(netBenefit.warfPrevented)} %/yr (64 % RRR), adds {f2(WARF_ICH_EXCESS)} %/yr intracranial haemorrhage</div>
              <div>→ net {f2(netBenefit.warfNet)} %/yr = {f1(Math.max(netBenefit.warfNet, 0) * 10)} events per 1000 patients per year</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">DOAC: residual risk = (1 − 0.64) × 0.81 = {f3(netBenefit.doacResidual)}, so {f2(netBenefit.doacPrevented)} %/yr prevented, ICH × 0.48 = {f2(netBenefit.doacIch)} %/yr</div>
              <div>→ net {f2(netBenefit.doacNet)} %/yr · NNT = 100 / {f2(netBenefit.doacNet)} = {Number.isFinite(netBenefit.nnt) ? f1(netBenefit.nnt) : 'undefined (no net benefit)'}</div>
            </div>
          </div>
          <div className="space-y-3">
            <DataTable
              caption="HAS-BLED — reversible and non-reversible bleeding drivers"
              columns={[
                { key: 'item', label: 'Element' },
                { key: 'met', label: 'Present' },
                { key: 'note', label: 'Definition used' },
              ]}
              rows={hasBled.rows.map((r) => ({ key: r.key, item: r.item, met: r.met ? 'yes' : 'no', note: r.note }))}
            />
            <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3">
              <Bar value={Math.min(chads.score / 9, 1)} tone={chads.score >= 2 ? 'warn' : 'ok'} label={`Stroke drivers: ${chads.score} of 9 CHA₂DS₂-VASc points`} />
              <Bar value={Math.min(hasBled.score / 9, 1)} tone={hasBled.score >= 3 ? 'crit' : 'info'} label={`Bleeding drivers: ${hasBled.score} of 9 HAS-BLED points`} />
              <p className="text-[11px] leading-relaxed text-slate-400">
                {oacRecommendation.text}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-500">
                HAS-BLED ≥ 3 flags review frequency and the reversible factors (uncontrolled BP, antiplatelet co-prescribing,
                alcohol, labile INR). Withholding anticoagulation because of a high HAS-BLED is a common error: at
                CHA₂DS₂-VASc 4 and HAS-BLED 4 the net benefit is still positive, because an ischaemic stroke disables more
                often than a major extracranial bleed does.
              </p>
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Excluded from both scores and handled separately: mechanical valves and moderate-to-severe mitral stenosis
                ("valvular AF", where warfarin remains the only validated agent), and the 4S-AF scheme's stroke-risk
                modifiers. Creatinine {creatinine} µmol/L with eGFR {f1(egfr)} also determines DOAC dose reduction
                (apixaban 2.5 mg bd if two of: age ≥ 80, weight ≤ 60 kg, creatinine ≥ 133 µmol/L; dabigatran 110 mg bd if
                age ≥ 80 or verapamil/diltiazem; rivaroxaban 15 mg od if CrCl 15-49).
              </p>
            ) : null}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Blood pressure — the same reading, two guidelines"
        subtitle={`Pulse pressure ${bp.pulse} mmHg · mean arterial pressure ${bp.map} mmHg`}
        right={<StatusBadge level={bp.acc.tone} doctor={`ACC/AHA: ${bp.acc.label}`} patient={bp.acc.label} />}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">ACC/AHA 2017 (Whelton)</div>
            <div className="mt-2 text-lg font-semibold text-slate-100">{bp.acc.label}</div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{bp.acc.treat}</p>
            <div className="mt-3 font-mono text-[10px] leading-relaxed text-slate-500">
              <div>normal {`<`}120/{`<`}80 · elevated 120-129/{`<`}80</div>
              <div>stage 1 130-139 or 80-89 · stage 2 ≥140 or ≥90</div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">ESC/ESH 2018</div>
            <div className="mt-2 text-lg font-semibold text-slate-100">{bp.esc.label}</div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              European thresholds for drug treatment sit at 140/90 (130/80 in diabetes or CKD if tolerated), so the same
              measurement can be "stage 1 hypertension, treat" in the US and "high-normal, lifestyle only" in Europe.
            </p>
            <div className="mt-3 font-mono text-[10px] leading-relaxed text-slate-500">
              <div>optimal {`<`}120/{`<`}80 · normal 120-129/80-84</div>
              <div>high-normal 130-139/85-89 · grade 1 140-159/90-99</div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          A single office reading is not hypertension. Both guidelines require out-of-office confirmation — home BP
          (≥ 135/85 average) or 24-h ambulatory monitoring (daytime ≥ 135/85, 24-h ≥ 130/80, night ≥ 120/70) — before
          lifelong treatment is started, and both classify white-coat and masked hypertension from the same two datasets.
          {isDoctor ? ` Pulse pressure ${bp.pulse} mmHg above 60 in an older patient suggests large-artery stiffness rather than peripheral resistance, which changes which agent is preferred.` : ''}
        </p>
      </SectionCard>

      <SectionCard
        title="NSTE-ACS — TIMI risk and the timing question"
        subtitle="Antman 2000 derivation cohort; event rates are 14-day death, MI or urgent revascularisation"
        right={<StatusBadge level={timi.rate >= 26 ? 'crit' : timi.rate >= 13 ? 'warn' : 'ok'} doctor={`TIMI ${timi.score}/7 → ${f1(timi.rate)} %`} patient={timi.rate >= 20 ? 'High short-term risk' : timi.rate >= 10 ? 'Intermediate risk' : 'Lower risk'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            caption="The seven TIMI items"
            columns={[
              { key: 'item', label: 'Criterion' },
              { key: 'met', label: 'Present' },
              { key: 'note', label: 'Note' },
            ]}
            rows={timi.rows.map((r) => ({ key: r.key, item: r.item, met: r.met ? 'yes' : 'no', note: r.note ?? '—' }))}
          />
          <div className="space-y-2">
            <DataTable
              caption="Event rate by score"
              columns={[
                { key: 's', label: 'TIMI', align: 'right' },
                { key: 'r', label: '14-day event rate', align: 'right' },
                { key: 'm', label: 'Management implication' },
              ]}
              rows={TIMI_RATE.map((r, i) => ({
                key: `t${i}`,
                s: i,
                r: `${f1(r)} %`,
                m: i >= 5 ? 'Early invasive, consider within 24 h' : i >= 3 ? 'Invasive strategy within 72 h' : 'Ischaemia-guided strategy reasonable',
              }))}
            />
            <Bar value={Math.min(timi.rate / 50, 1)} tone={timi.rate >= 26 ? 'crit' : timi.rate >= 13 ? 'warn' : 'ok'} label={`This profile: TIMI ${timi.score} → ${f1(timi.rate)} %`} />
            <p className="text-[11px] leading-relaxed text-slate-500">
              TIMI is a derivation-cohort score from the pre-high-sensitivity-troponin era, so its absolute rates
              overstate today's event rates in most populations. GRACE discriminates better and is what ESC recommends
              for timing decisions, but it needs heart rate, Killip class and cardiac arrest at presentation, none of
              which this page collects — so the score shown is deliberately the one whose inputs are all present.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Heart failure — phenotype, probability and the four pillars"
        subtitle={`LVEF ${lvef} % · NT-proBNP ${bnp} pg/mL · eGFR ${f1(egfr)}`}
        right={<StatusBadge level={hf.phenotype.tone} doctor={hf.phenotype.label} patient={lvef <= 40 ? 'The heart pumps weakly' : lvef <= 49 ? 'The heart pumps a little weakly' : 'The heart squeezes normally but fills stiffly'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 text-[11px] leading-relaxed text-slate-300">
              <div>{hf.phenotype.note}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">{hf.stage.label}</div>
              <div className="mt-2 border-t border-slate-700/60 pt-2">
                NT-proBNP {bnp} pg/mL: {bnp > 450 && age < 50 ? 'above the age-adjusted rule-in cut-off (450 under 50)' : bnp > 900 && age >= 50 && age < 75 ? 'above the age-adjusted cut-off (900 for 50-75)' : bnp > 1800 && age >= 75 ? 'above the age-adjusted cut-off (1800 over 75)' : bnp < 300 ? 'below 300, which makes acute heart failure unlikely (NPV ≈ 98 %)' : 'in the grey zone where age, AF, renal function and obesity all shift the cut-off'}
              </div>
              <div className="mt-1 text-slate-500">AF and eGFR {f1(egfr)} both raise NT-proBNP independently of filling pressure; obesity lowers it.</div>
            </div>
            <div>
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">H2FPEF score — probability of HFpEF when the diagnosis is uncertain</div>
              <DataTable
                columns={[
                  { key: 'item', label: 'Item' },
                  { key: 'shown', label: 'This patient' },
                  { key: 'points', label: 'Points', align: 'right' },
                  { key: 'met', label: 'Met' },
                ]}
                rows={hf.h2fpef.map((r) => ({ key: r.key, item: r.item, shown: r.shown, points: r.points, met: r.met ? 'yes' : 'no' }))}
              />
              <div className="mt-2 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-300">
                Score {hf.h2Score} of 9 → {hf.h2Band.label} (published probability {hf.h2Band.pct}). {hf.h2Band.next}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="grid gap-2">
              {hf.pillars.map((p) => (
                <div key={p.key} className={`rounded-lg border p-3 ${p.on ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700/60 bg-slate-900/50'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-slate-200">{p.item}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{p.evidence}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">{p.note}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => (p.key === 'arni' ? setOnArni(!onArni) : p.key === 'bb' ? setOnBb(!onBb) : p.key === 'mra' ? setOnMra(!onMra) : setOnSglt2(!onSglt2))}
                      className={`shrink-0 rounded-md border px-2 py-1 text-[10px] transition ${p.on ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-100' : 'border-slate-600/60 bg-slate-800/60 text-slate-300'}`}
                    >
                      {p.on ? 'on board' : 'start'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>Sequential multiplication over the {hf.started} started pillar(s):</div>
              {hf.pillars.filter((p) => p.on).map((p) => (
                <div key={p.key}>{p.before.toFixed(3)} × (1 − {p.rrr}) = {p.after.toFixed(3)} → marginal {f1(p.marginal)} %</div>
              ))}
              {hf.started === 0 ? <div>residual 1.000 — no disease-modifying therapy started</div> : null}
              <div className="mt-2 border-t border-slate-700/60 pt-2">
                total relative risk reduction = {(hf.totalRrr).toFixed(1)} % of the composite of CV death or HF hospitalisation
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              All four pillars together give about a 73 % reduction in the composite against no therapy in the pooled
              trial arithmetic, which Vaduganathan 2020 translated into roughly 6 additional years of event-free survival
              for a 55-year-old. That translation assumes the hazard ratio stays constant for decades, which no trial has
              tested — the longest follow-up in any pillar is about four years. Read the compounded number as a
              within-trial-horizon estimate, not a lifetime promise.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Aortic stenosis — the continuity equation, solved live"
        subtitle="AVA = LVOT area × (LVOT VTI ÷ aortic-valve VTI); severity is then graded on velocity, gradient and area together"
        right={<StatusBadge level={as.tone} doctor={as.grade} patient={as.severeByArea ? 'The valve is badly narrowed' : as.severeByArea === false && (vmax >= 3.0 || meanGradient >= 20) ? 'The valve is partly narrowed' : 'The valve is working well enough'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Peak aortic velocity (Vmax)" unit="m/s" value={vmax} min={1} max={7} step={0.1} onChange={setVmax} />
            <Slider label="Mean transvalvular gradient" unit="mmHg" value={meanGradient} min={2} max={100} onChange={setMeanGradient} />
            <Slider label="LVOT diameter" unit="cm" value={lvotD} min={1.4} max={3} step={0.1} onChange={setLvotD} />
            <Slider label="LVOT VTI" unit="cm" value={lvotVti} min={5} max={40} step={0.5} onChange={setLvotVti} />
            <Slider label="Aortic-valve VTI" unit="cm" value={avVti} min={20} max={200} step={1} onChange={setAvVti} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              <div>LVOT area = π × ({f1(lvotD)} / 2)² = {f2(as.lvotArea)} cm²</div>
              <div>AVA = {f2(as.lvotArea)} × ({f1(lvotVti)} ÷ {avVti}) = {f2(as.ava)} cm²</div>
              <div>indexed AVA = {f2(as.ava)} ÷ {f2(as.bsa)} m² = {f3(as.indexed)} cm²/m²</div>
              <div>dimensionless index = LVOT VTI ÷ AV VTI = {f3(as.dimless)}</div>
            </div>
          </div>
          <div className="space-y-3">
            <DataTable
              caption="Severity grading — all three criteria are read together"
              columns={[
                { key: 'c', label: 'Criterion' },
                { key: 'mild', label: 'Mild' },
                { key: 'mod', label: 'Moderate' },
                { key: 'sev', label: 'Severe' },
                { key: 'this', label: 'This patient' },
              ]}
              rows={[
                { key: 'v', c: 'Vmax (m/s)', mild: '2.6-2.9', mod: '3.0-4.0', sev: '≥ 4.0', this: `${f1(vmax)} ${as.severeByVelocity ? '→ severe' : vmax >= 3 ? '→ moderate' : '→ mild'}` },
                { key: 'g', c: 'Mean gradient (mmHg)', mild: '< 20', mod: '20-39', sev: '≥ 40', this: `${meanGradient} ${as.severeByGradient ? '→ severe' : meanGradient >= 20 ? '→ moderate' : '→ mild'}` },
                { key: 'a', c: 'AVA (cm²)', mild: '> 1.5', mod: '1.0-1.5', sev: '≤ 1.0', this: `${f2(as.ava)} ${as.severeByArea ? '→ severe' : as.ava <= 1.5 ? '→ moderate' : '→ mild'}` },
                { key: 'i', c: 'Indexed AVA (cm²/m²)', mild: '> 0.85', mod: '0.60-0.85', sev: '≤ 0.60', this: `${f3(as.indexed)} ${as.indexed <= 0.6 ? '→ severe' : as.indexed <= 0.85 ? '→ moderate' : '→ mild'}` },
                { key: 'd', c: 'Dimensionless index', mild: '> 0.50', mod: '0.36-0.50', sev: '≤ 0.35', this: `${f3(as.dimless)} ${as.dimless <= 0.35 ? '→ severe' : as.dimless <= 0.5 ? '→ moderate' : '→ mild'}` },
              ]}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">{as.grade}.</span>
              {as.lowGradient
                ? ' The area says severe while the gradient does not. Before acting, exclude measurement error (the LVOT diameter is squared, so a 10 % sizing error moves the area by 20 %), then classify by LVEF and stroke volume.'
                : ' When velocity, gradient and area disagree, the LVOT diameter measurement is the usual culprit because it enters the equation squared.'}
            </div>
            {isDoctor ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Symptom status is what converts severe AS into an intervention: AVR is class I for symptomatic severe AS
                (or LVEF below 50 %, or an abnormal exercise test), class IIa for asymptomatic very-severe AS (Vmax ≥ 5 m/s,
                BNP over three times normal, or a rapid Vmax rise ≥ 0.3 m/s per year). Stroke-volume index below 35 mL/m²
                defines the low-flow state that makes a low gradient uninterpretable on its own.
              </p>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Whether a narrowed valve needs replacing depends mostly on symptoms — breathlessness, chest pain or a faint —
                not on the number alone. Tell the cardiology team about any of those, especially if they appear on effort.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="What this module is not"
        subtitle="Scope and failure modes, stated plainly"
      >
        <div className="grid gap-2 text-[11px] leading-relaxed text-slate-400 md:grid-cols-3">
          <div>
            <span className="font-medium text-slate-200">Rates are cohort averages, not predictions.</span> The
            CHA₂DS₂-VASc stroke rates come from national registries of untreated or variably treated patients. Applying
            them to one person ignores age-in-period effects, competing mortality and the fact that modern DOAC-era
            bleeding rates are lower than the warfarin-era HAS-BLED derivation.
          </div>
          <div>
            <span className="font-medium text-slate-200">No rhythm data is analysed.</span> There is no ECG here:
            atrial fibrillation is a checkbox, not a detected rhythm. AF burden, which determines whether anticoagulation
            is even indicated in device-detected subclinical AF (NOAH-AFNET 6 and ARTESIA reached opposite-looking
            conclusions on the same question), cannot be represented by a boolean.
          </div>
          <div>
            <span className="font-medium text-slate-200">Structural and interventional decisions are out of scope.</span>
            Coronary anatomy, FFR/iFR physiology, valve-intervention choice (SAVR versus TAVI, which turns on age, surgical
            risk and transfemoral access) and electrophysiology indications are not modelled. eGFR here is CKD-EPI 2021
            without cystatin C, so it is unreliable in amputees, extremes of muscle mass and pregnancy.
          </div>
        </div>
      </SectionCard>
    </PageShell>
  );
}
