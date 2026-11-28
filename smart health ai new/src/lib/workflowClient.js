import { requestJson } from './httpClient.js';
import { resolveApiBaseUrl } from './dataStore.js';

function apiPath(path, baseUrl) {
  const base = String(baseUrl ?? resolveApiBaseUrl()).replace(/\/+$/, '');
  return `${base}${path}`;
}

function optionsWithBase(options = {}) {
  const { baseUrl, ...requestOptions } = options;
  return { baseUrl, requestOptions };
}

export async function getWorkflowContext(options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/workflows/context', baseUrl), requestOptions);
}

export async function listWorkflows(filters = {}, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  const params = new URLSearchParams();
  if (filters.query) params.set('q', filters.query);
  if (filters.status) params.set('status', filters.status);
  if (filters.workflowType) params.set('workflow_type', filters.workflowType);
  if (filters.limit != null) params.set('limit', String(filters.limit));
  const query = params.toString();
  const path = `/api/v1/workflows${query ? `?${query}` : ''}`;
  return requestJson(apiPath(path, baseUrl), requestOptions);
}

export async function createWorkflow(payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/workflows', baseUrl), {
    ...requestOptions,
    method: 'POST',
    body: payload,
  });
}

export async function updateWorkflow(workflowId, payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath(`/api/v1/workflows/${encodeURIComponent(workflowId)}`, baseUrl), {
    ...requestOptions,
    method: 'PATCH',
    body: payload,
  });
}

export async function cancelWorkflow(workflowId, payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(
    apiPath(`/api/v1/workflows/${encodeURIComponent(workflowId)}/transition`, baseUrl),
    { ...requestOptions, method: 'POST', body: payload },
  );
}

export async function updateWorkflowTask(workflowId, taskId, payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(
    apiPath(
      `/api/v1/workflows/${encodeURIComponent(workflowId)}/tasks/${encodeURIComponent(taskId)}`,
      baseUrl,
    ),
    { ...requestOptions, method: 'PATCH', body: payload },
  );
}

export async function getWorkflowHistory(workflowId, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(
    apiPath(`/api/v1/workflows/${encodeURIComponent(workflowId)}/history`, baseUrl),
    requestOptions,
  );
}

export async function createWorkflowTask(workflowId, payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(
    apiPath(`/api/v1/workflows/${encodeURIComponent(workflowId)}/tasks`, baseUrl),
    { ...requestOptions, method: 'POST', body: payload },
  );
}

export async function listOmniExecutions(options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/workflows/omni-executions', baseUrl), requestOptions);
}

export async function recordOmniExecution(payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/workflows/omni-executions', baseUrl), {
    ...requestOptions,
    method: 'POST',
    body: payload,
  });
}

export async function getOrchestrationIntegrations(options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/orchestration/integrations', baseUrl), requestOptions);
}

export async function getOrchestrationTools(options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/orchestration/tools', baseUrl), requestOptions);
}

export async function listServerExecutions(options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/orchestration/executions', baseUrl), requestOptions);
}

export async function queueServerExecution(payload, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath('/api/v1/orchestration/executions', baseUrl), {
    ...requestOptions,
    method: 'POST',
    body: payload,
  });
}

export async function runServerExecution(executionId, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath(
    `/api/v1/orchestration/executions/${encodeURIComponent(executionId)}/run`,
    baseUrl,
  ), {
    ...requestOptions,
    method: 'POST',
  });
}

export async function cancelServerExecution(executionId, options = {}) {
  const { baseUrl, requestOptions } = optionsWithBase(options);
  return requestJson(apiPath(
    `/api/v1/orchestration/executions/${encodeURIComponent(executionId)}/cancel`,
    baseUrl,
  ), {
    ...requestOptions,
    method: 'POST',
  });
}
