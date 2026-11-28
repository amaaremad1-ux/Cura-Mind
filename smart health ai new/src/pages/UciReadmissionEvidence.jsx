import { useMemo } from 'react';
import Icon from '../components/icons.jsx';
import { Panel, Badge, StatCard } from '../components/ui/index.js';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import evidence from '../data/uciReadmissionEvidence.json';

/**
 * UCI 30-day readmission evidence.
 *
 * This page renders ONLY what the reproducible Python pipeline wrote to
 * src/data/uciReadmissionEvidence.json. When the artifact is absent or still
 * pending, no metric is shown and no placeholder is substituted.
 */

const pct = (v, dp = 1) =>
  v == null || Number.isNaN(Number(v)) ? 'not available' : `${(Number(v) * 100).toFixed(dp)}%`;
const num = (v, dp = 3) =>
  v == null || Number.isNaN(Number(v)) ? 'not available' : Number(v).toFixed(dp);
const integer = (v) => (v == null ? 'not recorded' : Number(v).toLocaleString());
const text = (v) => (v == null || v === '' ? 'not recorded' : String(v));

function ModelTable({ models = {} }) {
  const rows = Object.entries(models);
  if (!rows.length) {
    return <p className="muted-small">No model metrics are recorded in the artifact.</p>;
  }
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>AUROC</th>
            <th>AUPRC</th>
            <th>Balanced accuracy</th>
            <th>F1</th>
            <th>Sensitivity</th>
            <th>Specificity</th>
            <th>Threshold</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, model]) => {
            const m = model?.test?.metrics ?? {};
            return (
              <tr key={id}>
                <td>
                  <div>{model?.label ?? id}</div>
                  <div className="muted-small">{model?.family ?? id}</div>
                </td>
                <td>{num(m.auroc)}</td>
                <td>{num(m.auprc)}</td>
                <td>{pct(m.balanced_accuracy)}</td>
                <td>{pct(m.f1)}</td>
                <td>{pct(m.sensitivity)}</td>
                <td>{pct(m.specificity)}</td>
                <td>{num(model?.test?.threshold, 2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SplitTable({ split }) {
  if (!split) return <p className="muted-small">Split details are not recorded.</p>;
  const parts = ['train', 'validation', 'test'].filter((k) => split[k]);
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Partition</th>
            <th>Encounters</th>
            <th>Patients</th>
            <th>30-day positive rate</th>
            <th>Positive encounters</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((k) => (
            <tr key={k}>
              <td style={{ textTransform: 'capitalize' }}>{k}</td>
              <td>{integer(split[k].encounters)}</td>
              <td>{integer(split[k].patients)}</td>
              <td>{pct(split[k].positive_rate, 2)}</td>
              <td>{integer(split[k].positives)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalibrationTable({ calibration = {}, modelIds = [] }) {
  const rows = Object.entries(calibration).filter(([, v]) => v);
  if (!rows.length) return <p className="muted-small">Calibration metrics are not recorded.</p>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>Method</th>
            <th>Brier (raw)</th>
            <th>Brier (calibrated)</th>
            <th>ECE (raw)</th>
            <th>ECE (calibrated)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, c]) => (
            <tr key={id}>
              <td>{modelIds.includes(id) ? id : id}</td>
              <td>{c.method ?? 'none'}</td>
              <td>{num(c.brier_raw)}</td>
              <td>{num(c.brier_calibrated)}</td>
              <td>{num(c.ece_raw)}</td>
              <td>{num(c.ece_calibrated)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function UciReadmissionEvidence() {
  const complete = evidence?.status === 'complete';
  const best = useMemo(() => {
    const entries = Object.entries(evidence?.models ?? {})
      .map(([id, model]) => ({ id, model, auroc: model?.test?.metrics?.auroc }))
      .filter((x) => x.auroc != null && x.id !== 'prevalence');
    entries.sort((a, b) => b.auroc - a.auroc);
    return entries[0] ?? null;
  }, []);
  const bestCalibration = best ? evidence?.calibration?.[best.id] : null;

  return (
    <main className="dashboard">
      <MedicalDisclaimer />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--primary)_35%,transparent)] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
              <Icon name="flask" size={18} />
            </span>
            <h1 className="text-2xl font-semibold text-[var(--ink-900)]">UCI 30-Day Readmission Evidence</h1>
            <Badge tone={complete ? 'good' : 'warn'}>{complete ? 'pipeline complete' : 'pending'}</Badge>
          </div>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--ink-700)]">
            A reproducible experiment on the public UCI Diabetes 130-US Hospitals dataset.
            The target is 30-day hospital readmission, not general diabetes diagnostic accuracy.
            Every number on this page is read from the generated artifact; nothing is typed by hand.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="info">patient-disjoint split</Badge>
          <Badge tone="neutral">CC BY 4.0</Badge>
          <Badge tone="proto">research only</Badge>
        </div>
      </div>

      {!complete ? (
        <Panel
          title="No metrics are available yet"
          subtitle="The artifact reports a pending status, so the page refuses to display a score."
          aside={<Badge tone="warn">pending</Badge>}
        >
          <div className="space-y-3 text-sm leading-relaxed text-[var(--ink-700)]">
            <p>
              {evidence?.limitations?.[0] ??
                'Run research/uci_readmission/run_experiment.py to generate the evidence artifact.'}
            </p>
            <p className="muted-small">
              Dataset: {text(evidence?.dataset?.name)} · DOI {text(evidence?.dataset?.doi)} ·
              licence {text(evidence?.dataset?.license)}
            </p>
            <p className="muted-small">
              The official source is the UCI Machine Learning Repository. No performance number,
              calibration curve or feature-importance value is shown until the reproducible
              pipeline has written real held-out results.
            </p>
          </div>
        </Panel>
      ) : (
        <>
          <section className="stat-grid">
            <StatCard
              label="Analysis encounters"
              value={integer(evidence?.dataset?.cohort_rows ?? evidence?.dataset?.rows)}
              note={`${integer(evidence?.dataset?.rows)} raw rows before exclusions`}
            />
            <StatCard
              label="Unique patients"
              value={integer(evidence?.dataset?.cohort_patients ?? evidence?.dataset?.patients)}
              note="Patient-level split; one patient cannot appear in two partitions"
            />
            <StatCard
              label="Held-out test encounters"
              value={integer(evidence?.split?.test?.encounters)}
              note={`${pct(evidence?.split?.test?.positive_rate, 2)} 30-day positive rate`}
            />
            <StatCard
              label="Best held-out AUROC"
              value={best ? num(best.auroc) : 'not available'}
              tone="info"
              note={best ? `${best.model?.label ?? best.id} · AUPRC ${num(best.model?.test?.metrics?.auprc)}` : 'no scored model'}
            />
            <StatCard
              label="Calibration (ECE)"
              value={bestCalibration ? num(bestCalibration.ece_calibrated ?? bestCalibration.ece_raw) : 'not available'}
              note={bestCalibration?.method ? `Method: ${bestCalibration.method}` : 'Calibration not recorded'}
            />
            <StatCard
              label="30-day positives (test)"
              value={integer(evidence?.split?.test?.positives)}
              note="Rare class; AUPRC and calibration matter more than accuracy"
            />
          </section>

          {best ? (
            <Panel
              title="Held-out result"
              subtitle={`${best.model?.label ?? best.id} on patient-disjoint test encounters`}
              aside={<Badge tone="good">artifact-backed</Badge>}
            >
              <div className="space-y-3 text-sm leading-relaxed text-[var(--ink-700)]">
                <p>
                  AUROC <strong>{num(best.auroc)}</strong>, AUPRC{' '}
                  <strong>{num(best.model?.test?.metrics?.auprc)}</strong>, balanced accuracy{' '}
                  <strong>{pct(best.model?.test?.metrics?.balanced_accuracy)}</strong>, F1{' '}
                  <strong>{pct(best.model?.test?.metrics?.f1)}</strong> at threshold{' '}
                  <strong>{num(best.model?.test?.threshold, 2)}</strong>.
                </p>
                <p className="muted-small">
                  The threshold was selected on the validation partition and then applied once to
                  the test partition. AUROC and AUPRC are threshold-independent. The 30-day
                  positive class is rare, so a high accuracy can hide a model that never flags a
                  readmission; sensitivity, specificity and AUPRC are reported alongside it.
                </p>
              </div>
            </Panel>
          ) : null}

          <Panel title="Model comparison" subtitle="All models evaluated on the same held-out patients">
            <ModelTable models={evidence.models} />
            <p className="muted-small mt-3">
              The prevalence baseline predicts the training positive rate for every encounter. A
              model that does not beat it on AUPRC has not demonstrated useful discrimination.
            </p>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Data split" subtitle={evidence?.split?.method ?? 'Patient-level split'}>
              <SplitTable split={evidence.split} />
              <p className="muted-small mt-3">
                Seed {text(evidence?.split?.seed)}. Grouping variable: patient_nbr. No patient
                identifier is used as a model feature.
              </p>
            </Panel>

            <Panel title="Calibration" subtitle="Raw versus post-hoc calibrated probabilities">
              <CalibrationTable calibration={evidence.calibration} modelIds={Object.keys(evidence.models ?? {})} />
              <p className="muted-small mt-3">
                Brier score is a proper scoring rule (lower is better). Expected calibration error
                (ECE) is the weighted mean absolute difference between predicted probability and
                observed frequency across probability bins.
              </p>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Cohort and exclusions" subtitle="What was removed before modelling">
              <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--ink-700)]">
                <li>Raw encounters: {integer(evidence?.dataset?.rows)}</li>
                <li>Raw patients: {integer(evidence?.dataset?.patients)}</li>
                <li>
                  Excluded (expired or hospice discharge):{' '}
                  {integer(evidence?.dataset?.excluded_death_or_hospice)}
                </li>
                <li>Analysis encounters: {integer(evidence?.dataset?.cohort_rows)}</li>
                <li>Analysis patients: {integer(evidence?.dataset?.cohort_patients)}</li>
                <li>
                  Target definition: {text(evidence?.target?.definition ?? 'readmitted == "<30"')}
                </li>
              </ul>
              <p className="muted-small mt-3">
                {evidence?.dataset?.exclusion_note ??
                  'Encounters ending in death or hospice discharge cannot be readmitted, so they are excluded from the readmission cohort rather than labelled negative.'}
              </p>
            </Panel>

            <Panel title="Provenance" subtitle="Dataset, code and environment">
              <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--ink-700)]">
                <li>Source: {text(evidence?.dataset?.source)}</li>
                <li>DOI: {text(evidence?.dataset?.doi)}</li>
                <li>Licence: {text(evidence?.dataset?.license)}</li>
                <li>File: {text(evidence?.dataset?.file)}</li>
                <li>
                  SHA-256:{' '}
                  <span className="font-mono text-[11px] break-all">
                    {text(evidence?.dataset?.sha256)}
                  </span>
                </li>
                <li>Pipeline: {text(evidence?.provenance?.script)}</li>
                <li>
                  Environment: Python {text(evidence?.provenance?.python)} · scikit-learn{' '}
                  {text(evidence?.provenance?.scikit_learn)} · pandas{' '}
                  {text(evidence?.provenance?.pandas)} · numpy {text(evidence?.provenance?.numpy)}
                </li>
                <li>Generated: {text(evidence?.generatedAt)}</li>
              </ul>
              <p className="muted-small mt-3">
                {evidence?.provenance?.retrieval_note ??
                  'The official UCI archive was the primary source. If a mirror was used, the exact bytes and mirror URL are recorded in the artifact.'}
              </p>
            </Panel>
          </div>

          {evidence?.feature_importance?.length ? (
            <Panel title="Explainability" subtitle={evidence?.feature_importance_method ?? 'Permutation importance'}>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Feature</th>
                      <th>Importance</th>
                      <th>Interpretation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidence.feature_importance.slice(0, 12).map((f) => (
                      <tr key={f.feature}>
                        <td>{f.feature}</td>
                        <td>{num(f.importance, 4)}</td>
                        <td className="muted-small">{f.note ?? 'Measured on the validation partition.'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : null}

          <Panel title="Limitations" subtitle="What this experiment does and does not establish">
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--ink-700)]">
              {(evidence.limitations ?? []).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </main>
  );
}
