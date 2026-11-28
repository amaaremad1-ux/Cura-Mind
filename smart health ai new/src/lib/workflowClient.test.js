import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from './httpClient.js';
import {
  createWorkflow,
  createWorkflowTask,
  listWorkflows,
  updateWorkflowTask,
} from './workflowClient.js';

vi.mock('./httpClient.js', () => ({
  requestJson: vi.fn(),
}));

describe('workflowClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the authenticated workflow API and encodes server-side filters', async () => {
    requestJson.mockResolvedValue({ workflows: [] });
    await listWorkflows({
      query: 'evidence review',
      status: 'active',
      workflowType: 'research',
      limit: 25,
    }, { baseUrl: 'https://cura.example/' });

    expect(requestJson).toHaveBeenCalledWith(
      'https://cura.example/api/v1/workflows?q=evidence+review&status=active&workflow_type=research&limit=25',
      {},
    );
  });

  it('sends lifecycle updates with the revision and propagates API failures', async () => {
    const payload = { expected_revision: 3, status: 'submitted' };
    requestJson.mockRejectedValueOnce(new Error('Workflow service unavailable'));
    await expect(updateWorkflowTask('workflow/1', 'task 2', payload)).rejects.toThrow(
      'Workflow service unavailable',
    );
    expect(requestJson).toHaveBeenCalledWith(
      '/api/v1/workflows/workflow%2F1/tasks/task%202',
      { method: 'PATCH', body: payload },
    );
  });

  it('creates a template-based workflow without silently replacing errors', async () => {
    const payload = { template_id: 'research-evidence-review', related_refs: [] };
    requestJson.mockResolvedValue({ id: 'workflow-1' });
    await expect(createWorkflow(payload, { baseUrl: 'https://cura.example' })).resolves.toEqual({
      id: 'workflow-1',
    });
    expect(requestJson).toHaveBeenCalledWith(
      'https://cura.example/api/v1/workflows',
      { method: 'POST', body: payload },
    );
  });

  it('creates tasks under the selected workflow endpoint', async () => {
    const payload = { title: 'Review claim', task_type: 'research' };
    requestJson.mockResolvedValue({ id: 'task-1' });
    await createWorkflowTask('workflow-1', payload);
    expect(requestJson).toHaveBeenCalledWith(
      '/api/v1/workflows/workflow-1/tasks',
      { method: 'POST', body: payload },
    );
  });
});
