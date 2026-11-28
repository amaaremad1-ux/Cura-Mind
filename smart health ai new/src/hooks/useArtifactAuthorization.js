/**
 * Resolve a registry decision for a workflow before it executes a model.
 *
 * Local mode resolves synchronously inside the effect; server mode asks the
 * persisted registry. The hook fails closed: a loading or denied decision means
 * the caller must not display or act on model output.
 */

import { useEffect, useState } from 'react';
import { authorizeArtifactUse } from '../lib/registryGate.js';
import { getRegistryEntry } from '../lib/registry.js';

export function useArtifactAuthorization(
  artifactId,
  use,
  { version = null, enabled = true } = {},
) {
  const pinnedVersion = version ?? getRegistryEntry(artifactId)?.version ?? null;
  const requestKey = JSON.stringify([artifactId, use, pinnedVersion, enabled]);
  const [state, setState] = useState({
    requestKey: null,
    status: 'loading',
    decision: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    if (!enabled || !artifactId || !use) {
      return () => {
        cancelled = true;
      };
    }

    authorizeArtifactUse(artifactId, use, { version: pinnedVersion })
      .then((decision) => {
        if (cancelled) return;
        setState({
          requestKey,
          status: decision?.allowed ? 'allowed' : 'denied',
          decision,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({
          requestKey,
          status: 'denied',
          decision: {
            allowed: false,
            reason: error?.detail || error?.message || 'Registry authorization failed.',
            disclosureRequired: false,
            entry: null,
            source: 'error',
          },
          error,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [artifactId, enabled, use, pinnedVersion, requestKey]);

  if (!enabled || !artifactId || !use) {
    return { status: 'disabled', decision: null, error: null };
  }
  if (state.requestKey !== requestKey) {
    return { status: 'loading', decision: null, error: null };
  }
  return { status: state.status, decision: state.decision, error: state.error };
}
