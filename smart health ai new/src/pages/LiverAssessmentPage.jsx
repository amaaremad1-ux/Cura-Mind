/**
 * Non-invasive Liver Cirrhosis Diagnostic Lab — /liver-cirrhosis-lab
 *
 * Three published indices, computed locally with no network call and no model:
 *   FIB-4  (Sterling 2006)
 *   APRI   (Wai 2003, WHO 2015 cutoffs)
 *   NAFLD Fibrosis Score (Angulo 2007)
 *
 * The arithmetic lives in src/lib/liverFibrosis.js. This page only collects
 * inputs, renders results, and refuses to hide the caveats.
 */
import { useMemo, useState } from 'react';
import { Panel, StatCard, Badge, ProtoTag, Meter } from '../components/ui/index.js';
import { assessLiverFibrosis } from '../lib/liverFibrosis.js';
import { logEvent } from '../lib/audit.js';
import { ARTIFACTS, getRegistryEntry } from '../lib/registry.js';
import { validateModelInput } from '../lib/modelGovernance.js';
import { useArtifactAuthorization } from '../hooks/useArtifactAuthorization.js';

const FIELDS = [
  { key: 'age', label: 'Age', unit: 'years', step: 1, min: 18, max: 100, def: 54 },
  { key: 'ast', label: 'AST', unit: 'U/L', step: 1, min: 1, max: 5000, def: 68 },
  { key: 'alt', label: 'ALT', unit: 'U/L', step: 1, min: 1, max: 5000, def: 42 },
  { key: 'platelets', label: 'Platelet count', unit: '×10⁹/L', step: 1, min: 5, max: 1200, def: 168 },
  { key: 'albumin', label: 'Albumin', unit: 'g/dL', step: 0.1, min: 0.5, max: 6.5, def: 3.6 },
  { key: 'bmi', label: 'BMI', unit: 'kg/m²', step: 0.1, min: 10, max: 80, def: 29.4 },
  { key: 'astUln', label: 'AST upper limit of normal', unit: 'U/L', step: 1, min: 10, max: 200, def: 40 },
];

const PRESETS = [
  {
    id: 'compensated',
    label: 'Compensated — incidental mild transaminitis',
    values: { age: 44, ast: 52, alt: 61, platelets: 232, albumin: 4.3, bmi: 27.8, astUln: 40, diabetes: false },
  },
  {
    id: 'advanced',
    label: 'Advanced fibrosis pattern — AST/ALT inversion + thrombocytopenia',
    values: { age: 61, ast: 148, alt: 54, platelets: 84, albumin: 3.1, bmi: 26.2, astUln: 40, diabetes: true },
  },
  {
    id: 'cirrhotic',
    label: 'Decompensated cirrhosis pattern',
    values: { age: 68, ast: 210, alt: 78, platelets: 58, albumin: 2.6, bmi: 23.1, astUln: 40, diabetes: true },
  },
  {
    id: 'incomplete',
    label: 'Incomplete panel — platelets not yet resulted',
    values: { age: 57, ast: 96, alt: 44, platelets: '', albumin: 3.8, bmi: 31.2, astUln: 40, diabetes: true },
  },
];

function toneOf(band) {
  if (band === 'good') return 'good';
  if (band === 'bad') return 'bad';
  if (band === 'warn') return 'warn';
  return 'neutral';
}

export default function LiverAssessmentPage() {
  const [form, setForm] = useState(PRESETS[1].values);
  const [preset, setPreset] = useState('advanced');
  const authorization = useArtifactAuthorization(ARTIFACTS.LIVER_FIBROSIS, 'research');

  const assessment = useMemo(() => {
    if (authorization.status !== 'allowed') return null;
    const input = {
      age: form.age === '' ? null : Number(form.age),
      ast: form.ast === '' ? null : Number(form.ast),
      alt: form.alt === '' ? null : Number(form.alt),
      platelets: form.platelets === '' ? null : Number(form.platelets),
      albumin: form.albumin === '' ? null : Number(form.albumin),
      bmi: form.bmi === '' ? null : Number(form.bmi),
      astUln: form.astUln === '' ? 40 : Number(form.astUln),
      impairedGlucoseOrDiabetes: form.diabetes,
    };
    const validation = validateModelInput(
      getRegistryEntry(ARTIFACTS.LIVER_FIBROSIS)?.governance?.inputSchema,
      input,
    );
    if (!validation.valid) return { validationError: validation.errors.join('; ') };
    return assessLiverFibrosis(input);
  }, [authorization.status, form]);

  const setField = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setPreset('custom'); };
  const applyPreset = (id) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPreset(id);
    setForm(p.values);
  };

  if (authorization.status === 'loading' || authorization.status === 'disabled') {
    return (
      <Panel title="Checking model authorization" subtitle="The registry is checked before the local formula engine runs.">
        <p aria-live="polite">Waiting for research-use authorization. No calculation has run.</p>
      </Panel>
    );
  }
  if (authorization.status === 'denied') {
    return (
      <Panel title="Model execution blocked" subtitle="No liver formula was evaluated.">
        <p role="alert">{authorization.decision?.reason || 'Registry authorization was not granted.'}</p>
      </Panel>
    );
  }
  if (assessment?.validationError) {
    return (
      <Panel title="Model input validation blocked execution" subtitle="The registered input schema rejected one or more values.">
        <p role="alert">{assessment.validationError}</p>
        <p className="fact-note">No score was calculated. Correct the inputs and try again.</p>
      </Panel>
    );
  }
  if (!assessment) return null;
  const results = assessment.results;

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">Liver Cirrhosis Lab — Non-Invasive Fibrosis Scores</h2>
          <p className="page-subtitle">
            FIB-4, APRI and the NAFLD Fibrosis Score, computed offline from published formulae.
            No model is involved and no data leaves the browser.
          </p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="celine-alert" style={{ marginTop: 12 }}>
        <strong>These scores do not diagnose cirrhosis.</strong> They estimate the probability of
        advanced fibrosis in the populations they were derived in, and they are designed to be
        interpreted in sequence — a low FIB-4 rules out, a high FIB-4 triggers elastography, and
        only histology or a validated elastography measurement confirms a stage. Anything
        indeterminate or discordant must be escalated, never averaged.
      </div>
      {authorization.decision?.disclosureRequired && (
        <p className="fact-note">Registry authorization: {authorization.decision.entry?.version || 'registered version'} · research-only; not cleared for clinical use.</p>
      )}

      <div className="stat-grid" style={{ margin: '16px 0' }}>
        <StatCard
          label="FIB-4"
          value={assessment.fib4.value ?? '—'}
          unit={assessment.fib4.value == null ? '' : 'index'}
          tone={toneOf(assessment.fib4.tone)}
          note={assessment.fib4.band}
        />
        <StatCard
          label="APRI"
          value={assessment.apri.value ?? '—'}
          unit={assessment.apri.value == null ? '' : '%'}
          tone={toneOf(assessment.apri.tone)}
          note={assessment.apri.band}
        />
        <StatCard
          label="NAFLD Fibrosis Score"
          value={assessment.nfs.value ?? '—'}
          unit={assessment.nfs.value == null ? '' : 'index'}
          tone={toneOf(assessment.nfs.tone)}
          note={assessment.nfs.band}
        />
        <StatCard
          label="AST / ALT ratio"
          value={assessment.nfs.astAltRatio ?? '—'}
          unit={assessment.nfs.astAltRatio == null ? '' : 'ratio'}
          tone={assessment.nfs.astAltRatio != null && assessment.nfs.astAltRatio > 1 ? 'warn' : 'neutral'}
          note="Inversion above 1.0 suggests advanced disease in metabolic liver disease"
        />
      </div>

      <div className={`celine-alert ${assessment.concordanceTone === 'bad' ? 'celine-alert-bad' : assessment.concordanceTone === 'good' ? 'celine-alert-good' : ''}`} role="status">
        <strong>Concordance:</strong> {assessment.concordance}. {assessment.nextStep}
      </div>

      <div className="celine-grid-2" style={{ margin: '16px 0' }}>
        <Panel
          title="Inputs"
          subtitle="Leave a field empty to see how the scores degrade — missingness is never imputed"
          aside={
            <select
              className="chip"
              value={preset}
              onChange={(e) => applyPreset(e.target.value)}
              aria-label="Load a synthetic case"
            >
              {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              <option value="custom">Custom (edited)</option>
            </select>
          }
        >
          {FIELDS.map((f) => (
            <label key={f.key} className="celine-field" style={{ display: 'block', marginBottom: 10 }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>
                {f.label} <span style={{ opacity: 0.6 }}>({f.unit})</span>
              </span>
              <input
                type="number"
                step={f.step}
                min={f.min}
                max={f.max}
                value={form[f.key]}
                onChange={(e) => setField(f.key, e.target.value)}
                style={{ width: '100%', padding: '6px 8px' }}
              />
            </label>
          ))}
          <div className="chip-row" style={{ marginTop: 4 }}>
            <button
              type="button"
              className={`chip${form.diabetes ? ' chip-on' : ''}`}
              onClick={() => setField('diabetes', !form.diabetes)}
            >
              Impaired fasting glucose or diabetes (NFS term = {form.diabetes ? 1 : 0})
            </button>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn"
              onClick={() => logEvent('MODEL_EXECUTED', 'Liver fibrosis formula assessment recorded.', {
                artifactId: ARTIFACTS.LIVER_FIBROSIS,
                modelVersion: authorization.decision?.entry?.version || 'unversioned-source',
                authorizedUse: 'research',
              })}
            >
              Log this assessment to the audit trail
            </button>
          </div>
        </Panel>

        <Panel title="Score-by-score detail" subtitle="Formula, cutoffs, source and the caveat that goes with each">
          {results.map((r) => (
            <div key={r.score} className="info-card" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                <strong>{r.score}</strong>
                <Badge tone={toneOf(r.tone)}>{r.value == null ? 'not computable' : r.value}</Badge>
              </div>
              <p className="fact-note" style={{ marginTop: 6 }}>{r.formula}</p>
              <p style={{ margin: '6px 0' }}>{r.band}</p>
              {r.missing.length > 0 && (
                <p className="fact-note">Missing inputs: {r.missing.join(', ')}</p>
              )}
              {r.score === 'FIB-4' && (
                <p className="fact-note">
                  Cutoffs in use: low &lt; {r.lowCutoff} · high &gt; {r.highCutoff}
                  {r.inputs.age != null && r.inputs.age >= 65 ? ' (age ≥ 65, so the low cutoff is raised from 1.30 to 2.00)' : ''}
                </p>
              )}
              {r.score === 'APRI' && (
                <p className="fact-note">
                  Cutoffs: &lt; 0.5 unlikely · 0.5–1.5 indeterminate · &gt; 1.5 significant fibrosis · &gt; 2.0 cirrhosis.
                  AST ULN in use: {r.inputs.astUln ?? '—'} U/L.
                </p>
              )}
              {r.score === 'NAFLD Fibrosis Score' && (
                <p className="fact-note">
                  Cutoffs: low &lt; {r.cutoffs.low} · high &gt; {r.cutoffs.high}.
                </p>
              )}
              <p className="fact-note" style={{ marginTop: 6 }}><strong>Source:</strong> {r.reference}</p>
              <p className="fact-note"><strong>Caveat:</strong> {r.caveat}</p>
              {r.value != null && (
                <div style={{ marginTop: 8 }}>
                  <Meter
                    value={Math.max(0, Math.min(100, (r.score === 'NAFLD Fibrosis Score' ? (r.value + 1.5) * 40 : r.score === 'APRI' ? r.value * 33 : r.value * 25)))}
                    tone={r.tone === 'good' ? 'good' : r.tone === 'bad' ? 'bad' : 'warn'}
                    label="Position on this score's scale (visual aid only — not a probability)"
                    showValue={false}
                  />
                </div>
              )}
            </div>
          ))}
        </Panel>
      </div>

      <Panel title="Where the severity scores live" subtitle="This page stops at fibrosis probability by design">
        <p>
          Child-Pugh, MELD-Na, Maddrey DF and EASL-CLIF ACLF grade the severity of established liver
          disease rather than the probability of fibrosis, and they are implemented on the hepatology
          specialty page. Mixing a fibrosis index with a severity score in one number would be a
          category error, so they are kept apart.
        </p>
        <div className="chip-row" style={{ marginTop: 10 }}>
          <a className="chip" href="/modules/hepatology">Open 07 · Hepatology (Child-Pugh, MELD-Na, ACLF)</a>
          <a className="chip" href="/clinical-data-explorer">Open the cohort explorer (FIB-4 across 2M synthetic records)</a>
        </div>
        <p className="fact-note" style={{ marginTop: 10 }}>
          Every value on this page was produced by the formulae in src/lib/liverFibrosis.js from the
          numbers you typed. Nothing was retrieved, predicted, or fitted.
        </p>
      </Panel>
    </div>
  );
}
