import { useMemo, useState } from 'react';
import { Panel, Badge, StatCard } from '../components/ui/index.js';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import GroupedBarChart from '../components/charts/GroupedBarChart.jsx';
import HBarList from '../components/charts/HBarList.jsx';
import evidence from '../data/uciReadmissionEvidence.json';
import { useAppData } from '../context/AppDataContext.jsx';
import {
  buildValidationCenter,
  UCI_EXPERIMENT_ID,
  VALIDATION_EMPTY_MESSAGE,
} from '../lib/validationCenter.js';

const pct = (value, dp = 1) => {
  const n = Number(value);
  return Number.isFinite(n) ? `${(n * 100).toFixed(dp)}%` : 'not recorded';
};
const fixed = (value, dp = 3) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(dp) : 'not recorded';
};
const integer = (value) =>
  Number.isFinite(Number(value)) ? Number(value).toLocaleString() : 'not recorded';

function MetaRow({ label, children }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div className="flex flex-wrap gap-2 border-b border-[var(--border)] py-2 text-xs last:border-0">
      <span className="w-44 shrink-0 font-semibold text-[var(--ink-500)]">{label}</span>
      <span className="min-w-0 flex-1 text-[var(--ink-900)]">{children}</span>
    </div>
  );
}

function EmptyExperiment({ message }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-6 text-center">
      <p className="text-sm font-semibold text-[var(--ink-900)]">No experiment to display</p>
      <p className="mt-1 text-xs text-[var(--ink-500)]">{message || VALIDATION_EMPTY_MESSAGE}</p>
    </div>
  );
}

function MetricTable({ metrics = [], experimentId }) {
  if (!metrics.length) {
    return <p className="muted-small">No metrics were recorded for this experiment.</p>;
  }
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Model / method</th>
            <th>AUROC</th>
            <th>AUPRC</th>
            <th>Balanced accuracy</th>
            <th>Sensitivity</th>
            <th>Specificity</th>
            <th>F1</th>
            <th>Threshold</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((row) => (
            <tr key={`${experimentId}-${row.modelId}`}>
              <td>
                <div>{row.label}</div>
                {row.family ? <div className="muted-small">{row.family}</div> : null}
                {row.note ? <div className="muted-small">{row.note}</div> : null}
              </td>
              <td>
                {fixed(row.auroc)}
                {row.interval ? (
                  <div className="muted-small">
                    {fixed(row.interval.lower)}–{fixed(row.interval.upper)} (95%)
                  </div>
                ) : null}
              </td>
              <td>{fixed(row.auprc)}</td>
              <td>{pct(row.balancedAccuracy)}</td>
              <td>{pct(row.sensitivity)}</td>
              <td>{pct(row.specificity)}</td>
              <td>{pct(row.f1)}</td>
              <td>{Number.isFinite(row.threshold) ? row.threshold : 'fixed'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted-small mt-2">
        AUROC and AUPRC are discrimination metrics, not clinical utility. No p-value is reported and no interval is attached unless the
        source pipeline recorded one.
      </p>
    </div>
  );
}

function ConfusionTable({ metrics = [] }) {
  const rows = metrics.filter((row) => row.confusion && Number.isFinite(Number(row.confusion.tp)));
  if (!rows.length) return null;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>True positive</th>
            <th>False positive</th>
            <th>False negative</th>
            <th>True negative</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`cm-${row.modelId}`}>
              <td>{row.label}</td>
              <td>{integer(row.confusion.tp)}</td>
              <td>{integer(row.confusion.fp)}</td>
              <td>{integer(row.confusion.fn)}</td>
              <td>{integer(row.confusion.tn)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalibrationPanel({ calibration = [] }) {
  if (!calibration.length) {
    return <p className="muted-small">Calibration metrics were not recorded for this experiment.</p>;
  }
  const categories = calibration.map((row) => row.label);
  const brier = {
    categories,
    series: [
      { id: 'brier-raw', label: 'Brier (raw)', color: 'var(--warn, #f59e0b)', values: calibration.map((row) => row.brierRaw ?? 0) },
      { id: 'brier-cal', label: 'Brier (calibrated)', color: 'var(--good, #16a34a)', values: calibration.map((row) => row.brierCalibrated ?? 0) },
    ],
    caption: 'Lower is better. Calibration is fitted on the validation partition, not the test partition.',
  };
  const ece = {
    categories,
    series: [
      { id: 'ece-raw', label: 'ECE (raw)', color: 'var(--warn, #f59e0b)', values: calibration.map((row) => row.eceRaw ?? 0) },
      { id: 'ece-cal', label: 'ECE (calibrated)', color: 'var(--good, #16a34a)', values: calibration.map((row) => row.eceCalibrated ?? 0) },
    ],
    caption: 'Expected calibration error. Binning choices affect ECE; it is not a substitute for a reliability curve.',
  };
  return (
    <div className="space-y-4">
      <GroupedBarChart
        categories={brier.categories}
        series={brier.series}
        yLabel="Brier score"
        formatY={(value) => fixed(value, 3)}
      />
      <p className="muted-small">{brier.caption}</p>
      <GroupedBarChart
        categories={ece.categories}
        series={ece.series}
        yLabel="Expected calibration error"
        formatY={(value) => fixed(value, 3)}
      />
      <p className="muted-small">{ece.caption}</p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Model</th>
              <th>Calibration method</th>
              <th>Brier (raw)</th>
              <th>Brier (calibrated)</th>
              <th>ECE (raw)</th>
              <th>ECE (calibrated)</th>
            </tr>
          </thead>
          <tbody>
            {calibration.map((row) => (
              <tr key={`cal-${row.modelId}`}>
                <td>{row.label}</td>
                <td>{row.method}</td>
                <td>{fixed(row.brierRaw)}</td>
                <td>{fixed(row.brierCalibrated)}</td>
                <td>{fixed(row.eceRaw)}</td>
                <td>{fixed(row.eceCalibrated)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ValidationCenter() {
  const appData = useAppData();
  const [selectedId, setSelectedId] = useState(UCI_EXPERIMENT_ID);
  const [runToken, setRunToken] = useState(0);
  const [lastRunAt, setLastRunAt] = useState(null);

  const labels = Array.isArray(appData.groundTruthLabels) ? appData.groundTruthLabels : [];

  const centre = useMemo(
    () => buildValidationCenter(evidence, { labels }),
    // runToken intentionally retriggers a deterministic recomputation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [labels, runToken],
  );

  const selected =
    centre.experiments.find((experiment) => experiment.id === selectedId) ?? centre.experiments[0];

  const bestAuroc = useMemo(() => {
    const values = centre.experiments
      .flatMap((experiment) => experiment.metrics ?? [])
      .map((row) => row.auroc)
      .filter((value) => Number.isFinite(value));
    return values.length ? Math.max(...values) : null;
  }, [centre.experiments]);

  const testPartition = selected?.split?.partitions?.find((part) => part.name === 'test') ?? null;

  return (
    <div className="space-y-4">
      <MedicalDisclaimer />

      <Panel
        title="OMNI Performance & Validation Center"
        subtitle="Real experiments, recorded splits and reported metrics only. No sample data and no estimated scores."
        aside={
          <Badge tone={centre.empty ? 'warn' : 'good'}>
            {centre.empty ? 'no experiment available' : `${centre.availableCount} experiment(s)`}
          </Badge>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Available experiments"
            value={centre.availableCount}
            note={centre.generatedAt ? `Artifact generated ${centre.generatedAt.slice(0, 10)}` : 'No artifact timestamp'}
          />
          <StatCard
            label="Best reported AUROC"
            value={bestAuroc == null ? 'not recorded' : fixed(bestAuroc)}
            note="Discrimination only; not clinical utility."
          />
          <StatCard
            label="Held-out test encounters"
            value={testPartition ? integer(testPartition.encounters) : 'not recorded'}
            note={testPartition ? `${integer(testPartition.patients)} patients` : 'No test partition recorded'}
          />
          <StatCard
            label="Patient-disjoint split"
            value={selected?.split?.patientDisjoint ? 'verified by pipeline' : 'not recorded'}
            note={selected?.split?.method ?? 'Split method not stated'}
          />
        </div>

        {centre.empty ? (
          <div className="mt-4">
            <EmptyExperiment message={centre.message} />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Validation experiments">
              {centre.experiments.map((experiment) => (
                <button
                  key={experiment.id}
                  type="button"
                  role="tab"
                  aria-selected={experiment.id === selected?.id}
                  onClick={() => setSelectedId(experiment.id)}
                  className={`badge ${experiment.status === 'unavailable' ? 'tone-warn' : 'tone-good'}`}
                  title={experiment.statusLabel ?? experiment.status}
                >
                  {experiment.title}
                  {experiment.status === 'unavailable' ? ' (unavailable)' : ''}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-2">
              <MetaRow label="Task">{selected?.task}</MetaRow>
              <MetaRow label="Dataset">
                {selected?.dataset
                  ? `${selected.dataset.name}${selected.dataset.source ? ` — ${selected.dataset.source}` : ''}`
                  : null}
              </MetaRow>
              <MetaRow label="Dataset size">
                {selected?.dataset?.rows
                  ? `${integer(selected.dataset.rows)} rows, ${integer(selected.dataset.patients)} patients${
                      selected.dataset.cohortRows
                        ? ` (cohort ${integer(selected.dataset.cohortRows)} rows / ${integer(selected.dataset.cohortPatients)} patients)`
                        : ''
                    }`
                  : null}
              </MetaRow>
              <MetaRow label="Split">{selected?.split?.method}</MetaRow>
              <MetaRow label="Method">{selected?.method}</MetaRow>
              <MetaRow label="Version / date">{selected?.version}</MetaRow>
              <MetaRow label="Status">
                <Badge tone={selected?.status === 'unavailable' ? 'warn' : 'info'}>
                  {selected?.statusLabel ?? selected?.status}
                </Badge>
              </MetaRow>
              <MetaRow label="Provenance">
                {selected?.provenance?.script ? (
                  <span>
                    {selected.provenance.script}
                    {selected.provenance.git_commit ? ` @ ${selected.provenance.git_commit.slice(0, 10)}` : ''}
                    {selected.provenance.dataset_sha256 ? ` · dataset SHA-256 ${selected.provenance.dataset_sha256.slice(0, 16)}…` : ''}
                  </span>
                ) : selected?.provenance?.source === 'workspace' ? (
                  'Supplied labelled rows in this workspace.'
                ) : null}
              </MetaRow>
            </div>

            {labels.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="badge tone-info"
                  onClick={() => {
                    setRunToken((token) => token + 1);
                    setLastRunAt(new Date().toISOString());
                    setSelectedId('workspace-labels');
                  }}
                >
                  Re-run benchmark on {labels.length} workspace label(s)
                </button>
                {lastRunAt ? (
                  <span className="muted-small">Last recomputation {lastRunAt.slice(11, 19)} (deterministic).</span>
                ) : null}
              </div>
            ) : (
              <p className="muted-small mt-3">
                No labelled workspace rows are attached. The workspace experiment is shown as unavailable rather than populated with
                sample data.
              </p>
            )}
          </>
        )}
      </Panel>

      {selected?.status !== 'unavailable' ? (
        <>
          <Panel
            title="Reported discrimination"
            subtitle="Every bar is a recorded test-set value from the selected experiment."
          >
            {selected.charts?.metricComparison ? (
              <GroupedBarChart
                categories={selected.charts.metricComparison.categories}
                series={selected.charts.metricComparison.series}
                yMax={1}
                yLabel="Metric value (0–1)"
                formatY={(value) => Number(value).toFixed(2)}
              />
            ) : (
              <p className="muted-small">This experiment did not record a discrimination metric.</p>
            )}
            <div className="mt-3">
              <MetricTable metrics={selected.metrics} experimentId={selected.id} />
            </div>
          </Panel>

          <Panel title="Confusion matrix" subtitle="Recorded counts at the stated threshold.">
            <ConfusionTable metrics={selected.metrics} />
          </Panel>

          {selected.id === UCI_EXPERIMENT_ID ? (
            <>
              <Panel title="Calibration" subtitle="Brier score and expected calibration error, raw versus calibrated.">
                <CalibrationPanel calibration={selected.calibration} />
              </Panel>

              <Panel
                title="Cohort split"
                subtitle="Patient-disjoint partitions written by the reproducible pipeline."
              >
                {selected.charts?.split ? (
                  <GroupedBarChart
                    categories={selected.charts.split.categories}
                    series={[
                      {
                        id: 'positive-rate',
                        label: '30-day positive rate',
                        color: 'var(--primary)',
                        values: selected.split.partitions.map((part) => part.positiveRate ?? 0),
                      },
                    ]}
                    yLabel="Positive rate"
                    formatY={(value) => pct(value, 1)}
                  />
                ) : null}
                <div className="table-scroll mt-3">
                  <table>
                    <thead>
                      <tr>
                        <th>Partition</th>
                        <th>Encounters</th>
                        <th>Patients</th>
                        <th>Positives</th>
                        <th>Positive rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selected.split?.partitions ?? []).map((part) => (
                        <tr key={part.name}>
                          <td style={{ textTransform: 'capitalize' }}>{part.name}</td>
                          <td>{integer(part.encounters)}</td>
                          <td>{integer(part.patients)}</td>
                          <td>{integer(part.positives)}</td>
                          <td>{pct(part.positiveRate, 2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted-small mt-2">{selected.charts?.split?.caption}</p>
              </Panel>

              <Panel
                title="Permutation importance"
                subtitle="Change in validation AUROC when a feature is permuted. Association, not causation."
              >
                {selected.charts?.importance ? (
                  <HBarList
                    items={selected.charts.importance}
                    formatValue={(value) => value.toFixed(3)}
                    caption={selected.featureImportanceMethod ?? undefined}
                  />
                ) : (
                  <p className="muted-small">No feature-importance rows were recorded.</p>
                )}
              </Panel>
            </>
          ) : null}

          <Panel title="Limitations" subtitle="Recorded by the experiment or by the benchmark function.">
            <ul className="muted-small list-disc space-y-1 pl-5">
              {(selected.limitations ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Panel>
        </>
      ) : (
        <EmptyExperiment message={selected?.limitations?.[0]} />
      )}
    </div>
  );
}
