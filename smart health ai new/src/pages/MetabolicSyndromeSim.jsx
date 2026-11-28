/**
 * MetabolicSyndromeSim (`/metabolic-sim`) — three diagnostic criteria sets
 * scored side by side, insulin-resistance indices, NAFLD fibrosis screening,
 * a Diabetes-Prevention-Program-anchored progression model, and an
 * energy-balance weight trajectory with intervention effect sizes converted
 * into absolute risk and NNT against a user-supplied baseline risk.
 *
 * Clinical honesty notes baked into the page:
 *  - Waist cut-offs are ethnicity-specific; the page uses Europid and South
 *    Asian sets and says which one it applied.
 *  - HOMA-IR is a surrogate validated against clamps in non-diabetic,
 *    insulin-naive people; it becomes meaningless once exogenous insulin or
 *    late beta-cell failure enters, and the page refuses to interpret it then.
 *  - FIB-4 and the NAFLD fibrosis score are screening tools with published
 *    cut-offs in NAFLD cohorts, not fibrosis diagnoses.
 *  - The weight model is first-order energy balance with an adherence decay;
 *    it deliberately ignores adaptive thermogenesis and states the direction
 *    of that error (it over-predicts loss).
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);

const KCAL_PER_KG_FAT = 7700;

/* ------------------------------------------------------------- indices */

function irIndices(insulin, fpgMmol) {
  const fpgMg = fpgMmol * 18.0182;
  const homaIr = (insulin * fpgMmol) / 22.5;
  const quicki = 1 / (Math.log10(Math.max(insulin, 0.1)) + Math.log10(Math.max(fpgMg, 1)));
  const homaB = fpgMmol > 3.5 ? (20 * insulin) / (fpgMmol - 3.5) : 0;
  return { homaIr, quicki, homaB };
}

function fib4(age, ast, alt, platelets) {
  return alt > 0 && platelets > 0 ? (age * ast) / (platelets * Math.sqrt(alt)) : 0;
}

function nafldFibrosisScore(p) {
  const ifg = p.fpg >= 5.6 || p.hba1c >= 6.5 || p.diabetes ? 1 : 0;
  const ratio = p.alt > 0 ? p.ast / p.alt : 0;
  return -1.675 + 0.037 * p.age + 0.094 * p.bmi + 1.13 * ifg + 0.99 * ratio - 0.013 * p.platelets - 0.66 * p.albumin;
}

/** First-order energy balance with exponentially decaying adherence. */
function weightTrajectory(startKg, deficitKcal, halfLifeWeeks, weeks) {
  const decay = Math.log(2) / Math.max(halfLifeWeeks, 1);
  return Array.from({ length: weeks + 1 }, (_, w) => {
    const adherence = Math.exp(-decay * w);
    const cumulativeKcal = deficitKcal * 7 * ((1 - Math.exp(-decay * w)) / decay);
    return { week: w, adherence, kg: startKg - cumulativeKcal / KCAL_PER_KG_FAT };
  });
}

/* ------------------------------------------------------------- component */

export default function MetabolicSyndromeSim() {
  const { isDoctor } = useRole();
  const [sex, setSex] = useState('male');
  const [ethnicity, setEthnicity] = useState('europid');
  const [age, setAge] = useState(52);
  const [height, setHeight] = useState(176);
  const [weight, setWeight] = useState(94);
  const [waist, setWaist] = useState(106);
  const [sbp, setSbp] = useState(138);
  const [dbp, setDbp] = useState(86);
  const [bpTreated, setBpTreated] = useState(false);
  const [tg, setTg] = useState(2.3);
  const [hdl, setHdl] = useState(0.95);
  const [fpg, setFpg] = useState(6.1);
  const [hba1c, setHba1c] = useState(6.0);
  const [insulin, setInsulin] = useState(16);
  const [onInsulin, setOnInsulin] = useState(false);
  const [diabetes, setDiabetes] = useState(false);
  const [ast, setAst] = useState(38);
  const [alt, setAlt] = useState(52);
  const [platelets, setPlatelets] = useState(240);
  const albumin = 4.2; // g/dL — the NFS coefficient 0.66 is calibrated on g/dL, not g/L
  const [deficit, setDeficit] = useState(500);
  const [halfLife, setHalfLife] = useState(20);
  const [baselineRisk, setBaselineRisk] = useState(12);

  const bmi = weight / ((height / 100) ** 2);

  const criteria = useMemo(() => {
    const waistCut = ethnicity === 'south-asian' ? (sex === 'male' ? 90 : 80) : sex === 'male' ? 102 : 88;
    const idfWaist = ethnicity === 'south-asian' ? (sex === 'male' ? 90 : 80) : sex === 'male' ? 94 : 80;
    const hdlCut = sex === 'male' ? 1.0 : 1.3;
    const idfHdl = sex === 'male' ? 1.03 : 1.29;
    const atp = [
      { key: 'waist', label: `Waist ≥ ${waistCut} cm`, met: waist >= waistCut },
      { key: 'tg', label: 'TG ≥ 1.7 mmol/L (or treated)', met: tg >= 1.7 },
      { key: 'hdl', label: `HDL < ${f2(hdlCut)} mmol/L (or treated)`, met: hdl < hdlCut },
      { key: 'bp', label: 'BP ≥ 130/85 or antihypertensive treatment', met: sbp >= 130 || dbp >= 85 || bpTreated },
      { key: 'fpg', label: 'FPG ≥ 5.6 mmol/L', met: fpg >= 5.6 },
    ];
    const idfExtras = [
      { key: 'tg', label: 'TG ≥ 1.7 mmol/L or treatment', met: tg >= 1.7 },
      { key: 'hdl', label: `HDL < ${f2(idfHdl)} or treatment`, met: hdl < idfHdl },
      { key: 'bp', label: 'BP ≥ 130/85 or treatment', met: sbp >= 130 || dbp >= 85 || bpTreated },
      { key: 'fpg', label: 'FPG ≥ 5.6 or type 2 diabetes', met: fpg >= 5.6 || diabetes },
    ];
    const atpCount = atp.filter((x) => x.met).length;
    const idfCount = idfExtras.filter((x) => x.met).length;
    return {
      waistCut, idfWaist, atp, idfExtras, atpCount, idfCount,
      atpMet: atpCount >= 3,
      idfMet: waist >= idfWaist && idfCount >= 2,
      whoProxy: (insulin * fpg) / 22.5 >= 2.5 && [sbp >= 140 || dbp >= 90, tg >= 1.7, hdl < (sex === 'male' ? 0.9 : 1.0), bmi > 30].filter(Boolean).length >= 2,
    };
  }, [ethnicity, sex, waist, tg, hdl, sbp, dbp, bpTreated, fpg, diabetes, insulin, bmi]);

  const ir = useMemo(() => irIndices(insulin, fpg), [insulin, fpg]);
  const irValid = !onInsulin && !diabetes;

  const liver = useMemo(() => {
    const f = fib4(age, ast, alt, platelets);
    const nfs = nafldFibrosisScore({ age, bmi, fpg, hba1c, diabetes, ast, alt, platelets, albumin });
    const fib4High = age >= 65 ? 2.0 : 1.3;
    return {
      f, nfs,
      fBand: f > 2.67 ? 'High — advanced fibrosis likely' : f > fib4High ? 'Intermediate — elastography needed' : 'Low — advanced fibrosis unlikely',
      nBand: nfs > 0.12 ? 'High — advanced fibrosis likely' : nfs < -1.455 ? 'Low — advanced fibrosis unlikely' : 'Intermediate — elastography needed',
    };
  }, [age, ast, alt, platelets, bmi, fpg, hba1c, diabetes, albumin]);

  const trajectory = useMemo(() => weightTrajectory(weight, deficit, halfLife, 52), [weight, deficit, halfLife]);
  const w52 = trajectory[52];
  const lossPct = weight > 0 ? ((weight - w52.kg) / weight) * 100 : 0;

  const metabolicPayoff = useMemo(() => {
    const band = lossPct >= 10 ? '≥ 10 %' : lossPct >= 7 ? '7–10 %' : lossPct >= 5 ? '5–7 %' : lossPct >= 3 ? '3–5 %' : '< 3 %';
    const nash = lossPct >= 10 ? 90 : lossPct >= 7 ? 64 : lossPct >= 5 ? 40 : 10;
    const fibReg = lossPct >= 10 ? 45 : lossPct >= 7 ? 26 : lossPct >= 5 ? 15 : 5;
    const hba1cDrop = lossPct >= 10 ? 0.9 : lossPct >= 7 ? 0.6 : lossPct >= 5 ? 0.4 : lossPct >= 3 ? 0.2 : 0.1;
    const sbpDrop = lossPct * 0.7;
    return { band, nash, fibReg, hba1cDrop, sbpDrop };
  }, [lossPct]);

  const interventions = useMemo(() => {
    const rows = [
      { key: 'lifestyle', name: 'Intensive lifestyle (DPP arm)', rel: 58, horizon: '3 y diabetes incidence', source: 'DPP 2002: 4.8 vs 11.0 per 100 person-years' },
      { key: 'metformin', name: 'Metformin 850 mg bd (DPP arm)', rel: 31, horizon: '3 y diabetes incidence', source: 'DPP 2002: 7.8 vs 11.0 per 100 person-years' },
      { key: 'statin', name: 'LDL-C −1.0 mmol/L (statin)', rel: 22, horizon: '5 y major vascular events', source: 'CTT 2010 meta-analysis' },
      { key: 'sbp', name: 'SBP −5 mmHg', rel: 10, horizon: '5 y MACE', source: 'BPLTTC 2021 meta-analysis' },
      { key: 'glp1', name: 'Semaglutide 2.4 mg (obesity + CVD, no diabetes)', rel: 20, horizon: '3.4 y MACE', source: 'SELECT 2023' },
      { key: 'sglt2', name: 'SGLT2 inhibitor (T2D + CVD)', rel: 14, horizon: '3.1 y MACE', source: 'EMPA-REG / CANVAS / DECLARE meta' },
    ];
    return rows.map((r) => {
      const abs = (baselineRisk * r.rel) / 100;
      return { ...r, abs, nnt: abs > 0 ? Math.ceil(100 / abs) : 0 };
    });
  }, [baselineRisk]);

  const dpp = useMemo(() => ([
    { key: 'placebo', arm: 'Placebo / standard advice', per100: 11.0, cum15: 62 },
    { key: 'met', arm: 'Metformin 850 mg bd', per100: 7.8, cum15: 57 },
    { key: 'life', arm: 'Intensive lifestyle (150 min/wk, −7 % weight)', per100: 4.8, cum15: 55 },
  ]), []);

  const tracePoints = useMemo(
    () => trajectory.filter((_, i) => i % 4 === 0).map((p) => `${(p.week / 52) * 600 + 20},${140 - ((p.kg - (weight - 14)) / 14) * 110}`).join(' '),
    [trajectory, weight],
  );

  return (
    <PageShell
      kicker="Metabolic medicine"
      title="Metabolic Syndrome Simulator"
      doctorLead="ATP-III, IDF-2009 and a WHO-surrogate scored in parallel on one set of inputs; HOMA-IR/QUICKI with explicit validity gates; FIB-4 and NAFLD fibrosis score with their published bands; DPP-anchored progression; and intervention effect sizes converted to absolute risk and NNT against a stated baseline."
      patientLead="Metabolic syndrome is the cluster of waist, blood pressure, cholesterol and sugar changes that travel together and raise heart and diabetes risk. This page checks the cluster, estimates the liver and diabetes trajectory, and shows what each treatment actually buys in absolute terms."
      guidance="Criteria sets disagree by design — IDF makes waist mandatory, ATP-III does not — so a patient can be positive on one and negative on another without either being wrong."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">3 criteria sets</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">fibrosis screening</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">weight trajectory</span>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="ATP-III criteria"
          value={`${criteria.atpCount}/5`}
          ci={criteria.atpMet ? 'syndrome present (≥ 3)' : 'syndrome absent'}
          doctorNote={`IDF-2009: ${criteria.idfMet ? 'present' : 'absent'} · WHO surrogate: ${criteria.whoProxy ? 'positive' : 'negative'}`}
          patientNote={criteria.atpMet ? 'The cluster is present' : 'The cluster is not complete'}
          tone={criteria.atpCount >= 3 ? 'warn' : 'ok'}
        />
        <StatCard
          label="HOMA-IR"
          value={irValid ? f2(ir.homaIr) : 'n/a'}
          ci={irValid ? `QUICKI ${f3(ir.quicki)}` : 'invalid on insulin / in diabetes'}
          doctorNote={irValid ? (ir.homaIr >= 2.5 ? 'insulin resistance range' : 'within usual range') : 'do not interpret — surrogate breaks down'}
          patientNote={irValid ? (ir.homaIr >= 2.5 ? 'Insulin is working harder than it should' : 'Insulin sensitivity looks usual') : 'This measure cannot be used here'}
          tone={!irValid ? 'info' : ir.homaIr >= 2.5 ? 'warn' : 'ok'}
        />
        <StatCard
          label="FIB-4"
          value={f2(liver.f)}
          ci={`NFS ${f2(liver.nfs)}`}
          doctorNote={liver.fBand}
          patientNote={liver.f < (age >= 65 ? 2.0 : 1.3) ? 'Liver scarring unlikely' : 'Liver needs a scan'}
          tone={liver.f > 2.67 ? 'crit' : liver.f > (age >= 65 ? 2.0 : 1.3) ? 'warn' : 'ok'}
        />
        <StatCard
          label="Projected 1-y weight change"
          value={f1(w52.kg - weight)}
          unit="kg"
          ci={`${f1(lossPct)} % of body weight`}
          doctorNote={`adherence half-life ${halfLife} wk · deficit ${deficit} kcal/d`}
          patientNote={lossPct >= 5 ? 'Enough loss to change the metabolism' : 'Modest loss at this adherence'}
          tone={lossPct >= 7 ? 'ok' : lossPct >= 5 ? 'info' : 'warn'}
        />
      </Grid>

      <SectionCard
        title="Inputs — one examination, one fasting panel"
        subtitle="Waist cut-offs switch with the selected ancestry set"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[11px] text-slate-400">Sex
            <select value={sex} onChange={(e) => setSex(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
          <label className="text-[11px] text-slate-400">Waist cut-off set
            <select value={ethnicity} onChange={(e) => setEthnicity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200">
              <option value="europid">Europid / North American</option>
              <option value="south-asian">South Asian, Chinese, Japanese</option>
            </select>
          </label>
          <label className="block text-[11px] text-slate-400">Age {age} y
            <input type="range" min="18" max="85" value={age} onChange={(e) => setAge(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Waist {waist} cm
            <input type="range" min="60" max="150" value={waist} onChange={(e) => setWaist(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Weight {weight} kg (BMI {f1(bmi)})
            <input type="range" min="45" max="180" value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Height {height} cm
            <input type="range" min="140" max="205" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Systolic {sbp} mmHg
            <input type="range" min="90" max="200" value={sbp} onChange={(e) => setSbp(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Diastolic {dbp} mmHg
            <input type="range" min="50" max="120" value={dbp} onChange={(e) => setDbp(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Triglycerides {f1(tg)} mmol/L
            <input type="range" min="0.4" max="8" step="0.1" value={tg} onChange={(e) => setTg(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">HDL {f2(hdl)} mmol/L
            <input type="range" min="0.5" max="2.5" step="0.05" value={hdl} onChange={(e) => setHdl(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Fasting glucose {f1(fpg)} mmol/L
            <input type="range" min="3.5" max="15" step="0.1" value={fpg} onChange={(e) => setFpg(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">HbA1c {f1(hba1c)} %
            <input type="range" min="4.5" max="12" step="0.1" value={hba1c} onChange={(e) => setHba1c(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Fasting insulin {insulin} µU/mL
            <input type="range" min="2" max="60" value={insulin} onChange={(e) => setInsulin(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">AST {ast} U/L
            <input type="range" min="10" max="200" value={ast} onChange={(e) => setAst(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">ALT {alt} U/L
            <input type="range" min="5" max="250" value={alt} onChange={(e) => setAlt(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-[11px] text-slate-400">Platelets {platelets} ×10⁹/L
            <input type="range" min="50" max="500" step="5" value={platelets} onChange={(e) => setPlatelets(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2 lg:col-span-4">
            <button type="button" onClick={() => setBpTreated((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${bpTreated ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>On antihypertensive treatment</button>
            <button type="button" onClick={() => setDiabetes((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${diabetes ? 'border-amber-400/60 bg-amber-400/10 text-amber-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>Established type 2 diabetes</button>
            <button type="button" onClick={() => setOnInsulin((v) => !v)} className={`rounded-lg border px-3 py-2 text-left text-[11px] transition ${onInsulin ? 'border-rose-400/60 bg-rose-400/10 text-rose-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>On exogenous insulin</button>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Three criteria sets, scored in parallel"
        subtitle="Disagreement between sets is expected and informative, not an error"
        right={<StatusBadge level={criteria.atpMet || criteria.idfMet ? 'warn' : 'ok'} doctor={criteria.atpMet ? 'ATP-III positive' : 'ATP-III negative'} patient={criteria.atpMet ? 'Cluster present' : 'Cluster incomplete'} />}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div>
            <div className="mb-2 text-[11px] text-slate-300">NCEP ATP-III — {criteria.atpCount}/5, positive at ≥ 3</div>
            <div className="space-y-1">
              {criteria.atp.map((c) => (
                <div key={c.key} className={`rounded border px-2 py-1 text-[11px] ${c.met ? 'border-amber-400/40 bg-amber-400/10 text-amber-100' : 'border-slate-700/50 text-slate-500'}`}>
                  {c.met ? 'MET' : '—'} · {c.label}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-[11px] text-slate-300">IDF 2009 — waist ≥ {criteria.idfWaist} cm mandatory + {criteria.idfCount}/4, positive at ≥ 2</div>
            <div className={`mb-1 rounded border px-2 py-1 text-[11px] ${waist >= criteria.idfWaist ? 'border-amber-400/40 bg-amber-400/10 text-amber-100' : 'border-rose-400/40 bg-rose-400/10 text-rose-100'}`}>
              {waist >= criteria.idfWaist ? 'MET' : 'NOT MET'} · central obesity gate (waist {waist} cm)
            </div>
            <div className="space-y-1">
              {criteria.idfExtras.map((c) => (
                <div key={c.key} className={`rounded border px-2 py-1 text-[11px] ${c.met ? 'border-amber-400/40 bg-amber-400/10 text-amber-100' : 'border-slate-700/50 text-slate-500'}`}>
                  {c.met ? 'MET' : '—'} · {c.label}
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <div className="mb-2 text-[11px] text-slate-300">WHO surrogate — insulin resistance + 2 of 4</div>
            <div className={`rounded border px-2 py-1 text-[11px] ${criteria.whoProxy ? 'border-amber-400/40 bg-amber-400/10 text-amber-100' : 'border-slate-700/50 text-slate-500'}`}>
              {criteria.whoProxy ? 'POSITIVE' : 'negative'} on the surrogate
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              The WHO definition requires a clamp or a validated insulin-resistance proxy plus two of: BP ≥ 140/90, TG ≥ 1.7,
              low HDL (&lt; 0.9 / &lt; 1.0), waist:hip &gt; 0.90 / 0.85 or BMI &gt; 30, or microalbuminuria. Waist:hip and
              albuminuria are not entered here, so this column is a deliberately labelled surrogate, not the WHO definition.
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {onInsulin || diabetes
                ? 'Insulin-based resistance indices are switched off: on exogenous insulin or with established diabetes the HOMA value describes treatment and beta-cell failure, not sensitivity.'
                : `HOMA-IR ${f2(ir.homaIr)} (≥ 2.5 taken as the resistance range here), QUICKI ${f3(ir.quicki)}, HOMA-B ${f1(ir.homaB)} %.`}
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Liver — fibrosis screening before fibrosis diagnosis"
        subtitle="FIB-4 and the NAFLD fibrosis score triage; elastography and biopsy diagnose"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            caption="Screening scores with published bands"
            columns={[
              { key: 'score', label: 'Score' },
              { key: 'value', label: 'Value', align: 'right' },
              { key: 'band', label: 'Band' },
              { key: 'next', label: 'Next step' },
            ]}
            rows={[
              { key: 'fib4', score: 'FIB-4 = (age × AST) / (platelets × √ALT)', value: f2(liver.f), band: liver.fBand, next: liver.f > 2.67 ? 'Refer: elastography ± biopsy' : liver.f > (age >= 65 ? 2.0 : 1.3) ? 'Vibration-controlled elastography' : 'Repeat in 1–3 y' },
              { key: 'nfs', score: 'NAFLD fibrosis score', value: f2(liver.nfs), band: liver.nBand, next: liver.nfs > 0.12 ? 'Refer: elastography ± biopsy' : liver.nfs < -1.455 ? 'Primary-care follow-up' : 'Elastography' },
            ]}
          />
          <div className="space-y-2">
            <Bar value={Math.min(liver.f / 3.5, 1)} tone={liver.f > 2.67 ? 'crit' : liver.f > (age >= 65 ? 2.0 : 1.3) ? 'warn' : 'ok'} label={`FIB-4 ${f2(liver.f)} (low < ${age >= 65 ? '2.0 (age ≥ 65)' : '1.3'}, high > 2.67)`} />
            <Bar value={Math.min((liver.nfs + 3) / 5, 1)} tone={liver.nfs > 0.12 ? 'crit' : liver.nfs < -1.455 ? 'ok' : 'warn'} label={`NFS ${f2(liver.nfs)} (low < −1.455, high > 0.12)`} />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Both scores were derived in biopsy-proven NAFLD cohorts; applied to a general population their positive predictive
              value falls. An AST/ALT ratio above 1 with a falling platelet count is the pattern that should override a
              "borderline" score and trigger referral, because it is the pattern of established portal hypertension.
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Serum albumin is assumed {f1(albumin * 10)} g/L ({f2(albumin)} g/dL) because the NFS coefficient 0.66 is calibrated in
              g/dL. Hypoalbuminaemia below 40 g/L shifts the score upward on its own, so a real albumin result should replace the
              assumption before the band is acted on.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Progression to type 2 diabetes — the DPP arms, still the best data we have"
        subtitle="Incidence per 100 person-years over 3 years, and 15-year cumulative incidence from DPPOS"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <DataTable
            columns={[
              { key: 'arm', label: 'Arm' },
              { key: 'per100', label: 'Per 100 person-yrs', align: 'right' },
              { key: 'cum15', label: '15-y cumulative %', align: 'right' },
              { key: 'rrr', label: 'RRR vs placebo', align: 'right' },
            ]}
            rows={dpp.map((d) => ({
              key: d.key,
              arm: d.arm,
              per100: f1(d.per100),
              cum15: `${d.cum15} %`,
              rrr: d.key === 'placebo' ? '—' : `${Math.round((1 - d.per100 / 11.0) * 100)} %`,
            }))}
          />
          <div className="space-y-2">
            {dpp.map((d) => (
              <Bar key={d.key} value={d.per100 / 12} tone={d.key === 'life' ? 'ok' : d.key === 'met' ? 'info' : 'warn'} label={`${d.arm}: ${f1(d.per100)} / 100 person-years`} />
            ))}
            <p className="text-[11px] leading-relaxed text-slate-500">
              The 15-year convergence (62 % → 57 % → 55 %) is the honest part: lifestyle delays diabetes more than it prevents it
              forever, and the legacy benefit is real but smaller than the 3-year headline. Current glycaemia here is
              FPG {f1(fpg)} mmol/L / HbA1c {f1(hba1c)} % — {fpg >= 7 || hba1c >= 6.5 ? 'already in the diabetic range, so progression modelling no longer applies.' : fpg >= 5.6 || hba1c >= 5.7 ? 'in the intermediate range where these arms were populated.' : 'below the intermediate range; the DPP hazard does not apply.'}
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Weight trajectory — energy balance with decaying adherence"
        subtitle="7700 kcal per kg of fat; adherence halves every selected number of weeks, which is the part most calculators omit"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[11px] text-slate-400">Daily energy deficit {deficit} kcal
              <input type="range" min="100" max="1000" step="25" value={deficit} onChange={(e) => setDeficit(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-[11px] text-slate-400">Adherence half-life {halfLife} weeks
              <input type="range" min="4" max="52" step="2" value={halfLife} onChange={(e) => setHalfLife(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <svg viewBox="0 0 640 160" className="w-full rounded-lg border border-slate-700/60 bg-slate-950/60">
              {[0, 1, 2, 3].map((g) => (
                <line key={g} x1="20" x2="620" y1={30 + g * 33} y2={30 + g * 33} stroke="#1e293b" strokeWidth="0.7" />
              ))}
              <polyline fill="none" stroke="#34d399" strokeWidth="2" points={tracePoints} />
              <text x="20" y="152" fill="#64748b" fontSize="9">week 0 · {f1(weight)} kg</text>
              <text x="520" y="152" fill="#64748b" fontSize="9">week 52 · {f1(w52.kg)} kg</text>
            </svg>
            <DataTable
              caption="Projected weight and adherence"
              columns={[
                { key: 'w', label: 'Week', align: 'right' },
                { key: 'adh', label: 'Adherence', align: 'right' },
                { key: 'kg', label: 'Weight (kg)', align: 'right' },
                { key: 'loss', label: 'Loss (%)', align: 'right' },
              ]}
              rows={[12, 26, 39, 52].map((w) => ({
                key: w,
                w,
                adh: `${f1(trajectory[w].adherence * 100)} %`,
                kg: f1(trajectory[w].kg),
                loss: f1(((weight - trajectory[w].kg) / weight) * 100),
              }))}
            />
          </div>
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-4 text-[11px] leading-relaxed text-slate-300">
              <div className="text-slate-500">Metabolic pay-off at {f1(lossPct)} % loss ({metabolicPayoff.band} band)</div>
              <p className="mt-2">
                Vilar-Gomez 2015 (NASH, 52-week lifestyle): NASH resolution in ≈ {metabolicPayoff.nash} % and fibrosis regression
                in ≈ {metabolicPayoff.fibReg} % at this loss band; expect HbA1c ≈ −{f1(metabolicPayoff.hba1cDrop)} % and
                SBP ≈ −{f1(metabolicPayoff.sbpDrop)} mmHg from the weight change alone.
              </p>
              <p className="mt-2 text-slate-500">
                The model is first-order: it ignores adaptive thermogenesis (resting expenditure falls ≈ 10–15 % below predicted
                during deficit), body-composition loss of lean mass, and water shifts. All of those make the true curve flatter
                than this one, so read it as an upper bound on loss, not a forecast.
              </p>
            </div>
            <label className="block text-[11px] text-slate-400">Baseline 10-year MACE risk for the effect-size table: {baselineRisk} %
              <input type="range" min="2" max="40" step="1" value={baselineRisk} onChange={(e) => setBaselineRisk(Number(e.target.value))} className="mt-1 w-full" />
            </label>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="What each intervention buys — relative effect converted to absolute"
        subtitle="A 20 % relative reduction is a different medicine at 5 % baseline risk than at 30 %"
      >
        <DataTable
          columns={[
            { key: 'name', label: 'Intervention' },
            { key: 'source', label: 'Evidence anchor' },
            { key: 'rel', label: 'Relative reduction', align: 'right' },
            { key: 'abs', label: `Absolute over horizon at ${baselineRisk} % baseline`, align: 'right' },
            { key: 'nnt', label: 'NNT', align: 'right' },
          ]}
          rows={interventions.map((x) => ({
            key: x.key,
            name: x.name,
            source: x.source,
            rel: `${x.rel} %`,
            abs: `${f1(x.abs)} percentage points`,
            nnt: x.nnt,
          }))}
        />
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          Horizons differ between rows (3 y, 5 y, 3.4 y) and the baseline risk is a single user-supplied number, so the absolute
          column compares direction and order of magnitude, not head-to-head efficacy. That caveat is the entire point of showing
          it: relative risks are what trials report and what advertising repeats, absolute risks are what a patient can weigh.
        </p>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Validity gates and known failure modes"
          subtitle="Where each number on this page stops meaning what it appears to mean"
        >
          <DataTable
            columns={[
              { key: 'item', label: 'Item' },
              { key: 'failure', label: 'Failure mode' },
            ]}
            rows={[
              { key: 'homa', item: 'HOMA-IR / QUICKI', failure: 'Validated against clamps in insulin-naive, non-diabetic people; meaningless on exogenous insulin and late in beta-cell failure — the page disables it there' },
              { key: 'waist', item: 'Waist cut-offs', failure: 'Ethnicity-specific; the Europid set over-calls risk in some populations and under-calls it in South Asian cohorts, hence the switchable set' },
              { key: 'fib4', item: 'FIB-4 / NFS', failure: 'Derived in biopsy-proven NAFLD; age-adjusted FIB-4 threshold above 65; acute transaminitis from any cause invalidates both' },
              { key: 'dpp', item: 'DPP hazard', failure: 'Enrolled US adults with IGT by 1997 OGTT criteria; applying it to HbA1c-defined intermediate glycaemia shifts the baseline hazard' },
              { key: 'energy', item: 'Energy-balance model', failure: 'Ignores adaptive thermogenesis and lean-mass loss; over-predicts loss, increasingly so with longer and deeper deficits' },
              { key: 'nnt', item: 'Absolute-risk column', failure: 'Mixed horizons and a single baseline input; ordering information only' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
