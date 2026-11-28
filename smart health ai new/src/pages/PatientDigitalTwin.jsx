import { useMemo, useState } from 'react';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';
import { PageShell, SectionCard, StatCard, Grid, Bar, StatusBadge } from '../components/ux/UxKit.jsx';

/**
 * Patient Digital Twin — virtual organ simulator for in-silico drug trials.
 *
 * One-compartment PK with organ-scaled clearance:
 *   k = CL / V,  CL = CL_normal × (organFunction / 100)^0.75   (clearance falls
 *   sub-linearly with organ function, the usual allometric approximation)
 *   C(t) = (dose / V) · e^(−k·t),  Cmax = dose / V,  AUC = dose / CL
 * Effect is an Emax curve on the chosen biomarker:
 *   E = E0 − (Emax · C) / (EC50 + C)
 * The twin is a synthetic physiological model: it lets a team compare dose
 * options BEFORE touching a patient, and it says so everywhere.
 */

const ORGANS = {
  cardiac: {
    label: 'Cardiac (LV contractility)',
    functionLabel: 'Ejection fraction %',
    fn: 38,
    biomarker: 'Systolic BP',
    unit: 'mmHg',
    E0: 148,
    Emax: 42,
    EC50: 2.4,
    direction: 'lower',
    drug: 'Sacubitril/valsartan (ARNI)',
    toxic: 9.0,
    plainOrgan: 'heart',
  },
  renal: {
    label: 'Renal (tubular clearance)',
    functionLabel: 'eGFR mL/min/1.73m²',
    fn: 41,
    biomarker: 'Serum potassium',
    unit: 'mmol/L',
    E0: 4.4,
    Emax: 1.5,
    EC50: 3.2,
    direction: 'raise',
    drug: 'Spironolactone (MRA)',
    toxic: 8.0,
    plainOrgan: 'kidneys',
  },
  hepatic: {
    label: 'Hepatic (CYP3A4 metabolism)',
    functionLabel: 'Child-Pugh score (inverted %)',
    fn: 72,
    biomarker: 'INR',
    unit: '',
    E0: 1.1,
    Emax: 0.9,
    EC50: 2.8,
    direction: 'raise',
    drug: 'Rivaroxaban (Xa inhibitor)',
    toxic: 7.5,
    plainOrgan: 'liver',
  },
};

const HOURS = [0, 1, 2, 4, 6, 8, 12, 18, 24];

function simulate(organ, dose, fnScale) {
  const V = 42; // L, apparent volume
  const CLnormal = 6.5; // L/h at 100% organ function
  const fn = Math.max(5, Math.min(100, organ.fn * fnScale));
  const CL = CLnormal * Math.pow(fn / 100, 0.75);
  const k = CL / V;
  const Cmax = dose / V;
  const AUC = dose / CL;
  const curve = HOURS.map((t) => ({ t, C: Cmax * Math.exp(-k * t) }));
  const effectAt = (C) =>
    organ.direction === 'lower'
      ? organ.E0 - (organ.Emax * C) / (organ.EC50 + C)
      : organ.E0 + (organ.Emax * C) / (organ.EC50 + C);
  return { fn, CL, k, Cmax, AUC, curve, effectAt, halfLife: Math.LN2 / k };
}

export default function PatientDigitalTwin() {
  const [organKey, setOrganKey] = useState('cardiac');
  const [dose, setDose] = useState(50);
  const [fnScale, setFnScale] = useState(1);

  const organ = ORGANS[organKey];
  const sim = useMemo(() => simulate(organ, dose, fnScale), [organ, dose, fnScale]);

  const peakEffect = sim.effectAt(sim.Cmax);
  const margin = organ.toxic / sim.Cmax;
  const level = margin < 1.2 ? 'crit' : margin < 2 ? 'warn' : 'ok';
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'patient-digital-twin',
      reportType: 'synthetic-pkpd-twin-review',
      sourceReferences: ['synthetic-twin:one-compartment-pkpd'],
      findings: [{ type: 'virtual-scenario', organ: organ.label, doseMg: dose, functionPercent: sim.fn, cmax: sim.Cmax, auc: sim.AUC }],
      warnings: ['Synthetic physiology only; no patient-specific fitted parameters.'],
      limitations: ['Not validated for prescribing.', 'Real dosing requires therapeutic monitoring and a licensed prescriber.'],
      uncertainty: { model: 'one-compartment teaching model', calibrated: false },
      metrics: { cmaxMgPerL: sim.Cmax, aucMgHL: sim.AUC, halfLifeHours: sim.halfLife },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="In-silico medicine"
      title="Patient Digital Twin — virtual organ drug simulator"
      doctorLead={`One-compartment PK/PD twin: CL = CLₙ·(fn/100)^0.75 = ${sim.CL.toFixed(2)} L/h, t½ = ${sim.halfLife.toFixed(1)} h, Cmax = ${sim.Cmax.toFixed(2)} mg/L, AUC₀–∞ = ${sim.AUC.toFixed(1)} mg·h/L. Emax effect on ${organ.biomarker}: ${peakEffect.toFixed(1)} ${organ.unit}. Toxic threshold margin ×${margin.toFixed(1)}.`}
      patientLead={`This is a computer copy of a demo patient's ${organ.plainOrgan}. We test the medicine on the copy first and watch what would happen over 24 hours — before anyone takes a real pill.`}
      guidance="Nothing here changes your treatment. It shows your team how they compare dose options safely."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={organKey}
            onChange={(e) => setOrganKey(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-slate-200"
            aria-label="Organ system"
          >
            {Object.entries(ORGANS).map(([key, o]) => (
              <option key={key} value={key}>{o.label}</option>
            ))}
          </select>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('json')}>Export JSON</button>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('md')}>Export Markdown</button>
        </div>
      }
    >
      <SectionCard title="Twin controls" subtitle="Drag to re-run the virtual trial instantly.">
        <div className="grid gap-6 md:grid-cols-3">
          <label className="space-y-2 text-xs text-slate-300">
            <span className="flex justify-between">
              <span>Dose of {organ.drug}</span>
              <span className="text-cyan-300">{dose} mg</span>
            </span>
            <input type="range" min={10} max={200} step={5} value={dose} onChange={(e) => setDose(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>
          <label className="space-y-2 text-xs text-slate-300">
            <span className="flex justify-between">
              <span>{organ.functionLabel} (twin state)</span>
              <span className="text-purple-300">{Math.round(organ.fn * fnScale)}</span>
            </span>
            <input type="range" min={0.3} max={1.6} step={0.05} value={fnScale} onChange={(e) => setFnScale(Number(e.target.value))} className="w-full accent-purple-400" />
          </label>
          <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-3 text-xs text-slate-400">
            Simulated {organ.drug} on a virtual {organ.plainOrgan} with function {Math.round(organ.fn * fnScale)}%.
            The twin re-solves PK/PD on every drag — no patient data is used.
          </div>
        </div>
      </SectionCard>

      <Grid cols={4}>
        <StatCard label="Cmax (peak level)" value={sim.Cmax.toFixed(2)} unit="mg/L" tone={level} ci={`toxic threshold ${organ.toxic} mg/L`} patientNote="How strong the medicine gets at its peak in the virtual body." />
        <StatCard label="Exposure AUC" value={sim.AUC.toFixed(0)} unit="mg·h/L" tone="info" ci="dose / CL" patientNote="The total amount of medicine the virtual body sees over time." />
        <StatCard label="Half-life t½" value={sim.halfLife.toFixed(1)} unit="h" tone="info" ci="ln2 / k, k = CL/V" patientNote="How long it takes the level to fall by half." />
        <StatCard
          label={`Predicted ${organ.biomarker}`}
          value={peakEffect.toFixed(1)}
          unit={organ.unit}
          tone={level}
          ci={`from ${organ.E0} ${organ.unit} at Cmax`}
          patientNote={`What we expect the ${organ.biomarker.toLowerCase()} to do at the peak.`}
        />
      </Grid>

      <SectionCard
        title="24-hour virtual trial"
        subtitle="Drug level curve (bars) with the safety threshold marked. Green zone = below toxic level."
        right={<StatusBadge level={level} doctor={`margin ×${margin.toFixed(1)}`} patient={level === 'ok' ? 'Green — safe margin' : level === 'warn' ? 'Yellow — close to limit' : 'Red — over limit'} />}
      >
        <div className="flex h-40 items-end gap-2">
          {sim.curve.map(({ t, C }) => {
            const h = Math.min(1, C / organ.toxic);
            const over = C > organ.toxic * 0.8;
            return (
              <div key={t} className="flex flex-1 flex-col items-center gap-1">
                <div className="relative flex w-full flex-1 items-end rounded bg-slate-700/40">
                  <div
                    className={`w-full rounded ${over ? 'bg-rose-400/80' : 'bg-cyan-400/70'}`}
                    style={{ height: `${Math.max(3, h * 100)}%` }}
                    title={`t=${t}h, C=${C.toFixed(2)} mg/L`}
                  />
                </div>
                <span className="text-[10px] text-slate-500">{t}h</span>
              </div>
            );
          })}
        </div>
        <Bar label="Safety margin (toxic / Cmax, capped at 4×)" value={Math.min(1, margin / 4)} tone={level} />
        <p className="text-[11px] leading-relaxed text-slate-500">
          The twin is a teaching and planning aid built on synthetic physiology. Real dosing decisions require
          therapeutic drug monitoring, validated population-PK models and a licensed prescriber.
        </p>
      </SectionCard>
    </PageShell>
  );
}
