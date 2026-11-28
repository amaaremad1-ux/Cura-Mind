import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Panel } from './ui/index.js';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import {
  cancelWorkflow,
  createWorkflow,
  createWorkflowTask,
  getWorkflowContext,
  getWorkflowHistory,
  listOmniExecutions,
  listWorkflows,
  updateWorkflow,
  updateWorkflowTask,
} from '../lib/workflowClient.js';

const WORKFLOW_STATUSES = ['active', 'in_review', 'completed', 'cancelled'];
const WORKFLOW_TYPES = ['research', 'clinical_review', 'administrative'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

function messageFromError(error) {
  const detail = error?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail.message === 'string') return detail.message;
  return error?.message || 'The workflow service could not complete the request.';
}

function statusTone(value) {
  if (value === 'completed' || value === 'approved' || value === 'ok') return 'good';
  if (value === 'blocked' || value === 'cancelled' || value === 'error' || value === 'rejected') return 'bad';
  if (value === 'in_review' || value === 'submitted' || value === 'partial' || value === 'warn') return 'warn';
  return 'neutral';
}

function formatTime(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function TaskActions({ workflow, task, onUpdate, disabled }) {
  const action = (status, label) => (
    <button
      key={status}
      type="button"
      className="action-button secondary"
      disabled={disabled || !task.permissions?.can_update}
      onClick={() => onUpdate(workflow, task, { status })}
    >
      {label}
    </button>
  );

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {task.status === 'open' ? action('in_progress', 'Start task') : null}
      {task.status === 'in_progress' ? action('submitted', 'Submit for review') : null}
      {task.status === 'blocked' || task.status === 'rejected' ? action('in_progress', 'Resume task') : null}
      {task.status === 'submitted' && task.permissions?.can_review ? (
        <>
          {action('approved', 'Approve review')}
          {action('rejected', 'Return for revision')}
        </>
      ) : null}
    </div>
  );
}

export default function ClinicalWorkflowWorkspace(props) {
  const auth = useOptionalAuth();
  return <ClinicalWorkflowWorkspaceForUser key={auth?.user?.user_id ?? 'anonymous'} auth={auth} {...props} />;
}

function ClinicalWorkflowWorkspaceForUser({ onOpenOmni, auth }) {
  const hasWorkflowRole = ['researcher', 'clinician', 'admin', 'site_admin'].includes(auth?.role);
  const authenticated = Boolean(auth?.authEnabled && auth?.isAuthenticated && hasWorkflowRole);
  const [view, setView] = useState('workflows');
  const [context, setContext] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [history, setHistory] = useState({ workflowId: '', entries: [] });
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('normal');
  const [dueAt, setDueAt] = useState('');
  const [profileId, setProfileId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [referenceKeys, setReferenceKeys] = useState([]);
  const [assigneeId, setAssigneeId] = useState('');
  const [taskAssignees, setTaskAssignees] = useState({});
  const [taskEdits, setTaskEdits] = useState({});
  const [workflowEdits, setWorkflowEdits] = useState({});
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('normal');
  const [newTaskDueAt, setNewTaskDueAt] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskReferenceKeys, setNewTaskReferenceKeys] = useState([]);

  const selectedWorkflow = useMemo(
    () => workflows.find((workflow) => workflow.id === selectedId) ?? null,
    [workflows, selectedId],
  );
  const availableTemplates = useMemo(
    () => (context?.templates ?? []).filter((template) => template.allowed),
    [context],
  );
  const selectedWorkflowEdits = workflowEdits[selectedId] ?? {};
  const editPriority = selectedWorkflowEdits.priority ?? selectedWorkflow?.priority ?? 'normal';
  const editDueAt = selectedWorkflowEdits.dueAt
    ?? (selectedWorkflow?.due_at ? new Date(selectedWorkflow.due_at).toISOString().slice(0, 16) : '');
  const editAssigneeId = selectedWorkflowEdits.assigneeUserId
    ?? selectedWorkflow?.assignee_user_id
    ?? '';
  const editReferenceKeys = selectedWorkflowEdits.referenceKeys
    ?? (selectedWorkflow?.related_refs ?? []).map((reference) => `${reference.kind}:${reference.id}`);
  const historyEntries = history.workflowId === selectedId ? history.entries : [];
  const setWorkflowEdit = (field, value) => {
    setWorkflowEdits((previous) => ({
      ...previous,
      [selectedId]: { ...previous[selectedId], [field]: value },
    }));
  };

  const loadData = useCallback(async () => {
    return Promise.all([
      getWorkflowContext(),
      listWorkflows({ query, status: statusFilter, workflowType: typeFilter }),
      listOmniExecutions(),
    ]);
  }, [query, statusFilter, typeFilter]);

  const applyData = (responses, nextSelectedId) => {
    const [contextBody, workflowBody, executionBody] = responses;
    const nextWorkflows = Array.isArray(workflowBody?.workflows) ? workflowBody.workflows : [];
    setContext(contextBody);
    setWorkflows(nextWorkflows);
    setExecutions(Array.isArray(executionBody?.executions) ? executionBody.executions : []);
    const retained = nextWorkflows.some((workflow) => workflow.id === nextSelectedId);
    setSelectedId(retained ? nextSelectedId : nextWorkflows[0]?.id ?? '');
  };

  const refresh = useCallback(async (nextSelectedId = selectedId) => {
    if (!authenticated) return;
    setLoading(true);
    setError('');
    try {
      applyData(await loadData(), nextSelectedId);
    } catch (requestError) {
      setError(messageFromError(requestError));
    } finally {
      setLoading(false);
    }
  }, [authenticated, loadData, selectedId]);

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    loadData()
      .then((responses) => {
        if (active) {
          const [contextBody, workflowBody, executionBody] = responses;
          const nextWorkflows = Array.isArray(workflowBody?.workflows) ? workflowBody.workflows : [];
          setError('');
          setContext(contextBody);
          setWorkflows(nextWorkflows);
          setExecutions(Array.isArray(executionBody?.executions) ? executionBody.executions : []);
          setSelectedId((selected) => (
            nextWorkflows.some((workflow) => workflow.id === selected)
              ? selected
              : nextWorkflows[0]?.id ?? ''
          ));
        }
      })
      .catch((requestError) => {
        if (active) setError(messageFromError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [authenticated, loadData]);

  useEffect(() => {
    if (!authenticated || !selectedId) return undefined;
    let active = true;
    getWorkflowHistory(selectedId)
      .then((body) => {
        if (active) setHistory({
          workflowId: selectedId,
          entries: Array.isArray(body?.history) ? body.history : [],
        });
      })
      .catch((requestError) => {
        if (active) setError(messageFromError(requestError));
      });
    return () => { active = false; };
  }, [authenticated, selectedId]);

  const selectedTemplate = availableTemplates.find((template) => template.id === templateId);

  const submitWorkflow = async (event) => {
    event.preventDefault();
    if (!templateId) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const relatedRefs = referenceKeys.map((key) => {
        const separator = key.indexOf(':');
        return { kind: key.slice(0, separator), id: key.slice(separator + 1) };
      });
      const created = await createWorkflow({
        template_id: templateId,
        title: title.trim() || undefined,
        priority,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        patient_profile_id: profileId || null,
        research_project_id: projectId || null,
        assignee_user_id: assigneeId.trim() || null,
        related_refs: relatedRefs,
      });
      setTitle('');
      setReferenceKeys([]);
      setNotice('Workflow created and audit-recorded.');
      await refresh(created.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const updateTask = async (workflow, task, changes) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateWorkflowTask(workflow.id, task.id, {
        expected_revision: task.revision,
        ...changes,
      });
      setNotice(`Task updated; workflow status is ${updated.status}.`);
      await refresh(workflow.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
      if (requestError?.status === 409) await refresh(workflow.id);
    } finally {
      setSaving(false);
    }
  };

  const saveMetadata = async () => {
    if (!selectedWorkflow) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateWorkflow(selectedWorkflow.id, {
        expected_revision: selectedWorkflow.revision,
        priority: editPriority,
        due_at: editDueAt ? new Date(editDueAt).toISOString() : null,
        related_refs: editReferenceKeys.map((key) => {
          const separator = key.indexOf(':');
          return { kind: key.slice(0, separator), id: key.slice(separator + 1) };
        }),
        ...(['admin', 'site_admin'].includes(auth.role)
          ? { assignee_user_id: editAssigneeId.trim() || null }
          : {}),
      });
      setNotice('Workflow priority and deadline updated.');
      await refresh(selectedWorkflow.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
      if (requestError?.status === 409) await refresh(selectedWorkflow.id);
    } finally {
      setSaving(false);
    }
  };

  const submitTask = async (event) => {
    event.preventDefault();
    if (!selectedWorkflow || !newTaskTitle.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const relatedRefs = newTaskReferenceKeys.map((key) => {
        const separator = key.indexOf(':');
        return { kind: key.slice(0, separator), id: key.slice(separator + 1) };
      });
      await createWorkflowTask(selectedWorkflow.id, {
        expected_revision: selectedWorkflow.revision,
        title: newTaskTitle.trim(),
        description: newTaskDescription.trim() || null,
        task_type: selectedWorkflow.workflow_type,
        priority: newTaskPriority,
        assignee_user_id: newTaskAssignee.trim() || null,
        due_at: newTaskDueAt ? new Date(newTaskDueAt).toISOString() : null,
        related_refs: relatedRefs,
      });
      setNewTaskTitle('');
      setNewTaskDescription('');
      setNewTaskReferenceKeys([]);
      setNotice('Task created and assigned under the selected workflow.');
      await refresh(selectedWorkflow.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const cancelSelected = async () => {
    if (!selectedWorkflow) return;
    setSaving(true);
    setError('');
    try {
      await cancelWorkflow(selectedWorkflow.id, {
        expected_revision: selectedWorkflow.revision,
        status: 'cancelled',
      });
      setNotice('Workflow cancelled; no clinical action was performed.');
      await refresh(selectedWorkflow.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
      if (requestError?.status === 409) await refresh(selectedWorkflow.id);
    } finally {
      setSaving(false);
    }
  };

  const createReviewFromExecution = async (execution) => {
    setSaving(true);
    setError('');
    try {
      const created = await createWorkflow({
        template_id: 'research-evidence-review',
        title: `Review OMNI execution ${execution.run_id}`,
        priority: 'normal',
        related_refs: [{ kind: 'omni_execution', id: execution.run_id }],
      });
      setView('workflows');
      setNotice('Research review workflow linked to the recorded OMNI execution.');
      await refresh(created.id);
    } catch (requestError) {
      setError(messageFromError(requestError));
    } finally {
      setSaving(false);
    }
  };

  if (!authenticated) {
    return (
      <Panel title="Workflow service requires an authorized account" subtitle="Research, clinical, and administrative work is enforced by the backend.">
        <p role="status">
          {auth?.authEnabled
            ? 'Sign in with a researcher, clinician, or administrator account. Patient accounts cannot access workflow records.'
            : 'Workflows require server mode and an authenticated role. The local demo store is not used as a substitute.'}
        </p>
        {onOpenOmni ? <button className="action-button secondary mt-3" type="button" onClick={onOpenOmni}>Return to OMNI</button> : null}
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[var(--ink-900)]">Clinical Workflow Intelligence</h2>
          <p className="text-sm text-[var(--ink-700)]">
            Backend-owned tasks, human review states, evidence references, revision conflicts, and audit history. No diagnosis or treatment action is automated.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`action-button ${view === 'workflows' ? '' : 'secondary'}`} onClick={() => setView('workflows')}>Workflows</button>
          <button type="button" className={`action-button ${view === 'executions' ? '' : 'secondary'}`} onClick={() => setView('executions')}>OMNI execution history</button>
          <button type="button" className="action-button secondary" onClick={() => refresh(selectedId)} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        </div>
      </div>

      {error ? <div role="alert" className="rounded-lg border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-sm text-[var(--bad)]">{error}</div> : null}
      {notice ? <div role="status" className="rounded-lg border border-[var(--good)] bg-[var(--good-soft)] p-3 text-sm text-[var(--good)]">{notice}</div> : null}

      {view === 'executions' ? (
        <Panel title="Recorded OMNI executions" subtitle="The server stores tool/system IDs, statuses, durations, authorization decisions, and optional links—not the user prompt or patient values.">
          {!executions.length && !loading ? <p>No OMNI execution records are available for this account.</p> : null}
          <div className="space-y-3">
            {executions.map((execution) => (
              <article key={execution.run_id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-[var(--ink-900)]">{execution.run_id}</strong>
                  <Badge tone={statusTone(execution.status)}>{execution.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--ink-500)]">Started {formatTime(execution.started_at)} · recorded {formatTime(execution.created_at)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(execution.system_ids ?? []).map((systemId) => <Badge key={systemId} tone="info">{systemId}</Badge>)}
                </div>
                <ul className="mt-2 space-y-1 text-xs text-[var(--ink-700)]">
                  {(execution.steps ?? []).map((step, index) => (
                    <li key={`${step.tool_id}-${index}`}>
                      {step.tool_id} — {step.status} ({step.duration_ms} ms)
                    </li>
                  ))}
                </ul>
                {(execution.authorization_decisions ?? []).length ? (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer font-medium text-[var(--primary-ink)]">Registry decisions</summary>
                    <ul className="mt-1 space-y-1">
                      {execution.authorization_decisions.map((decision, index) => (
                        <li key={`${decision.artifact_id}-${index}`}>
                          {decision.artifact_id}@{decision.reported_version ?? 'unversioned'} — {decision.use}: server {decision.server_allowed_at_recording ? 'allowed' : 'denied'} at record time
                          {!decision.version_consistent ? ' (version changed after execution)' : ''}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                {execution.report_id ? <p className="mt-2 text-xs text-[var(--ink-500)]">Report envelope reference: {execution.report_id}</p> : null}
                {execution.workflow_id ? <p className="mt-1 text-xs text-[var(--ink-500)]">Linked workflow: {execution.workflow_id}</p> : null}
                {context?.templates?.some((template) => template.id === 'research-evidence-review' && template.allowed) ? (
                  <button type="button" className="action-button secondary mt-3" onClick={() => createReviewFromExecution(execution)} disabled={saving}>
                    Create evidence review workflow
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.4fr)]">
          <div className="space-y-4">
            <Panel title="Create from a reusable template" subtitle="Templates create assigned tasks and record an immutable audit event.">
              <form className="space-y-3" onSubmit={submitWorkflow}>
                <label className="block text-xs text-[var(--ink-700)]">
                  Workflow template
                  <select className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={templateId} onChange={(event) => setTemplateId(event.target.value)} required>
                    <option value="">Choose an authorized template</option>
                    {availableTemplates.map((template) => (
                      <option key={template.id} value={template.id}>{template.title} · {template.workflow_type} · {template.task_count} tasks</option>
                    ))}
                  </select>
                </label>
                {selectedTemplate ? <p className="text-xs text-[var(--ink-500)]">{selectedTemplate.description}</p> : null}
                <label className="block text-xs text-[var(--ink-700)]">
                  Title
                  <input className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={title} maxLength={240} onChange={(event) => setTitle(event.target.value)} placeholder={selectedTemplate?.title ?? 'Use template title'} />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-[var(--ink-700)]">
                    Priority
                    <select className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={priority} onChange={(event) => setPriority(event.target.value)}>
                      {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  <label className="block text-xs text-[var(--ink-700)]">
                    Deadline
                    <input type="datetime-local" className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
                  </label>
                </div>
                {(context?.patient_profiles ?? []).length ? (
                  <label className="block text-xs text-[var(--ink-700)]">
                    Patient profile context (owned profiles only)
                    <select className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={profileId} onChange={(event) => setProfileId(event.target.value)}>
                      <option value="">No patient profile linked</option>
                      {context.patient_profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.profile_type} · {profile.id}</option>)}
                    </select>
                  </label>
                ) : null}
                {(context?.research_projects ?? []).length ? (
                  <label className="block text-xs text-[var(--ink-700)]">
                    Research project
                    <select className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                      <option value="">No project linked</option>
                      {context.research_projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  </label>
                ) : null}
                {(context?.related_refs ?? []).length ? (
                  <label className="block text-xs text-[var(--ink-700)]">
                    Attach evidence, report, or recorded OMNI run
                    <select
                      multiple
                      className="mt-1 min-h-24 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                      value={referenceKeys}
                      onChange={(event) => setReferenceKeys(Array.from(event.target.selectedOptions, (option) => option.value))}
                    >
                      {context.related_refs.map((reference) => (
                        <option key={`${reference.kind}:${reference.id}`} value={`${reference.kind}:${reference.id}`}>
                          {reference.kind} · {reference.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : <p className="text-xs text-[var(--ink-500)]">No attachable evidence or reports are stored in this account yet.</p>}
                {['admin', 'site_admin'].includes(auth.role) ? (
                  <label className="block text-xs text-[var(--ink-700)]">
                    Assignee user ID (optional)
                    <input className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)} placeholder="Blank assigns to you" />
                  </label>
                ) : null}
                <button type="submit" className="action-button" disabled={saving || loading || !templateId}>
                  {saving ? 'Creating…' : 'Create workflow'}
                </button>
              </form>
            </Panel>

            <Panel title="Find workflows" subtitle="Filters are applied by the authorized backend query.">
              <div className="space-y-2">
                <label className="block text-xs text-[var(--ink-700)]">
                  Search
                  <input className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, description, or ID" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select aria-label="Filter by workflow status" className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-xs" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="">All statuses</option>
                    {WORKFLOW_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <select aria-label="Filter by workflow type" className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-xs" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                    <option value="">All types</option>
                    {WORKFLOW_TYPES.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {workflows.map((workflow) => (
                  <button
                    key={workflow.id}
                    type="button"
                    className={`w-full rounded-lg border p-3 text-left ${selectedId === workflow.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)] bg-[var(--surface-2)]'}`}
                    onClick={() => setSelectedId(workflow.id)}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <strong className="truncate text-sm text-[var(--ink-900)]">{workflow.title}</strong>
                      <Badge tone={statusTone(workflow.status)}>{workflow.status}</Badge>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-2 text-[11px] text-[var(--ink-500)]">
                      <span>{workflow.workflow_type}</span>
                      <span>priority {workflow.priority}</span>
                      <span>{workflow.tasks?.length ?? 0} task(s)</span>
                    </span>
                  </button>
                ))}
                {!workflows.length && !loading ? <p className="text-sm text-[var(--ink-500)]">No workflows match these filters.</p> : null}
              </div>
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel title={selectedWorkflow?.title ?? 'Workflow details'} subtitle={selectedWorkflow ? `${selectedWorkflow.workflow_type} · ${selectedWorkflow.id} · revision ${selectedWorkflow.revision}` : 'Select an authorized workflow to review its tasks and history.'} aside={selectedWorkflow ? <Badge tone={statusTone(selectedWorkflow.status)}>{selectedWorkflow.status}</Badge> : null}>
              {selectedWorkflow ? (
                <>
                  {selectedWorkflow.description ? <p className="mb-3 text-sm text-[var(--ink-700)]">{selectedWorkflow.description}</p> : null}
                  <div className="mb-3 flex flex-wrap gap-2 text-xs text-[var(--ink-500)]">
                    <span>Owner {selectedWorkflow.owner_user_id}</span>
                    <span>Assignee {selectedWorkflow.assignee_user_id ?? 'unassigned'}</span>
                    {selectedWorkflow.patient_profile_id ? <span>Profile {selectedWorkflow.patient_profile_id}</span> : null}
                    {selectedWorkflow.research_project_id ? <span>Project {selectedWorkflow.research_project_id}</span> : null}
                  </div>
                  {selectedWorkflow.related_refs?.length ? (
                    <div className="mb-4 flex flex-wrap gap-1">
                      {selectedWorkflow.related_refs.map((reference) => (
                        <Badge key={`${reference.kind}:${reference.id}`} tone="info">{reference.kind}: {reference.id}</Badge>
                      ))}
                    </div>
                  ) : null}
                  {selectedWorkflow.permissions?.can_manage ? (
                    <div className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                      <label className="text-xs text-[var(--ink-700)]">
                        Priority
                        <select className="mt-1 block rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={editPriority} onChange={(event) => setWorkflowEdit('priority', event.target.value)}>
                          {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-[var(--ink-700)]">
                        Deadline
                        <input type="datetime-local" className="mt-1 block rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={editDueAt} onChange={(event) => setWorkflowEdit('dueAt', event.target.value)} />
                      </label>
                      <button type="button" className="action-button secondary" onClick={saveMetadata} disabled={saving}>Save metadata</button>
                      {['admin', 'site_admin'].includes(auth.role) ? (
                        <label className="text-xs text-[var(--ink-700)]">
                          Workflow assignee
                          <input
                            className="mt-1 block rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                            value={editAssigneeId}
                            onChange={(event) => setWorkflowEdit('assigneeUserId', event.target.value)}
                            placeholder="User ID"
                          />
                        </label>
                      ) : null}
                      {selectedWorkflow.permissions.can_cancel ? <button type="button" className="action-button secondary" onClick={cancelSelected} disabled={saving}>Cancel workflow</button> : null}
                      {(context?.related_refs ?? []).length ? (
                        <label className="min-w-full text-xs text-[var(--ink-700)]">
                          Evidence, source, and report links
                          <select
                            multiple
                            className="mt-1 min-h-20 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                            value={editReferenceKeys}
                            onChange={(event) => setWorkflowEdit('referenceKeys', Array.from(event.target.selectedOptions, (option) => option.value))}
                          >
                            {context.related_refs.map((reference) => (
                              <option key={`${reference.kind}:${reference.id}`} value={`${reference.kind}:${reference.id}`}>
                                {reference.kind} · {reference.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="space-y-3">
                    {(selectedWorkflow.tasks ?? []).map((task) => (
                      <article key={task.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <strong className="text-sm text-[var(--ink-900)]">{task.title}</strong>
                            <p className="mt-1 text-xs text-[var(--ink-500)]">{task.description}</p>
                          </div>
                          <Badge tone={statusTone(task.status)}>{task.status}</Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[var(--ink-500)]">
                          <span>{task.task_type}</span>
                          <span>priority {task.priority}</span>
                          <span>assignee {task.assignee_user_id ?? 'unassigned'}</span>
                          <span>revision {task.revision}</span>
                        </div>
                        {task.permissions?.can_update ? (
                          <div className="mt-2 flex flex-wrap items-end gap-2">
                            <label className="text-xs text-[var(--ink-700)]">
                              Task priority
                              <select
                                className="mt-1 block rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-xs"
                                value={taskEdits[task.id]?.priority ?? task.priority}
                                onChange={(event) => setTaskEdits((previous) => ({
                                  ...previous,
                                  [task.id]: { ...previous[task.id], priority: event.target.value },
                                }))}
                              >
                                {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                              </select>
                            </label>
                            <label className="text-xs text-[var(--ink-700)]">
                              Task deadline
                              <input
                                type="datetime-local"
                                className="mt-1 block rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-xs"
                                value={taskEdits[task.id]?.dueAt ?? (task.due_at ? new Date(task.due_at).toISOString().slice(0, 16) : '')}
                                onChange={(event) => setTaskEdits((previous) => ({
                                  ...previous,
                                  [task.id]: { ...previous[task.id], dueAt: event.target.value },
                                }))}
                              />
                            </label>
                            <button
                              type="button"
                              className="action-button secondary"
                              disabled={saving}
                              onClick={() => {
                                const dueAtValue = taskEdits[task.id]?.dueAt
                                  ?? (task.due_at ? new Date(task.due_at).toISOString().slice(0, 16) : '');
                                void updateTask(selectedWorkflow, task, {
                                  priority: taskEdits[task.id]?.priority ?? task.priority,
                                  due_at: dueAtValue ? new Date(dueAtValue).toISOString() : null,
                                });
                              }}
                            >
                              Save task schedule
                            </button>
                          </div>
                        ) : null}
                        {task.related_refs?.length ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {task.related_refs.map((reference) => <Badge key={`${reference.kind}:${reference.id}`} tone="info">{reference.kind}: {reference.id}</Badge>)}
                          </div>
                        ) : null}
                        {task.permissions?.can_assign ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <input
                              className="min-w-48 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-xs"
                              aria-label={`Assignee for ${task.title}`}
                              value={taskAssignees[task.id] ?? ''}
                              onChange={(event) => setTaskAssignees((previous) => ({ ...previous, [task.id]: event.target.value }))}
                              placeholder="Assignee user ID"
                            />
                            <button
                              type="button"
                              className="action-button secondary"
                              disabled={saving || !taskAssignees[task.id]?.trim()}
                              onClick={() => updateTask(selectedWorkflow, task, { assignee_user_id: taskAssignees[task.id].trim() })}
                            >
                              Assign
                            </button>
                          </div>
                        ) : null}
                        <TaskActions workflow={selectedWorkflow} task={task} onUpdate={updateTask} disabled={saving} />
                      </article>
                    ))}
                  </div>
                  {selectedWorkflow.permissions?.can_manage && selectedWorkflow.status !== 'completed' && selectedWorkflow.status !== 'cancelled' ? (
                    <form className="mt-4 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3" onSubmit={submitTask}>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--ink-900)]">Add a task</h3>
                        <p className="text-xs text-[var(--ink-500)]">Task category is fixed to {selectedWorkflow.workflow_type}; changes are audit-recorded.</p>
                      </div>
                      <label className="block text-xs text-[var(--ink-700)]">
                        Task title
                        <input
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                          value={newTaskTitle}
                          onChange={(event) => setNewTaskTitle(event.target.value)}
                          maxLength={240}
                          required
                        />
                      </label>
                      <label className="block text-xs text-[var(--ink-700)]">
                        Task instructions
                        <textarea
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                          value={newTaskDescription}
                          onChange={(event) => setNewTaskDescription(event.target.value)}
                          maxLength={4000}
                          rows={2}
                        />
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="block text-xs text-[var(--ink-700)]">
                          Priority
                          <select className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={newTaskPriority} onChange={(event) => setNewTaskPriority(event.target.value)}>
                            {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                          </select>
                        </label>
                        <label className="block text-xs text-[var(--ink-700)]">
                          Deadline
                          <input type="datetime-local" className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={newTaskDueAt} onChange={(event) => setNewTaskDueAt(event.target.value)} />
                        </label>
                      </div>
                      {['admin', 'site_admin'].includes(auth.role) ? (
                        <label className="block text-xs text-[var(--ink-700)]">
                          Assignee user ID (optional)
                          <input className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm" value={newTaskAssignee} onChange={(event) => setNewTaskAssignee(event.target.value)} />
                        </label>
                      ) : null}
                      {(context?.related_refs ?? []).length ? (
                        <label className="block text-xs text-[var(--ink-700)]">
                          Attach evidence, source, or report
                          <select
                            multiple
                            className="mt-1 min-h-20 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-1)] p-2 text-sm"
                            value={newTaskReferenceKeys}
                            onChange={(event) => setNewTaskReferenceKeys(Array.from(event.target.selectedOptions, (option) => option.value))}
                          >
                            {context.related_refs.map((reference) => (
                              <option key={`${reference.kind}:${reference.id}`} value={`${reference.kind}:${reference.id}`}>
                                {reference.kind} · {reference.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      <button type="submit" className="action-button" disabled={saving || !newTaskTitle.trim()}>Add task</button>
                    </form>
                  ) : null}
                </>
              ) : null}
            </Panel>

            {selectedWorkflow ? (
              <Panel title="Workflow audit history" subtitle="Immutable actor/action/time entries from the shared backend audit log.">
                {!historyEntries.length ? <p className="text-sm text-[var(--ink-500)]">No history entries are recorded.</p> : null}
                <ol className="space-y-2">
                  {historyEntries.map((event) => (
                    <li key={event.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <strong>{event.action}</strong>
                        <span className="text-[var(--ink-500)]">{formatTime(event.created_at)}</span>
                      </div>
                      <div className="mt-1 text-[var(--ink-500)]">Actor {event.actor_user_id} · {event.resource_type}</div>
                    </li>
                  ))}
                </ol>
              </Panel>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
