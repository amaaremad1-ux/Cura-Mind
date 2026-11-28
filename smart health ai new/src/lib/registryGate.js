/**
 * Point-of-use registry authorization.
 *
 * This is the single gate used by model execution paths:
 *
 *   local  -> `authorizeLocalUse` (the audited static registry)
 *   server -> POST /api/v1/registry/authorize (the persisted registry)
 *
 * Transport failure fails closed in server mode. An unavailable registry is not
 * evidence that an artifact is approved, so model execution is blocked until
 * the policy service can answer.
 */

import { DATA_MODES, dataStore } from './dataStore.js';
import { authorizeLocalUse, getRegistryEntry } from './registry.js';
import { authorizeServerUse } from './registryClient.js';

function describe(error) {
  if (!error) return 'unknown error';
  if (typeof error.detail === 'string') return error.detail;
  return error.message || 'unknown error';
}

export async function authorizeArtifactUse(
  artifactId,
  use,
  { version = null, datasetSha256 = null, store = dataStore, fetchImpl } = {},
) {
  const entry = getRegistryEntry(artifactId) ?? null;

  if (store?.mode !== DATA_MODES.SERVER) {
    return authorizeLocalUse(artifactId, use, { version });
  }

  try {
    const body = await authorizeServerUse({
      artifactId,
      use,
      version,
      datasetSha256,
      fetchImpl,
    });
    return {
      allowed: body?.allowed === true,
      reason:
        typeof body?.reason === 'string'
          ? body.reason
          : 'The registry did not return a decision reason.',
      disclosureRequired: body?.disclosure_required === true,
      entry: body?.entry ?? entry,
      source: 'server',
    };
  } catch (error) {
    return {
      allowed: false,
      reason: `Registry authorization could not be verified (${describe(error)}). Execution is blocked.`,
      disclosureRequired: false,
      entry,
      source: 'server-unavailable',
      error,
    };
  }
}

/**
 * Authorize every artifact a tool needs before it runs. Returns one decision per
 * requirement and stops at the first denial.
 */
export async function authorizeArtifacts(requirements = [], options = {}) {
  const decisions = [];
  for (const requirement of requirements) {
    const decision = await authorizeArtifactUse(
      requirement.artifactId,
      requirement.use,
      {
        ...options,
        version: requirement.version ?? options.version ?? null,
      },
    );
    decisions.push({ requirement, decision });
    if (!decision.allowed) break;
  }
  return {
    allowed: decisions.every(({ decision }) => decision.allowed),
    decisions,
  };
}
