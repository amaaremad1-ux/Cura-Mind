import { useMemo, useState } from 'react';
import { Badge, Panel, StatCard } from '../components/ui/index.js';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import LineChart from '../components/charts/LineChart.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { createEvidenceClaim, createEvidenceSource, evaluateEvidenceClaim } from '../lib/evidenceLedger.js';
import { makeId } from '../lib/provenance.js';
import { createReportEnvelope, REPORT_STATUS } from '../lib/unifiedReportEnvelope.js';
import { buildUnifiedPatientIntelligence } from '../lib/unifiedPatientIntelligence.js';

const SOURCE_CLASS_LABELS = {
  'real-user': 'User-entered / imported; not independently verified',
  'research-dataset': 'Research dataset',
  'synthetic-demo': 'Synthetic demo',
  unspecified: 'Source class unspecified',
};

const TYPE_LABELS = {
  lab: 'Laboratory',
  vital: 'Vital',
  diagnosis: 'Diagnosis',
  medication: 'Medication',
  imaging: 'Imaging document',
  genomic: 'Genomic record',
  report: 'Medical document',
  observation: 'Patient-reported observation',
};

function displayDate(value) {
  if (!value) return 'Date not recorded';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? `Unrecognized date: ${value}` : parsed.toLocaleDateString();
}

function entityDescription(entity) {
  if (entity.value != null) return `${entity.value}${entity.unit ? ` ${entity.unit}` : ''}`;
  if (entity.type === 'medication') {
    const details = [
      entity.provenance.dose,
      entity.provenance.route,
      entity.provenance.frequency,
      entity.provenance.status && `Reported ${entity.provenance.status}`,
    ].filter(Boolean);
    return details.join(' · ') || 'Dose and status not recorded';
  }
  if (entity.type === 'diagnosis') {
    return [entity.code, entity.provenance.status && `Reported ${entity.provenance.status}`]
      .filter(Boolean)
      .join(' · ') || 'Status not recorded';
  }
  return entity.valueText || entity.provenance.status || 'Details not recorded';
}

export default function PatientTimeline() {
  const appData = useAppData();
  const [selectedTrend, setSelectedTrend] = useState('');
  const [reportState, setReportState] = useState({ status: 'idle', reportId: '', error: '' });
  const profile = appData.activeProfile;
  const summary = useMemo(() => appData.dataHydrated
    ? buildUnifiedPatientIntelligence({
        profile,
        records: appData.activeProfileRecords,
        appData,
      })
    : buildUnifiedPatientIntelligence({}), [appData, profile]);
  const selectedSeries = summary.labTrends.find((trend) =>
    `${trend.name}|${trend.unit}` === selectedTrend,
  ) || summary.labTrends[0] || null;

  const createReviewReport = () => {
    if (!profile || !appData.dataHydrated) {
      setReportState({
        status: 'error',
        reportId: '',
        error: 'The active profile must finish loading before a report can be saved.',
      });
      return;
    }

    const timestamp = new Date().toISOString();
    const reportId = `longitudinal-summary:${profile.id}:${makeId('report')}`;
    const sourceIdByEntityId = new Map();
    const linkedSources = summary.entities.map((entity) => {
      const sourceId = `patient-record:${profile.id}:${reportId}:${entity.id}`;
      sourceIdByEntityId.set(entity.id, sourceId);
      const sourceResult = createEvidenceSource({
        sourceId,
        sourceType: `patient-${entity.type}`,
        origin: entity.source || 'Origin not stated',
        title: entity.name || entity.code || TYPE_LABELS[entity.type],
        reference: entity.sourceReference || entity.id,
        publicationDate: entity.observedAt,
        accessedAt: timestamp,
        qualityStatus: entity.sourceClass === 'synthetic-demo'
          ? 'synthetic-demo'
          : entity.normalizationStatus === 'complete' ? 'not-appraised' : 'unassessed',
        qualityDescription: [
          SOURCE_CLASS_LABELS[entity.sourceClass] || SOURCE_CLASS_LABELS.unspecified,
          entity.provenance.extractionMethod || 'No extraction method recorded.',
          entity.provenance.extractionConfidence?.level || 'Extraction confidence not recorded.',
          entity.normalizationErrors.length ? entity.normalizationErrors.join('; ') : 'No independent clinical appraisal recorded.',
        ].join(' · '),
        limitations: [
          'A source link records provenance only; it does not establish clinical validity.',
          ...entity.normalizationErrors,
          ...(entity.provenance.referenceRangeFlag
            ? [`Reference-range flag only: ${entity.provenance.referenceRangeFlag}; not a diagnosis.`]
            : []),
        ],
      });
      return sourceResult.valid
        ? { entity, source: { ...sourceResult.source, id: sourceId } }
        : { entity, error: sourceResult.errors.join('. ') };
    });
    const invalidSource = linkedSources.find((item) => item.error);
    if (invalidSource) {
      setReportState({ status: 'error', reportId: '', error: invalidSource.error });
      return;
    }

    const evidenceIds = linkedSources.map((item) => item.source.sourceId);
    const claimResult = summary.entities.length
      ? createEvidenceClaim({
          claimId: `patient-record-inventory:${reportId}`,
          claimText: `${summary.entities.length} stored medical record item(s) were normalized for the active profile; this is a record inventory, not a clinical conclusion.`,
          modelOrSourceOrigin: 'CURA MIND Unified Medical Intelligence',
          evidenceType: 'measured-data',
          supportingEvidenceIds: evidenceIds,
          verificationStatus: 'pending_review',
          context: `Profile ${profile.id}; ${summary.provenance.globalStoresIncluded ? 'primary-profile global stores included' : 'only this profile’s records included'}.`,
          limitations: summary.limitations,
        })
      : null;
    if (claimResult && !claimResult.valid) {
      setReportState({ status: 'error', reportId: '', error: claimResult.errors.join('. ') });
      return;
    }

    const evaluatedClaim = claimResult
      ? evaluateEvidenceClaim(claimResult.claim, linkedSources.map((item) => item.source))
      : null;
    const envelope = createReportEnvelope({
      reportId,
      systemId: 'unified-patient-intelligence',
      reportType: 'longitudinal-record-summary',
      timestamp,
      subjectReference: profile.id,
      dataSourceReferences: evidenceIds,
      inputSnapshot: {
        profileId: profile.id,
        profileContext: summary.profileContext,
        entityCount: summary.entities.length,
        entityCounts: summary.counts,
        observedCoverage: summary.coverage,
        dataQuality: summary.quality,
        modalityStatus: summary.modalityStatus,
        missingData: summary.missingData,
        labDataIssues: summary.labDataIssues,
      },
      findings: summary.labTrends.map((trend) => ({
        type: 'observed-laboratory-series',
        label: `${trend.name}${trend.unit ? ` (${trend.unit})` : ''}`,
        value: {
          measurementCount: trend.count,
          current: trend.current,
          previous: trend.previous,
          change: trend.change,
          direction: trend.direction,
          sourceProvidedReferenceRangeFlags: trend.records
            .filter((record) => record.provenance?.referenceRangeFlag)
            .map((record) => ({
              date: record.observedAt,
              flag: record.provenance.referenceRangeFlag,
              range: record.provenance.referenceRange,
              source: record.sourceReference,
            })),
        },
        sourceReferences: trend.records.map((record) => sourceIdByEntityId.get(record.id)).filter(Boolean),
      })),
      claims: evaluatedClaim ? [evaluatedClaim] : [],
      evidenceReferences: evidenceIds,
      metrics: { recordDataQuality: summary.quality },
      warnings: [
        ...summary.missingData,
        ...summary.conflicts.map((conflict) =>
          `Unresolved same-date conflict for ${conflict.name} on ${conflict.date}; conflicting values were retained.`,
        ),
        ...summary.labDataIssues.duplicates.map((duplicate) =>
          `Possible duplicate ${duplicate.name} result on ${duplicate.date}; records were retained for review.`,
        ),
        ...summary.labDataIssues.incompatibleUnits.map((issue) =>
          `${issue.name} has an unsupported unit (${issue.unit || 'missing'}); no conversion was performed.`,
        ),
        ...summary.labDataIssues.mixedUnits.map((issue) =>
          `${issue.name} has mixed units (${issue.units.join(', ')}) on ${issue.date}; no conversion was performed.`,
        ),
      ],
      limitations: summary.limitations,
      validationStatus: 'descriptive-reconciliation-not-clinically-validated',
      authorizationContext: 'User-owned profile; descriptive record reconciliation only; no model execution or clinical action authorized.',
      provenance: {
        ...summary.provenance,
        generatedAt: timestamp,
        sourceIds: evidenceIds,
      },
      humanReview: { status: 'pending', reviewerId: null, decision: null },
      status: REPORT_STATUS.NEEDS_REVIEW,
    });
    if (!envelope.valid) {
      setReportState({ status: 'error', reportId: '', error: envelope.errors.join('. ') });
      return;
    }

    for (const item of linkedSources) appData.saveResearchWorkspaceRecord('evidenceSources', item.source);
    if (evaluatedClaim) {
      appData.saveResearchWorkspaceRecord('evidenceClaims', { ...evaluatedClaim, id: evaluatedClaim.claimId });
    }
    appData.saveResearchWorkspaceRecord('reports', {
      ...envelope.report,
      id: reportId,
      relatedEvidenceIds: evidenceIds,
      relatedEntityIds: summary.entities.map((entity) => entity.id),
    });
    setReportState({ status: 'saved', reportId, error: '' });
  };

  return (
    <div style={{ maxWidth: 1440, margin: '0 auto', padding: 16 }}>
      <header className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <p className="auth-eyebrow">CURA MIND · UNIFIED MEDICAL INTELLIGENCE</p>
          <h1 className="page-title">Longitudinal patient intelligence</h1>
          <p className="page-subtitle">
            Canonical, profile-scoped record reconciliation and temporal views. Only stored observations are shown.
          </p>
        </div>
        <MedicalDisclaimer />
      </header>

      <Panel
        title={`Unified medical record · ${summary.profileName || 'No active profile'}`}
        subtitle={`Subject ${summary.profileId || 'not selected'} · ${summary.provenance.globalStoresIncluded ? 'primary profile stores included' : 'records restricted to this profile'}`}
        aside={<Badge tone={summary.status === 'insufficient-data' ? 'warn' : 'info'}>{summary.status}</Badge>}
      >
        <div className="stat-grid">
          <StatCard label="Canonical records" value={summary.entities.length} note="Stored inputs only" />
          <StatCard label="Lab series" value={summary.labTrends.length} note="Numeric, dated measurements" />
          <StatCard label="Unresolved conflicts" value={summary.conflicts.length} tone={summary.conflicts.length ? 'warn' : 'good'} />
          <StatCard label="Observed coverage" value={summary.coverage.firstObserved || 'Not recorded'} unit={summary.coverage.lastObserved ? `to ${summary.coverage.lastObserved}` : ''} />
        </div>
        <p className="fact-note">
          Profile context: {summary.profileContext?.relation || 'relationship not stated'} · age {summary.profileContext?.age ?? 'not recorded'} · sex {summary.profileContext?.sex || 'not recorded'} · profile source class {summary.profileContext?.sourceClass || 'unspecified'}.
        </p>

        <h3 style={{ marginTop: 16 }}>Data modalities and processing status</h3>
        <div className="info-grid">
          {Object.entries(summary.modalityStatus).map(([name, modality]) => (
            <article className="info-card" key={name}>
              <strong>{name}</strong>
              <p>{modality.status} · {modality.count} record(s)</p>
              {modality.interpretation && <p className="fact-note">{modality.interpretation}</p>}
            </article>
          ))}
        </div>
        <p className="fact-note" style={{ marginTop: 12 }}>
          Data quality completeness: {summary.quality.dimensions.completeness.score}% · source reliability fields: {summary.quality.dimensions.sourceReliability.score}% · temporal validity fields: {summary.quality.dimensions.temporalValidity.score}%. These are schema completeness checks, not clinical quality grades.
        </p>
        <p className="fact-note">
          Risk evolution is unavailable in this record summary: no longitudinal validated risk model was executed.
        </p>
      </Panel>

      {(summary.missingData.length > 0 || !appData.dataHydrated) && (
        <Panel title="Data gaps and limitations">
          {!appData.dataHydrated && <p role="status">Waiting for the account-owned record snapshot to load.</p>}
          {summary.missingData.map((gap) => <p key={gap}>{gap}</p>)}
          <p className="fact-note">A missing historical value may mean it was never collected; the available records do not establish otherwise.</p>
        </Panel>
      )}

      {summary.conflicts.length > 0 && (
        <Panel title="Conflicting measurements require review">
          {summary.conflicts.map((conflict) => (
            <div className="info-card" role="alert" key={`${conflict.name}-${conflict.date}-${conflict.unit}`}>
              <strong>{conflict.name} · {displayDate(conflict.date)}</strong>
              <p>{conflict.records.map((record) => `${record.value} ${record.unit || ''} (${record.source || 'source not stated'}; ${record.sourceReference || 'no reference'})`).join(' / ')}</p>
              <p className="fact-note">No value was selected or reconciled automatically.</p>
            </div>
          ))}
        </Panel>
      )}

      <Panel
        title="Observed laboratory trends"
        subtitle="Neutral descriptions calculated from dated numeric records; no clinical interpretation or imputation."
        aside={selectedSeries && <Badge tone="info">{selectedSeries.direction}</Badge>}
      >
        {!summary.labTrends.length ? (
          <p>No laboratory trends can be shown because this profile has no numeric laboratory records.</p>
        ) : (
          <>
            <label className="inline-select">
              <span>Analyte</span>
              <select aria-label="Select longitudinal analyte" value={selectedTrend || `${selectedSeries.name}|${selectedSeries.unit}`} onChange={(event) => setSelectedTrend(event.target.value)}>
                {summary.labTrends.map((trend) => {
                  const key = `${trend.name}|${trend.unit}`;
                  return <option key={key} value={key}>{trend.name}{trend.unit ? ` (${trend.unit})` : ''}</option>;
                })}
              </select>
            </label>
            {selectedSeries.count > 0 ? (
              <LineChart
                series={[{
                  id: 'observed-labs',
                  label: `${selectedSeries.name}${selectedSeries.unit ? ` (${selectedSeries.unit})` : ''}`,
                  color: 'var(--primary)',
                  points: selectedSeries.records
                    .filter((record) => record.observedAt && record.value != null)
                    .map((record, index) => ({
                      x: index,
                      y: record.value,
                      label: record.observedAt,
                    })),
                }]}
                yLabel={selectedSeries.unit || selectedSeries.name}
                formatX={(index) => selectedSeries.records.filter((record) => record.observedAt && record.value != null)[Math.round(index)]?.observedAt?.slice(0, 10) || ''}
              />
            ) : (
              <p>Insufficient dated measurements to calculate a temporal trend.</p>
            )}
            <p className="fact-note">
              {selectedSeries.name}: {selectedSeries.count} dated measurement(s); latest {selectedSeries.current ? `${selectedSeries.current.value} ${selectedSeries.unit} on ${selectedSeries.current.date}` : 'not available'}; previous {selectedSeries.previous ? `${selectedSeries.previous.value} ${selectedSeries.unit} on ${selectedSeries.previous.date}` : 'not available'}; direction {selectedSeries.direction}.
            </p>
          </>
        )}
      </Panel>

      <Panel
        title="Longitudinal record timeline"
        subtitle="Diagnoses and medications are patient-entered history unless an explicit source is shown; document and imaging entries describe metadata only."
      >
        {!summary.timeline.length ? (
          <p>No timeline records are available for this profile.</p>
        ) : (
          <ol className="timeline">
            {summary.timeline.slice(0, 100).map((entity) => (
              <li className="timeline-item" key={entity.id}>
                <span className="timeline-dot tone-info" />
                <div className="timeline-content">
                  <div className="timeline-title-row">
                    <span className="timeline-type">{TYPE_LABELS[entity.type] || entity.type}: {entity.name || entity.code}</span>
                    <Badge tone={entity.sourceClass === 'synthetic-demo' ? 'warn' : 'info'}>
                      {SOURCE_CLASS_LABELS[entity.sourceClass] || SOURCE_CLASS_LABELS.unspecified}
                    </Badge>
                  </div>
                  <p className="timeline-value">{entityDescription(entity)}</p>
                  <p className="timeline-note">Source: {entity.source || 'Not stated'} · Reference: {entity.sourceReference || 'Not recorded'} · Normalization: {entity.normalizationStatus}</p>
                  {entity.type === 'lab' && entity.provenance.referenceRange && (
                    <p className="timeline-note">
                      Source range: {entity.provenance.referenceRange}
                      {entity.provenance.referenceRangeFlag ? ` · ${entity.provenance.referenceRangeFlag} (not a diagnosis)` : ''}
                    </p>
                  )}
                  {entity.provenance.page && (
                    <p className="timeline-note">
                      Extraction source: page {entity.provenance.page}{entity.provenance.line ? `, line ${entity.provenance.line}` : ''} · {entity.provenance.extractionMethod || 'method not recorded'}
                    </p>
                  )}
                  <p className="timeline-date">
                    {entity.observedAt ? `Observed ${displayDate(entity.observedAt)}` : `Record date ${displayDate(entity.recordedAt)}`}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {summary.timeline.length > 100 && <p className="fact-note">Showing the most recent 100 records; narrow the source dataset to review older entries.</p>}
      </Panel>

      <Panel title="Shared evidence and report workflow">
        <p>Save a descriptive record summary to the shared Evidence Ledger and Unified Report Envelope for later review.</p>
        <button type="button" className="action-button" onClick={createReviewReport} disabled={!appData.dataHydrated}>
          Save longitudinal review report
        </button>
        {reportState.status === 'error' && <p role="alert" className="form-error">{reportState.error}</p>}
        {reportState.status === 'saved' && <p role="status">Saved report {reportState.reportId} with linked record provenance; human review is pending.</p>}
      </Panel>
    </div>
  );
}
