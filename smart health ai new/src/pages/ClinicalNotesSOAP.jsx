import { useState, useMemo } from 'react';
import { Panel, Badge, StatCard, ProtoTag } from '../components/ui/index.js';
import Icon from '../components/icons.jsx';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { createSoapDraft } from '../lib/clinicalDraftWorkflow.js';
import {
  downloadTextFile,
  reportFileName,
  reportToMarkdown,
} from '../lib/reportExport.js';
import { createReportEnvelope, REPORT_STATUS } from '../lib/unifiedReportEnvelope.js';

export default function ClinicalNotesSOAP() {
  const {
    profiles = [],
    activeProfileId,
    bloodTests = [],
    profileRecords = {},
    saveResearchWorkspaceRecord,
  } = useAppData();

  const activeProfile = useMemo(() => {
    return profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;
  }, [profiles, activeProfileId]);

  // SOAP State
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [savedNotes, setSavedNotes] = useState([]);
  const [draftError, setDraftError] = useState('');

  const [notification, setNotification] = useState(null);

  const handleSave = () => {
    setDraftError('');
    const timestamp = new Date().toISOString();
    const outcome = createSoapDraft({
      subjectReference: activeProfile?.id || null,
      timestamp,
      sourceReferences: [
        activeProfile?.id ? `profile:${activeProfile.id}` : null,
        ...bloodTests.map((lab) => lab?.id ? `lab:${lab.id}` : null),
      ].filter(Boolean),
      subjective,
      objective,
      assessment,
      plan,
    });
    if (!outcome.valid) {
      setDraftError(outcome.errors.join(' '));
      return;
    }
    const envelope = createReportEnvelope({
      reportId: outcome.draft.id,
      systemId: 'clinical-notes-soap',
      reportType: 'soap-clinical-note-draft',
      timestamp,
      subjectReference: activeProfile?.id || null,
      dataSourceReferences: outcome.draft.sourceReferences,
      findings: [
        { type: 'subjective-draft', value: subjective },
        { type: 'objective-draft', value: objective },
        { type: 'assessment-draft', value: assessment },
        { type: 'plan-draft', value: plan },
      ],
      limitations: outcome.draft.limitations,
      warnings: ['Not signed or clinically approved.'],
      validationStatus: 'needs-human-review',
      authorizationContext: 'local-clinician-draft-review',
      status: REPORT_STATUS.NEEDS_REVIEW,
      humanReview: { status: 'pending', reviewerId: null, decision: null },
    });
    if (!envelope.valid) {
      setDraftError(envelope.errors.join(' '));
      return;
    }
    if (typeof saveResearchWorkspaceRecord === 'function') {
      saveResearchWorkspaceRecord('clinicalNotes', envelope.report);
    }
    setSavedNotes([envelope.report, ...savedNotes]);
    setNotification('SOAP draft saved locally for human review. It is not signed or approved.');
    setTimeout(() => setNotification(null), 4000);
  };

  const handlePopulateFromChart = () => {
    const records = profileRecords[activeProfile?.id] ?? {};
    const labLines = bloodTests
      .filter((lab) => lab?.name && lab?.value != null)
      .slice(0, 20)
      .map((lab) => `${lab.name}: ${lab.value}${lab.unit ? ` ${lab.unit}` : ''}${lab.date ? ` (${lab.date})` : ''}`);
    setSubjective(
      records.notes?.[0]?.subjective
        ? String(records.notes[0].subjective)
        : 'No patient-stated history was supplied. Enter the chief complaint and relevant history.',
    );
    setObjective(labLines.length
      ? `Recorded laboratory observations:\n${labLines.join('\n')}`
      : 'No active-profile laboratory observations were supplied.',
    );
    setAssessment('No diagnosis is inferred automatically. Enter clinician-reviewed impressions.');
    setPlan('No treatment plan is generated automatically. Enter clinician-reviewed next steps.');
    setNotification('SOAP fields populated only from recorded chart data. Review every line before saving.');
    setTimeout(() => setNotification(null), 4000);
  };
  return (
    <div className="clinical-notes-page">
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <h1 className="page-title">Clinical Notes (SOAP)</h1>
          <p className="page-subtitle">
            Structured subjective, objective, assessment, and plan documentation with live telemetry grounding.
          </p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <StatCard
          label="Active Chart Patient"
          value={activeProfile?.name || 'No active patient'}
          unit=""
          tone="info"
          icon={<Icon name="user" size={20} />}
          note={activeProfile?.age != null ? `Age ${activeProfile.age}` : 'Age not recorded'}
        />
        <StatCard
          label="Archived Notes"
          value={savedNotes.length}
          unit="entries"
          tone="good"
          icon={<Icon name="clipboard" size={20} />}
          note="Local draft history"
        />
        <StatCard
          label="Local Chart Draft"
          value="Available"
          unit="grounded"
          tone="info"
          icon={<Icon name="sparkles" size={20} />}
          note="Telemetry grounded"
        />
        <StatCard
          label="Documentation Standard"
          value="SOAP format"
          unit="ICD-10"
          tone="good"
          icon={<Icon name="file" size={20} />}
          note="Auditable draft"
        />
      </div>

      {notification && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 16px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: 6,
            color: '#10b981',
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          ✓ {notification}
        </div>
      )}

      {draftError && (
        <div role="alert" style={{ marginBottom: 16 }} className="notice-banner tone-border-bad">
          {draftError}
        </div>
      )}

      <div className="dashboard-row" style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: 20, marginBottom: 24 }}>
        <Panel
          title="Active SOAP Encounter Note"
          subtitle="Structured draft; all sections require clinician review"
          aside={
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePopulateFromChart}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
              >
                <Icon name="sparkles" size={14} /> Populate from chart
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
              >
                <Icon name="check" size={14} /> Save review draft
              </button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <strong style={{ fontSize: 13, color: 'var(--primary)', display: 'block', marginBottom: 4 }}>
                [S] Subjective — Chief Complaint:
              </strong>
              <textarea
                rows={3}
                value={subjective}
                onChange={(e) => setSubjective(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--surface-2)',
                  color: 'var(--ink-100)',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  fontSize: 13,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <strong style={{ fontSize: 13, color: 'var(--primary)', display: 'block', marginBottom: 4 }}>
                [O] Objective — Vitals & Labs:
              </strong>
              <textarea
                rows={3}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--surface-2)',
                  color: 'var(--ink-100)',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  fontSize: 13,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <div>
              <strong style={{ fontSize: 13, color: 'var(--primary)', display: 'block', marginBottom: 4 }}>
                [A] Assessment — Problem List & Impressions:
              </strong>
              <textarea
                rows={3}
                value={assessment}
                onChange={(e) => setAssessment(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--surface-2)',
                  color: 'var(--ink-100)',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  fontSize: 13,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <strong style={{ fontSize: 13, color: 'var(--primary)', display: 'block', marginBottom: 4 }}>
                [P] Plan — Diagnostics, Rx & Follow-Up:
              </strong>
              <textarea
                rows={3}
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--surface-2)',
                  color: 'var(--ink-100)',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  fontSize: 13,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="Review Draft History"
          subtitle="Local drafts only; not signed clinical records"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {savedNotes.map((note) => (
              <div
                key={note.id}
                style={{
                  padding: '12px 14px',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line)',
                  borderRadius: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <strong style={{ fontSize: 13, color: 'var(--ink-100)' }}>
                    {note.timestamp ? new Date(note.timestamp).toLocaleString() : 'Draft time not recorded'}
                  </strong>
                  <Badge tone="warn">{note.outputStatus || 'needs_human_review'}</Badge>
                </div>
                <div style={{ fontSize: 11, color: 'var(--ink-400)', marginBottom: 6 }}>
                  Subject: {note.subjectReference || 'Not recorded'}
                </div>
                {(note.findings || []).slice(0, 2).map((finding) => (
                  <p key={finding.type} style={{ margin: '0 0 4px 0', fontSize: 12, color: 'var(--ink-200)' }}>
                    <strong>{finding.type.replace('-draft', '')}:</strong> {finding.value}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}

