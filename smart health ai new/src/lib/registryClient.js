/**
 * Server registry client.
 *
 * The persisted registry is the authoritative approval boundary in server mode.
 * Local mode uses the audited static registry in `registry.js` through
 * `registryGate.js` instead of pretending a server request succeeded.
 */

import { requestJson } from './httpClient.js';
import { resolveApiBaseUrl } from './dataStore.js';

function apiPath(path, baseUrl) {
  const base = String(baseUrl ?? resolveApiBaseUrl()).replace(/\/+$/, '');
  return `${base}${path}`;
}

/** List persisted registry entries. Requires an authenticated session. */
export async function listServerRegistry({ baseUrl, fetchImpl } = {}) {
  const body = await requestJson(apiPath('/api/v1/registry', baseUrl), {
    fetchImpl,
  });
  return {
    schemaVersion: body?.schema_version ?? null,
    count: Number(body?.count ?? 0),
    entries: Array.isArray(body?.entries) ? body.entries : [],
  };
}

/** Read one persisted registry entry by stable artifact id. */
export async function readServerRegistryEntry(artifactId, { baseUrl, fetchImpl } = {}) {
  if (!artifactId) throw new Error('artifactId is required');
  return requestJson(
    apiPath(`/api/v1/registry/${encodeURIComponent(artifactId)}`, baseUrl),
    { fetchImpl },
  );
}

/**
 * Ask the server whether an artifact may be used for a specific purpose.
 *
 * A denied request is a successful 200 response with `allowed: false`; transport
 * failures throw and callers must fail closed.
 */
export async function authorizeServerUse({
  artifactId,
  use,
  version = null,
  datasetSha256 = null,
  baseUrl,
  fetchImpl,
} = {}) {
  if (!artifactId) throw new Error('artifactId is required');
  if (!use) throw new Error('use is required');
  return requestJson(apiPath('/api/v1/registry/authorize', baseUrl), {
    method: 'POST',
    fetchImpl,
    body: {
      artifact_id: artifactId,
      use,
      version,
      dataset_sha256: datasetSha256,
    },
  });
}

/** Future admin-only verification helper. Kept as an explicit adapter. */
export async function verifyServerRegistryEntry(artifactId, { baseUrl, fetchImpl } = {}) {
  if (!artifactId) throw new Error('artifactId is required');
  return requestJson(
    apiPath(`/api/v1/registry/${encodeURIComponent(artifactId)}/verify`, baseUrl),
    { method: 'POST', fetchImpl },
  );
}
