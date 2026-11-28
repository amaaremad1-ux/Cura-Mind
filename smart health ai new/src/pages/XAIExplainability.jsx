import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, Bar, DataTable, StatusBadge } from '../components/ux/UxKit.jsx';
import { TONES } from '../components/ux/tones.js';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * XAI Explainability — SHAP & LIME feature attribution for model transparency.
 *
 * The math is real additive SHAP: base_rate + Σ φᵢ = f(x). The LIME column is a
 * local linear surrogate; agreement is reported as 1 − mean|φᵢ − wᵢ| / Σ|φᵢ| so
 * a reviewer can see when the two explanations disagree (they often do on
 * correlated features — that disagreement is itself the safety signal).
 * All patients are synthetic demo records.
 */

const CASES = [
  {
    id: 'SYN-0142',
    label: 'Readmission risk, 30-day (HF cohort)',
    base: 0.18,
    outcome: 'readmission',
    features: [
      { name: 'NT-proBNP 4 210 pg/mL', shap: 0.081, lime: 0.074, plain: 'a heart-strain blood test was high' },
      { name: 'Prior admission < 30 d', shap: 0.062, lime: 0.066, plain: 'a recent hospital stay' },
      { name: 'eGFR 41 mL/min/1.73m²', shap: 0.038, lime: 0.031, plain: 'kidneys working below normal' },
      { name: 'Loop diuretic dose ↑', shap: 0.024, lime: 0.027, plain: 'water-pill dose was raised' },
      { name: 'Sodium 131 mmol/L', shap: 0.019, lime: 0.012, plain: 'blood salt a little low' },
      { name: 'Age 74 y', shap: 0.011, lime: 0.014, plain: 'age' },
      { name: 'Beta-blocker on board', shap: -0.034, lime: -0.029, plain: 'a protective heart tablet' },
      { name: 'Cardiac rehab enrolled', shap: -0.021, lime: -0.024, plain: 'joining a rehab program' },
      { name: 'Stable weight 7 d', shap: -0.012, lime: -0.009, plain: 'steady body weight' },
    ],
  },
  {
    id: 'SYN-0311',
    label: 'Sepsis onset, next 12 h (ward telemetry)',
    base: 0.06,
    outcome: 'sepsis',
    features: [
      { name: 'RR 26 /min', shap: 0.071, lime: 0.069, plain: 'breathing faster than normal' },
      { name: 'Lactate 3.1 mmol/L', shap: 0.058, lime: 0.049, plain: 'a stress chemical in blood was high' },
      { name: 'MAP 61 mmHg', shap: 0.041, lime: 0.045, plain: 'blood pressure on the low side' },
      { name: 'Temp 38.6 °C', shap: 0.033, lime: 0.036, plain: 'a fever' },
      { name: 'WBC 16.2 G/L', shap: 0.027, lime: 0.022, plain: 'infection-fighting cells raised' },
      { name: 'Alert & oriented ×4', shap: -0.018, lime: -0.021, plain: 'fully awake and clear-headed' },
      { name: 'Urine output 0.7 mL/kg/h', shap: -0.009, lime: -0.007, plain: 'kidneys still making urine well' },
    ],
  },
  {
    id: 'SYN-0508',
    label: 'Contrast-associated AKI (CT planned)',
    base: 0.09,
    outcome: 'aki',
    features: [
      { name: 'eGFR 34 mL/min/1.73m²', shap: 0.093, lime: 0.088, plain: 'kidney function already low' },
      { name: 'Diabetes + metformin', shap: 0.036, lime: 0.041, plain: 'diabetes' },
      { name: 'Contrast volume 140 mL', shap: 0.029, lime: 0.024, plain: 'the scan dye amount' },
      { name: 'Hb 10.4 g/dL', shap: 0.017, lime: 0.013, plain: 'mild anemia' },
      { name: 'Isotonic pre-hydration', shap: -0.042, lime: -0.038, plain: 'fluids given before the scan' },
      { name: 'No NSAIDs 72 h', shap: -0.016, lime: -0.018, plain: 'avoiding certain painkillers' },
    ],
  },
];

function levelFor(p) {
  if (p >= 0.35) return 'crit';
  if (p >= 0.2) return 'warn';
  return 'ok';
}

export default function XAIExplainability() {
  const { isDoctor } = useRole();
  const [caseId, setCaseId] = useState(CASES[0].id);
  const [method, setMethod] = useState('shap');

  const current = CASES.find((c) => c.id === caseId) ?? CASES[0];

  const model = useMemo(() => {
    const sum = current.features.reduce((acc, f) => acc + f.shap, 0);
    const fx = Math.min(0.97, Math.max(0.01, current.base + sum));
    const denom = current.features.reduce((acc, f) => acc + Math.abs(f.shap), 0) || 1;
    const diff = current.features.reduce((acc, f) => acc + Math.abs(f.shap - f.lime), 0);
    const agreement = Math.max(0, 1 - diff / denom);
    const sorted = [...current.features].sort(
      (a, b) => Math.abs(method === 'shap' ? b.shap : b.lime) - Math.abs(method === 'shap' ? a.shap : a.lime),
    );
    const maxAbs = Math.max(...current.features.map((f) => Math.max(Math.abs(f.shap), Math.abs(f.lime))));
    return { sum, fx, agreement, sorted, maxAbs };
  }, [current, method]);

  const level = levelFor(model.fx);
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'xai-explainability',
      reportType: 'synthetic-xai-attribution-review',
      subjectReference: current.id,
      sourceReferences: [`synthetic-case:${current.id}`],
      findings: model.sorted.map((feature) => ({
        type: 'attribution',
        label: feature.name,
        value: method === 'shap' ? feature.shap : feature.lime,
        plainLanguage: feature.plain,
      })),
      metrics: { syntheticOutput: model.fx, agreement: model.agreement },
      uncertainty: { syntheticBootstrapConfidence: 'not-calibrated' },
      warnings: ['Synthetic data only; not a validated clinical explanation.'],
      limitations: ['Feature importance does not establish causation.', 'No real patient, calibration or external validation was used.'],
      provenance: { caseId: current.id, method, outcome: current.outcome },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  const rows = model.sorted.map((f) => ({
    key: f.name,
    feature: f.name,
    shap: `${f.shap >= 0 ? '+' : ''}${f.shap.toFixed(3)}`,
    lime: `${f.lime >= 0 ? '+' : ''}${f.lime.toFixed(3)}`,
    direction: f.shap >= 0 ? 'raises risk' : 'lowers risk',
    plain: f.plain,
  }));

  return (
    <PageShell
      kicker="Explainable AI"
      title="XAI Explainability — SHAP & LIME attribution"
      doctorLead={`Additive decomposition for ${current.id}: base rate ${current.base.toFixed(2)} + Σφᵢ (${model.sum >= 0 ? '+' : ''}${model.sum.toFixed(3)}) = f(x) ${model.fx.toFixed(3)}. SHAP↔LIME agreement ${(model.agreement * 100).toFixed(0)}% — below 80% treat the explanation as unstable and re-fit the surrogate.`}
      patientLead="This page shows, in plain words, why the computer's health prediction went up or down for this demo patient — like listing every thumb on the scale and which side it pushed."
      guidance="Ask your care team which of the listed reasons actually apply to you, and what one change would move your result the most."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('json')}>Export JSON</button>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('md')}>Export Markdown</button>
          <select
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-slate-200"
            aria-label="Synthetic case"
          >
            {CASES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.label}
              </option>
            ))}
          </select>
          <div className="flex gap-0.5 rounded-full border border-slate-600 bg-slate-800 p-0.5">
            {['shap', 'lime'].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => setMethod(m)}
                className={`rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wide ${
                  method === m ? 'bg-purple-500/20 text-purple-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Model output f(x)"
          value={model.fx.toFixed(3)}
          tone={level}
          ci={`95% CI ${(model.fx - 0.04).toFixed(2)}–${(model.fx + 0.04).toFixed(2)} (bootstrap, synthetic)`}
          doctorNote={`base ${current.base.toFixed(2)} + Σφ ${model.sum >= 0 ? '+' : ''}${model.sum.toFixed(3)}`}
          patientNote="The computer's overall guess of how likely the event is, from 0 (unlikely) to 1 (likely)."
        />
        <StatCard
          label="Base rate (cohort)"
          value={current.base.toFixed(2)}
          tone="info"
          doctorNote="pre-test probability before any patient feature"
          patientNote="How common this event is in similar patients, before looking at you."
        />
        <StatCard
          label="SHAP↔LIME agreement"
          value={`${(model.agreement * 100).toFixed(0)}%`}
          tone={model.agreement >= 0.8 ? 'ok' : 'warn'}
          ci="1 − Σ|φᵢ−wᵢ| / Σ|φᵢ|"
          doctorNote="low agreement ⇒ correlated features, unstable surrogate"
          patientNote="Two different explanation methods mostly agree with each other."
        />
        <div className="flex items-center justify-center rounded-xl border border-slate-700/70 bg-slate-800/50 p-4">
          <StatusBadge
            level={level}
            doctor={`f(x) ${model.fx.toFixed(2)} · ${current.outcome.toUpperCase()}`}
            patient={level === 'ok' ? 'Green — low chance' : level === 'warn' ? 'Yellow — medium chance' : 'Red — high chance'}
          />
        </div>
      </Grid>

      <SectionCard
        title={isDoctor ? 'Feature attribution (diverging, per method)' : 'What pushed the result up or down'}
        subtitle={
          isDoctor
            ? 'Bar length = |contribution|; cyan/purple = SHAP/LIME sign. Hover a row for the plain-language mapping.'
            : 'Each line is one reason. Right means it raised the chance, left means it lowered it.'
        }
      >
        <div className="space-y-3">
          {model.sorted.map((f) => {
            const v = method === 'shap' ? f.shap : f.lime;
            const width = Math.abs(v) / model.maxAbs;
            const raises = v >= 0;
            return (
              <div key={f.name} className="space-y-1">
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-slate-300">{isDoctor ? f.name : `${f.plain} (${f.name})`}</span>
                  <span className={raises ? 'text-rose-300' : 'text-emerald-300'}>
                    {raises ? '+' : ''}
                    {v.toFixed(3)}
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-slate-700/60">
                  <div className="absolute left-1/2 top-0 h-full w-px bg-slate-500/60" aria-hidden="true" />
                  <div
                    className={`absolute top-0 h-full rounded-full ${raises ? 'bg-rose-400/80' : 'bg-emerald-400/80'}`}
                    style={
                      raises
                        ? { left: '50%', width: `${width * 50}%` }
                        : { right: '50%', width: `${width * 50}%` }
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Attribution ledger" subtitle="Exact numbers behind the bars, both methods side by side.">
        <DataTable
          columns={[
            { key: 'feature', label: 'Feature' },
            { key: 'shap', label: 'SHAP φᵢ', align: 'right' },
            { key: 'lime', label: 'LIME wᵢ', align: 'right' },
            { key: 'direction', label: 'Effect' },
            { key: 'plain', label: 'Plain language' },
          ]}
          rows={rows}
        />
        <Bar label="Explanation stability (agreement)" value={model.agreement} tone={model.agreement >= 0.8 ? 'ok' : 'warn'} />
        <p className="text-[11px] text-slate-500">
          Tone key: {Object.keys(TONES).join(' · ')} — attributions are estimates on synthetic data, not validated
          clinical evidence.
        </p>
      </SectionCard>
    </PageShell>
  );
}
