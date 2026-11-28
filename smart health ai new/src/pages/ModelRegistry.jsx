import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Panel, Badge, ProtoTag, StatCard } from '../components/ui/index.js';
import HBarList from '../components/charts/HBarList.jsx';
import { MODEL_CATALOG, MODEL_HISTORY, MODEL_DISCLAIMER } from '../data/syntheticData.js';
import { multiModelScores, latestPoint } from '../lib/engine.js';
import {
  CLINICAL_USE,
  ENTRY_STATUS,
  listRegistryEntries,
  registrySummary,
} from '../lib/registry.js';
import { listServerRegistry } from '../lib/registryClient.js';
import { DATA_MODES, dataStore } from '../lib/dataStore.js';
import ModelEvaluationLab from '../components/ModelEvaluationLab.jsx';

const pct = (value, digits = 1) =>
  value == null ? '—' : `${(Number(value) * 100).toFixed(digits)}%`;

const ci = (value) => {
  if (Array.isArray(value) && value.length === 2) {
    return `${pct(value[0])}–${pct(value[1])}`;
  }
  return value ? String(value) : '—';
};

const STATUS_LABEL = {
  [ENTRY_STATUS.RESEARCH_BENCHMARK]: 'Research benchmark',
  [ENTRY_STATUS.DEMO_ONLY]: 'Demo only',
  [ENTRY_STATUS.DEPRECATED]: 'Deprecated',
  [ENTRY_STATUS.RETIRED]: 'Retired',
  [ENTRY_STATUS.VALIDATED]: 'Validated',
  [ENTRY_STATUS.CLEARED]: 'Cleared',
};

function hasMetrics(metrics) {
  if (!metrics || typeof metrics !== 'object') return false;
  return ['auroc', 'auprc', 'sensitivity', 'specificity', 'ece'].some(
    (key) => metrics[key] != null,
  );
}

const CLINICAL_LABEL = {
  [CLINICAL_USE.PROHIBITED]: 'Not for clinical use',
  [CLINICAL_USE.RESEARCH_ONLY]: 'Research use only',
  [CLINICAL_USE.CLEARED]: 'Regulatory clearance recorded',
};

/**
 * Model registry (modules #6 and #27).
 *
 * Top section: checksum-backed research artifacts from `src/lib/registry.js`.
 * Lower sections: authored demo models that are not registry artifacts and must
 * never be presented as validated.
 */
export default function ModelRegistry() {
  const agreement = useMemo(() => multiModelScores(latestPoint), []);
  const entries = useMemo(() => listRegistryEntries(), []);
  const summary = useMemo(() => registrySummary(), []);
  const [serverRegistry, setServerRegistry] = useState({
    status: dataStore?.mode === DATA_MODES.SERVER ? 'loading' : 'local',
    entries: [],
    schemaVersion: null,
    error: null,
  });

  const refreshServerRegistry = useCallback(async () => {
    if (dataStore?.mode !== DATA_MODES.SERVER) {
      setServerRegistry({
        status: 'local',
        entries: [],
        schemaVersion: null,
        error: null,
      });
      return;
    }

    setServerRegistry((current) => ({ ...current, status: 'loading', error: null }));
    try {
      const result = await listServerRegistry();
      setServerRegistry({
        status: 'success',
        entries: Array.isArray(result?.entries) ? result.entries : [],
        schemaVersion: result?.schemaVersion ?? null,
        error: null,
      });
    } catch (error) {
      setServerRegistry({
        status: 'error',
        entries: [],
        schemaVersion: null,
        error,
      });
    }
  }, []);

  useEffect(() => {
    refreshServerRegistry();
  }, [refreshServerRegistry]);

  return (
    <>
      <Panel
        title="Registered research artifacts"
        subtitle="Checksum-backed entries with intended use, metrics, and explicit clinical boundaries"
        aside={
          <Badge tone={summary.clinicalUseProhibited > 0 ? 'warn' : 'good'}>
            {summary.total} entr{summary.total === 1 ? 'y' : 'ies'} ·{' '}
            {summary.clinicalUseProhibited} not for clinical use
          </Badge>
        }
      >
        {entries.map((entry) => (
          <section className="info-card" key={entry.id} style={{ marginBottom: 16 }}>
            <div className="info-card-head">
              <strong>{entry.name}</strong>
              <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Badge tone="info">{STATUS_LABEL[entry.status] || entry.status}</Badge>
                <Badge tone="warn">{CLINICAL_LABEL[entry.clinicalUse]}</Badge>
                <Badge tone="neutral">v{entry.version}</Badge>
              </span>
            </div>

            <p>{entry.intendedUse}</p>
            <p className="fact-note">
              <strong>Prohibited:</strong> {entry.prohibitedUse}
            </p>

            {hasMetrics(entry.metrics) ? (
              <div className="stat-grid" style={{ marginTop: 12 }}>
                <StatCard label="AUROC (test)" value={pct(entry.metrics.auroc)} note={`95% CI ${ci(entry.metrics.aurocCi95)}`} tone="info" />
                <StatCard label="AUPRC (test)" value={pct(entry.metrics.auprc)} note={`95% CI ${ci(entry.metrics.auprcCi95)}`} tone="info" />
                <StatCard label="Sensitivity" value={pct(entry.metrics.sensitivity)} note={`Specificity ${pct(entry.metrics.specificity)}`} tone="neutral" />
                <StatCard label="Calibration ECE" value={pct(entry.metrics.ece, 2)} note={entry.metrics.calibrationMethod} tone="good" />
              </div>
            ) : (
              <p className="fact-note" style={{ marginTop: 12 }}>
                No performance metrics are recorded for this entry. It exposes no
                calibration or discrimination result because none has been measured.
              </p>
            )}

            <div className="info-grid two-col" style={{ marginTop: 12 }}>
              <article className="info-card">
                <div className="info-card-head">
                  <strong>Dataset custody</strong>
                  <Badge tone={entry.dataset ? 'neutral' : 'warn'}>
                    {entry.dataset ? entry.dataset.license : 'No dataset record'}
                  </Badge>
                </div>
                {entry.dataset ? (
                  <>
                    <div className="info-card-meta">
                      <span>{entry.dataset.name}</span>
                      <span>
                        {entry.dataset.rows.toLocaleString()} encounters ·{' '}
                        {entry.dataset.patients.toLocaleString()} patients
                      </span>
                      <span>Positive rate {(entry.dataset.positiveRate * 100).toFixed(2)}%</span>
                      <span style={{ wordBreak: 'break-all' }}>
                        SHA-256 {entry.dataset.sha256.slice(0, 24)}…
                      </span>
                    </div>
                    <p className="fact-note" style={{ marginTop: 8 }}>
                      {entry.dataset.exclusionNote}
                    </p>
                  </>
                ) : (
                  <p className="fact-note" style={{ marginTop: 8 }}>
                    This entry is a deterministic implementation or heuristic. No
                    dataset was used to fit it, so there is no dataset custody or
                    checksum to report.
                  </p>
                )}
              </article>

              <article className="info-card">
                <div className="info-card-head">
                  <strong>Validation boundary</strong>
                  <Badge tone="warn">
                    {entry.validation.externalValidation
                      ? 'External validation recorded'
                      : 'No external validation'}
                  </Badge>
                </div>
                <ul className="fact-note" style={{ margin: 0, paddingLeft: 18 }}>
                  <li>Split: {entry.split?.method || 'not applicable'}</li>
                  <li>
                    Patient-disjoint check:{' '}
                    {entry.split ? (entry.split.patientDisjoint ? 'passed' : 'not run') : 'not applicable'}
                  </li>
                  <li>External validation: {entry.validation.externalValidation ? 'yes' : 'no'}</li>
                  <li>Prospective validation: {entry.validation.prospectiveValidation ? 'yes' : 'no'}</li>
                  <li>Fairness audit: {entry.validation.fairnessAudit ? 'yes' : 'no'}</li>
                </ul>
                <p className="fact-note" style={{ marginTop: 8 }}>
                  {entry.validation.statement}
                </p>
              </article>
            </div>

            {entry.governance && (
              <div className="info-grid two-col" style={{ marginTop: 12 }}>
                <article className="info-card">
                  <div className="info-card-head">
                    <strong>Model governance</strong>
                    <Badge tone="neutral">{entry.governance.modelType}</Badge>
                  </div>
                  <div className="info-card-meta">
                    <span>Maintainer: {entry.governance.maintainer || 'Not recorded'}</span>
                    <span>Review: {(entry.governance.reviewStatus || 'not-recorded').replaceAll('-', ' ')}</span>
                    <span>Approval: {(entry.governance.approvalStatus || 'not-recorded').replaceAll('-', ' ')}</span>
                    <span>Source: <code>{entry.governance.sourceReference || 'Not recorded'}</code></span>
                    <span>Intended population: {entry.governance.intendedPopulation || 'Not recorded'}</span>
                    <span>External service/model: {entry.governance.externalSource || 'None recorded'}</span>
                  </div>
                  <details style={{ marginTop: 8 }}>
                    <summary className="fact-note">Input/output schemas</summary>
                    <pre className="fact-note" style={{ whiteSpace: 'pre-wrap' }}>
                      {JSON.stringify({
                        input: entry.governance.inputSchema,
                        output: entry.governance.outputSchema,
                      }, null, 2)}
                    </pre>
                  </details>
                </article>
                <article className="info-card">
                  <div className="info-card-head">
                    <strong>Versions and monitoring</strong>
                    <Badge tone="warn">{entry.governance.monitoring?.status || 'Not reported'}</Badge>
                  </div>
                  <p className="fact-note">
                    Release history: {(entry.governance.releaseHistoryStatus || 'not-recorded').replaceAll('-', ' ')}.
                    {entry.governance.versionHistory?.length
                      ? ` ${entry.governance.versionHistory.length} tracked version record(s).`
                      : ' No historical release entries are recorded.'}
                  </p>
                  {entry.governance.versionHistory?.length > 0 && (
                    <ul className="fact-note" style={{ paddingLeft: 18 }}>
                      {entry.governance.versionHistory.map((version) => (
                        <li key={`${version.version}-${version.source || ''}`}>
                          {version.version} · {version.status} · {version.source}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="fact-note">
                    Drift: {entry.governance.monitoring?.drift || 'Not reported'}.
                    {' '}No continuous monitoring is claimed.
                  </p>
                </article>
              </div>
            )}

            <details style={{ marginTop: 12 }}>
              <summary className="fact-note">
                Registered artifacts, limitations, and evidence ({entry.artifacts.length} artifacts,{' '}
                {entry.limitations.length} limitations)
              </summary>
              <div className="info-grid two-col" style={{ marginTop: 10 }}>
                <article className="info-card">
                  <strong>Artifacts</strong>
                  <ul className="fact-note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {entry.artifacts.map((artifact) => (
                      <li key={artifact.path}>
                        <code>{artifact.path}</code>{' '}
                        <Badge tone={artifact.tracked ? 'good' : 'neutral'}>
                          {artifact.tracked ? 'tracked' : 'regenerable'}
                        </Badge>
                        {artifact.note && <div>{artifact.note}</div>}
                      </li>
                    ))}
                  </ul>
                </article>
                <article className="info-card">
                  <strong>Evidence</strong>
                  <ul className="fact-note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {entry.evidence.map((item) => (
                      <li key={item.label}>
                        {item.internal ? (
                          <Link to={item.url}>{item.label}</Link>
                        ) : item.url ? (
                          <a href={item.url} target="_blank" rel="noreferrer">
                            {item.label}
                          </a>
                        ) : (
                          item.label
                        )}
                      </li>
                    ))}
                  </ul>
                </article>
              </div>
              <article className="info-card" style={{ marginTop: 10 }}>
                <strong>Documented limitations</strong>
                <ul className="fact-note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {entry.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              </article>
            </details>
          </section>
        ))}

        <p className="fact-note">
          Registry schema {summary.total > 0 ? '1.0.0' : '—'} · entries are research artifacts, not
          cleared medical devices. CURA MIND holds no FDA clearance, CE mark, or equivalent
          authorization for any model shown on this page.
        </p>
      </Panel>

      <ModelEvaluationLab />

      <Panel
        title="Live server registry"
        subtitle="Authoritative persisted artifacts from the authenticated backend registry"
        aside={
          <button type="button" className="action-button" onClick={refreshServerRegistry}>
            Refresh
          </button>
        }
      >
        {serverRegistry.status === 'local' && (
          <p className="record-note">
            Server registry unavailable in local mode. The entries above are local audited artifacts;
            no backend approval is implied.
          </p>
        )}
        {serverRegistry.status === 'loading' && (
          <p className="record-note">Loading persisted server registry...</p>
        )}
        {serverRegistry.status === 'error' && (
          <div className="notice-banner tone-border-bad" role="alert">
            <strong>Server registry unavailable</strong>
            <span>
              {serverRegistry.error?.detail ||
                serverRegistry.error?.message ||
                'The persisted registry could not be loaded.'}{' '}
              Local artifacts remain visible, but server authorization must remain fail closed.
            </span>
          </div>
        )}
        {serverRegistry.status === 'success' && serverRegistry.entries.length === 0 && (
          <p className="record-note">
            The server returned no registry entries. This is an empty server state, not a successful
            local authorization.
          </p>
        )}
        {serverRegistry.status === 'success' &&
          serverRegistry.entries.map((entry) => {
            const metrics = entry?.metrics && typeof entry.metrics === 'object' ? entry.metrics : {};
            const validation =
              entry?.validation && typeof entry.validation === 'object' ? entry.validation : {};
            const governance =
              entry?.governance && typeof entry.governance === 'object' ? entry.governance : {};
            const limitations = Array.isArray(entry?.limitations) ? entry.limitations : [];
            const evidence = Array.isArray(entry?.evidence) ? entry.evidence : [];
            const artifacts = Array.isArray(entry?.artifacts) ? entry.artifacts : [];

            return (
              <section className="info-card" key={entry?.artifact_id || entry?.id} style={{ marginBottom: 16 }}>
                <div className="info-card-head">
                  <strong>{entry?.name || entry?.artifact_id || 'Unnamed server artifact'}</strong>
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Badge tone="info">{STATUS_LABEL[entry?.status] || entry?.status || 'Status unavailable'}</Badge>
                    <Badge tone="warn">{CLINICAL_LABEL[entry?.clinical_use] || entry?.clinical_use || 'Clinical use unavailable'}</Badge>
                    <Badge tone="neutral">v{entry?.version || 'unknown'}</Badge>
                  </span>
                </div>
                <p>{entry?.intended_use || 'No intended-use description supplied by the server.'}</p>
                {entry?.prohibited_use && (
                  <p className="fact-note">
                    <strong>Prohibited:</strong> {entry.prohibited_use}
                  </p>
                )}
                {Object.keys(governance).length > 0 && (
                  <details style={{ marginTop: 10 }}>
                    <summary className="fact-note">Server model governance</summary>
                    <div className="info-grid two-col" style={{ marginTop: 8 }}>
                      <article className="info-card">
                        <strong>{governance.model_type || governance.modelType || 'Model type not recorded'}</strong>
                        <p>Maintainer: {governance.maintainer || 'Not recorded'}</p>
                        <p>Review: {(governance.review_status || governance.reviewStatus || 'not-recorded').replaceAll('-', ' ')}</p>
                        <p>Approval: {(governance.approval_status || governance.approvalStatus || 'not-recorded').replaceAll('-', ' ')}</p>
                        <p>Source: <code>{governance.source_reference || governance.sourceReference || 'Not recorded'}</code></p>
                        <p>Intended population: {governance.intended_population || governance.intendedPopulation || 'Not recorded'}</p>
                      </article>
                      <article className="info-card">
                        <p>Release history: {governance.release_history_status || governance.releaseHistoryStatus || 'Not recorded'}</p>
                        <p>Monitoring: {governance.monitoring?.status || 'Not recorded'}</p>
                        <p>Drift: {governance.monitoring?.drift || 'Not reported'}</p>
                      </article>
                    </div>
                    <pre className="fact-note" style={{ whiteSpace: 'pre-wrap' }}>
                      {JSON.stringify({
                        input: governance.input_schema || governance.inputSchema,
                        output: governance.output_schema || governance.outputSchema,
                        versions: governance.version_history || governance.versionHistory || [],
                      }, null, 2)}
                    </pre>
                  </details>
                )}
                <div className="info-grid two-col" style={{ marginTop: 12 }}>
                  <article className="info-card">
                    <strong>Dataset provenance</strong>
                    <div className="info-card-meta" style={{ marginTop: 6 }}>
                      <span>{entry?.dataset_name || 'No dataset name recorded'}</span>
                      <span>SHA-256 {entry?.dataset_sha256 || 'not recorded'}</span>
                    </div>
                  </article>
                  <article className="info-card">
                    <strong>Validation status</strong>
                    <ul className="fact-note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      <li>External validation: {validation.externalValidation || validation.external_validation ? 'yes' : 'no'}</li>
                      <li>Prospective validation: {validation.prospectiveValidation || validation.prospective_validation ? 'yes' : 'no'}</li>
                      <li>Fairness audit: {validation.fairnessAudit || validation.fairness_audit ? 'yes' : 'no'}</li>
                      <li>Stale: {entry?.is_stale ? 'yes' : 'no / not reported'}</li>
                    </ul>
                  </article>
                </div>
                {hasMetrics(metrics) ? (
                  <p className="fact-note" style={{ marginTop: 10 }}>
                    Metrics recorded: AUROC {pct(metrics.auroc)}; AUPRC {pct(metrics.auprc)}.
                  </p>
                ) : (
                  <p className="fact-note" style={{ marginTop: 10 }}>
                    No performance metrics are recorded by the server for this entry.
                  </p>
                )}
                {limitations.length > 0 && (
                  <details style={{ marginTop: 10 }}>
                    <summary className="fact-note">Limitations and provenance</summary>
                    <ul className="fact-note" style={{ paddingLeft: 18 }}>
                      {limitations.map((limitation, index) => (
                        <li key={`${entry?.artifact_id || 'entry'}-${index}`}>{String(limitation)}</li>
                      ))}
                    </ul>
                    {evidence.length > 0 && (
                      <p className="fact-note">Evidence records: {evidence.length}</p>
                    )}
                    {artifacts.length > 0 && (
                      <p className="fact-note">Registered artifacts: {artifacts.length}</p>
                    )}
                  </details>
                )}
                <p className="fact-note" style={{ marginTop: 8 }}>
                  Source: authenticated server registry · Schema:{' '}
                  {serverRegistry.schemaVersion ?? entry?.schema_version ?? 'unknown'} · Last verified:{' '}
                  {entry?.last_verified_at || 'unknown'}
                </p>
              </section>
            );
          })}
      </Panel>

      <Panel
        title="Demo model catalog"
        subtitle="Authored placeholder models that are NOT registered research artifacts"
        aside={<ProtoTag compact />}
      >
        <div className="info-grid">
          {MODEL_CATALOG.map((m) => (
            <article key={m.id} className="info-card">
              <div className="info-card-head">
                <strong>{m.name}</strong>
                <Badge tone="proto">{m.version}</Badge>
              </div>
              <p>{m.note}</p>
              <div className="info-card-meta">
                <span>Type — {m.type}</span>
                <span>Parameters — {m.params}</span>
                <span>Trained — {m.trained}</span>
                <span>
                  Reported AUC {m.demoAuc}{' '}
                  <em className="fact-note">(simulated placeholder, not a validated result)</em>
                </span>
              </div>
            </article>
          ))}
        </div>
        <p className="fact-note" style={{ marginTop: 12 }}>
          {MODEL_DISCLAIMER} These cards are excluded from the registry because they have no
          tracked artifact, dataset checksum, or reproducible evaluation.
        </p>
      </Panel>

      <Panel
        title="Model agreement — current synthetic patient"
        subtitle="Each catalog model scored on the latest monthly panel point, with its demo uncertainty spread"
        aside={<Badge tone="warn">Estimates, not diagnoses</Badge>}
      >
        <HBarList
          items={agreement.map((m) => ({
            label: m.name,
            value: m.score,
            note: `interval ${m.lo}–${m.hi}% · spread ±${m.spread} pts`,
            tone: 'info',
          }))}
          formatValue={(v) => `${v}%`}
          caption="Bars are centered on each demo model's point estimate for the same input panel. Differences between models illustrate agreement reporting; they are not evidence about any real model."
        />
      </Panel>

      <Panel
        title="Version history — ensemble scorer"
        subtitle="Demo changelog for the transparent weighted-logistic demonstration model"
      >
        <div className="event-list">
          {MODEL_HISTORY.map((h) => (
            <div key={h.version} className="event-item tone-info">
              <div className="event-head">
                <strong>{h.version}</strong>
                <span className="fact-note">{h.date}</span>
              </div>
              <p className="fact-note">{h.change}</p>
            </div>
          ))}
        </div>
        <p className="fact-note" style={{ marginTop: 12 }}>
          Version entries are authored demo metadata. No regression testing, external
          validation, or clinical review has occurred for any version.
        </p>
      </Panel>
    </>
  );
}
