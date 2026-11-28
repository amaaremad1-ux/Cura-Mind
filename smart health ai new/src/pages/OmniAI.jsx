import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/icons.jsx';
import { Panel, Badge } from '../components/ui/index.js';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import ClinicalWorkflowWorkspace from '../components/ClinicalWorkflowWorkspace.jsx';
import ServerOrchestrationWorkspace from '../components/ServerOrchestrationWorkspace.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { DATA_MODES } from '../lib/dataStore.js';
import { runOmniTurn, omniDirectory, displayUserText } from '../lib/omni/omniOrchestrator.js';
import { recordOmniExecution } from '../lib/workflowClient.js';

let localMessageId = 0;

/** Stable client-side id for a conversation entry; called from event handlers. */
function nextMessageId(prefix) {
  localMessageId += 1;
  return `${prefix}-${Date.now().toString(36)}-${localMessageId}`;
}

const SUGGESTIONS = [
  'Analyze this authorized patient record',
  'Run liver assessment',
  'Review genetic information',
  'Analyze infection risk',
  'Compare all available models',
  "Show the patient's medical timeline",
  'Find research about diabetes readmission',
  'Generate a complete research report',
  'Explain the evidence behind the liver result',
  'Check missing and conflicting data',
  '30-day readmission risk for LOS 5 days, emergent admission, heart failure and diabetes, 2 ED visits',
  'Freeze the current dataset as a new version',
];

const TONE_TEXT = {
  good: 'text-[var(--good)]',
  warn: 'text-[var(--warn)]',
  bad: 'text-[var(--bad)]',
  info: 'text-[var(--primary-ink)]',
  neutral: 'text-[var(--ink-900)]',
};

const TRACE_STEP_STATUSES = new Set([
  'ok',
  'warn',
  'insufficient-data',
  'needs-input',
  'blocked',
  'error',
  'cancelled',
]);

function buildExecutionTrace(turn, startedAt, reportInfo) {
  const steps = (turn.steps ?? []).map((step) => ({
    tool_id: step.toolId,
    status: TRACE_STEP_STATUSES.has(step.status) ? step.status : 'error',
    duration_ms: Math.max(0, Math.min(600000, Number(step.ms) || 0)),
    system_ids: step.systemIds ?? [],
  }));
  const statuses = steps.map((step) => step.status);
  let status = 'completed';
  if (turn.blocked || !steps.length) status = 'blocked';
  else if (turn.cancelled || statuses.every((item) => item === 'cancelled')) status = 'cancelled';
  else if (statuses.includes('error')) status = statuses.every((item) => item === 'error') ? 'failed' : 'partial';
  else if (statuses.includes('blocked')) status = statuses.every((item) => item === 'blocked') ? 'blocked' : 'partial';
  else if (statuses.includes('cancelled')) status = 'partial';

  const decisions = turn.governance?.registry ?? [];
  const authorizationDecisions = decisions.map((decision) => ({
    artifact_id: decision.artifactId,
    use: decision.use,
    version: decision.version ?? null,
    allowed: decision.allowed === true,
  }));
  const evidenceRefs = reportInfo
    ? [
        ...reportInfo.sources.map((source) => ({ kind: 'evidence_source', id: source.sourceId })),
        ...reportInfo.claims.map((claim) => ({ kind: 'evidence_claim', id: claim.claimId })),
      ]
    : [];
  return {
    run_id: turn.id,
    status,
    started_at: startedAt,
    completed_at: new Date().toISOString(),
    system_ids: turn.systemIds ?? [],
    steps,
    authorization_decisions: authorizationDecisions,
    evidence_refs: evidenceRefs,
    report_id: reportInfo?.report.reportId ?? null,
  };
}

function persistReportArtifacts(turn, appData) {
  const result = (turn.results ?? []).find((item) => item.data?.reportEnvelope);
  if (!result) return null;
  const report = result.data.reportEnvelope;
  const ledger = result.data.evidenceLedger ?? {};
  const sources = Array.isArray(ledger.sources) ? ledger.sources : [];
  const claims = Array.isArray(ledger.claims) ? ledger.claims : [];
  if (appData.dataMode === DATA_MODES.SERVER && !appData.dataHydrated) {
    throw new Error('The authenticated workspace is still loading; retry after synchronization finishes.');
  }
  if (!report?.reportId || typeof appData.saveResearchWorkspaceRecord !== 'function') {
    throw new Error('The OMNI report did not include a persistable Report Envelope.');
  }

  for (const source of sources) {
    appData.saveResearchWorkspaceRecord('evidenceSources', {
      ...source,
      id: source.sourceId,
      linkedReportId: report.reportId,
    });
  }
  for (const claim of claims) {
    appData.saveResearchWorkspaceRecord('evidenceClaims', {
      ...claim,
      id: claim.claimId,
      linkedReportId: report.reportId,
    });
  }
  appData.saveResearchWorkspaceRecord('reports', {
    ...report,
    id: report.reportId,
    title: 'OMNI Unified Research Report',
    markdown: turn.reportMarkdown ?? '',
    evidenceSourceIds: sources.map((source) => source.sourceId),
    evidenceClaimIds: claims.map((claim) => claim.claimId),
  });
  return { report, sources, claims };
}

function FactGrid({ facts = [] }) {
  if (!facts.length) return null;
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {facts.map((f, i) => (
        <div key={`${f.label}-${i}`} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-[var(--ink-500)]">{f.label}</div>
          <div className={`mt-0.5 text-sm font-medium ${TONE_TEXT[f.tone] ?? 'text-[var(--ink-900)]'}`}>{f.value}</div>
          {f.note ? <div className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-700)]">{f.note}</div> : null}
        </div>
      ))}
    </div>
  );
}

function EvidenceList({ evidence = [] }) {
  if (!evidence.length) return null;
  return (
    <ul className="space-y-1.5">
      {evidence.map((e, i) => (
        <li key={`${e.label}-${i}`} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs leading-relaxed">
          <span className={`font-medium ${TONE_TEXT[e.tone] ?? 'text-[var(--ink-900)]'}`}>{e.label}:</span>{' '}
          <span className="text-[var(--ink-700)]">{e.detail}</span>
          {e.source ? <span className="text-[var(--ink-500)]"> · {e.source}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function CitationList({ citations = [] }) {
  if (!citations.length) return null;
  return (
    <div className="space-y-2">
      <div className="text-[11px] uppercase tracking-wide text-[var(--ink-500)]">Sources</div>
      <ul className="space-y-2">
        {citations.map((c, i) => (
          <li key={`${c.url ?? c.title}-${i}`} className="rounded-lg border border-[color-mix(in_srgb,var(--primary)_35%,transparent)] bg-[var(--primary-soft)] px-3 py-2 text-xs leading-relaxed">
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--primary-ink)] underline decoration-[color-mix(in_srgb,var(--primary)_40%,transparent)] underline-offset-2">
              {c.title}
            </a>
            <div className="text-[var(--ink-700)]">
              {c.publisher ?? c.journal ?? c.source ?? 'Publisher not stated'}
              {c.year ? ` · ${c.year}` : ''}
              {c.date ? ` · ${c.date}` : ''}
            </div>
            {c.authors ? <div className="text-[var(--ink-500)]">{c.authors}</div> : null}
            {c.quality ? <div className="text-[var(--ink-700)]">Source type: {c.quality}</div> : null}
            {c.limitation ? <div className="text-[var(--ink-500)]">Limitation: {c.limitation}</div> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ToolTrace({ steps = [] }) {
  if (!steps.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {steps.map((s) => (
        <span
          key={s.toolId}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
            s.status === 'error'
              ? 'border-[color-mix(in_srgb,var(--bad)_35%,transparent)] text-[var(--bad)]'
              : s.status === 'needs-input' || s.status === 'insufficient-data'
                ? 'border-[color-mix(in_srgb,var(--warn)_35%,transparent)] text-[var(--warn)]'
                : 'border-[color-mix(in_srgb,var(--good)_35%,transparent)] text-[var(--good)]'
          }`}
          title={`${s.toolId} · ${s.ms ?? 0} ms`}
        >
          <span className="h-1 w-1 rounded-full bg-current" aria-hidden="true" />
          {s.label}
          <span className="text-[var(--ink-500)]">{s.ms != null ? `${s.ms} ms` : ''}</span>
        </span>
      ))}
    </div>
  );
}

function InputPrompt({ fields = [], onSubmit, disabled }) {
  const [values, setValues] = useState({});

  const setValue = (id, value) => setValues((prev) => ({ ...prev, [id]: value }));

  const submit = (e) => {
    e.preventDefault();
    const animal = fields.find((f) => f.id === 'animalId');
    const exposures = fields.find((f) => f.id === 'exposureIds');
    if (animal || exposures) {
      const animalLabel = animal?.options?.find((o) => o.value === values.animalId)?.label ?? values.animalId ?? 'unknown animal';
      const selected = (values.exposureIds ?? []).map((id) => exposures?.options?.find((o) => o.value === id)?.label ?? id);
      onSubmit(`Rabies exposure: ${animalLabel}; ${selected.join('; ') || 'exposure type not stated'}`);
      return;
    }
    const los = values.losDays;
    const admission = values.admissionType;
    const ed = values.edVisits6m;
    if (los != null) {
      onSubmit(
        `30-day readmission risk for LOS ${los} days, ${admission || 'emergent'} admission, ${ed || 0} ED visits` +
          (values.comorbidities?.length ? `, ${values.comorbidities.join(' and ')}` : ''),
      );
      return;
    }
    if (fields.some((f) => f.id === 'topic')) {
      onSubmit(`Explain the evidence behind ${values.topic || 'the result'}`);
      return;
    }
    onSubmit(Object.entries(values).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('; '));
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-[color-mix(in_srgb,var(--warn)_35%,transparent)] bg-[var(--warn-soft)] p-3">
      <div className="text-xs font-medium text-[var(--warn)]">More input is required before this tool can run.</div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map((f) => {
          if (f.id === 'comorbidities' || f.id === 'exposureIds' || f.multiple) {
            return (
              <fieldset key={f.id} className="sm:col-span-2">
                <legend className="text-[11px] uppercase tracking-wide text-[var(--ink-700)]">{f.label}</legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {(f.options ?? []).map((o) => {
                    const checked = (values[f.id] ?? []).includes(o.value);
                    return (
                      <label key={o.value} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--ink-700)]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setValue(
                              f.id,
                              checked
                                ? (values[f.id] ?? []).filter((x) => x !== o.value)
                                : [...(values[f.id] ?? []), o.value],
                            )
                          }
                        />
                        {o.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          }
          if (f.options) {
            return (
              <label key={f.id} className="block text-[11px] uppercase tracking-wide text-[var(--ink-700)]">
                {f.label}
                <select
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] px-2 py-1.5 text-sm text-[var(--ink-900)]"
                  value={values[f.id] ?? f.options[0]?.value ?? ''}
                  onChange={(e) => setValue(f.id, e.target.value)}
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
            );
          }
          return (
            <label key={f.id} className="block text-[11px] uppercase tracking-wide text-[var(--ink-700)]">
              {f.label}
              <input
                type={f.type === 'number' ? 'number' : 'text'}
                min={f.type === 'number' ? 0 : undefined}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] px-2 py-1.5 text-sm text-[var(--ink-900)]"
                value={values[f.id] ?? ''}
                onChange={(e) => setValue(f.id, e.target.value)}
              />
            </label>
          );
        })}
      </div>
      <button type="submit" className="action-button" disabled={disabled}>
        Run with these inputs
      </button>
    </form>
  );
}

function ResultCard({ result }) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-[var(--primary-ink)]">{result.label}</div>
        <div className="flex items-center gap-2">
          <Badge tone={result.status === 'ok' ? 'good' : result.status === 'insufficient-data' ? 'warn' : 'neutral'}>
            {result.status}
          </Badge>
          {result.module?.route ? (
            <Link to={result.module.route} className="text-[11px] text-[var(--primary-ink)] underline decoration-[color-mix(in_srgb,var(--primary)_40%,transparent)] underline-offset-2">
              Open {result.module.label}
            </Link>
          ) : null}
        </div>
      </div>
      <p className="text-sm leading-relaxed text-[var(--ink-900)]">{result.summary}</p>
      <FactGrid facts={result.facts} />
      {result.evidence?.length ? (
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-wide text-[var(--ink-500)]">Evidence</div>
          <EvidenceList evidence={result.evidence} />
        </div>
      ) : null}
      {result.explain?.length ? (
        <details className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--ink-700)]">
          <summary className="cursor-pointer text-[var(--ink-700)]">How this was produced</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {result.explain.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </details>
      ) : null}
      <CitationList citations={result.citations} />
      {result.limitations?.length ? (
        <div className="rounded-lg border border-[color-mix(in_srgb,var(--warn)_35%,transparent)] bg-[var(--warn-soft)] px-3 py-2 text-[11px] leading-relaxed text-[var(--warn)]">
          <span className="font-medium">Limitations: </span>
          {result.limitations.join(' ')}
        </div>
      ) : null}
    </div>
  );
}

function AssistantMessage({ message, onSend, onConfirm, onCancel, loading }) {
  const [downloaded, setDownloaded] = useState(false);

  const downloadReport = () => {
    if (!message.reportMarkdown) return;
    const blob = new Blob([message.reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `curamind-omni-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-500)]">
        {message.agent ? <Badge tone="info">{message.agent.label}</Badge> : null}
        {message.intent ? <span>intent: {message.intent}</span> : null}
        {message.context ? (
          <span title={message.context.note}>
            context: {message.context.priorTurns || 0} prior turn(s)
            {message.context.followUp ? ' (follow-up resolved)' : ''}
            {' (page session only)'}
          </span>
        ) : null}
        <span>{new Date(message.at).toLocaleTimeString()}</span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--ink-900)]">{message.summary}</p>
      <ToolTrace steps={message.steps} />
      {message.executionPersistence ? (
        <div
          role={message.executionPersistence.status === 'failed' ? 'alert' : 'status'}
          className={`rounded-lg border p-2 text-xs ${
            message.executionPersistence.status === 'failed'
              ? 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]'
              : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-700)]'
          }`}
        >
          {message.executionPersistence.message}
        </div>
      ) : null}
      {message.reportPersistenceError ? (
        <div role="alert" className="rounded-lg border border-[var(--bad)] bg-[var(--bad-soft)] p-2 text-xs text-[var(--bad)]">
          The report was generated but not added to the research workspace: {message.reportPersistenceError}
        </div>
      ) : null}
      {message.results?.filter((result) => result.data?.reportEnvelope).map((result) => {
        const report = result.data.reportEnvelope;
        return (
          <details key={report.reportId} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--primary-ink)]">Report Envelope · {report.reportId}</summary>
            <dl className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
              <div><dt className="font-medium">Type</dt><dd>{report.reportType}</dd></div>
              <div><dt className="font-medium">Output status</dt><dd>{report.outputStatus}</dd></div>
              <div><dt className="font-medium">Validation</dt><dd>{report.validationStatus}</dd></div>
              <div><dt className="font-medium">Human review</dt><dd>{report.humanReview?.status ?? 'not recorded'}</dd></div>
              <div className="sm:col-span-2"><dt className="font-medium">Evidence references</dt><dd>{(report.evidenceReferences ?? []).join(', ') || 'None'}</dd></div>
              <div className="sm:col-span-2"><dt className="font-medium">Limitations</dt><dd>{(report.limitations ?? []).join(' ') || 'None recorded'}</dd></div>
            </dl>
          </details>
        );
      })}
      {message.confirmation ? (
        <div className="space-y-3 rounded-xl border border-[color-mix(in_srgb,var(--warn)_35%,transparent)] bg-[var(--warn-soft)] p-3">
          <div className="text-sm font-medium text-[var(--warn)]">{message.confirmation.title}</div>
          <p className="text-xs leading-relaxed text-[var(--warn)]">{message.confirmation.prompt}</p>
          <FactGrid facts={message.confirmation.preview} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="action-button" onClick={() => onConfirm(message)} disabled={loading}>
              Confirm and run
            </button>
            <button type="button" className="action-button secondary" onClick={() => onCancel(message)} disabled={loading}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {message.results?.length ? (
        <div className="space-y-3">
          {message.results.map((r) => <ResultCard key={r.toolId} result={r} />)}
        </div>
      ) : null}
      {message.needsInput ? (
        <InputPrompt fields={message.needsInput.fields} onSubmit={onSend} disabled={loading} />
      ) : null}
      {message.reportMarkdown ? (
        <button type="button" className="action-button" onClick={downloadReport}>
          <Icon name="file" size={14} /> {downloaded ? 'Download again' : 'Download Markdown report'}
        </button>
      ) : null}
      {message.blocked ? (
        <div className="rounded-lg border border-[color-mix(in_srgb,var(--bad)_35%,transparent)] bg-[var(--bad-soft)] px-3 py-2 text-xs text-[var(--bad)]">
          Safety boundary: OMNI does not expose an SQL, shell or arbitrary-code tool.
        </div>
      ) : null}
    </div>
  );
}

export default function OmniAI() {
  const appData = useAppData();
  const auth = useOptionalAuth();
  const [searchParams] = useSearchParams();
  const storedFiles = appData.researchWorkspace?.files ?? [];
  const [attachedFileIds, setAttachedFileIds] = useState(() => (
    String(searchParams.get('files') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter((value) => value && storedFiles.some((record) => record.id === value))
  ));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState('omni');
  const scrollRef = useRef(null);
  const abortControllerRef = useRef(null);
  const pendingTraceRef = useRef(null);
  const omniSessionRef = useRef(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `omni-session-${Date.now()}`,
  );
  const directory = useMemo(() => omniDirectory(), []);
  const canRecordExecution =
    appData.dataMode === DATA_MODES.SERVER &&
    auth?.isAuthenticated &&
    ['researcher', 'clinician', 'admin', 'site_admin'].includes(auth.role);

  const updateExecutionPersistence = useCallback((messageId, persistence) => {
    setMessages((previous) => previous.map((message) =>
      message.id === messageId ? { ...message, executionPersistence: persistence } : message,
    ));
  }, []);

  const saveExecutionTrace = useCallback(async ({ messageId, trace }) => {
    try {
      await recordOmniExecution(trace);
      updateExecutionPersistence(messageId, {
        status: 'recorded',
        message: 'Privacy-minimized execution trace saved to the server audit history.',
      });
    } catch (error) {
      const detail = typeof error?.detail === 'string' ? error.detail : error?.message;
      updateExecutionPersistence(messageId, {
        status: 'failed',
        message: `Execution history was not saved: ${detail || 'workflow service unavailable'}`,
      });
    }
  }, [updateExecutionPersistence]);

  useEffect(() => {
    const pending = pendingTraceRef.current;
    if (!pending) return;
    const status = appData.dataSync?.status;
    if (status === 'dirty' || status === 'saving') {
      pending.awaitingSync = true;
      return;
    }
    if (pending.awaitingSync && status === 'synced') {
      pendingTraceRef.current = null;
      void saveExecutionTrace(pending);
      return;
    }
    if (pending.awaitingSync && ['offline-saved', 'conflict', 'error'].includes(status)) {
      pendingTraceRef.current = null;
      updateExecutionPersistence(pending.messageId, {
        status: 'failed',
        message: `The report and evidence could not be confirmed on the server (${status}); no execution-to-report link was recorded.`,
      });
    }
  }, [appData.dataSync?.status, saveExecutionTrace, updateExecutionPersistence]);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  const send = async (text, confirm = null) => {
    const value = String(text ?? '').trim();
    if (!value || loading) return;
    const userEntry = {
      id: nextMessageId('u'),
      role: 'user',
      text: displayUserText(value),
      at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userEntry]);
    setInput('');
    setLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const startedAt = new Date().toISOString();
    try {
      const turn = await runOmniTurn({
        text: value,
        appData,
        conversation: [...messages, userEntry],
        sessionId: omniSessionRef.current,
        fileIds: attachedFileIds,
        confirmedToolId: confirm?.toolId ?? null,
        confirmedArgs: confirm?.args ?? null,
        signal: controller.signal,
      });
      let reportInfo = null;
      let reportPersistenceError = null;
      try {
        reportInfo = persistReportArtifacts(turn, appData);
      } catch (error) {
        reportPersistenceError = error?.message ?? 'Report persistence failed.';
      }
      const assistantMessage = {
        id: turn.id,
        role: 'assistant',
        ...turn,
        executionPersistence: canRecordExecution
          ? reportPersistenceError
            ? {
                status: 'failed',
                message: 'The report could not be persisted, so its evidence-linked execution trace was not recorded.',
              }
            : { status: reportInfo ? 'saving-report' : 'saving', message: 'Saving the execution trace.' }
          : {
              status: 'not-recorded',
              message: appData.dataMode === DATA_MODES.SERVER
                ? 'Execution history is available only to authorized researcher, clinician, or administrator roles.'
                : 'Server execution history is unavailable in local mode; this conversation remains in page memory.',
            },
        reportPersistenceError,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      if (canRecordExecution && !reportPersistenceError) {
        const trace = buildExecutionTrace(turn, startedAt, reportInfo);
        if (reportInfo) {
          const syncStatus = appData.dataSync?.status;
          if (['offline-saved', 'conflict', 'error'].includes(syncStatus)) {
            updateExecutionPersistence(turn.id, {
              status: 'failed',
              message: `The report is not confirmed on the server (${syncStatus}); no execution-to-report link was recorded.`,
            });
          } else {
            pendingTraceRef.current = {
              messageId: turn.id,
              trace,
              awaitingSync: syncStatus === 'dirty' || syncStatus === 'saving',
            };
          }
        } else {
          await saveExecutionTrace({ messageId: turn.id, trace });
        }
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          at: new Date().toISOString(),
          summary: `OMNI could not complete the request: ${error?.message ?? 'unknown error'}. No data was changed.`,
          results: [],
          steps: [],
          blocked: false,
        },
      ]);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const confirm = (message) => send(message.userText, message.confirmation);
  const cancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      return;
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `cancel-${Date.now()}`,
        role: 'assistant',
        at: new Date().toISOString(),
        summary: 'Cancelled. No confirmed write had started.',
        results: [],
        steps: [],
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <MedicalDisclaimer />

      <div role="tablist" aria-label="OMNI workspaces" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspace === 'omni'}
          className={`action-button ${activeWorkspace === 'omni' ? '' : 'secondary'}`}
          onClick={() => setActiveWorkspace('omni')}
        >
          OMNI console
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspace === 'workflows'}
          className={`action-button ${activeWorkspace === 'workflows' ? '' : 'secondary'}`}
          onClick={() => setActiveWorkspace('workflows')}
        >
          Workflow management
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeWorkspace === 'server'}
          className={`action-button ${activeWorkspace === 'server' ? '' : 'secondary'}`}
          onClick={() => setActiveWorkspace('server')}
        >
          Server OMNI & integrations
        </button>
      </div>

      {activeWorkspace === 'workflows' ? (
        <ClinicalWorkflowWorkspace onOpenOmni={() => setActiveWorkspace('omni')} />
      ) : activeWorkspace === 'server' ? (
        <ServerOrchestrationWorkspace />
      ) : (
      <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--primary)_35%,transparent)] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
              <Icon name="cpu" size={18} />
            </span>
            <h1 className="text-2xl font-semibold text-[var(--ink-900)]">OMNI AI</h1>
            <Badge tone="proto">experimental</Badge>
          </div>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--ink-700)]">
            One console over the functions that already exist in CURA MIND. Read-only by default, evidence shown with every result, and no SQL, shell or arbitrary-code execution. Prompts are not stored in the execution audit; generated reports use the existing user-scoped research workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="good">read-only default</Badge>
          <Badge tone="warn">write requires confirmation</Badge>
          <Badge tone="neutral">local-first</Badge>
        </div>
      </div>

      <div className="assistant-layout">
        <Panel title="Agents & tools" subtitle={`${directory.agents.length} agents · ${directory.tools.length} registered tools`} aside={<Badge tone="info">registry</Badge>}>
          <div className="space-y-4">
            {directory.agents.map((agent) => {
              const tools = directory.tools.filter((t) => t.agent === agent.id);
              return (
                <div key={agent.id}>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--primary-ink)]">{agent.label}</div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-500)]">{agent.description}</p>
                  <ul className="mt-1.5 space-y-1">
                    {tools.map((t) => (
                      <li key={t.id} className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5">
                        <div>
                          <div className="text-xs text-[var(--ink-900)]">{t.label}</div>
                          <div className="text-[10px] text-[var(--ink-500)]">{t.id}</div>
                        </div>
                        <span className={`mt-0.5 shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] ${t.mode === 'write' ? 'border-[color-mix(in_srgb,var(--warn)_35%,transparent)] text-[var(--warn)]' : 'border-[color-mix(in_srgb,var(--good)_35%,transparent)] text-[var(--good)]'}`}>
                          {t.mode}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[11px] leading-relaxed text-[var(--ink-700)]">
            <div className="font-medium text-[var(--ink-700)]">Execution boundary</div>
            Tools call existing engines and application state. OMNI never executes SQL, shell or free-form code, never exposes patient names/identifiers, and screens literature queries for identifiers before any external request.
          </div>
        </Panel>

        <Panel
          title="OMNI console"
          subtitle="Ask for a result, not a page to open"
          aside={<Badge tone={loading ? 'warn' : 'good'}>{loading ? 'working' : 'ready'}</Badge>}
          className="assistant-chat-panel"
        >
          <div className="chat-scroll" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="chat-empty">
                <p className="chat-empty-title">Run an existing CURA MIND function</p>
                <p className="muted-small">
                  OMNI maps your request to a registered tool, runs it against the current in-browser state, and returns the result with its evidence, limitations and a link to the owning module. It will not invent a metric or open a page instead of executing.
                </p>
                <div className="suggested-row">
                  {SUGGESTIONS.map((q) => (
                    <button key={q} type="button" className="suggested-chip" onClick={() => send(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="chat-messages">
                {messages.map((m) =>
                  m.role === 'user' ? (
                    <li key={m.id} className="chat-msg user">
                      <span className="chat-avatar user"><Icon name="user" size={14} /></span>
                      <div className="chat-bubble"><p className="answer-line" dir="auto">{m.text}</p></div>
                    </li>
                  ) : (
                    <li key={m.id} className="chat-msg assistant">
                      <span className="chat-avatar assistant"><Icon name="sparkles" size={14} /></span>
                      <div className="chat-bubble" style={{ maxWidth: '100%', width: '100%' }}>
                        <AssistantMessage message={m} onSend={send} onConfirm={confirm} onCancel={cancel} loading={loading} />
                      </div>
                    </li>
                  ),
                )}
                {loading ? (
                  <li className="chat-msg assistant">
                    <span className="chat-avatar assistant"><Icon name="sparkles" size={14} /></span>
                    <div className="chat-bubble">
                      <p className="record-status-line"><span className="spinner" aria-hidden="true" /> running registered tools…</p>
                    </div>
                  </li>
                ) : null}
              </ul>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.slice(0, 6).map((q) => (
              <button key={q} type="button" className="suggested-chip" onClick={() => send(q)} disabled={loading}>
                {q}
              </button>
            ))}
          </div>

          {storedFiles.length > 0 && (
            <details
              className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3"
              open={attachedFileIds.length > 0}
            >
              <summary className="cursor-pointer text-xs font-medium text-[var(--ink-900)]">
                Attached files for OMNI ({attachedFileIds.length} of {storedFiles.length})
              </summary>
              <p className="muted-small mt-1">
                Selected files are analysed by the deterministic file tool only. Answers cite stored page, sheet, row or document-text locators.
                {' '}
                <Link to="/file-intelligence" className="underline">Manage files</Link>
              </p>
              <ul className="mt-2 space-y-1">
                {storedFiles.map((record) => (
                  <li key={record.id} className="flex items-start gap-2 text-xs text-[var(--ink-700)]">
                    <input
                      id={`attach-${record.id}`}
                      type="checkbox"
                      aria-label={`Attach ${record.name} to OMNI`}
                      checked={attachedFileIds.includes(record.id)}
                      onChange={() => setAttachedFileIds((previous) => (
                        previous.includes(record.id)
                          ? previous.filter((value) => value !== record.id)
                          : [...previous, record.id]
                      ))}
                      disabled={loading}
                    />
                    <label htmlFor={`attach-${record.id}`} className="cursor-pointer">
                      {record.name}
                      <span className="ml-1 text-[var(--ink-500)]">
                        ({record.analysis?.format ?? 'unknown'}, {record.analysis?.status ?? 'unprocessed'})
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {attachedFileIds.length > 0 && (
                <button type="button" className="action-button secondary mt-2" onClick={() => setAttachedFileIds([])}>
                  Detach all files
                </button>
              )}
            </details>
          )}

          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. Run liver assessment, or explain the evidence behind this result"
              aria-label="OMNI request"
              disabled={loading}
            />
            <button type="submit" className="action-button" disabled={loading || !input.trim()}>
              <Icon name="sparkles" size={14} /> Run
            </button>
            {loading ? (
              <button type="button" className="action-button secondary" onClick={cancel}>
                Cancel execution
              </button>
            ) : null}
          </form>
          <p className="muted-small mt-2">
                OMNI output is a research observation, not a diagnosis or prescription. Consequential actions require confirmation; this console has no deployment or database-migration capability. Cancellation stops between tools; a confirmed write already in progress cannot be undone.
          </p>
        </Panel>
      </div>
          </>
          )}
    </div>
  );
}
