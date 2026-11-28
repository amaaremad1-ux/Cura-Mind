import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ClinicalWorkflowWorkspace from './ClinicalWorkflowWorkspace.jsx';
import {
  createWorkflow,
  createWorkflowTask,
  getWorkflowContext,
  getWorkflowHistory,
  listOmniExecutions,
  listWorkflows,
  updateWorkflowTask,
} from '../lib/workflowClient.js';

const mocks = vi.hoisted(() => ({
  workflowList: [],
  context: null,
  executions: [],
  history: [],
  auth: null,
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useOptionalAuth: () => mocks.auth,
}));

vi.mock('../lib/workflowClient.js', () => ({
  cancelWorkflow: vi.fn(),
  createWorkflow: vi.fn(),
  createWorkflowTask: vi.fn(),
  getWorkflowContext: vi.fn(),
  getWorkflowHistory: vi.fn(),
  listOmniExecutions: vi.fn(),
  listWorkflows: vi.fn(),
  updateWorkflow: vi.fn(),
  updateWorkflowTask: vi.fn(),
}));

const sampleWorkflow = () => ({
  id: 'workflow-1',
  template_id: 'research-evidence-review',
  title: 'Review research evidence',
  description: 'Check the source and claim.',
  workflow_type: 'research',
  status: 'active',
  priority: 'normal',
  owner_user_id: 'researcher-1',
  assignee_user_id: 'researcher-1',
  patient_profile_id: null,
  research_project_id: null,
  related_refs: [{ kind: 'evidence_claim', id: 'claim-1' }],
  due_at: null,
  revision: 1,
  permissions: { can_manage: true, can_cancel: true },
  tasks: [{
    id: 'task-1',
    title: 'Review evidence provenance',
    description: 'Check the source provenance.',
    task_type: 'research',
    status: 'open',
    priority: 'normal',
    assignee_user_id: 'researcher-1',
    revision: 1,
    related_refs: [],
    permissions: { can_update: true, can_review: false, can_assign: false },
  }],
});

function renderWorkspace() {
  return render(<ClinicalWorkflowWorkspace />);
}

describe('ClinicalWorkflowWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth = {
      authEnabled: true,
      isAuthenticated: true,
      role: 'researcher',
      user: { user_id: 'researcher-1' },
    };
    mocks.context = {
      role: 'researcher',
      templates: [
        { id: 'research-evidence-review', title: 'Research evidence review', description: 'Review sources.', workflow_type: 'research', task_count: 2, allowed: true },
        { id: 'clinical-review-request', title: 'Human clinical review', workflow_type: 'clinical_review', task_count: 1, allowed: false },
      ],
      patient_profiles: [],
      research_projects: [],
      related_refs: [{ kind: 'evidence_claim', id: 'claim-1', label: 'Claim under review' }],
    };
    mocks.workflowList = [sampleWorkflow()];
    mocks.executions = [{
      run_id: 'omni-run-1',
      status: 'partial',
      started_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:01Z',
      system_ids: ['medical-research-intelligence'],
      steps: [{ tool_id: 'literature.search', status: 'error', duration_ms: 10 }],
      authorization_decisions: [],
      report_id: null,
      workflow_id: null,
    }];
    mocks.history = [{
      id: 'audit-1',
      action: 'workflow.created',
      resource_type: 'workflow',
      actor_user_id: 'researcher-1',
      created_at: '2026-01-01T00:00:00Z',
    }];

    getWorkflowContext.mockResolvedValue(mocks.context);
    listWorkflows.mockImplementation(async () => ({ workflows: mocks.workflowList }));
    listOmniExecutions.mockImplementation(async () => ({ executions: mocks.executions }));
    getWorkflowHistory.mockImplementation(async () => ({ history: mocks.history }));
    createWorkflow.mockResolvedValue(sampleWorkflow());
    createWorkflowTask.mockResolvedValue({
      id: 'task-2',
      title: 'Review additional source',
      status: 'open',
      priority: 'high',
      revision: 1,
    });
    updateWorkflowTask.mockResolvedValue(sampleWorkflow());
  });

  it('creates a role-authorized workflow with selected evidence references', async () => {
    renderWorkspace();
    await screen.findByRole('heading', { name: 'Review research evidence' });

    fireEvent.change(screen.getByLabelText('Workflow template'), {
      target: { value: 'research-evidence-review' },
    });
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Review source-backed claim' },
    });
    fireEvent.change(screen.getByLabelText('Attach evidence, report, or recorded OMNI run'), {
      target: { value: 'evidence_claim:claim-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create workflow' }));

    await waitFor(() => expect(createWorkflow).toHaveBeenCalledWith(expect.objectContaining({
      template_id: 'research-evidence-review',
      title: 'Review source-backed claim',
      related_refs: [{ kind: 'evidence_claim', id: 'claim-1' }],
    })));
    expect(await screen.findByRole('status')).toHaveTextContent(/Workflow created/);
  });

  it('updates assigned task lifecycle using the server revision', async () => {
    renderWorkspace();
    await screen.findByText('Review evidence provenance');
    fireEvent.click(screen.getByRole('button', { name: 'Start task' }));

    await waitFor(() => expect(updateWorkflowTask).toHaveBeenCalledWith(
      'workflow-1',
      'task-1',
      { expected_revision: 1, status: 'in_progress' },
    ));
  });

  it('creates an auditable task in the selected workflow with evidence attached', async () => {
    renderWorkspace();
    await screen.findByText('Review evidence provenance');
    fireEvent.change(screen.getByLabelText('Task title'), {
      target: { value: 'Review additional source' },
    });
    fireEvent.change(screen.getByLabelText('Attach evidence, source, or report'), {
      target: { value: 'evidence_claim:claim-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }));

    await waitFor(() => expect(createWorkflowTask).toHaveBeenCalledWith(
      'workflow-1',
      expect.objectContaining({
        title: 'Review additional source',
        task_type: 'research',
        related_refs: [{ kind: 'evidence_claim', id: 'claim-1' }],
      }),
    ));
  });

  it('shows server-recorded OMNI history and surfaces service errors', async () => {
    renderWorkspace();
    fireEvent.click(await screen.findByRole('button', { name: 'OMNI execution history' }));
    expect(await screen.findByText('omni-run-1')).toBeInTheDocument();
    expect(screen.getByText('literature.search — error (10 ms)')).toBeInTheDocument();

    listWorkflows.mockRejectedValueOnce({ detail: 'Workflow API unavailable' });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Workflow API unavailable');
  });

  it('does not render workflow data to unauthenticated or patient accounts', () => {
    mocks.auth = {
      authEnabled: true,
      isAuthenticated: true,
      role: 'patient',
      user: { user_id: 'patient-1' },
    };
    renderWorkspace();
    expect(screen.getByRole('status')).toHaveTextContent(/Patient accounts cannot access workflow records/);
    expect(getWorkflowContext).not.toHaveBeenCalled();
  });
});
