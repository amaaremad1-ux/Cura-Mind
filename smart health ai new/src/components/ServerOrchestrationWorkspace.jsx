import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Panel } from './ui/index.js';
import { useAppData } from '../context/AppDataContext.jsx';
import { DATA_MODES } from '../lib/dataStore.js';
import {
  cancelServerExecution,
  getOrchestrationIntegrations,
  getOrchestrationTools,
  listServerExecutions,
  listWorkflows,
  queueServerExecution,
  runServerExecution,
} from '../lib/workflowClient.js';

const PLAN_LABELS = {
  patient_timeline_report: 'Approved patient records → timeline → evidence-linked report',
  research_evidence_report: 'Research question → Europe PMC → graph/cohort context → report',
  model_evaluation_review: 'Supplied predictions → registry gate → research review → report',
  workflow_task_report: 'Owned workflow task → linked evidence → report → review task',
};

function initialParameters(key, profileId, researchWorkspace) {
  if (key === 'patient_timeline_report') return { profile_id: profileId || '' };
  if (key === 'research_evidence_report') {
    const analysis = researchWorkspace?.cohortAnalyses?.[0];
    return {
      question: '',
      ...(analysis?.id ? { cohort_analysis_id: analysis.id } : {}),
    };
  }
  if (key === 'model_evaluation_review') {
    return {
      artifact_id: '',
      version: '',
      dataset_name: '',
      dataset_version: '',
      label_definition: '',
      y_true: [1, 0],
      y_predicted: [1, 0],
    };
  }
  return { workflow_id: '', task_id: '' };
}

function statusTone(value) {
  if (value === 'completed' || value === 'allowed') return 'good';
  if (value === 'failed' || value === 'blocked' || value === 'cancelled' || value === 'denied') return 'bad';
  if (value === 'running' || value === 'queued' || value === 'partially_completed') return 'warn';
  return 'neutral';
}

function errorText(error) {
  const detail = error?.detail;
  return typeof detail === 'string' ? detail : detail?.message || error?.message || 'The server request failed.';
}

export default function ServerOrchestrationWorkspace() {
  const appData = useAppData();
  const serverMode = appData.dataMode === DATA_MODES.SERVER;
  const [integrations, setIntegrations] = useState([]);
  const [catalog, setCatalog] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [workflowKey, setWorkflowKey] = useState('patient_timeline_report');
  const [parametersText, setParametersText] = useState(null);
  const [busyExecutionId, setBusyExecutionId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const loading = serverMode && catalog === null && !error;

  const refresh = useCallback(async () => {
    if (!serverMode) return false;
    try {
      const [integrationResult, catalogResult, executionResult, workflowResult] = await Promise.all([
        getOrchestrationIntegrations(),
        getOrchestrationTools(),
        listServerExecutions(),
        listWorkflows({ limit: 100 }),
      ]);
      setIntegrations(integrationResult.systems ?? []);
      setCatalog(catalogResult);
      setExecutions(executionResult.executions ?? []);
      setWorkflows(workflowResult.workflows ?? []);
      return true;
    } catch (cause) {
      setError(errorText(cause));
      return false;
    }
  }, [serverMode]);

  useEffect(() => {
    if (serverMode) void refresh();
  }, [refresh, serverMode]);

  const defaultText = useMemo(
    () => JSON.stringify(
      initialParameters(workflowKey, appData.activeProfileId ?? appData.profiles?.[0]?.id, appData.researchWorkspace),
      null,
      2,
    ),
    [workflowKey, appData.activeProfileId, appData.profiles, appData.researchWorkspace],
  );

  const queue = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!serverMode) {
      setError('Server mode is required to queue a backend execution.');
      return;
    }
    let parameters;
    try {
      parameters = JSON.parse(parametersText ?? defaultText);
    } catch {
      setError('Parameters must be valid JSON.');
      return;
    }
    try {
      const result = await queueServerExecution({
        workflow_key: workflowKey,
        parameters,
        idempotency_key: `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      });
      setNotice(result.created ? `Server execution ${result.execution_id} queued.` : `Existing execution ${result.execution_id} returned.`);
      await refresh();
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  const run = async (executionId) => {
    setError('');
    setNotice('');
    if (!serverMode) {
      setError('Server mode is required to run a backend execution.');
      return;
    }
    setBusyExecutionId(executionId);
    try {
      const result = await runServerExecution(executionId);
      setNotice(`Server execution finished with status: ${result.status}.`);
      await refresh();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusyExecutionId(null);
    }
  };

  const cancel = async (executionId) => {
    setError('');
    if (!serverMode) {
      setError('Server mode is required to cancel a backend execution.');
      return;
    }
    try {
      const result = await cancelServerExecution(executionId);
      setNotice(result.cancel_requested ? 'Cancellation requested; the server will stop between steps.' : 'Queued execution cancelled.');
      await refresh();
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Server-controlled OMNI"
        subtitle="The backend selects a fixed plan, validates inputs, authorizes each step, and persists the execution trace."
        aside={<Badge tone="info">server execution</Badge>}
      >
        <p className="muted-small">
          The existing OMNI console remains browser-local. This workspace executes only the registered server plans below.
          Document text extraction and model inference are not performed by this backend.
        </p>
        {!serverMode ? (
          <div role="status" className="mt-3 rounded-lg border border-[var(--warn)] p-3 text-sm text-[var(--warn)]">
            Server mode is disabled. No backend catalog or execution request will be sent.
          </div>
        ) : null}
        {error ? <div role="alert" className="mt-3 rounded-lg border border-[var(--bad)] p-3 text-sm text-[var(--bad)]">{error}</div> : null}
        {notice ? <div role="status" className="mt-3 rounded-lg border border-[var(--border)] p-3 text-sm">{notice}</div> : null}
      </Panel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Queue a server plan" subtitle="Plans and registered tools are selected by the backend, not supplied by the browser.">
          {loading ? <p className="muted-small">Loading server catalog…</p> : null}
          <form onSubmit={queue} className="space-y-3">
            <label className="block text-xs font-medium">
              Workflow
              <select
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] px-3 py-2 text-sm"
                value={workflowKey}
                onChange={(event) => {
                  setWorkflowKey(event.target.value);
                  setParametersText(null);
                }}
                disabled={!catalog}
              >
                {Object.entries(PLAN_LABELS).map(([key, label]) => (
                  <option value={key} key={key}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              Validated plan parameters (JSON)
              <textarea
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] px-3 py-2 font-mono text-xs"
                rows={8}
                value={parametersText ?? defaultText}
                onChange={(event) => setParametersText(event.target.value)}
                spellCheck="false"
                aria-label="Plan parameters JSON"
              />
            </label>
            {workflowKey === 'workflow_task_report' && workflows.length ? (
              <p className="muted-small">
                Available workflow ids: {workflows.map((workflow) => workflow.id).join(', ')}.
                Use a task id returned by Workflow management.
              </p>
            ) : null}
            <button type="submit" className="action-button" disabled={!catalog || loading}>
              Queue server execution
            </button>
          </form>
          {catalog ? (
            <details className="mt-4 rounded-lg border border-[var(--border)] p-3">
              <summary className="cursor-pointer text-sm font-medium">Registered server tools and schemas</summary>
              <ul className="mt-2 space-y-2 text-xs">
                {catalog.tools.map((tool) => (
                  <li key={tool.tool_id}>
                    <strong>{tool.tool_id}</strong>
                    <span className="text-[var(--ink-500)]"> · {tool.systems.join(', ')}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </Panel>

        <Panel title="Eight-system integration status" subtitle="Statuses are served by the backend integration registry; local-only and unverified paths are not presented as live integrations.">
          {loading && !integrations.length ? <p className="muted-small">Loading integration registry…</p> : null}
          <div className="space-y-2">
            {integrations.map((system) => (
              <details key={system.system_id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{system.name}</span>
                  <Badge tone={system.status === 'implemented_and_tested' ? 'good' : 'warn'}>
                    {system.status.replaceAll('_', ' ')}
                  </Badge>
                </summary>
                <div className="mt-2 space-y-1 text-xs leading-relaxed">
                  <p><strong>Backend:</strong> {system.backend_services.join(', ')}</p>
                  <p><strong>Tools:</strong> {system.registered_tools.join(', ') || 'None'}</p>
                  <p><strong>Authorization:</strong> {system.authorization}</p>
                  <p><strong>Persistence:</strong> {system.persistence}</p>
                  <p><strong>Provenance:</strong> {system.provenance}</p>
                  {system.limitations.map((limitation) => <p key={limitation}><strong>Limitation:</strong> {limitation}</p>)}
                </div>
              </details>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Server execution history" subtitle="Persistent, caller-scoped plans, authorization decisions, step outcomes, and report references.">
        {!loading && !executions.length ? <p className="muted-small">No server executions have been queued.</p> : null}
        <div className="space-y-3">
          {executions.map((execution) => (
            <details key={execution.execution_id} className="rounded-xl border border-[var(--border)] p-3">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                <span>{PLAN_LABELS[execution.workflow_key] ?? execution.workflow_key}</span>
                <Badge tone={statusTone(execution.status)}>{execution.status}</Badge>
              </summary>
              <p className="mt-2 break-all text-[10px] text-[var(--ink-500)]">Execution id: {execution.execution_id}</p>
              <ol className="mt-3 space-y-2">
                {(execution.trace?.length ? execution.trace : execution.plan).map((step) => (
                  <li key={step.step_id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{step.tool_id}</strong>
                      <Badge tone={statusTone(step.status)}>{step.status}</Badge>
                    </div>
                    {step.authorization ? (
                      <p className="mt-1">
                        Authorization: {step.authorization.allowed ? 'allowed' : 'denied'} — {step.authorization.reason}
                        {step.authorization.registered_version ? ` · registered v${step.authorization.registered_version}` : ''}
                      </p>
                    ) : null}
                    {step.error ? <p role="alert" className="mt-1 text-[var(--bad)]">{step.error} ({step.error_code})</p> : null}
                    {step.output?.report_id ? (
                      <p className="mt-1">
                        Report: <a className="underline" href="/research-reports">{step.output.report_id}</a>
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex flex-wrap gap-2">
                {execution.status === 'queued' ? (
                  <>
                    <button type="button" className="action-button" onClick={() => run(execution.execution_id)} disabled={busyExecutionId === execution.execution_id}>
                      {busyExecutionId === execution.execution_id ? 'Running on server…' : 'Run on server'}
                    </button>
                    <button type="button" className="action-button secondary" onClick={() => cancel(execution.execution_id)}>Cancel</button>
                  </>
                ) : null}
                {execution.status === 'running' ? (
                  <button type="button" className="action-button secondary" onClick={() => cancel(execution.execution_id)}>Request cancellation</button>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </Panel>
    </div>
  );
}
