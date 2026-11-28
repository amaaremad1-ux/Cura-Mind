/**
 * ClinicalTrialMatcher (`/trial-matcher`) — a structured eligibility engine:
 * every trial is a list of inclusion and exclusion predicates evaluated
 * against one patient profile, and the output is not just "eligible / not"
 * but the audit of which criterion decided it and whether that criterion is
 * modifiable (washout, glycaemic control, treated brain metastases) or fixed
 * (age band, protocol-mandated autoimmune exclusion).
 *
 * Clinical honesty notes baked into the page:
 *  - Criteria are simplified teaching transcriptions of published trial
 *    designs, not the protocol documents; the page says so and lists the
 *    direction of the simplification.
 *  - Eligibility is not benefit: a matched trial answers "can this patient be
 *    randomised", never "will this patient gain".
 *  - Trial populations systematically exclude the elderly, the frail and the
 *    multi-morbid, so a match here does not transfer effect sizes to them.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);

/* ------------------------------------------------------------- trials */

const TRIALS = [
  {
    key: 'select', name: 'SELECT', phase: '3', intervention: 'Semaglutide 2.4 mg weekly', endpoint: 'MACE (CV death, MI, stroke)', n: 17604, status: 'Reported 2023 — MACE −20 %',
    criteria: [
      { kind: 'incl', label: 'Age ≥ 45 years', mod: 'fixed', test: (p) => p.age >= 45 },
      { kind: 'incl', label: 'BMI ≥ 27 kg/m²', mod: 'fixed', test: (p) => p.bmi >= 27 },
      { kind: 'incl', label: 'Established cardiovascular disease', mod: 'fixed', test: (p) => p.cvd },
      { kind: 'excl', label: 'Diabetes (HbA1c ≥ 6.5 % or diagnosis)', mod: 'fixed', test: (p) => p.diabetes || p.hba1c >= 6.5 },
    ],
  },
  {
    key: 'clear', name: 'CLEAR Outcomes', phase: '3', intervention: 'Bempedoic acid', endpoint: 'MACE', n: 13970, status: 'Reported 2023 — MACE −13 %',
    criteria: [
      { kind: 'incl', label: 'Documented statin intolerance', mod: 'fixed', test: (p) => p.statinIntolerant },
      { kind: 'incl', label: 'LDL-C ≥ 2.6 mmol/L (100 mg/dL)', mod: 'partly', test: (p) => p.ldl >= 2.6 },
      { kind: 'incl', label: 'High cardiovascular risk or established CVD', mod: 'fixed', test: (p) => p.cvd || p.age >= 65 },
    ],
  },
  {
    key: 'empa-kidney', name: 'EMPA-KIDNEY', phase: '3', intervention: 'Empagliflozin 10 mg', endpoint: 'CKD progression or CV death', n: 6609, status: 'Reported 2022 — primary −28 %',
    criteria: [
      { kind: 'incl', label: 'eGFR 20–45 mL/min/1.73 m²', mod: 'fixed', test: (p) => p.egfr >= 20 && p.egfr <= 45 },
      { kind: 'incl', label: 'or eGFR 45–90 with UACR ≥ 200 mg/g', mod: 'fixed', test: (p) => p.egfr > 45 && p.egfr <= 90 && p.uacr >= 200 },
      { kind: 'excl', label: 'Dialysis or transplant', mod: 'fixed', test: (p) => p.dialysis },
    ],
  },
  {
    key: 'dapa-ckd', name: 'DAPA-CKD', phase: '3', intervention: 'Dapagliflozin 10 mg', endpoint: 'eGFR slope, ESKD, renal/CV death', n: 4304, status: 'Reported 2020 — primary −39 %',
    criteria: [
      { kind: 'incl', label: 'eGFR 25–75 mL/min/1.73 m²', mod: 'fixed', test: (p) => p.egfr >= 25 && p.egfr <= 75 },
      { kind: 'incl', label: 'UACR 200–5000 mg/g', mod: 'fixed', test: (p) => p.uacr >= 200 && p.uacr <= 5000 },
      { kind: 'excl', label: 'Type 1 diabetes', mod: 'fixed', test: (p) => p.t1d },
      { kind: 'excl', label: 'Dialysis', mod: 'fixed', test: (p) => p.dialysis },
    ],
  },
  {
    key: 'keynote-189', name: 'KEYNOTE-189', phase: '3', intervention: 'Pembrolizumab + pemetrexed–platinum', endpoint: 'OS and PFS', n: 616, status: 'Reported 2018 — OS −51 % hazard',
    criteria: [
      { kind: 'incl', label: 'Metastatic non-squamous NSCLC', mod: 'fixed', test: (p) => p.dx === 'nsclc-met' },
      { kind: 'incl', label: 'No prior systemic therapy for metastatic disease', mod: 'fixed', test: (p) => p.priorLines === 0 },
      { kind: 'incl', label: 'ECOG 0–1', mod: 'partly', test: (p) => p.ecog <= 1 },
      { kind: 'excl', label: 'EGFR or ALK aberration', mod: 'fixed', test: (p) => p.egfrMut || p.alk },
      { kind: 'excl', label: 'Active autoimmune disease requiring systemic treatment', mod: 'fixed', test: (p) => p.autoimmune },
      { kind: 'excl', label: 'Untreated brain metastases', mod: 'modifiable', test: (p) => p.brainMets && !p.brainTreated },
    ],
  },
  {
    key: 'adaura', name: 'ADAURA', phase: '3', intervention: 'Osimertinib 3 y adjuvant', endpoint: 'Disease-free survival', n: 682, status: 'Reported 2020 — DFS −83 % hazard (EGFRm)',
    criteria: [
      { kind: 'incl', label: 'Completely resected stage IB–IIIA NSCLC', mod: 'fixed', test: (p) => p.dx === 'nsclc-resected' },
      { kind: 'incl', label: 'EGFR exon 19 del or L858R', mod: 'fixed', test: (p) => p.egfrMut },
      { kind: 'incl', label: 'Post-operative, ± adjuvant chemotherapy completed', mod: 'fixed', test: (p) => p.resected },
      { kind: 'excl', label: 'Prior EGFR tyrosine-kinase inhibitor', mod: 'fixed', test: (p) => p.priorTki === true },
    ],
  },
  {
    key: 'destiny-b04', name: 'DESTINY-Breast04', phase: '3', intervention: 'Trastuzumab deruxtecan', endpoint: 'PFS and OS', n: 557, status: 'Reported 2022 — OS −36 % hazard (HER2-low)',
    criteria: [
      { kind: 'incl', label: 'Metastatic breast cancer, HER2-low (IHC 1+ or 2+/ISH−)', mod: 'fixed', test: (p) => p.dx === 'breast-met' && (p.her2 === '1+' || p.her2 === '2+/ISH-') },
      { kind: 'incl', label: '1–2 prior chemotherapy lines in the metastatic setting', mod: 'fixed', test: (p) => p.priorLines >= 1 && p.priorLines <= 2 },
      { kind: 'excl', label: 'Untreated brain metastases', mod: 'modifiable', test: (p) => p.brainMets && !p.brainTreated },
      { kind: 'excl', label: 'Prior trastuzumab deruxtecan', mod: 'fixed', test: (p) => p.priorTdx },
    ],
  },
  {
    key: 'olympia', name: 'OlympiA', phase: '3', intervention: 'Olaparib 1 y adjuvant', endpoint: 'Invasive disease-free survival', n: 1834, status: 'Reported 2021 — iDFS −42 % hazard',
    criteria: [
      { kind: 'incl', label: 'Germline BRCA1/2 pathogenic variant', mod: 'fixed', test: (p) => p.gbrca },
      { kind: 'incl', label: 'HER2-negative high-risk early breast cancer', mod: 'fixed', test: (p) => p.dx === 'breast-early' && p.her2 !== '3+' },
      { kind: 'incl', label: 'Completed neoadjuvant/adjuvant chemotherapy', mod: 'fixed', test: (p) => p.priorLines >= 1 },
      { kind: 'excl', label: 'Prior PARP inhibitor', mod: 'fixed', test: (p) => p.priorParp },
    ],
  },
  {
    key: 'clarity-ad', name: 'CLARITY-AD', phase: '3', intervention: 'Lecanemab 10 mg/kg q2w', endpoint: 'CDR-SB change at 18 mo', n: 1795, status: 'Reported 2022 — CDR-SB −27 %',
    criteria: [
      { kind: 'incl', label: 'Age 50–90', mod: 'fixed', test: (p) => p.age >= 50 && p.age <= 90 },
      { kind: 'incl', label: 'Early AD: CDR global 0.5–1', mod: 'fixed', test: (p) => p.dx === 'ad-early' && p.cdr >= 0.5 && p.cdr <= 1 },
      { kind: 'incl', label: 'Amyloid positivity confirmed', mod: 'fixed', test: (p) => p.amyloidPos },
      { kind: 'incl', label: 'MMSE 20–30', mod: 'fixed', test: (p) => p.mmse >= 20 && p.mmse <= 30 },
      { kind: 'excl', label: 'Therapeutic anticoagulation (ARIA-H risk)', mod: 'fixed', test: (p) => p.onAnticoag },
    ],
  },
  {
    key: 'emperor-pres', name: 'EMPEROR-Preserved', phase: '3', intervention: 'Empagliflozin 10 mg', endpoint: 'CV death or HF hospitalisation', n: 5988, status: 'Reported 2020 — primary −21 %',
    criteria: [
      { kind: 'incl', label: 'LVEF > 40 %', mod: 'fixed', test: (p) => p.lvef > 40 },
      { kind: 'incl', label: 'NYHA II–IV with raised natriuretic peptide', mod: 'fixed', test: (p) => p.hfSymptoms },
      { kind: 'excl', label: 'eGFR < 20 mL/min/1.73 m²', mod: 'fixed', test: (p) => p.egfr < 20 },
    ],
  },
  {
    key: 'victoria', name: 'VICTORIA', phase: '3', intervention: 'Vericiguat up to 10 mg', endpoint: 'CV death or HF hospitalisation', n: 5050, status: 'Reported 2020 — primary −10 %',
    criteria: [
      { kind: 'incl', label: 'LVEF < 45 %', mod: 'fixed', test: (p) => p.lvef < 45 },
      { kind: 'incl', label: 'Worsening HF event within 6 months', mod: 'fixed', test: (p) => p.hfWorsening },
      { kind: 'incl', label: 'NT-proBNP raised (sinus rhythm ≤ 8000 pg/mL)', mod: 'modifiable', test: (p) => p.ntprobnp > 0 && p.ntprobnp <= 8000 },
      { kind: 'excl', label: 'eGFR < 15 mL/min/1.73 m²', mod: 'fixed', test: (p) => p.egfr < 15 },
    ],
  },
  {
    key: 'checkmate-227', name: 'CheckMate 227', phase: '3', intervention: 'Nivolumab + ipilimumab', endpoint: 'OS (TMB-high arm)', n: 1739, status: 'Reported 2019 — OS −21 % hazard (TMB ≥ 10)',
    criteria: [
      { kind: 'incl', label: 'Advanced NSCLC', mod: 'fixed', test: (p) => p.dx === 'nsclc-met' || p.dx === 'nsclc-resected' },
      { kind: 'incl', label: 'TMB ≥ 10 mut/Mb', mod: 'fixed', test: (p) => p.tmb >= 10 },
      { kind: 'incl', label: 'ECOG 0–1', mod: 'partly', test: (p) => p.ecog <= 1 },
      { kind: 'excl', label: 'Active autoimmune disease', mod: 'fixed', test: (p) => p.autoimmune },
      { kind: 'excl', label: 'Prior checkpoint inhibitor', mod: 'fixed', test: (p) => p.priorIci },
    ],
  },
];

const MOD_NOTE = {
  fixed: 'Protocol-fixed — cannot be modified for this patient',
  partly: 'Partly modifiable — optimisation may move this criterion',
  modifiable: 'Modifiable — treat, measure and re-assess (irradiate brain metastases, complete a washout, control glycaemia, order the missing assay)',
};

/* ------------------------------------------------------------- presets */

const PRESETS = [
  {
    key: 'nsclc', label: '66 F — metastatic non-squamous NSCLC, treatment-naive',
    p: { age: 66, sex: 'F', dx: 'nsclc-met', ecog: 1, egfrMut: false, alk: false, her2: '0', gbrca: false, msiH: false, pdl1: 60, tmb: 12, egfr: 78, uacr: 40, lvef: 60, hba1c: 5.7, bmi: 26, cvd: false, diabetes: false, t1d: false, priorLines: 0, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: false, ldl: 2.9, onAnticoag: false, amyloidPos: false, cdr: 0, mmse: 29, resected: false, hfSymptoms: false, hfWorsening: false, ntprobnp: 0, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
  {
    key: 'ckd', label: '61 M — type 2 diabetes, CKD with albuminuria',
    p: { age: 61, sex: 'M', dx: 'ckd', ecog: 0, egfrMut: false, alk: false, her2: '0', gbrca: false, msiH: false, pdl1: 0, tmb: 4, egfr: 38, uacr: 450, lvef: 55, hba1c: 7.4, bmi: 31, cvd: false, diabetes: true, t1d: false, priorLines: 0, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: false, ldl: 2.4, onAnticoag: false, amyloidPos: false, cdr: 0, mmse: 29, resected: false, hfSymptoms: false, hfWorsening: false, ntprobnp: 0, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
  {
    key: 'brca', label: '44 F — gBRCA1+, HER2-negative early breast cancer post-chemo',
    p: { age: 44, sex: 'F', dx: 'breast-early', ecog: 0, egfrMut: false, alk: false, her2: '1+', gbrca: true, msiH: false, pdl1: 0, tmb: 3, egfr: 95, uacr: 12, lvef: 62, hba1c: 5.4, bmi: 24, cvd: false, diabetes: false, t1d: false, priorLines: 1, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: false, ldl: 3.1, onAnticoag: false, amyloidPos: false, cdr: 0, mmse: 30, resected: true, hfSymptoms: false, hfWorsening: false, ntprobnp: 0, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
  {
    key: 'obesity', label: '58 M — obesity, prior MI, statin-intolerant, no diabetes',
    p: { age: 58, sex: 'M', dx: 'obesity-cvd', ecog: 0, egfrMut: false, alk: false, her2: '0', gbrca: false, msiH: false, pdl1: 0, tmb: 5, egfr: 82, uacr: 25, lvef: 50, hba1c: 5.9, bmi: 34, cvd: true, diabetes: false, t1d: false, priorLines: 0, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: true, ldl: 3.6, onAnticoag: false, amyloidPos: false, cdr: 0, mmse: 29, resected: false, hfSymptoms: false, hfWorsening: false, ntprobnp: 0, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
  {
    key: 'hfpef', label: '74 M — HFpEF (LVEF 55 %), NYHA II, hospitalised 6 weeks ago',
    p: { age: 74, sex: 'M', dx: 'hf', ecog: 1, egfrMut: false, alk: false, her2: '0', gbrca: false, msiH: false, pdl1: 0, tmb: 4, egfr: 52, uacr: 60, lvef: 55, hba1c: 6.8, bmi: 30, cvd: true, diabetes: true, t1d: false, priorLines: 0, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: false, ldl: 2.2, onAnticoag: false, amyloidPos: false, cdr: 0, mmse: 28, resected: false, hfSymptoms: true, hfWorsening: true, ntprobnp: 1800, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
  {
    key: 'ad', label: '71 F — early Alzheimer disease, amyloid PET positive, on apixaban',
    p: { age: 71, sex: 'F', dx: 'ad-early', ecog: 0, egfrMut: false, alk: false, her2: '0', gbrca: false, msiH: false, pdl1: 0, tmb: 3, egfr: 68, uacr: 15, lvef: 60, hba1c: 5.6, bmi: 25, cvd: false, diabetes: false, t1d: false, priorLines: 0, brainMets: false, brainTreated: false, autoimmune: false, priorIci: false, statinIntolerant: false, ldl: 2.6, onAnticoag: true, amyloidPos: true, cdr: 0.5, mmse: 26, resected: false, hfSymptoms: false, hfWorsening: false, ntprobnp: 0, dialysis: false, priorTki: false, priorTdx: false, priorParp: false },
  },
];

/* ------------------------------------------------------------- component */

export default function ClinicalTrialMatcher() {
  const { isDoctor } = useRole();
  const [profile, setProfile] = useState(PRESETS[0].p);
  const [selected, setSelected] = useState('keynote-189');

  const set = (key, value) => setProfile((prev) => ({ ...prev, [key]: value }));

  /**
   * Eligibility as a predicate, with modifiability taken seriously.
   *
   * The naive matcher asks "how many criteria failed" and calls a single
   * failure a near-miss. That is clinically wrong: failing a disease-defining
   * inclusion (the wrong tumour type, no germline BRCA variant) can never be
   * remedied, so it is not a near-miss at all, while failing a modifiable
   * exclusion (untreated brain metastases that can be irradiated) very often is.
   * Status is therefore decided by WHICH criteria failed, not how many.
   */
  const results = useMemo(() => TRIALS.map((t) => {
    const evals = t.criteria.map((c) => {
      const raw = c.test(profile);
      return { ...c, passed: c.kind === 'incl' ? raw : !raw };
    });
    const incl = evals.filter((c) => c.kind === 'incl');
    const inclMet = incl.filter((c) => c.passed).length;
    const inclUnmet = incl.filter((c) => !c.passed);
    const exclFail = evals.filter((c) => c.kind === 'excl' && !c.passed);
    const fixedBlock = [...inclUnmet, ...exclFail].filter((c) => c.mod === 'fixed');
    const openBlock = [...inclUnmet, ...exclFail].filter((c) => c.mod !== 'fixed');
    const status = fixedBlock.length > 0 ? 'ineligible' : openBlock.length === 0 ? 'eligible' : 'near-miss';
    const reason = status === 'eligible'
      ? 'Every inclusion met and no exclusion triggered.'
      : status === 'near-miss'
        ? `Blocked only by ${openBlock.length} modifiable criterion/criteria — ${openBlock.map((c) => c.label).join('; ')}.`
        : `Protocol-fixed barrier: ${fixedBlock.map((c) => c.label).join('; ')}${openBlock.length ? ` (plus ${openBlock.length} modifiable)` : ''}.`;
    return { trial: t, evals, inclMet, inclTotal: incl.length, inclUnmet, exclFail, fixedBlock, openBlock, status, reason };
  }).sort((a, b) => {
    const rank = (r) => (r.status === 'eligible' ? 3 : r.status === 'near-miss' ? 2 : r.inclMet / Math.max(r.inclTotal, 1));
    return rank(b) - rank(a) || a.fixedBlock.length - b.fixedBlock.length;
  }), [profile]);

  const counts = useMemo(() => ({
    eligible: results.filter((r) => r.status === 'eligible').length,
    near: results.filter((r) => r.status === 'near-miss').length,
    evaluated: results.reduce((a, r) => a + r.evals.length, 0),
  }), [results]);

  const selectedResult = useMemo(
    () => results.reduce((a, r) => (r.trial.key === selected ? r : a), results[0]),
    [results, selected],
  );

  const suggestions = useMemo(() => {
    const rows = [];
    results.forEach((r) => {
      r.evals.forEach((c) => {
        if (!c.passed && c.mod !== 'fixed') {
          rows.push({ key: `${r.trial.key}-${c.label}`, trial: r.trial.name, criterion: c.label, kind: c.kind, note: MOD_NOTE[c.mod] });
        }
      });
    });
    return rows;
  }, [results]);

  return (
    <PageShell
      kicker="Trial eligibility"
      title="Clinical Trial Matcher"
      doctorLead="Twelve phase-3 designs as explicit inclusion/exclusion predicates over six clinical profiles. Verdicts are classified by WHICH criteria fail rather than how many: a profile blocked only by modifiable criteria is a near-miss with a worklist, while one failing a disease-defining criterion is not eligible however many other boxes it ticks. Output is the ranked list, the per-criterion audit, and the modifiable-barrier worklist."
      patientLead="Research studies need very specific kinds of volunteers. This page checks a patient's details against the rules of twelve important studies and shows which studies they could join, which they are close to joining, and what would need to change."
      guidance="Criteria here are teaching transcriptions of published designs, not protocol documents — and a match answers 'can they be randomised', never 'will they benefit'."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">12 phase-3 designs</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">criterion audit</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">modifiable barriers</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Eligible trials"
          value={counts.eligible}
          ci={`of ${TRIALS.length} screened`}
          doctorNote={`${counts.evaluated} criteria evaluated`}
          patientNote="Studies this patient could join today"
          tone={counts.eligible > 0 ? 'ok' : 'warn'}
        />
        <StatCard
          label="Near-misses"
          value={counts.near}
          ci="one unmet inclusion, no exclusion hit"
          doctorNote="the referral conversation usually starts here"
          patientNote="Studies they are one step away from"
          tone="info"
        />
        <StatCard
          label="Best match"
          value={results[0].trial.name}
          ci={results[0].status}
          doctorNote={`${results[0].inclMet}/${results[0].inclTotal} inclusions · ${results[0].exclFail.length} exclusion hit(s)`}
          patientNote="The closest study"
          tone={results[0].status === 'eligible' ? 'ok' : results[0].status === 'near-miss' ? 'info' : 'warn'}
        />
        <StatCard
          label="Modifiable barriers"
          value={suggestions.length}
          ci="criteria that optimisation can move"
          doctorNote="washout, glycaemia, treated brain metastases, ECOG"
          patientNote="Things that could still be fixed"
          tone={suggestions.length > 0 ? 'info' : 'ok'}
        />
      </Grid>

      <SectionCard
        title="Patient profile — load a preset or edit directly"
        subtitle="Every field below is a criterion input somewhere in the trial set"
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          {PRESETS.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => { setProfile(x.p); }}
              className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2 text-left text-[11px] text-slate-300 transition hover:border-cyan-400/50"
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[11px] text-slate-400">Diagnosis
            <select value={profile.dx} onChange={(e) => set('dx', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200">
              <option value="nsclc-met">Metastatic non-squamous NSCLC</option>
              <option value="nsclc-resected">Resected early NSCLC</option>
              <option value="breast-met">Metastatic breast cancer</option>
              <option value="breast-early">Early breast cancer</option>
              <option value="ckd">Chronic kidney disease</option>
              <option value="hf">Heart failure</option>
              <option value="ad-early">Early Alzheimer disease</option>
              <option value="obesity-cvd">Obesity with CVD</option>
            </select>
          </label>
          <label className="block text-[11px] text-slate-400">Age {profile.age} y
            <input type="range" min="18" max="95" value={profile.age} onChange={(e) => set('age', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">ECOG {profile.ecog}
            <input type="range" min="0" max="4" value={profile.ecog} onChange={(e) => set('ecog', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Prior systemic lines {profile.priorLines}
            <input type="range" min="0" max="4" value={profile.priorLines} onChange={(e) => set('priorLines', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">eGFR {profile.egfr}
            <input type="range" min="10" max="120" value={profile.egfr} onChange={(e) => set('egfr', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">UACR {profile.uacr} mg/g
            <input type="range" min="0" max="6000" step="10" value={profile.uacr} onChange={(e) => set('uacr', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">LVEF {profile.lvef} %
            <input type="range" min="15" max="70" value={profile.lvef} onChange={(e) => set('lvef', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">HbA1c {f1(profile.hba1c)} %
            <input type="range" min="4.5" max="12" step="0.1" value={profile.hba1c} onChange={(e) => set('hba1c', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">BMI {f1(profile.bmi)}
            <input type="range" min="16" max="50" step="0.5" value={profile.bmi} onChange={(e) => set('bmi', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">LDL-C {f1(profile.ldl)} mmol/L
            <input type="range" min="1" max="7" step="0.1" value={profile.ldl} onChange={(e) => set('ldl', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">TMB {profile.tmb} mut/Mb
            <input type="range" min="0" max="60" value={profile.tmb} onChange={(e) => set('tmb', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">PD-L1 CPS {profile.pdl1}
            <input type="range" min="0" max="200" value={profile.pdl1} onChange={(e) => set('pdl1', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="text-[11px] text-slate-400">HER2 (breast)
            <select value={profile.her2} onChange={(e) => set('her2', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200">
              <option value="0">IHC 0</option>
              <option value="1+">IHC 1+ (HER2-low)</option>
              <option value="2+/ISH-">IHC 2+ / ISH− (HER2-low)</option>
              <option value="3+">IHC 3+ (HER2-positive)</option>
            </select>
          </label>
          <label className="block text-[11px] text-slate-400">CDR global {f1(profile.cdr)}
            <input type="range" min="0" max="3" step="0.5" value={profile.cdr} onChange={(e) => set('cdr', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">MMSE {profile.mmse}
            <input type="range" min="0" max="30" value={profile.mmse} onChange={(e) => set('mmse', Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">NT-proBNP {profile.ntprobnp} pg/mL
            <input type="range" min="0" max="12000" step="100" value={profile.ntprobnp} onChange={(e) => set('ntprobnp', Number(e.target.value))} className="mt-1 w-full" />
          </label>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ['egfrMut', 'EGFR sensitising mutation'],
            ['alk', 'ALK rearrangement'],
            ['gbrca', 'Germline BRCA1/2'],
            ['msiH', 'MSI-H / dMMR'],
            ['cvd', 'Established CVD'],
            ['diabetes', 'Type 2 diabetes'],
            ['t1d', 'Type 1 diabetes'],
            ['autoimmune', 'Active autoimmune disease'],
            ['priorIci', 'Prior checkpoint inhibitor'],
            ['brainMets', 'Brain metastases'],
            ['brainTreated', 'Brain mets treated'],
            ['onAnticoag', 'Therapeutic anticoagulation'],
            ['statinIntolerant', 'Statin intolerance'],
            ['amyloidPos', 'Amyloid positivity'],
            ['resected', 'Complete resection done'],
            ['hfSymptoms', 'NYHA II–IV symptoms'],
            ['hfWorsening', 'HF worsening < 6 mo'],
            ['dialysis', 'Dialysis / transplant'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => set(key, !profile[key])}
              className={`rounded-lg border px-2 py-1.5 text-left text-[10px] transition ${profile[key] ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-500'}`}
            >
              {label}: {profile[key] ? 'yes' : 'no'}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Ranked matches — eligibility is a predicate, not a vibe"
        subtitle="Click a row to open its full criterion audit"
      >
        <DataTable
          columns={[
            { key: 'name', label: 'Trial' },
            { key: 'int', label: 'Intervention' },
            { key: 'phase', label: 'Phase', align: 'right' },
            { key: 'incl', label: 'Inclusions met', align: 'right' },
            { key: 'excl', label: 'Exclusion hits', align: 'right' },
            { key: 'status', label: 'Verdict' },
            { key: 'blocker', label: 'What blocks it' },
          ]}
          rows={results.map((r) => ({
            key: r.trial.key,
            name: r.trial.name,
            int: r.trial.intervention,
            phase: r.trial.phase,
            incl: `${r.inclMet}/${r.inclTotal}`,
            excl: r.exclFail.length,
            status: r.status === 'eligible' ? 'ELIGIBLE' : r.status === 'near-miss' ? 'NEAR-MISS' : 'NOT ELIGIBLE',
            blocker: r.status === 'eligible'
              ? '—'
              : r.fixedBlock.length
                ? `fixed: ${r.fixedBlock[0].label}${r.fixedBlock.length > 1 ? ` +${r.fixedBlock.length - 1}` : ''}`
                : `modifiable: ${r.openBlock.map((c) => c.label).join('; ')}`,
          }))}
        />
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          "NEAR-MISS" is reserved for profiles blocked only by criteria the team can move — an untreated brain metastasis that
          can be irradiated, an ECOG of 2 that can be optimised, a lipid value that can be re-checked. A profile that fails a
          disease-defining or protocol-fixed criterion is reported as NOT ELIGIBLE however many other criteria it satisfies,
          because counting failures instead of classifying them is what produces false hope in a screening list.
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {results.slice(0, 8).map((r) => (
            <button
              key={r.trial.key}
              type="button"
              onClick={() => setSelected(r.trial.key)}
              className={`rounded-lg border p-2 text-left transition ${selected === r.trial.key ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
            >
              <div className="text-[11px] text-slate-200">{r.trial.name}</div>
              <div className="mt-0.5 text-[10px] text-slate-500">{r.trial.status}</div>
              <Bar value={r.inclMet / Math.max(r.inclTotal, 1)} tone={r.status === 'eligible' ? 'ok' : r.status === 'near-miss' ? 'info' : 'warn'} label={`${r.inclMet}/${r.inclTotal} inclusions`} />
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title={`Criterion audit — ${selectedResult.trial.name}`}
        subtitle={`${selectedResult.trial.intervention} · primary endpoint: ${selectedResult.trial.endpoint} · N = ${selectedResult.trial.n.toLocaleString()} · ${selectedResult.trial.status}`}
        right={<StatusBadge level={selectedResult.status === 'eligible' ? 'ok' : selectedResult.status === 'near-miss' ? 'warn' : 'crit'} doctor={selectedResult.status === 'eligible' ? 'ELIGIBLE' : selectedResult.status === 'near-miss' ? 'NEAR-MISS' : 'NOT ELIGIBLE'} patient={selectedResult.status === 'eligible' ? 'Could join' : selectedResult.status === 'near-miss' ? 'Could join after a step' : 'Cannot join'} />}
      >
        <div className={`mb-3 rounded-lg border p-3 text-[11px] leading-relaxed ${selectedResult.status === 'eligible' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100' : selectedResult.status === 'near-miss' ? 'border-amber-500/40 bg-amber-500/10 text-amber-100' : 'border-rose-500/40 bg-rose-500/10 text-rose-100'}`}>
          <span className="font-medium">
            {selectedResult.status === 'eligible' ? 'Eligible — ' : selectedResult.status === 'near-miss' ? 'Potentially eligible after action — ' : 'Not eligible — '}
          </span>
          {selectedResult.reason}
        </div>
        <DataTable
          columns={[
            { key: 'kind', label: 'Type' },
            { key: 'label', label: 'Criterion' },
            { key: 'result', label: 'Result for this profile' },
            { key: 'mod', label: 'Modifiability' },
          ]}
          rows={selectedResult.evals.map((c, i) => ({
            key: `${selectedResult.trial.key}-${i}`,
            kind: c.kind === 'incl' ? 'Inclusion' : 'Exclusion',
            label: c.label,
            result: c.passed ? (c.kind === 'incl' ? 'MET' : 'absent — OK') : c.kind === 'incl' ? 'NOT MET' : 'PRESENT — blocks enrolment',
            mod: MOD_NOTE[c.mod],
          }))}
        />
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Exclusion criteria are evaluated as "the disqualifying feature must be absent", so a passed exclusion row means the
          patient does not have the feature. This inversion is where most hand-checked eligibility errors live, which is why the
          audit prints both the feature state and the verdict.
        </p>
      </SectionCard>

      <SectionCard
        title="Modifiable barriers — the referral worklist"
        subtitle="Only criteria the team can actually move appear here; protocol-fixed exclusions are deliberately absent"
      >
        {suggestions.length === 0 ? (
          <p className="text-[11px] text-slate-500">No modifiable barriers: every failing criterion for this profile is protocol-fixed, so the conversation is about a different trial, not about optimisation.</p>
        ) : (
          <DataTable
            columns={[
              { key: 'trial', label: 'Trial' },
              { key: 'criterion', label: 'Failing criterion' },
              { key: 'kind', label: 'Type' },
              { key: 'note', label: 'What could change it' },
            ]}
            rows={suggestions}
          />
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          The highest-yield modifiable barriers in routine practice are washout intervals, glycaemic and blood-pressure control
          to protocol thresholds, treating and re-imaging brain metastases, ordering the assay a criterion depends on, and
          performance-status optimisation (nutrition, symptom control, treating anaemia). Age bands and protocol-mandated
          autoimmune exclusions are not on this list because no amount of optimisation moves them — saying so plainly is part of
          the service.
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          A criterion is only classed as modifiable when changing it is itself good care. A BMI threshold is deliberately
          treated as protocol-fixed here: gaining weight to reach BMI 27 is not a clinical intervention, and a matcher that
          listed it as an action item would be optimising the enrolment metric rather than the patient. The same rule removes
          "stop the anticoagulant to enter CLARITY-AD" from any worklist — that decision belongs to whoever owns the stroke
          risk, not to the trial.
        </p>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="What this engine deliberately does not do"
          subtitle="Limits of a predicate-level matcher"
        >
          <DataTable
            columns={[
              { key: 'limit', label: 'Limitation' },
              { key: 'consequence', label: 'Consequence' },
            ]}
            rows={[
              { key: 'simpl', limit: 'Criteria are teaching transcriptions', consequence: 'Real protocols add laboratory ranges, washout specifics, contraception and compliance clauses; verify against the registered protocol before referral' },
              { key: 'benefit', limit: 'Eligibility ≠ benefit', consequence: 'A match answers randomisability; subgroup effect sizes and the patient\'s own utility function are separate conversations' },
              { key: 'external', limit: 'Trial populations are selected', consequence: 'Median ages 10–15 years below real-world cohorts and multi-morbidity excluded; effect sizes do not transfer unchanged' },
              { key: 'dynamic', limit: 'Static snapshot', consequence: 'Eligibility changes with each cycle of labs and imaging; re-run the matcher at every screen window' },
              { key: 'access', limit: 'No site or slot awareness', consequence: 'A perfect match with no open site within travel distance is not an option; feasibility is the second half of referral' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
