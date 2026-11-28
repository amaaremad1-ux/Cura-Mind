import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ServerOrchestrationWorkspace from './ServerOrchestrationWorkspace.jsx';

const mocks = vi.hoisted(() => ({
  executionList: [],
  integrations: [],
  appData: null,
  queueServerExecution: vi.fn(),
  runServerExecution: vi.fn(),
  cancelServerExecution: vi.fn(),
  getOrchestrationIntegrations: vi.fn(),
  getOrchestrationTools: vi.fn(),
  listServerExecutions: vi.fn(),
  listWorkflows: vi.fn(),
}));

vi.mock('../context/AppDataContext.jsx', () => ({
  useAppData: () => mocks.appData,
}));

vi.mock('../lib/workflowClient.js', () => ({
  cancelServerExecution: mocks.cancelServerExecution,
  getOrchestrationIntegrations: mocks.getOrchestrationIntegrations,
  getOrchestrationTools: mocks.getOrchestrationTools,
  listServerExecutions: mocks.listServerExecutions,
  listWorkflows: mocks.listWorkflows,
  queueServerExecution: mocks.queueServerExecution,
  runServerExecution: mocks.runServerExecution,
}));

describe('ServerOrchestrationWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.appData = {
      activeProfileId: 'profile-a',
      profiles: [{ id: 'profile-a', profile_type: 'self' }],
      researchWorkspace: { cohortAnalyses: [] },
      dataMode: 'server',
    };
    mocks.executionList = [];
    mocks.integrations = [
      {
        system_id: 'multimodal-medical-intelligence',
        name: 'Multimodal Medical Intelligence',
        status: 'local_only',
        backend_services: ['AppState'],
        frontend_entries: ['src/pages/MedicalRecords.jsx'],
        registered_tools: ['patient.timeline'],
        authorization: 'Caller-owned workspace.',
        persistence: 'AppState.',
        provenance: 'Local extraction provenance.',
        limitations: ['Server-side OCR is not implemented.'],
      },
    ];
    mocks.getOrchestrationIntegrations.mockImplementation(async () => ({ systems: mocks.integrations }));
    mocks.getOrchestrationTools.mockResolvedValue({
      plans: [],
      tools: [{ tool_id: 'patient.timeline', systems: ['unified-medical-intelligence'] }],
    });
    mocks.listServerExecutions.mockImplementation(async () => ({ executions: mocks.executionList }));
    mocks.listWorkflows.mockResolvedValue({ workflows: [] });
    mocks.queueServerExecution.mockImplementation(async (payload) => {
      const execution = {
        execution_id: 'execution-1',
        workflow_key: payload.workflow_key,
        status: 'queued',
        plan: [{ step_id: '1:patient.timeline', tool_id: 'patient.timeline', status: 'queued' }],
        trace: [],
        created_at: '2026-01-01T00:00:00Z',
      };
      mocks.executionList = [execution];
      return { created: true, ...execution };
    });
    mocks.runServerExecution.mockImplementation(async () => {
      const completed = {
        ...mocks.executionList[0],
        status: 'completed',
        trace: [{
          step_id: '3:report.compose',
          tool_id: 'report.compose',
          status: 'completed',
          authorization: { allowed: true, reason: 'Server catalog authorization.' },
          output: { report_id: 'server-omni-execution-1' },
        }],
      };
      mocks.executionList = [completed];
      return completed;
    });
    mocks.cancelServerExecution.mockResolvedValue({ status: 'cancelled', cancel_requested: false });
  });

  it('queues and runs a backend plan, displaying its trace and report link', async () => {
    render(<ServerOrchestrationWorkspace />);
    await screen.findByText(/Multimodal Medical Intelligence/);
    expect(screen.getByText('local only')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Plan parameters JSON'), {
      target: { value: '{"profile_id":"profile-a"}' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Queue server execution' }));
    await screen.findByText(/Server execution execution-1 queued/);
    expect(mocks.queueServerExecution).toHaveBeenCalledWith(expect.objectContaining({
      workflow_key: 'patient_timeline_report',
      parameters: { profile_id: 'profile-a' },
    }));

    fireEvent.click(screen.getByRole('button', { name: 'Run on server' }));
    await waitFor(() => expect(mocks.runServerExecution).toHaveBeenCalledWith('execution-1'));
    expect(await screen.findByRole('link', { name: 'server-omni-execution-1' }))
      .toHaveAttribute('href', '/research-reports');
    expect(screen.getByText(/Authorization: allowed/)).toBeInTheDocument();
  });

  it('surfaces a service failure rather than substituting demo integration data', async () => {
    mocks.getOrchestrationIntegrations.mockRejectedValue(new Error('API unavailable'));
    render(<ServerOrchestrationWorkspace />);
    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
    expect(screen.queryByText('Multimodal Medical Intelligence')).not.toBeInTheDocument();
  });

  it('does not send server requests in local mode', async () => {
    mocks.appData = { ...mocks.appData, dataMode: 'local' };
    render(<ServerOrchestrationWorkspace />);

    expect(await screen.findByText(/Server mode is disabled/)).toBeInTheDocument();
    expect(mocks.getOrchestrationIntegrations).not.toHaveBeenCalled();
    expect(mocks.getOrchestrationTools).not.toHaveBeenCalled();
    expect(mocks.listServerExecutions).not.toHaveBeenCalled();
    expect(mocks.listWorkflows).not.toHaveBeenCalled();
  });
});
