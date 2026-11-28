import { useMemo, useState } from 'react';
import { Badge, Panel, StatCard } from './ui/index.js';
import { useAppData } from '../context/AppDataContext.jsx';
import { logEvent, getEvents } from '../lib/audit.js';
import {
  compareEvaluationVersions,
  evaluateModelOutputs,
  EVALUATION_SPLITS,
} from '../lib/modelGovernance.js';
import { listRegistryEntries } from '../lib/registry.js';

const EMPTY_ROWS = '[]';
const METRIC_LABELS = [
  ['auroc', 'AUROC'],
  ['auprc', 'AUPRC'],
  ['sensitivity', 'Sensitivity'],
  ['specificity', 'Specificity'],
  ['precision', 'Precision'],
  ['f1', 'F1'],
  ['brier', 'Brier score'],
  ['ece', 'ECE'],
];

function formatMetric(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(3) : 'Not computed';
}

function formatDelta(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Not comparable';
  return `${value > 0 ? '+' : ''}${value.toFixed(3)}`;
}

export default function ModelEvaluationLab() {
  const { researchWorkspace, saveResearchWorkspaceRecord } = useAppData();
  const entries = useMemo(() => listRegistryEntries(), []);
  const evaluations = researchWorkspace.modelEvaluations ?? [];
  const [artifactId, setArtifactId] = useState(entries[0]?.id ?? '');
  const [modelVersion, setModelVersion] = useState(entries[0]?.version ?? '');
  const [datasetName, setDatasetName] = useState('');
  const [datasetVersion, setDatasetVersion] = useState('');
  const [datasetSource, setDatasetSource] = useState('');
  const [labelDefinition, setLabelDefinition] = useState('');
  const [split, setSplit] = useState('held-out-test');
  const [rowsText, setRowsText] = useState(EMPTY_ROWS);
  const [error, setError] = useState('');
  const [lastEvaluationId, setLastEvaluationId] = useState(null);
  const [auditEvents, setAuditEvents] = useState(() => getEvents().filter((event) =>
    event.meta?.governanceVersion === 1 && event.meta?.evaluationId,
  ));
  const comparisons = useMemo(() => compareEvaluationVersions(evaluations), [evaluations]);
  const lastEvaluation = evaluations.find((item) => item.id === lastEvaluationId) ?? null;

  function submitEvaluation(event) {
    event.preventDefault();
    setError('');
    let rows;
    try {
      rows = JSON.parse(rowsText);
    } catch (parseError) {
      setError(`Prediction rows must be valid JSON: ${parseError.message}`);
      return;
    }

    const outcome = evaluateModelOutputs({
      artifactId,
      modelVersion,
      dataset: { name: datasetName, version: datasetVersion, source: datasetSource },
      labelDefinition,
      split,
      rows,
    });
    if (!outcome.valid) {
      setError(outcome.errors.join(' '));
      return;
    }

    const report = { ...outcome.report, id: outcome.report.reportId, relatedEvidenceIds: outcome.report.evidenceReferences };
    saveResearchWorkspaceRecord('modelEvaluations', outcome.evaluation);
    saveResearchWorkspaceRecord('evidenceSources', { ...outcome.source, id: outcome.source.sourceId });
    saveResearchWorkspaceRecord('evidenceClaims', { ...outcome.claim, id: outcome.claim.claimId });
    saveResearchWorkspaceRecord('reports', report);
    const updatedAudit = logEvent('EXPERIMENT_EXECUTED', `Research evaluation computed for ${outcome.evaluation.artifactId} ${outcome.evaluation.modelVersion}`, {
      governanceVersion: 1,
      evaluationId: outcome.evaluation.id,
      artifactId: outcome.evaluation.artifactId,
      modelVersion: outcome.evaluation.modelVersion,
      sampleSize: outcome.evaluation.sampleSize,
      labeledRows: outcome.evaluation.labeledRows,
      availableMetrics: Object.keys(outcome.evaluation.metricAvailability).filter(
        (key) => outcome.evaluation.metricAvailability[key].status === 'computed',
      ),
    });
    setAuditEvents(updatedAudit.filter((event) =>
      event.meta?.governanceVersion === 1 && event.meta?.evaluationId,
    ));
    setLastEvaluationId(outcome.evaluation.id);
  }

  return (
    <Panel
      title="Model Evaluation Laboratory"
      subtitle="Score researcher-supplied predictions against labeled data; this does not execute or clinically validate a registered model."
    >
      <div className="notice-banner tone-border-warn" role="note">
        <strong>Research-only evaluation</strong>
        <span>
          Dataset identity, provenance, labels, and split are researcher-declared. Prediction rows are evaluated in this browser and are not persisted; only aggregate metrics and metadata are saved. No model authorization is granted by a higher score.
        </span>
      </div>

      <form className="info-card" onSubmit={submitEvaluation} style={{ marginTop: 12 }}>
        <div className="info-grid two-col">
          <label>
            Registered model
            <select
              aria-label="Registered model"
              value={artifactId}
              onChange={(event) => {
                const nextArtifactId = event.target.value;
                setArtifactId(nextArtifactId);
                setModelVersion(entries.find((entry) => entry.id === nextArtifactId)?.version ?? '');
              }}
            >
              {entries.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name} · current v{entry.version}</option>
              ))}
            </select>
          </label>
          <label>
            Evaluated model version label
            <input
              aria-label="Evaluated model version"
              value={modelVersion}
              onChange={(event) => setModelVersion(event.target.value)}
              required
            />
            <span className="fact-note">A label different from the registry’s current version is recorded as researcher-supplied and unverified.</span>
          </label>
          <label>
            Dataset name
            <input aria-label="Dataset name" value={datasetName} onChange={(event) => setDatasetName(event.target.value)} required />
          </label>
          <label>
            Dataset version
            <input aria-label="Dataset version" value={datasetVersion} onChange={(event) => setDatasetVersion(event.target.value)} required />
          </label>
          <label>
            Dataset provenance or source reference
            <input aria-label="Dataset provenance" value={datasetSource} onChange={(event) => setDatasetSource(event.target.value)} required />
          </label>
          <label>
            Label definition
            <input aria-label="Label definition" value={labelDefinition} onChange={(event) => setLabelDefinition(event.target.value)} required />
          </label>
          <label>
            Declared evaluation split
            <select aria-label="Evaluation split" value={split} onChange={(event) => setSplit(event.target.value)}>
              {EVALUATION_SPLITS.map((value) => (
                <option key={value} value={value}>{value.replaceAll('-', ' ')}</option>
              ))}
            </select>
          </label>
        </div>
        <label style={{ display: 'block', marginTop: 12 }}>
          Prediction rows (JSON array)
          <textarea
            aria-label="Prediction rows"
            value={rowsText}
            onChange={(event) => setRowsText(event.target.value)}
            rows={8}
            spellCheck="false"
            placeholder={'[{"sampleId":"row-1","truth":true,"predicted":true,"score":0.8,"probability":0.8}]'}
          />
        </label>
        <p className="fact-note">
          Rows use boolean <code>truth</code> and <code>predicted</code>; optional numeric <code>score</code> supports AUROC/AUPRC, optional <code>probability</code> in [0, 1] supports Brier/ECE, and optional <code>group</code> enables descriptive subgroup checks at n ≥ 20. Use non-identifying sample IDs only.
        </p>
        {error && <div className="notice-banner tone-border-bad" role="alert">{error}</div>}
        <button type="submit" className="action-button">Evaluate supplied outputs</button>
      </form>

      {lastEvaluation && (
        <section className="info-card" aria-label="Latest evaluation result" style={{ marginTop: 12 }}>
          <div className="info-card-head">
            <strong>Evaluation completed · {lastEvaluation.artifactName}</strong>
            <Badge tone="warn">Research only · human review required</Badge>
          </div>
          <p>
            {lastEvaluation.dataset.name} {lastEvaluation.dataset.version} · {lastEvaluation.labeledRows}/{lastEvaluation.sampleSize} labeled predictions · {lastEvaluation.split} (researcher-declared) · version {lastEvaluation.modelVersionStatus.replaceAll('-', ' ')}
          </p>
          <div className="stat-grid">
            {METRIC_LABELS.map(([key, label]) => (
              <StatCard key={key} label={label} value={formatMetric(lastEvaluation.metrics[key])} note={lastEvaluation.metricAvailability[key]?.reason || lastEvaluation.evaluationMethod} />
            ))}
          </div>
          <div className="info-card" style={{ marginTop: 12 }}>
            <strong>Confusion matrix</strong>
            <p>
              True positives {lastEvaluation.confusionMatrix.tp} · False positives {lastEvaluation.confusionMatrix.fp} · False negatives {lastEvaluation.confusionMatrix.fn} · True negatives {lastEvaluation.confusionMatrix.tn}
            </p>
          </div>
          {lastEvaluation.calibration?.bins?.length > 0 && (
            <div className="info-card" style={{ marginTop: 12 }}>
              <strong>Calibration plot</strong>
              <p className="fact-note">Observed event frequency against supplied predicted probability; no uncertainty intervals are available.</p>
              <svg role="img" aria-label="Calibration plot" viewBox="0 0 220 220" width="220" height="220">
                <line x1="20" y1="200" x2="200" y2="20" stroke="currentColor" strokeDasharray="4 4" />
                <line x1="20" y1="200" x2="200" y2="200" stroke="currentColor" />
                <line x1="20" y1="200" x2="20" y2="20" stroke="currentColor" />
                {lastEvaluation.calibration.bins.map((bin) => (
                  <circle
                    key={bin.lower}
                    cx={20 + (180 * bin.meanProbability)}
                    cy={200 - (180 * bin.observedFrequency)}
                    r="4"
                    fill="currentColor"
                    aria-label={`Predicted ${bin.meanProbability}; observed ${bin.observedFrequency}; n ${bin.count}`}
                  />
                ))}
                <text x="66" y="218" fontSize="10">Predicted probability</text>
                <text x="0" y="12" fontSize="10">Observed</text>
              </svg>
            </div>
          )}
          <p className="fact-note">
            Missingness: {lastEvaluation.missingData.rowsExcludedFromClassification} row(s) excluded from classification metrics; leakage check {lastEvaluation.leakageCheck.replaceAll('-', ' ')}. The raw rows were not saved.
          </p>
          <details>
            <summary>Limitations and generated report</summary>
            <ul>{lastEvaluation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
            <p>Evidence source: {lastEvaluation.sourceId} · Claim: pending review · Report: {lastEvaluation.reportId}</p>
          </details>
        </section>
      )}

      {evaluations.length > 0 && (
        <section style={{ marginTop: 16 }}>
          <h3>Evaluation history</h3>
          <div className="info-grid">
            {evaluations.map((evaluation) => (
              <article className="info-card" key={evaluation.id}>
                <div className="info-card-head">
                  <strong>{evaluation.artifactName}</strong>
                  <Badge tone="neutral">v{evaluation.modelVersion}</Badge>
                </div>
                <p>{evaluation.dataset.name} {evaluation.dataset.version} · {evaluation.labeledRows}/{evaluation.sampleSize} labeled rows</p>
                <p>AUROC {formatMetric(evaluation.metrics.auroc)} · AUPRC {formatMetric(evaluation.metrics.auprc)} · Brier {formatMetric(evaluation.metrics.brier)}</p>
                <p className="fact-note">Researcher-supplied, unverified dataset provenance · no clinical authorization implied.</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {comparisons.length > 0 && (
        <section style={{ marginTop: 16 }}>
          <h3>Comparable version evaluations</h3>
          <p className="fact-note">Pairs require the same artifact, dataset identity/version, label definition, and split. Metric differences do not grant approval.</p>
          {comparisons.map((comparison) => (
            <article className="info-card" key={`${comparison.artifactId}-${comparison.fromVersion}-${comparison.toVersion}`}>
              <strong>{comparison.fromVersion} → {comparison.toVersion}</strong>
              <p>{comparison.dataset} · n={comparison.sampleSize} · authorization effect: none</p>
              <p>{Object.entries(comparison.metricDeltas).map(([metric, delta]) => `${metric} ${formatDelta(delta)}`).join(' · ') || 'No shared computed metrics.'}</p>
            </article>
          ))}
        </section>
      )}

      <section style={{ marginTop: 16 }}>
        <h3>Recent evaluation audit records</h3>
        {!auditEvents.length && <p className="fact-note">No evaluation audit records were created in this browser during this page session.</p>}
        {auditEvents.map((event) => (
          <p className="fact-note" key={event.id}>
            {new Date(event.at).toLocaleString()} · {event.meta.artifactId} v{event.meta.modelVersion} · n={event.meta.labeledRows}
          </p>
        ))}
      </section>
    </Panel>
  );
}
